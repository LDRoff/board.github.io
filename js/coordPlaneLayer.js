// --- START OF FILE js/coordPlaneLayer.js ---
// Интерактивная координатная плоскость 2D (X, Y) по клеточкам тетради (1 см = 2 клетки = 40px) и пространство 3D (X, Y, Z):
// - В 2D оси можно растягивать отдельно по X и по Y (перетаскиванием ручек рамки) с сохранением масштаба по клеткам!
// - В 3D: правая система X, Y, Z, сетка Oxy, параллелепипед проекций, 3D-векторы и плавное вращение камеры.

import { cloneLayersForAction } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

const BOARD_CELL_PX = 20;
const PLANE_PAD = 40; // 2 клетки по краям

export const COORD_PLANE_PRESETS = [
    {
        id: '2d_clean',
        name: '2D: Плоскость (X, Y) по клеткам',
        mode: '2d',
        rangeX: 5, rangeY: 5, range: 5, step: 1, cellsPerUnit: 2,
        showGrid: true, showNumbers: true, showQuadrants: false, showProjections: true, transparentBg: false,
        yaw: 0.62, pitch: 0.42,
        points: [],
        vectors: [],
    },
    {
        id: '2d_points',
        name: '2D: Точки и вектор AB',
        mode: '2d',
        rangeX: 5, rangeY: 5, range: 5, step: 1, cellsPerUnit: 2,
        showGrid: true, showNumbers: true, showQuadrants: true, showProjections: true, transparentBg: false,
        yaw: 0.62, pitch: 0.42,
        points: [
            { label: 'A', x: -3, y: 2, z: 0, color: '#ef4444' },
            { label: 'B', x: 3,  y: 4, z: 0, color: '#3b82f6' },
        ],
        vectors: [
            { label: 'AB', x1: -3, y1: 2, z1: 0, x2: 3, y2: 4, z2: 0, color: '#10b981' },
        ],
    },
    {
        id: '3d_clean',
        name: '3D: Чистые оси (X, Y, Z)',
        mode: '3d',
        rangeX: 4, rangeY: 4, range: 4, step: 1, cellsPerUnit: 2,
        showGrid: true, showNumbers: true, showQuadrants: false, showProjections: true, transparentBg: false,
        yaw: 0.68, pitch: 0.44,
        points: [],
        vectors: [],
    },
    {
        id: '3d_point',
        name: '3D: Точка M(x; y; z) с проекциями',
        mode: '3d',
        rangeX: 4, rangeY: 4, range: 4, step: 1, cellsPerUnit: 2,
        showGrid: true, showNumbers: true, showQuadrants: false, showProjections: true, transparentBg: false,
        yaw: 0.68, pitch: 0.44,
        points: [
            { label: 'M', x: 3, y: 2, z: 3, color: '#ef4444' },
        ],
        vectors: [
            { label: 'OM', x1: 0, y1: 0, z1: 0, x2: 3, y2: 2, z2: 3, color: '#6366f1' },
        ],
    },
    {
        id: '3d_vectors',
        name: '3D: Два вектора в пространстве',
        mode: '3d',
        rangeX: 4, rangeY: 4, range: 4, step: 1, cellsPerUnit: 2,
        showGrid: true, showNumbers: true, showQuadrants: false, showProjections: true, transparentBg: false,
        yaw: 0.72, pitch: 0.40,
        points: [
            { label: 'A', x: 3, y: 1, z: 2, color: '#ef4444' },
            { label: 'B', x: 1, y: 3, z: 3, color: '#10b981' },
        ],
        vectors: [
            { label: 'a', x1: 0, y1: 0, z1: 0, x2: 3, y2: 1, z2: 2, color: '#ef4444' },
            { label: 'b', x1: 0, y1: 0, z1: 0, x2: 1, y2: 3, z2: 3, color: '#10b981' },
        ],
    },
];

const PT_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f97316', '#8b5cf6', '#0ea5e9'];

export function computeCoordPlaneSize(layer) {
    if (layer.mode === '3d') {
        return { width: Math.max(320, layer.width || 460), height: Math.max(320, layer.height || 460) };
    }
    const cells = Math.max(1, Math.min(6, Number(layer.cellsPerUnit) || 2));
    const unitPx = cells * BOARD_CELL_PX;
    const step = Math.max(0.1, Number(layer.step) || 1);
    const rx = Math.max(2, Number(layer.rangeX ?? layer.range) || 5);
    const ry = Math.max(2, Number(layer.rangeY ?? layer.range) || 5);
    return {
        width: Math.max(240, Math.round((rx * 2 / step) * unitPx + PLANE_PAD * 2)),
        height: Math.max(240, Math.round((ry * 2 / step) * unitPx + PLANE_PAD * 2)),
    };
}

