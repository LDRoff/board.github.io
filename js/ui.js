// --- START OF FILE js/ui.js ---

import * as geo from './geometry.js?v=1.4.19';
import * as layerManager from './layerManager.js?v=1.4.19';
import { getSelectionRotation } from './hitTest.js?v=1.4.19';
import { getEditorTextarea, getFormatState } from './text.js?v=1.4.19';
import { getEraserCursorStyle } from './utils.js?v=1.4.19';
import * as rulerTools from './rulerTools.js?v=1.4.19';
import { mathHasVariable } from './mathModel.js?v=1.4.19';

// --- Иконки-курсоры (загружаются из webp, конвертируются в PNG для курсора) ---
let brushCursorStyle = null;          // для обычной кисти
let smartBrushCursorStyle = null;     // для умной кисти
let handCursorStyle = null;           // для инструмента "рука" (pan)
let handGrabbingCursorStyle = null;   // для активного перемещения (grabbing)
let selectCursorStyle = null;         // для инструмента "выделение"
let rotateCursorStyle = null;         // для вращения объектов

/**
 * Загружает webp-иконку, рисует её на canvas заданного размера, возвращает PNG data URL.
 */
function webpToCursorDataURL(url, size = 40) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, size, size);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = reject;
        img.src = url;
    });
}

/**
 * Инициализирует курсоры из иконок. Вызывается один раз при старте.
 * После загрузки обновляет курсор на canvas, если инструмент уже активен.
 */
export async function loadIconCursors(canvasState) {
    const results = await Promise.allSettled([
        webpToCursorDataURL('icons_bord/icon-brush.webp', 40),       // [0]
        webpToCursorDataURL('icons_bord/icon-smartbrush.webp', 40),  // [1]
        webpToCursorDataURL('icons_bord/icon-hand.webp', 40),        // [2]
        webpToCursorDataURL('icons_bord/icon-cursor.webp', 40),      // [3]
        webpToCursorDataURL('icons_bord/icon-rotate.webp', 32),      // [4]
    ]);

    // Кончик кисти — нижний левый угол (~8% ширины, ~90% высоты)
    const brushHx = Math.round(40 * 0.08);
    const brushHy = Math.round(40 * 0.90);

    // Ладошка — центр (~40% ширины, ~25% высоты — основание пальцев)
    const handHx = Math.round(40 * 0.40);
    const handHy = Math.round(40 * 0.25);

    // Стрелка-курсор — верхний левый угол (кончик стрелки)
    const selectHx = Math.round(40 * 0.06);
    const selectHy = Math.round(40 * 0.04);

    if (results[0].status === 'fulfilled') {
        brushCursorStyle = `url('${results[0].value}') ${brushHx} ${brushHy}, auto`;
    } else {
        console.warn('Не удалось загрузить иконку кисти:', results[0].reason);
    }

    if (results[1].status === 'fulfilled') {
        smartBrushCursorStyle = `url('${results[1].value}') ${brushHx} ${brushHy}, auto`;
    } else {
        console.warn('Не удалось загрузить иконку умной кисти:', results[1].reason);
    }

    if (results[2].status === 'fulfilled') {
        handCursorStyle = `url('${results[2].value}') ${handHx} ${handHy}, grab`;
        // Для grabbing делаем ту же иконку, но можно добавить opacity-эффект через canvas позже
        handGrabbingCursorStyle = `url('${results[2].value}') ${handHx} ${handHy}, grabbing`;
    } else {
        console.warn('Не удалось загрузить иконку руки:', results[2].reason);
    }

    if (results[3].status === 'fulfilled') {
        selectCursorStyle = `url('${results[3].value}') ${selectHx} ${selectHy}, default`;
    } else {
        console.warn('Не удалось загрузить иконку курсора выделения:', results[3].reason);
    }

    if (results[4].status === 'fulfilled') {
        // Горячая точка — центр иконки вращения
        rotateCursorStyle = `url('${results[4].value}') 16 16, alias`;
    } else {
        console.warn('Не удалось загрузить иконку курсора вращения:', results[4].reason);
    }

    // Немедленно применить, если инструмент уже активен
    if (canvasState) {
        const tool = canvasState.activeTool;
        if (tool === 'brush' && brushCursorStyle) {
            canvasState.canvas.classList.remove('cursor-brush');
            canvasState.canvas.style.cursor = brushCursorStyle;
        } else if (tool === 'smart-brush' && smartBrushCursorStyle) {
            canvasState.canvas.classList.remove('cursor-brush');
            canvasState.canvas.style.cursor = smartBrushCursorStyle;
        } else if (tool === 'pan' && handCursorStyle) {
            canvasState.canvas.style.cursor = handCursorStyle;
        } else if (tool === 'select' && selectCursorStyle) {
            canvasState.canvas.style.cursor = selectCursorStyle;
        }
    }

    document.documentElement.style.setProperty('--cursor-grab', handCursorStyle || 'grab');
    document.documentElement.style.setProperty('--cursor-grabbing', handGrabbingCursorStyle || 'grabbing');
    document.documentElement.style.setProperty('--cursor-select', selectCursorStyle || 'default');
}

/**
 * Возвращает текущий стиль курсора ладони (для grabbing из pointerHandlers).
 */
export function getHandGrabbingCursor() {
    return handGrabbingCursorStyle || 'grabbing';
}

/**
 * Возвращает текущий стиль курсора ладони (для grab из toolbar/stopPan).
 */
export function getHandCursor() {
    return handCursorStyle || 'grab';
}

/**
 * Возвращает текущий стиль курсора выделения.
 */
export function getSelectCursor() {
    return selectCursorStyle || '';
}
// --- Конец блока иконок-курсоров ---


// --- НАЧАЛО ИЗМЕНЕНИЙ: Новая логика DOM-курсора ---
let cursorHead = null;
let cursorTail = null;

function initEraserCursorElements() {
    if (cursorHead) return;

    // Стили внедряем программно, чтобы не трогать CSS файлы
    const style = document.createElement('style');
    style.innerHTML = `
        .eraser-cursor-element {
            position: fixed;
            top: 0;
            left: 0;
            border-radius: 50%;
            pointer-events: none;
            z-index: 9999;
            transform: translate3d(-50%, -50%, 0);
            will-change: transform;
            display: none;
        }
        #eraser-head {
            background-color: rgba(255, 255, 255, 0.9);
            border: 2px solid #333;
            box-shadow: 0 0 4px rgba(0,0,0,0.3);
        }
        #eraser-tail {
            background-color: rgba(135, 206, 250, 0.4);
            /* Магия производительности: CSS Transition делает интерполяцию на GPU */
            transition: transform 0.08s cubic-bezier(0.2, 0, 0.4, 1); 
        }
        body.dark-theme #eraser-head {
            border-color: #fff;
            background-color: rgba(50, 50, 50, 0.9);
        }
    `;
    document.head.appendChild(style);

    cursorTail = document.createElement('div');
    cursorTail.id = 'eraser-tail';
    cursorTail.className = 'eraser-cursor-element';
    document.body.appendChild(cursorTail);

    cursorHead = document.createElement('div');
    cursorHead.id = 'eraser-head';
    cursorHead.className = 'eraser-cursor-element';
    document.body.appendChild(cursorHead);
}

