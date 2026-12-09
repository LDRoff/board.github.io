// --- START OF FILE js/numberLineLayer.js ---
// Простая координатная прямая по клеточкам тетради (1 клетка доски = 20px, по умолчанию 1 см = 2 клетки = 40px):
// - Единичный отрезок задаётся в клеточках (1 / 2 / 3 / 4 кл. или своё число)
// - Длину прямой можно тянуть прямо за левую/правую ручку рамки (меняет диапазон, не ломая масштаб по клеткам!)
// - Точки A(x), дроби, дуги-скачки (+3, −5), отрезки с серединой M, прозрачный фон и чистое JSON-состояние для WebRTC.

import { cloneLayersForAction } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

export const BOARD_CELL_PX = 20; // 1 клетка фона доски = 20px (2 клетки = 40px = 1 см)
const PAD_L = 40; // 2 клетки слева
const PAD_R = 60; // 3 клетки справа (для стрелки и подписи оси)

export const NUMBER_LINE_PRESETS = [
    {
        id: 'integers',
        name: 'Целые числа (−5..5 · 1 см = 2 кл.)',
        min: -5, max: 5, step: 1, cellsPerUnit: 2, subTicks: 1,
        axisLabel: 'x', showZero: true, showNumbers: true, transparentBg: false,
        points: [
            { value: -3, label: 'A', color: '#ef4444', style: 'solid' },
            { value: 2,  label: 'B', color: '#3b82f6', style: 'solid' },
        ],
        jumps: [],
        segments: [],
    },
    {
        id: 'jumps',
        name: 'Сложение и вычитание (скачки)',
        min: -5, max: 5, step: 1, cellsPerUnit: 2, subTicks: 1,
        axisLabel: 'x', showZero: true, showNumbers: true, transparentBg: false,
        points: [
            { value: -2, label: '', color: '#3b82f6', style: 'solid' },
            { value: 3,  label: '', color: '#10b981', style: 'solid' },
        ],
        jumps: [
            { from: -2, to: 3, label: '+5', color: '#10b981' },
        ],
        segments: [],
    },
    {
        id: 'fractions',
        name: 'Дроби и середина (1 ед. = 4 кл.)',
        min: -2, max: 4, step: 1, cellsPerUnit: 4, subTicks: 2,
        axisLabel: 'x', showZero: true, showNumbers: true, transparentBg: false,
        points: [
            { value: -0.5, label: 'A', color: '#6366f1', style: 'solid' },
            { value: 2.5,  label: 'B', color: '#6366f1', style: 'solid' },
        ],
        jumps: [],
        segments: [
            { from: -0.5, to: 2.5, color: '#6366f1', showMidpoint: true },
        ],
    },
    {
        id: 'ray',
        name: 'Координатный луч (0..10 · 1 см = 2 кл.)',
        min: 0, max: 10, step: 1, cellsPerUnit: 2, subTicks: 1,
        axisLabel: 'x', showZero: true, showNumbers: true, transparentBg: false,
        points: [
            { value: 4, label: 'M', color: '#f97316', style: 'solid' },
        ],
        jumps: [],
        segments: [],
    },
    {
        id: 'clean',
        name: 'Чистая по клеткам доски (без фона)',
        min: -6, max: 6, step: 1, cellsPerUnit: 2, subTicks: 1,
        axisLabel: 'x', showZero: true, showNumbers: true, transparentBg: true,
        points: [],
        jumps: [],
        segments: [],
    },
];

const PT_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f97316', '#8b5cf6', '#0ea5e9'];

export function parseNumericCoord(raw) {
    const s = String(raw ?? '').trim().replace(/,/g, '.').replace(/[−–—]/g, '-').replace(/\s+/g, '');
    if (!s) return NaN;
    const direct = Number(s);
    if (Number.isFinite(direct)) return direct;
    const frac = /^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(s);
    if (frac && Number(frac[2]) !== 0) return Number(frac[1]) / Number(frac[2]);
    return NaN;
}

export function formatCoordValue(v) {
    if (!Number.isFinite(v)) return '0';
    const r = Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1000) / 1000;
    return String(r).replace('-', '−').replace('.', ',');
}

export function getNumberLineUnitPx(layer) {
    const cells = Math.max(0.5, Math.min(10, Number(layer.cellsPerUnit) || 2));
    return cells * BOARD_CELL_PX;
}

