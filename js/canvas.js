// js/canvas.js

import { createInitialState } from './state.js?v=1.4.19';
import * as ui from './ui.js?v=1.4.19';
import * as touch from './touchHandlers.js?v=1.4.19';
import * as pointer from './pointerHandlers.js?v=1.4.19';
import { performZoom, zoomToFit } from './zoom.js?v=1.4.19';
import * as textTool from './text.js?v=1.4.19';
import * as utils from './utils.js?v=1.4.19';
import * as hitTest from './hitTest.js?v=1.4.19';
import { getCodeScrollMetrics, scrollCodeLayerBy } from './codeLayer.js?v=1.4.27';

export function initializeCanvas(
    canvas,
    interactionCanvas,
    ctx,
    redraw,
    commitChange,
    updateSubToolbarVisibility,
    debouncedSaveViewState,
    drawBackground
) {
    const iCtx = interactionCanvas.getContext('2d');
    const cacheCanvas = document.getElementById('cacheCanvas');
    const cacheCtx = cacheCanvas.getContext('2d');
    const overlayCanvas = document.getElementById('overlayCanvas');
    const oCtx = overlayCanvas ? overlayCanvas.getContext('2d') : null;

    const callbacks = {
        redrawCallback: redraw,
        saveState: commitChange,
        updateToolbarCallback: updateSubToolbarVisibility,
        saveViewStateCallback: debouncedSaveViewState,
        drawBackgroundCallback: drawBackground,
    };

    const state = {
        ...createInitialState(),
        canvas, ctx,
        interactionCanvas, iCtx,
        cacheCanvas, cacheCtx,
        overlayCanvas, oCtx,
        isInteracting: false,
        saveState: commitChange,
        spatialGrid: new Map(),
    };

    state.updateFloatingToolbar = ui.updateFloatingToolbar.bind(null, state);
    state.showCreationTooltip = ui.showCreationTooltip;
    state.hideCreationTooltip = ui.hideCreationTooltip;
    state.updateTextEditorStyle = textTool.updateEditorStyle;
    state.syncTextEditorWithCanvas = textTool.syncEditorWithCanvas;
    state.performZoom = performZoom.bind(null, state, callbacks);
    state.zoomToFit = zoomToFit.bind(null, state, callbacks);

    const hideContextMenu = ui.setupContextMenu(state, callbacks);

    state.onPointerMove = pointer.draw.bind(null, state, callbacks);
    state.onPointerUp = pointer.stopDrawing.bind(null, state, callbacks);

    const onPointerDown = pointer.startDrawing.bind(null, state, callbacks, hideContextMenu);
    const onTouchStart = touch.handleTouchStart.bind(null, state, callbacks);
    const onTouchMove = touch.handleTouchMove.bind(null, state, callbacks);
    const onTouchEnd = touch.handleTouchEnd.bind(null, state);

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', state.onPointerMove);
    
    let clickStartX = 0, clickStartY = 0;
    canvas.addEventListener('pointerdown', (e) => {
        clickStartX = e.clientX;
        clickStartY = e.clientY;
    });
    canvas.addEventListener('click', (e) => {
        const dist = Math.hypot(e.clientX - clickStartX, e.clientY - clickStartY);
        if (dist > 5) {
            e.stopPropagation();
        }
    });

    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd);

    const handlePointerEndOutside = (e) => {
        if (e && e.pointerId !== undefined) {
            state.activePointers.delete(e.pointerId);
        } else {
            state.activePointers.clear();
        }

        if (state.activeTool === 'laser') {
            state.laserPointerPos = null;
        }

        if (state.hoverCheckTimer) {
            clearTimeout(state.hoverCheckTimer);
            state.hoverCheckTimer = null;
        }
        if (state.isSpenEraserActive) {
            if (state.isDrawing && state.didErase) {
                const layersToErase = Array.from(state.layersToErase);
                const ids = new Set(layersToErase.map(l => l.id));

                state.layers = state.layers.filter(l => !ids.has(l.id));

                commitChange({
                    type: 'deletion',
                    before: layersToErase,
                    after: [],
                });

                redraw();
            }
            state.isDrawing = false;
            state.didErase = false;
            state.layersToErase.clear();
            if (state.eraserAnimationId) {
                cancelAnimationFrame(state.eraserAnimationId);
                state.eraserAnimationId = null;
            }
            state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);

            state.activeTool = state.toolBeforeSpenEraser;
            state.isSpenEraserActive = false;
            state.toolBeforeSpenEraser = null;
            state.canvas.classList.remove('cursor-eraser');
            // Восстанавливаем курсор инструмента через централизованную функцию
            ui.updateCursor(state, null);
            updateSubToolbarVisibility();
        }

        if (state.isPanning) {
            state.isPanning = false;
            document.removeEventListener('pointermove', state.onPointerMove);
            document.removeEventListener('pointerup', state.onPointerUp);
        }

        // На мобильных устройствах pointerleave срабатывает при отрыве пальца от экрана.
        // Нельзя вызывать stopDrawing, если мы находимся в середине многошагового рисования
        // (например, трапеция, пирамида), иначе все оставшиеся шаги будут пройдены мгновенно
        // с теми же координатами, и фигура завершится сразу после первого этапа.
        const isMultiStepInProgress = state.currentAction.startsWith('drawing') && !state.isDrawing && !state.isInteracting;
        if (!isMultiStepInProgress && (state.isDrawing || state.isInteracting || state.currentAction !== 'none')) {
            const fakeEvent = new PointerEvent('pointerup', e);
            pointer.stopDrawing(state, callbacks, fakeEvent);
        }
    };

    canvas.addEventListener('pointerleave', handlePointerEndOutside);
    canvas.addEventListener('pointercancel', handlePointerEndOutside);

    canvas.addEventListener('wheel', (e) => {
        if (state.isPanning) return;
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // Если курсор над карточкой длинного кода и не зажат Ctrl — листаем сам код без входа в редактирование!
        if (!e.ctrlKey && !e.metaKey && Array.isArray(state.layers)) {
            const worldX = (mouseX - (state.panX || 0)) / (state.zoom || 1);
            const worldY = (mouseY - (state.panY || 0)) / (state.zoom || 1);
            for (let i = state.layers.length - 1; i >= 0; i--) {
                const l = state.layers[i];
                if (l && l.type === 'code' && !l.isEditing) {
                    const lw = l.width || 440, lh = l.height || 260;
                    if (worldX >= l.x && worldX <= l.x + lw && worldY >= l.y && worldY <= l.y + lh) {
                        const m = getCodeScrollMetrics(l);
                        if (m.maxScroll > 0) {
                            const delta = e.deltaY > 0 ? 3 : -3;
                            scrollCodeLayerBy(state, l, delta);
                            return;
                        }
                        break;
                    }
                }
            }
        }

        if (e.deltaY < 0) {
            state.performZoom('in', { x: mouseX, y: mouseY });
        } else {
            state.performZoom('out', { x: mouseX, y: mouseY });
        }
    });

    const stickersLayer = document.getElementById('stickers-layer');
    if (stickersLayer) {
        stickersLayer.addEventListener('wheel', (e) => {
            if (state.isPanning) return;
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            if (e.deltaY < 0) {
                state.performZoom('in', { x: mouseX, y: mouseY });
            } else {
                state.performZoom('out', { x: mouseX, y: mouseY });
            }
        }, { passive: false });

        stickersLayer.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'mouse' && e.button === 1) {
                onPointerDown(e);
            }
        });

        stickersLayer.addEventListener('touchstart', onTouchStart, { passive: false });
        stickersLayer.addEventListener('touchmove', onTouchMove, { passive: false });
        stickersLayer.addEventListener('touchend', onTouchEnd);
    }

    canvas.addEventListener('contextmenu', (e) => {
        e.preventDefault();

        // Предотвращаем появление контекстного меню ТОЛЬКО если пользователь сейчас рисует (кисть, ластик, фигуры).
        // Если выбран инструмент "Выбор" (стрелочка), state.isDrawing будет false, и меню откроется.
        if (state.isDrawing) {
            return;
        }

        const pos = utils.getMousePos(e, state);
        const clickedLayer = hitTest.getLayerAtPosition(pos, state.layers, state.zoom, state.spatialGrid);

        if (clickedLayer) {
            if (!state.selectedLayers.some(l => l.id === clickedLayer.id)) {
                state.selectedLayers = [clickedLayer];
                redraw();
                updateSubToolbarVisibility();
                state.updateFloatingToolbar();
            }

            const contextMenu = document.getElementById('contextMenu');
            contextMenu.style.left = '0px';
            contextMenu.style.top = '0px';
            contextMenu.classList.add('visible');

            const menuWidth = contextMenu.offsetWidth;
            const menuHeight = contextMenu.offsetHeight;
            const { innerWidth: vpWidth, innerHeight: vpHeight } = window;
            const margin = 10;

            let left = e.clientX;
            let top = e.clientY;

            if (left + menuWidth > vpWidth - margin) {
                left = vpWidth - menuWidth - margin;
            }
            if (top + menuHeight > vpHeight - margin) {
                top = vpHeight - menuHeight - margin;
            }

            contextMenu.style.left = `${left}px`;
            contextMenu.style.top = `${top}px`;
        } else {
            hideContextMenu();
        }
    });


    return state;
}