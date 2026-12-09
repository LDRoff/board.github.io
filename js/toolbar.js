// --- START OF FILE js/toolbar.js ---

import { pasteFromClipboard } from './events.js?v=1.4.19';
import * as utils from './utils.js?v=1.4.19';
import * as geo from './geometry.js?v=1.4.19';
import { updateCursor, getHandCursor } from './ui.js?v=1.4.19';
import * as rulerTools from './rulerTools.js?v=1.4.19';
import { openNewFormulaDialog } from './formulaLayer.js?v=1.4.19';
import { openPlotEditor } from './plotLayer.js?v=1.4.19';
import { openGeo3dEditor } from './geo3dLayer.js?v=1.4.20';
import { openCodeEditor } from './codeLayer.js?v=1.4.27';
import { registerCatalogTool, openToolsCatalog } from './toolsCatalog.js?v=1.4.21';
import { openNewTable } from './tableLayer.js?v=1.4.21';
import { createCurtainLayer, addCurtainToBoard } from './curtainLayer.js?v=1.4.21';
import { openLessonTimer } from './lessonTimer.js?v=1.4.21';
import { openLessonCalculator } from './lessonCalculator.js?v=1.4.21';
import { openTemplatesLibrary } from './templatesLibrary.js?v=1.4.21';
import { openNewIntervalLine } from './intervalLineLayer.js?v=1.4.22';
import { openNewTrigCircle } from './trigCircleLayer.js?v=1.4.22';
import { openGraphEditor } from './graphLayer.js?v=1.4.23';
import { openRadixConverter } from './radixConverter.js?v=1.4.23';
import { openCircuitEditor } from './circuitLayer.js?v=1.4.27';
import { openChemistryTools } from './chemistryTools.js?v=1.4.27';
import { openNewNumberLine } from './numberLineLayer.js?v=1.4.26';
import { openNewCoordPlane } from './coordPlaneLayer.js?v=1.4.26';
import { openNewSquaresTable } from './squaresTableLayer.js?v=1.4.27';
import { addPeriodicTableToBoard } from './chemWidgetsLayer.js?v=1.4.27';
import { openExamReference } from './examReference.js?v=1.4.30';
import { openPlanimetryEditor } from './planimetryLayer.js?v=1.4.33';
import { openOpticsEditor } from './opticsLayer.js?v=1.4.35';
import { openMechanicsEditor } from './mechanicsLayer.js?v=1.4.40';
import { openChemReactionEditor } from './chemReactionLayer.js?v=1.4.41';
import { openChemOrganicEditor } from './chemOrganicLayer.js?v=1.4.41';