export function computeNumberLineWidth(layer) {
    const minV = Number.isFinite(Number(layer.min)) ? Number(layer.min) : -5;
    const maxV = Number.isFinite(Number(layer.max)) ? Number(layer.max) : 5;
    const step = Math.max(0.01, Number(layer.step) || 1);
    const units = Math.max(1, (maxV - minV) / step);
    return Math.max(220, Math.round(units * getNumberLineUnitPx(layer) + PAD_L + PAD_R));
}

// Вызывается из actions.js при растягивании координатной прямой за ручки на доске:
// при потягивании вправо/влево меняется длина прямой (max / min) с сохранением масштаба по клеткам!
export function applyNumberLineResize(layer, originalLayer, newProps, handle) {
    const step = Math.max(0.01, Number(originalLayer.step) || 1);
    const unitPx = getNumberLineUnitPx(originalLayer);
    const origMin = Number.isFinite(Number(originalLayer.min)) ? Number(originalLayer.min) : -5;
    const origMax = Number.isFinite(Number(originalLayer.max)) ? Number(originalLayer.max) : 5;

    layer.y = newProps.y;
    layer.height = Math.max(110, Math.round(newProps.height));

    if (handle === 'top' || handle === 'bottom') {
        layer.x = originalLayer.x;
        layer.width = originalLayer.width;
        return;
    }

    const innerW = Math.max(unitPx, newProps.width - PAD_L - PAD_R);
    const newSpanUnits = Math.max(2, Math.round(innerW / unitPx));

    if (handle && handle.toLowerCase().includes('left')) {
        // Тянем левый край — меняем min, правый край (max) остаётся на месте!
        const nextMin = Math.round((origMax - newSpanUnits * step) * 1000) / 1000;
        layer.min = nextMin;
        layer.max = origMax;
        layer.width = computeNumberLineWidth(layer);
        layer.x = Math.round(originalLayer.x + originalLayer.width - layer.width);
    } else {
        // Тянем правый край — меняем max, левый край (min) и 0 остаются на месте!
        const nextMax = Math.round((origMin + newSpanUnits * step) * 1000) / 1000;
        layer.min = origMin;
        layer.max = nextMax;
        layer.width = computeNumberLineWidth(layer);
        layer.x = originalLayer.x;
    }
}