export function updateEraserCursor(x, y, zoom, visible, eraserWidth = 40) {
    if (!cursorHead) initEraserCursorElements();

    if (!visible) {
        cursorHead.style.display = 'none';
        cursorTail.style.display = 'none';
        return;
    }

    const size = Math.max(10, eraserWidth * zoom);

    // Обновляем размеры
    const sizePx = `${size}px`;
    if (cursorHead.style.width !== sizePx) {
        cursorHead.style.width = sizePx;
        cursorHead.style.height = sizePx;
        // Хвост чуть больше для эффекта "свечения"
        cursorTail.style.width = `${size * 1.2}px`;
        cursorTail.style.height = `${size * 1.2}px`;
    }

    cursorHead.style.display = 'block';
    cursorTail.style.display = 'block';

    // Используем transform translate3d для аппаратного ускорения
    const transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;

    cursorHead.style.transform = transform;
    cursorTail.style.transform = transform;
}

export function hideEraserCursor() {
    if (cursorHead) {
        cursorHead.style.display = 'none';
        cursorTail.style.display = 'none';
    }
}

// Старая функция animateEraserTrail удалена, так как она вызывала лаги.
// --- КОНЕЦ ИЗМЕНЕНИЙ ---

function doRectsIntersect(rect1, rect2) {
    return !(rect2.left > rect1.right ||
        rect2.right < rect1.left ||
        rect2.top > rect1.bottom ||
        rect2.bottom < rect1.top);
}

export function positionElement(element, anchorRect, avoidRect = null) {
    const { innerWidth: vpWidth, innerHeight: vpHeight } = window;
    const { offsetWidth: elWidth, offsetHeight: elHeight } = element;
    const margin = 10;

    let left = anchorRect.left + (anchorRect.width / 2) - (elWidth / 2);
    if (left < margin) left = margin;
    if (left + elWidth > vpWidth - margin) left = vpWidth - elWidth - margin;

    const spaceAbove = anchorRect.top;
    const spaceBelow = vpHeight - anchorRect.bottom;
    let top;

    const preferredTop = anchorRect.top - elHeight - margin;
    const alternativeTop = anchorRect.bottom + margin;

    let topPositionIsOccupied = false;
    if (avoidRect) {
        const proposedRect = { left, top: preferredTop, right: left + elWidth, bottom: preferredTop + elHeight };
        if (doRectsIntersect(proposedRect, avoidRect)) {
            topPositionIsOccupied = true;
        }
    }

    let placedBelow = false;

    if (!topPositionIsOccupied && spaceAbove > elHeight + margin) {
        top = preferredTop;
    } else if (spaceBelow > elHeight + margin) {
        top = alternativeTop;
        placedBelow = true;
    } else if (spaceBelow > spaceAbove) {
        top = vpHeight - elHeight - margin;
        placedBelow = true;
    } else {
        top = preferredTop;
    }

    if (top < margin) top = margin;
    if (top + elHeight > vpHeight) top = vpHeight - elHeight - margin;

    element.style.left = `${left}px`;
    element.style.top = `${top}px`;

    // Сохраняем позицию тулбара относительно текста, чтобы выпадающие меню
    // знали, в какую сторону открываться
    element.dataset.toolbarPosition = placedBelow ? 'below' : 'above';
}

