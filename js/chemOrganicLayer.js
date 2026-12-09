// --- START OF FILE js/chemOrganicLayer.js ---
// Интерактивный Конструктор структурных органических формул (ОГЭ / ЕГЭ):
// - Левая палитра атомов, функциональных групп (-OH, -CHO, -COOH, -NH₂, -NO₂, =O) и циклов (бензол, C₆, C₅, C₄, C₃)
// - Клик по атому -> умное ветвление под оптимальным углом 120°/180°; перетягивание атом->атом -> связь; клик по связи -> 1→2→3
// - 3 школьных стиля: полуструктурная (CH₃–CH₂–OH), скелетная, полная (с явными H)
// - Автоподсчёт брутто-формулы, молярной массы M, класса соединения и проверка валентности
// - Чистый JSON-слой type: 'chemOrganic' — готов к WebRTC.

import { cloneLayersForAction } from './utils.js?v=1.4.19';
import {
    ORGANIC_PRESETS,
    cloneMolecule,
    createDefaultOrganicMolecule,
    analyzeOrganicMolecule,
    addTemplateToMolecule,
    computeOrganicFitCamera,
    drawOrganicScene,
    hitTestOrganic,
} from './chemOrganicEngine.js?v=1.4.41';

export { ORGANIC_PRESETS, analyzeOrganicMolecule, drawOrganicScene };

function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const TOOL_GROUPS = [
    {
        title: 'Режим',
        items: [
            { id: 'select', label: 'Двигать', badge: '👆', tip: 'Выделять, перемещать атомы и кликать связи (1→2→3)' },
            { id: 'bond',   label: 'Связь',   badge: '— =', tip: 'Тяните от атома к атому для связи, клик по связи меняет кратность' },
        ],
    },
    {
        title: 'Атомы и группы',
        items: [
            { id: 'C',    label: 'C (CH₃)',  badge: 'C',    col: '#0f172a', tip: 'Добавить атом углерода / метил' },
            { id: 'C2',   label: '–C₂H₅',    badge: 'C₂',   col: '#334155', tip: 'Добавить этильную группу' },
            { id: 'OH',   label: '–OH',      badge: 'OH',   col: '#dc2626', tip: 'Гидроксильная группа (спирт / фенол)' },
            { id: 'CO',   label: '=O',       badge: '=O',   col: '#dc2626', tip: 'Карбонильная группа (кетон)' },
            { id: 'CHO',  label: '–CHO',     badge: 'CHO',  col: '#dc2626', tip: 'Альдегидная группа' },
            { id: 'COOH', label: '–COOH',    badge: 'COOH', col: '#b91c1c', tip: 'Карбоксильная группа (кислота)' },
            { id: 'NH2',  label: '–NH₂',     badge: 'NH₂',  col: '#2563eb', tip: 'Аминогруппа' },
            { id: 'NO2',  label: '–NO₂',     badge: 'NO₂',  col: '#1d4ed8', tip: 'Нитрогруппа' },
            { id: 'Cl',   label: '–Cl',      badge: 'Cl',   col: '#059669', tip: 'Хлор' },
            { id: 'Br',   label: '–Br',      badge: 'Br',   col: '#9a3412', tip: 'Бром' },
            { id: 'O',    label: '–O–',      badge: 'O',    col: '#dc2626', tip: 'Атом кислорода (эфирный мостик)' },
            { id: 'N',    label: 'N',        badge: 'N',    col: '#2563eb', tip: 'Атом азота' },
        ],
    },
    {
        title: 'Циклы',
        items: [
            { id: 'benzene',      label: 'Бензол',    badge: '⌬', col: '#4f46e5', tip: 'Бензольное кольцо (C₆H₆)' },
            { id: 'cyclohexane',  label: 'Цикло-C₆',  badge: '⬡', col: '#334155', tip: 'Циклогексан (6-членный цикл)' },
            { id: 'cyclopentane', label: 'Цикло-C₅',  badge: '⬠', col: '#334155', tip: 'Циклопентан (5-членный цикл)' },
            { id: 'cyclobutane',  label: 'Цикло-C₄',  badge: '□', col: '#334155', tip: 'Циклобутан (4-членный цикл)' },
            { id: 'cyclopropane', label: 'Цикло-C₃',  badge: '△', col: '#334155', tip: 'Циклопропан (3-членный цикл)' },
        ],
    },
];

