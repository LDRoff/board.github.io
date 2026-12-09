// --- START OF FILE js/pointerHandlers.js ---

import * as geo from './geometry.js?v=1.4.19';
import * as hitTest from './hitTest.js?v=1.4.19';
import * as actions from './actions.js?v=1.4.19';
import * as tools from './tools.js?v=1.4.19';
import * as utils from './utils.js?v=1.4.19';
import * as shapeRecognizer from './shapeRecognizer.js?v=1.4.19';
import * as textTool from './text.js?v=1.4.19';
// --- ИЗМЕНЕНИЕ: Импортируем новые функции для DOM-курсора ---
import { updateEraserCursor, hideEraserCursor, updateCursor, showRulerSettings, syncRulerSettingsAngle, syncRulerSettingsSize, getHandCursor, getHandGrabbingCursor, getSelectCursor } from './ui.js?v=1.4.19';
// -----------------------------------------------------------
import { drawLayer, drawSelectionBox, drawRulers, drawOffPageHighlights } from './renderer.js?v=1.4.19';
import { getPageLayout, isInsidePage, isInsideNotebookPage } from './pages.js?v=1.4.19';
import * as rulerTools from './rulerTools.js?v=1.4.19';
import { openEditFormulaDialog } from './formulaLayer.js?v=1.4.19';
import { hitTestBoardMechanicsGraph, scrubBoardMechanicsGraph } from './mechanicsLayer.js?v=1.4.40';

const PAGE_DRAW_TOOLS = new Set([
    'brush', 'smart-brush', 'text', 'curve',
    'rect', 'ellipse', 'line', 'arrow', 'parallelogram', 'triangle', 'trapezoid', 'rhombus',
    'sphere', 'cone', 'parallelepiped', 'pyramid', 'frustum', 'truncated-pyramid', 'truncated-sphere'
]);

const INTERACTIVE_TABLE_TYPES = new Set(['periodicTable', 'solubilityTable', 'squaresTable', 'refCard']);

// Объекты-материалы, поверх которых в тетрадном режиме можно свободно писать и рисовать,
// даже если они положены рядом с тетрадным листом (например, PDF-задачник или картинка с условием).
const NOTEBOOK_SURFACE_TYPES = new Set([
    'pdf', 'image', 'sticker', 'table', 'code', 'plot', 'graph', 'circuit', 'geo3d',
    'coordPlane', 'numberLine', 'intervalLine', 'trigCircle',
    'squaresTable', 'periodicTable', 'solubilityTable', 'chemElement', 'curtain', 'refCard', 'planimetry', 'optics', 'mechanics', 'chemReaction', 'chemOrganic'
]);

function isPointOnNotebookSideMaterial(state, pos, pad = 14) {
    if (!state || !pos || !Array.isArray(state.layers) || state.layers.length === 0) return false;
    for (let i = state.layers.length - 1; i >= 0; i--) {
        const l = state.layers[i];
        if (!l || !NOTEBOOK_SURFACE_TYPES.has(l.type)) continue;
        const box = geo.getTransformedBoundingBox(l);
        if (!box) continue;
        if (pos.x >= box.x - pad && pos.x <= box.x + box.width + pad &&
            pos.y >= box.y - pad && pos.y <= box.y + box.height + pad) {
            return true;
        }
    }
    return false;
}

function isInsideNotebookDrawableArea(state, pos) {
    if (isInsideNotebookPage(pos, getPageLayout(state))) return true;
    return isPointOnNotebookSideMaterial(state, pos, 14);
}

// ... (константы и функции prepareInteractionCache, isSpenButtonPressed, checkAndHandleSpenEraser без изменений) ...
const TOOLTIP_MESSAGES = {
    drawingParallelogramSlant: 'Потяните, чтобы задать наклон',
    drawingTriangleApex: 'Укажите третью вершину',
    drawingParallelepipedDepth: 'Потяните, чтобы задать глубину',
    drawingPyramidApex: 'Укажите вершину пирамиды',
    drawingTruncatedPyramidApex: 'Укажите вершину исходной пирамиды',
    drawingTruncatedPyramidTop: 'Укажите высоту среза',
    drawingTrapezoidP3: 'Укажите третью вершину',
    drawingTrapezoidP4: 'Укажите четвертую вершину',
    drawingFrustum: 'Задайте радиус и высоту',
    drawingTruncatedSphere: 'Укажите высоту среза',
};

function assignParentToTempLayer(state) {
    if (state.tempLayer && state.activeDrawingSticker) {
        state.tempLayer.parentId = state.activeDrawingSticker.id;
        state.tempLayer._parentRef = state.activeDrawingSticker.canvasState.layers.find(l => l.id === state.activeDrawingSticker.id);
        state.tempLayer.parentPage = 1;
    }
}

function prepareInteractionCache(state) {
    state.isInteracting = true;

    // Пока тащим/вращаем — панель элемента не нужна и мешает.
    if (state.updateFloatingToolbar) state.updateFloatingToolbar();

    state.redrawInteraction = () => {
        const { iCtx, selectedLayers, cacheCanvas, interactionCanvas } = state;
        const dpr = window.devicePixelRatio || 1;
        
        iCtx.setTransform(1, 0, 0, 1, 0, 0);
        iCtx.clearRect(0, 0, interactionCanvas.width, interactionCanvas.height);
        iCtx.drawImage(cacheCanvas, 0, 0);

        iCtx.save();
        iCtx.scale(dpr, dpr);
        iCtx.translate(state.panX, state.panY);
        iCtx.scale(state.zoom, state.zoom);

        state.transformGroup.forEach(layer => {
            if (layer.parentId && !state.selectedLayers.some(l => l.id === layer.id)) {
                const parent = state.layers.find(p => p.id === layer.parentId);
                if (parent && parent.type === 'pdf' && parent.currentPage !== layer.parentPage) return;
            }
            drawLayer(iCtx, layer, state);
        });

        drawSelectionBox(iCtx, selectedLayers, state);
        iCtx.restore();

        // Линейки и подсветку дублируем на overlay выше стикеров.
        // Рамку выделения сюда НЕ рисуем: она уже есть на interaction-слое
        // в новом положении, иначе на старом месте остаётся «призрак» рамки.
        if (state.oCtx && state.overlayCanvas) {
            const oCtx = state.oCtx;
            oCtx.setTransform(1, 0, 0, 1, 0, 0);
            oCtx.clearRect(0, 0, state.overlayCanvas.width, state.overlayCanvas.height);
            oCtx.save();
            oCtx.scale(dpr, dpr);
            oCtx.translate(state.panX, state.panY);
            oCtx.scale(state.zoom, state.zoom);
            drawRulers(oCtx, state);
            drawOffPageHighlights(oCtx, state);
            oCtx.restore();
        }

        if (state.editingAnnotationsLayerId) {
            const sticker = window.stickerApp.stickers.find(s => s.id === state.editingAnnotationsLayerId);
            if (sticker) {
                sticker.renderDrawing();
            }
        }
    };

    const { cacheCtx, ctx, layers, selectedLayers, cacheCanvas } = state;

    // Формируем группу для трансформации, включая дочерние элементы PDF
    state.transformGroup = new Set();
    selectedLayers.forEach(l => {
        if (l.id !== state.editingAnnotationsLayerId) {
            state.transformGroup.add(l);
        }
        if (l.type === 'pdf' || l.type === 'image' || l.type === 'sticker') {
            layers.filter(child => child.parentId === l.id).forEach(child => state.transformGroup.add(child));
        }
    });
    state.transformGroup = Array.from(state.transformGroup);
    
    // Если нужно, создаем оригиналы для действий
    if (['moving', 'scaling', 'rotating', 'movingPivot', 'editingCurve', 'editingLinePoint'].includes(state.currentAction)) {
        state.originalTransformGroup = utils.cloneLayersForAction(state.transformGroup);
    }

    const selectedIds = new Set(state.transformGroup.map(l => l.id));
    const dpr = window.devicePixelRatio || 1;

    cacheCtx.setTransform(1, 0, 0, 1, 0, 0);
    cacheCtx.clearRect(0, 0, cacheCanvas.width, cacheCanvas.height);

    cacheCtx.save();
    cacheCtx.scale(dpr, dpr);
    cacheCtx.translate(state.panX, state.panY);
    cacheCtx.scale(state.zoom, state.zoom);

    layers.forEach(layer => {
        if (!selectedIds.has(layer.id)) {
            drawLayer(cacheCtx, layer, state);
        }
    });

    // Draw rulers into the cache so they stay visible during interactions (drag/move/resize)
    drawRulers(cacheCtx, state);

    cacheCtx.restore();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, state.canvas.width, state.canvas.height);

    state.redrawInteraction();
}

function isSpenButtonPressed(e) {
    if (e.pointerType !== 'pen') return false;
    return (e.buttons & 32) !== 0 || (e.buttons & 2) !== 0 || e.button === 5 || e.button === 2;
}

function checkAndHandleSpenEraser(state, e, callbacks) {
    if (e.pointerType !== 'pen') {
        return false;
    }

    const { redrawCallback, saveState, updateToolbarCallback } = callbacks;
    const isButtonPressed = isSpenButtonPressed(e);

    if (isButtonPressed && !state.isSpenEraserActive) {
        if (state.isDrawing && state.tempLayer) {
            if (state.tempLayer.points && state.tempLayer.points.length > 2) {
                const newLayer = utils.cloneLayersForAction([state.tempLayer])[0];
                utils.bindLayerToParent(state, newLayer);
                state.layers.push(newLayer);
                if (state.tileManager) state.tileManager.invalidateLayer(newLayer, state);
                saveState({ type: 'creation', before: [], after: [newLayer] });
            }
            state.tempLayer = null;
            redrawCallback();
        }

        state.toolBeforeSpenEraser = state.activeTool;
        state.activeTool = 'eraser';
        state.isSpenEraserActive = true;
        state.isDrawing = true;

        const pos = utils.getMousePos(e, state);
        state.startPos = pos;
        state.didErase = false;
        state.layersToErase.clear();
        state.canvas.classList.add('cursor-eraser');
        state.canvas.style.cursor = utils.getEraserCursorStyle(state.activeEraserWidth, state.zoom, document.body.classList.contains('dark-theme'));

        // --- ИЗМЕНЕНИЕ: Используем DOM курсор для S-Pen ---
        updateEraserCursor(e.clientX, e.clientY, state.zoom, true, state.activeEraserWidth);
        // --------------------------------------------------

        return true;

    } else if (!isButtonPressed && state.isSpenEraserActive) {
        if (state.isDrawing && state.didErase) {
            const layersToErase = utils.cloneLayersForAction(Array.from(state.layersToErase));

            if (state.tileManager) {
                layersToErase.forEach(layer => state.tileManager.invalidateLayer(layer, state));
            }

            const idsToErase = new Set(layersToErase.map(l => l.id));
            state.layers = state.layers.filter(layer => !idsToErase.has(layer.id));

            saveState({ type: 'deletion', before: layersToErase, after: [] });

            if (state.spatialGrid) {
                state.spatialGrid = utils.buildSpatialGrid(state.layers);
            }

            redrawCallback();
        }

        state.isDrawing = false;
        state.didErase = false;
        state.layersToErase.clear();

        state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
        state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);

        state.activeTool = state.toolBeforeSpenEraser;
        state.isSpenEraserActive = false;
        state.toolBeforeSpenEraser = null;
        state.canvas.classList.remove('cursor-eraser');
        // Восстанавливаем правильный курсор для инструмента, который был до S-Pen ластика
        updateCursor(state, null);

        // --- ИЗМЕНЕНИЕ: Скрываем DOM курсор ---
        hideEraserCursor();
        // -------------------------------------

        updateToolbarCallback();

        return true;
    }

    return false;
}