export function updateFloatingToolbar(state) {
    const textToolbar = document.getElementById('floating-text-toolbar');
    const selectionToolbar = document.getElementById('floating-selection-toolbar');
    const pdfToolbar = document.getElementById('floating-pdf-toolbar');
    const curveToolbar = document.getElementById('floating-curve-toolbar');
    const formulaToolbar = document.getElementById('floating-formula-toolbar');
    const plotToolbar = document.getElementById('floating-plot-toolbar');
    const geo3dToolbar = document.getElementById('floating-geo3d-toolbar');
    const codeToolbar = document.getElementById('floating-code-toolbar');
    const tableToolbar = document.getElementById('floating-table-toolbar');
    const curtainToolbar = document.getElementById('floating-curtain-toolbar');
    const intervalToolbar = document.getElementById('floating-interval-toolbar');
    const trigToolbar = document.getElementById('floating-trig-toolbar');
    const graphToolbar = document.getElementById('floating-graph-toolbar');
    const circuitToolbar = document.getElementById('floating-circuit-toolbar');
    const planimetryToolbar = document.getElementById('floating-planimetry-toolbar');
    const physicsToolbar = document.getElementById('floating-physics-toolbar');
    const smartWidgetToolbar = document.getElementById('floating-smart-widget-toolbar');

    textToolbar.classList.remove('visible');
    selectionToolbar.classList.remove('visible');
    pdfToolbar.classList.remove('visible');
    curveToolbar.classList.remove('visible');
    if (formulaToolbar) formulaToolbar.classList.remove('visible');
    if (plotToolbar) plotToolbar.classList.remove('visible');
    if (geo3dToolbar) geo3dToolbar.classList.remove('visible');
    if (codeToolbar) codeToolbar.classList.remove('visible');
    if (tableToolbar) tableToolbar.classList.remove('visible');
    if (curtainToolbar) curtainToolbar.classList.remove('visible');
    if (intervalToolbar) intervalToolbar.classList.remove('visible');
    if (trigToolbar) trigToolbar.classList.remove('visible');
    if (graphToolbar) graphToolbar.classList.remove('visible');
    if (circuitToolbar) circuitToolbar.classList.remove('visible');
    if (planimetryToolbar) planimetryToolbar.classList.remove('visible');
    if (physicsToolbar) physicsToolbar.classList.remove('visible');
    if (smartWidgetToolbar) smartWidgetToolbar.classList.remove('visible');

    // Пока элемент тащат, вращают или редактируют прямо на доске — панель не показываем.
    if (state.isInteracting || state.isEditingCode || state.isEditingWidget) return;

    if (state.isEditingText) {
        const editorDiv = getEditorTextarea();
        if (!editorDiv || editorDiv.style.display === 'none') return;

        textToolbar.classList.add('visible');

        const rect = editorDiv.getBoundingClientRect();
        const screenRect = {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            right: rect.right,
            bottom: rect.bottom
        };

        positionElement(textToolbar, screenRect);

        const format = getFormatState();
        if (format) {
            textToolbar.querySelector('[data-action="font-bold"]').classList.toggle('active', format.bold);
            textToolbar.querySelector('[data-action="font-italic"]').classList.toggle('active', format.italic);
            textToolbar.querySelector('[data-action="font-underline"]').classList.toggle('active', format.underline);
            
            const strikeBtn = textToolbar.querySelector('[data-action="font-strike"]');
            if (strikeBtn) strikeBtn.classList.toggle('active', format.strikeThrough);

            const superBtn = textToolbar.querySelector('[data-action="font-superscript"]');
            if (superBtn) superBtn.classList.toggle('active', format.superscript);
            
            const subBtn = textToolbar.querySelector('[data-action="font-subscript"]');
            if (subBtn) subBtn.classList.toggle('active', format.subscript);

            const styleDropdownBtn = textToolbar.querySelector('#style-dropdown-btn');
            if (styleDropdownBtn) {
                // Кнопка-триггер не подсвечивается: состояние видно по пунктам списка.
                styleDropdownBtn.classList.remove('active');
            }

            const indexDropdownBtn = textToolbar.querySelector('#index-dropdown-btn');
            if (indexDropdownBtn) {
                indexDropdownBtn.classList.remove('active');
            }

            textToolbar.querySelector('[data-action="align-left"]').classList.toggle('active', format.alignLeft);
            textToolbar.querySelector('[data-action="align-center"]').classList.toggle('active', format.alignCenter);
            textToolbar.querySelector('[data-action="align-right"]').classList.toggle('active', format.alignRight);

            const alignTrigger = textToolbar.querySelector('#align-dropdown-btn');
            if (alignTrigger) {
                const img = alignTrigger.querySelector('img');
                if (img) {
                    img.src = format.alignCenter
                        ? 'icons_bord/icon-center.webp'
                        : format.alignRight
                            ? 'icons_bord/icon-rightravn.webp'
                            : 'icons_bord/icon-leftravn.webp';
                }
                // Сама кнопка не подсвечивается — активный пункт выбирается в списке.
                alignTrigger.classList.remove('active');
            }

            const bulletBtn = textToolbar.querySelector('[data-action="list-bullet"]');
            if (bulletBtn) bulletBtn.classList.toggle('active', format.bulletList);
            const numberBtn = textToolbar.querySelector('[data-action="list-number"]');
            if (numberBtn) numberBtn.classList.toggle('active', format.numberList);

            const currentFont = String(format.fontName || '').trim().toLowerCase();
            textToolbar.querySelectorAll('#font-family-options button[data-font]').forEach(btn => {
                const family = String(btn.dataset.font || '').split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
                btn.classList.toggle('active', !!currentFont && family === currentFont);
            });

            const colorButtonSvg = textToolbar.querySelector('[data-action="pick-color"] circle');
            const colorButton = textToolbar.querySelector('[data-action="pick-color"]');
            if (format.foreColor) {
                if (colorButtonSvg) colorButtonSvg.style.fill = format.foreColor;
                if (colorButton) colorButton.style.borderBottom = `3px solid ${format.foreColor}`;
            } else if (colorButton) {
                colorButton.style.borderBottom = '';
            }

            const bgColorButtonSvg = textToolbar.querySelector('[data-action="pick-bg-color"] path:first-child');
            const bgColorButton = textToolbar.querySelector('[data-action="pick-bg-color"]');
            if (format.backColor && format.backColor !== 'rgba(0, 0, 0, 0)' && format.backColor !== 'transparent') {
                if (bgColorButtonSvg) bgColorButtonSvg.style.stroke = format.backColor;
                if (bgColorButton) bgColorButton.style.borderBottom = `3px solid ${format.backColor}`;
            } else {
                if (bgColorButtonSvg) bgColorButtonSvg.style.stroke = 'currentColor';
                if (bgColorButton) bgColorButton.style.borderBottom = '';
            }

            const fontSizeInput = document.getElementById('floatingFontSizeInput');
            if (fontSizeInput && format.fontSize && document.activeElement !== fontSizeInput) {
                fontSizeInput.value = format.fontSize;
            }

            const fontFamilyDisplay = document.getElementById('font-family-display');
            if (fontFamilyDisplay && format.fontName) {
                const cleanFontName = format.fontName.split(',')[0].replace(/['"]/g, '').trim();
                fontFamilyDisplay.textContent = cleanFontName;
            }
        }
        return;
    }

    // Пока активен режим «Ножницы» прямо на холсте, не показываем плавающие тулбары поверх документа
    if (state.snipSession) {
        return;
    }

    // Filter out sticker-type layers: stickers have their own floatingStickerToolbar and
    // should not trigger the general canvas toolbars (selection, text, curve, etc.)
    let selectedLayersForToolbar = (state.selectedLayers || []).filter(l => l && l.type !== 'sticker');
    const activeAnnotationParent = state.editingAnnotationsLayerId
        ? state.layers.find(l => l.id === state.editingAnnotationsLayerId)
        : null;
    if (selectedLayersForToolbar.length === 0 && activeAnnotationParent && (activeAnnotationParent.type === 'pdf' || activeAnnotationParent.type === 'image')) {
        selectedLayersForToolbar = [activeAnnotationParent];
    }

    const hasSelection = selectedLayersForToolbar.length > 0;
    const isSingleSelection = hasSelection && selectedLayersForToolbar.length === 1;
    const isSingleTextSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'text';
    const isSinglePdfSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'pdf';
    const isSingleCurveSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'curve';
    const isSingleFormulaSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'formula';
    const isSinglePlotSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'plot';
    const isSingleGeo3dSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'geo3d';
    const isSingleCodeSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'code';
    const isSingleTableSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'table';
    const isSingleCurtainSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'curtain';
    const isSingleIntervalSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'intervalLine';
    const isSingleTrigSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'trigCircle';
    const isSingleGraphSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'graph';
    const isSingleCircuitSelection = isSingleSelection && selectedLayersForToolbar[0].type === 'circuit';
    const isSinglePlanimetrySelection = isSingleSelection && selectedLayersForToolbar[0].type === 'planimetry';
    const isSinglePhysicsSelection = isSingleSelection && (selectedLayersForToolbar[0].type === 'optics' || selectedLayersForToolbar[0].type === 'mechanics');
    const SMART_WIDGET_TYPES = ['numberLine', 'coordPlane', 'squaresTable', 'periodicTable', 'chemElement', 'solubilityTable', 'refCard', 'chemReaction', 'chemOrganic'];
    const isSingleSmartWidgetSelection = isSingleSelection && SMART_WIDGET_TYPES.includes(selectedLayersForToolbar[0].type);
    const isGeneralSelection = hasSelection && !isSingleTextSelection && !isSinglePdfSelection && !isSingleCurveSelection && !isSingleFormulaSelection && !isSinglePlotSelection && !isSingleGeo3dSelection && !isSingleCodeSelection && !isSingleTableSelection && !isSingleCurtainSelection && !isSingleIntervalSelection && !isSingleTrigSelection && !isSingleGraphSelection && !isSingleCircuitSelection && !isSinglePlanimetrySelection && !isSinglePhysicsSelection && !isSingleSmartWidgetSelection;

    let rotationHandleRect = null;
    if (hasSelection) {
        const box = geo.getGroupLogicalBoundingBox(selectedLayersForToolbar);
        if (box) {
            const rotation = getSelectionRotation(selectedLayersForToolbar, state.groupRotation);
            const zoom = state.zoom;

            const centerX = box.x + box.width / 2;
            const centerY = box.y + box.height / 2;

            let pivotX = centerX;
            let pivotY = centerY;

            if (isSingleSelection && selectedLayersForToolbar[0] && selectedLayersForToolbar[0].pivot) {
                pivotX = centerX + selectedLayersForToolbar[0].pivot.x;
                pivotY = centerY + selectedLayersForToolbar[0].pivot.y;
            }

            const pivotPoint = { x: pivotX, y: pivotY };
            const handleLocalPos = { x: box.x + box.width, y: box.y + box.height + 25 / zoom };
            const handleWorldPos = geo.rotatePoint(handleLocalPos, pivotPoint, rotation);
            const handleScreenX = (handleWorldPos.x * zoom) + state.panX;
            const handleScreenY = (handleWorldPos.y * zoom) + state.panY;
            const handleScreenSize = 24;

            rotationHandleRect = {
                left: handleScreenX - handleScreenSize / 2,
                top: handleScreenY - handleScreenSize / 2,
                right: handleScreenX + handleScreenSize / 2,
                bottom: handleScreenY + handleScreenSize / 2,
                width: handleScreenSize,
                height: handleScreenSize
            };
        }
    }

    if (isSingleTextSelection) {
        textToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const box = geo.getBoundingBox(layer);
        if (box) {
            const fontFamilyDisplay = document.getElementById('font-family-display');
            if (fontFamilyDisplay) {
                const rawFont = layer.fontFamily || "'Roboto', sans-serif";
                const cleanFontName = rawFont.split(',')[0].replace(/['"]/g, '').trim();
                fontFamilyDisplay.textContent = cleanFontName;
            }

            document.getElementById('floatingFontSizeInput').value = layer.fontSize || 30;
            const colorButtonCircle = textToolbar.querySelector('[data-action="pick-color"] circle');
            const colorButton = textToolbar.querySelector('[data-action="pick-color"]');
            const activeColor = layer.color || '#000000';
            if (colorButtonCircle) colorButtonCircle.style.fill = activeColor;
            if (colorButton) colorButton.style.borderBottom = `3px solid ${activeColor}`;

            textToolbar.querySelector('[data-action="align-left"]').classList.toggle('active', !layer.align || layer.align === 'left');
            textToolbar.querySelector('[data-action="align-center"]').classList.toggle('active', layer.align === 'center');
            textToolbar.querySelector('[data-action="align-right"]').classList.toggle('active', layer.align === 'right');
            textToolbar.querySelector('[data-action="font-bold"]').classList.toggle('active', layer.fontWeight === 'bold');
            textToolbar.querySelector('[data-action="font-italic"]').classList.toggle('active', layer.fontStyle === 'italic');
            textToolbar.querySelector('[data-action="font-underline"]').classList.toggle('active', layer.textDecoration === 'underline');
            
            const strikeBtn = textToolbar.querySelector('[data-action="font-strike"]');
            if (strikeBtn) strikeBtn.classList.toggle('active', layer.textDecoration === 'line-through');

            const isSuper = layer.content && layer.content.includes('<sup');
            const isSub = layer.content && layer.content.includes('<sub');
            
            const superBtn = textToolbar.querySelector('[data-action="font-superscript"]');
            if (superBtn) superBtn.classList.toggle('active', isSuper);
            
            const subBtn = textToolbar.querySelector('[data-action="font-subscript"]');
            if (subBtn) subBtn.classList.toggle('active', isSub);

            const styleDropdownBtn = textToolbar.querySelector('#style-dropdown-btn');
            if (styleDropdownBtn) {
                styleDropdownBtn.classList.remove('active');
            }

            const indexDropdownBtn = textToolbar.querySelector('#index-dropdown-btn');
            if (indexDropdownBtn) {
                indexDropdownBtn.classList.remove('active');
            }

            const alignTrigger = textToolbar.querySelector('#align-dropdown-btn');
            if (alignTrigger) {
                const img = alignTrigger.querySelector('img');
                if (img) {
                    img.src = layer.align === 'center'
                        ? 'icons_bord/icon-center.webp'
                        : layer.align === 'right'
                            ? 'icons_bord/icon-rightravn.webp'
                            : 'icons_bord/icon-leftravn.webp';
                }
                // Сама кнопка не подсвечивается — активный пункт выбирается в списке.
                alignTrigger.classList.remove('active');
            }

            const alignCurrent = layer.align === 'center' ? 'align-center' : layer.align === 'right' ? 'align-right' : 'align-left';
            textToolbar.querySelectorAll('#align-options [data-action^="align-"]').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.action === alignCurrent);
            });

            const bulletBtn = textToolbar.querySelector('[data-action="list-bullet"]');
            if (bulletBtn) bulletBtn.classList.toggle('active', /<ul[\s>]/i.test(layer.content || ''));
            const numberBtn = textToolbar.querySelector('[data-action="list-number"]');
            if (numberBtn) numberBtn.classList.toggle('active', /<ol[\s>]/i.test(layer.content || ''));

            const currentFont = String(layer.fontFamily || '').split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
            textToolbar.querySelectorAll('#font-family-options button[data-font]').forEach(btn => {
                const family = String(btn.dataset.font || '').split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
                btn.classList.toggle('active', !!currentFont && family === currentFont);
            });

            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(textToolbar, screenRect, rotationHandleRect);
        }
    } else if (isSingleCurveSelection) {
        curveToolbar.classList.add('visible');
        const deleteNodeBtn = curveToolbar.querySelector('[data-action="delete-curve-node"]');
        deleteNodeBtn.disabled = state.selectedCurveNodeIndex === null;

        const box = geo.getGroupBoundingBox(selectedLayersForToolbar);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(curveToolbar, screenRect, rotationHandleRect);
        }
    } else if (isSingleFormulaSelection) {
        formulaToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            const graphBtn = formulaToolbar.querySelector('#formulaGraphBtn');
            if (graphBtn) graphBtn.style.display = mathHasVariable(layer.math) ? '' : 'none';
            positionElement(formulaToolbar, screenRect);
        }
    } else if (isSinglePlotSelection) {
        plotToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(plotToolbar, screenRect);
        }
    } else if (isSingleGeo3dSelection && geo3dToolbar) {
        geo3dToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const rotBtn = geo3dToolbar.querySelector('[data-action="geo3d-rotate"]');
        if (rotBtn) rotBtn.classList.toggle('active', state.rotatingGeo3dLayerId === layer.id);
        const lblBtn = geo3dToolbar.querySelector('[data-action="geo3d-toggle-labels"]');
        if (lblBtn) lblBtn.classList.toggle('active', layer.showVertexLabels !== false);
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(geo3dToolbar, screenRect);
        }
    } else if (isSingleCodeSelection && codeToolbar) {
        codeToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const runBtn = codeToolbar.querySelector('[data-action="code-run"]');
        if (runBtn) {
            const runnable = ['python', 'javascript', 'html'].includes(layer.language);
            runBtn.style.display = runnable ? '' : 'none';
        }
        const themeImg = codeToolbar.querySelector('[data-action="code-theme"] img');
        if (themeImg) {
            themeImg.src = layer.cardTheme === 'light' ? 'icons_bord/icon-night.webp' : 'icons_bord/icon-day.webp';
        }
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(codeToolbar, screenRect);
        }
    } else if (isSingleTableSelection && tableToolbar) {
        tableToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(tableToolbar, screenRect);
        }
    } else if (isSingleCurtainSelection && curtainToolbar) {
        curtainToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const togBtn = curtainToolbar.querySelector('[data-action="curtain-toggle"]');
        if (togBtn) togBtn.classList.toggle('active', !!layer.revealed);
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(curtainToolbar, screenRect);
        }
    } else if (isSingleIntervalSelection && intervalToolbar) {
        intervalToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(intervalToolbar, screenRect);
        }
    } else if (isSingleTrigSelection && trigToolbar) {
        trigToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(trigToolbar, screenRect);
        }
    } else if (isSingleGraphSelection && graphToolbar) {
        graphToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(graphToolbar, screenRect);
        }
    } else if (isSingleCircuitSelection && circuitToolbar) {
        circuitToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(circuitToolbar, screenRect);
        }
    } else if (isSinglePlanimetrySelection && planimetryToolbar) {
        planimetryToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const toggleBtn = planimetryToolbar.querySelector('[data-action="planimetry-toggle-metrics"]');
        if (toggleBtn) {
            toggleBtn.classList.toggle('active', !!(layer.showLengths || layer.showAngles));
        }
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(planimetryToolbar, screenRect);
        }
    } else if (isSinglePhysicsSelection && physicsToolbar) {
        physicsToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const editImg = physicsToolbar.querySelector('[data-action="physics-edit"] img');
        if (editImg) {
            editImg.src = layer.type === 'optics' ? 'icons_bord/icon-optics.png' : 'icons_bord/icon-mechanics.png';
        }
        const canSim = layer.type === 'mechanics' && layer.scene !== 'lever';
        const playBtn = physicsToolbar.querySelector('[data-action="physics-play"]');
        const resetBtn = physicsToolbar.querySelector('[data-action="physics-reset"]');
        const speedBtn = physicsToolbar.querySelector('[data-action="physics-speed"]');
        const graphBtn = physicsToolbar.querySelector('[data-action="physics-graph"]');
        const graphObjSel = physicsToolbar.querySelector('[data-phys-graph-obj]');
        const graphMetricSel = physicsToolbar.querySelector('[data-phys-graph-metric]');
        const simSep = physicsToolbar.querySelector('[data-phys-sim-sep]');
        [playBtn, resetBtn, speedBtn, graphBtn, simSep].forEach(el => { if (el) el.style.display = canSim ? '' : 'none'; });
        if (!canSim || !layer.showGraph) {
            if (graphObjSel) graphObjSel.style.display = 'none';
            if (graphMetricSel) graphMetricSel.style.display = 'none';
        }
        if (canSim && playBtn) {
            import('./mechanicsLayer.js?v=1.4.40').then(m => {
                const st = m.getBoardMechanicsSimState(layer);
                playBtn.textContent = st.running ? '⏸' : '▶';
                playBtn.classList.toggle('is-running', st.running);
                playBtn.title = st.running ? 'Пауза симуляции' : 'Запустить симуляцию на доске';
                if (speedBtn) speedBtn.textContent = `${st.speed}×`;
                if (graphBtn) {
                    graphBtn.classList.toggle('is-active', !!layer.showGraph);
                    graphBtn.title = layer.showGraph ? 'Скрыть график на доске' : 'Вывести интерактивный график прямо на доску';
                }
                if (layer.showGraph && graphObjSel && graphMetricSel) {
                    const gOpts = m.getBoardMechanicsGraphOptions(layer);
                    if (gOpts.objects.length > 0) {
                        graphObjSel.style.display = '';
                        const objSig = gOpts.objects.map(o => o.key).join('|');
                        if (graphObjSel.dataset.sig !== objSig) {
                            graphObjSel.innerHTML = gOpts.objects.map(o => `<option value="${o.key}">${o.short || o.label}</option>`).join('');
                            graphObjSel.dataset.sig = objSig;
                        }
                        graphObjSel.value = gOpts.targetKey;
                    } else {
                        graphObjSel.style.display = 'none';
                    }
                    graphMetricSel.style.display = '';
                    const metSig = gOpts.metrics.map(x => x.key).join('|');
                    if (graphMetricSel.dataset.sig !== metSig) {
                        graphMetricSel.innerHTML = gOpts.metrics.map(x => `<option value="${x.key}">${x.short || x.label}</option>`).join('');
                        graphMetricSel.dataset.sig = metSig;
                    }
                    graphMetricSel.value = gOpts.metricKey;
                }
            }).catch(() => {});
        }
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(physicsToolbar, screenRect);
        }
    } else if (isSingleSmartWidgetSelection && smartWidgetToolbar) {
        smartWidgetToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const iconMap = {
            numberLine: 'icons_bord/icon-numberline.png',
            coordPlane: 'icons_bord/icon-coordplane.png',
            squaresTable: 'icons_bord/icon-squares.png',
            periodicTable: 'icons_bord/icon-chemistry.png',
            chemElement: 'icons_bord/icon-chemistry.png',
            solubilityTable: 'icons_bord/icon-chemistry.png',
            refCard: 'icons_bord/icon-exam-ref.png',
            chemReaction: 'icons_bord/icon-chem-balance.png',
            chemOrganic: 'icons_bord/icon-chem-organic.png',
        };
        const editImg = smartWidgetToolbar.querySelector('[data-action="smart-edit"] img');
        if (editImg) editImg.src = iconMap[layer.type] || 'icons_bord/icon-catalog.png';
        const toggle3dBtn = smartWidgetToolbar.querySelector('[data-action="smart-toggle-3d"]');
        if (toggle3dBtn) {
            toggle3dBtn.style.display = layer.type === 'coordPlane' ? '' : 'none';
            toggle3dBtn.textContent = layer.mode === '3d' ? '2D' : '3D';
            toggle3dBtn.title = layer.mode === '3d' ? 'Переключить в 2D (X, Y)' : 'Переключить в 3D (X, Y, Z)';
        }
        const popElBtn = smartWidgetToolbar.querySelector('[data-action="smart-pop-element"]');
        if (popElBtn) {
            popElBtn.style.display = (layer.type === 'periodicTable' && layer.selectedZ) ? '' : 'none';
        }
        const chemRevealBtn = smartWidgetToolbar.querySelector('[data-action="smart-chem-reveal"]');
        if (chemRevealBtn) {
            chemRevealBtn.style.display = layer.type === 'chemReaction' ? '' : 'none';
            chemRevealBtn.textContent = layer.hideCoeffs ? '👁 Ответ' : '📝 Задание';
            chemRevealBtn.title = layer.hideCoeffs ? 'Показать коэффициенты и электронный баланс' : 'Скрыть коэффициенты (режим задания для ученика)';
        }
        const chemOxBtn = smartWidgetToolbar.querySelector('[data-action="smart-chem-ox"]');
        if (chemOxBtn) {
            chemOxBtn.style.display = layer.type === 'chemReaction' ? '' : 'none';
            chemOxBtn.classList.toggle('active', layer.showOxStates !== false);
        }
        const orgStyleBtn = smartWidgetToolbar.querySelector('[data-action="smart-org-style"]');
        if (orgStyleBtn) {
            orgStyleBtn.style.display = layer.type === 'chemOrganic' ? '' : 'none';
            const styleNames = { condensed: 'CH₃', skeletal: 'Скелет', expanded: 'Полн. H' };
            orgStyleBtn.textContent = styleNames[layer.style] || 'CH₃';
            orgStyleBtn.title = 'Переключить стиль формулы (Полуструктурная / Скелетная / Полная)';
        }
        const box = geo.getBoundingBox(layer);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(smartWidgetToolbar, screenRect);
        }
    } else if (isGeneralSelection) {
        selectionToolbar.classList.add('visible');
        const box = geo.getGroupBoundingBox(selectedLayersForToolbar);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(selectionToolbar, screenRect, rotationHandleRect);
        }
    }

    const activeParentPdf = (activeAnnotationParent && activeAnnotationParent.type === 'pdf') ? activeAnnotationParent : null;
    const activeParentImage = (activeAnnotationParent && activeAnnotationParent.type === 'image') ? activeAnnotationParent : null;
    const showParentPdfToolbar = !!activeParentPdf;

    if (activeParentImage && !isGeneralSelection) {
        selectionToolbar.classList.add('visible');
        const box = geo.getBoundingBox(activeParentImage);
        if (box) {
            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(selectionToolbar, screenRect, null);
        }
    }

    if (showParentPdfToolbar) {
        pdfToolbar.classList.add('visible');
        const box = geo.getBoundingBox(activeParentPdf);
        if (box) {
            const pageIndicator = document.getElementById('pdf-page-indicator');
            pageIndicator.textContent = `${activeParentPdf.currentPage} / ${activeParentPdf.numPages}`;
            const jumpTotalSpan = document.getElementById('pdf-page-jump-total');
            if (jumpTotalSpan) jumpTotalSpan.textContent = activeParentPdf.numPages;
            pdfToolbar.querySelector('[data-action="prev-page"]').disabled = activeParentPdf.currentPage <= 1;
            pdfToolbar.querySelector('[data-action="next-page"]').disabled = activeParentPdf.currentPage >= activeParentPdf.numPages;

            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(pdfToolbar, screenRect, null);
        }
    } else if (isSinglePdfSelection) {
        pdfToolbar.classList.add('visible');
        const layer = selectedLayersForToolbar[0];
        const box = geo.getBoundingBox(layer);
        if (box) {
            const pageIndicator = document.getElementById('pdf-page-indicator');
            pageIndicator.textContent = `${layer.currentPage} / ${layer.numPages}`;
            const jumpTotalSpan = document.getElementById('pdf-page-jump-total');
            if (jumpTotalSpan) jumpTotalSpan.textContent = layer.numPages;
            pdfToolbar.querySelector('[data-action="prev-page"]').disabled = layer.currentPage <= 1;
            pdfToolbar.querySelector('[data-action="next-page"]').disabled = layer.currentPage >= layer.numPages;

            const screenRect = {
                left: (box.x * state.zoom) + state.panX,
                top: (box.y * state.zoom) + state.panY,
                width: box.width * state.zoom,
                height: box.height * state.zoom,
                right: ((box.x + box.width) * state.zoom) + state.panX,
                bottom: ((box.y + box.height) * state.zoom) + state.panY,
            };
            positionElement(pdfToolbar, screenRect, rotationHandleRect);
        }
    }

    // Show/hide select-annotations button in selection toolbar depending on whether a PDF or image is active/selected
    const selectionSelectAnnotationsBtn = selectionToolbar.querySelector('[data-action="select-annotations"]');
    if (selectionSelectAnnotationsBtn) {
        const showSelectAnnotationsOnSelection = !activeParentPdf && (
            selectedLayersForToolbar.some(l => l.type === 'pdf' || l.type === 'image' || l.type === 'sticker') || !!activeParentImage
        );
        selectionSelectAnnotationsBtn.style.display = showSelectAnnotationsOnSelection ? '' : 'none';
        
        const prevSeparator = selectionSelectAnnotationsBtn.previousElementSibling;
        if (prevSeparator && prevSeparator.classList.contains('toolbar-separator')) {
            prevSeparator.style.display = showSelectAnnotationsOnSelection ? '' : 'none';
        }
    }

    const selectAnnotationsBtns = document.querySelectorAll('button[data-action="select-annotations"]');
    const isCurrentLayerLocked = !!state.editingAnnotationsLayerId;

    if (isCurrentLayerLocked) {
        selectAnnotationsBtns.forEach(btn => btn.classList.add('active'));
    } else {
        selectAnnotationsBtns.forEach(btn => btn.classList.remove('active'));
    }

    // Показываем кнопку «Ножницы» на панели выделения для картинок
    const selectionSnipBtn = selectionToolbar.querySelector('[data-action="snip-region"]');
    if (selectionSnipBtn) {
        const singleImg = (selectedLayersForToolbar.length === 1 && selectedLayersForToolbar[0].type === 'image') || !!activeParentImage;
        selectionSnipBtn.style.display = singleImg ? '' : 'none';
    }

    if (window.stickerApp) {
        // updateToolbarPosition is called directly by sticker.js logic;
        // do NOT call it here as dragState may already be set and would hide the toolbar
    }
}