export function createNumberLineLayer(opts = {}) {
    const preset = NUMBER_LINE_PRESETS.find(p => p.id === opts.presetId) || NUMBER_LINE_PRESETS[0];
    const layer = {
        id: `numline_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'numberLine',
        x: 0,
        y: 0,
        width: 500,
        height: opts.height || 170,
        rotation: 0,
        min: opts.min ?? preset.min,
        max: opts.max ?? preset.max,
        step: opts.step ?? preset.step,
        cellsPerUnit: opts.cellsPerUnit ?? preset.cellsPerUnit ?? 2,
        subTicks: opts.subTicks ?? preset.subTicks,
        axisLabel: opts.axisLabel ?? preset.axisLabel,
        showZero: opts.showZero ?? preset.showZero,
        showNumbers: opts.showNumbers ?? preset.showNumbers,
        transparentBg: opts.transparentBg ?? preset.transparentBg,
        points: (opts.points || preset.points).map(p => ({ ...p })),
        jumps: (opts.jumps || preset.jumps).map(j => ({ ...j })),
        segments: (opts.segments || preset.segments).map(s => ({ ...s })),
    };
    layer.width = opts.width || computeNumberLineWidth(layer);
    // Привязываем к сетке доски (кратно 20px), чтобы деления сразу ложились на клетки!
    layer.x = Math.round(((opts.x || 0) - layer.width / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
    layer.y = Math.round(((opts.y || 0) - layer.height / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
    return layer;
}

export function addNumberLineToBoard(canvasState, layer) {
    if (!canvasState || !layer) return null;
    canvasState.layers.push(layer);
    if (canvasState.spatialGrid) {
        const box = getBoundingBox(layer) || layer;
        const sc = Math.floor(box.x / 500), ec = Math.floor((box.x + box.width) / 500);
        const sr = Math.floor(box.y / 500), er = Math.floor((box.y + box.height) / 500);
        for (let r = sr; r <= er; r++) {
            for (let c = sc; c <= ec; c++) {
                const key = `${c}_${r}`;
                if (!canvasState.spatialGrid.has(key)) canvasState.spatialGrid.set(key, []);
                canvasState.spatialGrid.get(key).push(layer);
            }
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

function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
}

export function drawNumberLineLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    const dark = theme === 'dark';
    const minV = Number.isFinite(Number(layer.min)) ? Number(layer.min) : -5;
    let maxV = Number.isFinite(Number(layer.max)) ? Number(layer.max) : 5;
    if (maxV <= minV) maxV = minV + 10;
    let step = Number(layer.step) || 1;
    if (step <= 0) step = 1;

    const unitPx = getNumberLineUnitPx(layer);
    const w = Math.max(220, layer.width || computeNumberLineWidth(layer));
    const h = Math.max(110, layer.height || 170);
    const subTicks = Math.max(1, Math.min(4, Number(layer.subTicks) || 1));

    const axisCol = dark ? '#e2e8f0' : '#0f172a';
    const tickCol = dark ? '#94a3b8' : '#475569';
    const subTickCol = dark ? 'rgba(148,163,184,0.45)' : 'rgba(100,116,139,0.42)';
    const cellGridCol = dark ? 'rgba(148,163,184,0.12)' : 'rgba(59,130,246,0.11)';
    const zeroCol = dark ? '#60a5fa' : '#2563eb';
    const cardBg = dark ? 'rgba(15, 23, 42, 0.94)' : '#ffffff';
    const cardBorder = dark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.12)';

    ctx.save();
    ctx.translate(layer.x, layer.y);

    if (!layer.transparentBg) {
        drawRoundedRect(ctx, 0.5, 0.5, w - 1, h - 1, 14);
        ctx.fillStyle = cardBg;
        ctx.fill();
        ctx.strokeStyle = cardBorder;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Тетрадная клеточная подложка (20px = 1 клетка) внутри карточки
        ctx.save();
        drawRoundedRect(ctx, 1, 1, w - 2, h - 2, 13);
        ctx.clip();
        ctx.strokeStyle = cellGridCol;
        ctx.lineWidth = 1;
        for (let gx = BOARD_CELL_PX; gx < w; gx += BOARD_CELL_PX) {
            ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, h); ctx.stroke();
        }
        for (let gy = BOARD_CELL_PX; gy < h; gy += BOARD_CELL_PX) {
            ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(w, gy + 0.5); ctx.stroke();
        }
        ctx.restore();
    }

    const spanPx = Math.max(40, w - PAD_L - PAD_R);
    // Ось ложится ровно на линию клетки (кратно 20px)
    const axisY = Math.max(60, Math.round((h * 0.58) / BOARD_CELL_PX) * BOARD_CELL_PX);
    const valToX = (v) => PAD_L + ((v - minV) / (maxV - minV)) * spanPx;

    // 1. Основная ось и стрелка
    ctx.strokeStyle = axisCol;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(PAD_L - 16, axisY);
    ctx.lineTo(w - PAD_R + 26, axisY);
    ctx.stroke();

    const axEnd = w - PAD_R + 28;
    ctx.fillStyle = axisCol;
    ctx.beginPath();
    ctx.moveTo(axEnd, axisY);
    ctx.lineTo(axEnd - 11, axisY - 5);
    ctx.lineTo(axEnd - 8, axisY);
    ctx.lineTo(axEnd - 11, axisY + 5);
    ctx.closePath();
    ctx.fill();

    const axLbl = (layer.axisLabel || 'x').trim();
    if (axLbl) {
        ctx.font = 'italic 700 15px "Roboto", Inter, sans-serif';
        ctx.fillStyle = axisCol;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(axLbl, axEnd + 6, axisY - 1);
    }

    // Бейдж масштаба в левом верхнем углу карточки (если есть фон)
    if (!layer.transparentBg) {
        const cU = Number(layer.cellsPerUnit) || 2;
        const cmTxt = cU === 2 ? '1 ед. = 2 кл. (1 см)' : `1 ед. = ${cU} кл.`;
        ctx.font = '600 10.5px "Inter", sans-serif';
        ctx.fillStyle = dark ? 'rgba(148,163,184,0.75)' : 'rgba(100,116,139,0.85)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(cmTxt, 12, 8);
    }

    // 2. Засечки и подписи
    const maxTicks = 80;
    const drawStep = (maxV - minV) / step > maxTicks ? Math.ceil(((maxV - minV) / maxTicks) * 10) / 10 : step;
    const totalMajor = Math.floor((maxV - minV) / drawStep + 1e-6);
    const pxPerMajor = spanPx / Math.max(1, (maxV - minV) / drawStep);
    const labelStride = pxPerMajor < 20 ? 2 : (pxPerMajor < 12 ? 5 : 1);

    for (let i = 0; i <= totalMajor; i++) {
        const v = minV + i * drawStep;
        if (v > maxV + 1e-6) break;
        const x = valToX(v);
        const isZero = Math.abs(v) < 1e-6;

        if (subTicks > 1 && i < totalMajor) {
            ctx.strokeStyle = subTickCol;
            ctx.lineWidth = 1.2;
            for (let s = 1; s < subTicks; s++) {
                const sv = v + (drawStep * s) / subTicks;
                if (sv >= maxV - 1e-6) break;
                const sx = valToX(sv);
                ctx.beginPath();
                ctx.moveTo(sx, axisY - 4);
                ctx.lineTo(sx, axisY + 4);
                ctx.stroke();
            }
        }

        ctx.strokeStyle = (isZero && layer.showZero) ? zeroCol : tickCol;
        ctx.lineWidth = (isZero && layer.showZero) ? 2.6 : 1.7;
        const tickH = (isZero && layer.showZero) ? 9 : 6.5;
        ctx.beginPath();
        ctx.moveTo(x, axisY - tickH);
        ctx.lineTo(x, axisY + tickH);
        ctx.stroke();

        if (layer.showNumbers !== false && (i % labelStride === 0 || isZero)) {
            ctx.font = (isZero && layer.showZero)
                ? '700 13px "JetBrains Mono", Consolas, monospace'
                : '600 12px "JetBrains Mono", Consolas, monospace';
            ctx.fillStyle = (isZero && layer.showZero) ? zeroCol : tickCol;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(formatCoordValue(v), x, axisY + 12);
        }
    }

    // 3. Отрезки и середины
    (layer.segments || []).forEach(seg => {
        const a = Number(seg.from), b = Number(seg.to);
        if (!Number.isFinite(a) || !Number.isFinite(b)) return;
        const x1 = valToX(Math.max(minV, Math.min(maxV, a)));
        const x2 = valToX(Math.max(minV, Math.min(maxV, b)));
        const col = seg.color || '#6366f1';
        ctx.strokeStyle = col;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1, axisY); ctx.lineTo(x2, axisY); ctx.stroke();

        if (seg.showMidpoint) {
            const mid = (a + b) / 2;
            const mx = valToX(mid);
            ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(mx, axisY - 7); ctx.lineTo(mx + 6, axisY);
            ctx.lineTo(mx, axisY + 7); ctx.lineTo(mx - 6, axisY);
            ctx.closePath();
            ctx.fill(); ctx.stroke();

            ctx.font = '700 11.5px "JetBrains Mono", Consolas, monospace';
            ctx.fillStyle = col;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(`M(${formatCoordValue(mid)})`, mx, axisY - 12);
        }
    });

    // 4. Дуги-скачки
    (layer.jumps || []).forEach((j, idx) => {
        const fromV = Number(j.from), toV = Number(j.to);
        if (!Number.isFinite(fromV) || !Number.isFinite(toV) || fromV === toV) return;
        const x1 = valToX(fromV), x2 = valToX(toV);
        const col = j.color || '#10b981';
        const arcH = Math.min(axisY - 26, Math.max(26, Math.abs(x2 - x1) * 0.22 + idx * 10));
        const midX = (x1 + x2) / 2;
        const ctrlY = axisY - arcH * 1.45;

        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x1, axisY - 6);
        ctx.quadraticCurveTo(midX, ctrlY, x2, axisY - 6);
        ctx.stroke();

        const ang = Math.atan2((axisY - 6) - ctrlY, x2 - midX);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x2, axisY - 6);
        ctx.lineTo(x2 - 9 * Math.cos(ang - 0.42), axisY - 6 - 9 * Math.sin(ang - 0.42));
        ctx.lineTo(x2 - 9 * Math.cos(ang + 0.42), axisY - 6 - 9 * Math.sin(ang + 0.42));
        ctx.closePath();
        ctx.fill();

        const diff = toV - fromV;
        const lbl = (j.label && String(j.label).trim()) || `${diff > 0 ? '+' : ''}${formatCoordValue(diff)}`;
        const peakY = 0.5 * (axisY - 6) + 0.5 * ctrlY;
        ctx.font = '700 12px "JetBrains Mono", Consolas, monospace';
        const tw = ctx.measureText(lbl).width + 12;
        drawRoundedRect(ctx, midX - tw / 2, peakY - 19, tw, 18, 9);
        ctx.fillStyle = dark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.95)';
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, midX, peakY - 10);
    });

    // 5. Точки
    (layer.points || []).forEach((pt) => {
        const v = Number(pt.value);
        if (!Number.isFinite(v) || v < minV - drawStep * 0.5 || v > maxV + drawStep * 0.5) return;
        const x = valToX(v);
        const col = pt.color || '#ef4444';

        ctx.beginPath();
        ctx.arc(x, axisY, 6, 0, Math.PI * 2);
        if (pt.style === 'hollow') {
            ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
            ctx.fill();
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.6;
            ctx.stroke();
        } else {
            ctx.fillStyle = col;
            ctx.fill();
            ctx.strokeStyle = dark ? '#0f172a' : '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.stroke();
        }

        const coordTxt = formatCoordValue(v);
        const fullLbl = pt.label ? `${pt.label}(${coordTxt})` : coordTxt;
        if (pt.label || Math.abs(v - Math.round(v)) > 1e-6) {
            ctx.font = '700 12.5px "Inter", system-ui, sans-serif';
            ctx.fillStyle = col;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(fullLbl, x, axisY - 12);
        }
    });

    ctx.restore();
}

// --- Живой инлайн-редактор координатной прямой (.lt-math-editor!) ---
let activeInlineSession = null;

export function finishInlineNumberLineEditing(commit = true) {
    if (activeInlineSession) activeInlineSession.finish(commit);
}

export function startInlineNumberLineEditing(canvasState, layer) {
    if (!canvasState || !layer) return;
    if (activeInlineSession && activeInlineSession.layer.id === layer.id) return;
    if (activeInlineSession) activeInlineSession.finish(true);

    const before = cloneLayersForAction([layer]);
    canvasState.isEditingWidget = true;
    canvasState.selectedLayers = [layer];
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();

    const panel = document.createElement('div');
    panel.className = 'lt-math-editor';

    const syncBoard = () => {
        if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
        if (canvasState.redraw) canvasState.redraw();
    };

    const positionPanel = () => {
        const zoom = canvasState.zoom || 1;
        const rect = canvasState.canvas ? canvasState.canvas.getBoundingClientRect() : { left: 0, top: 0 };
        const pw = Math.min(580, window.innerWidth - 20);
        const screenX = rect.left + (layer.x + layer.width / 2) * zoom + (canvasState.panX || 0);
        const screenBottom = rect.top + (layer.y + layer.height) * zoom + (canvasState.panY || 0);
        const screenTop = rect.top + layer.y * zoom + (canvasState.panY || 0);
        const ph = panel.offsetHeight || 290;
        const left = Math.max(10, Math.min(window.innerWidth - pw - 10, screenX - pw / 2));
        let top = screenBottom + 10;
        if (top + ph > window.innerHeight - 10) top = Math.max(10, screenTop - ph - 10);
        panel.style.width = `${pw}px`;
        panel.style.left = `${Math.round(left)}px`;
        panel.style.top = `${Math.round(top)}px`;
    };

    const render = () => {
        const cells = Number(layer.cellsPerUnit) || 2;
        panel.innerHTML = `
            <div class="lt-inline-bar">
                <div class="lt-dd" data-el="presetDd">
                    <button type="button" class="lt-dd-btn">
                        <span>Шаблон</span>
                        <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu">
                        ${NUMBER_LINE_PRESETS.map(p => `<button type="button" class="lt-dd-opt" data-preset="${p.id}">${p.name}</button>`).join('')}
                    </div>
                </div>
                <button type="button" class="lt-mini-btn ${layer.showZero ? 'active' : ''}" data-tog="showZero">0</button>
                <button type="button" class="lt-mini-btn ${layer.showNumbers !== false ? 'active' : ''}" data-tog="showNumbers">Числа</button>
                <button type="button" class="lt-mini-btn ${layer.transparentBg ? 'active' : ''}" data-tog="transparentBg">Без фона</button>
                <div style="flex:1"></div>
                <button type="button" class="lt-mini-btn active" data-act="done">Готово</button>
            </div>

            <div class="lt-math-body">
                <div class="lt-nl-range-row">
                    <label>От <input type="number" class="lt-num-in" data-field="min" value="${layer.min}"></label>
                    <label>До <input type="number" class="lt-num-in" data-field="max" value="${layer.max}"></label>
                    <label>Шаг <input type="number" class="lt-num-in" data-field="step" value="${layer.step}" step="0.5" min="0.1"></label>
                    <div class="lt-btn-group" title="Удлинить или укоротить прямую">
                        <button type="button" class="lt-mini-btn" data-len="shorter">− Короче</button>
                        <button type="button" class="lt-mini-btn" data-len="longer">+ Длиннее</button>
                    </div>
                </div>

                <div class="lt-nl-range-row">
                    <span>1 ед. отрезок (кл.):</span>
                    <div class="lt-btn-group">
                        ${[1, 2, 3, 4].map(c => `<button type="button" class="lt-mini-btn ${cells === c ? 'active' : ''}" data-cells="${c}">${c === 2 ? '2 кл. (1 см)' : `${c} кл.`}</button>`).join('')}
                    </div>
                    <input type="number" class="lt-num-in" style="width:52px;" data-field="cellsPerUnit" value="${cells}" step="0.5" min="0.5" max="8" title="Своё число клеток на 1 единицу">
                    <span style="margin-left:auto;">Мелкие:</span>
                    <div class="lt-btn-group">
                        ${[1, 2, 4].map(n => `<button type="button" class="lt-mini-btn ${layer.subTicks === n ? 'active' : ''}" data-sub="${n}">${n === 1 ? 'нет' : `1/${n}`}</button>`).join('')}
                    </div>
                </div>

                <div class="lt-math-section">
                    <div class="lt-math-sec-head">
                        <span>Точки на прямой</span>
                        <div style="display:flex;gap:4px;align-items:center;">
                            <input type="text" class="lt-num-in" style="width:42px;" data-el="ptLbl" placeholder="A">
                            <input type="text" class="lt-num-in" style="width:68px;" data-el="ptVal" placeholder="-1,5">
                            <button type="button" class="lt-mini-btn active" data-act="add-pt">+ Точка</button>
                        </div>
                    </div>
                    <div class="lt-int-points-list">
                        ${(layer.points || []).map((pt, i) => `
                            <div class="lt-int-pt-chip">
                                <span style="width:9px;height:9px;border-radius:50%;background:${pt.color};display:inline-block;"></span>
                                <b>${pt.label ? `${pt.label}(${formatCoordValue(pt.value)})` : formatCoordValue(pt.value)}</b>
                                <button type="button" class="lt-chip-btn" data-pt-style="${i}" title="Закрашенная / выколотая">${pt.style === 'hollow' ? '○' : '●'}</button>
                                <button type="button" class="lt-chip-btn" data-pt-del="${i}" title="Удалить">×</button>
                            </div>
                        `).join('') || '<span class="lt-muted-hint">Тяните правую/левую ручку прямой, чтобы менять её длину по клеточкам</span>'}
                    </div>
                </div>

                <div class="lt-math-section">
                    <div class="lt-math-sec-head">
                        <span>Дуги-скачки (+ / −) и отрезки</span>
                        <div style="display:flex;gap:4px;align-items:center;">
                            <input type="text" class="lt-num-in" style="width:52px;" data-el="jFrom" placeholder="от">
                            <input type="text" class="lt-num-in" style="width:52px;" data-el="jTo" placeholder="до">
                            <button type="button" class="lt-mini-btn" data-act="add-jump">+ Скачок</button>
                            <button type="button" class="lt-mini-btn" data-act="add-seg">+ Отрезок</button>
                        </div>
                    </div>
                    <div class="lt-int-points-list">
                        ${(layer.jumps || []).map((j, i) => `
                            <div class="lt-int-pt-chip">
                                <span>${formatCoordValue(j.from)} → ${formatCoordValue(j.to)}</span>
                                <button type="button" class="lt-chip-btn" data-j-del="${i}">×</button>
                            </div>
                        `).join('')}
                        ${(layer.segments || []).map((s, i) => `
                            <div class="lt-int-pt-chip">
                                <span>[${formatCoordValue(s.from)}; ${formatCoordValue(s.to)}]</span>
                                <button type="button" class="lt-chip-btn" data-s-mid="${i}" title="Показать середину">M</button>
                                <button type="button" class="lt-chip-btn" data-s-del="${i}">×</button>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        const dd = panel.querySelector('[data-el="presetDd"]');
        dd.querySelector('.lt-dd-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            dd.classList.toggle('open');
        });
        dd.querySelectorAll('[data-preset]').forEach(opt => {
            opt.addEventListener('click', (e) => {
                e.stopPropagation();
                const pr = NUMBER_LINE_PRESETS.find(p => p.id === opt.dataset.preset);
                if (pr) {
                    const cx = layer.x + layer.width / 2;
                    Object.assign(layer, {
                        min: pr.min, max: pr.max, step: pr.step, cellsPerUnit: pr.cellsPerUnit,
                        subTicks: pr.subTicks, axisLabel: pr.axisLabel, showZero: pr.showZero,
                        showNumbers: pr.showNumbers, transparentBg: pr.transparentBg,
                        points: pr.points.map(p => ({ ...p })),
                        jumps: pr.jumps.map(j => ({ ...j })),
                        segments: pr.segments.map(s => ({ ...s })),
                    });
                    layer.width = computeNumberLineWidth(layer);
                    layer.x = Math.round((cx - layer.width / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
                    syncBoard(); render();
                }
            });
        });

        panel.querySelectorAll('[data-tog]').forEach(b => b.addEventListener('click', () => {
            layer[b.dataset.tog] = !layer[b.dataset.tog];
            syncBoard(); render();
        }));
        panel.querySelectorAll('[data-cells]').forEach(b => b.addEventListener('click', () => {
            const cx = layer.x + layer.width / 2;
            layer.cellsPerUnit = Number(b.dataset.cells);
            layer.width = computeNumberLineWidth(layer);
            layer.x = Math.round((cx - layer.width / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
            syncBoard(); render();
        }));
        panel.querySelectorAll('[data-len]').forEach(b => b.addEventListener('click', () => {
            const st = Number(layer.step) || 1;
            const cx = layer.x + layer.width / 2;
            if (b.dataset.len === 'longer') {
                layer.min = Math.round((layer.min - st) * 1000) / 1000;
                layer.max = Math.round((layer.max + st) * 1000) / 1000;
            } else if (layer.max - layer.min > st * 2) {
                layer.min = Math.round((layer.min + st) * 1000) / 1000;
                layer.max = Math.round((layer.max - st) * 1000) / 1000;
            }
            layer.width = computeNumberLineWidth(layer);
            layer.x = Math.round((cx - layer.width / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
            syncBoard(); render();
        }));
        panel.querySelectorAll('[data-sub]').forEach(b => b.addEventListener('click', () => {
            layer.subTicks = Number(b.dataset.sub);
            syncBoard(); render();
        }));
        panel.querySelectorAll('[data-field]').forEach(inp => {
            inp.addEventListener('keydown', e => e.stopPropagation());
            inp.addEventListener('input', () => {
                const v = Number(inp.value);
                if (!Number.isFinite(v)) return;
                const field = inp.dataset.field;
                if ((field === 'step' || field === 'cellsPerUnit') && v <= 0) return;
                layer[field] = v;
                if (layer.max > layer.min) {
                    layer.width = computeNumberLineWidth(layer);
                    syncBoard();
                }
            });
        });
        panel.querySelectorAll('input').forEach(inp => inp.addEventListener('keydown', e => e.stopPropagation()));

        panel.querySelector('[data-act="add-pt"]').addEventListener('click', () => {
            const val = parseNumericCoord(panel.querySelector('[data-el="ptVal"]').value);
            if (!Number.isFinite(val)) return;
            const lbl = panel.querySelector('[data-el="ptLbl"]').value.trim();
            if (!Array.isArray(layer.points)) layer.points = [];
            layer.points.push({ value: val, label: lbl, color: PT_COLORS[layer.points.length % PT_COLORS.length], style: 'solid' });
            syncBoard(); render();
        });
        panel.querySelectorAll('[data-pt-style]').forEach(b => b.addEventListener('click', () => {
            const pt = layer.points[Number(b.dataset.ptStyle)];
            if (pt) pt.style = pt.style === 'hollow' ? 'solid' : 'hollow';
            syncBoard(); render();
        }));
        panel.querySelectorAll('[data-pt-del]').forEach(b => b.addEventListener('click', () => {
            layer.points.splice(Number(b.dataset.ptDel), 1); syncBoard(); render();
        }));
        panel.querySelector('[data-act="add-jump"]').addEventListener('click', () => {
            const f = parseNumericCoord(panel.querySelector('[data-el="jFrom"]').value);
            const t = parseNumericCoord(panel.querySelector('[data-el="jTo"]').value);
            if (!Number.isFinite(f) || !Number.isFinite(t) || f === t) return;
            if (!Array.isArray(layer.jumps)) layer.jumps = [];
            layer.jumps.push({ from: f, to: t, label: '', color: t > f ? '#10b981' : '#f43f5e' });
            syncBoard(); render();
        });
        panel.querySelector('[data-act="add-seg"]').addEventListener('click', () => {
            const f = parseNumericCoord(panel.querySelector('[data-el="jFrom"]').value);
            const t = parseNumericCoord(panel.querySelector('[data-el="jTo"]').value);
            if (!Number.isFinite(f) || !Number.isFinite(t) || f === t) return;
            if (!Array.isArray(layer.segments)) layer.segments = [];
            layer.segments.push({ from: Math.min(f, t), to: Math.max(f, t), color: '#6366f1', showMidpoint: true });
            syncBoard(); render();
        });
        panel.querySelectorAll('[data-j-del]').forEach(b => b.addEventListener('click', () => {
            layer.jumps.splice(Number(b.dataset.jDel), 1); syncBoard(); render();
        }));
        panel.querySelectorAll('[data-s-mid]').forEach(b => b.addEventListener('click', () => {
            const s = layer.segments[Number(b.dataset.sMid)];
            if (s) s.showMidpoint = !s.showMidpoint;
            syncBoard(); render();
        }));
        panel.querySelectorAll('[data-s-del]').forEach(b => b.addEventListener('click', () => {
            layer.segments.splice(Number(b.dataset.sDel), 1); syncBoard(); render();
        }));
        panel.querySelector('[data-act="done"]').addEventListener('click', () => finish(true));

        positionPanel();
        requestAnimationFrame(positionPanel);
    };

    document.body.appendChild(panel);
    ['pointerdown', 'mousedown', 'wheel'].forEach(ev => panel.addEventListener(ev, e => e.stopPropagation(), { passive: ev !== 'wheel' }));

    const onOutside = (e) => {
        if (!panel.contains(e.target)) finish(true);
    };
    const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); finish(true); }
    };
    setTimeout(() => {
        if (activeInlineSession && activeInlineSession.panel === panel) {
            window.addEventListener('pointerdown', onOutside, true);
        }
    }, 40);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', positionPanel);

    function finish(commit) {
        if (!activeInlineSession || activeInlineSession.panel !== panel) return;
        window.removeEventListener('pointerdown', onOutside, true);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', positionPanel);
        panel.remove();
        activeInlineSession = null;
        canvasState.isEditingWidget = false;
        if (commit && canvasState.saveState) {
            const after = cloneLayersForAction([layer]);
            if (JSON.stringify(before) !== JSON.stringify(after)) {
                canvasState.saveState({ type: 'update', before, after });
            }
        }
        if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
        if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
        if (canvasState.redraw) canvasState.redraw();
        if (canvasState.saveViewState) canvasState.saveViewState();
    }

    activeInlineSession = { panel, layer, finish };
    render();
}

export function openNewNumberLine(canvasState, opts = {}) {
    const layer = createNumberLineLayer({ presetId: opts.presetId || 'integers', x: opts.x || 0, y: opts.y || 0 });
    addNumberLineToBoard(canvasState, layer);
    startInlineNumberLineEditing(canvasState, layer);
    return layer;
}
// --- END OF FILE js/numberLineLayer.js ---
