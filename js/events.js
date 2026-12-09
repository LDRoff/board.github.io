import { getEditorTextarea } from './text.js?v=1.4.19';
import { getGroupBoundingBox } from './geometry.js?v=1.4.19';
import * as geo from './geometry.js?v=1.4.19';
import { drawLayer } from './renderer.js?v=1.4.19';
import * as utils from './utils.js?v=1.4.19';
import { updateCursor } from './ui.js?v=1.4.19';
import { openToolsCatalog, isToolsCatalogOpen, launchCatalogToolById } from './toolsCatalog.js?v=1.4.21';

const shapes2DOrder = ['rect', 'ellipse', 'line', 'arrow', 'curve', 'parallelogram', 'triangle', 'trapezoid', 'rhombus'];
const shapes3DOrder = ['sphere', 'cone', 'parallelepiped', 'pyramid', 'frustum', 'truncated-pyramid', 'truncated-sphere'];
const CUSTOM_MIME_TYPE = 'web application/x-drawing-board-layers+json';

export async function copySelectionToClipboard(canvasState, cut = false) {
    if (canvasState.selectedLayers.length === 0) return;
    if (!navigator.clipboard || !navigator.clipboard.write) {
        console.warn('Clipboard API не поддерживается или недоступен в этом контексте (требуется HTTPS).');
        alert('Функция копирования недоступна в вашем браузере (требуется HTTPS).');
        return;
    }

    try {
        const layersToCopy = new Set();
        canvasState.selectedLayers.forEach(l => {
            layersToCopy.add(l);
            if (l.type === 'sticker' || l.type === 'pdf' || l.type === 'image') {
                canvasState.layers.filter(child => child.parentId === l.id).forEach(child => {
                    layersToCopy.add(child);
                });
            }
        });
        const layersList = Array.from(layersToCopy);

        const layersJson = JSON.stringify(layersList.map(layer => {
            const clonedLayer = { ...layer };
            delete clonedLayer.image;
            delete clonedLayer.pdfDoc;
            delete clonedLayer.renderedPages;
            delete clonedLayer.cachedImage;
            return clonedLayer;
        }));

        const jsonBlob = new Blob([layersJson], { type: CUSTOM_MIME_TYPE });

        const box = getGroupBoundingBox(layersList);
        if (!box || box.width === 0 || box.height === 0) return;

        const offscreenCanvas = document.createElement('canvas');
        offscreenCanvas.width = box.width;
        offscreenCanvas.height = box.height;
        const offscreenCtx = offscreenCanvas.getContext('2d');

        offscreenCtx.translate(-box.x, -box.y);

        layersList.forEach(layer => {
            drawLayer(offscreenCtx, layer, { zoom: 1 });
        });

        const pngBlob = await new Promise(resolve => offscreenCanvas.toBlob(resolve, 'image/png'));

        const clipboardItem = new ClipboardItem({
            [CUSTOM_MIME_TYPE]: jsonBlob,
            'image/png': pngBlob
        });
        await navigator.clipboard.write([clipboardItem]);

        if (cut) {
            const layersToDelete = utils.cloneLayersForAction(layersList);
            const idsToDelete = new Set(layersToDelete.map(l => l.id));

            // Инвалидация перед удалением
            if (canvasState.tileManager) {
                layersToDelete.forEach(layer => canvasState.tileManager.invalidateLayer(layer));
            }

            canvasState.saveState({ // commitChange
                type: 'deletion',
                before: layersToDelete,
                after: [],
            });

            canvasState.layers = canvasState.layers.filter(layer => !idsToDelete.has(layer.id));
            canvasState.selectedLayers = [];
            if (window.stickerApp) {
                window.stickerApp.syncStickersAndLinks(canvasState.layers);
            }
            canvasState.redraw();
            canvasState.updateFloatingToolbar();
        }

    } catch (err) {
        console.error('Не удалось скопировать в буфер обмена:', err);
        alert('Не удалось скопировать. Убедитесь, что вы предоставили разрешение на доступ к буферу обмена.');
    }
}