export function setupContextMenu(state, callbacks) {
    const { redrawCallback, saveState } = callbacks;
    const contextMenu = document.getElementById('contextMenu');

    function hideContextMenu() {
        contextMenu.classList.remove('visible');
    }

    document.addEventListener('click', (e) => {
        if (!contextMenu.contains(e.target)) {
            hideContextMenu();
        }
    });

    contextMenu.addEventListener('click', (e) => {
        const action = e.target.dataset.action;
        if (!action || state.selectedLayers.length === 0) return;

        let newLayers;
        switch (action) {
            case 'bringForward': newLayers = layerManager.bringForward(state.layers, state.selectedLayers); break;
            case 'sendBackward': newLayers = layerManager.sendBackward(state.layers, state.selectedLayers); break;
            case 'bringToFront': newLayers = layerManager.bringToFront(state.layers, state.selectedLayers); break;
            case 'sendToBack': newLayers = layerManager.sendToBack(state.layers, state.selectedLayers); break;
        }

        if (newLayers) {
            state.layers = newLayers;
            // Тайлы кэшируют готовый кадр: без сброса новый Z-порядок
            // не виден до следующего зума/пана/правки.
            if (state.tileManager) state.tileManager.clear();
            saveState(state.layers);
            redrawCallback();
        }
        hideContextMenu();
    });

    return hideContextMenu;
}

