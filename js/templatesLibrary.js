// --- START OF FILE js/templatesLibrary.js ---
// Библиотека «Мои шаблоны» (Штампы): сохранение выделенного фрагмента доски и быстрая вставка в 1 клик.

import { cloneLayersForAction, serializeLayers, rehydrateLayers, buildSpatialGrid } from './utils.js?v=1.4.19';
import { getGroupBoundingBox } from './geometry.js?v=1.4.19';
import { createTableLayer } from './tableLayer.js?v=1.4.21';
import { createCurtainLayer } from './curtainLayer.js?v=1.4.21';

const STORAGE_KEY = 'boardUserTemplates_v1';

const BUILTIN_TEMPLATES = [
    {
        id: 'builtin_dano',
        name: 'Блок «Дано / Найти / Решение»',
        sub: 'Готовая разметка для физики и геометрии',
        build: (cx, cy, isDark) => {
            const col = isDark ? '#e2e8f0' : '#0f172a';
            const x0 = Math.round(cx - 210);
            const y0 = Math.round(cy - 130);
            return [
                { id: `tpl_l1_${Date.now()}`, type: 'line', x1: x0 + 165, y1: y0, x2: x0 + 165, y2: y0 + 260, color: col, lineWidth: 2, lineStyle: 'solid', rotation: 0 },
                { id: `tpl_l2_${Date.now() + 1}`, type: 'line', x1: x0, y1: y0 + 165, x2: x0 + 165, y2: y0 + 165, color: col, lineWidth: 2, lineStyle: 'solid', rotation: 0 },
                { id: `tpl_t1_${Date.now() + 2}`, type: 'text', x: x0 + 6, y: y0 + 4, width: 155, height: 47, content: 'Дано:', color: col, fontSize: 22, fontFamily: "'Roboto', sans-serif", align: 'left', fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', rotation: 0, pivot: { x: 0, y: 0 } },
                { id: `tpl_t2_${Date.now() + 3}`, type: 'text', x: x0 + 6, y: y0 + 172, width: 155, height: 47, content: 'Найти:', color: col, fontSize: 22, fontFamily: "'Roboto', sans-serif", align: 'left', fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', rotation: 0, pivot: { x: 0, y: 0 } },
                { id: `tpl_t3_${Date.now() + 4}`, type: 'text', x: x0 + 178, y: y0 + 4, width: 210, height: 47, content: 'Решение:', color: col, fontSize: 22, fontFamily: "'Roboto', sans-serif", align: 'left', fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', rotation: 0, pivot: { x: 0, y: 0 } },
            ];
        },
    },
    {
        id: 'builtin_axes',
        name: 'Координатная плоскость (X, Y)',
        sub: 'Оси со стрелками без графиков',
        build: (cx, cy, isDark) => {
            const col = isDark ? '#e2e8f0' : '#0f172a';
            const rx = Math.round(cx), ry = Math.round(cy);
            return [
                { id: `tpl_ax_${Date.now()}`, type: 'arrow', x1: rx - 200, y1: ry, x2: rx + 200, y2: ry, color: col, lineWidth: 2, lineStyle: 'solid', rotation: 0 },
                { id: `tpl_ay_${Date.now() + 1}`, type: 'arrow', x1: rx, y1: ry + 180, x2: rx, y2: ry - 180, color: col, lineWidth: 2, lineStyle: 'solid', rotation: 0 },
                { id: `tpl_tx_${Date.now() + 2}`, type: 'text', x: rx + 188, y: ry + 4, width: 44, height: 44, content: 'x', color: col, fontSize: 20, fontFamily: "'Roboto', sans-serif", align: 'left', fontWeight: 'normal', fontStyle: 'italic', textDecoration: 'none', rotation: 0, pivot: { x: 0, y: 0 } },
                { id: `tpl_ty_${Date.now() + 3}`, type: 'text', x: rx + 8, y: ry - 188, width: 44, height: 44, content: 'y', color: col, fontSize: 20, fontFamily: "'Roboto', sans-serif", align: 'left', fontWeight: 'normal', fontStyle: 'italic', textDecoration: 'none', rotation: 0, pivot: { x: 0, y: 0 } },
            ];
        },
    },
    {
        id: 'builtin_motion',
        name: 'Таблица движения (v, t, S)',
        sub: 'Для текстовых задач ОГЭ / ЕГЭ',
        build: (cx, cy) => [createTableLayer({ presetId: 'motion', x: cx, y: cy })],
    },
    {
        id: 'builtin_curtain',
        name: 'Карточка со скрытым ответом',
        sub: 'Шторка поверх ответа на уроке',
        build: (cx, cy) => [createCurtainLayer({ x: cx, y: cy, label: 'Ответ скрыт' })],
    },
];

export function loadUserTemplates() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
}

function saveUserTemplates(list) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (_) {
        alert('Не хватило места в localStorage для сохранения шаблона (попробуйте сохранить без тяжёлых изображений).');
    }
}

function offsetLayerCopy(layer, dx, dy) {
    if (layer.x !== undefined) { layer.x += dx; layer.y += dy; }
    if (layer.cx !== undefined) { layer.cx += dx; layer.cy += dy; }
    if (layer.x1 !== undefined) { layer.x1 += dx; layer.y1 += dy; layer.x2 += dx; layer.y2 += dy; }
    if (layer.type === 'path' && Array.isArray(layer.points) && typeof layer.points[0] === 'number') {
        const step = layer.hasPressure ? 3 : 2;
        for (let i = 0; i < layer.points.length; i += step) {
            layer.points[i] += dx;
            layer.points[i + 1] += dy;
        }
    } else if (Array.isArray(layer.points)) {
        layer.points.forEach(p => { if (p && typeof p.x === 'number') { p.x += dx; p.y += dy; } });
    }
    if (Array.isArray(layer.nodes)) {
        layer.nodes.forEach(n => {
            if (n.p) { n.p.x += dx; n.p.y += dy; }
            if (n.h1) { n.h1.x += dx; n.h1.y += dy; }
            if (n.h2) { n.h2.x += dx; n.h2.y += dy; }
        });
    }
    ['p1', 'p2', 'p3', 'p4'].forEach(k => {
        if (layer[k] && typeof layer[k].x === 'number') { layer[k].x += dx; layer[k].y += dy; }
    });
}

async function insertLayersAtViewportCenter(canvasState, rawLayers) {
    if (!canvasState || !rawLayers || !rawLayers.length) return;
    const dpr = window.devicePixelRatio || 1;
    const cx = ((canvasState.canvas.width / dpr) / 2 - canvasState.panX) / canvasState.zoom;
    const cy = ((canvasState.canvas.height / dpr) / 2 - canvasState.panY) / canvasState.zoom;

    const cloned = JSON.parse(JSON.stringify(rawLayers));
    const now = Date.now();
    cloned.forEach((l, i) => { l.id = `tpl_${now}_${i}_${Math.floor(Math.random() * 999)}`; });

    const box = getGroupBoundingBox(cloned);
    if (box) {
        const dx = cx - (box.x + box.width / 2);
        const dy = cy - (box.y + box.height / 2);
        cloned.forEach(l => offsetLayerCopy(l, dx, dy));
    }

    const live = await rehydrateLayers(cloned);
    canvasState.layers.push(...live);
    canvasState.selectedLayers = live;
    if (canvasState.spatialGrid) canvasState.spatialGrid = buildSpatialGrid(canvasState.layers);
    if (canvasState.tileManager) canvasState.tileManager.clear();
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'creation', before: [], after: cloneLayersForAction(live) });
    }
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
}