export async function pasteFromClipboard(canvasState) {
    if (!navigator.clipboard || !navigator.clipboard.read) {
        console.warn('Clipboard API не поддерживается или недоступен в этом контексте (требуется HTTPS).');
        alert('Функция вставки недоступна в вашем браузере (требуется HTTPS).');
        return;
    }

    try {
        const clipboardItems = await navigator.clipboard.read();
        let contentPasted = false;

        for (const item of clipboardItems) {
            if (item.types.includes(CUSTOM_MIME_TYPE)) {
                const blob = await item.getType(CUSTOM_MIME_TYPE);
                const json = await blob.text();
                const layersToPaste = JSON.parse(json);

                const idMap = new Map();
                layersToPaste.forEach(layer => {
                    const oldId = layer.id;
                    const newId = 'layer_' + Date.now() + '_' + Math.floor(Math.random() * 1000000);
                    layer.id = newId;
                    idMap.set(oldId, newId);
                });

                const offset = 20 / canvasState.zoom;
                layersToPaste.forEach(layer => {
                    if (layer.parentId && idMap.has(layer.parentId)) {
                        layer.parentId = idMap.get(layer.parentId);
                    }

                    if (layer.x !== undefined) { layer.x += offset; layer.y += offset; }
                    if (layer.cx !== undefined) { layer.cx += offset; layer.cy += offset; }
                    if (layer.x1 !== undefined) { layer.x1 += offset; layer.y1 += offset; layer.x2 += offset; layer.y2 += offset; }

                    if (layer.type === 'path' && layer.points && typeof layer.points[0] === 'number') {
                        const step = layer.hasPressure ? 3 : 2;
                        for (let i = 0; i < layer.points.length; i += step) {
                            layer.points[i] += offset;
                            layer.points[i + 1] += offset;
                        }
                    } else if (layer.points) {
                        layer.points.forEach(p => { p.x += offset; p.y += offset; });
                    }

                    if (layer.nodes) {
                        layer.nodes.forEach(n => {
                            if (n.p) { n.p.x += offset; n.p.y += offset; }
                            if (n.h1) { n.h1.x += offset; n.h1.y += offset; }
                            if (n.h2) { n.h2.x += offset; n.h2.y += offset; }
                        });
                    }
                    if (layer.p1) {
                        const points = ['p1', 'p2', 'p3', 'p4', 'base', 'top', 'apex'];
                        for (const key of points) {
                            if (layer[key]?.x) { layer[key].x += offset; layer[key].y += offset; }
                            else if (typeof layer[key] === 'object') {
                                for (const subKey in layer[key]) {
                                    if (layer[key][subKey]?.x) { layer[key][subKey].x += offset; layer[key][subKey].y += offset; }
                                }
                            }
                        }
                    }
                });

                const liveLayers = await utils.rehydrateLayers(layersToPaste);

                // Сначала добавляем слои, затем фиксируем изменение: история
                // снимает состояние из canvasState.layers уже с вставленными объектами.
                canvasState.layers.push(...liveLayers);
                canvasState.selectedLayers = liveLayers;

                canvasState.saveState({ // commitChange
                    type: 'creation',
                    before: [],
                    after: liveLayers,
                });

                if (window.stickerApp) {
                    window.stickerApp.syncStickersAndLinks(canvasState.layers);
                }

                // --- ИЗМЕНЕНИЕ: Инвалидация плиток для новых вставленных объектов ---
                if (canvasState.spatialGrid) {
                    canvasState.spatialGrid = utils.buildSpatialGrid(canvasState.layers);
                }
                if (canvasState.tileManager) {
                    liveLayers.forEach(layer => canvasState.tileManager.invalidateLayer(layer));
                }
                // --------------------------------------------------------------------

                const selectButton = document.querySelector('button[data-tool="select"]');
                if (selectButton) selectButton.click();

                canvasState.redraw();
                canvasState.updateFloatingToolbar();
                contentPasted = true;
                break;
            }
        }

        if (!contentPasted) {
            for (const item of clipboardItems) {
                const imageType = item.types.find(type => type.startsWith('image/'));
                if (imageType) {
                    const blob = await item.getType(imageType);
                    const centerPos = {
                        x: (canvasState.canvas.width / 2 - canvasState.panX) / canvasState.zoom,
                        y: (canvasState.canvas.height / 2 - canvasState.panY) / canvasState.zoom
                    };
                    utils.processImageFile(new File([blob], "pasted_image.png", { type: blob.type }), centerPos, canvasState, canvasState.redraw, canvasState.saveState);
                    break;
                }
            }
        }
    } catch (err) {
        console.error('Не удалось вставить из буфера обмена:', err);
    }
}