export function updateCursor(state, handle, rotation = 0) {
    if (state.activeTool !== 'laser') {
        state.laserPointerPos = null;
    }
    if (state.activeTool === 'eraser' && handle !== null && handle !== undefined) return;

    if (typeof handle === 'object' && handle !== null) {
        let cursor = '';
        if (handle.type === 'curveNode') {
            cursor = 'crosshair';
        } else if (handle.type === 'curveHandle') {
            cursor = 'crosshair';
        } else if (handle.type === 'lineEndpoint') {
            cursor = 'crosshair';
        }
        state.canvas.style.cursor = cursor;
        return;
    }

    if (handle === 'pivot') {
        const pivotCursor = `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g fill="none" stroke="white" stroke-width="3.5" stroke-linecap="round"><circle cx="12" cy="12" r="2.5"/><path d="M12 2 L12 7 M12 22 L12 17 M2 12 L7 12 M22 12 L17 12"/></g><g fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="2.5"/><path d="M12 2 L12 7 M12 22 L12 17 M2 12 L7 12 M22 12 L17 12"/></g></svg>') 12 12, auto`;
        state.canvas.style.cursor = pivotCursor;
        return;
    }

    if (handle === 'rotate') {
        const rotateCursor = rotateCursorStyle || `url('icons_bord/icon-rotate.webp') 12 12, alias`;
        state.canvas.style.cursor = rotateCursor;
        return;
    }

    if (handle === 'resize') {
        state.canvas.style.cursor = 'nwse-resize';
        return;
    }

    const cursors = ['ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize'];
    const baseIndexMap = {
        top: 0, topRight: 1, right: 2, bottomRight: 3,
        bottom: 4, bottomLeft: 5, left: 6, topLeft: 7
    };

    const baseIndex = baseIndexMap[handle];
    if (baseIndex === undefined) {
        const tool = state.activeTool;
        const shapes2DOrder = ['rect', 'ellipse', 'line', 'arrow', 'curve', 'parallelogram', 'triangle', 'trapezoid', 'rhombus'];
        const shapes3DOrder = ['sphere', 'cone', 'parallelepiped', 'pyramid', 'frustum', 'truncated-pyramid', 'truncated-sphere'];

        state.canvas.classList.remove('cursor-brush', 'cursor-eraser');

        if (tool === 'brush' || tool === 'smart-brush') {
            const iconStyle = (tool === 'smart-brush' && smartBrushCursorStyle)
                ? smartBrushCursorStyle
                : brushCursorStyle;
            if (iconStyle) {
                state.canvas.style.cursor = iconStyle;
            } else {
                state.canvas.classList.add('cursor-brush');
                state.canvas.style.cursor = '';
            }
        } else if (tool === 'eraser') {
            state.canvas.classList.add('cursor-eraser');
            state.canvas.style.cursor = getEraserCursorStyle(state.activeEraserWidth, state.zoom, document.body.classList.contains('dark-theme'));
        } else if (tool === 'text') {
            state.canvas.style.cursor = 'text';
        } else if (tool === 'pan') {
            state.canvas.style.cursor = handCursorStyle || 'grab';
        } else if (tool === 'select') {
            state.canvas.style.cursor = selectCursorStyle || '';
        } else if (shapes2DOrder.includes(tool) || shapes3DOrder.includes(tool)) {
            state.canvas.style.cursor = 'crosshair';
        } else if (tool === 'laser') {
            state.canvas.style.cursor = 'none';
            if (state.startLaserPointerLoop) {
                state.startLaserPointerLoop();
            }
        } else {
            state.canvas.style.cursor = '';
        }
        return;
    }

    const rotationDegrees = rotation * (180 / Math.PI);
    const rotationIndex = Math.round(rotationDegrees / 45);

    const finalIndex = (baseIndex + rotationIndex + 8) % 8;
    state.canvas.style.cursor = cursors[finalIndex];
}