// Вызывается из actions.js при растягивании координатной плоскости 2D за ручки:
// расширяет диапазон осей X/Y в клеточках вместо искажения!
export function applyCoordPlaneResize(layer, originalLayer, newProps, handle) {
    if (layer.mode === '3d') {
        Object.assign(layer, {
            x: newProps.x,
            y: newProps.y,
            width: Math.max(260, Math.round(newProps.width)),
            height: Math.max(260, Math.round(newProps.height)),
        });
        return;
    }
    const cells = Math.max(1, Math.min(6, Number(originalLayer.cellsPerUnit) || 2));
    const unitPx = cells * BOARD_CELL_PX;
    const step = Math.max(0.1, Number(originalLayer.step) || 1);

    const nextRx = Math.max(2, Math.min(20, Math.round(((newProps.width - PLANE_PAD * 2) / (2 * unitPx)) * step)));
    const nextRy = Math.max(2, Math.min(20, Math.round(((newProps.height - PLANE_PAD * 2) / (2 * unitPx)) * step)));
    layer.rangeX = nextRx;
    layer.rangeY = nextRy;
    layer.range = Math.max(nextRx, nextRy);

    const sz = computeCoordPlaneSize(layer);
    const oldCx = originalLayer.x + originalLayer.width / 2;
    const oldCy = originalLayer.y + originalLayer.height / 2;
    layer.width = sz.width;
    layer.height = sz.height;
    layer.x = Math.round((oldCx - sz.width / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
    layer.y = Math.round((oldCy - sz.height / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
}

export function createCoordPlaneLayer(opts = {}) {
    const preset = COORD_PLANE_PRESETS.find(p => p.id === opts.presetId) || COORD_PLANE_PRESETS[0];
    const layer = {
        id: `coord_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'coordPlane',
        x: 0, y: 0, width: 480, height: 480,
        rotation: 0,
        mode: opts.mode || preset.mode,
        range: opts.range ?? preset.range,
        rangeX: opts.rangeX ?? preset.rangeX ?? preset.range,
        rangeY: opts.rangeY ?? preset.rangeY ?? preset.range,
        step: opts.step ?? preset.step,
        cellsPerUnit: opts.cellsPerUnit ?? preset.cellsPerUnit ?? 2,
        showGrid: opts.showGrid ?? preset.showGrid,
        showNumbers: opts.showNumbers ?? preset.showNumbers,
        showQuadrants: opts.showQuadrants ?? preset.showQuadrants,
        showProjections: opts.showProjections ?? preset.showProjections,
        transparentBg: opts.transparentBg ?? preset.transparentBg,
        yaw: opts.yaw ?? preset.yaw,
        pitch: opts.pitch ?? preset.pitch,
        points: (opts.points || preset.points).map(p => ({ ...p })),
        vectors: (opts.vectors || preset.vectors).map(v => ({ ...v })),
    };
    const sz = computeCoordPlaneSize(layer);
    layer.width = opts.width || sz.width;
    layer.height = opts.height || sz.height;
    layer.x = Math.round(((opts.x || 0) - layer.width / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
    layer.y = Math.round(((opts.y || 0) - layer.height / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
    return layer;
}

export function addCoordPlaneToBoard(canvasState, layer) {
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

function drawArrowHead(ctx, x1, y1, x2, y2, size, color) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - size * Math.cos(ang - 0.36), y2 - size * Math.sin(ang - 0.36));
    ctx.lineTo(x2 - size * 0.72 * Math.cos(ang), y2 - size * 0.72 * Math.sin(ang));
    ctx.lineTo(x2 - size * Math.cos(ang + 0.36), y2 - size * Math.sin(ang + 0.36));
    ctx.closePath();
    ctx.fill();
}

function fmtN(v) {
    const r = Math.abs(v) < 1e-9 ? 0 : Math.round(v * 100) / 100;
    return String(r).replace('-', '−');
}

export function project3DCoord(x, y, z, cx, cy, scale, yaw = 0.68, pitch = 0.44) {
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const rx = y * cyaw - x * syaw;
    const ry = y * syaw + x * cyaw;
    const sx = cx + rx * scale;
    const sy = cy + (ry * sp - z * cp) * scale;
    return { sx, sy, depth: ry };
}

function draw2DPlane(ctx, layer, w, h, dark) {
    const rx = Math.max(2, Math.min(20, Number(layer.rangeX ?? layer.range) || 5));
    const ry = Math.max(2, Math.min(20, Number(layer.rangeY ?? layer.range) || 5));
    const step = Math.max(0.5, Number(layer.step) || 1);
    const cx = Math.round((w / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
    const cy = Math.round((h / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
    const unitPxX = (w - PLANE_PAD * 2) / (rx * 2);
    const unitPxY = (h - PLANE_PAD * 2) / (ry * 2);
    const toX = (vx) => cx + vx * unitPxX;
    const toY = (vy) => cy - vy * unitPxY;

    const axisCol = dark ? '#e2e8f0' : '#0f172a';
    const gridCol = dark ? 'rgba(148, 163, 184, 0.17)' : 'rgba(59, 130, 246, 0.14)';
    const subGridCol = dark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(59, 130, 246, 0.06)';
    const numCol = dark ? '#94a3b8' : '#64748b';

    // Тетрадная сетка
    if (layer.showGrid !== false) {
        const cells = Number(layer.cellsPerUnit) || 2;
        if (cells >= 2 && !layer.transparentBg) {
            ctx.strokeStyle = subGridCol;
            ctx.lineWidth = 1;
            const subStep = step / cells;
            for (let v = -rx; v <= rx + 1e-6; v += subStep) {
                const gx = toX(v);
                ctx.beginPath(); ctx.moveTo(gx, toY(ry)); ctx.lineTo(gx, toY(-ry)); ctx.stroke();
            }
            for (let v = -ry; v <= ry + 1e-6; v += subStep) {
                const gy = toY(v);
                ctx.beginPath(); ctx.moveTo(toX(-rx), gy); ctx.lineTo(toX(rx), gy); ctx.stroke();
            }
        }
        ctx.strokeStyle = gridCol;
        ctx.lineWidth = 1;
        for (let v = -rx; v <= rx + 1e-6; v += step) {
            if (Math.abs(v) < 1e-6) continue;
            const gx = toX(v);
            ctx.beginPath(); ctx.moveTo(gx, toY(ry)); ctx.lineTo(gx, toY(-ry)); ctx.stroke();
        }
        for (let v = -ry; v <= ry + 1e-6; v += step) {
            if (Math.abs(v) < 1e-6) continue;
            const gy = toY(v);
            ctx.beginPath(); ctx.moveTo(toX(-rx), gy); ctx.lineTo(toX(rx), gy); ctx.stroke();
        }
    }

    if (layer.showQuadrants) {
        ctx.font = '700 18px "Lora", Georgia, serif';
        ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(99, 102, 241, 0.18)';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const qx = (w - PLANE_PAD * 2) * 0.25, qy = (h - PLANE_PAD * 2) * 0.25;
        ctx.fillText('I', cx + qx, cy - qy);
        ctx.fillText('II', cx - qx, cy - qy);
        ctx.fillText('III', cx - qx, cy + qy);
        ctx.fillText('IV', cx + qx, cy + qy);
    }

    // Оси X и Y
    ctx.strokeStyle = axisCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toX(-rx) - 10, cy); ctx.lineTo(toX(rx) + 18, cy);
    ctx.moveTo(cx, toY(-ry) + 10); ctx.lineTo(cx, toY(ry) - 18);
    ctx.stroke();

    drawArrowHead(ctx, toX(-rx), cy, toX(rx) + 20, cy, 10, axisCol);
    drawArrowHead(ctx, cx, toY(-ry), cx, toY(ry) - 20, 10, axisCol);

    const strideX = unitPxX * step < 22 ? 2 : 1;
    let ix = 0;
    for (let v = -rx; v <= rx + 1e-6; v += step, ix++) {
        if (Math.abs(v) < 1e-6) continue;
        const gx = toX(v);
        ctx.strokeStyle = axisCol; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(gx, cy - 4); ctx.lineTo(gx, cy + 4); ctx.stroke();
        if (layer.showNumbers !== false && ix % strideX === 0) {
            ctx.font = '600 11px "JetBrains Mono", Consolas, monospace';
            ctx.fillStyle = numCol; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
            ctx.fillText(fmtN(v), gx, cy + 7);
        }
    }

    const strideY = unitPxY * step < 22 ? 2 : 1;
    let iy = 0;
    for (let v = -ry; v <= ry + 1e-6; v += step, iy++) {
        if (Math.abs(v) < 1e-6) continue;
        const gy = toY(v);
        ctx.strokeStyle = axisCol; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(cx - 4, gy); ctx.lineTo(cx + 4, gy); ctx.stroke();
        if (layer.showNumbers !== false && iy % strideY === 0) {
            ctx.font = '600 11px "JetBrains Mono", Consolas, monospace';
            ctx.fillStyle = numCol; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
            ctx.fillText(fmtN(v), cx - 8, gy);
        }
    }

    ctx.font = 'italic 700 15px "Roboto", Inter, sans-serif';
    ctx.fillStyle = axisCol;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('x', toX(rx) + 12, cy + 7);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('y', cx + 10, toY(ry) - 14);
    ctx.font = '600 11.5px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = numCol; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText('0', cx - 6, cy + 6);

    (layer.vectors || []).forEach(vec => {
        const x1 = toX(Number(vec.x1) || 0), y1 = toY(Number(vec.y1) || 0);
        const x2 = toX(Number(vec.x2) || 0), y2 = toY(Number(vec.y2) || 0);
        const col = vec.color || '#10b981';
        ctx.strokeStyle = col; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        drawArrowHead(ctx, x1, y1, x2, y2, 11, col);
        if (vec.label) {
            ctx.font = '700 12.5px "Inter", sans-serif'; ctx.fillStyle = col;
            ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
            ctx.fillText(`${vec.label}⃗`, (x1 + x2) / 2, (y1 + y2) / 2 - 6);
        }
    });

    (layer.points || []).forEach(pt => {
        const px = Number(pt.x) || 0, py = Number(pt.y) || 0;
        const sx = toX(px), sy = toY(py);
        const col = pt.color || '#ef4444';
        if (layer.showProjections !== false) {
            ctx.save();
            ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, cy); ctx.moveTo(sx, sy); ctx.lineTo(cx, sy); ctx.stroke();
            ctx.restore();
        }
        ctx.beginPath(); ctx.arc(sx, sy, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill();
        ctx.strokeStyle = dark ? '#0f172a' : '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();

        ctx.font = '700 12px "Inter", sans-serif'; ctx.fillStyle = col;
        ctx.textAlign = px >= 0 ? 'left' : 'right'; ctx.textBaseline = 'bottom';
        ctx.fillText(`${pt.label || 'P'}(${fmtN(px)}; ${fmtN(py)})`, sx + (px >= 0 ? 8 : -8), sy - 6);
    });
}

function draw3DPlane(ctx, layer, w, h, dark) {
    const range = Math.max(2, Math.min(12, Number(layer.range) || 4));
    const step = Math.max(1, Number(layer.step) || 1);
    const yaw = Number.isFinite(Number(layer.yaw)) ? Number(layer.yaw) : 0.68;
    const pitch = Number.isFinite(Number(layer.pitch)) ? Number(layer.pitch) : 0.44;
    const cx = w * 0.5, cy = h * 0.54;
    const scale = Math.min(w, h) / (range * 2.95);
    const P = (x, y, z) => project3DCoord(x, y, z, cx, cy, scale, yaw, pitch);

    const gridCol = dark ? 'rgba(148, 163, 184, 0.17)' : 'rgba(15, 23, 42, 0.09)';
    const negAxisCol = dark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(100, 116, 139, 0.34)';
    const xCol = dark ? '#60a5fa' : '#2563eb';
    const yCol = dark ? '#34d399' : '#059669';
    const zCol = dark ? '#c084fc' : '#7c3aed';
    const numCol = dark ? '#94a3b8' : '#64748b';

    if (layer.showGrid !== false) {
        ctx.strokeStyle = gridCol; ctx.lineWidth = 1;
        for (let v = -range; v <= range; v += step) {
            const a1 = P(v, -range, 0), a2 = P(v, range, 0);
            ctx.beginPath(); ctx.moveTo(a1.sx, a1.sy); ctx.lineTo(a2.sx, a2.sy); ctx.stroke();
            const b1 = P(-range, v, 0), b2 = P(range, v, 0);
            ctx.beginPath(); ctx.moveTo(b1.sx, b1.sy); ctx.lineTo(b2.sx, b2.sy); ctx.stroke();
        }
    }

    const O = P(0, 0, 0);
    const axes = [
        { name: 'x', pos: P(range + 0.65, 0, 0), neg: P(-range * 0.65, 0, 0), col: xCol, vec: [1, 0, 0] },
        { name: 'y', pos: P(0, range + 0.65, 0), neg: P(0, -range * 0.65, 0), col: yCol, vec: [0, 1, 0] },
        { name: 'z', pos: P(0, 0, range + 0.65), neg: P(0, 0, -range * 0.55), col: zCol, vec: [0, 0, 1] },
    ];

    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = negAxisCol; ctx.lineWidth = 1.4;
    axes.forEach(ax => { ctx.beginPath(); ctx.moveTo(O.sx, O.sy); ctx.lineTo(ax.neg.sx, ax.neg.sy); ctx.stroke(); });
    ctx.restore();

    axes.forEach(ax => {
        ctx.strokeStyle = ax.col; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(O.sx, O.sy); ctx.lineTo(ax.pos.sx, ax.pos.sy); ctx.stroke();
        drawArrowHead(ctx, O.sx, O.sy, ax.pos.sx, ax.pos.sy, 10, ax.col);
        for (let v = step; v <= range; v += step) {
            const pt = P(ax.vec[0] * v, ax.vec[1] * v, ax.vec[2] * v);
            ctx.beginPath(); ctx.arc(pt.sx, pt.sy, 2.2, 0, Math.PI * 2); ctx.fillStyle = ax.col; ctx.fill();
            if (layer.showNumbers !== false) {
                ctx.font = '600 10.5px "JetBrains Mono", Consolas, monospace'; ctx.fillStyle = numCol;
                ctx.textAlign = 'center'; ctx.textBaseline = 'top';
                ctx.fillText(fmtN(v), pt.sx + (ax.name === 'z' ? -11 : 0), pt.sy + (ax.name === 'z' ? -5 : 5));
            }
        }
        const dx = ax.pos.sx - O.sx, dy = ax.pos.sy - O.sy, len = Math.hypot(dx, dy) || 1;
        ctx.font = 'italic 700 15px "Roboto", Inter, sans-serif'; ctx.fillStyle = ax.col;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ax.name, ax.pos.sx + (dx / len) * 14, ax.pos.sy + (dy / len) * 14);
    });

    ctx.font = '700 12px "JetBrains Mono", Consolas, monospace'; ctx.fillStyle = numCol;
    ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText('O', O.sx - 6, O.sy + 4);

    (layer.points || []).forEach(pt => {
        const px = Number(pt.x) || 0, py = Number(pt.y) || 0, pz = Number(pt.z) || 0;
        const p3 = P(px, py, pz), col = pt.color || '#ef4444';
        if (layer.showProjections !== false) {
            const pXY = P(px, py, 0), pX = P(px, 0, 0), pY = P(0, py, 0), pZ = P(0, 0, pz);
            ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.52; ctx.lineWidth = 1.35; ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(p3.sx, p3.sy); ctx.lineTo(pXY.sx, pXY.sy);
            ctx.moveTo(pXY.sx, pXY.sy); ctx.lineTo(pX.sx, pX.sy);
            ctx.moveTo(pXY.sx, pXY.sy); ctx.lineTo(pY.sx, pY.sy);
            ctx.moveTo(p3.sx, p3.sy); ctx.lineTo(pZ.sx, pZ.sy);
            ctx.stroke(); ctx.restore();
            ctx.beginPath(); ctx.arc(pXY.sx, pXY.sy, 3, 0, Math.PI * 2);
            ctx.fillStyle = col; ctx.globalAlpha = 0.6; ctx.fill(); ctx.globalAlpha = 1;
        }
        ctx.beginPath(); ctx.arc(p3.sx, p3.sy, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill();
        ctx.strokeStyle = dark ? '#0f172a' : '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();

        ctx.font = '700 12px "Inter", sans-serif'; ctx.fillStyle = col;
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillText(`${pt.label || 'M'}(${fmtN(px)}; ${fmtN(py)}; ${fmtN(pz)})`, p3.sx + 8, p3.sy - 5);
    });

    (layer.vectors || []).forEach(vec => {
        const a = P(Number(vec.x1) || 0, Number(vec.y1) || 0, Number(vec.z1) || 0);
        const b = P(Number(vec.x2) || 0, Number(vec.y2) || 0, Number(vec.z2) || 0);
        const col = vec.color || '#6366f1';
        ctx.strokeStyle = col; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
        drawArrowHead(ctx, a.sx, a.sy, b.sx, b.sy, 11, col);
        if (vec.label) {
            ctx.font = '700 12.5px "Inter", sans-serif'; ctx.fillStyle = col;
            ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
            ctx.fillText(`${vec.label}⃗`, (a.sx + b.sx) / 2, (a.sy + b.sy) / 2 - 6);
        }
    });
}

export function drawCoordPlaneLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    const dark = theme === 'dark';
    const w = Math.max(220, layer.width || 480);
    const h = Math.max(220, layer.height || 480);
    const cardBg = dark ? 'rgba(15, 23, 42, 0.94)' : '#ffffff';
    const cardBorder = dark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.12)';

    ctx.save();
    ctx.translate(layer.x, layer.y);

    if (!layer.transparentBg) {
        drawRoundedRect(ctx, 0.5, 0.5, w - 1, h - 1, 16);
        ctx.fillStyle = cardBg;
        ctx.fill();
        ctx.strokeStyle = cardBorder;
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    if (layer.mode === '3d') draw3DPlane(ctx, layer, w, h, dark);
    else draw2DPlane(ctx, layer, w, h, dark);

    ctx.restore();
}

// --- Живой инлайн-редактор (.lt-math-editor!) ---
let activePlaneSession = null;

export function finishInlineCoordPlaneEditing(commit = true) {
    if (activePlaneSession) activePlaneSession.finish(commit);
}

export function startInlineCoordPlaneEditing(canvasState, layer) {
    if (!canvasState || !layer) return;
    if (activePlaneSession && activePlaneSession.layer.id === layer.id) return;
    if (activePlaneSession) activePlaneSession.finish(true);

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
        const is3d = layer.mode === '3d';
        const cells = Number(layer.cellsPerUnit) || 2;
        const rx = Number(layer.rangeX ?? layer.range) || 5;
        const ry = Number(layer.rangeY ?? layer.range) || 5;
        panel.innerHTML = `
            <div class="lt-inline-bar">
                <div class="lt-btn-group">
                    <button type="button" class="lt-mini-btn ${!is3d ? 'active' : ''}" data-mode="2d">2D (X, Y)</button>
                    <button type="button" class="lt-mini-btn ${is3d ? 'active' : ''}" data-mode="3d">3D (X, Y, Z)</button>
                </div>
                <div class="lt-dd" data-el="presetDd">
                    <button type="button" class="lt-dd-btn">
                        <span>Шаблон</span>
                        <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu">
                        ${COORD_PLANE_PRESETS.map(p => `<button type="button" class="lt-dd-opt" data-preset="${p.id}">${p.name}</button>`).join('')}
                    </div>
                </div>
                <button type="button" class="lt-mini-btn ${layer.showGrid !== false ? 'active' : ''}" data-tog="showGrid">Сетка</button>
                <button type="button" class="lt-mini-btn ${layer.showProjections !== false ? 'active' : ''}" data-tog="showProjections">Проекции</button>
                ${!is3d ? `<button type="button" class="lt-mini-btn ${layer.showQuadrants ? 'active' : ''}" data-tog="showQuadrants">I–IV</button>` : ''}
                <button type="button" class="lt-mini-btn ${layer.transparentBg ? 'active' : ''}" data-tog="transparentBg">Без фона</button>
                <div style="flex:1"></div>
                <button type="button" class="lt-mini-btn active" data-act="done">Готово</button>
            </div>

            <div class="lt-math-body">
                <div class="lt-nl-range-row">
                    ${!is3d ? `
                        <label>±X <input type="number" class="lt-num-in" data-field="rangeX" value="${rx}" min="2" max="15"></label>
                        <label>±Y <input type="number" class="lt-num-in" data-field="rangeY" value="${ry}" min="2" max="15"></label>
                        <span>1 ед.:</span>
                        <div class="lt-btn-group">
                            ${[1, 2, 3].map(c => `<button type="button" class="lt-mini-btn ${cells === c ? 'active' : ''}" data-cells="${c}">${c === 2 ? '2 кл. (1 см)' : `${c} кл.`}</button>`).join('')}
                        </div>
                    ` : `
                        <label>Размах ± <input type="number" class="lt-num-in" data-field="range" value="${layer.range}" min="2" max="12"></label>
                        <label>Поворот <input type="range" data-rot="yaw" min="-3.14" max="3.14" step="0.05" value="${layer.yaw ?? 0.68}" style="width:90px;"></label>
                        <label>Наклон <input type="range" data-rot="pitch" min="0.05" max="1.2" step="0.04" value="${layer.pitch ?? 0.44}" style="width:84px;"></label>
                    `}
                </div>

                <div class="lt-math-section">
                    <div class="lt-math-sec-head">
                        <span>Точки и векторы ${is3d ? '(x, y, z)' : '(x, y)'}</span>
                        <div style="display:flex;gap:4px;align-items:center;">
                            <input type="text" class="lt-num-in" style="width:36px;" data-el="ptL" placeholder="${is3d ? 'M' : 'A'}">
                            <input type="number" class="lt-num-in" style="width:48px;" data-el="ptX" placeholder="x" step="0.5">
                            <input type="number" class="lt-num-in" style="width:48px;" data-el="ptY" placeholder="y" step="0.5">
                            ${is3d ? `<input type="number" class="lt-num-in" style="width:48px;" data-el="ptZ" placeholder="z" step="0.5">` : ''}
                            <button type="button" class="lt-mini-btn active" data-act="add-pt">+ Точка</button>
                            <button type="button" class="lt-mini-btn" data-act="add-vec">+ Вектор O→</button>
                        </div>
                    </div>
                    <div class="lt-int-points-list">
                        ${(layer.points || []).map((pt, i) => `
                            <div class="lt-int-pt-chip">
                                <span style="width:9px;height:9px;border-radius:50%;background:${pt.color};display:inline-block;"></span>
                                <b>${pt.label}(${fmtN(pt.x)}; ${fmtN(pt.y)}${is3d ? `; ${fmtN(pt.z || 0)}` : ''})</b>
                                <button type="button" class="lt-chip-btn" data-pt-del="${i}">×</button>
                            </div>
                        `).join('')}
                        ${(layer.vectors || []).map((v, i) => `
                            <div class="lt-int-pt-chip">
                                <span style="color:${v.color};font-weight:700;">${v.label || 'v'}⃗</span>
                                <button type="button" class="lt-chip-btn" data-v-del="${i}">×</button>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        const dd = panel.querySelector('[data-el="presetDd"]');
        dd.querySelector('.lt-dd-btn').addEventListener('click', (e) => { e.stopPropagation(); dd.classList.toggle('open'); });
        dd.querySelectorAll('[data-preset]').forEach(opt => {
            opt.addEventListener('click', (e) => {
                e.stopPropagation();
                const pr = COORD_PLANE_PRESETS.find(p => p.id === opt.dataset.preset);
                if (pr) {
                    const cx = layer.x + layer.width / 2, cy = layer.y + layer.height / 2;
                    Object.assign(layer, {
                        mode: pr.mode, range: pr.range, rangeX: pr.rangeX, rangeY: pr.rangeY,
                        step: pr.step, cellsPerUnit: pr.cellsPerUnit,
                        showGrid: pr.showGrid, showNumbers: pr.showNumbers,
                        showQuadrants: pr.showQuadrants, showProjections: pr.showProjections,
                        transparentBg: pr.transparentBg, yaw: pr.yaw, pitch: pr.pitch,
                        points: pr.points.map(p => ({ ...p })),
                        vectors: pr.vectors.map(v => ({ ...v })),
                    });
                    const sz = computeCoordPlaneSize(layer);
                    layer.width = sz.width; layer.height = sz.height;
                    layer.x = Math.round((cx - sz.width / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
                    layer.y = Math.round((cy - sz.height / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
                    syncBoard(); render();
                }
            });
        });

        panel.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
            layer.mode = b.dataset.mode;
            syncBoard(); render();
        }));
        panel.querySelectorAll('[data-tog]').forEach(b => b.addEventListener('click', () => {
            layer[b.dataset.tog] = !layer[b.dataset.tog];
            syncBoard(); render();
        }));
        panel.querySelectorAll('[data-cells]').forEach(b => b.addEventListener('click', () => {
            const cx = layer.x + layer.width / 2, cy = layer.y + layer.height / 2;
            layer.cellsPerUnit = Number(b.dataset.cells);
            const sz = computeCoordPlaneSize(layer);
            layer.width = sz.width; layer.height = sz.height;
            layer.x = Math.round((cx - sz.width / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
            layer.y = Math.round((cy - sz.height / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
            syncBoard(); render();
        }));
        panel.querySelectorAll('[data-field]').forEach(inp => {
            inp.addEventListener('keydown', e => e.stopPropagation());
            inp.addEventListener('input', () => {
                const v = Number(inp.value);
                if (!Number.isFinite(v) || v < 2) return;
                layer[inp.dataset.field] = v;
                if (!is3d) {
                    const cx = layer.x + layer.width / 2, cy = layer.y + layer.height / 2;
                    const sz = computeCoordPlaneSize(layer);
                    layer.width = sz.width; layer.height = sz.height;
                    layer.x = Math.round((cx - sz.width / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
                    layer.y = Math.round((cy - sz.height / 2) / BOARD_CELL_PX) * BOARD_CELL_PX;
                }
                syncBoard();
            });
        });
        panel.querySelectorAll('[data-rot]').forEach(inp => inp.addEventListener('input', () => {
            layer[inp.dataset.rot] = Number(inp.value); syncBoard();
        }));
        panel.querySelectorAll('input').forEach(inp => inp.addEventListener('keydown', e => e.stopPropagation()));

        const readCoords = () => ({
            x: Number(panel.querySelector('[data-el="ptX"]')?.value),
            y: Number(panel.querySelector('[data-el="ptY"]')?.value),
            z: is3d ? Number(panel.querySelector('[data-el="ptZ"]')?.value || 0) : 0,
            lbl: (panel.querySelector('[data-el="ptL"]')?.value || '').trim(),
        });

        panel.querySelector('[data-act="add-pt"]').addEventListener('click', () => {
            const { x, y, z, lbl } = readCoords();
            if (!Number.isFinite(x) || !Number.isFinite(y)) return;
            if (!Array.isArray(layer.points)) layer.points = [];
            layer.points.push({ label: lbl || String.fromCharCode(65 + (layer.points.length % 26)), x, y, z: Number.isFinite(z) ? z : 0, color: PT_COLORS[layer.points.length % PT_COLORS.length] });
            syncBoard(); render();
        });
        panel.querySelector('[data-act="add-vec"]').addEventListener('click', () => {
            const { x, y, z, lbl } = readCoords();
            if (!Number.isFinite(x) || !Number.isFinite(y)) return;
            if (!Array.isArray(layer.vectors)) layer.vectors = [];
            layer.vectors.push({ label: lbl || 'a', x1: 0, y1: 0, z1: 0, x2: x, y2: y, z2: Number.isFinite(z) ? z : 0, color: PT_COLORS[layer.vectors.length % PT_COLORS.length] });
            syncBoard(); render();
        });
        panel.querySelectorAll('[data-pt-del]').forEach(b => b.addEventListener('click', () => {
            layer.points.splice(Number(b.dataset.ptDel), 1); syncBoard(); render();
        }));
        panel.querySelectorAll('[data-v-del]').forEach(b => b.addEventListener('click', () => {
            layer.vectors.splice(Number(b.dataset.vDel), 1); syncBoard(); render();
        }));
        panel.querySelector('[data-act="done"]').addEventListener('click', () => finish(true));

        positionPanel();
        requestAnimationFrame(positionPanel);
    };

    document.body.appendChild(panel);
    ['pointerdown', 'mousedown', 'wheel'].forEach(ev => panel.addEventListener(ev, e => e.stopPropagation(), { passive: ev !== 'wheel' }));

    const onOutside = (e) => { if (!panel.contains(e.target)) finish(true); };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); finish(true); } };
    setTimeout(() => {
        if (activePlaneSession && activePlaneSession.panel === panel) {
            window.addEventListener('pointerdown', onOutside, true);
        }
    }, 40);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', positionPanel);

    function finish(commit) {
        if (!activePlaneSession || activePlaneSession.panel !== panel) return;
        window.removeEventListener('pointerdown', onOutside, true);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', positionPanel);
        panel.remove();
        activePlaneSession = null;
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

    activePlaneSession = { panel, layer, finish };
    render();
}

export function openNewCoordPlane(canvasState, opts = {}) {
    const layer = createCoordPlaneLayer({ presetId: opts.presetId || '2d_clean', x: opts.x || 0, y: opts.y || 0 });
    addCoordPlaneToBoard(canvasState, layer);
    startInlineCoordPlaneEditing(canvasState, layer);
    return layer;
}
// --- END OF FILE js/coordPlaneLayer.js ---