export function initializeEventListeners(canvasState, handlers) {
    const {
        performUndo, performRedo,
        performDeleteSelected,
        performDeleteSelectedCurveNode
    } = handlers;

    const drawingCanvas = canvasState.canvas;

    window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable || canvasState.isEditingText || canvasState.isEditingCode || canvasState.isEditingWidget) {
            return;
        }
        if (isToolsCatalogOpen()) return;

        if (e.ctrlKey || e.metaKey) {
            switch (e.code) {
                case 'KeyK':
                    e.preventDefault();
                    openToolsCatalog();
                    break;
                case 'KeyZ': e.preventDefault(); performUndo(); break;
                case 'KeyY': e.preventDefault(); performRedo(); break;
                case 'KeyS':
                    e.preventDefault();
                    document.getElementById('saveProjectBtn')?.click();
                    break;
                case 'KeyC':
                    e.preventDefault();
                    copySelectionToClipboard(canvasState, false);
                    break;
                case 'KeyX':
                    e.preventDefault();
                    copySelectionToClipboard(canvasState, true);
                    break;
                case 'KeyV':
                    e.preventDefault();
                    pasteFromClipboard(canvasState);
                    break;
            }
            return;
        }

        if (e.code === 'Enter') {
            if (canvasState.currentAction === 'drawingCurve' && canvasState.tempLayer) {
                e.preventDefault();
                const nodes = canvasState.tempLayer.nodes;

                // Направляющая показывает продолжение кривой до курсора — при
                // завершении по Enter добавляем эту точку последним узлом,
                // иначе кривая обрывается на предыдущем клике.
                if (nodes.length > 1 && canvasState.lastPointerClientPos) {
                    const world = utils.getMousePos(canvasState.lastPointerClientPos, canvasState);
                    const lastNode = nodes[nodes.length - 1];
                    const minDistance = 5 / (canvasState.zoom || 1);
                    if (Math.hypot(world.x - lastNode.p.x, world.y - lastNode.p.y) > minDistance) {
                        const lastH1 = lastNode.h1 || lastNode.p;
                        nodes.push({
                            p: { ...world },
                            h1: { ...world },
                            h2: { x: 2 * lastNode.p.x - lastH1.x, y: 2 * lastNode.p.y - lastH1.y },
                            type: 'smooth'
                        });
                    }
                }

                if (nodes.length > 1) {
                    utils.smoothCurveHandles(nodes);
                    const newLayer = utils.cloneLayersForAction([canvasState.tempLayer])[0];
                    delete newLayer.isEditing;
                    canvasState.layers.push(newLayer);

                    if (canvasState.tileManager) {
                        canvasState.tileManager.invalidateLayer(newLayer, canvasState);
                    }
                    if (canvasState.spatialGrid) {
                        const box = geo.getTransformedBoundingBox(newLayer);
                        if (box) {
                            const startCol = Math.floor(box.x / 500); const endCol = Math.floor((box.x + box.width) / 500);
                            const startRow = Math.floor(box.y / 500); const endRow = Math.floor((box.y + box.height) / 500);
                            for (let r = startRow; r <= endRow; r++) {
                                for (let c = startCol; c <= endCol; c++) {
                                    const cellKey = `${c}_${r}`;
                                    if (!canvasState.spatialGrid.has(cellKey)) canvasState.spatialGrid.set(cellKey, []);
                                    canvasState.spatialGrid.get(cellKey).push(newLayer);
                                }
                            }
                        }
                    }

                    canvasState.saveState({ type: 'creation', before: [], after: [newLayer] });
                }

                utils.endTransientInteraction(canvasState);
                if (canvasState.redraw) canvasState.redraw();
                return;
            }
        }

        switch (e.code) {
            case 'Escape':
                e.preventDefault();
                {
                    // Сначала закрываем открытые модалки, иначе Esc
                    // снимает выделение «сквозь» диалог.
                    const settingsModal = document.getElementById('settings-modal');
                    if (settingsModal && settingsModal.classList.contains('active')) {
                        document.getElementById('settings-close-x')?.click();
                        break;
                    }
                    const helpModal = document.getElementById('help-modal');
                    if (helpModal && helpModal.classList.contains('active')) {
                        document.getElementById('closeHelpBtnTop')?.click();
                        break;
                    }
                    const clearModal = document.getElementById('confirmClearModal');
                    if (clearModal && clearModal.classList.contains('active')) {
                        document.getElementById('cancelClearBtn')?.click();
                        break;
                    }
                }
                if (canvasState.currentAction.startsWith('drawing')) {
                    utils.endTransientInteraction(canvasState);
                    canvasState.redraw();
                }
                else if (canvasState.isEditingText) {
                    const textarea = getEditorTextarea();
                    if (textarea) textarea.blur();
                }
                else if (canvasState.rotatingGeo3dLayerId) {
                    canvasState.rotatingGeo3dLayerId = null;
                    canvasState.redraw();
                    canvasState.updateFloatingToolbar();
                }
                else if (canvasState.selectedLayers.length > 0) {
                    handlers.performDeselect();
                }
                else if (canvasState.editingAnnotationsLayerId) {
                    const parentLayer = canvasState.layers.find(l => l.id === canvasState.editingAnnotationsLayerId);
                    canvasState.editingAnnotationsLayerId = null;
                    canvasState.selectedLayers = parentLayer ? [parentLayer] : [];
                    canvasState.redraw();
                    canvasState.updateFloatingToolbar();
                }
                break;

            case 'Delete':
            case 'Backspace':
                if (canvasState.selectedCurveNodeIndex !== null) {
                    e.preventDefault();
                    performDeleteSelectedCurveNode();
                } else if (canvasState.selectedLayers.length > 0) {
                    e.preventDefault();
                    performDeleteSelected();
                }
                break;
            case 'KeyB':
                e.preventDefault();
                {
                    const isBrushActive = canvasState.activeTool === 'brush' || canvasState.activeTool === 'smart-brush';
                    // Toggle smart brush enabled state
                    canvasState.smartBrushEnabled = !canvasState.smartBrushEnabled;

                    if (isBrushActive) {
                        // Instantly apply to active tool
                        canvasState.activeTool = canvasState.smartBrushEnabled ? 'smart-brush' : 'brush';
                        updateCursor(canvasState, null);
                    } else {
                        // Switch to brush tool first, in the toggled mode
                        const brushBtn = document.querySelector('button[data-tool="brush"]');
                        if (brushBtn) brushBtn.click();
                    }

                    // Sync UI toggles
                    const desktopToggle = document.getElementById('desktopSmartBrushToggle');
                    const mobileToggle = document.getElementById('mobileSmartBrushToggle');
                    if (desktopToggle) desktopToggle.classList.toggle('active', canvasState.smartBrushEnabled);
                    if (mobileToggle) mobileToggle.classList.toggle('active', canvasState.smartBrushEnabled);
                }
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyV':
                e.preventDefault();
                document.querySelector('button[data-tool="select"]')?.click();
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyP':
                e.preventDefault();
                document.querySelector('button[data-tool="brush"]')?.click();
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyH':
                e.preventDefault();
                document.getElementById('panBtn')?.click();
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyE':
                e.preventDefault();
                document.querySelector('button[data-tool="eraser"]')?.click();
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyL':
                e.preventDefault();
                document.querySelector('button[data-tool="laser"]')?.click();
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyT':
                e.preventDefault();
                document.querySelector('button[data-tool="text"]')?.click();
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyK':
                e.preventDefault();
                document.getElementById('addStickerBtn')?.click();
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'Slash':
                e.preventDefault();
                openToolsCatalog();
                break;
            case 'KeyF':
                e.preventDefault();
                launchCatalogToolById('formula');
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyG':
                e.preventDefault();
                launchCatalogToolById('plot');
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyS':
                e.preventDefault();
                const current2DIndex = shapes2DOrder.indexOf(canvasState.activeTool);
                const next2DIndex = (current2DIndex === -1) ? 0 : (current2DIndex + 1) % shapes2DOrder.length;
                const next2DTool = shapes2DOrder[next2DIndex];
                const shape2DLink = document.querySelector(`#shapes2DOptions a[data-tool="${next2DTool}"]`);
                if (shape2DLink) {
                    shape2DLink.click();
                }
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyD':
                e.preventDefault();
                const current3DIndex = shapes3DOrder.indexOf(canvasState.activeTool);
                const next3DIndex = (current3DIndex === -1) ? 0 : (current3DIndex + 1) % shapes3DOrder.length;
                const next3DTool = shapes3DOrder[next3DIndex];
                const shape3DLink = document.querySelector(`#shapes3DOptions a[data-tool="${next3DTool}"]`);
                if (shape3DLink) {
                    shape3DLink.click();
                }
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'KeyI':
                e.preventDefault();
                document.getElementById('addImageMenuBtn')?.click();
                drawingCanvas.focus({ preventScroll: true });
                break;
            case 'BracketRight': // ]
                e.preventDefault();
                window.dispatchEvent(new CustomEvent('changeLineWidth', { detail: { direction: 'increase' } }));
                break;
            case 'BracketLeft': // [
                e.preventDefault();
                window.dispatchEvent(new CustomEvent('changeLineWidth', { detail: { direction: 'decrease' } }));
                break;
        }
    });

    window.addEventListener('paste', async (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable) {
            return;
        }
        e.preventDefault();

        let contentPasted = false;

        if (e.clipboardData?.files && e.clipboardData.files.length > 0) {
            const file = Array.from(e.clipboardData.files).find(f => f.type.startsWith('image/'));
            if (file) {
                const centerPos = {
                    x: (canvasState.canvas.width / 2 - canvasState.panX) / canvasState.zoom,
                    y: (canvasState.canvas.height / 2 - canvasState.panY) / canvasState.zoom
                };
                utils.processImageFile(file, centerPos, canvasState, canvasState.redraw, canvasState.saveState);
                contentPasted = true;
            }
        }

        if (!contentPasted && e.clipboardData?.items) {
            for (const item of e.clipboardData.items) {
                if (item.kind === 'file' && item.type.startsWith('image/')) {
                    const file = item.getAsFile();
                    if (file) {
                        const centerPos = {
                            x: (canvasState.canvas.width / 2 - canvasState.panX) / canvasState.zoom,
                            y: (canvasState.canvas.height / 2 - canvasState.panY) / canvasState.zoom
                        };
                        utils.processImageFile(file, centerPos, canvasState, canvasState.redraw, canvasState.saveState);
                        contentPasted = true;
                        break;
                    }
                }
            }
        }
    });


    window.addEventListener('resize', () => {
        handlers.setupCanvases();
        if (canvasState) {
            canvasState.updateFloatingToolbar();
            handlers.updateSubToolbarVisibility();
        }

        const toolbarWrapper = document.getElementById('toolbarWrapper');
        if (toolbarWrapper) {
            toolbarWrapper.style.left = '';
            toolbarWrapper.style.transform = '';
        }
    });

    document.getElementById('zoomInBtn').addEventListener('click', () => {
        if (canvasState && typeof canvasState.performZoom === 'function') {
            canvasState.performZoom('in');
        }
    });

    document.getElementById('zoomOutBtn').addEventListener('click', () => {
        if (canvasState && typeof canvasState.performZoom === 'function') {
            canvasState.performZoom('out');
        }
    });
}