const creationTooltip = document.getElementById('mobile-creation-tooltip');

export function showCreationTooltip(message, position, canvasState) {
    if (!creationTooltip || !position || !canvasState) return;

    const { panX, panY, zoom } = canvasState;
    const screenX = (position.x * zoom) + panX;
    const screenY = (position.y * zoom) + panY;

    creationTooltip.textContent = message;
    creationTooltip.style.left = `${screenX}px`;
    creationTooltip.style.top = `${screenY}px`;
    creationTooltip.classList.add('visible');
}

export function hideCreationTooltip() {
    if (!creationTooltip) return;
    creationTooltip.classList.remove('visible');
}

let activeRulerForSettings = null;
let rulerRedrawCallback = null;
let rulerStateRef = null;

export function getActiveRulerForSettings() {
    return activeRulerForSettings;
}

export function updateRulerColor(color) {
    if (activeRulerForSettings) {
        activeRulerForSettings.color = color;
        const colorBtnSvg = document.querySelector('[data-action="pick-ruler-color"] circle');
        if (colorBtnSvg) {
            colorBtnSvg.style.fill = color;
        }
        if (rulerStateRef && typeof rulerStateRef.saveViewState === 'function') rulerStateRef.saveViewState();
        if (rulerRedrawCallback) rulerRedrawCallback();
    }
}