export function openTemplatesLibrary(canvasState) {
    const old = document.querySelector('.lt-tpl-overlay');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.className = 'lt-tpl-overlay';

    const modal = document.createElement('div');
    modal.className = 'lt-tpl-modal';

    const hasSelection = !!(canvasState && Array.isArray(canvasState.selectedLayers) && canvasState.selectedLayers.length > 0);
    const saveableSelection = hasSelection
        ? canvasState.selectedLayers.filter(l => l.type !== 'pdf' && l.type !== 'image' && l.type !== 'sticker')
        : [];

    modal.innerHTML = `
        <div class="lt-tpl-head">
            <h3>Мои шаблоны и заготовки</h3>
            <button type="button" class="lt-head-btn" data-act="close" title="Закрыть (Esc)">&times;</button>
        </div>
        <div class="lt-tpl-save-bar">
            <input type="text" class="lt-tpl-input" id="ltTplNameInput" placeholder="${saveableSelection.length > 0 ? 'Название шаблона из выделенных объектов...' : 'Выделите объекты на доске, чтобы сохранить их как шаблон'}" ${saveableSelection.length > 0 ? '' : 'disabled'}>
            <button type="button" class="lt-btn-primary" style="flex:0 0 auto;" id="ltTplSaveBtn" ${saveableSelection.length > 0 ? '' : 'disabled'}>
                Сохранить (${saveableSelection.length})
            </button>
        </div>
        <div class="lt-tpl-body" id="ltTplBody"></div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const nameInput = modal.querySelector('#ltTplNameInput');
    const saveBtn = modal.querySelector('#ltTplSaveBtn');
    const bodyEl = modal.querySelector('#ltTplBody');

    function close() {
        document.removeEventListener('keydown', onKey);
        overlay.remove();
    }

    function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); close(); }
    }

    function renderBody() {
        const userList = loadUserTemplates();
        bodyEl.innerHTML = '';

        // Пользовательские шаблоны
        if (userList.length > 0) {
            const sec = document.createElement('div');
            sec.innerHTML = `<div class="geo3d-section-label">Сохранённые вами</div><div class="lt-tpl-grid"></div>`;
            const grid = sec.querySelector('.lt-tpl-grid');
            userList.forEach((tpl, idx) => {
                const card = document.createElement('div');
                card.className = 'lt-tpl-card';
                card.innerHTML = `
                    <div class="lt-tpl-meta">
                        <div class="lt-tpl-name">${String(tpl.name).replace(/</g, '&lt;')}</div>
                        <div class="lt-tpl-sub">Объектов: ${tpl.layers?.length || 0}</div>
                    </div>
                    <button type="button" class="lt-head-btn" data-del="${idx}" title="Удалить шаблон">&times;</button>
                `;
                card.addEventListener('click', (e) => {
                    if (e.target.closest('[data-del]')) {
                        e.stopPropagation();
                        userList.splice(idx, 1);
                        saveUserTemplates(userList);
                        renderBody();
                        return;
                    }
                    close();
                    insertLayersAtViewportCenter(canvasState, tpl.layers);
                });
                grid.appendChild(card);
            });
            bodyEl.appendChild(sec);
        }

        // Встроенные заготовки
        const builtSec = document.createElement('div');
        builtSec.innerHTML = `<div class="geo3d-section-label">Базовые заготовки для уроков</div><div class="lt-tpl-grid"></div>`;
        const bGrid = builtSec.querySelector('.lt-tpl-grid');
        BUILTIN_TEMPLATES.forEach((bt) => {
            const card = document.createElement('div');
            card.className = 'lt-tpl-card';
            card.innerHTML = `
                <div class="lt-tpl-meta">
                    <div class="lt-tpl-name">${bt.name}</div>
                    <div class="lt-tpl-sub">${bt.sub}</div>
                </div>
            `;
            card.addEventListener('click', async () => {
                close();
                const dpr = window.devicePixelRatio || 1;
                const cx = ((canvasState.canvas.width / dpr) / 2 - canvasState.panX) / canvasState.zoom;
                const cy = ((canvasState.canvas.height / dpr) / 2 - canvasState.panY) / canvasState.zoom;
                const isDark = document.body.classList.contains('dark-theme');
                const layers = bt.build(cx, cy, isDark);
                await insertLayersAtViewportCenter(canvasState, layers);
            });
            bGrid.appendChild(card);
        });
        bodyEl.appendChild(builtSec);
    }

    saveBtn.addEventListener('click', () => {
        if (saveableSelection.length === 0) return;
        const title = nameInput.value.trim() || `Шаблон #${loadUserTemplates().length + 1}`;
        const list = loadUserTemplates();
        list.unshift({
            id: `utpl_${Date.now()}`,
            name: title,
            layers: serializeLayers(cloneLayersForAction(saveableSelection)),
        });
        saveUserTemplates(list);
        nameInput.value = '';
        renderBody();
    });

    modal.querySelector('[data-act="close"]').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
    renderBody();
}
// --- END OF FILE js/templatesLibrary.js ---