export function startDrawing(state, callbacks, hideContextMenu, e) {

    if (state.hoverCheckTimer) {
        clearTimeout(state.hoverCheckTimer);
        state.hoverCheckTimer = null;
    }
    if (e.pointerId !== undefined) {
        state.activePointers.add(e.pointerId);
    }

    if (state.isMultiTouching || e.target.id !== 'drawingBoard' || (e.pointerType === 'touch' && state.activePointers.size > 1)) {
        return;
    }

    // Guard: don't start any canvas actions while the text editor is active.
    // The text editor's onOutsidePressHandler (capture phase) should consume
    // outside clicks, but this serves as a safety net against race conditions.
    if (state.isEditingText || textTool.isActivelyEditing()) {
        return;
    }

    // Save selection state before touch interaction so we can restore it if a zoom gesture cancels
    if (e.pointerType === 'touch') {
        state._preTouchSelectedLayers = [...state.selectedLayers];
    }

    // --- ANDROID FIX: Захватываем указатель, чтобы не терять события pointermove/pointerup ---
    try {
        if (e.pointerId !== undefined && e.target.hasPointerCapture && !e.target.hasPointerCapture(e.pointerId)) {
            e.target.setPointerCapture(e.pointerId);
        }
    } catch (err) {
        console.warn('Pointer capture failed:', err);
    }
    // -----------------------------------------------------------------------------------------

    if (state.hideCreationTooltip) {
        state.hideCreationTooltip();
    }

    const subToolbar = document.getElementById('drawingSubToolbar');
    if (subToolbar && !subToolbar.classList.contains('hidden') && !subToolbar.classList.contains('sub-toolbar-collapsed')) {
        subToolbar.classList.add('sub-toolbar-collapsed');
    }

    const { redrawCallback, saveState, updateToolbarCallback } = callbacks;

    if (checkAndHandleSpenEraser(state, e, callbacks)) {
        document.addEventListener('pointermove', state.onPointerMove);
        document.addEventListener('pointerup', state.onPointerUp);
        return;
    }

    const pos = utils.getMousePos(e, state);
    
    // Resolve if drawing is inside a sticker card
    let activeDrawingSticker = null;
    if (state.editingAnnotationsLayerId) {
        activeDrawingSticker = window.stickerApp.stickers.find(s => s.id === state.editingAnnotationsLayerId);
    } else if (window.stickerApp && window.stickerApp.stickers) {
        for (let i = window.stickerApp.stickers.length - 1; i >= 0; i--) {
            const s = window.stickerApp.stickers[i];
            if (pos.x >= s.x && pos.x <= s.x + s.w &&
                pos.y >= s.y && pos.y <= s.y + s.h) {
                activeDrawingSticker = s;
                break;
            }
        }
    }
    state.activeDrawingSticker = activeDrawingSticker;

    state.dragStartPos = pos;

    // --- Ghost Navigation Buttons Check ---
    for (let i = state.layers.length - 1; i >= 0; i--) {
        const layer = state.layers[i];
        if (layer.type === 'pdf' && layer.numPages > 1 && !state.layersToErase.has(layer)) {
            let testPos = pos;
            if (layer.rotation) {
                const center = { x: layer.x + layer.width / 2, y: layer.y + layer.height / 2 };
                const pivot = layer.pivot || { x: 0, y: 0 };
                const pivotX = center.x + pivot.x;
                const pivotY = center.y + pivot.y;
                testPos = geo.rotatePoint(pos, { x: pivotX, y: pivotY }, -layer.rotation);
            }

            const z = state.zoom;
            const btnSize = 24 / z;
            const padding = 6 / z;
            
            const rightX = layer.x + layer.width - btnSize - padding;
            const leftX = rightX - btnSize - padding;
            const btnY = layer.y + layer.height - btnSize - padding;
            
            const hitPad = 4 / z;
            
            if (testPos.y >= btnY - hitPad && testPos.y <= btnY + btnSize + hitPad) {
                const navigatePage = async (newPage) => {
                    if (!layer.renderedPages.has(newPage)) {
                        await utils.renderPdfPageToCanvas(layer, newPage);
                    }
                    layer.currentPage = newPage;
                    if (state.tileManager) state.tileManager.invalidateLayer(layer, state);
                    redrawCallback();
                    state.updateFloatingToolbar();
                };
                if (testPos.x >= rightX - hitPad && testPos.x <= rightX + btnSize + hitPad) {
                    if (layer.currentPage < layer.numPages) {
                        navigatePage(layer.currentPage + 1);
                    }
                    return;
                }
                if (testPos.x >= leftX - hitPad && testPos.x <= leftX + btnSize + hitPad) {
                    if (layer.currentPage > 1) {
                        navigatePage(layer.currentPage - 1);
                    }
                    return;
                }
            }
        }
    }
    // --------------------------------------

    // --- Track click count globally (needed for double-click detection on rulers etc.) ---
    {
        const now = Date.now();
        const CLICK_SPEED = 500, CLICK_RADIUS = 20;
        const timeDiff = now - (state.lastClickTime || 0);
        if (state.lastClickPos && timeDiff < CLICK_SPEED && Math.abs(pos.x - state.lastClickPos.x) < CLICK_RADIUS && Math.abs(pos.y - state.lastClickPos.y) < CLICK_RADIUS) {
            state.clickCount = (state.clickCount || 0) + 1;
        } else {
            state.clickCount = 1;
        }
        state.lastClickTime = now;
        state.lastClickPos = pos;
    }
    // ----------------------------------------------------------------------------------

    // --- Ruler Hit Test ---
    if (state.rulers && state.rulers.length > 0 && !state.isDrawing && state.activeTool !== 'eraser' && state.activeTool !== 'laser' && e.button !== 1) {
        const hitPart = hitTest.getHitRulerPart(pos, state.rulers, state.zoom);
        if (hitPart) {
            if (hitPart.part === 'delete') {
                state.rulers = state.rulers.filter(r => r.id !== hitPart.ruler.id);
                if (state.saveViewState) state.saveViewState();
                redrawCallback();
                return;
            }
            if (hitPart.part === 'settings') {
                e.stopPropagation();
                showRulerSettings(hitPart.ruler, e.clientX, e.clientY, state, redrawCallback);
                redrawCallback();
                return;
            }

            // --- Double-click on pivot resets it to default ---
            if (hitPart.part === 'pivot' && state.clickCount === 2) {
                hitPart.ruler.pivotOffset = 0;
                hitPart.ruler.pivotOffsetY = 0;
                if (state.saveViewState) state.saveViewState();
                redrawCallback();
                return;
            }
            // --------------------------------------------------
            
            state.activeRuler = hitPart.ruler;
            state.rulerAction = hitPart.part;
            state.rulerStartPos = pos;
            state.rulerSnapFeedback = null;
            state.rulerDragOrigin = {
                x: hitPart.ruler.x,
                y: hitPart.ruler.y,
                angle: hitPart.ruler.angle || 0,
                mouseX: pos.x,
                mouseY: pos.y,
            };
            state.rulerPivotDragStart = {
                x: hitPart.ruler.pivotOffset || 0,
                y: hitPart.ruler.pivotOffsetY || 0,
                mouseX: pos.x,
                mouseY: pos.y,
            };

            // Изменение размера угольника считаем от прямого угла (x, y).
            if (hitPart.part === 'resize') {
                state.rulerResizeStartSize = hitPart.ruler.size || 0;
                state.rulerResizeStartDist = Math.max(1, Math.hypot(pos.x - hitPart.ruler.x, pos.y - hitPart.ruler.y));
            }
            
            const cos = Math.cos(hitPart.ruler.angle);
            const sin = Math.sin(hitPart.ruler.angle);
            const pivotOffset = hitPart.ruler.pivotOffset || 0;
            const pivotOffsetY = hitPart.ruler.pivotOffsetY || 0;
            const pWorldX = hitPart.ruler.x + pivotOffset * cos - pivotOffsetY * sin;
            const pWorldY = hitPart.ruler.y + pivotOffset * sin + pivotOffsetY * cos;
            state.rulerStartAngleOffset = hitPart.ruler.angle - Math.atan2(pos.y - pWorldY, pos.x - pWorldX);
            
            // Bring ruler to front
            state.rulers = state.rulers.filter(r => r.id !== hitPart.ruler.id);
            state.rulers.push(state.activeRuler);

            document.addEventListener('pointermove', state.onPointerMove);
            document.addEventListener('pointerup', state.onPointerUp);
            return;
        }
    }
    // --------------------------------------

    // --- Режим вращения 3D-фигуры прямо на доске ---
    if (state.rotatingGeo3dLayerId && !state.isDrawing && e.button !== 1) {
        const geoLayer = state.layers.find(l => l.id === state.rotatingGeo3dLayerId && l.type === 'geo3d');
        if (geoLayer) {
            const inside = pos.x >= geoLayer.x && pos.x <= geoLayer.x + geoLayer.width
                && pos.y >= geoLayer.y && pos.y <= geoLayer.y + geoLayer.height;
            if (inside) {
                state.selectedLayers = [geoLayer];
                state.currentAction = 'rotatingGeo3d';
                state.originalLayers = utils.cloneLayersForAction([geoLayer]);
                state.geo3dRotateDrag = {
                    layer: geoLayer,
                    startX: e.clientX,
                    startY: e.clientY,
                    startYaw: geoLayer.yaw || 0,
                    startPitch: geoLayer.pitch || 0,
                };
                if (state.canvas) state.canvas.style.cursor = 'grabbing';
                document.addEventListener('pointermove', state.onPointerMove);
                document.addEventListener('pointerup', state.onPointerUp);
                return;
            } else {
                state.rotatingGeo3dLayerId = null;
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                redrawCallback();
            }
        } else {
            state.rotatingGeo3dLayerId = null;
        }
    }

    // --- Интерактивная перемотка графика Механики прямо на доске (scrubbing!) ---
    if (state.activeTool === 'select' && !state.isDrawing && e.button === 0 && state.layers?.length) {
        const gHit = hitTestBoardMechanicsGraph(state.layers, pos);
        if (gHit) {
            state.selectedLayers = [gHit.layer];
            state.currentAction = 'scrubbingMechanicsGraph';
            state.mechanicsGraphScrub = { layer: gHit.layer };
            scrubBoardMechanicsGraph(state, gHit.layer, pos);
            if (state.canvas) state.canvas.style.cursor = 'ew-resize';
            document.addEventListener('pointermove', state.onPointerMove);
            document.addEventListener('pointerup', state.onPointerUp);
            return;
        }
    }

    // --- Кнопки на карточке графика ---
    if (state.layers && state.selectedLayers && state.selectedLayers.length > 0 && !state.isDrawing && e.button !== 1) {
        const plotHit = hitTest.getHitPlotButton(pos, state.selectedLayers, state.zoom);
        if (plotHit) {
            if (plotHit.part === 'delete') {
                state.layers = state.layers.filter(l => l.id !== plotHit.layer.id);
                state.selectedLayers = state.selectedLayers.filter(l => l.id !== plotHit.layer.id);
                if (state.tileManager) state.tileManager.clear();
                if (state.saveState) state.saveState({ type: 'deletion', before: [plotHit.layer], after: [] });
                if (state.saveViewState) state.saveViewState();
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                redrawCallback();
                return;
            }
            if (plotHit.part === 'settings') {
                import('./plotLayer.js?v=1.4.19').then((plot) => plot.openPlotEditor(state, plotHit.layer));
                return;
            }
        }
    }

    const isPanToolActive = state.activeTool === 'pan' && e.button === 0;
    const isMiddleMouseButton = e.pointerType === 'mouse' && e.button === 1;

    if (isPanToolActive || isMiddleMouseButton) {
        state.isPanning = true;
        state.lastPanPos = { x: e.clientX, y: e.clientY };
        // Don't override cursor when laser is active — keep it hidden
        if (state.activeTool !== 'laser') {
            state.canvas.style.cursor = getHandGrabbingCursor();
        }

        document.addEventListener('pointermove', state.onPointerMove);
        document.addEventListener('pointerup', state.onPointerUp);
        return;
    }

    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // Режим «Ножницы» прямо поверх PDF/картинки на холсте:
    // внутри документа — обводка/правка рамки; снаружи — свободное панорамирование доски!
    // (мультитач-зум двумя пальцами и колёсико мыши при этом продолжают работать нативно)
    if (state.snipSession) {
        const handled = state.snipSession.onPointerDown(pos, e);
        if (!handled) {
            state.isPanning = true;
            state.lastPanPos = { x: e.clientX, y: e.clientY };
            state.canvas.style.cursor = getHandGrabbingCursor();
        }
        document.addEventListener('pointermove', state.onPointerMove);
        document.addEventListener('pointerup', state.onPointerUp);
        return;
    }

    // В тетрадном режиме рисовать и писать можно на самом тетрадном листе
    // И поверх любых доп. материалов (PDF, картинок, карточек), положенных рядом с листом.
    // На пустом сером поле вокруг листа тот же жест работает как удобное панорамирование.
    if (state.canvasMode === 'notebook' && PAGE_DRAW_TOOLS.has(state.activeTool)) {
        if (!isInsideNotebookDrawableArea(state, pos)) {
            state.isPanning = true;
            state.lastPanPos = { x: e.clientX, y: e.clientY };
            if (state.activeTool !== 'laser') {
                state.canvas.style.cursor = getHandGrabbingCursor();
            }
            document.addEventListener('pointermove', state.onPointerMove);
            document.addEventListener('pointerup', state.onPointerUp);
            return;
        }
    }

    hideContextMenu();

    state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
    state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);

    if (state.activeTool === 'select') {
        document.addEventListener('pointermove', state.onPointerMove);
        document.addEventListener('pointerup', state.onPointerUp);

        // clickCount is already tracked by the global counter above — no double-counting here

        if (state.clickCount === 2 && e.button === 0) {
            let clickedLayer = hitTest.getLayerAtPosition(pos, state.layers, state.zoom, state.spatialGrid);
            if (clickedLayer && clickedLayer.parentId) {
                const parentSticker = state.layers.find(l => l.id === clickedLayer.parentId && l.type === 'sticker');
                if (parentSticker) {
                    if (state.editingAnnotationsLayerId !== parentSticker.id) {
                        if (window.stickerApp) {
                            const stickerObj = window.stickerApp.stickers.find(s => s.id === parentSticker.id);
                            if (stickerObj) {
                                window.stickerApp.selectSticker(stickerObj);
                                if (stickerObj.contentElement) {
                                    stickerObj.contentElement.contentEditable = true;
                                    stickerObj.isEditing = true;
                                    stickerObj.contentElement.focus();
                                }
                                return;
                            }
                        }
                    }
                }
            }
            if (state.editingAnnotationsLayerId && clickedLayer) {
                const parentLayer = state.layers.find(l => l.id === state.editingAnnotationsLayerId);
                const isChild = clickedLayer.parentId === state.editingAnnotationsLayerId;
                const isSamePage = parentLayer && parentLayer.type === 'pdf' ? clickedLayer.parentPage === parentLayer.currentPage : true;
                if (!isChild || !isSamePage) {
                    clickedLayer = null;
                }
            }
            if (clickedLayer && clickedLayer.type === 'plot') {
                // Двойной клик по графику открывает его настройки.
                state.selectedLayers = [clickedLayer];
                import('./plotLayer.js?v=1.4.19').then((plot) => plot.openPlotEditor(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'geo3d') {
                // Двойной клик по 3D-фигуре открывает интерактивный 3D-редактор.
                state.selectedLayers = [clickedLayer];
                import('./geo3dLayer.js?v=1.4.20').then((g) => g.openGeo3dEditor(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'code') {
                // Двойной клик по виджету кода открывает редактор кода с песочницей.
                state.selectedLayers = [clickedLayer];
                import('./codeLayer.js?v=1.4.27').then((c) => c.openCodeEditor(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'table') {
                state.selectedLayers = [clickedLayer];
                import('./tableLayer.js?v=1.4.21').then((t) => t.startInlineTableEditing(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'curtain') {
                state.selectedLayers = [clickedLayer];
                import('./curtainLayer.js?v=1.4.21').then((c) => c.toggleCurtainReveal(state, clickedLayer));
                return;
            }
            if (clickedLayer && clickedLayer.type === 'intervalLine') {
                state.selectedLayers = [clickedLayer];
                import('./intervalLineLayer.js?v=1.4.22').then((m) => m.startInlineIntervalEditing(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'trigCircle') {
                state.selectedLayers = [clickedLayer];
                import('./trigCircleLayer.js?v=1.4.22').then((m) => m.startInlineTrigEditing(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'graph') {
                state.selectedLayers = [clickedLayer];
                import('./graphLayer.js?v=1.4.23').then((m) => m.openGraphEditor(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'circuit') {
                state.selectedLayers = [clickedLayer];
                import('./circuitLayer.js?v=1.4.27').then((m) => m.openCircuitEditor(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'numberLine') {
                state.selectedLayers = [clickedLayer];
                import('./numberLineLayer.js?v=1.4.26').then((m) => m.startInlineNumberLineEditing(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'coordPlane') {
                state.selectedLayers = [clickedLayer];
                import('./coordPlaneLayer.js?v=1.4.26').then((m) => m.startInlineCoordPlaneEditing(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'squaresTable') {
                state.selectedLayers = [clickedLayer];
                import('./squaresTableLayer.js?v=1.4.27').then((m) => m.startInlineSquaresEditing(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'periodicTable') {
                // Двойной клик по клетке элемента в Таблице Менделеева сразу выносит его интерактивную карточку рядом!
                state.selectedLayers = [clickedLayer];
                import('./chemWidgetsLayer.js?v=1.4.27').then((m) => {
                    const hitZ = m.hitTestPeriodicTableCell(clickedLayer, pos.x, pos.y);
                    if (hitZ !== null) {
                        clickedLayer.selectedZ = hitZ;
                        if (state.tileManager) state.tileManager.invalidateLayer(clickedLayer, state);
                        m.addChemElementToBoard(state, {
                            z: hitZ,
                            x: clickedLayer.x + clickedLayer.width + 220,
                            y: clickedLayer.y + 150,
                        });
                    } else {
                        m.startInlineChemWidgetEditing(state, clickedLayer);
                    }
                });
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && ['chemElement', 'solubilityTable'].includes(clickedLayer.type)) {
                state.selectedLayers = [clickedLayer];
                import('./chemWidgetsLayer.js?v=1.4.27').then((m) => m.startInlineChemWidgetEditing(state, clickedLayer));
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'refCard') {
                state.selectedLayers = [clickedLayer];
                import('./examReference.js?v=1.4.30').then((m) => m.openExamReference(state, { subject: clickedLayer.subject, exam: clickedLayer.exam })).catch(() => {});
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'planimetry') {
                state.selectedLayers = [clickedLayer];
                import('./planimetryLayer.js?v=1.4.33').then((m) => m.openPlanimetryEditor(state, clickedLayer)).catch(() => {});
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'optics') {
                state.selectedLayers = [clickedLayer];
                import('./opticsLayer.js?v=1.4.35').then((m) => m.openOpticsEditor(state, clickedLayer)).catch(() => {});
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'mechanics') {
                state.selectedLayers = [clickedLayer];
                import('./mechanicsLayer.js?v=1.4.40').then((m) => m.openMechanicsEditor(state, clickedLayer)).catch(() => {});
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'chemReaction') {
                state.selectedLayers = [clickedLayer];
                import('./chemReactionLayer.js?v=1.4.41').then((m) => m.openChemReactionEditor(state, clickedLayer)).catch(() => {});
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'chemOrganic') {
                state.selectedLayers = [clickedLayer];
                import('./chemOrganicLayer.js?v=1.4.41').then((m) => m.openChemOrganicEditor(state, clickedLayer)).catch(() => {});
                if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'formula') {
                // Двойной клик по формуле открывает её редактор.
                state.selectedLayers = [clickedLayer];
                openEditFormulaDialog(state, clickedLayer);
                if (state.redraw) state.redraw();
                return;
            }
            if (clickedLayer && clickedLayer.type === 'text') {
                state.selectedLayers = [clickedLayer];

                clickedLayer.isEditing = true;
                state.isEditingText = true;
                if (state.tileManager) state.tileManager.invalidateLayer(clickedLayer, state);
                // Блокируем следующий click, чтобы холст не забрал фокус у текстового редактора
                const blockClick = (ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    window.removeEventListener('click', blockClick, true);
                };
                window.addEventListener('click', blockClick, true);
                setTimeout(() => window.removeEventListener('click', blockClick, true), 200);

                // Критически важно: освобождаем захват указателя ДО установки фокуса
                try {
                    if (e && e.pointerId !== undefined && e.target && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) {
                        e.target.releasePointerCapture(e.pointerId);
                    }
                } catch (err) { }

                textTool.startEditing(state, clickedLayer, (isIntermediate, before, after) => {
                    if (isIntermediate) { redrawCallback(); state.updateFloatingToolbar(); if (state.syncTextEditorWithCanvas) state.syncTextEditorWithCanvas(state); return; }

                    state.isEditingText = false;
                    const finishedLayer = state.layers.find(l => l.id === clickedLayer.id);
                    if (finishedLayer) {
                        finishedLayer.isEditing = false;
                        if (state.tileManager) state.tileManager.invalidateLayer(finishedLayer, state);
                    }

                    if (before && after) {
                        saveState({ type: 'update', before, after });
                    }

                    redrawCallback();
                    state.updateFloatingToolbar();
                });
                redrawCallback();
                return;
            } else if (clickedLayer && clickedLayer.type === 'curve') {
                e.preventDefault();
                const closest = geo.findClosestPointOnCurveSegment(pos, clickedLayer);
                if (closest && closest.distance < (10 / state.zoom)) {
                    const before = utils.cloneLayersForAction([clickedLayer]);
                    if (state.tileManager) state.tileManager.invalidateLayer(clickedLayer, state);

                    const [p0, p1, p2, p3] = [clickedLayer.nodes[closest.segmentIndex].p, clickedLayer.nodes[closest.segmentIndex].h1, clickedLayer.nodes[closest.segmentIndex + 1].h2, clickedLayer.nodes[closest.segmentIndex + 1].p];
                    const newNodeP = geo.getPointOnBezier(closest.t, p0, p1, p2, p3);
                    const newNode = { p: newNodeP, h1: null, h2: null, type: 'smooth' };
                    clickedLayer.nodes.splice(closest.segmentIndex + 1, 0, newNode);
                    utils.smoothCurveHandles(clickedLayer.nodes);

                    if (state.tileManager) state.tileManager.invalidateLayer(clickedLayer, state);

                    const after = utils.cloneLayersForAction([clickedLayer]);
                    saveState({ type: 'update', before, after });
                    redrawCallback();
                }
                return;
            }
        }

        state.groupRotation = 0;
        let handle = hitTest.getHandleAtPosition(pos, state.selectedLayers, state.zoom, state.groupRotation);

        if (state.editingAnnotationsLayerId && state.selectedLayers.length === 1 && state.selectedLayers[0].id === state.editingAnnotationsLayerId) {
            handle = null;
        }

        if (handle) {
            document.querySelectorAll('.floating-toolbar:not(#floating-ruler-toolbar):not(#floating-sticker-toolbar):not(#floating-sticker-link-toolbar)').forEach(tb => tb.classList.remove('visible'));
            state.scalingHandle = handle;
            if (typeof handle === 'object' && (handle.type === 'curveNode' || handle.type === 'curveHandle')) {
                if (handle.type === 'curveNode' && state.selectedCurveNodeIndex !== handle.nodeIndex) { state.selectedCurveNodeIndex = handle.nodeIndex; }
                else if (handle.type === 'curveHandle') { state.selectedCurveNodeIndex = null; }
                state.currentAction = 'editingCurve';
                state.originalLayers = utils.cloneLayersForAction(state.selectedLayers);
            } else if (typeof handle === 'object' && handle.type === 'lineEndpoint') {
                const targetLine = state.selectedLayers[0];
                state.originalLayers = utils.cloneLayersForAction(state.selectedLayers);
                if (targetLine && targetLine.rotation) {
                    utils.applyTransformations(targetLine);
                }
                state.currentAction = 'editingLinePoint';
                state.canvas.style.cursor = 'crosshair';
            } else if (handle === 'pivot') {
                state.currentAction = 'movingPivot';
                state.canvas.style.cursor = 'none';
                state.originalLayers = utils.cloneLayersForAction(state.selectedLayers);
            } else if (handle === 'rotate') {
                state.currentAction = 'rotating';
                const box = geo.getGroupLogicalBoundingBox(state.selectedLayers);
                const centerX = box.x + box.width / 2, centerY = box.y + box.height / 2;
                let pivotX = centerX, pivotY = centerY;
                if (state.selectedLayers.length === 1 && state.selectedLayers[0].pivot) {
                    const layer = state.selectedLayers[0];
                    pivotX = centerX + layer.pivot.x;
                    pivotY = centerY + layer.pivot.y;
                }
                state.groupPivot = { x: pivotX, y: pivotY };
                state.rotationStartAngle = Math.atan2(pos.y - state.groupPivot.y, pos.x - state.groupPivot.x);
                state.originalLayers = utils.cloneLayersForAction(state.selectedLayers);
            } else {
                state.currentAction = 'scaling';
                state.originalBox = geo.getGroupLogicalBoundingBox(state.selectedLayers);
                state.originalLayers = utils.cloneLayersForAction(state.selectedLayers);
            }

            if (state.tileManager) {
                state.selectedLayers.forEach(layer => state.tileManager.invalidateLayer(layer, state));
            }

            prepareInteractionCache(state);
            return;
        }

        if (state.selectedLayers.length > 0) {
            const selectionBox = geo.getGroupBoundingBox(state.selectedLayers);
            if (selectionBox) {
                const rotation = hitTest.getSelectionRotation(state.selectedLayers, state.groupRotation);
                const center = { x: selectionBox.x + selectionBox.width / 2, y: selectionBox.y + selectionBox.height / 2 };
                const rotatedPos = geo.rotatePoint(pos, center, -rotation);
                const logicalBox = geo.getGroupLogicalBoundingBox(state.selectedLayers);

                const singleSel = state.selectedLayers.length === 1 ? state.selectedLayers[0] : null;
                const isHitSelectedBody = (singleSel && (singleSel.type === 'line' || singleSel.type === 'arrow'))
                    ? geo.isPointOnLineSegment(rotatedPos, singleSel, state.zoom)
                    : geo.isPointInRect(rotatedPos, logicalBox);

                if (isHitSelectedBody) {
                    if (state.editingAnnotationsLayerId && state.selectedLayers.length === 1 && state.selectedLayers[0].id === state.editingAnnotationsLayerId) {
                        document.querySelectorAll('.floating-toolbar:not(#floating-ruler-toolbar):not(#floating-sticker-toolbar):not(#floating-sticker-link-toolbar)').forEach(tb => tb.classList.remove('visible'));
                        state.currentAction = 'selectionBox';
                        state.startPos = pos;
                        redrawCallback();
                        updateToolbarCallback();
                        state.updateFloatingToolbar();
                        return;
                    }

                    // Для интерактивных таблиц (Менделеева, растворимости, квадратов, карточек справочника) НЕ начинаем тяжёлое
                    // перетаскивание и снимок кэша прямо на pointerdown — ждём сдвиг > 6px,
                    // чтобы одиночный клик по клетке работал мгновенно и без фриза!
                    if (state.selectedLayers.length === 1 && INTERACTIVE_TABLE_TYPES.has(state.selectedLayers[0].type)) {
                        state.currentAction = 'pendingTableDrag';
                        state._pendingTableDrag = { clientX: e.clientX, clientY: e.clientY, layer: state.selectedLayers[0] };
                        return;
                    }

                    document.querySelectorAll('.floating-toolbar:not(#floating-ruler-toolbar):not(#floating-sticker-toolbar):not(#floating-sticker-link-toolbar)').forEach(tb => tb.classList.remove('visible'));

                    state.currentAction = 'moving';
                    state.canvas.style.cursor = getHandCursor();
                    state.originalLayers = utils.cloneLayersForAction(state.selectedLayers);

                    if (state.tileManager) {
                        state.selectedLayers.forEach(layer => state.tileManager.invalidateLayer(layer, state));
                    }

                    prepareInteractionCache(state);
                    return;
                }
            }
        }

        let clickedLayer = hitTest.getLayerAtPosition(pos, state.layers, state.zoom, state.spatialGrid);
        if (clickedLayer && clickedLayer.parentId) {
            const parentSticker = state.layers.find(l => l.id === clickedLayer.parentId && l.type === 'sticker');
            if (parentSticker) {
                if (state.editingAnnotationsLayerId !== parentSticker.id) {
                    if (window.stickerApp) {
                        const stickerObj = window.stickerApp.stickers.find(s => s.id === parentSticker.id);
                        if (stickerObj) {
                            window.stickerApp.selectSticker(stickerObj);
                            window.stickerApp.startDrag(stickerObj, e);
                            return;
                        }
                    }
                }
            }
        }
        if (state.editingAnnotationsLayerId && clickedLayer) {
            const parentLayer = state.layers.find(l => l.id === state.editingAnnotationsLayerId);
            const isChild = clickedLayer.parentId === state.editingAnnotationsLayerId;
            const isSamePage = parentLayer && parentLayer.type === 'pdf' ? clickedLayer.parentPage === parentLayer.currentPage : true;
            if (!isChild || !isSamePage) {
                clickedLayer = null;
            }
        }
        if (clickedLayer) {
            const isAlreadySelected = state.selectedLayers.some(l => l.id === clickedLayer.id);
            if (e.shiftKey) {
                if (isAlreadySelected) {
                    state.selectedLayers = state.selectedLayers.filter(l => l.id !== clickedLayer.id);
                } else {
                    state.selectedLayers.push(clickedLayer);
                }
                state.selectedCurveNodeIndex = null;

                if (state.selectedLayers.length > 1) {
                    const needsReset = state.selectedLayers.some(l => (l.rotation && l.rotation !== 0) || (l.pivot && (l.pivot.x !== 0 || l.pivot.y !== 0)));

                    if (needsReset) {
                        if (state.tileManager) state.selectedLayers.forEach(l => state.tileManager.invalidateLayer(l, state));

                        const before = utils.cloneLayersForAction(state.selectedLayers);
                        state.selectedLayers.forEach(layer => {
                            utils.applyTransformations(layer);
                        });
                        const after = utils.cloneLayersForAction(state.selectedLayers);

                        if (state.tileManager) state.selectedLayers.forEach(l => state.tileManager.invalidateLayer(l, state));

                        saveState({
                            type: 'update',
                            before: before,
                            after: after,
                        });
                    }
                }

            } else {
                if (!isAlreadySelected) {
                    state.selectedLayers = [clickedLayer];
                    state.selectedCurveNodeIndex = null;
                }
                if (state.editingAnnotationsLayerId && clickedLayer.id === state.editingAnnotationsLayerId) {
                    document.querySelectorAll('.floating-toolbar:not(#floating-ruler-toolbar):not(#floating-sticker-toolbar):not(#floating-sticker-link-toolbar)').forEach(tb => tb.classList.remove('visible'));
                    state.currentAction = 'selectionBox';
                    state.startPos = pos;
                } else if (state.selectedLayers.length === 1 && INTERACTIVE_TABLE_TYPES.has(state.selectedLayers[0].type)) {
                    state.currentAction = 'pendingTableDrag';
                    state._pendingTableDrag = { clientX: e.clientX, clientY: e.clientY, layer: state.selectedLayers[0] };
                } else {
                    document.querySelectorAll('.floating-toolbar:not(#floating-ruler-toolbar):not(#floating-sticker-toolbar):not(#floating-sticker-link-toolbar)').forEach(tb => tb.classList.remove('visible'));
                    state.currentAction = 'moving';
                    state.canvas.style.cursor = getHandCursor();
                    state.originalLayers = utils.cloneLayersForAction(state.selectedLayers);

                    if (state.tileManager) {
                        state.selectedLayers.forEach(layer => state.tileManager.invalidateLayer(layer, state));
                    }

                    prepareInteractionCache(state);
                }
            }
            redrawCallback();
            updateToolbarCallback();
            state.updateFloatingToolbar();
        } else {
            if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
                state.selectedLayers = [];
                state.selectedCurveNodeIndex = null;
            }
            state.currentAction = 'selectionBox';
            state.startPos = pos;
            redrawCallback();
            updateToolbarCallback();
            state.updateFloatingToolbar();
        }
    } else {
        document.addEventListener('pointermove', state.onPointerMove);
        document.addEventListener('pointerup', state.onPointerUp);

        state.selectedLayers = [];
        state.selectedCurveNodeIndex = null;
        updateToolbarCallback();
        state.updateFloatingToolbar();
        state.isDrawing = true;

        let finalPos = pos;
        const isSnappingTool = !['brush', 'smart-brush', 'curve'].includes(state.activeTool);
        const shouldSnap = isSnappingTool && ((state.snappingMode === 'manual' && e.altKey) || (state.snappingMode === 'auto' && !e.altKey));
        if (shouldSnap) {
            const SNAP_THRESHOLD = 10 / state.zoom;
            const snappedX = utils.snapToGrid(pos.x);
            const snappedY = utils.snapToGrid(pos.y);
            finalPos.x = (Math.abs(snappedX - pos.x) < SNAP_THRESHOLD) ? snappedX : pos.x;
            finalPos.y = (Math.abs(snappedY - pos.y) < SNAP_THRESHOLD) ? snappedY : pos.y;
        }

        if (state.snapToRuler) {
            finalPos = utils.snapToRulers(finalPos, state.rulers, state.zoom);
        }
        
        state.startPos = finalPos;

        if (state.activeTool === 'curve') {
            if (!state.tempLayer || state.tempLayer.type !== 'curve') {
                state.currentAction = 'drawingCurve';
                state.tempLayer = { type: 'curve', nodes: [], color: state.activeColor, lineWidth: state.activeLineWidth, id: Date.now(), rotation: 0, pivot: { x: 0, y: 0 }, lineStyle: state.activeLineStyle };
                assignParentToTempLayer(state);
                const newNode = { p: { ...finalPos }, h1: { ...finalPos }, h2: { ...finalPos }, type: 'smooth' };
                state.tempLayer.nodes.push(newNode);
            } else {
                const lastNode = state.tempLayer.nodes[state.tempLayer.nodes.length - 1];
                const reflectedH1 = { x: 2 * lastNode.p.x - lastNode.h1.x, y: 2 * lastNode.p.y - lastNode.h1.y };
                const newNode = { p: { ...finalPos }, h1: { ...finalPos }, h2: reflectedH1, type: 'smooth' };
                state.tempLayer.nodes.push(newNode);
            }

            if (state.tempLayer.nodes.length === 3) {
                utils.smoothCurveHandles(state.tempLayer.nodes);
                const newLayer = utils.cloneLayersForAction([state.tempLayer])[0];
                delete newLayer.isEditing;
                state.layers.push(newLayer);

                if (state.tileManager) state.tileManager.invalidateLayer(newLayer, state);

                // Add to spatial grid so tileManager can find the layer
                if (state.spatialGrid) {
                    const box = geo.getTransformedBoundingBox(newLayer);
                    if (box) {
                        const startCol = Math.floor(box.x / 500);
                        const endCol = Math.floor((box.x + box.width) / 500);
                        const startRow = Math.floor(box.y / 500);
                        const endRow = Math.floor((box.y + box.height) / 500);
                        for (let r = startRow; r <= endRow; r++) {
                            for (let c = startCol; c <= endCol; c++) {
                                const cellKey = `${c}_${r}`;
                                if (!state.spatialGrid.has(cellKey)) state.spatialGrid.set(cellKey, []);
                                state.spatialGrid.get(cellKey).push(newLayer);
                            }
                        }
                    }
                }

                saveState({ type: 'creation', before: [], after: [newLayer] });
                state.selectedLayers = [newLayer];
                state.currentAction = 'none';
                state.tempLayer = null;
                state.isDrawing = false;
                document.querySelector('button[data-tool="select"]')?.click();
                state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
                state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
                redrawCallback();
                document.removeEventListener('pointermove', state.onPointerMove);
                document.removeEventListener('pointerup', state.onPointerUp);
            } else {
                state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
                state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
                tools.handleShapeDrawing(state.iCtx, state, finalPos, e);
            }
            return;
        }

        if (state.activeTool === 'text' && !state.isEditingText && e.button === 0) {
            let clickedLayer = hitTest.getLayerAtPosition(pos, state.layers, state.zoom, state.spatialGrid);
            if (state.editingAnnotationsLayerId && clickedLayer) {
                const parentLayer = state.layers.find(l => l.id === state.editingAnnotationsLayerId);
                const isChild = clickedLayer.parentId === state.editingAnnotationsLayerId;
                const isSamePage = parentLayer && parentLayer.type === 'pdf' ? clickedLayer.parentPage === parentLayer.currentPage : true;
                if (!isChild || !isSamePage) {
                    clickedLayer = null;
                }
            }
            if (clickedLayer && clickedLayer.type === 'text') {
                state.selectedLayers = [clickedLayer];

                clickedLayer.isEditing = true;
                state.isEditingText = true;
                state.isDrawing = false; // Сбрасываем флаг, чтобы тайл перерендерился синхронно без текста
                if (state.tileManager) state.tileManager.invalidateLayer(clickedLayer, state);
                
                // ИЗМЕНЕНИЕ: Переключаем инструмент на "Выделение", чтобы при клике мимо не создавалась новая рамка
                const selectButton = document.querySelector('button[data-tool="select"]');
                if (selectButton) { 
                    state.activeTool = 'select';
                    document.querySelectorAll('.toolbar button').forEach(btn => btn.classList.remove('active'));
                    selectButton.classList.add('active');
                    state.canvas.style.cursor = 'default';
                    state.canvas.classList.remove('cursor-brush', 'cursor-eraser');
                    if (callbacks.updateToolbarCallback) callbacks.updateToolbarCallback();
                }

                // Блокируем следующий click, чтобы холст не забрал фокус у текстового редактора
                const blockClick = (ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    window.removeEventListener('click', blockClick, true);
                };
                window.addEventListener('click', blockClick, true);
                setTimeout(() => window.removeEventListener('click', blockClick, true), 200);

                // Критически важно: освобождаем захват указателя ДО установки фокуса
                try {
                    if (e && e.pointerId !== undefined && e.target && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) {
                        e.target.releasePointerCapture(e.pointerId);
                    }
                } catch (err) { }

                textTool.startEditing(state, clickedLayer, (isIntermediate, before, after) => {
                    if (isIntermediate) { redrawCallback(); state.updateFloatingToolbar(); if (state.syncTextEditorWithCanvas) state.syncTextEditorWithCanvas(state); return; }
                    state.isEditingText = false;
                    const finishedLayer = state.layers.find(l => l.id === clickedLayer.id);
                    if (finishedLayer) {
                        finishedLayer.isEditing = false;
                        if (state.tileManager) state.tileManager.invalidateLayer(finishedLayer, state);
                    }
                    if (before && after) {
                        saveState({ type: 'update', before, after });
                    }
                    redrawCallback();
                    state.updateFloatingToolbar();
                });

                redrawCallback();
                return;            }
        }

        clearTimeout(state.shapeRecognitionTimer);
        state.shapeWasJustRecognized = false;
        state.layersToErase.clear();

        if (state.activeTool === 'brush' || state.activeTool === 'smart-brush') {
            state.tempLayer = { type: 'path', points: [], hasPressure: e.pointerType === 'pen', color: state.activeColor, lineWidth: state.activeLineWidth, id: Date.now(), rotation: 0, pivot: { x: 0, y: 0 }, lineStyle: state.activeLineStyle };
            assignParentToTempLayer(state);

            const point = [finalPos.x, finalPos.y];
            if (state.tempLayer.hasPressure) {
                const rawPressure = e.pressure > 0 ? e.pressure : 0.5;
                const pressure = rawPressure < 0.5 ? rawPressure * 2 : rawPressure + 0.5;
                point.push(pressure);
            }
            state.tempLayer.points.push(...point);
            state.lastBrushPoint = finalPos;
            // Smart-brush: track when the pointer last moved significantly
            state.lastSignificantMoveTime = Date.now();
            state.lastSignificantMovePos = { x: finalPos.x, y: finalPos.y };

        } else if (state.activeTool === 'eraser') {
            state.isDrawing = true;
            state.didErase = false;

            // --- ИЗМЕНЕНИЕ: Включаем DOM-курсор ---
            updateEraserCursor(e.clientX, e.clientY, state.zoom, true, state.activeEraserWidth);
            // --------------------------------------
        } else if (state.activeTool === 'laser') {
            state.isDrawing = true;
            state.laserStrokes = state.laserStrokes || [];
            const stroke = { points: [{ x: finalPos.x, y: finalPos.y, time: Date.now() }] };
            state.laserStrokes.push(stroke);
            state.laserStroke = stroke;
            state.laserPointerPos = { x: finalPos.x, y: finalPos.y };
            if (state.startLaserPointerLoop) {
                state.startLaserPointerLoop();
            }
        }
        
        // ВАЖНО: Моментально отрисовываем фигуру или её превью, чтобы избежать мерцания в момент длинного клика/касания
        const isShapeTool = !['brush', 'smart-brush', 'eraser', 'select', 'pan', 'text', 'curve'].includes(state.activeTool);
        if ((state.isDrawing && isShapeTool) || state.currentAction.startsWith('drawing')) {
            tools.handleShapeDrawing(state.iCtx, state, finalPos, e);
        }
    }
}

export function draw(state, callbacks, e) {

    // Одно и то же pointermove приходит дважды: от слушателя на canvas и от
    // document (событие всплывает). Обрабатываем его только один раз.
    if (state._lastHandledPointerEvent === e) return;
    state._lastHandledPointerEvent = e;

    if (state.activePointers.size > 1 && e.pointerType === 'touch') return;
    if (state.isMultiTouching) return;

    // Запоминаем последнюю экранную позицию курсора: она нужна, чтобы
    // завершить кривую по Enter именно там, куда показывала направляющая.
    if (e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        state.lastPointerClientPos = { x: e.clientX, y: e.clientY };
    }

    if (!state.isPanning && !state.isDrawing && state.canvasMode === 'notebook' && PAGE_DRAW_TOOLS.has(state.activeTool)) {
        const pagePos = utils.getMousePos(e, state);
        if (!isInsideNotebookDrawableArea(state, pagePos)) return;
    }

    const { redrawCallback, saveViewStateCallback, drawBackgroundCallback } = callbacks;
    const dpr = window.devicePixelRatio || 1;

    if (state.isPanning) {
        if (!state.lastPanPos) state.lastPanPos = { x: e.clientX, y: e.clientY };
        const dx = e.clientX - state.lastPanPos.x;
        const dy = e.clientY - state.lastPanPos.y;

        state.panX += dx;
        state.panY += dy;
        
        state.lastPanPos.x = e.clientX;
        state.lastPanPos.y = e.clientY;

        // Фон перерисовывается внутри redrawCallback (main.js: redraw -> drawBackground),
        // поэтому отдельный вызов здесь давал двойную отрисовку на каждый ход панорамы.
        redrawCallback();

        state.updateFloatingToolbar();
        if (saveViewStateCallback) {
            saveViewStateCallback();
        }
        return;
    }

    if (state.snipSession && state.snipSession.dragMode) {
        state.snipSession.onPointerMove(utils.getMousePos(e, state));
        return;
    }

    if (state.activeTool === 'laser') {
        const events = (typeof e.getCoalescedEvents === 'function') ? e.getCoalescedEvents() : null;
        const samples = (events && events.length) ? events : [e];

        for (const sample of samples) {
            const pos = utils.getMousePos(sample, state);
            state.laserPointerPos = pos;

            if (state.isDrawing) {
                if (!state.laserStrokes) state.laserStrokes = [];
                if (!state.laserStroke) {
                    state.laserStroke = { points: [] };
                    state.laserStrokes.push(state.laserStroke);
                }
                const points = state.laserStroke.points;
                const last = points[points.length - 1];
                const minDistance = 0.5 / state.zoom;
                if (!last || Math.hypot(pos.x - last.x, pos.y - last.y) > minDistance) {
                    points.push({ x: pos.x, y: pos.y, time: Date.now() });
                }
            }
        }

        if (state.startLaserPointerLoop) {
            state.startLaserPointerLoop();
        }
        return;
    }

    if (state.activeRuler) {
        const pos = utils.getMousePos(e, state);
        if (state.rulerAction === 'body') {
            const origin = state.rulerDragOrigin || {
                x: state.activeRuler.x,
                y: state.activeRuler.y,
                angle: state.activeRuler.angle || 0,
                mouseX: state.rulerStartPos.x,
                mouseY: state.rulerStartPos.y,
            };
            const rawX = origin.x + (pos.x - origin.mouseX);
            const rawY = origin.y + (pos.y - origin.mouseY);
            const rawAngle = origin.angle;

            // Магнитная стыковка инструментов (грань-к-грани с автовыравниванием + скольжение + уголок-к-уголку).
            // Удержание Alt временно отключает магнит.
            let docked = null;
            if (!e.altKey && state.rulers && state.rulers.length > 1) {
                docked = rulerTools.computeRulerDockSnap(
                    { ...state.activeRuler, x: rawX, y: rawY, angle: rawAngle },
                    state.rulers,
                    state.zoom
                );
            }

            if (docked) {
                state.activeRuler.x = docked.x;
                state.activeRuler.y = docked.y;
                state.activeRuler.angle = docked.angle;
                state.rulerSnapFeedback = docked.feedback;
                syncRulerSettingsAngle();
            } else {
                state.activeRuler.x = rawX;
                state.activeRuler.y = rawY;
                state.activeRuler.angle = rawAngle;
                state.rulerSnapFeedback = null;
            }
            state.rulerStartPos = pos;
            state.canvas.style.cursor = getHandCursor();
        } else if (state.rulerAction === 'pivot') {
            const pStart = state.rulerPivotDragStart || {
                x: state.activeRuler.pivotOffset || 0,
                y: state.activeRuler.pivotOffsetY || 0,
                mouseX: state.rulerStartPos.x,
                mouseY: state.rulerStartPos.y,
            };
            const dx = pos.x - pStart.mouseX;
            const dy = pos.y - pStart.mouseY;

            // Переводим мировое смещение в локальные координаты инструмента
            const cos = Math.cos(-(state.activeRuler.angle || 0));
            const sin = Math.sin(-(state.activeRuler.angle || 0));
            const localDx = dx * cos - dy * sin;
            const localDy = dx * sin + dy * cos;

            const clamped = rulerTools.clampAndSnapPivot(
                state.activeRuler,
                pStart.x + localDx,
                pStart.y + localDy,
                state.zoom,
                !e.altKey
            );

            state.activeRuler.pivotOffset = clamped.x;
            state.activeRuler.pivotOffsetY = clamped.y;
            state.rulerStartPos = pos;
            state.rulerSnapFeedback = null;
            updateCursor(state, 'pivot');
        } else if (state.rulerAction === 'resize') {
            // Угольник тянется за середину гипотенузы: размер растёт
            // пропорционально удалению от прямого угла.
            const dist = Math.hypot(pos.x - state.activeRuler.x, pos.y - state.activeRuler.y);
            const startDist = state.rulerResizeStartDist || 0;
            const startSize = state.rulerResizeStartSize || state.activeRuler.size || 0;
            if (startDist > 0 && startSize > 0) {
                // С включённым «магнитом» размер прыгает по сантиметрам, иначе по миллиметрам.
                const step = state.activeRuler.snapEnabled ? rulerTools.MM * 10 : rulerTools.MM;
                const rawSize = startSize * (dist / startDist);
                state.activeRuler.size = rulerTools.clampSize(Math.round(rawSize / step) * step);
            }
            updateCursor(state, 'resize');
            syncRulerSettingsSize();
        } else if (state.rulerAction === 'rotate') {
            const cos = Math.cos(state.activeRuler.angle);
            const sin = Math.sin(state.activeRuler.angle);
            const pivotOffset = state.activeRuler.pivotOffset || 0;
            const pivotOffsetY = state.activeRuler.pivotOffsetY || 0;
            const pWorldX = state.activeRuler.x + pivotOffset * cos - pivotOffsetY * sin;
            const pWorldY = state.activeRuler.y + pivotOffset * sin + pivotOffsetY * cos;

            const angle = Math.atan2(pos.y - pWorldY, pos.x - pWorldX);
            let newAngle = angle + state.rulerStartAngleOffset;
            state.rulerSnapFeedback = null;

            if (state.activeRuler.snapEnabled || e.shiftKey) {
                const snapAngle = (state.activeRuler.snapAngle || 15) * Math.PI / 180;
                newAngle = Math.round(newAngle / snapAngle) * snapAngle;
            } else if (!e.altKey && state.rulers && state.rulers.length > 1) {
                const cosTmp = Math.cos(newAngle);
                const sinTmp = Math.sin(newAngle);
                const tmpTool = {
                    ...state.activeRuler,
                    angle: newAngle,
                    x: pWorldX - pivotOffset * cosTmp + pivotOffsetY * sinTmp,
                    y: pWorldY - pivotOffset * sinTmp - pivotOffsetY * cosTmp,
                };
                const rotSnap = rulerTools.computeRulerRotateSnap(tmpTool, state.rulers, state.zoom);
                if (rotSnap) {
                    newAngle = rotSnap.angle;
                    state.rulerSnapFeedback = rotSnap.feedback;
                }
            }
            state.activeRuler.angle = newAngle;

            // Restore pivot world position
            const cosNew = Math.cos(newAngle);
            const sinNew = Math.sin(newAngle);
            state.activeRuler.x = pWorldX - pivotOffset * cosNew + pivotOffsetY * sinNew;
            state.activeRuler.y = pWorldY - pivotOffset * sinNew - pivotOffsetY * cosNew;
            
            updateCursor(state, 'rotate');
            syncRulerSettingsAngle();
        }
        callbacks.redrawCallback();
        return;
    }

    if (state.currentAction === 'pendingTableDrag' && state._pendingTableDrag) {
        const distPx = Math.hypot(
            e.clientX - state._pendingTableDrag.clientX,
            e.clientY - state._pendingTableDrag.clientY
        );
        if (distPx < 6) {
            return;
        }
        // Пользователь действительно тянет таблицу — переходим в обычное перетаскивание.
        state._pendingTableDrag = null;
        document.querySelectorAll('.floating-toolbar:not(#floating-ruler-toolbar):not(#floating-sticker-toolbar):not(#floating-sticker-link-toolbar)').forEach(tb => tb.classList.remove('visible'));
        state.currentAction = 'moving';
        state.canvas.style.cursor = getHandCursor();
        state.originalLayers = utils.cloneLayersForAction(state.selectedLayers);
        if (state.tileManager) {
            state.selectedLayers.forEach(layer => state.tileManager.invalidateLayer(layer, state));
        }
        prepareInteractionCache(state);
    }

    if (state.isInteracting) {
        const pos = utils.getMousePos(e, state);

        state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
        state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);

        state.iCtx.drawImage(state.cacheCanvas, 0, 0);

        switch (state.currentAction) {
            case 'editingCurve': actions.handleEditCurve(state, pos, e); break;
            case 'editingLinePoint': actions.handleEditLinePoint(state, pos, e); break;
            case 'movingPivot': actions.handleMovePivot(state, pos); break;
            case 'rotating': actions.handleRotate(state, pos, e); break;
            case 'moving': 
                state.canvas.style.cursor = getHandCursor();
                actions.handleMove(state, pos, e); 
                break;
            case 'scaling': actions.handleScale(state, pos, e); break;
        }

        if (state.editingAnnotationsLayerId) {
            const sticker = window.stickerApp.stickers.find(s => s.id === state.editingAnnotationsLayerId);
            if (sticker) {
                sticker.renderDrawing();
            }
        }

        state.iCtx.save();
        state.iCtx.scale(dpr, dpr);
        state.iCtx.translate(state.panX, state.panY);
        state.iCtx.scale(state.zoom, state.zoom);

        if (state.transformGroup && state.transformGroup.length > 1 && state.groupRotation && state.groupPivot) {
            state.iCtx.save();
            state.iCtx.translate(state.groupPivot.x, state.groupPivot.y);
            state.iCtx.rotate(state.groupRotation);
            state.iCtx.translate(-state.groupPivot.x, -state.groupPivot.y);
        }

        const activeGroup = state.transformGroup || state.selectedLayers;
        activeGroup.forEach(layer => {
            if (layer.parentId && !state.selectedLayers.some(l => l.id === layer.id)) {
                const parent = state.layers.find(p => p.id === layer.parentId);
                if (parent && parent.type === 'pdf' && parent.currentPage !== layer.parentPage) return;
            }
            drawLayer(state.iCtx, layer, state);
        });

        if (state.transformGroup && state.transformGroup.length > 1 && state.groupRotation && state.groupPivot) {
            state.iCtx.restore();
        }

        drawSelectionBox(state.iCtx, state.selectedLayers, state);
        state.iCtx.restore();

        return;
    }

    if (state.currentAction === 'scrubbingMechanicsGraph' && state.mechanicsGraphScrub) {
        const pos = utils.getMousePos(e, state);
        scrubBoardMechanicsGraph(state, state.mechanicsGraphScrub.layer, pos);
        return;
    }

    if (state.currentAction === 'rotatingGeo3d' && state.geo3dRotateDrag) {
        const drag = state.geo3dRotateDrag;
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        // Интуитивное вращение: движение вправо поворачивает переднюю грань вправо
        drag.layer.yaw = drag.startYaw - dx * 0.011;
        drag.layer.pitch = Math.max(-1.45, Math.min(1.45, drag.startPitch + dy * 0.011));
        drag.layer._geo3dCache = null;
        if (state.tileManager) state.tileManager.invalidateLayer(drag.layer, state);
        callbacks.redrawCallback();
        return;
    }

    if (state.currentAction === 'drawingCurve') {
        const pos = utils.getMousePos(e, state);
        state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
        state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);

        if (state.isDrawing && state.tempLayer) {
            const nodes = state.tempLayer.nodes;
            const currentNode = nodes[nodes.length - 1];

            currentNode.h1 = { ...pos };

            currentNode.h2 = {
                x: 2 * currentNode.p.x - pos.x,
                y: 2 * currentNode.p.y - pos.y
            };
        }

        if (state.activeDrawingSticker) {
            const sticker = state.activeDrawingSticker;
            state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
            state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
            sticker.renderDrawing();
            
            const mockState = {
                ...state,
                zoom: state.zoom,
                panX: -state.zoom * sticker.x,
                panY: -state.zoom * sticker.y
            };
            tools.handleShapeDrawing(sticker.ctx, mockState, pos, e);
        } else {
            tools.handleShapeDrawing(state.iCtx, state, pos, e);
        }
        return;
    }

    if (checkAndHandleSpenEraser(state, e, callbacks)) {
        return;
    }

    const pos = utils.getMousePos(e, state);

    if (state.currentAction !== 'none' || state.isDrawing) {
        if (state.isEditingText && (state.currentAction === 'moving' || state.currentAction === 'scaling')) {
            const textarea = textTool.getEditorTextarea();
            if (textarea) textarea.style.pointerEvents = 'none';
        }

        const shouldSnap = (state.snappingMode === 'manual' && e.altKey) || (state.snappingMode === 'auto' && !e.altKey);
        if (!shouldSnap) { state.snapPoint = null; }

        switch (state.currentAction) {
            case 'selectionBox':
                state.selectionBox = {
                    x: state.startPos.x,
                    y: state.startPos.y,
                    width: pos.x - state.startPos.x,
                    height: pos.y - state.startPos.y
                };
                if (state.editingAnnotationsLayerId && window.stickerApp) {
                    const sticker = window.stickerApp.stickers.find(s => s.id === state.editingAnnotationsLayerId);
                    if (sticker) {
                        sticker.renderDrawing();
                    }
                }
                state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
                state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
                state.iCtx.save();
                state.iCtx.scale(dpr, dpr);
                state.iCtx.translate(state.panX, state.panY);
                state.iCtx.scale(state.zoom, state.zoom);
                state.iCtx.strokeStyle = 'rgba(0, 122, 255, 0.8)';
                state.iCtx.fillStyle = 'rgba(0, 122, 255, 0.1)';
                state.iCtx.lineWidth = 1 / state.zoom;
                state.iCtx.beginPath();
                state.iCtx.rect(state.startPos.x, state.startPos.y, state.selectionBox.width, state.selectionBox.height);
                state.iCtx.fill();
                state.iCtx.stroke();
                state.iCtx.restore();
                return;
        }

        const isShapeTool = !['brush', 'smart-brush', 'eraser', 'select', 'pan'].includes(state.activeTool);

        if ((state.isDrawing && isShapeTool) || state.currentAction.startsWith('drawing')) {
            let finalPos = pos;
            if (state.snapToRuler) finalPos = utils.snapToRulers(finalPos, state.rulers, state.zoom);

            if (state.activeDrawingSticker) {
                const sticker = state.activeDrawingSticker;
                state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
                state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
                sticker.renderDrawing();
                
                const mockState = {
                    ...state,
                    zoom: state.zoom,
                    panX: -state.zoom * sticker.x,
                    panY: -state.zoom * sticker.y
                };
                tools.handleShapeDrawing(sticker.ctx, mockState, finalPos, e);
            } else {
                state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
                state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
                tools.handleShapeDrawing(state.iCtx, state, finalPos, e);
            }
        }
        else if (state.isDrawing) {
            // --- ANDROID GHOST FIX: Возможный баг с getCoalescedEvents на Android ---
            // На некоторых Android-устройствах Chrome getCoalescedEvents возвращает
            // координаты в физических пикселях (unscaled), а не в CSS-пикселях, 
            // что приводит к двойному или уменьшенному рисованию (призракам).
            // Используем только само событие.
            const events = [e];
            // ------------------------------------------------------------------------

            if (state.activeTool === 'brush' || state.activeTool === 'smart-brush') {
                for (const subEvent of events) {
                    let subPos = utils.getMousePos(subEvent, state);
                    if (state.snapToRuler) subPos = utils.snapToRulers(subPos, state.rulers, state.zoom);
                    
                    const point = [subPos.x, subPos.y];

                    if (state.tempLayer.hasPressure) {
                        const rawPressure = subEvent.pressure > 0 ? subEvent.pressure : 0.5;
                        const pressure = rawPressure < 0.5 ? rawPressure * 2 : rawPressure + 0.5;
                        point.push(pressure);
                    }
                    state.tempLayer.points.push(...point);
                    state.lastBrushPoint = subPos;
                    // Smart-brush: update last significant move time if pointer moved enough
                    if (state.lastSignificantMovePos) {
                        const dx = subPos.x - state.lastSignificantMovePos.x;
                        const dy = subPos.y - state.lastSignificantMovePos.y;
                        if (dx * dx + dy * dy > 9) { // > 3px movement
                            state.lastSignificantMoveTime = Date.now();
                            state.lastSignificantMovePos = { x: subPos.x, y: subPos.y };
                        }
                    }
                }

                if (state.activeDrawingSticker) {
                    state.activeDrawingSticker.renderDrawing();
                } else {
                    const iCtx = state.iCtx;
                    iCtx.setTransform(1, 0, 0, 1, 0, 0);
                    iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);

                    iCtx.save();
                    iCtx.scale(dpr, dpr);
                    iCtx.translate(state.panX, state.panY);
                    iCtx.scale(state.zoom, state.zoom);

                    drawLayer(iCtx, state.tempLayer, state);
                    iCtx.restore();
                }

                if (state.activeTool === 'smart-brush') {
                    clearTimeout(state.shapeRecognitionTimer);
                    state.shapeRecognitionTimer = setTimeout(() => {
                        const recognizedShape = shapeRecognizer.recognizeShape(state.tempLayer.points, state.tempLayer.hasPressure);
                        if (recognizedShape) {
                            const newLayer = {
                                ...recognizedShape,
                                color: state.tempLayer.color,
                                lineWidth: state.tempLayer.lineWidth,
                                lineStyle: state.tempLayer.lineStyle
                            };
                            state.layers.push(newLayer);
                            if (state.tileManager) state.tileManager.invalidateLayer(newLayer, state);

                            if (state.spatialGrid) {
                                const box = geo.getTransformedBoundingBox(newLayer);
                                if (box) {
                                    const startCol = Math.floor(box.x / 500);
                                    const endCol = Math.floor((box.x + box.width) / 500);
                                    const startRow = Math.floor(box.y / 500);
                                    const endRow = Math.floor((box.y + box.height) / 500);
                                    for (let r = startRow; r <= endRow; r++) {
                                        for (let c = startCol; c <= endCol; c++) {
                                            const cellKey = `${c}_${r}`;
                                            if (!state.spatialGrid.has(cellKey)) state.spatialGrid.set(cellKey, []);
                                            state.spatialGrid.get(cellKey).push(newLayer);
                                        }
                                    }
                                }
                            }

                            state.tempLayer.points = [];
                            state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
                            state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
                            state.isDrawing = false;
                            state.shapeWasJustRecognized = true;
                            redrawCallback();
                            callbacks.saveState({ type: 'creation', before: [], after: [newLayer] });
                        }
                    }, 500);
                }
            } else if (state.activeTool === 'eraser') {
                let needsRedraw = false;

                // --- ИЗМЕНЕНИЕ: Обновляем DOM-курсор ---
                updateEraserCursor(e.clientX, e.clientY, state.zoom, true, state.activeEraserWidth);
                // ---------------------------------------

                for (const subEvent of events) {
                    const subPos = utils.getMousePos(subEvent, state);
                    const layerToErase = hitTest.getLayerForEraser(subPos, state.layers, state.zoom, state.spatialGrid, state.layerBBoxCache, state.activeEraserWidth);

                    if (layerToErase && !['image', 'pdf', 'plot', 'text', 'formula', 'geo3d', 'code', 'table', 'curtain', 'intervalLine', 'trigCircle', 'graph', 'circuit', 'numberLine', 'coordPlane', 'squaresTable', 'periodicTable', 'chemElement', 'solubilityTable', 'refCard', 'planimetry', 'optics', 'mechanics', 'chemReaction', 'chemOrganic'].includes(layerToErase.type) && !state.layersToErase.has(layerToErase)) {
                        state.layersToErase.add(layerToErase);
                        if (state.tileManager) state.tileManager.invalidateLayer(layerToErase, state);
                        state.didErase = true;
                        needsRedraw = true;
                    }
                }

                if (needsRedraw) {
                    redrawCallback();
                }
            }
        }
    } else {
        if (state.hoverCheckTimer) {
            clearTimeout(state.hoverCheckTimer);
        }
        state.hoverCheckTimer = setTimeout(() => {
            if (state.rulers && state.rulers.length > 0 && state.activeTool !== 'eraser') {
                const hitPart = hitTest.getHitRulerPart(pos, state.rulers, state.zoom);
                if (hitPart) {
                    if (hitPart.part === 'rotate') {
                        updateCursor(state, 'rotate');
                        return;
                    } else if (hitPart.part === 'pivot') {
                        updateCursor(state, 'pivot');
                        return;
                    } else if (hitPart.part === 'resize') {
                        updateCursor(state, 'resize');
                        return;
                    } else if (hitPart.part === 'body') {
                        state.canvas.style.cursor = getSelectCursor();
                        return;
                    } else if (hitPart.part === 'settings' || hitPart.part === 'delete') {
                        state.canvas.style.cursor = 'pointer';
                        return;
                    }
                }
            }

            const handle = (state.selectedLayers.length > 0)
                ? hitTest.getHandleAtPosition(pos, state.selectedLayers, state.zoom, state.groupRotation)
                : null;

            if (handle) {
                const rotation = hitTest.getSelectionRotation(state.selectedLayers, state.groupRotation);
                updateCursor(state, handle, rotation);
            } else {
                let layerAtPos = hitTest.getLayerAtPosition(pos, state.layers, state.zoom, state.spatialGrid);
                if (state.editingAnnotationsLayerId && layerAtPos) {
                    const parentLayer = state.layers.find(l => l.id === state.editingAnnotationsLayerId);
                    const isChild = layerAtPos.parentId === state.editingAnnotationsLayerId;
                    const isSamePage = parentLayer && parentLayer.type === 'pdf' ? layerAtPos.parentPage === parentLayer.currentPage : true;
                    if (!isChild || !isSamePage) {
                        layerAtPos = null;
                    }
                }
                const isOverSelectedLayer = layerAtPos && state.selectedLayers.some(l => l.id === layerAtPos.id);

                if (state.activeTool === 'eraser') {
                    // Do nothing, keep the custom SVG eraser cursor
                } else if (state.activeTool === 'pan') {
                    // Pan tool always shows hand cursor regardless of what's under the pointer
                    state.canvas.style.cursor = getHandCursor();
                } else if (state.activeTool === 'select') {
                    if (hitTestBoardMechanicsGraph(state.layers, pos)) {
                        state.canvas.style.cursor = 'ew-resize';
                    } else if (isOverSelectedLayer) {
                        state.canvas.style.cursor = getSelectCursor();
                    } else if (layerAtPos) {
                        // PDF and image show our select cursor, text shows text cursor
                        state.canvas.style.cursor = layerAtPos.type === 'text' ? 'text' : getSelectCursor();
                    } else {
                        state.canvas.style.cursor = getSelectCursor();
                    }
                } else {
                    // Для кисти, умной кисти и других инструментов —
                    // используем updateCursor, чтобы не потерять иконку-курсор
                    updateCursor(state, null);
                }
            }
        }, 50);
    }
}

export function stopDrawing(state, callbacks, e) {

    if (e.pointerId !== undefined) {
        state.activePointers.delete(e.pointerId);
    }

    if (state.snipSession && state.snipSession.dragMode) {
        state.snipSession.onPointerUp();
        document.removeEventListener('pointermove', state.onPointerMove);
        document.removeEventListener('pointerup', state.onPointerUp);
        return;
    }

    if (state.activeTool === 'laser') {
        state.isDrawing = false;
        state.laserStroke = null;
        state.laserPointerPos = null;
        // Fix: also handle panning cleanup when laser is active and user was panning
        if (state.isPanning) {
            state.isPanning = false;
            state.lastPanPos = null;
            state.cacheCtx.setTransform(1, 0, 0, 1, 0, 0);
            state.cacheCtx.clearRect(0, 0, state.cacheCanvas.width, state.cacheCanvas.height);
            callbacks.redrawCallback();
            // Restore laser cursor (hidden) after panning ends
            state.canvas.style.cursor = 'none';
        }
        document.removeEventListener('pointermove', state.onPointerMove);
        document.removeEventListener('pointerup', state.onPointerUp);
        return;
    }

    if (state.currentAction === 'scrubbingMechanicsGraph') {
        state.mechanicsGraphScrub = null;
        state.currentAction = 'none';
        if (state.canvas) state.canvas.style.cursor = getSelectCursor();
        document.removeEventListener('pointermove', state.onPointerMove);
        document.removeEventListener('pointerup', state.onPointerUp);
        return;
    }

    if (state.activeRuler) {
        state.activeRuler = null;
        state.rulerAction = null;
        state.rulerSnapFeedback = null;
        state.rulerDragOrigin = null;
        state.rulerPivotDragStart = null;
        if (state.saveViewState) state.saveViewState();
        updateCursor(state, null);
        callbacks.redrawCallback();
        document.removeEventListener('pointermove', state.onPointerMove);
        document.removeEventListener('pointerup', state.onPointerUp);
        return;
    }

    if (state.isInteracting) {
        // --- Обновляем текстовые слои после масштабирования/перемещения ---
        const textLayers = state.selectedLayers.filter(l => l.type === 'text');
        if (textLayers.length > 0 && (state.currentAction === 'scaling' || state.currentAction === 'moving')) {
            textLayers.forEach(layer => {
                layer.cachedImage = null; // clear stretched preview before reflow
                utils.createTextImage(layer).then(img => {
                    layer.cachedImage = img;
                    if (state.tileManager) state.tileManager.invalidateLayer(layer, state);
                    callbacks.redrawCallback();
                });
            });

            // Если текст редактируется — обновляем DOM-редактор с актуальными свойствами
            const editingText = textLayers.find(l => l.isEditing);
            if (editingText && state.syncTextEditorWithCanvas) {
                // Обновляем содержимое и стили редактора
                const editorDiv = textTool.getEditorTextarea();
                if (editorDiv) {
                    editorDiv.innerHTML = editingText.content || '';
                    textTool.updateEditorStyle(editingText);
                }
                state.syncTextEditorWithCanvas(state);
            }
        }

        state.isInteracting = false;
        state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
        state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
        state.cacheCtx.setTransform(1, 0, 0, 1, 0, 0);
        state.cacheCtx.clearRect(0, 0, state.cacheCanvas.width, state.cacheCanvas.height);

        // После масштабирования формулы перерисовываем её в новом размере,
        // чтобы картинка не растягивалась и оставалась чёткой.
        if (state.currentAction === 'scaling') {
            const formulas = state.selectedLayers.filter((l) => l && l.type === 'formula');
            if (formulas.length) {
                import('./formulaLayer.js?v=1.4.19').then(async (formulaLayer) => {
                    for (const layer of formulas) {
                        await formulaLayer.refreshFormulaResolution(layer);
                    }
                    if (state.tileManager) {
                        formulas.forEach((layer) => state.tileManager.invalidateLayer(layer, state));
                    }
                    if (state.redraw) state.redraw();
                }).catch(() => {});
            }
        }
    }

    if (state.currentAction === 'drawingCurve') {
        const pos = utils.getMousePos(e, state);

        if (!state.tempLayer || !state.tempLayer.nodes) {
            document.removeEventListener('pointermove', state.onPointerMove);
            document.removeEventListener('pointerup', state.onPointerUp);
            return;
        }

        const nodes = state.tempLayer.nodes;
        const currentNode = nodes[nodes.length - 1];

        const dragDistance = Math.hypot(pos.x - state.dragStartPos.x, pos.y - state.dragStartPos.y);
        if (state.isDrawing && dragDistance < 5 / state.zoom) {
            currentNode.h1 = { ...currentNode.p };
            currentNode.type = 'corner';
        }

        state.isDrawing = false;

        state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
        state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
        tools.handleShapeDrawing(state.iCtx, state, pos, e);

        document.removeEventListener('pointermove', state.onPointerMove);
        document.removeEventListener('pointerup', state.onPointerUp);

        return;
    }

    if (state.isMultiTouching) return;

    const { redrawCallback, saveState, updateToolbarCallback } = callbacks;

    if (checkAndHandleSpenEraser(state, e, callbacks)) {
        state.isDrawing = false;
        state.currentAction = 'none';
        return;
    }

    const isMultiStepTool = ['parallelogram', 'triangle', 'parallelepiped', 'pyramid', 'truncated-pyramid', 'trapezoid', 'frustum', 'truncated-sphere'].includes(state.activeTool);

    if (isMultiStepTool && state.isDrawing) {
        state.isDrawing = false;
        const rawEnd = utils.getMousePos(e, state);
        let finalStart = { ...state.startPos };
        let finalEnd = rawEnd;

        // Привязка к сетке должна применяться и при фиксации шага, иначе
        // фигура "прыгает" с привязанного превью на сырые координаты.
        const shouldSnapEnd = (state.snappingMode === 'manual' && e.altKey) || (state.snappingMode === 'auto' && !e.altKey);
        if (shouldSnapEnd) {
            const snapThreshold = 10 / state.zoom;
            const snappedX = utils.snapToGrid(finalEnd.x);
            const snappedY = utils.snapToGrid(finalEnd.y);
            finalEnd = {
                x: (Math.abs(snappedX - finalEnd.x) < snapThreshold) ? snappedX : finalEnd.x,
                y: (Math.abs(snappedY - finalEnd.y) < snapThreshold) ? snappedY : finalEnd.y
            };
        }

        const commonProps = { color: state.activeColor, lineWidth: state.activeLineWidth, fillColor: state.activeFillColor, id: Date.now(), rotation: 0, pivot: { x: 0, y: 0 }, lineStyle: state.activeLineStyle };
        if (state.activeDrawingSticker) {
            commonProps.parentId = state.activeDrawingSticker.id;
            commonProps._parentRef = state.activeDrawingSticker.canvasState.layers.find(l => l.id === state.activeDrawingSticker.id);
            commonProps.parentPage = 1;
        }

        if (!state.currentAction.startsWith('drawing')) {
            switch (state.activeTool) {
                case 'parallelogram': state.currentAction = 'drawingParallelogramSlant'; state.tempLayer = { type: 'parallelogram', x: Math.min(finalEnd.x, finalStart.x), y: Math.min(finalEnd.y, finalStart.y), width: Math.abs(finalEnd.x - finalStart.x), height: Math.abs(finalEnd.y - finalStart.y), slantOffset: 0, ...commonProps }; break;
                case 'triangle': state.currentAction = 'drawingTriangleApex'; state.tempLayer = { type: 'triangle', p1: finalStart, p2: finalEnd, p3: finalEnd, ...commonProps }; break;
                case 'parallelepiped': state.currentAction = 'drawingParallelepipedDepth'; state.tempLayer = { type: 'parallelepiped', x: Math.min(finalEnd.x, finalStart.x), y: Math.min(finalEnd.y, finalStart.y), width: Math.abs(finalEnd.x - finalStart.x), height: Math.abs(finalEnd.y - finalStart.y), depthOffset: { x: 0, y: 0 }, ...commonProps }; break;
                case 'pyramid': {
                    const startX = Math.min(finalStart.x, finalEnd.x); const startY = Math.min(finalStart.y, finalEnd.y);
                    const width = Math.abs(finalEnd.x - finalStart.x); const height = Math.abs(finalEnd.y - finalStart.y);
                    const depth = { x: width * 0.3, y: -height * 0.3 };
                    const perspectiveBase = {
                        p1: { x: startX, y: startY + height },
                        p2: { x: startX + width, y: startY + height },
                        p3: { x: startX + width + depth.x, y: startY + height + depth.y },
                        p4: { x: startX + depth.x, y: startY + height + depth.y }
                    };
                    state.currentAction = 'drawingPyramidApex';
                    state.tempLayer = { type: 'pyramid', base: perspectiveBase, apex: { x: startX + width / 2, y: startY }, ...commonProps };
                    break;
                }
                case 'truncated-pyramid': {
                    const startX = Math.min(finalStart.x, finalEnd.x); const startY = Math.min(finalStart.y, finalEnd.y);
                    const width = Math.abs(finalEnd.x - finalStart.x); const height = Math.abs(finalEnd.y - finalStart.y);
                    const depth = { x: width * 0.3, y: -height * 0.3 };
                    const perspectiveBase = {
                        p1: { x: startX, y: startY + height },
                        p2: { x: startX + width, y: startY + height },
                        p3: { x: startX + width + depth.x, y: startY + height + depth.y },
                        p4: { x: startX + depth.x, y: startY + height + depth.y }
                    };
                    state.currentAction = 'drawingTruncatedPyramidApex';
                    state.tempLayer = { type: 'truncated-pyramid', base: perspectiveBase, apex: { x: startX + width / 2, y: startY }, top: null, ...commonProps };
                    break;
                }
                case 'trapezoid': state.currentAction = 'drawingTrapezoidP3'; state.tempLayer = { type: 'trapezoid', p1: finalStart, p2: finalEnd, p3: finalEnd, p4: finalStart, ...commonProps }; break;
                case 'frustum': {
                    const fw = Math.abs(finalEnd.x - finalStart.x); const fh = Math.abs(finalEnd.y - finalStart.y);
                    const rx1 = fw / 2; const ry1 = rx1 * 0.3;
                    state.currentAction = 'drawingFrustum';
                    state.tempLayer = { type: 'frustum', cx: Math.min(finalStart.x, finalEnd.x) + rx1, baseY: Math.max(finalStart.y, finalEnd.y) - ry1, topY: Math.max(finalStart.y, finalEnd.y) - ry1, rx1, ry1, rx2: 0, ry2: 0, ...commonProps };
                    break;
                }
                case 'truncated-sphere': {
                    const tw = Math.abs(finalEnd.x - finalStart.x); const th = Math.abs(finalEnd.y - finalStart.y);
                    const sx = tw / 2; const sy = th / 2;
                    state.currentAction = 'drawingTruncatedSphere';
                    state.tempLayer = { type: 'truncated-sphere', cx: Math.min(finalStart.x, finalEnd.x) + sx, cy: Math.min(finalStart.y, finalEnd.y) + sy, rx: sx, ry: sy, cutY: Math.max(finalStart.y, finalEnd.y), cutR: 0, cutRy: 0, ...commonProps };
                    break;
                }
            }
            if (state.showCreationTooltip && TOOLTIP_MESSAGES[state.currentAction]) {
                state.showCreationTooltip(TOOLTIP_MESSAGES[state.currentAction], finalEnd, state);
            }
            return;
        }
    }

    if (state.currentAction.startsWith('drawing')) {
        let finalPos = utils.getMousePos(e, state);

        // Та же привязка, что и в превью (tools.handleShapeDrawing):
        // иначе следующий шаг фиксируется по сырым координатам.
        const shouldSnapStep = (state.snappingMode === 'manual' && e.altKey) || (state.snappingMode === 'auto' && !e.altKey);
        if (shouldSnapStep) {
            const snapThreshold = 10 / state.zoom;
            const snappedX = utils.snapToGrid(finalPos.x);
            const snappedY = utils.snapToGrid(finalPos.y);
            finalPos = {
                x: (Math.abs(snappedX - finalPos.x) < snapThreshold) ? snappedX : finalPos.x,
                y: (Math.abs(snappedY - finalPos.y) < snapThreshold) ? snappedY : finalPos.y
            };
        }

        let isFinalStep = false;
        let createdLayer = null;

        if (state.currentAction === 'drawingParallelogramSlant') {
            const finalSlant = finalPos.x - (state.tempLayer.x + state.tempLayer.width / 2);
            state.tempLayer.slantOffset = finalSlant; createdLayer = state.tempLayer; isFinalStep = true;
        } else if (state.currentAction === 'drawingTriangleApex') {
            state.tempLayer.p3 = finalPos; createdLayer = state.tempLayer; isFinalStep = true;
        } else if (state.currentAction === 'drawingParallelepipedDepth') {
            state.tempLayer.depthOffset = { x: finalPos.x - (state.tempLayer.x + state.tempLayer.width), y: finalPos.y - state.tempLayer.y }; createdLayer = state.tempLayer; isFinalStep = true;
        } else if (state.currentAction === 'drawingPyramidApex') {
            state.tempLayer.apex = finalPos; createdLayer = state.tempLayer; isFinalStep = true;
        } else if (state.currentAction === 'drawingTruncatedPyramidApex') {
            state.tempLayer.apex = finalPos; state.currentAction = 'drawingTruncatedPyramidTop';
            if (state.showCreationTooltip) state.showCreationTooltip(TOOLTIP_MESSAGES[state.currentAction], finalPos, state);
        } else if (state.currentAction === 'drawingTruncatedPyramidTop') {
            const { base, apex } = state.tempLayer;
            const totalHeight = Math.abs(apex.y - base.p1.y);
            const cutHeight = Math.abs(finalPos.y - base.p1.y);
            const ratio = Math.max(0.05, Math.min(0.95, cutHeight / totalHeight));
            const interpolate = (p1, p2) => ({ x: p1.x + (p2.x - p1.x) * ratio, y: p1.y + (p2.y - p1.y) * ratio });
            state.tempLayer.top = { p1: interpolate(base.p1, apex), p2: interpolate(base.p2, apex), p3: interpolate(base.p3, apex), p4: interpolate(base.p4, apex) };
            delete state.tempLayer.apex;
            createdLayer = state.tempLayer; isFinalStep = true;
        } else if (state.currentAction === 'drawingTrapezoidP3') {
            state.tempLayer.p3 = finalPos; state.currentAction = 'drawingTrapezoidP4';
            if (state.showCreationTooltip) state.showCreationTooltip(TOOLTIP_MESSAGES[state.currentAction], finalPos, state);
        } else if (state.currentAction === 'drawingTrapezoidP4') {
            state.tempLayer.p4 = finalPos; createdLayer = state.tempLayer; isFinalStep = true;
        } else if (state.currentAction === 'drawingFrustum') {
            state.tempLayer.topY = finalPos.y;
            state.tempLayer.rx2 = Math.abs(finalPos.x - state.tempLayer.cx);
            state.tempLayer.ry2 = state.tempLayer.rx2 * 0.3;
            createdLayer = state.tempLayer; isFinalStep = true;
        } else if (state.currentAction === 'drawingTruncatedSphere') {
            state.tempLayer.cutY = finalPos.y;
            const h = Math.abs(state.tempLayer.cutY - state.tempLayer.cy);
            const ratioY = h / state.tempLayer.ry;
            if (ratioY >= 1) { state.tempLayer.cutR = 0; }
            else { state.tempLayer.cutR = state.tempLayer.rx * Math.sqrt(1 - ratioY * ratioY); }
            state.tempLayer.cutRy = state.tempLayer.cutR * 0.3;
            createdLayer = state.tempLayer; isFinalStep = true;
        }

        if (isFinalStep) {
            if (createdLayer) {
                const newLayer = utils.cloneLayersForAction([createdLayer])[0];
                state.layers.push(newLayer);
                if (state.tileManager) state.tileManager.invalidateLayer(newLayer, state);

                // Add to spatial grid
                if (state.spatialGrid) {
                    const box = geo.getTransformedBoundingBox(newLayer);
                    if (box) {
                        const startCol = Math.floor(box.x / 500);
                        const endCol = Math.floor((box.x + box.width) / 500);
                        const startRow = Math.floor(box.y / 500);
                        const endRow = Math.floor((box.y + box.height) / 500);
                        for (let r = startRow; r <= endRow; r++) {
                            for (let c = startCol; c <= endCol; c++) {
                                const cellKey = `${c}_${r}`;
                                if (!state.spatialGrid.has(cellKey)) state.spatialGrid.set(cellKey, []);
                                state.spatialGrid.get(cellKey).push(newLayer);
                            }
                        }
                    }
                }

                saveState({ type: 'creation', before: [], after: [newLayer] });
            }
            state.currentAction = 'none';
            state.tempLayer = null;
            if (state.hideCreationTooltip) state.hideCreationTooltip();
        }
        redrawCallback();
    }

    if (state.currentAction === 'scrubbingMechanicsGraph' && state.mechanicsGraphScrub) {
        const pos = utils.getMousePos(e, state);
        scrubBoardMechanicsGraph(state, state.mechanicsGraphScrub.layer, pos);
        return;
    }

    if (state.currentAction === 'rotatingGeo3d' && state.geo3dRotateDrag) {
        const layer = state.geo3dRotateDrag.layer;
        if (state.originalLayers && state.originalLayers.length > 0 && layer) {
            const after = utils.cloneLayersForAction([layer]);
            saveState({ type: 'update', before: state.originalLayers, after });
            if (state.saveViewState) state.saveViewState();
        }
        state.geo3dRotateDrag = null;
        state.currentAction = 'none';
        state.originalLayers = [];
        if (state.canvas) state.canvas.style.cursor = 'grab';
        document.removeEventListener('pointermove', state.onPointerMove);
        document.removeEventListener('pointerup', state.onPointerUp);
        redrawCallback();
        if (state.updateFloatingToolbar) state.updateFloatingToolbar();
        return;
    }

    document.removeEventListener('pointermove', state.onPointerMove);
    document.removeEventListener('pointerup', state.onPointerUp);

    state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
    state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);

    // ВАЖНО: Если мы завершили один из шагов сложной фигуры (но не саму фигуру целиком),
    // нам нужно сразу же отрисовать превью для следующего шага
    if (state.currentAction && state.currentAction.startsWith('drawing')) {
        const _finalPos = utils.getMousePos(e, state);
        tools.handleShapeDrawing(state.iCtx, state, _finalPos, e);
    }

    if (state.isEditingText) {
        const textarea = textTool.getEditorTextarea();
        if (textarea) textarea.style.pointerEvents = 'auto';
    }

    if (state.eraserAnimationId) {
        cancelAnimationFrame(state.eraserAnimationId);
        state.eraserAnimationId = null;
    }

    if (state.isPanning) {
        state.isPanning = false;
        state.lastPanPos = null;
        
        // Set cursor BEFORE redrawCallback to prevent flash of default browser cursor
        if (state.snipSession) {
            state.canvas.style.cursor = 'crosshair';
        } else if (state.activeTool === 'pan') {
            state.canvas.style.cursor = getHandCursor();
        } else if (state.activeTool !== 'eraser') {
            updateCursor(state, null);
        }

        state.cacheCtx.setTransform(1, 0, 0, 1, 0, 0);
        state.cacheCtx.clearRect(0, 0, state.cacheCanvas.width, state.cacheCanvas.height);
        redrawCallback();
    }

    if (state.currentAction === 'pendingTableDrag') {
        const single = state._pendingTableDrag?.layer || (state.selectedLayers.length === 1 ? state.selectedLayers[0] : null);
        state._pendingTableDrag = null;
        state.currentAction = 'none';
        document.removeEventListener('pointermove', state.onPointerMove);
        document.removeEventListener('pointerup', state.onPointerUp);
        const clickPos = utils.getMousePos(e, state);
        if (single && single.type === 'periodicTable') {
            import('./chemWidgetsLayer.js?v=1.4.27').then((m) => {
                const hitZ = m.hitTestPeriodicTableCell(single, clickPos.x, clickPos.y);
                if (hitZ !== null && hitZ !== single.selectedZ) {
                    const beforeSnap = utils.cloneLayersForAction([single]);
                    single.selectedZ = hitZ;
                    if (state.tileManager) state.tileManager.invalidateLayer(single, state);
                    saveState({ type: 'update', before: beforeSnap, after: utils.cloneLayersForAction([single]) });
                    if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                    redrawCallback();
                    if (state.saveViewState) state.saveViewState();
                }
            }).catch(() => {});
        } else if (single && single.type === 'solubilityTable') {
            import('./chemWidgetsLayer.js?v=1.4.27').then((m) => {
                const hitCell = m.hitTestSolubilityTableCell(single, clickPos.x, clickPos.y);
                if (hitCell && (hitCell.r !== single.selectedR || hitCell.c !== single.selectedC)) {
                    const beforeSnap = utils.cloneLayersForAction([single]);
                    single.selectedR = hitCell.r;
                    single.selectedC = hitCell.c;
                    if (state.tileManager) state.tileManager.invalidateLayer(single, state);
                    saveState({ type: 'update', before: beforeSnap, after: utils.cloneLayersForAction([single]) });
                    redrawCallback();
                    if (state.saveViewState) state.saveViewState();
                }
            }).catch(() => {});
        } else if (single && single.type === 'squaresTable') {
            import('./squaresTableLayer.js?v=1.4.27').then((m) => {
                const hitN = m.hitTestSquaresTableCell(single, clickPos.x, clickPos.y);
                if (hitN !== null && hitN !== single.highlightN) {
                    const beforeSnap = utils.cloneLayersForAction([single]);
                    single.highlightN = hitN;
                    if (state.tileManager) state.tileManager.invalidateLayer(single, state);
                    saveState({ type: 'update', before: beforeSnap, after: utils.cloneLayersForAction([single]) });
                    redrawCallback();
                    if (state.saveViewState) state.saveViewState();
                }
            }).catch(() => {});
        } else if (single && single.type === 'refCard') {
            import('./examReference.js?v=1.4.30').then((m) => {
                const hitIdx = m.hitTestRefCardItem(single, clickPos.x, clickPos.y);
                if (hitIdx !== null) {
                    const nextIdx = (single.highlightIdx === hitIdx) ? -1 : hitIdx;
                    const beforeSnap = utils.cloneLayersForAction([single]);
                    single.highlightIdx = nextIdx;
                    if (state.tileManager) state.tileManager.invalidateLayer(single, state);
                    saveState({ type: 'update', before: beforeSnap, after: utils.cloneLayersForAction([single]) });
                    redrawCallback();
                    if (state.saveViewState) state.saveViewState();
                }
            }).catch(() => {});
        }
        if (state.updateFloatingToolbar) state.updateFloatingToolbar();
        try {
            if (e && e.pointerId !== undefined && e.target && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) {
                e.target.releasePointerCapture(e.pointerId);
            }
        } catch (err) { }
        return;
    }

    const transformActions = ['rotating', 'scaling', 'moving', 'movingPivot', 'editingCurve', 'editingLinePoint'];
    if (transformActions.includes(state.currentAction)) {
        // ИЗМЕНЕНИЕ: Формируем группу для трансформации, включая дочерние элементы PDF
        state.transformGroup = new Set();
        state.selectedLayers.forEach(l => {
            if (l.id !== state.editingAnnotationsLayerId) {
                state.transformGroup.add(l);
            }
            if (l.type === 'pdf' || l.type === 'image' || l.type === 'sticker') {
                state.layers.filter(child => child.parentId === l.id).forEach(child => state.transformGroup.add(child));
            }
        });
        state.transformGroup = Array.from(state.transformGroup);

        // --- NEW: Delete out-of-bounds child layers ---
        const layersToDelete = [];
        state.transformGroup.forEach(layer => {
            if (layer.parentId) {
                const parent = state.layers.find(p => p.id === layer.parentId);
                if (parent && parent.type === 'sticker') {
                    const box = geo.getBoundingBox(layer);
                    if (box) {
                        const cx = box.x + box.width / 2;
                        const cy = box.y + box.height / 2;
                        const isOutside = cx < parent.x || cx > (parent.x + parent.width) ||
                                          cy < parent.y || cy > (parent.y + parent.height);
                        if (isOutside) {
                            layersToDelete.push(layer);
                        }
                    }
                }
            }
        });

        if (layersToDelete.length > 0) {
            const idsToDelete = new Set(layersToDelete.map(l => l.id));
            if (state.tileManager) {
                layersToDelete.forEach(l => state.tileManager.invalidateLayer(l, state));
            }
            state.layers = state.layers.filter(l => !idsToDelete.has(l.id));
            state.selectedLayers = state.selectedLayers.filter(l => !idsToDelete.has(l.id));
            state.transformGroup = state.transformGroup.filter(l => !idsToDelete.has(l.id));

            saveState({
                type: 'deletion',
                before: utils.cloneLayersForAction(layersToDelete),
                after: []
            });

            if (state.spatialGrid) {
                state.spatialGrid = utils.buildSpatialGrid(state.layers);
            }
        }
        // ----------------------------------------------

        state.originalTransformGroup = utils.cloneLayersForAction(state.transformGroup);
        if (state.currentAction === 'rotating') {
            if (state.transformGroup.length > 1 && state.groupRotation !== 0) {
                if (state.tileManager) state.transformGroup.forEach(layer => state.tileManager.invalidateLayer(layer, state));
                state.transformGroup.forEach((layer) => {
                    const box = geo.getBoundingBox(layer);
                    if (!box) return;
                    const originalCenter = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
                    const newCenter = geo.rotatePoint(originalCenter, state.groupPivot, state.groupRotation);
                    const dx = newCenter.x - originalCenter.x;
                    const dy = newCenter.y - originalCenter.y;
                    utils.translateLayer(layer, dx, dy);
                    layer.rotation = (layer.rotation || 0) + state.groupRotation;
                });
                if (state.tileManager) state.transformGroup.forEach(layer => state.tileManager.invalidateLayer(layer, state));
            }
            state.groupPivot = null;
            state.groupRotation = 0;
            
            // ВАЖНО: Применяем и запекаем `rotation` для деформируемых объектов (кривых/путей).
            // Это обновит их узлы физически, предотвращая рассинхронизацию интерфейса редактирования.
            if (state.tileManager) state.transformGroup.forEach(layer => state.tileManager.invalidateLayer(layer, state));
            state.transformGroup.forEach(layer => {
                utils.applyTransformations(layer);
            });
            if (state.tileManager) state.transformGroup.forEach(layer => state.tileManager.invalidateLayer(layer, state));
        }

        const endMousePos = utils.getMousePos(e, state);
        const dragDistance = Math.hypot(endMousePos.x - state.dragStartPos.x, endMousePos.y - state.dragStartPos.y);

        // Одиночный клик (без перетаскивания) по клетке интерактивной таблицы на доске:
        // мгновенно выбирает элемент / соль / число БЕЗ открытия лишнего меню настроек!
        if (state.currentAction === 'moving' && dragDistance < 5 / state.zoom && state.selectedLayers.length === 1) {
            const single = state.selectedLayers[0];
            if (single.type === 'periodicTable') {
                import('./chemWidgetsLayer.js?v=1.4.27').then((m) => {
                    const hitZ = m.hitTestPeriodicTableCell(single, endMousePos.x, endMousePos.y);
                    if (hitZ !== null && hitZ !== single.selectedZ) {
                        const beforeSnap = utils.cloneLayersForAction([single]);
                        single.selectedZ = hitZ;
                        if (state.tileManager) state.tileManager.invalidateLayer(single, state);
                        saveState({ type: 'update', before: beforeSnap, after: utils.cloneLayersForAction([single]) });
                        if (state.updateFloatingToolbar) state.updateFloatingToolbar();
                        redrawCallback();
                        if (state.saveViewState) state.saveViewState();
                    }
                }).catch(() => {});
            } else if (single.type === 'solubilityTable') {
                import('./chemWidgetsLayer.js?v=1.4.27').then((m) => {
                    const hitCell = m.hitTestSolubilityTableCell(single, endMousePos.x, endMousePos.y);
                    if (hitCell && (hitCell.r !== single.selectedR || hitCell.c !== single.selectedC)) {
                        const beforeSnap = utils.cloneLayersForAction([single]);
                        single.selectedR = hitCell.r;
                        single.selectedC = hitCell.c;
                        if (state.tileManager) state.tileManager.invalidateLayer(single, state);
                        saveState({ type: 'update', before: beforeSnap, after: utils.cloneLayersForAction([single]) });
                        redrawCallback();
                        if (state.saveViewState) state.saveViewState();
                    }
                }).catch(() => {});
            } else if (single.type === 'squaresTable') {
                import('./squaresTableLayer.js?v=1.4.27').then((m) => {
                    const hitN = m.hitTestSquaresTableCell(single, endMousePos.x, endMousePos.y);
                    if (hitN !== null && hitN !== single.highlightN) {
                        const beforeSnap = utils.cloneLayersForAction([single]);
                        single.highlightN = hitN;
                        if (state.tileManager) state.tileManager.invalidateLayer(single, state);
                        saveState({ type: 'update', before: beforeSnap, after: utils.cloneLayersForAction([single]) });
                        redrawCallback();
                        if (state.saveViewState) state.saveViewState();
                    }
                }).catch(() => {});
            } else if (single.type === 'refCard') {
                import('./examReference.js?v=1.4.30').then((m) => {
                    const hitIdx = m.hitTestRefCardItem(single, endMousePos.x, endMousePos.y);
                    if (hitIdx !== null) {
                        const nextIdx = (single.highlightIdx === hitIdx) ? -1 : hitIdx;
                        const beforeSnap = utils.cloneLayersForAction([single]);
                        single.highlightIdx = nextIdx;
                        if (state.tileManager) state.tileManager.invalidateLayer(single, state);
                        saveState({ type: 'update', before: beforeSnap, after: utils.cloneLayersForAction([single]) });
                        redrawCallback();
                        if (state.saveViewState) state.saveViewState();
                    }
                }).catch(() => {});
            }
        }

        if (state.currentAction === 'editingCurve' && dragDistance < 5 / state.zoom) {
        } else {
            if (state.currentAction === 'moving' || state.currentAction === 'scaling' || state.currentAction === 'rotating') {
                state.selectedLayers.forEach(layer => {
                    if (layer.type !== 'pdf' && layer.type !== 'image') {
                        utils.bindLayerToParent(state, layer);
                    }
                });
            }

            if (state.tileManager) {
                state.transformGroup.forEach(layer => state.tileManager.invalidateLayer(layer, state));
            }
            const finalLayers = utils.cloneLayersForAction(state.transformGroup);

            // Rebuild grid after transformation
            if (state.spatialGrid) {
                state.spatialGrid = utils.buildSpatialGrid(state.layers);
            }

            saveState({
                type: 'update',
                before: state.originalTransformGroup,
                after: finalLayers
            });
            if (state.currentAction === 'scaling' && state.selectedLayers.length === 1 && state.selectedLayers[0].type === 'pdf') {
                const layer = state.selectedLayers[0];
                utils.renderPdfPageToCanvas(layer, layer.currentPage).then(redrawCallback);
            }
        }
    }

    if (state.isEditingText) return;

    clearTimeout(state.shapeRecognitionTimer);

    if (state.isDrawing) {
        if (state.activeTool === 'brush' || state.activeTool === 'smart-brush') {
            const newLayer = state.tempLayer;

            // --- SMART-BRUSH: Attempt shape recognition before saving ---
            if (state.activeTool === 'smart-brush' && newLayer && newLayer.points.length > 1) {
                // Check if user held still at the end of the stroke (confirms intent)
                const heldAtEnd = state.lastSignificantMoveTime
                    ? (Date.now() - state.lastSignificantMoveTime > 400)
                    : false;
                const recognizedShape = shapeRecognizer.recognizeShape(newLayer.points, newLayer.hasPressure, heldAtEnd);
                if (recognizedShape) {
                    // Shape recognized — save the clean shape instead of the raw brush stroke
                    const shapeLayer = {
                        ...recognizedShape,
                        color: newLayer.color,
                        lineWidth: newLayer.lineWidth,
                        lineStyle: newLayer.lineStyle
                    };
                    if (newLayer.parentId) {
                        shapeLayer.parentId = newLayer.parentId;
                        shapeLayer._parentRef = newLayer._parentRef;
                        shapeLayer.parentPage = newLayer.parentPage;
                    }
                    utils.bindLayerToParent(state, shapeLayer);
                    state.layers.push(shapeLayer);
                    if (state.tileManager) state.tileManager.invalidateLayer(shapeLayer, state);

                    if (state.spatialGrid) {
                        const box = geo.getTransformedBoundingBox(shapeLayer);
                        if (box) {
                            const startCol = Math.floor(box.x / 500);
                            const endCol = Math.floor((box.x + box.width) / 500);
                            const startRow = Math.floor(box.y / 500);
                            const endRow = Math.floor((box.y + box.height) / 500);
                            for (let r = startRow; r <= endRow; r++) {
                                for (let c = startCol; c <= endCol; c++) {
                                    const cellKey = `${c}_${r}`;
                                    if (!state.spatialGrid.has(cellKey)) state.spatialGrid.set(cellKey, []);
                                    state.spatialGrid.get(cellKey).push(shapeLayer);
                                }
                            }
                        }
                    }

                    state.isDrawing = false;
                    state.currentAction = 'none';
                    state.tempLayer = null;
                    state.shapeWasJustRecognized = true;
                    redrawCallback();
                    saveState({ type: 'creation', before: [], after: [shapeLayer] });

                    document.removeEventListener('pointermove', state.onPointerMove);
                    document.removeEventListener('pointerup', state.onPointerUp);

                    if (state.interactionCanvas && state.iCtx) {
                        state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
                        state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
                    }

                    try {
                        if (e && e.pointerId !== undefined && e.target && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) {
                            e.target.releasePointerCapture(e.pointerId);
                        }
                    } catch (err) { /* ignore */ }

                    return;
                }
                // Shape NOT recognized — fall through to save as raw brush stroke
            }
            // ---------------------------------------------------------------

            if (newLayer && newLayer.points.length > 1) {
                utils.bindLayerToParent(state, newLayer);
                state.layers.push(newLayer);
                if (state.tileManager) state.tileManager.invalidateLayer(newLayer, state);

                if (state.spatialGrid) {
                    const box = geo.getTransformedBoundingBox(newLayer);
                    if (box) {
                        const startCol = Math.floor(box.x / 500);
                        const endCol = Math.floor((box.x + box.width) / 500);
                        const startRow = Math.floor(box.y / 500);
                        const endRow = Math.floor((box.y + box.height) / 500);
                        for (let r = startRow; r <= endRow; r++) {
                            for (let c = startCol; c <= endCol; c++) {
                                const cellKey = `${c}_${r}`;
                                if (!state.spatialGrid.has(cellKey)) state.spatialGrid.set(cellKey, []);
                                state.spatialGrid.get(cellKey).push(newLayer);
                            }
                        }
                    }
                }

                saveState({ type: 'creation', before: [], after: [newLayer] });
            }
            state.isDrawing = false;
            state.currentAction = 'none';
            state.tempLayer = null;
            redrawCallback();

            document.removeEventListener('pointermove', state.onPointerMove);
            document.removeEventListener('pointerup', state.onPointerUp);

            if (state.interactionCanvas && state.iCtx) {
                state.iCtx.setTransform(1, 0, 0, 1, 0, 0);
                state.iCtx.clearRect(0, 0, state.interactionCanvas.width, state.interactionCanvas.height);
                state.interactionCanvas.style.opacity = '0.99';
                setTimeout(() => { state.interactionCanvas.style.opacity = '1'; }, 10);
            }

            try {
                if (e && e.pointerId !== undefined && e.target && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) {
                    e.target.releasePointerCapture(e.pointerId);
                }
            } catch (err) {
                console.warn('Pointer release failed:', err);
            }

            return;
        }

        const rawEnd = utils.getMousePos(e, state);
        let finalStart = state.startPos;
        let finalEnd = rawEnd;

        // ... Snapping Logic ...
        const shouldSnap = (state.snappingMode === 'manual' && e.altKey) || (state.snappingMode === 'auto' && !e.altKey);
        if (shouldSnap) {
            const SNAP_THRESHOLD = 10 / state.zoom;
            const snappedEndX = utils.snapToGrid(rawEnd.x);
            const snappedEndY = utils.snapToGrid(rawEnd.y);
            finalEnd.x = (Math.abs(snappedEndX - rawEnd.x) < SNAP_THRESHOLD) ? snappedEndX : rawEnd.x;
            finalEnd.y = (Math.abs(snappedEndY - rawEnd.y) < SNAP_THRESHOLD) ? snappedEndY : rawEnd.y;
        }

        if (state.activeTool === 'eraser') {
            if (state.didErase) {
                // ... erase logic ...
                const layersToErase = utils.cloneLayersForAction(Array.from(state.layersToErase));
                if (state.tileManager) layersToErase.forEach(layer => state.tileManager.invalidateLayer(layer, state));
                const idsToErase = new Set(layersToErase.map(l => l.id));
                state.layers = state.layers.filter(layer => !idsToErase.has(layer.id));
                state.layersToErase.clear();

                saveState({ type: 'deletion', before: layersToErase, after: [] });

                // Rebuild grid
                state.spatialGrid = utils.buildSpatialGrid(state.layers);
            }
            // --- ИЗМЕНЕНИЕ: Скрываем DOM-курсор ---
            hideEraserCursor();
            // -------------------------------------
            redrawCallback();
        } else {
            let newLayer = null;
            const commonProps = { color: state.activeColor, fillColor: state.activeFillColor, lineWidth: state.activeLineWidth, id: Date.now(), rotation: 0, pivot: { x: 0, y: 0 }, lineStyle: state.activeLineStyle };
            switch (state.activeTool) {
                case 'rect': { const rect = { type: 'rect', x: Math.min(finalEnd.x, finalStart.x), y: Math.min(finalEnd.y, finalStart.y), width: Math.abs(finalEnd.x - finalStart.x), height: Math.abs(finalEnd.y - finalStart.y), ...commonProps }; if (rect.width > 5 || rect.height > 5) newLayer = rect; break; }
                case 'ellipse': { const rx = Math.abs(finalEnd.x - finalStart.x) / 2; const ry = e.shiftKey ? rx : Math.abs(finalEnd.y - finalStart.y) / 2; newLayer = { type: 'ellipse', cx: finalStart.x + (finalEnd.x - finalStart.x) / 2, cy: finalStart.y + (finalEnd.y - finalStart.y) / 2, rx, ry, ...commonProps }; if (rx < 2 || ry < 2) newLayer = null; break; }
                case 'sphere': { const rx = Math.abs(finalEnd.x - finalStart.x) / 2; const ry = e.shiftKey ? rx : Math.abs(finalEnd.y - finalStart.y) / 2; newLayer = { type: 'sphere', cx: finalStart.x + (finalEnd.x - finalStart.x) / 2, cy: finalStart.y + (finalEnd.y - finalStart.y) / 2, rx, ry, ...commonProps }; if (rx < 2 || ry < 2) newLayer = null; break; }
                case 'cone': { const rx = Math.abs(finalEnd.x - finalStart.x) / 2; const ry = rx * 0.3; newLayer = { type: 'cone', cx: finalStart.x + (finalEnd.x - finalStart.x) / 2, baseY: Math.max(finalStart.y, finalEnd.y) - ry, rx, ry, apex: { x: finalStart.x + (finalEnd.x - finalStart.x) / 2, y: Math.min(finalStart.y, finalEnd.y) }, ...commonProps }; break; }
                case 'rhombus': {
                    const x = Math.min(finalEnd.x, finalStart.x);
                    const y = Math.min(finalEnd.y, finalStart.y);
                    const width = Math.abs(finalEnd.x - finalStart.x);
                    const height = Math.abs(finalEnd.y - finalStart.y);
                    newLayer = {
                        type: 'rhombus',
                        p1: { x: x + width / 2, y: y },
                        p2: { x: x + width, y: y + height / 2 },
                        p3: { x: x + width / 2, y: y + height },
                        p4: { x: x, y: y + height / 2 },
                        ...commonProps
                    };
                    if (width < 5 || height < 5) newLayer = null;
                    break;
                }
                case 'text': {
                    const width = Math.abs(finalEnd.x - finalStart.x);
                    const height = Math.abs(finalEnd.y - finalStart.y);
                    if (width < 20 || height < 20) { state.isDrawing = false; redrawCallback(); return; }
                    const newTextLayer = {
                        type: 'text',
                        x: Math.min(finalEnd.x, finalStart.x),
                        y: Math.min(finalEnd.y, finalStart.y),
                        width: width,
                        height: height,
                        content: '',
                        color: state.activeTextColor,
                        fontSize: state.activeFontSize,
                        fontFamily: state.activeFontFamily,
                        align: state.activeTextAlign,
                        fontWeight: state.activeFontWeight,
                        fontStyle: state.activeFontStyle,
                        textDecoration: state.activeTextDecoration,
                        id: Date.now(),
                        rotation: 0,
                        pivot: { x: 0, y: 0 }
                    };
                    if (state.activeDrawingSticker) {
                        newTextLayer.parentId = state.activeDrawingSticker.id;
                        newTextLayer._parentRef = state.activeDrawingSticker.canvasState.layers.find(l => l.id === state.activeDrawingSticker.id);
                        newTextLayer.parentPage = 1;
                    }
                    utils.bindLayerToParent(state, newTextLayer);
                    state.layers.push(newTextLayer);
                    state.selectedLayers = [newTextLayer];
                    newTextLayer.isEditing = true;
                    state.isDrawing = true;
                    state.isEditingText = true;
                    state.justCreatedText = true;
                    state.isDrawing = false; // Отключаем, чтобы тайлы обновлялись синхронно без задваивания
                    if (state.tileManager) state.tileManager.invalidateLayer(newTextLayer, state);
                    
                    // ИЗМЕНЕНИЕ: Сразу переключаем на инструмент "Выделение" при создании текста
                    const selectButton = document.querySelector('button[data-tool="select"]');
                    if (selectButton) { 
                        // Меняем инструмент вручную, не вызывая click() на DOM-элементе, чтобы не сбить фокус
                        state.activeTool = 'select';
                        document.querySelectorAll('.toolbar button').forEach(btn => btn.classList.remove('active'));
                        selectButton.classList.add('active');
                        state.canvas.style.cursor = 'default';
                        state.canvas.classList.remove('cursor-brush', 'cursor-eraser');
                        if (callbacks.updateToolbarCallback) callbacks.updateToolbarCallback();
                    }

                    // ИЗМЕНЕНИЕ: Откладываем старт редактирования, чтобы браузер успел обработать pointerup
                    state.isEditingText = true; // Устанавливаем до старта
                    
                    // Блокируем следующий click, чтобы холст не забрал фокус у текстового редактора
                    const blockClick = (ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        window.removeEventListener('click', blockClick, true);
                    };
                    window.addEventListener('click', blockClick, true);
                    setTimeout(() => window.removeEventListener('click', blockClick, true), 200);

                    // Критически важно: освобождаем захват указателя ДО установки фокуса, 
                    // иначе браузер сбросит фокус с редактора обратно на холст при автоматическом освобождении захвата.
                    try {
                        if (e && e.pointerId !== undefined && e.target && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) {
                            e.target.releasePointerCapture(e.pointerId);
                        }
                    } catch (err) { }

                    textTool.startEditing(state, newTextLayer, (isIntermediate, before, after) => {
                        if (isIntermediate) { redrawCallback(); state.updateFloatingToolbar(); if (state.syncTextEditorWithCanvas) state.syncTextEditorWithCanvas(state); return; }
                        state.isEditingText = false;
                        const finishedLayer = state.layers.find(l => l.id === newTextLayer.id);
                        if (finishedLayer) {
                            finishedLayer.isEditing = false;
                            if (state.tileManager) state.tileManager.invalidateLayer(finishedLayer, state);
                        }
                        if (before && after) { saveState({ type: 'creation', before, after }); }
                        // Update grid
                        if (state.spatialGrid) {
                            state.spatialGrid = utils.buildSpatialGrid(state.layers);
                        }
                        redrawCallback();
                        state.updateFloatingToolbar();
                    });
                    
                    redrawCallback();
                    state.activeDrawingSticker = null;
                    return;
                }
                case 'line':
                case 'arrow': {
                    let endPt = { x: finalEnd.x, y: finalEnd.y };
                    if (e.shiftKey) {
                        const dx = endPt.x - finalStart.x;
                        const dy = endPt.y - finalStart.y;
                        const len = Math.hypot(dx, dy);
                        if (len > 0) {
                            const snapAngle = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
                            endPt.x = finalStart.x + len * Math.cos(snapAngle);
                            endPt.y = finalStart.y + len * Math.sin(snapAngle);
                        }
                    }
                    const seg = { type: state.activeTool, x1: finalStart.x, y1: finalStart.y, x2: endPt.x, y2: endPt.y, ...commonProps };
                    if (Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1) > 5) newLayer = seg;
                    break;
                }
            }
            if (newLayer) {
                utils.bindLayerToParent(state, newLayer);
                state.layers.push(newLayer);
                if (state.tileManager) state.tileManager.invalidateLayer(newLayer, state);

                // Add to spatial grid
                if (state.spatialGrid) {
                    const box = geo.getTransformedBoundingBox(newLayer);
                    if (box) {
                        const startCol = Math.floor(box.x / 500);
                        const endCol = Math.floor((box.x + box.width) / 500);
                        const startRow = Math.floor(box.y / 500);
                        const endRow = Math.floor((box.y + box.height) / 500);

                        for (let r = startRow; r <= endRow; r++) {
                            for (let c = startCol; c <= endCol; c++) {
                                const cellKey = `${c}_${r}`;
                                if (!state.spatialGrid.has(cellKey)) state.spatialGrid.set(cellKey, []);
                                state.spatialGrid.get(cellKey).push(newLayer);
                            }
                        }
                    }
                }

                saveState({ type: 'creation', before: [], after: [newLayer] });
            }
            state.isDrawing = false;
            state.currentAction = 'none';
            redrawCallback();
        }
    } else if (state.currentAction === 'selectionBox') {
        redrawCallback();
    } else {
        redrawCallback();
    }

    updateCursor(state, null);
    if (state.currentAction === 'selectionBox') {
        actions.endSelectionBox(state, utils.getMousePos(e, state), e);

        if (state.selectedLayers.length > 1) {
            const needsReset = state.selectedLayers.some(l => (l.rotation && l.rotation !== 0) || (l.pivot && (l.pivot.x !== 0 || l.pivot.y !== 0)));
            if (needsReset) {
                if (state.tileManager) state.selectedLayers.forEach(l => state.tileManager.invalidateLayer(l, state));
                const before = utils.cloneLayersForAction(state.selectedLayers);
                state.selectedLayers.forEach(layer => { utils.applyTransformations(layer); });
                const after = utils.cloneLayersForAction(state.selectedLayers);
                if (state.tileManager) state.selectedLayers.forEach(l => state.tileManager.invalidateLayer(l, state));
                saveState({ type: 'update', before: before, after: after });
            }
        }
        state.currentAction = 'none';
        state.selectionBox = null;
        if (state.editingAnnotationsLayerId && window.stickerApp) {
            const sticker = window.stickerApp.stickers.find(s => s.id === state.editingAnnotationsLayerId);
            if (sticker) {
                sticker.renderDrawing();
            }
        }
        redrawCallback();
    }

    state.updateFloatingToolbar();

    if (state.currentAction === 'selectionBox') {
        updateToolbarCallback();
    }

    const isMidShapeDrawing = state.currentAction.startsWith('drawing');
    if (!isMidShapeDrawing) {
        state.isDrawing = false;
        state.currentAction = 'none';
        state.tempLayer = null;
        if (state.hideCreationTooltip) {
            state.hideCreationTooltip();
        }
    }

    state.scalingHandle = null;
    state.startPos = null;
    state.originalBox = null;
    state.originalLayers = [];
    state.groupPivot = null;
    state.didErase = false;
    state.groupRotation = 0;
    state.snapPoint = null;
    state.redrawInteraction = null;
    state.activeDrawingSticker = null;

    // --- ANDROID FIX: Освобождаем захват указателя ---
    try {
        if (e && e.pointerId !== undefined && e.target && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) {
            e.target.releasePointerCapture(e.pointerId);
        }
    } catch (err) {
        console.warn('Pointer release failed:', err);
    }
    // -------------------------------------------------
}
// --- END OF FILE js/pointerHandlers.js ---