export function hideRulerSettings() {
    const menu = document.getElementById('floating-ruler-toolbar');
    if (menu) {
        menu.classList.remove('visible');
    }
    activeRulerForSettings = null;
    if (rulerRedrawCallback) rulerRedrawCallback();
}

// Размер угольника в сантиметрах: список фиксированный, но после
// перетаскивания ручки размер может быть любым — тогда добавляем пункт.
function applyTriangleSizeToSelect(ruler) {
    const sizeSelect = document.getElementById('ruler-size-select');
    if (!sizeSelect) return;

    const cm = Math.round((rulerTools.clampSize(ruler.size) / rulerTools.CM) * 10) / 10;
    let custom = sizeSelect.querySelector('option[data-custom="1"]');

    if (rulerTools.TRIANGLE_SIZES_CM.includes(cm)) {
        if (custom) custom.remove();
        sizeSelect.value = String(cm);
        return;
    }

    if (!custom) {
        custom = document.createElement('option');
        custom.dataset.custom = '1';
        sizeSelect.appendChild(custom);
    }
    custom.value = String(cm);
    custom.textContent = `${cm} см`;
    sizeSelect.value = String(cm);
}

export function showRulerSettings(ruler, screenX, screenY, state, redrawCallback) {
    const menu = document.getElementById('floating-ruler-toolbar');
    if (!menu) return;

    activeRulerForSettings = ruler;
    rulerRedrawCallback = redrawCallback;
    rulerStateRef = state;

    const isTriangle = rulerTools.isTriangleRuler(ruler);

    // Fill current values
    const lengthSelect = document.getElementById('ruler-length-select');
    const sizeSelect = document.getElementById('ruler-size-select');
    if (sizeSelect) sizeSelect.style.display = isTriangle ? 'block' : 'none';
    if (lengthSelect) {
        if (ruler.type === 'protractor' || isTriangle) {
            lengthSelect.style.display = 'none';
        } else {
            lengthSelect.style.display = 'block';
            lengthSelect.value = ruler.length.toString();
        }
    }
    if (isTriangle) applyTriangleSizeToSelect(ruler);
    
    // Default color is derived from theme if null, but let's show #cccccc or something if null
    const isDarkMode = document.body.classList.contains('dark-theme');
    const currentColor = ruler.color || (isDarkMode ? '#555555' : '#e0e0e0');
    
    const colorBtnSvg = document.querySelector('[data-action="pick-ruler-color"] circle');
    if (colorBtnSvg) {
        colorBtnSvg.style.fill = currentColor;
    }
    
    const snapBtn = document.getElementById('ruler-snap-toggle-btn');
    if (snapBtn) {
        snapBtn.classList.toggle('active', !!ruler.snapEnabled);
        snapBtn.title = 'Магнит угла';
    }
    document.getElementById('ruler-snap-angle').value = ruler.snapAngle;
    
    // Convert angle to degrees for display, wrap nicely
    let deg = Math.round(ruler.angle * 180 / Math.PI);
    while (deg < 0) deg += 360;
    while (deg >= 360) deg -= 360;
    document.getElementById('ruler-current-angle').value = deg;

    // Position menu above the ruler
    menu.classList.add('visible');
    
    // Force layout so offsetWidth/Height are available
    const menuWidth = menu.offsetWidth || 320;
    const menuHeight = menu.offsetHeight || 44;
    const vpWidth = window.innerWidth;
    const vpHeight = window.innerHeight;
    
    const zoom = state.zoom || 1;
    const panX = state.panX || 0;
    const panY = state.panY || 0;
    const cos = Math.cos(ruler.angle);
    const sin = Math.sin(ruler.angle);
    
    let pts;
    if (isTriangle) {
        // Панель ставим над всем инструментом, включая его кнопки.
        const handles = rulerTools.getTriangleHandles(ruler, 1 / zoom);
        pts = rulerTools.getTriangleOutline(ruler).map(p => [p.x, p.y]);
        pts.push([handles.delete.x, handles.delete.y], [handles.settings.x, handles.settings.y]);
    } else if (ruler.type === 'protractor') {
        const radius = ruler.radius || 200;
        const baseH = 45 / zoom;
        pts = [
            [-radius, baseH], [radius, baseH], [0, -radius]
        ];
    } else {
        const halfL = ruler.length / 2;
        const halfW = ruler.width / 2;
        pts = [
            [-halfL, -halfW], [halfL, -halfW],
            [-halfL,  halfW], [halfL,  halfW]
        ];
    }

    const projected = pts.map(([lx, ly]) => ({
        sx: (ruler.x + lx * cos - ly * sin) * zoom + panX,
        sy: (ruler.y + lx * sin + ly * cos) * zoom + panY,
    }));

    const rulerTopScreenY = Math.min(...projected.map(p => p.sy));
    // Угольник стоит прямым углом в (x, y), поэтому панель центрируем
    // по корпусу, а не по точке привязки.
    const rulerCenterScreenX = isTriangle
        ? (Math.min(...projected.map(p => p.sx)) + Math.max(...projected.map(p => p.sx))) / 2
        : (ruler.x * zoom + panX);
    
    let left = rulerCenterScreenX - menuWidth / 2;
    let top = rulerTopScreenY - menuHeight - 10; // 10px gap above ruler

    // Clamp horizontally
    if (left < 10) left = 10;
    if (left + menuWidth > vpWidth - 10) left = vpWidth - menuWidth - 10;
    
    // If no space above, show below ruler
    if (top < 10) {
        const rulerBottomScreenY = Math.max(...projected.map(p => p.sy));
        top = rulerBottomScreenY + 10;
    }
    
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
}

export function syncRulerSettingsAngle() {
    if (!activeRulerForSettings) return;
    const angleInput = document.getElementById('ruler-current-angle');
    if (angleInput && document.activeElement !== angleInput) {
        let deg = Math.round(activeRulerForSettings.angle * 180 / Math.PI);
        while (deg <= -180) deg += 360;
        while (deg > 180) deg -= 360;
        angleInput.value = deg;
    }
}

export function syncRulerSettingsSize() {
    if (!activeRulerForSettings) return;
    if (!rulerTools.isTriangleRuler(activeRulerForSettings)) return;
    applyTriangleSizeToSelect(activeRulerForSettings);
}