// ============================================================================
// 1. СЛОЙ НА ДОСКЕ И ПЕРЕКЛЮЧЕНИЕ СТИЛЯ ПРЯМО НА ДОСКЕ
// ============================================================================
export function drawChemOrganicLayer(ctx, layer) {
    if (!layer || layer.type !== 'chemOrganic') return;
    const x = layer.x || 0;
    const y = layer.y || 0;
    const w = layer.width || 460;
    const h = layer.height || 320;
    const dark = document.body && document.body.classList.contains('dark-theme');
    ctx.save();
    ctx.translate(x, y);
    drawOrganicScene(ctx, layer, w, h, { theme: dark ? 'dark' : 'light', isEditor: false });
    ctx.restore();
}

function serializeOrganicData(data) {
    return {
        molecule: data.molecule ? cloneMolecule(data.molecule) : createDefaultOrganicMolecule('acetic_acid'),
        title: String(data.title || ''),
        style: ['condensed', 'skeletal', 'expanded'].includes(data.style) ? data.style : 'condensed',
        showAromaticCircle: data.showAromaticCircle !== false,
        showNumbers: !!data.showNumbers,
        showTitle: data.showTitle !== false,
        showFormula: data.showFormula !== false,
        transparentBg: !!data.transparentBg,
    };
}

