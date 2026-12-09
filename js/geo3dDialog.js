// --- START OF FILE js/geo3dDialog.js ---
// Интерактивный 3D-редактор стереометрии в современном стиле сайта.
// Последовательный поток: 1. Фигура и размеры (выпадающий список) -> 2. Сечения (постановка 3 точек на рёбрах + пресеты в списке) -> 3. Вид.

import {
    GEO3D_SHAPES,
    SECTION_COLORS,
    renderGeo3dScene,
    buildSolidGeometry,
    computeVertexAxisSnap,
    pickEdgePoint3d,
    getPresetSection,
    formatEdgeRatio,
} from './geo3dEngine.js?v=1.4.20';
import { defaultGeo3dConfig } from './geo3dLayer.js?v=1.4.20';

const DIM_LABELS = {
    a: 'Сторона a',
    b: 'Ширина b',
    h: 'Высота h',
    r: 'Радиус R',
    r2: 'Верхний радиус r',
};

const DIM_LIMITS = {
    a: { min: 1, max: 12, step: 0.5 },
    b: { min: 1, max: 12, step: 0.5 },
    h: { min: 1, max: 12, step: 0.5 },
    r: { min: 0.5, max: 8, step: 0.5 },
    r2: { min: 0.3, max: 6, step: 0.1 },
};

const SVG = {
    cube: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8l9-4 9 4v8l-9 4-9-4V8z"/><path d="M3 8l9 4 9-4M12 12v8"/></svg>',
    prism3: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 4 8 20 8"/><path d="M4 8v10l8 3 8-3V8"/><path d="M12 3v18" stroke-dasharray="2 2" opacity="0.5"/></svg>',
    prism5: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 20 7 17 11 7 11 4 7"/><path d="M4 7v9l3 4h10l3-4V7"/><path d="M7 11v9M17 11v9"/></svg>',
    prism6: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 19 6 19 9 12 12 5 9 5 6"/><path d="M5 9v8l7 4 7-4V9"/><path d="M12 12v9"/></svg>',
    tetrahedron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 4 19 20 19"/><path d="M12 3v12m0 0l-8 4m8-4l8 4" stroke-dasharray="2 2" opacity="0.55"/></svg>',
    pyramid4: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L4 16l8 5 8-5L12 3z"/><path d="M12 3v18"/></svg>',
    pyramid6: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L4 15l4 5h8l4-5L12 3z"/><path d="M12 3l-4 17M12 3l4 17"/></svg>',
    frustum3: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 5 8 8 16 8"/><path d="M8 8L4 19h16L16 8"/></svg>',
    frustum4: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="8 6 16 6 18 9 6 9"/><path d="M6 9L4 19h16L18 9"/></svg>',
    octahedron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 20 12 12 22 4 12"/><path d="M4 12h16M12 2l-3 10 3 10"/></svg>',
    cylinder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.66 3.13 3 7 3s7-1.34 7-3V6"/></svg>',
    cone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L5 18c0 1.66 3.13 3 7 3s7-1.34 7-3L12 3z"/><ellipse cx="12" cy="18" rx="7" ry="3" opacity="0.45"/></svg>',
    frustum_cone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="6" rx="4.5" ry="2"/><path d="M7.5 6L5 18c0 1.66 3.13 3 7 3s7-1.34 7-3L16.5 6"/></svg>',
    sphere: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="9" ry="3.5"/><ellipse cx="12" cy="12" rx="4" ry="9" opacity="0.45"/></svg>',
    eye: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    reset: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    tabShape: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/></svg>',
    tabSection: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/><line x1="2" y1="12" x2="22" y2="12"/></svg>',
    tabView: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
};

function getShapeMeta(shapeId) {
    return GEO3D_SHAPES.find(s => s.id === shapeId) || GEO3D_SHAPES[0];
}

function isCurvedShape(shapeMeta) {
    return !!(shapeMeta && shapeMeta.group === 'curved');
}

function getColorObj(colorId) {
    return SECTION_COLORS.find(c => c.id === colorId) || SECTION_COLORS[0];
}

function makeToggleRow(label, sub, checked, onChange) {
    const row = document.createElement('label');
    row.className = 'geo3d-toggle-row';
    row.innerHTML = `
        <span>${label}${sub ? `<small>${sub}</small>` : ''}</span>
        <span class="geo3d-switch">
            <input type="checkbox" ${checked ? 'checked' : ''}>
            <span class="geo3d-switch-track"></span>
        </span>
    `;
    const input = row.querySelector('input');
    input.addEventListener('change', () => onChange(input.checked));
    return row;
}