// Setup listeners once
document.addEventListener('DOMContentLoaded', () => {
    const menu = document.getElementById('floating-ruler-toolbar');
    if (!menu) return;

    // Любое изменение линейки сразу сохраняем в viewState: иначе оно
    // уедет в IndexedDB только при следующем зуме/пане или закрытии вкладки.
    const saveRulerState = () => {
        if (rulerStateRef && typeof rulerStateRef.saveViewState === 'function') {
            rulerStateRef.saveViewState();
        }
    };

    document.getElementById('ruler-length-select').addEventListener('change', (e) => {
        if (activeRulerForSettings) {
            activeRulerForSettings.length = parseInt(e.target.value, 10);
            saveRulerState();
            if (rulerRedrawCallback) rulerRedrawCallback();
        }
    });

    // Размер угольника: длинный катет в сантиметрах.
    const sizeSelect = document.getElementById('ruler-size-select');
    if (sizeSelect) {
        sizeSelect.addEventListener('change', (e) => {
            if (!rulerTools.isTriangleRuler(activeRulerForSettings)) return;
            const cm = parseFloat(e.target.value);
            if (!Number.isFinite(cm) || cm <= 0) return;
            activeRulerForSettings.size = rulerTools.clampSize(cm * rulerTools.CM);
            saveRulerState();
            if (rulerRedrawCallback) rulerRedrawCallback();
        });
    }

    // Custom palette logic
    const applyBtn = document.getElementById('ruler-apply-btn');
    if (applyBtn) {
        applyBtn.addEventListener('click', hideRulerSettings);
    }
    
    const deleteBtn = menu.querySelector('button[data-action="delete"]');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
            if (activeRulerForSettings && rulerStateRef) {
                rulerStateRef.rulers = rulerStateRef.rulers.filter(r => r.id !== activeRulerForSettings.id);
                saveRulerState();
                if (rulerRedrawCallback) rulerRedrawCallback();
            }
            hideRulerSettings();
        });
    }

    const colorPickerBtn = document.querySelector('#floating-ruler-color-picker button[data-action="pick-ruler-color"]');
    const colorPickerWrapper = document.getElementById('floating-ruler-color-picker');
    const colorPalette = document.getElementById('floatingRulerColorPalette');

    if (colorPickerBtn && colorPickerWrapper) {
        colorPickerBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            colorPickerWrapper.classList.toggle('active');
        });
    }

    if (colorPalette) {
        colorPalette.addEventListener('click', (e) => {
            const dot = e.target.closest('.color-dot');
            if (!dot) return;
            const newColor = dot.dataset.rulerColor || dot.dataset.color;
            if (newColor && activeRulerForSettings) {
                updateRulerColor(newColor);
                colorPickerWrapper.classList.remove('active');
            }
        });
    }

    const snapBtn = document.getElementById('ruler-snap-toggle-btn');
    if (snapBtn) {
        snapBtn.addEventListener('click', () => {
            if (activeRulerForSettings) {
                activeRulerForSettings.snapEnabled = !activeRulerForSettings.snapEnabled;
                snapBtn.classList.toggle('active', activeRulerForSettings.snapEnabled);
                snapBtn.title = 'Магнит угла';
                saveRulerState();
            }
        });
    }

    document.getElementById('ruler-snap-angle').addEventListener('input', (e) => {
        if (activeRulerForSettings) {
            let val = parseFloat(e.target.value);
            if (!isNaN(val) && val > 0) {
                activeRulerForSettings.snapAngle = val;
                saveRulerState();
            }
        }
    });

    document.getElementById('ruler-current-angle').addEventListener('input', (e) => {
        if (activeRulerForSettings) {
            let val = parseFloat(e.target.value);
            if (!isNaN(val)) {
                // Keep the same pivot
                const cos = Math.cos(activeRulerForSettings.angle);
                const sin = Math.sin(activeRulerForSettings.angle);
                const pivotOffset = activeRulerForSettings.pivotOffset || 0;
                const pivotOffsetY = activeRulerForSettings.pivotOffsetY || 0;
                const pWorldX = activeRulerForSettings.x + pivotOffset * cos - pivotOffsetY * sin;
                const pWorldY = activeRulerForSettings.y + pivotOffset * sin + pivotOffsetY * cos;

                const newAngle = val * Math.PI / 180;
                activeRulerForSettings.angle = newAngle;

                const cosNew = Math.cos(newAngle);
                const sinNew = Math.sin(newAngle);
                activeRulerForSettings.x = pWorldX - pivotOffset * cosNew + pivotOffsetY * sinNew;
                activeRulerForSettings.y = pWorldY - pivotOffset * sinNew - pivotOffsetY * cosNew;

                saveRulerState();
                if (rulerRedrawCallback) rulerRedrawCallback();
            }
        }
    });
});
// --- END OF FILE js/ui.js ---

// Универсальная подгонка выпадающих списков под экран: меню у края окна
// раньше могли уходить за границы, особенно на планшете.
export function clampOverlayToViewport(menu) {
    if (!menu) return;
    const margin = 8;
    menu.style.translate = '0px 0px';
    menu.style.marginLeft = '0px';
    menu.style.marginTop = '0px';

    let rect = menu.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    if (rect.width > window.innerWidth - margin * 2) {
        menu.style.maxWidth = `${window.innerWidth - margin * 2}px`;
        menu.style.overflowX = 'hidden';
        rect = menu.getBoundingClientRect();
    }
    if (rect.height > window.innerHeight - margin * 2) {
        menu.style.maxHeight = `${window.innerHeight - margin * 2}px`;
        menu.style.overflowY = 'auto';
        rect = menu.getBoundingClientRect();
    }

    let dx = 0;
    let dy = 0;
    if (rect.left < margin) dx = margin - rect.left;
    if (rect.right > window.innerWidth - margin) dx = window.innerWidth - margin - rect.right;
    if (rect.top < margin) dy = margin - rect.top;
    if (rect.bottom > window.innerHeight - margin) dy = window.innerHeight - margin - rect.bottom;

    if (dx || dy) {
        if ('translate' in menu.style) {
            menu.style.translate = `${dx}px ${dy}px`;
        } else {
            menu.style.marginLeft = `${dx}px`;
            menu.style.marginTop = `${dy}px`;
        }
    }
}

function clampDropdownAfterOpen(event) {
    const trigger = event.target && event.target.closest
        ? event.target.closest('button, .dropdown-header')
        : null;
    if (!trigger) return;

    const container = trigger.closest('.dropdown-container, .tool-container, .custom-dropdown, .color-picker-wrapper');
    if (!container) return;

    const menu = container.querySelector('.dropdown-options, .tool-options, .sub-toolbar-dropdown, .dropdown-list, .floating-palette');
    if (!menu || menu.contains(trigger)) return;

    setTimeout(() => {
        const style = window.getComputedStyle(menu);
        if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity || '1') === 0) return;
        clampOverlayToViewport(menu);
    }, 30);
}

if (typeof document !== 'undefined') {
    document.addEventListener('pointerup', clampDropdownAfterOpen, true);
    document.addEventListener('click', clampDropdownAfterOpen, true);
    window.addEventListener('resize', () => {
        document.querySelectorAll('.dropdown-options, .tool-options, .sub-toolbar-dropdown, .dropdown-list, .floating-palette').forEach(menu => {
            const style = window.getComputedStyle(menu);
            if (style.display !== 'none' && style.visibility !== 'hidden' && parseFloat(style.opacity || '1') > 0) {
                clampOverlayToViewport(menu);
            }
        });
    });
}