export function createChemOrganicLayer(data, center = { x: 420, y: 280 }) {
    const ser = serializeOrganicData(data);
    const w = 480;
    const h = 340;
    return {
        id: `chemOrganic_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'chemOrganic',
        x: Math.round(center.x - w / 2),
        y: Math.round(center.y - h / 2),
        width: w,
        height: h,
        ...ser,
        rotation: 0,
        pivot: { x: 0, y: 0 },
    };
}

export function addChemOrganicToBoard(canvasState, data, center = null) {
    if (!canvasState) return null;
    const dpr = window.devicePixelRatio || 1;
    const vw = (canvasState.canvas?.width || window.innerWidth) / dpr;
    const vh = (canvasState.canvas?.height || window.innerHeight) / dpr;
    const c = center || {
        x: (vw / 2 - (canvasState.panX || 0)) / (canvasState.zoom || 1),
        y: (vh / 2 - (canvasState.panY || 0)) / (canvasState.zoom || 1),
    };
    const layer = createChemOrganicLayer(data, c);
    canvasState.layers.push(layer);
    if (canvasState.spatialGrid) {
        const sc = Math.floor(layer.x / 500), ec = Math.floor((layer.x + layer.width) / 500);
        const sr = Math.floor(layer.y / 500), er = Math.floor((layer.y + layer.height) / 500);
        for (let r = sr; r <= er; r++) {
            for (let col = sc; col <= ec; col++) {
                const key = `${col}_${r}`;
                if (!canvasState.spatialGrid.has(key)) canvasState.spatialGrid.set(key, []);
                canvasState.spatialGrid.get(key).push(layer);
            }
        }
    }
    if (canvasState.activeTool !== 'select') {
        const selectBtn = document.querySelector('button[data-tool="select"]');
        if (selectBtn) {
            canvasState.activeTool = 'select';
            document.querySelectorAll('.toolbar button').forEach(btn => btn.classList.remove('active'));
            selectBtn.classList.add('active');
        }
    }
    if (canvasState.tileManager) canvasState.tileManager.clear();
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'creation', before: [], after: cloneLayersForAction([layer]) });
    }
    canvasState.selectedLayers = [layer];
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
    return layer;
}

export function cycleChemOrganicBoardStyle(canvasState, layer) {
    if (!canvasState || !layer || layer.type !== 'chemOrganic') return;
    const order = ['condensed', 'skeletal', 'expanded'];
    const before = cloneLayersForAction([layer]);
    const idx = order.indexOf(layer.style || 'condensed');
    layer.style = order[(idx + 1) % order.length];
    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([layer]) });
    }
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
}

// ============================================================================
// 2. ВИЗУАЛЬНЫЙ КОНСТРУКТОР СТРУКТУРНЫХ ОРГАНИЧЕСКИХ ФОРМУЛ (МОДАЛЬНОЕ ОКНО)
// ============================================================================
let activeOrganicOverlay = null;

export function openChemOrganicEditor(canvasState, existingLayer = null, center = null) {
    if (activeOrganicOverlay) activeOrganicOverlay.remove();

    const data = existingLayer
        ? serializeOrganicData(existingLayer)
        : {
            molecule: createDefaultOrganicMolecule('acetic_acid'),
            title: 'Уксусная кислота',
            style: 'condensed',
            showAromaticCircle: true,
            showNumbers: false,
            showTitle: true,
            showFormula: true,
            transparentBg: false,
        };

    let activeTool = 'C'; // 'select' | 'bond' | template kind ('C', 'OH', 'benzene', ...)
    let selected = null;  // { kind: 'atom'|'bond', id }
    let hover = null;
    let dragBond = null;
    let activeDrag = null;
    let camera = { pxPerUnit: 56, panX: 0, panY: 0 };
    let undoStack = [];
    let lastGeom = null;
    let rafId = null;

    const pushUndo = () => {
        undoStack.push(cloneMolecule(data.molecule));
        if (undoStack.length > 40) undoStack.shift();
    };

    const overlay = document.createElement('div');
    overlay.className = 'lt-tpl-overlay';
    overlay.innerHTML = `
        <div class="lt-phys-modal lt-phys-modal-wide">
            <div class="lt-tpl-head">
                <div class="lt-float-title" style="font-size:15.5px;">
                    <img src="icons_bord/icon-chem-organic.png" alt="Органика" style="width:24px;height:24px;">
                    <span>Конструктор органических формул</span>
                </div>
                <div class="lt-phys-tabs-inline" data-el="styleTabs">
                    <button type="button" class="lt-phys-tab-pill ${data.style === 'condensed' ? 'active' : ''}" data-style="condensed">Полуструктурная (CH₃)</button>
                    <button type="button" class="lt-phys-tab-pill ${data.style === 'skeletal' ? 'active' : ''}" data-style="skeletal">Скелетная</button>
                    <button type="button" class="lt-phys-tab-pill ${data.style === 'expanded' ? 'active' : ''}" data-style="expanded">Полная (с H)</button>
                </div>
                <button type="button" class="lt-head-btn" data-act="close" title="Закрыть (Esc)">&times;</button>
            </div>

            <div class="lt-phys-workspace">
                <div class="lt-org-dock" data-el="orgDock">
                    ${TOOL_GROUPS.map(grp => `
                        <div class="lt-org-grp-title">${grp.title}</div>
                        <div class="lt-org-grid">
                            ${grp.items.map(it => `
                                <button type="button" class="lt-org-tool ${activeTool === it.id ? 'active' : ''}" data-otool="${it.id}" title="${esc(it.tip)}">
                                    <span class="lt-org-badge" ${it.col ? `style="color:${it.col};"` : ''}>${it.badge}</span>
                                    <span class="lt-org-lbl">${it.label}</span>
                                </button>
                            `).join('')}
                        </div>
                    `).join('')}
                    <button type="button" class="lt-dnd-trash" data-el="delBtn" title="Удалить выбранный атом или связь (Delete)">
                        <span>🗑</span> <em data-el="delLabel" style="font-style:normal;">Удалить</em>
                    </button>
                </div>

                <div class="lt-phys-left">
                    <div class="lt-lego-topbar">
                        <div class="lt-lego-bases">
                            <select class="lt-lego-select" data-el="presetSel" style="max-width:190px;" title="Готовые органические молекулы ОГЭ/ЕГЭ">
                                <option value="">Готовые молекулы…</option>
                                ${ORGANIC_PRESETS.map(p => `<option value="${p.id}">${esc(p.name)} (${p.formulaHint})</option>`).join('')}
                            </select>
                            <span class="lt-dnd-hint" data-el="toolHint">Клик по атому — пристроить ветку • Клик по связи — <b>1→2→3</b></span>
                        </div>
                        <div class="lt-lego-actions">
                            <button type="button" class="lt-chip" data-act="undo" title="Отменить (Ctrl+Z)">↶</button>
                            <button type="button" class="lt-chip" data-act="fit" title="Вместить молекулу">⊞</button>
                            <button type="button" class="lt-chip" data-act="clear" title="Очистить холст">🧹</button>
                        </div>
                    </div>
                    <div class="lt-phys-canvas-wrap" data-el="wrap">
                        <canvas data-el="canvas" class="lt-plan-canvas"></canvas>
                        <div class="lt-qbar" data-el="quickBar" style="display:none;"></div>
                    </div>
                </div>

                <div class="lt-phys-side lt-dnd-side">
                    <div class="lt-plan-sec">
                        <div class="lt-plan-sec-title">Вещество</div>
                        <input type="text" class="lt-org-title-in" data-el="titleInput" value="${esc(data.title)}" placeholder="Название (например, Этанол)">
                    </div>
                    <div class="lt-plan-sec" data-el="infoBox"></div>
                    <div class="lt-plan-sec">
                        <div class="lt-plan-sec-title">Оформление</div>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showAromaticCircle" ${data.showAromaticCircle ? 'checked' : ''}> Круг в бензольном кольце</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showNumbers" ${data.showNumbers ? 'checked' : ''}> Нумерация атомов C</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showTitle" ${data.showTitle ? 'checked' : ''}> Название сверху</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showFormula" ${data.showFormula ? 'checked' : ''}> Формула и M внизу</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="transparentBg" ${data.transparentBg ? 'checked' : ''}> Прозрачный фон</label>
                    </div>
                </div>
            </div>

            <div class="lt-graph-footer">
                <span class="lt-muted-hint" data-el="footerInfo"></span>
                <div style="display:flex;gap:8px;">
                    <button type="button" class="lt-btn-sec" data-act="close">Отмена</button>
                    <button type="button" class="lt-btn-primary" data-act="save">${existingLayer ? 'Сохранить изменения' : 'Добавить на доску'}</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    activeOrganicOverlay = overlay;

    const wrap = overlay.querySelector('[data-el="wrap"]');
    const canvas = overlay.querySelector('[data-el="canvas"]');
    const ctx = canvas.getContext('2d');
    const quickBar = overlay.querySelector('[data-el="quickBar"]');
    const infoBox = overlay.querySelector('[data-el="infoBox"]');
    const footerInfo = overlay.querySelector('[data-el="footerInfo"]');
    const titleInput = overlay.querySelector('[data-el="titleInput"]');
    const presetSel = overlay.querySelector('[data-el="presetSel"]');
    const delBtn = overlay.querySelector('[data-el="delBtn"]');
    const delLabel = overlay.querySelector('[data-el="delLabel"]');

    let cssW = 540, cssH = 440;
    const ensureSize = () => {
        const r = wrap.getBoundingClientRect();
        const cw = Math.max(360, Math.floor(r.width - 16));
        const ch = Math.max(280, Math.floor(r.height - 16));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const tw = Math.round(cw * dpr), th = Math.round(ch * dpr);
        if (canvas.width !== tw || canvas.height !== th) {
            canvas.width = tw; canvas.height = th;
            canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
        }
        cssW = cw; cssH = ch;
        return dpr;
    };

    const fitCamera = () => {
        ensureSize();
        camera = computeOrganicFitCamera(data.molecule, cssW, cssH, 24, 24);
    };

    const deleteSelected = () => {
        if (!selected) return;
        pushUndo();
        if (selected.kind === 'atom') {
            data.molecule.atoms = data.molecule.atoms.filter(a => a.id !== selected.id);
            data.molecule.bonds = data.molecule.bonds.filter(b => b.a !== selected.id && b.b !== selected.id);
        } else if (selected.kind === 'bond') {
            data.molecule.bonds = data.molecule.bonds.filter(b => b.id !== selected.id);
        }
        selected = null;
        rebuildQuickBar();
        renderNow();
    };

    const rebuildQuickBar = () => {
        delBtn.classList.toggle('is-ready', !!selected);
        if (!selected) {
            delLabel.textContent = 'Удалить';
            quickBar.style.display = 'none';
            quickBar.innerHTML = '';
            return;
        }
        if (selected.kind === 'atom') {
            const a = data.molecule.atoms.find(x => x.id === selected.id);
            if (!a) { selected = null; quickBar.style.display = 'none'; return; }
            delLabel.textContent = `Удалить ${a.el}`;
            quickBar.style.display = 'flex';
            quickBar.innerHTML = `
                <span class="lt-qbar-tag">Атом ${esc(a.el === 'NO2' ? 'NO₂' : a.el)}</span>
                ${['C', 'O', 'N', 'Cl', 'Br', 'S', 'NO2'].map(el => `
                    <button type="button" class="lt-chip ${a.el === el ? 'is-active' : ''}" data-qel="${el}">${el === 'NO2' ? 'NO₂' : el}</button>
                `).join('')}
                <button type="button" class="lt-qbar-del" data-qdel="1" title="Удалить (Delete)">🗑</button>
            `;
            quickBar.querySelectorAll('[data-qel]').forEach(btn => btn.addEventListener('click', () => {
                pushUndo();
                a.el = btn.dataset.qel;
                rebuildQuickBar();
                renderNow();
            }));
            quickBar.querySelector('[data-qdel]')?.addEventListener('click', deleteSelected);
        } else if (selected.kind === 'bond') {
            const b = data.molecule.bonds.find(x => x.id === selected.id);
            if (!b) { selected = null; quickBar.style.display = 'none'; return; }
            delLabel.textContent = 'Удалить связь';
            quickBar.style.display = 'flex';
            quickBar.innerHTML = `
                <span class="lt-qbar-tag">Связь</span>
                <button type="button" class="lt-chip ${b.order === 1 ? 'is-active' : ''}" data-qord="1">— Одинарная</button>
                <button type="button" class="lt-chip ${b.order === 2 ? 'is-active' : ''}" data-qord="2">= Двойная</button>
                <button type="button" class="lt-chip ${b.order === 3 ? 'is-active' : ''}" data-qord="3">≡ Тройная</button>
                <button type="button" class="lt-qbar-del" data-qdel="1" title="Удалить">🗑</button>
            `;
            quickBar.querySelectorAll('[data-qord]').forEach(btn => btn.addEventListener('click', () => {
                pushUndo();
                b.order = Number(btn.dataset.qord);
                rebuildQuickBar();
                renderNow();
            }));
            quickBar.querySelector('[data-qdel]')?.addEventListener('click', deleteSelected);
        }
    };

    const renderNow = () => {
        rafId = null;
        const dpr = ensureSize();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const dark = document.body && document.body.classList.contains('dark-theme');
        lastGeom = drawOrganicScene(ctx, data, cssW, cssH, {
            theme: dark ? 'dark' : 'light',
            isEditor: true,
            camera,
            selected,
            hover,
            dragBond,
        });
        const an = lastGeom.analysis;
        const warnHtml = an.valenceWarnings.length
            ? `<div class="lt-phys-badge is-warn">⚠️ Валентность: ${esc(an.valenceWarnings.join(', '))}</div>`
            : `<div class="lt-phys-badge is-ok">✓ ${esc(an.compoundClass)}</div>`;
        infoBox.innerHTML = `
            <div class="lt-plan-sec-title">Анализ формулы</div>
            <div class="lt-plan-mline"><b>Брутто-формула:</b> <span style="color:#2563eb;font-weight:800;">${esc(an.formula)}</span></div>
            <div class="lt-plan-mline"><b>Молярная масса:</b> M = ${an.molarMass} г/моль</div>
            <div class="lt-plan-mline"><b>Атомов:</b> ${data.molecule.atoms.length} (скелет) • <b>Связей:</b> ${data.molecule.bonds.length}</div>
            ${warnHtml}
        `;
        footerInfo.textContent = `${data.title ? `${data.title} • ` : ''}${an.formula} • M = ${an.molarMass} г/моль • ${an.compoundClass}`;
    };

    const scheduleRedraw = () => {
        if (rafId !== null) return;
        rafId = requestAnimationFrame(renderNow);
    };

    // Выбор инструмента в левой палитре
    overlay.querySelectorAll('[data-otool]').forEach(btn => btn.addEventListener('click', () => {
        activeTool = btn.dataset.otool;
        overlay.querySelectorAll('[data-otool]').forEach(b => b.classList.toggle('active', b.dataset.otool === activeTool));
        canvas.style.cursor = activeTool === 'select' ? 'default' : 'crosshair';
    }));

    delBtn.addEventListener('click', deleteSelected);

    // Стили отображения (Полуструктурная / Скелетная / Полная)
    overlay.querySelectorAll('[data-style]').forEach(btn => btn.addEventListener('click', () => {
        data.style = btn.dataset.style;
        overlay.querySelectorAll('[data-style]').forEach(b => b.classList.toggle('active', b.dataset.style === data.style));
        renderNow();
    }));

    // Готовые молекулы
    presetSel.addEventListener('change', () => {
        const id = presetSel.value;
        presetSel.value = '';
        if (!id) return;
        const pr = ORGANIC_PRESETS.find(p => p.id === id);
        if (!pr) return;
        pushUndo();
        data.molecule = pr.build();
        data.title = pr.name;
        titleInput.value = pr.name;
        selected = null;
        fitCamera();
        rebuildQuickBar();
        renderNow();
    });

    titleInput.addEventListener('input', () => {
        data.title = titleInput.value;
        renderNow();
    });

    overlay.querySelectorAll('[data-opt]').forEach(chk => chk.addEventListener('change', () => {
        data[chk.dataset.opt] = chk.checked;
        renderNow();
    }));

    overlay.querySelector('[data-act="undo"]').addEventListener('click', () => {
        if (!undoStack.length) return;
        data.molecule = undoStack.pop();
        selected = null;
        rebuildQuickBar();
        renderNow();
    });
    overlay.querySelector('[data-act="fit"]').addEventListener('click', () => { fitCamera(); renderNow(); });
    overlay.querySelector('[data-act="clear"]').addEventListener('click', () => {
        pushUndo();
        data.molecule = { atoms: [], bonds: [] };
        data.title = '';
        titleInput.value = '';
        selected = null;
        rebuildQuickBar();
        renderNow();
    });

    // Интерактивное рисование, ветвление, замыкание циклов и перетаскивание атомов!
    const toggleOrCreateBond = (idA, idB) => {
        if (!idA || !idB || idA === idB) return;
        const existing = data.molecule.bonds.find(b => (b.a === idA && b.b === idB) || (b.a === idB && b.b === idA));
        pushUndo();
        if (existing) {
            existing.order = (existing.order % 3) + 1;
            selected = { kind: 'bond', id: existing.id };
        } else {
            const bid = `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
            data.molecule.bonds.push({ id: bid, a: idA, b: idB, order: 1 });
            selected = { kind: 'bond', id: bid };
        }
        rebuildQuickBar();
        renderNow();
    };

    canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.button !== 1) return;
        if (!lastGeom) return;
        const cr = canvas.getBoundingClientRect();
        const sx = e.clientX - cr.left, sy = e.clientY - cr.top;
        const wPos = lastGeom.toWorld(sx, sy);

        if (e.button === 1) {
            activeDrag = { kind: 'pan', sx, sy, panX: camera.panX, panY: camera.panY };
            canvas.setPointerCapture?.(e.pointerId);
            return;
        }

        const hit = hitTestOrganic(data.molecule, sx, sy, lastGeom);

        // Клик по существующей связи в любом режиме -> переключение кратности 1→2→3 (в режиме select: просто выделяет; двойной клик или bond -> переключает!)
        if (hit?.kind === 'bond') {
            if (activeTool === 'select') {
                if (selected?.kind === 'bond' && selected.id === hit.id) {
                    pushUndo();
                    hit.item.order = (hit.item.order % 3) + 1;
                } else {
                    selected = { kind: 'bond', id: hit.id };
                }
            } else {
                pushUndo();
                hit.item.order = (hit.item.order % 3) + 1;
                selected = { kind: 'bond', id: hit.id };
            }
            rebuildQuickBar();
            renderNow();
            return;
        }

        // Режим «Двигать»
        if (activeTool === 'select') {
            if (hit?.kind === 'atom') {
                selected = { kind: 'atom', id: hit.id };
                pushUndo();
                activeDrag = { kind: 'moveAtom', id: hit.id, startW: wPos, origX: hit.item.x, origY: hit.item.y };
                canvas.setPointerCapture?.(e.pointerId);
                rebuildQuickBar();
                renderNow();
            } else {
                selected = null;
                rebuildQuickBar();
                activeDrag = { kind: 'pan', sx, sy, panX: camera.panX, panY: camera.panY };
                canvas.setPointerCapture?.(e.pointerId);
                renderNow();
            }
            return;
        }

        // Режим «Связь» или любой атом/группа/цикл:
        if (hit?.kind === 'atom') {
            // Зажали на атоме -> если потянут на другой атом, соединим связью; если просто кликнули — пристроим ветку!
            activeDrag = { kind: 'atomPress', fromId: hit.id, startSX: sx, startSY: sy, moved: false };
            dragBond = { fromId: hit.id, sx, sy };
            canvas.setPointerCapture?.(e.pointerId);
            return;
        }

        // Клик по пустому месту -> добавляем выбранный атом/группу/цикл прямо туда!
        if (activeTool !== 'bond') {
            pushUndo();
            const newId = addTemplateToMolecule(data.molecule, activeTool, null, wPos);
            selected = newId ? { kind: 'atom', id: newId } : null;
            rebuildQuickBar();
            renderNow();
        }
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!lastGeom) return;
        const cr = canvas.getBoundingClientRect();
        const sx = e.clientX - cr.left, sy = e.clientY - cr.top;

        if (!activeDrag) {
            const h = hitTestOrganic(data.molecule, sx, sy, lastGeom);
            const changed = h?.kind !== hover?.kind || h?.id !== hover?.id;
            hover = h;
            if (changed) scheduleRedraw();
            return;
        }
        if (activeDrag.kind === 'pan') {
            camera.panX = activeDrag.panX + (sx - activeDrag.sx);
            camera.panY = activeDrag.panY + (sy - activeDrag.sy);
            scheduleRedraw();
            return;
        }
        if (activeDrag.kind === 'moveAtom') {
            const wPos = lastGeom.toWorld(sx, sy);
            const a = data.molecule.atoms.find(x => x.id === activeDrag.id);
            if (a) {
                a.x = Number((activeDrag.origX + (wPos.x - activeDrag.startW.x)).toFixed(3));
                a.y = Number((activeDrag.origY + (wPos.y - activeDrag.startW.y)).toFixed(3));
            }
            scheduleRedraw();
            return;
        }
        if (activeDrag.kind === 'atomPress') {
            if (Math.hypot(sx - activeDrag.startSX, sy - activeDrag.startSY) > 10) {
                activeDrag.moved = true;
            }
            dragBond = activeDrag.moved ? { fromId: activeDrag.fromId, sx, sy } : null;
            hover = hitTestOrganic(data.molecule, sx, sy, lastGeom);
            scheduleRedraw();
        }
    });

    const endDrag = (e) => {
        if (!activeDrag) return;
        const drag = activeDrag;
        activeDrag = null;
        dragBond = null;

        if (drag.kind === 'atomPress' && lastGeom) {
            const cr = canvas.getBoundingClientRect();
            const sx = e.clientX - cr.left, sy = e.clientY - cr.top;
            const targetHit = hitTestOrganic(data.molecule, sx, sy, lastGeom);
            if (drag.moved && targetHit?.kind === 'atom' && targetHit.id !== drag.fromId) {
                // Протянули от одного атома к другому -> соединяем (или повышаем кратность связи!)
                toggleOrCreateBond(drag.fromId, targetHit.id);
                return;
            }
            if (!drag.moved) {
                if (activeTool === 'bond') {
                    selected = { kind: 'atom', id: drag.fromId };
                    rebuildQuickBar();
                    renderNow();
                    return;
                }
                // Простой клик по атому -> пристраиваем выбранный атом / группу / цикл под идеальным углом!
                pushUndo();
                const newId = addTemplateToMolecule(data.molecule, activeTool, drag.fromId);
                selected = newId ? { kind: 'atom', id: newId } : null;
                rebuildQuickBar();
                renderNow();
                return;
            }
            // Протянули из атома на пустое место -> ставим новый атом прямо в точку отпускания!
            if (drag.moved) {
                const wPos = lastGeom.toWorld(sx, sy);
                const elMap = { bond: 'C', OH: 'O', NH2: 'N', CH3: 'C', CO: 'O', CHO: 'C', COOH: 'C', C2: 'C' };
                const el = ['benzene', 'cyclohexane', 'cyclopentane', 'cyclobutane', 'cyclopropane'].includes(activeTool)
                    ? 'C' : (elMap[activeTool] || activeTool);
                pushUndo();
                const aid = `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
                const bid = `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
                data.molecule.atoms.push({ id: aid, el, x: Number(wPos.x.toFixed(3)), y: Number(wPos.y.toFixed(3)) });
                data.molecule.bonds.push({ id: bid, a: drag.fromId, b: aid, order: activeTool === 'CO' ? 2 : 1 });
                selected = { kind: 'atom', id: aid };
                rebuildQuickBar();
                renderNow();
                return;
            }
        }
        scheduleRedraw();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        camera.pxPerUnit = Math.max(24, Math.min(115, camera.pxPerUnit * (e.deltaY < 0 ? 1.12 : 0.89)));
        scheduleRedraw();
    }, { passive: false });

    const onKey = (e) => {
        if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
        if (e.key === 'Escape') closeModal();
        else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
            e.preventDefault();
            deleteSelected();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            if (undoStack.length) {
                data.molecule = undoStack.pop();
                selected = null;
                rebuildQuickBar();
                renderNow();
            }
        }
    };
    const onResize = () => scheduleRedraw();
    const closeModal = () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', onResize);
        overlay.remove();
        activeOrganicOverlay = null;
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
    overlay.querySelectorAll('[data-act="close"]').forEach(b => b.addEventListener('click', closeModal));

    overlay.querySelector('[data-act="save"]').addEventListener('click', () => {
        const saved = serializeOrganicData(data);
        if (existingLayer) {
            const before = cloneLayersForAction([existingLayer]);
            Object.assign(existingLayer, saved);
            if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(existingLayer, canvasState);
            if (canvasState.saveState) {
                canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([existingLayer]) });
            }
            canvasState.selectedLayers = [existingLayer];
            if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
            if (canvasState.redraw) canvasState.redraw();
            if (canvasState.saveViewState) canvasState.saveViewState();
        } else {
            addChemOrganicToBoard(canvasState, saved, center);
        }
        closeModal();
    });

    requestAnimationFrame(() => {
        fitCamera();
        renderNow();
    });
}