export function openGeo3dDialog(existingLayer, onSave) {
    const old = document.querySelector('.geo3d-modal-overlay');
    if (old) old.remove();

    const cfg = defaultGeo3dConfig(existingLayer ? JSON.parse(JSON.stringify({
        shape: existingLayer.shape,
        dims: existingLayer.dims,
        useNumericDims: existingLayer.useNumericDims,
        showDimLabels: existingLayer.showDimLabels,
        yaw: existingLayer.yaw,
        pitch: existingLayer.pitch,
        camZoom: existingLayer.camZoom,
        perspective: existingLayer.perspective,
        renderMode: existingLayer.renderMode,
        showVertexLabels: existingLayer.showVertexLabels,
        showSectionLabels: existingLayer.showSectionLabels,
        showHiddenEdges: existingLayer.showHiddenEdges,
        showAxes: existingLayer.showAxes,
        showHeight: existingLayer.showHeight,
        showDiagonals: existingLayer.showDiagonals,
        showCardBg: existingLayer.showCardBg,
        showHeader: existingLayer.showHeader,
        cutMode: existingLayer.cutMode,
        lineWidth: existingLayer.lineWidth,
        labelSize: existingLayer.labelSize,
        sections: existingLayer.sections,
        vertexOffsets: existingLayer.vertexOffsets,
    })) : { sections: [], vertexOffsets: {} });

    // Нормализуем устаревшие поля сечений при редактировании
    const hasOwnCut = cfg.sections.some(s => s && (s.cutMode === 'above' || s.cutMode === 'below'));
    cfg.sections.forEach((sec, i) => {
        if (sec.mode === '3points') sec.mode = 'points';
        if (!sec.points && Array.isArray(sec.anchors)) sec.points = sec.anchors;
        if (!sec.cutMode) {
            sec.cutMode = (!hasOwnCut && i === 0 && cfg.cutMode && cfg.cutMode !== 'none') ? cfg.cutMode : 'none';
        }
        if (sec.mode === 'plane') {
            if (!Number.isFinite(Number(sec.tilt))) sec.tilt = 32;
            if (!Number.isFinite(Number(sec.rot))) sec.rot = 35;
            if (!Number.isFinite(Number(sec.shift))) sec.shift = 0;
        }
    });

    let activeTab = 'shape'; // Всегда начинаем последовательно: Фигура -> Сечения -> Вид
    let activeSectionIdx = cfg.sections.length > 0 ? 0 : -1;
    let draggingAnchorIdx = -1;
    let hoverPick = null;
    let lastRender = null;

    // Режим редактирования вершин исходной фигуры с 3D-осями (X / Y / Z)
    let vertexEditMode = false;
    let vertexSnapEnabled = true;
    let selectedVertexIdx = -1;
    let hoverVertexIdx = -1;
    let hoverGizmoAxis = null;
    let activeGizmoAxis = null;
    let activeSnapGuide = null;
    let fixedDragMaxR = null;

    // --- DOM ---
    const overlay = document.createElement('div');
    overlay.className = 'geo3d-modal-overlay';

    const modal = document.createElement('div');
    modal.className = 'geo3d-modal';
    modal.innerHTML = `
        <div class="geo3d-header">
            <div class="geo3d-header-title">
                <div class="geo3d-header-icon">${SVG.cube}</div>
                <div class="geo3d-header-text">
                    <h3>3D-геометрия и сечения</h3>
                    <span>Выберите фигуру, при желании задайте размеры и постройте сечение по точкам</span>
                </div>
            </div>
            <button type="button" class="geo3d-close-btn" title="Закрыть (Esc)">${SVG.close}</button>
        </div>
        <div class="geo3d-body">
            <div class="geo3d-viewport-wrap">
                <canvas class="geo3d-canvas"></canvas>
                <div class="geo3d-hud-top">
                    <div class="geo3d-hud-pill" id="geo3dHintPill">Потяните для вращения · колёсико — масштаб</div>
                    <div class="geo3d-hud-pill accent" id="geo3dSummaryPill" style="display:none;"></div>
                </div>
                <div class="geo3d-camera-bar">
                    <button type="button" class="geo3d-cam-btn" data-cam="edit-verts" title="Редактировать вершины фигуры по осям X / Y / Z">✎ Вершины</button>
                    <div class="geo3d-cam-sep"></div>
                    <button type="button" class="geo3d-cam-btn" data-cam="iso">Изометрия</button>
                    <button type="button" class="geo3d-cam-btn" data-cam="front">Спереди</button>
                    <button type="button" class="geo3d-cam-btn" data-cam="top">Сверху</button>
                    <div class="geo3d-cam-sep"></div>
                    <button type="button" class="geo3d-cam-btn" data-cam="zoom-out" title="Отдалить">−</button>
                    <button type="button" class="geo3d-cam-btn" data-cam="zoom-in" title="Приблизить">+</button>
                </div>
            </div>
            <div class="geo3d-sidebar">
                <div class="geo3d-tabs">
                    <button type="button" class="geo3d-tab" data-tab="shape">${SVG.tabShape} Фигура</button>
                    <button type="button" class="geo3d-tab" data-tab="section">${SVG.tabSection} Сечения</button>
                    <button type="button" class="geo3d-tab" data-tab="view">${SVG.tabView} Вид</button>
                </div>
                <div class="geo3d-panel-scroll"></div>
            </div>
        </div>
        <div class="geo3d-footer">
            <div class="geo3d-footer-hint">После добавления фигуру можно вращать прямо на доске</div>
            <div class="geo3d-footer-actions">
                <button type="button" class="geo3d-btn" data-action="cancel">Отмена</button>
                <button type="button" class="geo3d-btn primary" data-action="save">
                    ${existingLayer ? 'Сохранить изменения' : 'Добавить на доску'}
                </button>
            </div>
        </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const viewportWrap = modal.querySelector('.geo3d-viewport-wrap');
    const canvas = modal.querySelector('.geo3d-canvas');
    const ctx = canvas.getContext('2d');
    const panelScroll = modal.querySelector('.geo3d-panel-scroll');
    const hintPill = modal.querySelector('#geo3dHintPill');
    const summaryPill = modal.querySelector('#geo3dSummaryPill');

    function isDarkTheme() {
        return document.body.classList.contains('dark-theme');
    }

    function isPlacingPointsMode() {
        if (vertexEditMode) return false;
        const shapeMeta = getShapeMeta(cfg.shape);
        if (activeTab !== 'section' || isCurvedShape(shapeMeta)) return false;
        if (cfg.sections.length === 0) return true; // Клик по ребру сразу начнёт построение 1-го сечения
        const curSec = cfg.sections[activeSectionIdx];
        return !!(curSec && curSec.visible !== false && curSec.mode === 'points' && (curSec.points?.length || 0) < 3);
    }

    function getVertexOffset(idx) {
        if (!cfg.vertexOffsets) cfg.vertexOffsets = {};
        const off = cfg.vertexOffsets[idx] || cfg.vertexOffsets[String(idx)];
        return off ? { dx: Number(off.dx) || 0, dy: Number(off.dy) || 0, dz: Number(off.dz) || 0 } : { dx: 0, dy: 0, dz: 0 };
    }

    function setVertexOffset(idx, off) {
        if (!cfg.vertexOffsets) cfg.vertexOffsets = {};
        const clean = {
            dx: Math.round((Number(off.dx) || 0) * 100) / 100,
            dy: Math.round((Number(off.dy) || 0) * 100) / 100,
            dz: Math.round((Number(off.dz) || 0) * 100) / 100,
        };
        if (Math.abs(clean.dx) < 1e-4 && Math.abs(clean.dy) < 1e-4 && Math.abs(clean.dz) < 1e-4) {
            delete cfg.vertexOffsets[idx];
            delete cfg.vertexOffsets[String(idx)];
        } else {
            cfg.vertexOffsets[String(idx)] = clean;
        }
    }

    function syncEditVertsButton() {
        const shapeMeta = getShapeMeta(cfg.shape);
        const btn = modal.querySelector('[data-cam="edit-verts"]');
        if (!btn) return;
        const disabled = isCurvedShape(shapeMeta);
        btn.style.display = disabled ? 'none' : '';
        btn.classList.toggle('active', vertexEditMode && !disabled);
    }

    function resizeAndRender() {
        const rect = viewportWrap.getBoundingClientRect();
        const w = Math.max(200, Math.round(rect.width));
        const h = Math.max(200, Math.round(rect.height));
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        const shapeMeta = getShapeMeta(cfg.shape);
        const curved = isCurvedShape(shapeMeta);
        const curSec = cfg.sections[activeSectionIdx];
        const showHandles = !vertexEditMode
            && activeTab === 'section'
            && !curved
            && curSec && curSec.visible !== false && curSec.mode === 'points';

        const activeHover = isPlacingPointsMode() ? hoverPick : null;
        const draggingEdgeIdx = (draggingAnchorIdx >= 0 && curSec && curSec.points?.[draggingAnchorIdx])
            ? curSec.points[draggingAnchorIdx].edgeIndex
            : -1;
        const vEditActive = vertexEditMode && !curved;

        lastRender = renderGeo3dScene(ctx, w, h, cfg, {
            theme: isDarkTheme() ? 'dark' : 'light',
            interactiveHandles: showHandles,
            activeSectionIdx,
            draggingAnchorIndex: draggingAnchorIdx,
            hoverEdgeIndex: draggingEdgeIdx >= 0 ? draggingEdgeIdx : (activeHover ? activeHover.edgeIndex : -1),
            hoverPick: activeHover,
            vertexEditMode: vEditActive,
            selectedVertexIdx: vEditActive ? selectedVertexIdx : -1,
            hoverVertexIdx: vEditActive ? hoverVertexIdx : -1,
            activeGizmoAxis: vEditActive ? activeGizmoAxis : null,
            hoverGizmoAxis: vEditActive ? hoverGizmoAxis : null,
            snapGuide: vEditActive ? activeSnapGuide : null,
            fixedMaxR: fixedDragMaxR,
        });

        syncEditVertsButton();
        updateHudPills();
    }

    function updateHudPills() {
        const shapeMeta = getShapeMeta(cfg.shape);
        const curSec = cfg.sections[activeSectionIdx];

        if (vertexEditMode && !isCurvedShape(shapeMeta)) {
            const vLbl = (selectedVertexIdx >= 0 && lastRender?.mesh?.vertices?.[selectedVertexIdx]?.label) || '';
            hintPill.textContent = selectedVertexIdx >= 0
                ? `Вершина ${vLbl}: тяните оси X / Y / Z (магнит к вершинам и серединам · Alt — без магнита)`
                : 'Кликните на любую вершину фигуры, чтобы появились оси перемещения X / Y / Z';
        } else if (isPlacingPointsMode()) {
            const count = (curSec && curSec.mode === 'points') ? (curSec.points?.length || 0) : 0;
            hintPill.textContent = `Кликните по рёбрам: поставьте точку ${count + 1} из 3 · перетаскивание вращает фигуру`;
        } else if (activeTab === 'section' && !isCurvedShape(shapeMeta) && curSec && curSec.mode === 'points' && curSec.visible !== false) {
            hintPill.textContent = 'Тяните точки 1–3 на рёбрах для правки · свободное место вращает фигуру';
        } else {
            hintPill.textContent = 'Потяните для вращения · колёсико — масштаб';
        }

        const secOut = lastRender?.sections?.[activeSectionIdx];
        if (secOut && secOut.def && secOut.result && secOut.result.valid) {
            const r = secOut.result;
            const color = getColorObj(secOut.def.color).stroke;
            const metric = cfg.useNumericDims && Number.isFinite(r.area)
                ? ` · S = ${r.area.toFixed(2)}`
                : '';
            summaryPill.style.display = 'inline-flex';
            summaryPill.innerHTML = `<span class="geo3d-hud-dot" style="background:${color}"></span>${r.typeName}${metric}`;
        } else {
            summaryPill.style.display = 'none';
        }
    }

    function hitAnchorHandle(sx, sy, isTouch) {
        if (!lastRender || !lastRender.anchorHandles || !lastRender.anchorHandles.length) return -1;
        const hitR = isTouch ? 24 : 16;
        let best = -1;
        let bestD = hitR;
        for (const h of lastRender.anchorHandles) {
            const d = Math.hypot(h.sx - sx, h.sy - sy);
            if (d <= bestD) {
                bestD = d;
                best = h.anchorIndex;
            }
        }
        return best;
    }

    function distToSegment(px, py, x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 1e-4) return Math.hypot(px - x1, py - y1);
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    function hitGizmoAxis(sx, sy, isTouch) {
        if (!vertexEditMode || !lastRender || !lastRender.gizmoHandles || !lastRender.gizmoHandles.length) return null;
        const hitR = isTouch ? 20 : 13;
        let best = null;
        let bestD = hitR;
        // Проверяем с конца массива (ближние оси рисовались последними)
        for (let i = lastRender.gizmoHandles.length - 1; i >= 0; i--) {
            const g = lastRender.gizmoHandles[i];
            if (g.screenLen < 4) continue;
            const badgeX = g.x2 + g.ux * 14;
            const badgeY = g.y2 + g.uy * 14;
            const dBadge = Math.hypot(sx - badgeX, sy - badgeY);
            const dSeg = distToSegment(sx, sy, g.x1 + g.ux * 8, g.y1 + g.uy * 8, badgeX, badgeY);
            const d = Math.min(dBadge, dSeg);
            if (d <= bestD) {
                bestD = d;
                best = g;
            }
        }
        return best;
    }

    function hitVertexHandle(sx, sy, isTouch) {
        if (!vertexEditMode || !lastRender || !lastRender.vertexHandles || !lastRender.vertexHandles.length) return -1;
        const hitR = isTouch ? 24 : 15;
        let best = -1;
        let bestD = hitR;
        let bestDepth = -Infinity;
        for (const h of lastRender.vertexHandles) {
            const d = Math.hypot(h.sx - sx, h.sy - sy);
            if (d <= hitR && (d < bestD - 3 || (Math.abs(d - bestD) <= 3 && h.depth > bestDepth))) {
                bestD = d;
                bestDepth = h.depth;
                best = h.vertexIndex;
            }
        }
        return best;
    }

    function syncLiveVertexInputs() {
        if (selectedVertexIdx < 0) return;
        const off = getVertexOffset(selectedVertexIdx);
        ['dx', 'dy', 'dz'].forEach(k => {
            const inp = panelScroll.querySelector(`[data-voff="${k}"]`);
            if (inp && document.activeElement !== inp) inp.value = off[k];
        });
    }

    // --- Pointer interaction on 3D canvas ---
    let dragState = null;
    const activeTouchMap = new Map();
    let pinchStartDist = 0;
    let pinchStartZoom = 1;

    canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        activeTouchMap.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activeTouchMap.size === 2) {
            const pts = [...activeTouchMap.values()];
            pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            pinchStartZoom = cfg.camZoom;
            dragState = null;
            draggingAnchorIdx = -1;
            activeGizmoAxis = null;
            fixedDragMaxR = null;
            return;
        }

        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const isTouch = e.pointerType === 'touch';

        // 1) Приоритет: стрелки 3D-гизмо (X / Y / Z) выбранной вершины
        if (vertexEditMode) {
            const gHit = hitGizmoAxis(sx, sy, isTouch);
            if (gHit && selectedVertexIdx >= 0) {
                activeGizmoAxis = gHit.axis;
                activeSnapGuide = null;
                fixedDragMaxR = lastRender ? lastRender.maxR : null;
                const baseMesh = buildSolidGeometry(cfg.shape || 'cube', cfg.dims || {}, !!cfg.useNumericDims, null);
                dragState = {
                    mode: 'gizmo',
                    axis: gHit.axis,
                    vertexIdx: selectedVertexIdx,
                    pointerId: e.pointerId,
                    startX: e.clientX,
                    startY: e.clientY,
                    startOff: getVertexOffset(selectedVertexIdx),
                    baseMesh,
                    ux: gHit.ux,
                    uy: gHit.uy,
                    pxPerUnit: Math.max(12, gHit.pxPerUnit || 45),
                };
                canvas.classList.add('is-dragging');
                resizeAndRender();
                return;
            }

            // 2) Клик по вершине фигуры -> выделяем её и показываем оси X / Y / Z
            const vHit = hitVertexHandle(sx, sy, isTouch);
            if (vHit >= 0) {
                selectedVertexIdx = vHit;
                resizeAndRender();
                renderSidebar();
                return;
            }
        }

        const hitAnchor = hitAnchorHandle(sx, sy, isTouch);
        if (hitAnchor >= 0) {
            draggingAnchorIdx = hitAnchor;
            dragState = { mode: 'anchor', anchorIdx: hitAnchor, pointerId: e.pointerId };
            canvas.classList.add('is-dragging');
            resizeAndRender();
            return;
        }

        dragState = {
            mode: 'rotate',
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            startYaw: cfg.yaw,
            startPitch: cfg.pitch,
            moved: false,
        };
        canvas.classList.add('is-dragging');
    });

    canvas.addEventListener('pointermove', (e) => {
        if (activeTouchMap.has(e.pointerId)) {
            activeTouchMap.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        if (activeTouchMap.size === 2 && pinchStartDist > 10) {
            const pts = [...activeTouchMap.values()];
            const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            cfg.camZoom = Math.max(0.45, Math.min(2.2, pinchStartZoom * (d / pinchStartDist)));
            resizeAndRender();
            return;
        }

        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;

        if (!dragState) {
            if (vertexEditMode) {
                const gHit = hitGizmoAxis(sx, sy, false);
                const nextAxis = gHit ? gHit.axis : null;
                const nextVert = nextAxis ? -1 : hitVertexHandle(sx, sy, false);
                const changed = nextAxis !== hoverGizmoAxis || nextVert !== hoverVertexIdx;
                hoverGizmoAxis = nextAxis;
                hoverVertexIdx = nextVert;
                canvas.classList.toggle('is-handle-hover', !!(nextAxis || nextVert >= 0));
                if (changed) resizeAndRender();
                return;
            }

            const overHandle = hitAnchorHandle(sx, sy, false) >= 0;
            canvas.classList.toggle('is-handle-hover', overHandle);

            if (!overHandle && isPlacingPointsMode() && lastRender) {
                const pick = pickEdgePoint3d(sx, sy, lastRender.mesh, lastRender.cam, 24);
                const changed = (!hoverPick && pick) || (hoverPick && !pick)
                    || (hoverPick && pick && (hoverPick.edgeIndex !== pick.edgeIndex || Math.abs(hoverPick.t - pick.t) > 0.01));
                hoverPick = pick;
                canvas.classList.toggle('is-picking', !!pick);
                if (changed) resizeAndRender();
            } else if (hoverPick) {
                hoverPick = null;
                canvas.classList.remove('is-picking');
                resizeAndRender();
            }
            return;
        }

        if (dragState.mode === 'gizmo') {
            const mdx = e.clientX - dragState.startX;
            const mdy = e.clientY - dragState.startY;
            const projPx = mdx * dragState.ux + mdy * dragState.uy;
            const deltaWorld = projPx / dragState.pxPerUnit;
            const axis = dragState.axis;
            const key = axis === 'x' ? 'dx' : (axis === 'y' ? 'dy' : 'dz');
            const baseVert = dragState.baseMesh?.vertices?.[dragState.vertexIdx];
            const rawOff = dragState.startOff[key] + deltaWorld;

            let finalOff = rawOff;
            activeSnapGuide = null;

            // Магнит к вершинам, центру O, исходной позиции и серединам рёбер (Alt временно отключает магнит)
            if (vertexSnapEnabled && !e.altKey && baseVert && lastRender?.mesh) {
                const candidateCoord = baseVert[axis] + rawOff;
                const snapThreshold = Math.max(0.14, (fixedDragMaxR || 2) * 0.085);
                const snap = computeVertexAxisSnap(
                    dragState.baseMesh,
                    lastRender.mesh,
                    dragState.vertexIdx,
                    axis,
                    candidateCoord,
                    snapThreshold
                );
                if (snap) {
                    finalOff = snap.snappedVal - baseVert[axis];
                    activeSnapGuide = snap;
                }
            }

            if (!activeSnapGuide) {
                const snapStep = e.shiftKey ? 0.5 : 0.05;
                finalOff = Math.round(rawOff / snapStep) * snapStep;
            }

            const clamped = Math.max(-12, Math.min(12, Math.round(finalOff * 1000) / 1000));
            const nextOff = { ...dragState.startOff, [key]: clamped };
            setVertexOffset(dragState.vertexIdx, nextOff);
            resizeAndRender();
            syncLiveVertexInputs();
            updateLiveSectionSummary();
            return;
        }

        if (dragState.mode === 'anchor') {
            const curSec = cfg.sections[activeSectionIdx];
            if (curSec && curSec.mode === 'points' && lastRender) {
                const pick = pickEdgePoint3d(sx, sy, lastRender.mesh, lastRender.cam, 36, !e.altKey);
                if (pick) {
                    if (!Array.isArray(curSec.points)) curSec.points = [];
                    curSec.points[dragState.anchorIdx] = { edgeIndex: pick.edgeIndex, t: pick.t };
                    resizeAndRender();
                    updateLiveSectionSummary();
                }
            }
            return;
        }

        if (dragState.mode === 'rotate') {
            const dx = e.clientX - dragState.startX;
            const dy = e.clientY - dragState.startY;
            if (Math.hypot(dx, dy) > 5) {
                dragState.moved = true;
                hoverPick = null;
            }
            // Интуитивное вращение: вправо -> передняя грань движется вправо
            cfg.yaw = dragState.startYaw - dx * 0.011;
            cfg.pitch = Math.max(-1.45, Math.min(1.45, dragState.startPitch + dy * 0.011));
            resizeAndRender();
        }
    });

    canvas.addEventListener('pointerleave', () => {
        if (hoverPick || hoverVertexIdx >= 0 || hoverGizmoAxis) {
            hoverPick = null;
            hoverVertexIdx = -1;
            hoverGizmoAxis = null;
            canvas.classList.remove('is-picking', 'is-handle-hover');
            resizeAndRender();
        }
    });

    function endPointer(e) {
        activeTouchMap.delete(e.pointerId);
        if (activeTouchMap.size < 2) pinchStartDist = 0;

        if (dragState && dragState.mode === 'gizmo') {
            activeGizmoAxis = null;
            activeSnapGuide = null;
            fixedDragMaxR = null;
            dragState = null;
            canvas.classList.remove('is-dragging');
            resizeAndRender();
            renderSidebar();
            return;
        }

        if (dragState && dragState.mode === 'anchor') {
            draggingAnchorIdx = -1;
            dragState = null;
            canvas.classList.remove('is-dragging');
            resizeAndRender();
            renderSidebar();
            return;
        }

        if (dragState && dragState.mode === 'rotate' && !dragState.moved) {
            // Короткий клик по ребру в режиме постановки точек добавляет следующую точку (1 -> 2 -> 3)
            if (isPlacingPointsMode() && lastRender) {
                const rect = canvas.getBoundingClientRect();
                const sx = e.clientX - rect.left;
                const sy = e.clientY - rect.top;
                const pick = pickEdgePoint3d(sx, sy, lastRender.mesh, lastRender.cam, 28);
                if (pick) {
                    if (cfg.sections.length === 0) {
                        cfg.sections.push({
                            mode: 'points',
                            points: [],
                            color: SECTION_COLORS[0].id,
                            visible: true,
                        });
                        activeSectionIdx = 0;
                    }
                    const curSec = cfg.sections[activeSectionIdx];
                    if (curSec && curSec.mode === 'points') {
                        if (!Array.isArray(curSec.points)) curSec.points = [];
                        if (curSec.points.length < 3) {
                            curSec.points.push({ edgeIndex: pick.edgeIndex, t: pick.t });
                            if (curSec.points.length === 3) hoverPick = null;
                            resizeAndRender();
                            renderSidebar();
                        }
                    }
                }
            }
        }

        dragState = null;
        canvas.classList.remove('is-dragging');
    }

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.09 : 0.92;
        cfg.camZoom = Math.max(0.45, Math.min(2.2, cfg.camZoom * factor));
        resizeAndRender();
    }, { passive: false });

    // Camera bar buttons
    modal.querySelector('.geo3d-camera-bar').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cam]');
        if (!btn) return;
        const action = btn.dataset.cam;
        if (action === 'edit-verts') {
            vertexEditMode = !vertexEditMode;
            if (vertexEditMode && selectedVertexIdx < 0 && lastRender?.mesh?.vertices?.length) {
                // По умолчанию сразу выбираем верхнюю вершину (например S у пирамиды или A1 у куба)
                selectedVertexIdx = lastRender.mesh.vertices.length - 1;
            }
            hoverPick = null;
            resizeAndRender();
            renderSidebar();
            return;
        }
        if (action === 'iso') { cfg.yaw = -0.62; cfg.pitch = 0.42; cfg.camZoom = 1; }
        else if (action === 'front') { cfg.yaw = 0; cfg.pitch = 0.14; }
        else if (action === 'top') { cfg.yaw = -0.5; cfg.pitch = 1.38; }
        else if (action === 'zoom-in') { cfg.camZoom = Math.min(2.2, cfg.camZoom * 1.15); }
        else if (action === 'zoom-out') { cfg.camZoom = Math.max(0.45, cfg.camZoom * 0.87); }
        resizeAndRender();
    });

    function updateLiveSectionSummary() {
        const infoCard = panelScroll.querySelector('#geo3dLiveInfo');
        if (!infoCard || !lastRender) return;
        const secOut = lastRender.sections?.[activeSectionIdx];
        fillSectionInfoCard(infoCard, secOut);
    }

    function fillSectionInfoCard(el, secOut) {
        if (!secOut || !secOut.result) {
            el.style.display = 'none';
            return;
        }
        if (!secOut.result.valid) {
            if (secOut.result.reason === 'need-points') {
                el.style.display = 'none';
                return;
            }
            el.style.display = 'flex';
            const msg = secOut.result.reason === 'collinear'
                ? 'Точки лежат на одной прямой — перетащите одну на другое ребро'
                : 'Плоскость не пересекает фигуру';
            el.innerHTML = `<div class="geo3d-info-head"><span>${msg}</span></div>`;
            return;
        }
        el.style.display = 'flex';
        const r = secOut.result;
        const metricsHtml = cfg.useNumericDims && Number.isFinite(r.area)
            ? `<div class="geo3d-info-metrics"><span>S = ${r.area.toFixed(2)}</span><span>P = ${r.perimeter.toFixed(2)}</span></div>`
            : '';
        const ptsHtml = (!r.isCurvedSection && (r.points || []).length > 0)
            ? `<div class="geo3d-info-points">${r.points.map(p =>
                `<span class="geo3d-pt-tag">${p.label}${p.isVertex ? ' (вершина)' : (p.edgeLabel ? ` ∈ ${p.edgeLabel} (${p.ratioText})` : '')}</span>`
            ).join('')}</div>`
            : '';
        el.innerHTML = `
            <div class="geo3d-info-head">
                <span>${r.typeName}</span>
                ${metricsHtml}
            </div>
            ${ptsHtml}
        `;
    }

    // --- Sidebar Tabs ---
    function setTab(tab) {
        activeTab = tab;
        hoverPick = null;
        if (tab === 'section') vertexEditMode = false;
        modal.querySelectorAll('.geo3d-tab').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });
        resizeAndRender();
        renderSidebar();
    }

    modal.querySelector('.geo3d-tabs').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-tab]');
        if (btn) setTab(btn.dataset.tab);
    });

    function renderSidebar() {
        panelScroll.innerHTML = '';
        if (activeTab === 'shape') renderShapeTab();
        else if (activeTab === 'section') renderSectionTab();
        else renderViewTab();
    }

    // --- TAB 1: ФИГУРА И РАЗМЕРЫ ---
    function renderShapeTab() {
        const shapeMeta = getShapeMeta(cfg.shape);
        const polyhedra = GEO3D_SHAPES.filter(s => s.group !== 'curved');
        const curved = GEO3D_SHAPES.filter(s => s.group === 'curved');

        // 1. Выпадающий список фигур
        const pickerWrap = document.createElement('div');
        pickerWrap.innerHTML = `<div class="geo3d-section-label">1. Выбор фигуры</div>`;

        const dropdown = document.createElement('div');
        dropdown.className = 'geo3d-dropdown';

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'geo3d-dropdown-trigger';
        trigger.innerHTML = `
            <span class="geo3d-dropdown-current">
                <span class="geo3d-dropdown-icon">${SVG[shapeMeta.id] || SVG.cube}</span>
                <span class="geo3d-dropdown-meta">
                    <span class="geo3d-dropdown-name">${shapeMeta.name}</span>
                    <span class="geo3d-dropdown-group">${shapeMeta.group === 'curved' ? 'Тело вращения' : 'Многогранник'}</span>
                </span>
            </span>
            <span class="geo3d-dropdown-chevron">${SVG.chevron}</span>
        `;

        const menu = document.createElement('div');
        menu.className = 'geo3d-dropdown-menu';

        const appendGroup = (title, list) => {
            const cat = document.createElement('div');
            cat.className = 'geo3d-dropdown-cat';
            cat.textContent = title;
            menu.appendChild(cat);

            const grid = document.createElement('div');
            grid.className = 'geo3d-dropdown-list';
            list.forEach((sh) => {
                const opt = document.createElement('button');
                opt.type = 'button';
                opt.className = `geo3d-dropdown-option ${cfg.shape === sh.id ? 'active' : ''}`;
                opt.innerHTML = `${SVG[sh.id] || SVG.cube}<span>${sh.short || sh.name}</span>`;
                opt.title = sh.name;
                opt.addEventListener('click', () => {
                    dropdown.classList.remove('open');
                    if (cfg.shape === sh.id) return;
                    cfg.shape = sh.id;
                    // При смене фигуры сбрасываем несовместимые индексы рёбер и смещения вершин
                    cfg.sections = [];
                    cfg.vertexOffsets = {};
                    activeSectionIdx = -1;
                    selectedVertexIdx = -1;
                    if (isCurvedShape(sh)) vertexEditMode = false;
                    cfg.cutMode = 'none';
                    resizeAndRender();
                    renderSidebar();
                });
                grid.appendChild(opt);
            });
            menu.appendChild(grid);
        };

        appendGroup('Многогранники', polyhedra);
        appendGroup('Тела вращения', curved);

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdown.classList.toggle('open');
        });

        dropdown.appendChild(trigger);
        dropdown.appendChild(menu);
        pickerWrap.appendChild(dropdown);
        panelScroll.appendChild(pickerWrap);

        // 2. Числовые размеры (опционально)
        const dimsWrap = document.createElement('div');
        dimsWrap.innerHTML = `<div class="geo3d-section-label">2. Размеры фигуры</div>`;
        const card = document.createElement('div');
        card.className = 'geo3d-card';

        card.appendChild(makeToggleRow(
            'Задать размеры численно',
            'Поля для сторон/радиусов, подписи на рёбрах и расчёт S, P',
            !!cfg.useNumericDims,
            (val) => {
                cfg.useNumericDims = val;
                resizeAndRender();
                renderSidebar();
            }
        ));

        if (cfg.useNumericDims) {
            (shapeMeta.dims || []).forEach((dimKey) => {
                const lim = DIM_LIMITS[dimKey] || { min: 1, max: 12, step: 0.5 };
                const row = document.createElement('div');
                row.className = 'geo3d-slider-row';
                const val = Number(cfg.dims[dimKey] ?? 3);
                row.innerHTML = `
                    <div class="geo3d-slider-head">
                        <span>${DIM_LABELS[dimKey] || dimKey}</span>
                    </div>
                    <div class="geo3d-dim-inputs">
                        <input type="range" class="geo3d-range" min="${lim.min}" max="${lim.max}" step="${lim.step}" value="${val}">
                        <input type="number" class="geo3d-num-input" min="0.2" max="100" step="${lim.step}" value="${val}">
                    </div>
                `;
                const range = row.querySelector('input[type="range"]');
                const num = row.querySelector('input[type="number"]');

                const applyVal = (raw) => {
                    const v = Math.max(0.2, Math.min(100, Number(raw) || lim.min));
                    cfg.dims[dimKey] = v;
                    if (dimKey === 'r' && cfg.dims.r2 >= v) {
                        cfg.dims.r2 = Math.max(0.2, +(v * 0.6).toFixed(1));
                    }
                    resizeAndRender();
                };

                range.addEventListener('input', () => {
                    num.value = range.value;
                    applyVal(range.value);
                });
                num.addEventListener('input', () => {
                    const v = Number(num.value);
                    if (Number.isFinite(v) && v >= 0.2) {
                        range.value = Math.min(lim.max, Math.max(lim.min, v));
                        applyVal(v);
                    }
                });
                card.appendChild(row);
            });

            card.appendChild(makeToggleRow(
                'Подписывать размеры на рёбрах',
                null,
                cfg.showDimLabels !== false,
                (val) => {
                    cfg.showDimLabels = val;
                    resizeAndRender();
                }
            ));
        }

        dimsWrap.appendChild(card);
        panelScroll.appendChild(dimsWrap);

        // 3. Редактирование вершин исходной фигуры (для многогранников)
        if (!isCurvedShape(shapeMeta)) {
            const vertsWrap = document.createElement('div');
            vertsWrap.innerHTML = `<div class="geo3d-section-label">3. Редактирование вершин</div>`;
            const vCard = document.createElement('div');
            vCard.className = 'geo3d-card';

            vCard.appendChild(makeToggleRow(
                'Двигать вершины по осям X / Y / Z',
                'Выберите точку на фигуре и тяните за красную, зелёную или синюю стрелку',
                vertexEditMode,
                (val) => {
                    vertexEditMode = val;
                    if (vertexEditMode && selectedVertexIdx < 0 && lastRender?.mesh?.vertices?.length) {
                        selectedVertexIdx = lastRender.mesh.vertices.length - 1;
                    }
                    resizeAndRender();
                    renderSidebar();
                }
            ));

            if (vertexEditMode && lastRender?.mesh?.vertices?.length) {
                const verts = lastRender.mesh.vertices;
                if (selectedVertexIdx >= verts.length) selectedVertexIdx = verts.length - 1;

                vCard.appendChild(makeToggleRow(
                    'Магнит к вершинам и серединам',
                    'Притягивает к X/Y/Z других точек и центру O (Alt отключает)',
                    vertexSnapEnabled,
                    (val) => { vertexSnapEnabled = val; }
                ));

                const chips = document.createElement('div');
                chips.className = 'geo3d-vert-chips';
                verts.forEach((v, idx) => {
                    const hasOff = !!(cfg.vertexOffsets && (cfg.vertexOffsets[idx] || cfg.vertexOffsets[String(idx)]));
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = `geo3d-vert-chip ${idx === selectedVertexIdx ? 'active' : ''} ${hasOff ? 'is-moved' : ''}`;
                    btn.textContent = v.label || `V${idx + 1}`;
                    btn.addEventListener('click', () => {
                        selectedVertexIdx = idx;
                        resizeAndRender();
                        renderSidebar();
                    });
                    chips.appendChild(btn);
                });
                vCard.appendChild(chips);

                if (selectedVertexIdx >= 0) {
                    const off = getVertexOffset(selectedVertexIdx);
                    const axesGrid = document.createElement('div');
                    axesGrid.className = 'geo3d-axis-inputs';
                    [
                        { key: 'dx', label: 'X', color: '#ef4444' },
                        { key: 'dy', label: 'Y', color: '#10b981' },
                        { key: 'dz', label: 'Z', color: '#3b82f6' },
                    ].forEach((ax) => {
                        const field = document.createElement('label');
                        field.className = 'geo3d-axis-field';
                        field.innerHTML = `
                            <span style="color:${ax.color}">${ax.label}</span>
                            <input type="number" data-voff="${ax.key}" step="0.25" min="-12" max="12" value="${off[ax.key]}">
                        `;
                        const inp = field.querySelector('input');
                        inp.addEventListener('input', () => {
                            const val = Number(inp.value);
                            if (!Number.isFinite(val)) return;
                            const cur = getVertexOffset(selectedVertexIdx);
                            cur[ax.key] = Math.max(-12, Math.min(12, val));
                            setVertexOffset(selectedVertexIdx, cur);
                            resizeAndRender();
                        });
                        axesGrid.appendChild(field);
                    });
                    vCard.appendChild(axesGrid);

                    // Быстрое выравнивание «поставить строго над точкой» (X, Y) в 1 клик
                    const alignLabel = document.createElement('div');
                    alignLabel.className = 'geo3d-align-label';
                    alignLabel.textContent = `Поставить ${verts[selectedVertexIdx]?.label || 'точку'} строго над:`;
                    vCard.appendChild(alignLabel);

                    const alignRow = document.createElement('div');
                    alignRow.className = 'geo3d-vert-chips';
                    const alignTargets = [
                        { label: 'O (центр)', x: 0, y: 0 },
                        ...verts
                            .map((tv, tidx) => ({ label: tv.label || `V${tidx + 1}`, x: tv.x, y: tv.y, tidx }))
                            .filter(t => t.tidx !== selectedVertexIdx),
                    ];
                    const curV = verts[selectedVertexIdx];
                    alignTargets.forEach(t => {
                        const isOver = curV && Math.hypot(curV.x - t.x, curV.y - t.y) < 0.025;
                        const ab = document.createElement('button');
                        ab.type = 'button';
                        ab.className = `geo3d-vert-chip ${isOver ? 'is-aligned' : ''}`;
                        ab.textContent = t.label;
                        ab.title = `Выровнять X и Y вершины ${verts[selectedVertexIdx]?.label || ''} точно по ${t.label}`;
                        ab.addEventListener('click', () => {
                            const baseMesh = buildSolidGeometry(cfg.shape || 'cube', cfg.dims || {}, !!cfg.useNumericDims, null);
                            const bv = baseMesh.vertices[selectedVertexIdx];
                            if (!bv) return;
                            const cur = getVertexOffset(selectedVertexIdx);
                            setVertexOffset(selectedVertexIdx, {
                                dx: t.x - bv.x,
                                dy: t.y - bv.y,
                                dz: cur.dz,
                            });
                            resizeAndRender();
                            renderSidebar();
                        });
                        alignRow.appendChild(ab);
                    });
                    vCard.appendChild(alignRow);

                    const resetRow = document.createElement('div');
                    resetRow.className = 'geo3d-vert-actions';
                    const resetOne = document.createElement('button');
                    resetOne.type = 'button';
                    resetOne.className = 'geo3d-link-btn';
                    resetOne.innerHTML = `${SVG.reset} Сбросить ${verts[selectedVertexIdx]?.label || 'точку'}`;
                    resetOne.addEventListener('click', () => {
                        setVertexOffset(selectedVertexIdx, { dx: 0, dy: 0, dz: 0 });
                        resizeAndRender();
                        renderSidebar();
                    });
                    resetRow.appendChild(resetOne);

                    if (cfg.vertexOffsets && Object.keys(cfg.vertexOffsets).length > 0) {
                        const resetAll = document.createElement('button');
                        resetAll.type = 'button';
                        resetAll.className = 'geo3d-link-btn';
                        resetAll.textContent = 'Сбросить все';
                        resetAll.addEventListener('click', () => {
                            cfg.vertexOffsets = {};
                            resizeAndRender();
                            renderSidebar();
                        });
                        resetRow.appendChild(resetAll);
                    }
                    vCard.appendChild(resetRow);
                }
            }

            vertsWrap.appendChild(vCard);
            panelScroll.appendChild(vertsWrap);
        }

        // 4. Переход к сечениям
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'geo3d-next-step-btn';
        nextBtn.innerHTML = `
            <span>Далее: построить сечение</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        `;
        nextBtn.addEventListener('click', () => setTab('section'));
        panelScroll.appendChild(nextBtn);
    }

    // --- TAB 2: СЕЧЕНИЯ (просто: сначала ставим точки, а пресеты — в выпадающем списке) ---
    function renderSectionTab() {
        const shapeMeta = getShapeMeta(cfg.shape);
        const curved = isCurvedShape(shapeMeta);

        // Верхние действия: построить по точкам + выпадающий список готовых вариантов
        const actionsWrap = document.createElement('div');
        actionsWrap.className = 'geo3d-sec-actions';

        const addPointsBtn = document.createElement('button');
        addPointsBtn.type = 'button';
        addPointsBtn.className = 'geo3d-primary-action-btn';
        addPointsBtn.innerHTML = curved
            ? `${SVG.plus} Добавить сечение`
            : `${SVG.plus} Построить сечение по 3 точкам`;
        addPointsBtn.addEventListener('click', () => {
            const colorId = SECTION_COLORS[cfg.sections.length % SECTION_COLORS.length].id;
            if (curved) {
                const newSec = getPresetSection(cfg.shape, cfg.sections.length === 0 ? 'horizontal' : 'diagonal');
                newSec.color = colorId;
                cfg.sections.push(newSec);
            } else {
                cfg.sections.push({
                    mode: 'points',
                    points: [],
                    color: colorId,
                    visible: true,
                });
            }
            activeSectionIdx = cfg.sections.length - 1;
            resizeAndRender();
            renderSidebar();
        });
        actionsWrap.appendChild(addPointsBtn);

        // Выпадающий список готовых вариантов сечения
        const presetDropdown = document.createElement('div');
        presetDropdown.className = 'geo3d-dropdown geo3d-preset-dd';

        const presetTrigger = document.createElement('button');
        presetTrigger.type = 'button';
        presetTrigger.className = 'geo3d-dropdown-trigger';
        presetTrigger.innerHTML = `
            <span>Готовые варианты сечения</span>
            <span class="geo3d-dropdown-chevron">${SVG.chevron}</span>
        `;

        const presetMenu = document.createElement('div');
        presetMenu.className = 'geo3d-dropdown-menu';
        const presetListEl = document.createElement('div');
        presetListEl.className = 'geo3d-dropdown-list';

        const presets = curved
            ? [
                { id: 'horizontal', label: 'Горизонтальное (круг)' },
                { id: 'vertical',   label: 'Осевое (через центр)' },
                { id: 'diagonal',   label: 'Наклонное 45°' },
            ]
            : [
                ...(cfg.shape === 'cube' || cfg.shape === 'box'
                    ? [
                        { id: 'hexagon', label: 'Правильный шестиугольник' },
                        { id: 'corner',  label: 'Угловой треугольник' },
                      ]
                    : [{ id: 'hexagon', label: 'По серединам 3 рёбер' }]),
                { id: 'diagonal',   label: 'Наклонное 45°' },
                { id: 'horizontal', label: 'Горизонтальное (по центру)' },
                { id: 'vertical',   label: 'Вертикальное / осевое' },
                { id: 'free-plane', label: 'Свободная плоскость (ползунки)' },
            ];

        presets.forEach((p) => {
            const opt = document.createElement('button');
            opt.type = 'button';
            opt.className = 'geo3d-dropdown-option';
            opt.textContent = p.label;
            opt.addEventListener('click', () => {
                presetDropdown.classList.remove('open');
                const targetColor = cfg.sections[activeSectionIdx]?.color
                    || SECTION_COLORS[cfg.sections.length % SECTION_COLORS.length].id;
                let next;
                if (p.id === 'free-plane') {
                    next = { mode: 'plane', tilt: 32, rot: 35, shift: 0, color: targetColor, visible: true };
                } else {
                    next = getPresetSection(cfg.shape, p.id);
                    next.color = targetColor;
                    next.visible = true;
                }
                if (activeSectionIdx >= 0 && cfg.sections[activeSectionIdx]) {
                    cfg.sections[activeSectionIdx] = next;
                } else {
                    cfg.sections.push(next);
                    activeSectionIdx = cfg.sections.length - 1;
                }
                hoverPick = null;
                resizeAndRender();
                renderSidebar();
            });
            presetListEl.appendChild(opt);
        });

        presetMenu.appendChild(presetListEl);
        presetTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            presetDropdown.classList.toggle('open');
        });
        presetDropdown.appendChild(presetTrigger);
        presetDropdown.appendChild(presetMenu);
        actionsWrap.appendChild(presetDropdown);
        panelScroll.appendChild(actionsWrap);

        // Если сечений ещё нет — показываем короткую подсказку
        if (cfg.sections.length === 0) {
            const emptyHint = document.createElement('div');
            emptyHint.className = 'geo3d-hint-box';
            emptyHint.textContent = curved
                ? 'Нажмите «Добавить сечение» или выберите готовый вариант из списка выше.'
                : 'Кликните прямо по 3 рёбрам 3D-фигуры слева — точки поставятся сами, и сечение построится автоматически. Либо выберите готовый вариант выше.';
            panelScroll.appendChild(emptyHint);
            return;
        }

        // Список сечений
        const listWrap = document.createElement('div');
        listWrap.innerHTML = `<div class="geo3d-section-label">Активные сечения</div><div class="geo3d-sec-list"></div>`;
        const listEl = listWrap.querySelector('.geo3d-sec-list');

        cfg.sections.forEach((sec, idx) => {
            const secOut = lastRender?.sections?.[idx];
            const colObj = getColorObj(sec.color || SECTION_COLORS[idx % SECTION_COLORS.length].id);
            let statusText = 'Не пересекает';
            if (sec.visible === false) {
                statusText = 'Скрыто';
            } else if (sec.mode === 'points' && !curved && (sec.points?.length || 0) < 3) {
                statusText = `Поставьте точки (${sec.points?.length || 0}/3)`;
            } else if (secOut?.result?.valid) {
                statusText = secOut.result.typeName;
            }

            const item = document.createElement('div');
            item.className = `geo3d-sec-item ${idx === activeSectionIdx ? 'active' : ''}`;
            item.innerHTML = `
                <span class="geo3d-sec-swatch" style="background:${colObj.stroke}"></span>
                <div class="geo3d-sec-info">
                    <div class="geo3d-sec-title">Сечение ${idx + 1} · ${statusText}</div>
                    <div class="geo3d-sec-sub">${sec.mode === 'points' && !curved ? 'По 3 точкам на рёбрах' : 'Плоскость'}${sec.cutMode && sec.cutMode !== 'none' ? ' · отсечение' : ''}</div>
                </div>
                <button type="button" class="geo3d-icon-btn" data-act="vis" title="Показать/скрыть">${sec.visible !== false ? SVG.eye : SVG.eyeOff}</button>
                <button type="button" class="geo3d-icon-btn danger" data-act="del" title="Удалить">${SVG.trash}</button>
            `;
            item.addEventListener('click', (e) => {
                const actBtn = e.target.closest('[data-act]');
                if (actBtn) {
                    e.stopPropagation();
                    if (actBtn.dataset.act === 'vis') {
                        sec.visible = sec.visible === false;
                    } else if (actBtn.dataset.act === 'del') {
                        cfg.sections.splice(idx, 1);
                        if (activeSectionIdx >= cfg.sections.length) {
                            activeSectionIdx = cfg.sections.length - 1;
                        }
                    }
                    resizeAndRender();
                    renderSidebar();
                    return;
                }
                activeSectionIdx = idx;
                resizeAndRender();
                renderSidebar();
            });
            listEl.appendChild(item);
        });
        panelScroll.appendChild(listWrap);

        const curSec = cfg.sections[activeSectionIdx];
        if (!curSec) return;

        // Карточка настройки выбранного сечения
        const ctrlCard = document.createElement('div');
        ctrlCard.className = 'geo3d-card';

        if (curSec.mode === 'points' && !curved) {
            const pts = Array.isArray(curSec.points) ? curSec.points : (curSec.points = []);
            const mesh = lastRender?.mesh;

            const hint = document.createElement('div');
            hint.className = 'geo3d-hint-box';
            hint.textContent = pts.length < 3
                ? `Кликните по рёбрам 3D-фигуры, чтобы поставить 3 точки (${pts.length} из 3). Чтобы повернуть фигуру — потяните её.`
                : 'Сечение построено. Потяните маркеры 1, 2 или 3 прямо на рёбрах фигуры, чтобы изменить плоскость.';
            ctrlCard.appendChild(hint);

            // 3 компактных индикатора точек (без перегруза)
            const stepsRow = document.createElement('div');
            stepsRow.className = 'geo3d-point-steps';
            for (let i = 0; i < 3; i++) {
                const pt = pts[i];
                const isDone = !!pt;
                const isCurrent = !pt && i === pts.length;
                let subTxt = isCurrent ? 'клик по ребру' : 'ожидание';
                if (pt) {
                    const edgeLbl = mesh?.edges?.[pt.edgeIndex]?.label || `#${pt.edgeIndex + 1}`;
                    subTxt = `${edgeLbl} · ${formatEdgeRatio(pt.t)}`;
                }
                const pill = document.createElement('div');
                pill.className = `geo3d-point-pill ${isDone ? 'done' : (isCurrent ? 'current' : '')}`;
                pill.innerHTML = `<strong>Точка ${i + 1}</strong><span>${subTxt}</span>`;
                stepsRow.appendChild(pill);
            }
            ctrlCard.appendChild(stepsRow);

            if (pts.length > 0) {
                const resetBtn = document.createElement('button');
                resetBtn.type = 'button';
                resetBtn.className = 'geo3d-link-btn';
                resetBtn.innerHTML = `${SVG.reset} Переставить точки заново`;
                resetBtn.addEventListener('click', () => {
                    curSec.points = [];
                    resizeAndRender();
                    renderSidebar();
                });
                ctrlCard.appendChild(resetBtn);
            }
        } else {
            // Плоскость: 3 понятных ползунка (для тел вращения или режима свободной плоскости)
            if (!Number.isFinite(Number(curSec.tilt))) curSec.tilt = 0;
            if (!Number.isFinite(Number(curSec.rot))) curSec.rot = 0;
            if (!Number.isFinite(Number(curSec.shift))) curSec.shift = 0;

            const makePlaneSlider = (label, key, min, max, step, fmt) => {
                const row = document.createElement('div');
                row.className = 'geo3d-slider-row';
                const val = Number(curSec[key] ?? 0);
                row.innerHTML = `
                    <div class="geo3d-slider-head">
                        <span>${label}</span>
                        <span class="geo3d-slider-val">${fmt(val)}</span>
                    </div>
                    <input type="range" class="geo3d-range" min="${min}" max="${max}" step="${step}" value="${val}">
                `;
                const inp = row.querySelector('input');
                const out = row.querySelector('.geo3d-slider-val');
                inp.addEventListener('input', () => {
                    curSec[key] = Number(inp.value);
                    out.textContent = fmt(curSec[key]);
                    resizeAndRender();
                    updateLiveSectionSummary();
                });
                return row;
            };

            ctrlCard.appendChild(makePlaneSlider('Сдвиг плоскости', 'shift', -1, 1, 0.02, v => `${Math.round(v * 100)}%`));
            ctrlCard.appendChild(makePlaneSlider('Наклон', 'tilt', 0, 90, 1, v => `${Math.round(v)}°`));
            ctrlCard.appendChild(makePlaneSlider('Поворот вокруг оси', 'rot', 0, 360, 1, v => `${Math.round(v)}°`));
        }

        // Цвет сечения
        const colorRow = document.createElement('div');
        colorRow.className = 'geo3d-color-row';
        SECTION_COLORS.forEach((col) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = `geo3d-color-dot ${(curSec.color || 'blue') === col.id ? 'active' : ''}`;
            dot.style.background = col.stroke;
            dot.title = col.name;
            dot.addEventListener('click', () => {
                curSec.color = col.id;
                resizeAndRender();
                renderSidebar();
            });
            colorRow.appendChild(dot);
        });
        ctrlCard.appendChild(colorRow);

        // Режим отсечения (индивидуальный для КАЖДОЙ плоскости — можно отсекать сразу несколькими!)
        if (!curved) {
            const secCut = curSec.cutMode || 'none';
            const cutSeg = document.createElement('div');
            cutSeg.className = 'geo3d-segmented';
            cutSeg.innerHTML = `
                <button type="button" class="geo3d-seg-btn ${secCut === 'none' ? 'active' : ''}" data-c="none">Не отсекать</button>
                <button type="button" class="geo3d-seg-btn ${secCut === 'above' ? 'active' : ''}" data-c="above">Отсечь 1</button>
                <button type="button" class="geo3d-seg-btn ${secCut === 'below' ? 'active' : ''}" data-c="below">Отсечь 2</button>
            `;
            cutSeg.addEventListener('click', (e) => {
                const b = e.target.closest('[data-c]');
                if (!b) return;
                curSec.cutMode = b.dataset.c;
                cfg.cutMode = 'none'; // источник истины теперь per-section cutMode
                resizeAndRender();
                renderSidebar();
            });
            ctrlCard.appendChild(cutSeg);
        }

        panelScroll.appendChild(ctrlCard);

        // Сводка по сечению
        const infoCard = document.createElement('div');
        infoCard.className = 'geo3d-info-card';
        infoCard.id = 'geo3dLiveInfo';
        fillSectionInfoCard(infoCard, lastRender?.sections?.[activeSectionIdx]);
        panelScroll.appendChild(infoCard);
    }

    // --- TAB 3: ВИД ---
    function renderViewTab() {
        const styleWrap = document.createElement('div');
        styleWrap.innerHTML = `<div class="geo3d-section-label">Отображение фигуры</div>`;
        const styleCard = document.createElement('div');
        styleCard.className = 'geo3d-card';

        const modeSeg = document.createElement('div');
        modeSeg.className = 'geo3d-segmented';
        modeSeg.innerHTML = `
            <button type="button" class="geo3d-seg-btn ${cfg.renderMode === 'wireframe' ? 'active' : ''}" data-r="wireframe">Каркас</button>
            <button type="button" class="geo3d-seg-btn ${cfg.renderMode === 'glass' ? 'active' : ''}" data-r="glass">Стекло</button>
            <button type="button" class="geo3d-seg-btn ${cfg.renderMode === 'solid' ? 'active' : ''}" data-r="solid">Сплошная</button>
        `;
        modeSeg.addEventListener('click', (e) => {
            const b = e.target.closest('[data-r]');
            if (!b) return;
            cfg.renderMode = b.dataset.r;
            resizeAndRender();
            renderSidebar();
        });
        styleCard.appendChild(modeSeg);

        const projSeg = document.createElement('div');
        projSeg.className = 'geo3d-segmented';
        projSeg.innerHTML = `
            <button type="button" class="geo3d-seg-btn ${cfg.perspective ? 'active' : ''}" data-p="1">Перспектива</button>
            <button type="button" class="geo3d-seg-btn ${!cfg.perspective ? 'active' : ''}" data-p="0">Аксонометрия</button>
        `;
        projSeg.addEventListener('click', (e) => {
            const b = e.target.closest('[data-p]');
            if (!b) return;
            cfg.perspective = b.dataset.p === '1';
            resizeAndRender();
            renderSidebar();
        });
        styleCard.appendChild(projSeg);
        styleWrap.appendChild(styleCard);
        panelScroll.appendChild(styleWrap);

        // Переключатели элементов чертежа
        const togglesWrap = document.createElement('div');
        togglesWrap.innerHTML = `<div class="geo3d-section-label">Элементы чертежа</div>`;
        const togglesCard = document.createElement('div');
        togglesCard.className = 'geo3d-card';

        const toggleDefs = [
            ['Обозначения вершин', null, 'showVertexLabels'],
            ['Точки сечения', null, 'showSectionLabels'],
            ['Невидимые рёбра пунктиром', null, 'showHiddenEdges'],
            ['Высота фигуры', null, 'showHeight'],
            ['Диагонали', null, 'showDiagonals'],
            ['Оси координат (X, Y, Z)', null, 'showAxes'],
            ['Фон карточки на доске', 'Выключите для прозрачного чертежа на клетках', 'showCardBg'],
            ['Заголовок карточки', null, 'showHeader'],
        ];

        toggleDefs.forEach(([label, sub, key]) => {
            togglesCard.appendChild(makeToggleRow(label, sub, !!cfg[key], (val) => {
                cfg[key] = val;
                resizeAndRender();
            }));
        });

        togglesWrap.appendChild(togglesCard);
        panelScroll.appendChild(togglesWrap);

        // Ползунки толщины и подписей
        const slidersCard = document.createElement('div');
        slidersCard.className = 'geo3d-card';

        const addSimpleSlider = (label, key, min, max, step, unit) => {
            const row = document.createElement('div');
            row.className = 'geo3d-slider-row';
            row.innerHTML = `
                <div class="geo3d-slider-head">
                    <span>${label}</span>
                    <span class="geo3d-slider-val">${cfg[key]}${unit}</span>
                </div>
                <input type="range" class="geo3d-range" min="${min}" max="${max}" step="${step}" value="${cfg[key]}">
            `;
            const inp = row.querySelector('input');
            const out = row.querySelector('.geo3d-slider-val');
            inp.addEventListener('input', () => {
                cfg[key] = Number(inp.value);
                out.textContent = `${cfg[key]}${unit}`;
                resizeAndRender();
            });
            slidersCard.appendChild(row);
        };

        addSimpleSlider('Толщина рёбер', 'lineWidth', 1, 4, 0.5, ' px');
        addSimpleSlider('Размер подписей', 'labelSize', 10, 20, 1, ' px');
        panelScroll.appendChild(slidersCard);
    }

    // --- Close & Save ---
    function close() {
        window.removeEventListener('resize', resizeAndRender);
        document.removeEventListener('keydown', onKeyDown);
        overlay.remove();
    }

    function onKeyDown(e) {
        if (e.key === 'Escape') {
            e.preventDefault();
            close();
        }
    }

    modal.addEventListener('click', (e) => {
        modal.querySelectorAll('.geo3d-dropdown.open').forEach((dd) => {
            if (!dd.contains(e.target)) dd.classList.remove('open');
        });
    });

    modal.querySelector('.geo3d-close-btn').addEventListener('click', close);
    modal.querySelector('[data-action="cancel"]').addEventListener('click', close);
    modal.querySelector('[data-action="save"]').addEventListener('click', () => {
        // Не сохраняем недостроенные пустые сечения (< 3 точек)
        cfg.sections = cfg.sections.filter(s => s.mode === 'plane' || (Array.isArray(s.points) && s.points.length >= 3));
        if (typeof onSave === 'function') onSave(cfg);
        close();
    });
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close();
    });

    window.addEventListener('resize', resizeAndRender);
    document.addEventListener('keydown', onKeyDown);

    // Всегда начинаем с вкладки «Фигура»
    setTab('shape');
    requestAnimationFrame(resizeAndRender);
}
// --- END OF FILE js/geo3dDialog.js ---