export function initializeToolbar(canvasState, redrawCallback, updateToolbarCallback, handlers) {
    const toolbarWrapper = document.getElementById('toolbarWrapper');
    const toolbar = document.getElementById('toolbar');

    const drawingSubToolbar = document.getElementById('drawingSubToolbar');
    const colorPalette = document.getElementById('colorPalette');
    const lineStyleOptions = document.getElementById('lineStyleOptions');

    const expandSubToolbarBtn = document.getElementById('expandSubToolbarBtn');

    const shapes2DBtn = document.getElementById('shapes2DBtn');
    const shapes2DOptions = document.getElementById('shapes2DOptions');
    const shapes2DToolContainer = document.getElementById('shapes-2d-tool-container');

    const shapes3DBtn = document.getElementById('shapes3DBtn');
    const shapes3DOptions = document.getElementById('shapes3DOptions');
    const shapes3DToolContainer = document.getElementById('shapes-3d-tool-container');

    const addFileBtn = document.getElementById('addFileBtn');
    const addFileOptions = document.getElementById('addFileOptions');
    const addFileToolContainer = document.getElementById('add-file-tool-container');

    const addRulerBtn = document.getElementById('addRulerBtn');
    const addProtractorBtn = document.getElementById('addProtractorBtn');
    const addTriangle45Btn = document.getElementById('addTriangle45Btn');
    const addTriangle30Btn = document.getElementById('addTriangle30Btn');

    const zoomControls = document.getElementById('zoomControls');

    const mobileDrawingToolbar = document.getElementById('mobileDrawingSubToolbar');
    const mobileColorContainer = document.getElementById('mobile-color-container');
    const mobileWidthContainer = document.getElementById('mobile-width-container');
    const mobileStyleContainer = document.getElementById('mobile-style-container');
    const mobileColorBtn = document.getElementById('mobileColorBtn');
    const mobileWidthBtn = document.getElementById('mobileWidthBtn');
    const mobileStyleBtn = document.getElementById('mobileStyleBtn');
    const mobileColorPalette = document.getElementById('mobileColorPalette');
    const mobileLineStyleOptions = document.getElementById('mobileLineStyleOptions');

    const lineStyleContainer = document.getElementById('lineStyleContainer');
    const lineStyleBtn = document.getElementById('lineStyleBtn');
    const desktopFillColorContainer = document.getElementById('desktopFillColorContainer');
    const desktopFillColorBtn = document.getElementById('desktopFillColorBtn');
    const sliderContainers = document.querySelectorAll('.line-width-slider-container');

    // Smart brush toggle buttons
    const desktopSmartBrushToggle = document.getElementById('desktopSmartBrushToggle');
    const mobileSmartBrushToggle = document.getElementById('mobileSmartBrushToggle');

    const allSubtoolContainers = [
        shapes2DToolContainer,
        shapes3DToolContainer,
        addFileToolContainer,
        lineStyleContainer,
        desktopFillColorContainer,
        ...sliderContainers
    ].filter(Boolean);

    mobileColorPalette.innerHTML = colorPalette.innerHTML;
    mobileLineStyleOptions.innerHTML = lineStyleOptions.innerHTML;

    const fillColorPalette = document.getElementById('fillColorPalette');
    const mobileFillColorPalette = document.getElementById('mobileFillColorPalette');
    if (fillColorPalette && mobileFillColorPalette) {
        mobileFillColorPalette.innerHTML = fillColorPalette.innerHTML;
    }

    // Added mobileFillColorContainer to fix mobile dropdown toggle
    const mobileDropdowns = [mobileColorContainer, mobileWidthContainer, mobileStyleContainer, document.getElementById('mobile-fill-color-container')].filter(Boolean);

    mobileDrawingToolbar.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button) return;

        const container = button.closest('.dropdown-container');
        if (!container) return;

        e.stopPropagation();
        const wasActive = container.classList.contains('active');

        mobileDropdowns.forEach(d => d.classList.remove('active'));

        if (!wasActive) {
            container.classList.add('active');
        }
    });

    document.addEventListener('click', (e) => {
        if (!mobileDrawingToolbar.contains(e.target)) {
            mobileDropdowns.forEach(d => d.classList.remove('active'));
        }
    });

    if (expandSubToolbarBtn) {
        expandSubToolbarBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            allSubtoolContainers.forEach(c => c.classList.remove('active'));
            drawingSubToolbar.classList.remove('sub-toolbar-collapsed');
        });
    }

    function cancelInProgressActions() {
        if (canvasState.snipSession) {
            import('./pdfSnipTool.js?v=1.4.30').then(m => m.cancelBoardSnipMode(canvasState)).catch(() => {});
        }
        const multiStepActions = [
            'drawingCurve', 'drawingParallelogramSlant', 'drawingTriangleApex', 'drawingParallelepipedDepth',
            'drawingPyramidApex', 'drawingTrapezoidP3', 'drawingTrapezoidP4',
            'drawingFrustum', 'drawingTruncatedSphere', 'drawingTruncatedPyramidApex', 'drawingTruncatedPyramidTop'
        ];
        if (multiStepActions.includes(canvasState.currentAction)) {
            if (canvasState.currentAction === 'drawingCurve' && canvasState.tempLayer && canvasState.tempLayer.nodes.length > 1) {
                utils.smoothCurveHandles(canvasState.tempLayer.nodes);
                const newLayer = utils.cloneLayersForAction([canvasState.tempLayer])[0];
                delete newLayer.isEditing;
                canvasState.layers.push(newLayer);
                if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(newLayer, canvasState);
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
            redrawCallback();
        }
        if (canvasState.resetMobileShapeState) {
            canvasState.resetMobileShapeState();
        }
    }

    function resetSubtoolMenuPosition(container) {
        const menu = container?.querySelector('.tool-options, .sub-toolbar-dropdown');
        if (!menu) return;
        menu.style.marginTop = '';
        menu.style.marginBottom = '';
        menu.style.marginLeft = '';
        menu.style.maxHeight = '';
    }

    function clampSubtoolMenuToViewport(container) {
        const menu = container?.querySelector('.tool-options, .sub-toolbar-dropdown');
        if (!menu) return;

        resetSubtoolMenuPosition(container);

        const margin = 12;
        const maxViewportH = Math.max(120, window.innerHeight - margin * 2);
        const isMobileLayout = window.innerWidth <= 768 || document.body.classList.contains('force-mobile-ui');
        let rect = menu.getBoundingClientRect();

        if (rect.height > maxViewportH) {
            menu.style.maxHeight = `${maxViewportH}px`;
            rect = menu.getBoundingClientRect();
        }

        if (isMobileLayout) {
            const availableAbove = rect.bottom - margin;
            if (rect.height > availableAbove && availableAbove >= 120) {
                menu.style.maxHeight = `${availableAbove}px`;
                rect = menu.getBoundingClientRect();
            }
            let shiftY = 0;
            if (rect.top < margin) {
                shiftY = margin - rect.top;
            } else if (rect.bottom > window.innerHeight - margin) {
                shiftY = (window.innerHeight - margin) - rect.bottom;
            }
            if (shiftY !== 0) {
                menu.style.marginBottom = `${-shiftY}px`;
            }
        } else {
            let shiftY = 0;
            if (rect.bottom > window.innerHeight - margin) {
                shiftY = (window.innerHeight - margin) - rect.bottom;
            }
            if (rect.top + shiftY < margin) {
                shiftY = margin - rect.top;
            }
            if (shiftY !== 0) {
                menu.style.marginTop = `${shiftY}px`;
            }
        }

        rect = menu.getBoundingClientRect();
        let shiftX = 0;
        if (rect.left < margin) {
            shiftX = margin - rect.left;
        } else if (rect.right > window.innerWidth - margin) {
            shiftX = (window.innerWidth - margin) - rect.right;
        }
        if (shiftX !== 0) {
            menu.style.marginLeft = `${shiftX}px`;
        }
    }

    function toggleDropdown(container) {
        const wasActive = container.classList.contains('active');
        allSubtoolContainers.forEach(c => {
            c.classList.remove('active');
            resetSubtoolMenuPosition(c);
        });
        if (!wasActive) {
            container.classList.add('active');
            clampSubtoolMenuToViewport(container);
        }
    }

    shapes2DBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        drawingSubToolbar.classList.add('sub-toolbar-collapsed');
        toggleDropdown(shapes2DToolContainer);
    });

    shapes3DBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        drawingSubToolbar.classList.add('sub-toolbar-collapsed');
        toggleDropdown(shapes3DToolContainer);
    });

    addFileBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        drawingSubToolbar.classList.add('sub-toolbar-collapsed');
        toggleDropdown(addFileToolContainer);
    });

    if (addRulerBtn) {
        addRulerBtn.addEventListener('click', (e) => {
            e.preventDefault();
            cancelInProgressActions();
            
            // Generate a unique ID
            const id = 'ruler_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
            
            // Place in the center of the viewport
            const dpr = window.devicePixelRatio || 1;
            const x = ((canvasState.canvas.width / dpr) / 2 - canvasState.panX) / canvasState.zoom;
            const y = ((canvasState.canvas.height / dpr) / 2 - canvasState.panY) / canvasState.zoom;
            
            canvasState.rulers.push({
                id: id,
                x: x,
                y: y,
                angle: 0,
                length: 600, // 15 cm default
                width: 60,
                pivotOffset: 0,
                pivotOffsetY: 0,
                snapEnabled: false,
                snapAngle: 15,
                color: null
            });

            if (canvasState.saveViewState) canvasState.saveViewState();

            redrawCallback();
            
            if (addFileToolContainer) {
                addFileToolContainer.classList.remove('active');
            }
        });
    }

    if (addProtractorBtn) {
        addProtractorBtn.addEventListener('click', (e) => {
            e.preventDefault();
            cancelInProgressActions();
            
            // Generate a unique ID
            const id = 'protractor_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
            
            // Place in the center of the viewport
            const dpr = window.devicePixelRatio || 1;
            const x = ((canvasState.canvas.width / dpr) / 2 - canvasState.panX) / canvasState.zoom;
            const y = ((canvasState.canvas.height / dpr) / 2 - canvasState.panY) / canvasState.zoom;
            
            canvasState.rulers.push({
                id: id,
                type: 'protractor',
                x: x,
                y: y,
                angle: 0,
                radius: 200, // default radius
                pivotOffset: 0,
                pivotOffsetY: 0,
                snapEnabled: false,
                snapAngle: 15,
                color: null
            });

            if (canvasState.saveViewState) canvasState.saveViewState();

            redrawCallback();
            
            if (addFileToolContainer) {
                addFileToolContainer.classList.remove('active');
            }
        });
    }

    // Угольники с фиксированными углами: тот же путь, что у линейки и транспортира.
    const addTriangleTool = (btn, type) => {
        if (!btn) return;
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            cancelInProgressActions();

            // Ставим в центр видимой области.
            const dpr = window.devicePixelRatio || 1;
            const viewW = (canvasState.canvas.width / dpr) / canvasState.zoom;
            const viewH = (canvasState.canvas.height / dpr) / canvasState.zoom;
            const x = ((canvasState.canvas.width / dpr) / 2 - canvasState.panX) / canvasState.zoom;
            const y = ((canvasState.canvas.height / dpr) / 2 - canvasState.panY) / canvasState.zoom;

            // На телефоне инструмент не должен оказаться больше экрана.
            const size = rulerTools.pickDefaultSize(Math.min(viewW, viewH) * 0.62);

            canvasState.rulers.push(rulerTools.createTriangleRuler(type, x, y, size));

            if (canvasState.saveViewState) canvasState.saveViewState();

            redrawCallback();

            if (addFileToolContainer) {
                addFileToolContainer.classList.remove('active');
            }
        });
    };
    addTriangleTool(addTriangle45Btn, rulerTools.TRIANGLE45);
    addTriangleTool(addTriangle30Btn, rulerTools.TRIANGLE30);

    // --- Единый Каталог инструментов и виджетов (вкладки по предметам, Избранное, поиск) ---
    const getViewportCenter = () => {
        const dpr = window.devicePixelRatio || 1;
        return {
            x: ((canvasState.canvas.width / dpr) / 2 - canvasState.panX) / canvasState.zoom,
            y: ((canvasState.canvas.height / dpr) / 2 - canvasState.panY) / canvasState.zoom,
            viewW: (canvasState.canvas.width / dpr) / canvasState.zoom,
            viewH: (canvasState.canvas.height / dpr) / canvasState.zoom,
        };
    };

    const spawnRuler = (factory) => {
        cancelInProgressActions();
        const vc = getViewportCenter();
        canvasState.rulers.push(factory(vc));
        if (canvasState.saveViewState) canvasState.saveViewState();
        redrawCallback();
    };

    registerCatalogTool({
        id: 'formula',
        name: 'Формула',
        desc: 'Математические выражения, дроби, корни, интегралы',
        category: 'math',
        categories: ['math', 'science'],
        icon: 'icons_bord/icon-formula.webp',
        shortcut: 'F',
        keywords: ['формула', 'математика', 'latex', 'дробь', 'уравнение', 'formula', 'math'],
        action: () => { cancelInProgressActions(); openNewFormulaDialog(canvasState, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'plot',
        name: 'График функции',
        desc: 'Построение y = f(x), корни и точки пересечения',
        category: 'math',
        categories: ['math', 'science'],
        icon: 'icons_bord/icon-graph.webp',
        shortcut: 'G',
        keywords: ['график', 'функция', 'координаты', 'парабола', 'синус', 'plot', 'graph'],
        action: () => { cancelInProgressActions(); openPlotEditor(canvasState, null, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'geo3d',
        name: '3D-геометрия и сечения',
        desc: '15 объёмных фигур, секущие плоскости, размеры и вращение на доске',
        category: 'math',
        icon: 'icons_bord/icon-3D.webp',
        keywords: ['3d', 'стереометрия', 'сечение', 'куб', 'пирамида', 'призма', 'цилиндр', 'конус', 'шар'],
        action: () => { cancelInProgressActions(); openGeo3dEditor(canvasState, null, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'code',
        name: 'Редактор кода',
        desc: 'Python 3, JavaScript, HTML/CSS в песочнице + подсветка C++, Pascal, SQL',
        category: 'cs',
        icon: 'icons_bord/icon-code.png',
        keywords: ['код', 'программа', 'python', 'питон', 'js', 'javascript', 'html', 'css', 'c++', 'pascal', 'sql', 'егэ', 'информатика'],
        action: () => { cancelInProgressActions(); openCodeEditor(canvasState, null, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'ruler',
        name: 'Линейка',
        desc: 'Измерение и черчение ровных отрезков с прилипанием',
        category: 'math',
        categories: ['math', 'science'],
        icon: 'icons_bord/icon-lineyka.webp',
        keywords: ['линейка', 'сантиметры', 'ruler', 'чертёж'],
        action: () => spawnRuler((vc) => rulerTools.createRuler(vc.x, vc.y, 400)),
    });

    registerCatalogTool({
        id: 'protractor',
        name: 'Транспортир',
        desc: 'Измерение и построение углов на чертеже',
        category: 'math',
        categories: ['math', 'science'],
        icon: 'icons_bord/icon-transportir.webp',
        keywords: ['транспортир', 'угол', 'градусы', 'protractor'],
        action: () => spawnRuler((vc) => rulerTools.createProtractor(vc.x, vc.y, 200)),
    });

    registerCatalogTool({
        id: 'triangle45',
        name: 'Угольник 45°',
        desc: 'Прямоугольный равнобедренный угольник 45–45–90',
        category: 'math',
        icon: 'icons_bord/icon-ugolnik45.webp',
        keywords: ['угольник', '45', 'треугольник', 'перпендикуляр'],
        action: () => spawnRuler((vc) => rulerTools.createTriangleRuler(rulerTools.TRIANGLE45, vc.x, vc.y, rulerTools.pickDefaultSize(Math.min(vc.viewW, vc.viewH) * 0.62))),
    });

    registerCatalogTool({
        id: 'triangle30',
        name: 'Угольник 30°/60°',
        desc: 'Прямоугольный угольник 30–60–90',
        category: 'math',
        icon: 'icons_bord/icon-ugolnik30.webp',
        keywords: ['угольник', '30', '60', 'треугольник'],
        action: () => spawnRuler((vc) => rulerTools.createTriangleRuler(rulerTools.TRIANGLE30, vc.x, vc.y, rulerTools.pickDefaultSize(Math.min(vc.viewW, vc.viewH) * 0.62))),
    });

    registerCatalogTool({
        id: 'intervalLine',
        name: 'Метод интервалов',
        desc: 'Числовая прямая: точки ●/○, петельки кратности, знаки +/−, штриховка и ответ',
        category: 'math',
        icon: 'icons_bord/icon-intervals.png',
        keywords: ['интервалы', 'метод интервалов', 'числовая прямая', 'неравенство', 'одз', 'штриховка', 'егэ'],
        action: () => { cancelInProgressActions(); openNewIntervalLine(canvasState, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'trigCircle',
        name: 'Тригонометрический круг',
        desc: 'Единичная окружность, sin/cos/tg, проекции и отбор корней на дуге (ЕГЭ №13)',
        category: 'math',
        icon: 'icons_bord/icon-trig.png',
        keywords: ['тригонометрия', 'тригонометрический круг', 'окружность', 'sin', 'cos', 'отбор корней', 'дуга', 'егэ'],
        action: () => { cancelInProgressActions(); openNewTrigCircle(canvasState, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'graph',
        name: 'Конструктор графов',
        desc: 'Орграфы, веса, автоподсчёт путей (ЕГЭ №13), алгоритм Дейкстры и степени вершин',
        category: 'cs',
        categories: ['cs', 'math'],
        icon: 'icons_bord/icon-graph.png',
        keywords: ['граф', 'дороги', 'пути', 'дейкстра', 'дерево', 'егэ', '13', 'информатика', 'graph'],
        action: () => { cancelInProgressActions(); openGraphEditor(canvasState, null, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'radix',
        name: 'Системы счисления',
        desc: 'Перевод 2/8/10/16/N (2–36), пошаговое деление, степени ЕГЭ №14 и биты',
        category: 'cs',
        icon: 'icons_bord/icon-radix.png',
        keywords: ['системы счисления', 'двоичная', 'шестнадцатеричная', 'перевод', 'биты', 'егэ', '14', 'radix', 'bin', 'hex'],
        action: () => openRadixConverter(canvasState),
    });

    registerCatalogTool({
        id: 'optics',
        name: 'Оптика: тонкие линзы',
        desc: 'Собирающая и рассеивающая линзы, 3 главных луча, формула тонкой линзы и живое перетаскивание предмета/фокуса',
        category: 'science',
        icon: 'icons_bord/icon-optics.png',
        keywords: ['физика', 'оптика', 'линза', 'собирающая', 'рассеивающая', 'лучи', 'фокус', 'диоптрии', 'огэ', 'егэ', 'optics'],
        action: () => { cancelInProgressActions(); openOpticsEditor(canvasState, null, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'mechanics',
        name: 'Конструктор механики',
        desc: 'Свободная сборка любых схем (грузы, склоны, пружины, блоки, нити, силы F) с физическим расчётом и симуляцией + Баллистика, Рычаг, Окружность',
        category: 'science',
        icon: 'icons_bord/icon-mechanics.png',
        keywords: ['физика', 'механика', 'наклонная плоскость', 'силы', 'трение', 'ньютон', 'векторы', 'ускорение', 'проекции', 'огэ', 'егэ', 'mechanics'],
        action: () => { cancelInProgressActions(); openMechanicsEditor(canvasState, null, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'circuit',
        name: 'Электрические схемы',
        desc: 'Конструктор цепей по ГОСТ (R, U, лампа, ключ, A, V) и расчёт по закону Ома',
        category: 'science',
        icon: 'icons_bord/icon-circuit.png',
        keywords: ['физика', 'электричество', 'цепь', 'схема', 'резистор', 'лампа', 'ом', 'ток', 'напряжение', 'гост', 'circuit'],
        action: () => { cancelInProgressActions(); openCircuitEditor(canvasState, null, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'chemistry',
        name: 'Химический справочник',
        desc: 'Таблица Менделеева (118 эл.), строение атома, степени окисления, молярная масса M и растворимость',
        category: 'science',
        icon: 'icons_bord/icon-chemistry.png',
        keywords: ['химия', 'менделеев', 'таблица', 'элементы', 'молярная масса', 'растворимость', 'осадок', 'справочник', 'chemistry'],
        action: () => openChemistryTools(canvasState, 'periodic'),
    });

    registerCatalogTool({
        id: 'periodicBoard',
        name: 'Таблица Менделеева',
        desc: 'Интерактивная таблица прямо на доске: 2× клик по элементу, фильтры и вынос карточки с атомом Бора',
        category: 'science',
        icon: 'icons_bord/icon-chemistry.png',
        keywords: ['менделеев', 'периодическая', 'химия', 'элемент', 'атом', 'доска', 'periodic'],
        action: () => { cancelInProgressActions(); addPeriodicTableToBoard(canvasState, { selectedZ: 26, ...getViewportCenter() }); },
    });

    registerCatalogTool({
        id: 'chemReaction',
        name: 'Уравниватель реакций и ОВР',
        desc: 'Автоматическое уравнивание, степени окисления, электронный баланс (ЕГЭ №29 / ОГЭ №20) и режим задания',
        category: 'science',
        icon: 'icons_bord/icon-chem-balance.png',
        keywords: ['химия', 'уравниватель', 'овр', 'баланс', 'электронный баланс', 'реакция', 'степени окисления', 'окислитель', 'восстановитель', 'егэ', 'огэ'],
        action: () => { cancelInProgressActions(); openChemReactionEditor(canvasState, null, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'chemOrganic',
        name: 'Органические формулы',
        desc: 'Конструктор структурных формул: цепи, бензол, циклы, -OH/-COOH/-NH₂, 3 стиля (CH₃ / скелет / H) и молярная масса',
        category: 'science',
        icon: 'icons_bord/icon-chem-organic.png',
        keywords: ['химия', 'органика', 'органическая', 'формула', 'бензол', 'цикл', 'спирт', 'кислота', 'углеводород', 'скелетная', 'структурная', 'егэ'],
        action: () => { cancelInProgressActions(); openChemOrganicEditor(canvasState, null, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'numberLine',
        name: 'Координатная прямая',
        desc: 'Простая числовая прямая со шкалой, дробями, точками A(x), дугами-скачками (+/−) и серединой',
        category: 'math',
        icon: 'icons_bord/icon-numberline.png',
        keywords: ['координатная прямая', 'числовая прямая', 'шкала', 'луч', 'скачки', 'дроби', 'середина', 'numberline'],
        action: () => { cancelInProgressActions(); openNewNumberLine(canvasState, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'coordPlane',
        name: 'Координатная плоскость 2D / 3D',
        desc: 'Оси X, Y и пространство X, Y, Z с сеткой, точками, проекциями, векторами и вращением 3D',
        category: 'math',
        categories: ['math', 'science'],
        icon: 'icons_bord/icon-coordplane.png',
        keywords: ['координатная плоскость', 'оси', 'xy', 'xyz', '3d', 'декартова', 'вектор', 'проекции', 'четверти'],
        action: () => { cancelInProgressActions(); openNewCoordPlane(canvasState, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'squaresTable',
        name: 'Таблица квадратов',
        desc: 'Таблица квадратов (10–99 / 0–99) прямо на доске с живой подсветкой n² и обратным поиском √k',
        category: 'math',
        icon: 'icons_bord/icon-squares.png',
        keywords: ['таблица квадратов', 'квадраты', 'корень', 'огэ', 'егэ', 'алгебра', 'squares'],
        action: () => { cancelInProgressActions(); openNewSquaresTable(canvasState, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'planimetry',
        name: 'Планиметрия 2D',
        desc: 'Интерактивный конструктор чертежей ОГЭ/ЕГЭ: штрихи |, ||, дуги углов, 90°, высоты, медианы, биссектрисы, вписанная и описанная окружности',
        category: 'math',
        icon: 'icons_bord/icon-planimetry.png',
        keywords: ['планиметрия', 'геометрия', '2d', 'треугольник', 'окружность', 'высота', 'медиана', 'биссектриса', 'штрихи', 'углы', 'трапеция', 'ромб', 'огэ', 'егэ'],
        action: () => { cancelInProgressActions(); openPlanimetryEditor(canvasState, null, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'examReference',
        name: 'Справочник ОГЭ / ЕГЭ (ФИПИ)',
        desc: 'Официальные справочные материалы ФИПИ: математика (с чертежами), физика, химия, русский язык и информатика',
        category: 'lesson',
        categories: ['lesson', 'math', 'science', 'cs'],
        icon: 'icons_bord/icon-exam-ref.png',
        keywords: ['огэ', 'егэ', 'фипи', 'справочник', 'формулы', 'чертежи', 'константы', 'ряд напряжений', 'русский', 'ударения', 'паронимы', 'python', 'логика', 'экзамен'],
        action: () => { cancelInProgressActions(); openExamReference(canvasState); },
    });

    registerCatalogTool({
        id: 'table',
        name: 'Таблица N×M',
        desc: 'Редактируемая таблица на доске + пресеты v/t/S, p/t/A, таблица истинности',
        category: 'lesson',
        categories: ['lesson', 'math', 'cs'],
        icon: 'icons_bord/icon-table.png',
        keywords: ['таблица', 'сетка', 'движение', 'истинность', 'строки', 'table'],
        action: () => { cancelInProgressActions(); openNewTable(canvasState, getViewportCenter()); },
    });

    registerCatalogTool({
        id: 'curtain',
        name: 'Шторка (скрытый ответ)',
        desc: 'Закрывает решение или ответ на доске и открывается двойным кликом',
        category: 'lesson',
        icon: 'icons_bord/icon-curtain.png',
        keywords: ['шторка', 'ответ', 'скрыть', 'спойлер', 'решение', 'curtain'],
        action: () => {
            cancelInProgressActions();
            const vc = getViewportCenter();
            addCurtainToBoard(canvasState, createCurtainLayer({ x: vc.x, y: vc.y }));
        },
    });

    registerCatalogTool({
        id: 'timer',
        name: 'Таймер и секундомер',
        desc: 'Плавающий таймер для самостоятельных работ со звуковым сигналом',
        category: 'lesson',
        icon: 'icons_bord/icon-timer.png',
        keywords: ['таймер', 'секундомер', 'время', 'обратный отсчёт', 'timer'],
        action: () => openLessonTimer(),
    });

    registerCatalogTool({
        id: 'calculator',
        name: 'Инженерный калькулятор',
        desc: 'sin, cos, tg, √, ln, факториал и вставка результата прямо на доску',
        category: 'lesson',
        categories: ['lesson', 'math', 'science'],
        icon: 'icons_bord/icon-calc.svg',
        keywords: ['калькулятор', 'посчитать', 'sin', 'cos', 'корень', 'calculator'],
        action: () => openLessonCalculator(canvasState),
    });

    registerCatalogTool({
        id: 'templates',
        name: 'Мои шаблоны',
        desc: 'Сохраняйте фрагменты доски и вставляйте готовые заготовки в 1 клик',
        category: 'lesson',
        icon: 'icons_bord/icon-templates.png',
        keywords: ['шаблоны', 'штампы', 'заготовки', 'дано', 'оси', 'templates'],
        action: () => openTemplatesLibrary(canvasState),
    });

    registerCatalogTool({
        id: 'sticker',
        name: 'Стикер',
        desc: 'Заметка на доске с текстом или рисунком',
        category: 'lesson',
        icon: 'icons_bord/icon-sticker.webp',
        shortcut: 'K',
        keywords: ['стикер', 'заметка', 'карточка', 'sticker'],
        action: () => document.getElementById('addStickerBtn')?.click(),
    });

    registerCatalogTool({
        id: 'image',
        name: 'Изображение',
        desc: 'Загрузить картинку или скриншот задачи на доску',
        category: 'lesson',
        icon: 'icons_bord/icon-img.webp',
        keywords: ['картинка', 'фото', 'изображение', 'image', 'скриншот'],
        action: () => document.getElementById('imageUpload')?.click(),
    });

    registerCatalogTool({
        id: 'pdf',
        name: 'PDF-документ',
        desc: 'Многостраничный PDF-учебник или вариант с аннотациями',
        category: 'lesson',
        icon: 'icons_bord/icon-PDF.webp',
        keywords: ['pdf', 'пдф', 'документ', 'учебник', 'вариант'],
        action: () => document.getElementById('pdfUpload')?.click(),
    });

    const openToolsCatalogBtn = document.getElementById('openToolsCatalogBtn');
    if (openToolsCatalogBtn) {
        openToolsCatalogBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            allSubtoolContainers.forEach(c => {
                c.classList.remove('active');
                resetSubtoolMenuPosition(c);
            });
            openToolsCatalog();
        });
    }

    // Старые кнопки (на случай наличия в DOM) сохраняем с проверкой
    const addFormulaBtn = document.getElementById('addFormulaMenuBtn');
    if (addFormulaBtn) {
        addFormulaBtn.addEventListener('click', (e) => {
            e.preventDefault();
            cancelInProgressActions();
            openNewFormulaDialog(canvasState, getViewportCenter());
        });
    }
    const addPlotBtn = document.getElementById('addPlotMenuBtn');
    if (addPlotBtn) {
        addPlotBtn.addEventListener('click', (e) => {
            e.preventDefault();
            cancelInProgressActions();
            openPlotEditor(canvasState, null, getViewportCenter());
        });
    }
    const addGeo3dBtn = document.getElementById('addGeo3dMenuBtn');
    if (addGeo3dBtn) {
        addGeo3dBtn.addEventListener('click', (e) => {
            e.preventDefault();
            cancelInProgressActions();
            openGeo3dEditor(canvasState, null, getViewportCenter());
        });
    }
    const addCodeBtn = document.getElementById('addCodeMenuBtn');
    if (addCodeBtn) {
        addCodeBtn.addEventListener('click', (e) => {
            e.preventDefault();
            cancelInProgressActions();
            openCodeEditor(canvasState, null, getViewportCenter());
        });
    }

    // Подменю «Линейки и угольники» внутри меню скрепки.
    const rulersMenuBtn = document.getElementById('addRulersMenuBtn');
    const rulersSubmenu = document.getElementById('rulersSubmenu');
    if (rulersMenuBtn && rulersSubmenu) {
        rulersMenuBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const open = rulersSubmenu.classList.toggle('open');
            rulersMenuBtn.classList.toggle('open', open);
            if (addFileToolContainer && addFileToolContainer.classList.contains('active')) {
                clampSubtoolMenuToViewport(addFileToolContainer);
            }
        });
    }

    addFileOptions.addEventListener('click', (e) => {
        e.preventDefault();
        const target = e.target.closest('a');
        if (!target) return;

        if (target.id === 'addImageMenuBtn') {
            document.getElementById('imageUpload').click();
        } else if (target.id === 'addPdfMenuBtn') {
            document.getElementById('pdfUpload').click();
        } else if (target.id === 'pasteFromClipboardBtn') {
            const catcher = document.getElementById('pasteCatcher');
            if (catcher) catcher.focus();
            pasteFromClipboard(canvasState);
        }
        addFileToolContainer.classList.remove('active');
    });

    function handleShapeSelection(e, mainButton, container) {
        e.preventDefault();
        const option = e.target.closest('a');
        if (!option) return;
        const tool = option.dataset.tool;
        if (!tool) return;

        cancelInProgressActions();
        canvasState.currentAction = 'none';
        canvasState.isDrawing = false;
        const svg = option.querySelector('svg');
        const img = option.querySelector('img');
        if (img) {
            mainButton.innerHTML = img.outerHTML;
        } else if (svg) {
            mainButton.innerHTML = svg.outerHTML;
        }
        if (canvasState.activeTool !== tool && canvasState.activeTool !== 'select') {
            canvasState.previousTool = canvasState.activeTool;
        }
        canvasState.activeTool = tool;

        toolbar.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
        zoomControls.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
        mainButton.classList.add('active');

        drawingSubToolbar.classList.remove('sub-toolbar-collapsed');

        handlers.performDeselect();
        container.classList.remove('active');

        updateCursor(canvasState, null);

        updateToolbarCallback();
    }

    shapes2DOptions.addEventListener('click', (e) => handleShapeSelection(e, shapes2DBtn, shapes2DToolContainer));
    shapes3DOptions.addEventListener('click', (e) => handleShapeSelection(e, shapes3DBtn, shapes3DToolContainer));

    toolbar.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button) return;

        if (button.id === 'undoBtn') {
            handlers.performUndo();
            return;
        }
        if (button.id === 'redoBtn') {
            handlers.performRedo();
            return;
        }

        if (button.dataset.toolGroup === 'shapes' || button.dataset.toolGroup === 'files') return;

        const tool = button.dataset.tool;
        if (!tool) return;
        cancelInProgressActions();
        canvasState.currentAction = 'none';
        canvasState.isDrawing = false;
        if (canvasState.activeTool !== tool && canvasState.activeTool !== 'select') {
            canvasState.previousTool = canvasState.activeTool;
        }
        canvasState.activeTool = tool;

        if (tool === 'laser') {
            canvasState.activeColor = canvasState.laserColor || '#ef4444';
        } else {
            canvasState.activeColor = canvasState.nonLaserColor || '#000000';
        }

        // Sync active dot in color palettes
        if (colorPalette && mobileColorPalette) {
            [colorPalette, mobileColorPalette].forEach(palette => {
                palette.querySelectorAll('.active').forEach(el => el.classList.remove('active'));
                const activeDot = palette.querySelector(`[data-color="${canvasState.activeColor}"]`);
                if (activeDot) activeDot.classList.add('active');
            });
        }
        if (mobileColorBtn) {
            const mobileColorSVG = mobileColorBtn.querySelector('circle');
            if (mobileColorSVG) {
                mobileColorSVG.setAttribute('fill', canvasState.activeColor);
            }
        }

        toolbar.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
        zoomControls.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
        if (button.dataset.tool) button.classList.add('active');

        const drawableTools = ['brush', 'smart-brush', 'eraser', 'laser'];
        if (drawableTools.includes(tool)) {
            drawingSubToolbar.classList.remove('sub-toolbar-collapsed');
        }

        // When selecting brush or smart-brush from toolbar, respect smartBrushEnabled toggle
        // (The smart-brush button is removed from main toolbar, but we keep compatibility)
        if (tool === 'brush' || tool === 'smart-brush') {
            // Selecting brush tool: respect the toggle state
            canvasState.activeTool = canvasState.smartBrushEnabled ? 'smart-brush' : 'brush';
            // Mark the brush button as active (visual)
            toolbar.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
            zoomControls.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
            const brushBtn = toolbar.querySelector('button[data-tool="brush"]');
            if (brushBtn) brushBtn.classList.add('active');
        }

        if (tool !== 'select') {
            handlers.performDeselect();
        }

        updateCursor(canvasState, null);

        // Sync the width slider visually to the selected tool (but don't trigger a save)
        if (drawableTools.includes(tool) || tool === 'line' || tool === 'arrow' || button.dataset.toolGroup === 'shapes') {
            const activeProp = canvasState.activeTool === 'eraser' ? canvasState.activeEraserWidth : canvasState.activeLineWidth;

            // Bypass handleLineWidthChange because we don't want to actually change the state or trigger saves, just update UI
            const widthInputs = document.querySelectorAll('.line-width-input');
            const widthSliders = document.querySelectorAll('.line-width-slider');
            const mobileWidthValue = document.getElementById('mobileWidthValue');
            const allPresets = document.querySelectorAll('.line-width-presets');

            widthInputs.forEach(input => input.value = activeProp);
            widthSliders.forEach(slider => slider.value = activeProp);
            if (mobileWidthValue) mobileWidthValue.textContent = activeProp;

            allPresets.forEach(container => {
                container.querySelectorAll('button').forEach(btn => {
                    let presetValToCheck = parseInt(btn.dataset.preset);
                    if (canvasState.activeTool === 'eraser') {
                        if (presetValToCheck === 2) presetValToCheck = 10;
                        else if (presetValToCheck === 8) presetValToCheck = 40;
                        else if (presetValToCheck === 16) presetValToCheck = 80;
                    }
                    btn.classList.toggle('active', presetValToCheck === activeProp);
                });
            });

            const colorPalette = document.getElementById('colorPalette');
            const lineStyleContainer = document.getElementById('lineStyleContainer');
            const mobileColorContainer = document.getElementById('mobile-color-container');
            const mobileStyleContainer = document.getElementById('mobile-style-container');

            if (canvasState.activeTool === 'eraser') {
                if (colorPalette) colorPalette.style.display = 'none';
                if (lineStyleContainer) lineStyleContainer.style.display = 'none';
                if (mobileColorContainer) mobileColorContainer.style.display = 'none';
                if (mobileStyleContainer) mobileStyleContainer.style.display = 'none';
            } else {
                if (colorPalette) colorPalette.style.display = '';
                if (lineStyleContainer) lineStyleContainer.style.display = '';
                if (mobileColorContainer) mobileColorContainer.style.display = '';
                if (mobileStyleContainer) mobileStyleContainer.style.display = '';
            }
        }

        updateToolbarCallback();
        syncSmartBrushToggleUI();
    });

    zoomControls.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button) return;

        const tool = button.dataset.tool;
        if (tool === 'pan') {
            if (canvasState.activeTool === 'pan') {
                const fallbackTool = canvasState.previousTool || 'select';
                const fallbackElement = document.querySelector(`[data-tool="${fallbackTool}"]`);
                if (fallbackElement) {
                    fallbackElement.click();
                } else {
                    document.querySelector(`button[data-tool="select"]`)?.click();
                }
                return;
            }

            cancelInProgressActions();
            canvasState.currentAction = 'none';
            canvasState.isDrawing = false;
            
            if (canvasState.activeTool !== 'pan') {
                canvasState.previousTool = canvasState.activeTool;
            }

            canvasState.activeTool = 'pan';

            toolbar.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
            zoomControls.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));

            button.classList.add('active');

            handlers.performDeselect();
            const canvas = canvasState.canvas;
            canvas.classList.remove('cursor-brush', 'cursor-eraser');
            canvas.style.cursor = getHandCursor();

            updateToolbarCallback();
        }
    });

    // --- Smart Brush Toggle Logic ---
    function syncSmartBrushToggleUI() {
        const isSmartActive = canvasState.smartBrushEnabled;
        const isBrushTool = canvasState.activeTool === 'brush' || canvasState.activeTool === 'smart-brush';

        if (desktopSmartBrushToggle) {
            desktopSmartBrushToggle.classList.toggle('active', isSmartActive);
            const wrapper = document.getElementById('desktopSmartBrushWrapper');
            if (wrapper) wrapper.style.display = isBrushTool ? '' : 'none';
        }
        if (mobileSmartBrushToggle) {
            mobileSmartBrushToggle.classList.toggle('active', isSmartActive);
            mobileSmartBrushToggle.style.display = isBrushTool ? '' : 'none';
        }
    }

    function handleSmartBrushToggle() {
        canvasState.smartBrushEnabled = !canvasState.smartBrushEnabled;
        const isBrushActive = canvasState.activeTool === 'brush' || canvasState.activeTool === 'smart-brush';
        if (isBrushActive) {
            canvasState.activeTool = canvasState.smartBrushEnabled ? 'smart-brush' : 'brush';
            updateCursor(canvasState, null);
        }
        syncSmartBrushToggleUI();
    }

    if (desktopSmartBrushToggle) {
        desktopSmartBrushToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            handleSmartBrushToggle();
        });
    }
    if (mobileSmartBrushToggle) {
        mobileSmartBrushToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            handleSmartBrushToggle();
        });
    }

    // Initial sync on load
    syncSmartBrushToggleUI();
    updateCursor(canvasState, null);

    function handleColorChange(newColor) {
        if (canvasState.selectedLayers.length > 0) {
            canvasState.selectedLayers.forEach(layer => {
                if (layer.hasOwnProperty('color') && layer.type !== 'text') {
                    layer.color = newColor;
                    if (canvasState.tileManager) {
                        canvasState.tileManager.invalidateLayer(layer, canvasState);
                    }
                }
            });
            redrawCallback();
            canvasState.saveState(canvasState.layers);
        }

        canvasState.activeColor = newColor;
        if (canvasState.activeTool === 'laser') {
            canvasState.laserColor = newColor;
        } else {
            canvasState.nonLaserColor = newColor;
        }

        [colorPalette, mobileColorPalette].forEach(palette => {
            palette.querySelectorAll('.active').forEach(el => el.classList.remove('active'));
            const activeDot = palette.querySelector(`[data-color="${newColor}"]`);
            if (activeDot) activeDot.classList.add('active');
        });

        const mobileColorSVG = mobileColorBtn.querySelector('circle');
        if (mobileColorSVG) {
            mobileColorSVG.setAttribute('fill', newColor);
        }
    }

    colorPalette.addEventListener('click', (e) => {
        const target = e.target.closest('[data-color]');
        if (target) {
            handleColorChange(target.dataset.color);
        }
    });
    mobileColorPalette.addEventListener('click', (e) => {
        const target = e.target.closest('.color-dot');
        if (target) {
            handleColorChange(target.dataset.color);
            mobileColorContainer.classList.remove('active');
        }
    });

    const mobileFillColorBtn = document.getElementById('mobileFillColorBtn');
    const mobileFillColorContainer = document.getElementById('mobile-fill-color-container');

    function handleFillColorChange(newColor) {
        if (canvasState.selectedLayers.length > 0) {
            canvasState.selectedLayers.forEach(layer => {
                if (['rect', 'ellipse', 'parallelogram', 'triangle', 'trapezoid', 'rhombus'].includes(layer.type)) {
                    layer.fillColor = newColor;
                    if (canvasState.tileManager) {
                        canvasState.tileManager.invalidateLayer(layer, canvasState);
                    }
                }
            });
            redrawCallback();
            canvasState.saveState(canvasState.layers);
        }

        canvasState.activeFillColor = newColor;

        if (fillColorPalette && mobileFillColorPalette) {
            [fillColorPalette, mobileFillColorPalette].forEach(palette => {
                palette.querySelectorAll('.active').forEach(el => el.classList.remove('active'));
                const activeDot = palette.querySelector(`[data-fill="${newColor}"]`);
                if (activeDot) activeDot.classList.add('active');
            });
        }

        // Update desktop fill button icon
        if (desktopFillColorBtn) {
            const desktopFillSVG = desktopFillColorBtn.querySelector('svg');
            if (desktopFillSVG) {
                if (newColor === 'transparent') {
                    desktopFillSVG.innerHTML = '<path d="M19 11l-8-8-8 8a8 8 0 1 0 16 0z"></path>';
                    desktopFillSVG.setAttribute('fill', 'none');
                    desktopFillSVG.setAttribute('stroke', 'currentColor');
                } else {
                    desktopFillSVG.innerHTML = '<path d="M19 11l-8-8-8 8a8 8 0 1 0 16 0z"></path>';
                    desktopFillSVG.setAttribute('fill', newColor);
                    desktopFillSVG.setAttribute('stroke', newColor);
                }
            }
        }

        // Update mobile fill button icon
        if (mobileFillColorBtn) {
            const mobileFillColorSVG = mobileFillColorBtn.querySelector('svg');
            if (mobileFillColorSVG) {
                if (newColor === 'transparent') {
                    mobileFillColorSVG.innerHTML = '<path d="M19 11l-8-8-8 8a8 8 0 1 0 16 0z"></path>';
                    mobileFillColorSVG.setAttribute('fill', 'none');
                    mobileFillColorSVG.setAttribute('stroke', 'currentColor');
                } else {
                    mobileFillColorSVG.innerHTML = '<path d="M19 11l-8-8-8 8a8 8 0 1 0 16 0z"></path>';
                    mobileFillColorSVG.setAttribute('fill', newColor);
                    mobileFillColorSVG.setAttribute('stroke', newColor);
                }
            }
        }
    }

    if (fillColorPalette) {
        fillColorPalette.addEventListener('click', (e) => {
            const target = e.target.closest('[data-fill]');
            if (target) {
                handleFillColorChange(target.dataset.fill);
                const desktopContainer = document.getElementById('desktopFillColorContainer');
                if (desktopContainer) desktopContainer.classList.remove('active');
            }
        });
    }

    if (mobileFillColorPalette) {
        mobileFillColorPalette.addEventListener('click', (e) => {
            const target = e.target.closest('.color-dot');
            if (target) {
                handleFillColorChange(target.dataset.fill);
                if (mobileFillColorContainer) mobileFillColorContainer.classList.remove('active');
            }
        });
    }


    const lineWidthIndicator = document.getElementById('lineWidthIndicator');
    const widthInputs = document.querySelectorAll('.line-width-input');
    const widthSliders = document.querySelectorAll('.line-width-slider');
    const allPresets = document.querySelectorAll('.line-width-presets');

    const mobileWidthValue = document.getElementById('mobileWidthValue');

    let saveStateTimeout = null;

    function handleLineWidthChange(newWidth, save = false) {
        const value = Math.max(1, Math.min(100, parseInt(newWidth, 10) || 1));

        if (canvasState.activeTool === 'eraser') {
            canvasState.activeEraserWidth = value;
            canvasState.canvas.style.cursor = utils.getEraserCursorStyle(value, canvasState.zoom, document.body.classList.contains('dark-theme'));
        } else {
            canvasState.activeLineWidth = value;
        }

        widthInputs.forEach(input => input.value = value);
        widthSliders.forEach(slider => slider.value = value);
        if (mobileWidthValue) mobileWidthValue.textContent = value;

        allPresets.forEach(container => {
            container.querySelectorAll('button').forEach(btn => {
                let presetValToCheck = parseInt(btn.dataset.preset);
                if (canvasState.activeTool === 'eraser') {
                    if (presetValToCheck === 2) presetValToCheck = 10;
                    else if (presetValToCheck === 8) presetValToCheck = 40;
                    else if (presetValToCheck === 16) presetValToCheck = 80;
                }
                btn.classList.toggle('active', presetValToCheck === value);
            });
        });

        if (canvasState.selectedLayers.length > 0) {
            canvasState.selectedLayers.forEach(layer => {
                if (layer.hasOwnProperty('lineWidth')) {
                    layer.lineWidth = value;
                    if (canvasState.tileManager) {
                        canvasState.tileManager.invalidateLayer(layer, canvasState);
                    }
                }
            });
            redrawCallback();
        }

        clearTimeout(saveStateTimeout);
        if (save) {
            saveStateTimeout = setTimeout(() => {
                if (canvasState.selectedLayers.length > 0) handlers.performSaveState(canvasState.layers);
            }, 300);
        }
    }

    document.querySelectorAll('.size-editor-wrapper, .size-editor-wrapper-mobile, .line-width-slider-popup').forEach(wrapper => {
        wrapper.addEventListener('click', e => {
            const button = e.target.closest('button');
            if (!button) return;

            const activeProp = canvasState.activeTool === 'eraser' ? canvasState.activeEraserWidth : canvasState.activeLineWidth;
            if (button.dataset.action === 'increase-width') {
                handleLineWidthChange(activeProp + 1, true);
            } else if (button.dataset.action === 'decrease-width') {
                handleLineWidthChange(activeProp - 1, true);
            } else if (button.dataset.preset) {
                let presetValue = parseInt(button.dataset.preset, 10);
                if (canvasState.activeTool === 'eraser') {
                    // Map S (2) -> 10, M (8) -> 40, L (16) -> 80
                    if (presetValue === 2) presetValue = 10;
                    else if (presetValue === 8) presetValue = 40;
                    else if (presetValue === 16) presetValue = 80;
                }
                handleLineWidthChange(presetValue, true);
            }
        });
    });

    widthInputs.forEach(input => {
        input.addEventListener('change', e => handleLineWidthChange(e.target.value, true));
    });

    sliderContainers.forEach(container => {
        const button = container.querySelector('.line-width-slider-btn');
        if (button) {
            button.addEventListener('click', e => {
                e.stopPropagation();
                toggleDropdown(container);
            });
        }
    });

    const onSliderMove = (e) => {
        const slider = e.target.closest('.line-width-slider') || widthSliders[0];
        const zoom = canvasState.zoom;
        const size = parseFloat(slider.value) * zoom;
        lineWidthIndicator.style.width = `${size}px`;
        lineWidthIndicator.style.height = `${size}px`;
        lineWidthIndicator.style.left = `${e.clientX}px`;
        lineWidthIndicator.style.top = `${e.clientY}px`;
    };

    const onSliderUp = () => {
        lineWidthIndicator.classList.remove('visible');
        document.removeEventListener('pointermove', onSliderMove);
        document.removeEventListener('pointerup', onSliderUp);
    };

    widthSliders.forEach(slider => {
        slider.addEventListener('input', e => handleLineWidthChange(e.target.value, false));
        slider.addEventListener('change', e => handleLineWidthChange(e.target.value, true));
        slider.addEventListener('pointerdown', (e) => {
            lineWidthIndicator.classList.add('visible');
            onSliderMove(e);
            document.addEventListener('pointermove', onSliderMove);
            document.addEventListener('pointerup', onSliderUp);
        });
    });

    window.addEventListener('changeLineWidth', (e) => {
        const activeProp = canvasState.activeTool === 'eraser' ? canvasState.activeEraserWidth : canvasState.activeLineWidth;
        const currentWidth = parseInt(activeProp, 10);
        const step = currentWidth < 10 ? 1 : (currentWidth < 30 ? 2 : 5);
        let newWidth = e.detail.direction === 'increase' ? currentWidth + step : currentWidth - step;
        handleLineWidthChange(newWidth, true);
    });

    function handleLineStyleChange(newStyle, button) {
        canvasState.activeLineStyle = newStyle;

        [lineStyleOptions, mobileLineStyleOptions].forEach(options => {
            options.querySelectorAll('.active').forEach(el => el.classList.remove('active'));
            const newActiveButton = options.querySelector(`[data-style="${newStyle}"]`);
            if (newActiveButton) newActiveButton.classList.add('active');
        });

        if (button) {
            const newIconSVG = button.innerHTML;
            if (lineStyleBtn) lineStyleBtn.innerHTML = newIconSVG;
            if (mobileStyleBtn) mobileStyleBtn.innerHTML = newIconSVG;
        }

        if (canvasState.selectedLayers.length > 0) {
            const shapes3DOrder = ['sphere', 'cone', 'parallelepiped', 'pyramid', 'frustum', 'truncated-pyramid', 'truncated-sphere'];
            canvasState.selectedLayers.forEach(layer => {
                if (layer.hasOwnProperty('lineWidth') && !shapes3DOrder.includes(layer.type)) {
                    layer.lineStyle = newStyle;
                    if (canvasState.tileManager) {
                        canvasState.tileManager.invalidateLayer(layer, canvasState);
                    }
                }
            });
            redrawCallback();
            handlers.performSaveState(canvasState.layers);
        }

        if (lineStyleContainer) lineStyleContainer.classList.remove('active');
    }

    lineStyleOptions.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button || button.disabled) return;
        handleLineStyleChange(button.dataset.style, button);
    });
    mobileLineStyleOptions.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button || button.disabled) return;
        handleLineStyleChange(button.dataset.style, button);
        mobileStyleContainer.classList.remove('active');
    });

    if (lineStyleBtn && lineStyleContainer) {
        lineStyleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleDropdown(lineStyleContainer);
        });
    }

    if (desktopFillColorBtn && desktopFillColorContainer) {
        desktopFillColorBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleDropdown(desktopFillColorContainer);
        });
    }

    document.getElementById('toggleToolbar').addEventListener('click', () => { toolbarWrapper.classList.toggle('collapsed'); });

    const logo = document.getElementById('logo');
    const settingsMenu = document.getElementById('settingsMenu');
    const clearCanvasBtn = document.getElementById('clearCanvas');
    const dragHandle = document.querySelector('.toolbar-drag-handle');
    const confirmClearModal = document.getElementById('confirmClearModal');
    const confirmClearBtn = document.getElementById('confirmClearBtn');
    const cancelClearBtn = document.getElementById('cancelClearBtn');

    logo.addEventListener('click', (e) => {
        e.stopPropagation();
        settingsMenu.classList.remove('export-open');
        const menu = document.getElementById('exportMenu');
        if (menu) menu.classList.remove('open');
        settingsMenu.classList.toggle('visible');
    });

    const exportMenu = document.getElementById('exportMenu');
    const hideExportMenu = () => {
        if (!exportMenu) return;
        exportMenu.classList.remove('open');
        settingsMenu.classList.remove('export-open');
    };
    if (exportMenu) {
        exportMenu.addEventListener('click', (e) => {
            if (e.target.closest('.export-submenu')) return;
            e.preventDefault();
            e.stopPropagation();
            const open = !exportMenu.classList.contains('open');
            exportMenu.classList.toggle('open', open);
            settingsMenu.classList.toggle('export-open', open);
        });
        exportMenu.querySelectorAll('.export-submenu a').forEach(link => {
            link.addEventListener('click', () => {
                setTimeout(() => {
                    hideExportMenu();
                    settingsMenu.classList.remove('visible');
                }, 0);
            });
        });
    }

    const findDrawingsBtn = document.getElementById('findDrawingsBtn');
    if (findDrawingsBtn) {
        findDrawingsBtn.addEventListener('click', (e) => {
            e.preventDefault();
            settingsMenu.classList.remove('visible');
            if (canvasState.layers.length === 0) return;
            if (typeof canvasState.zoomToFit === 'function') {
                canvasState.zoomToFit();
            }
        });
    }

    clearCanvasBtn.addEventListener('click', (e) => {
        e.preventDefault();
        settingsMenu.classList.remove('visible');
        confirmClearModal.classList.remove('hidden');
        confirmClearModal.classList.add('active');
    });

    function hideConfirmModal() {
        confirmClearModal.classList.add('hidden');
        confirmClearModal.classList.remove('active');
    }

    // --- НАЧАЛО ИЗМЕНЕНИЙ ---
    confirmClearBtn.addEventListener('click', () => {
        const hasRulers = Array.isArray(canvasState.rulers) && canvasState.rulers.length > 0;
        if (canvasState.layers.length === 0 && !hasRulers && (!window.stickerApp || window.stickerApp.stickers.length === 0)) {
            hideConfirmModal();
            return;
        }

        // Клонируем все текущие слои для записи в историю как "до" изменения
        const layersToDelete = utils.cloneLayersForAction(canvasState.layers);

        // Сначала очищаем состояние, и только потом фиксируем изменение:
        // снимок "после" в истории берётся из canvasState.layers в момент вызова.
        canvasState.layers = [];
        canvasState.selectedLayers = [];
        canvasState.editingAnnotationsLayerId = null;
        // Линейки, транспортир и угольники — тоже объекты доски.
        canvasState.rulers = [];
        if (canvasState.saveViewState) canvasState.saveViewState();

        // Создаем корректный объект изменения для системы истории
        const change = {
            type: 'deletion',
            before: layersToDelete,
            after: [], // "После" - это пустой холст
        };

        // Получаем функцию commitChange, привязанную в main.js
        const commitChange = canvasState.saveState;
        if (commitChange) {
            commitChange(change);
        }

        if (canvasState.viewState) {
            canvasState.viewState.stickerLinks = [];
        }

        if (window.stickerApp) {
            window.stickerApp.clear();
        }

        // Очищаем кэш тайлов и пространственную сетку
        if (canvasState.tileManager) {
            canvasState.tileManager.clear();
        }
        if (canvasState.spatialGrid) {
            canvasState.spatialGrid = new Map();
        }
        if (canvasState.layerBBoxCache) {
            canvasState.layerBBoxCache.clear();
        }
        canvasState._notebookReflowed = false;

        redrawCallback();
        if (canvasState.canvasMode === 'notebook' && typeof canvasState.centerFirstNotebookPage === 'function') {
            canvasState.centerFirstNotebookPage();
        }
        hideConfirmModal();

        if (localStorage.getItem('boardShowCanvasOnClear') !== 'false' && typeof canvasState.showCanvasOnboarding === 'function') {
            setTimeout(() => canvasState.showCanvasOnboarding({ fromClear: true }), 80);
        }
    });
    // --- КОНЕЦ ИЗМЕНЕНИЙ ---

    cancelClearBtn.addEventListener('click', hideConfirmModal);
    confirmClearModal.addEventListener('click', (e) => {
        if (e.target === confirmClearModal) {
            hideConfirmModal();
        }
    });

    document.addEventListener('click', (e) => {
        if (!settingsMenu.contains(e.target) && e.target !== logo) {
            settingsMenu.classList.remove('visible');
            hideExportMenu();
        }

        const clickedInsideSubtool = allSubtoolContainers.some(c => c.contains(e.target));
        if (!clickedInsideSubtool) {
            allSubtoolContainers.forEach(c => {
                c.classList.remove('active');
                resetSubtoolMenuPosition(c);
            });
        }
    });

    window.addEventListener('resize', () => {
        allSubtoolContainers.forEach(c => {
            if (c.classList.contains('active')) {
                clampSubtoolMenuToViewport(c);
            }
        });
    });

    let isDragging = false, offsetX;
    dragHandle.addEventListener('mousedown', (e) => { isDragging = true; const rect = toolbarWrapper.getBoundingClientRect(); offsetX = e.clientX - rect.left; document.body.style.userSelect = 'none'; });
    document.addEventListener('mousemove', (e) => { if (isDragging) { const toolbarWidth = toolbarWrapper.offsetWidth; const windowWidth = window.innerWidth; let newLeft = e.clientX - offsetX; if (newLeft < 0) newLeft = 0; if (newLeft + toolbarWidth > windowWidth) newLeft = windowWidth - toolbarWidth; toolbarWrapper.style.left = `${newLeft}px`; toolbarWrapper.style.transform = 'none'; } });
    document.addEventListener('mouseup', () => { isDragging = false; document.body.style.userSelect = 'auto'; });
}