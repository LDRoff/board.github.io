// --- START OF FILE js/geo3dLayer.js ---
// Слой 3D-геометрии на доске: создание, добавление, отрисовка карточки с кэшированием и вызов редактора.

import { cloneLayersForAction, createTextImage } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';
import { getRenderProfile } from './performanceConfig.js?v=1.4.20';
import {
    GEO3D_SHAPES,
    renderGeo3dScene,
    buildSolidGeometry,
    computeSection,
    vDist,
} from './geo3dEngine.js?v=1.4.20';

export function defaultGeo3dConfig(opts = {}) {
    const shape = opts.shape || 'cube';
    return {
        shape,
        dims: {
            a: opts.dims?.a ?? 4,
            b: opts.dims?.b ?? 3,
            h: opts.dims?.h ?? 4,
            r: opts.dims?.r ?? 2,
            r2: opts.dims?.r2 ?? 1.1,
        },
        useNumericDims: !!opts.useNumericDims,
        showDimLabels: opts.showDimLabels !== false,
        yaw: Number.isFinite(opts.yaw) ? opts.yaw : -0.62,
        pitch: Number.isFinite(opts.pitch) ? opts.pitch : 0.42,
        camZoom: Number.isFinite(opts.camZoom) ? opts.camZoom : 1,
        perspective: opts.perspective !== false,
        renderMode: opts.renderMode || 'glass', // 'wireframe' | 'glass' | 'solid'
        showVertexLabels: opts.showVertexLabels !== false,
        showSectionLabels: opts.showSectionLabels !== false,
        showHiddenEdges: opts.showHiddenEdges !== false,
        showAxes: !!opts.showAxes,
        showHeight: !!opts.showHeight,
        showDiagonals: !!opts.showDiagonals,
        showCardBg: opts.showCardBg !== false,
        showHeader: opts.showHeader !== false,
        cutMode: opts.cutMode || 'none', // 'none' | 'above' | 'below'
        lineWidth: Number(opts.lineWidth) || 2,
        labelSize: Number(opts.labelSize) || 13,
        sections: Array.isArray(opts.sections) ? opts.sections : [],
        vertexOffsets: (opts.vertexOffsets && typeof opts.vertexOffsets === 'object') ? { ...opts.vertexOffsets } : {},
    };
}

export function createGeo3dLayer(config = {}, opts = {}) {
    const cfg = defaultGeo3dConfig(config);
    const width = opts.width || 460;
    const height = opts.height || 440;
    return {
        id: `geo3d_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'geo3d',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width,
        height,
        rotation: 0,
        ...cfg,
    };
}

export function addGeo3dToBoard(canvasState, layer) {
    if (!canvasState || !layer) return null;
    canvasState.layers.push(layer);

    if (canvasState.spatialGrid) {
        const box = getBoundingBox(layer) || { x: layer.x, y: layer.y, width: layer.width, height: layer.height };
        const startCol = Math.floor(box.x / 500);
        const endCol = Math.floor((box.x + box.width) / 500);
        const startRow = Math.floor(box.y / 500);
        const endRow = Math.floor((box.y + box.height) / 500);
        for (let row = startRow; row <= endRow; row++) {
            for (let col = startCol; col <= endCol; col++) {
                const key = `${col}_${row}`;
                if (!canvasState.spatialGrid.has(key)) canvasState.spatialGrid.set(key, []);
                canvasState.spatialGrid.get(key).push(layer);
            }
        }
    }

    if (canvasState.tileManager) canvasState.tileManager.clear();
    if (canvasState.saveState) canvasState.saveState({ type: 'creation', before: [], after: cloneLayersForAction([layer]) });
    canvasState.selectedLayers = [layer];
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
    return layer;
}

function geo3dCacheKey(layer, theme) {
    return JSON.stringify({
        t: theme,
        w: Math.round(layer.width || 0),
        h: Math.round(layer.height || 0),
        shape: layer.shape,
        dims: layer.dims,
        useNumericDims: !!layer.useNumericDims,
        showDimLabels: layer.showDimLabels !== false,
        yaw: Math.round((layer.yaw || 0) * 1000),
        pitch: Math.round((layer.pitch || 0) * 1000),
        camZoom: Math.round((layer.camZoom || 1) * 100),
        perspective: layer.perspective,
        renderMode: layer.renderMode,
        showVertexLabels: layer.showVertexLabels,
        showSectionLabels: layer.showSectionLabels,
        showHiddenEdges: layer.showHiddenEdges,
        showAxes: layer.showAxes,
        showHeight: layer.showHeight,
        showDiagonals: layer.showDiagonals,
        showCardBg: layer.showCardBg,
        showHeader: layer.showHeader,
        cutMode: layer.cutMode,
        lineWidth: layer.lineWidth,
        labelSize: layer.labelSize,
        sections: layer.sections,
        vertexOffsets: layer.vertexOffsets || {},
    });
}

function renderGeo3dCardIntoCtx(ctx, w, h, layer, theme) {
    const dark = theme === 'dark';

    // Фон карточки (можно отключить для «прозрачного чертежа» прямо на клетках доски!)
    if (layer.showCardBg !== false) {
        ctx.save();
        ctx.fillStyle = dark ? '#1e293b' : '#ffffff';
        ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(0.5, 0.5, w - 1, h - 1, 14);
        } else {
            ctx.rect(0.5, 0.5, w - 1, h - 1);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    const headerH = layer.showHeader !== false ? 30 : 0;
    const result = renderGeo3dScene(ctx, w, h, layer, {
        theme,
        topOffset: headerH * 0.4,
    });

    // Заголовок и краткая сводка сечения
    if (layer.showHeader !== false) {
        const shapeMeta = GEO3D_SHAPES.find(s => s.id === layer.shape);
        const shapeName = shapeMeta ? shapeMeta.name : '3D-фигура';
        const activeSecs = (result.sections || []).filter(s => s.result && s.result.valid);

        ctx.save();
        ctx.font = '600 12px Inter, Arial, sans-serif';
        ctx.fillStyle = dark ? '#e2e8f0' : '#1e293b';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(shapeName, 14, 18);

        if (activeSecs.length > 0) {
            const first = activeSecs[0].result;
            const summary = activeSecs.length === 1
                ? (layer.useNumericDims && Number.isFinite(first.area)
                    ? `${first.typeName} · S=${first.area.toFixed(2)}`
                    : first.typeName)
                : `Сечений: ${activeSecs.length}`;
            ctx.font = '600 11px Inter, Arial, sans-serif';
            const badgeW = ctx.measureText(summary).width + 14;
            const bx = w - badgeW - 10;
            const by = 8;
            ctx.fillStyle = dark ? 'rgba(59, 130, 246, 0.22)' : 'rgba(59, 130, 246, 0.12)';
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(bx, by, badgeW, 20, 999);
            } else {
                ctx.rect(bx, by, badgeW, 20);
            }
            ctx.fill();
            ctx.fillStyle = dark ? '#93c5fd' : '#1d4ed8';
            ctx.textAlign = 'center';
            ctx.fillText(summary, bx + badgeW / 2, by + 10.5);
        }
        ctx.restore();
    }
}

function buildGeo3dCardCanvas(layer, theme, dpr = 1) {
    const w = Math.max(120, Math.round(layer.width || 460));
    const h = Math.max(120, Math.round(layer.height || 440));

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    renderGeo3dCardIntoCtx(ctx, w, h, layer, theme);
    return canvas;
}

export function drawGeo3dLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    const profile = getRenderProfile();
    const w = Math.max(120, layer.width || 460);
    const h = Math.max(120, layer.height || 440);

    // В высоком и сбалансированном качестве рисуем векторно прямо в контекст тайла/холста —
    // текст и рёбра остаются идеально чёткими при любом масштабе доски!
    if (profile.vectorWidgets) {
        ctx.save();
        ctx.translate(layer.x, layer.y);
        renderGeo3dCardIntoCtx(ctx, w, h, layer, theme);
        ctx.restore();
        return;
    }

    // В экономичном режиме (для слабых устройств) используем лёгкий 1x кэш
    const dpr = profile.widgetCacheDpr || 1;
    const key = `${dpr}_${geo3dCacheKey(layer, theme)}`;
    if (!layer._geo3dCache || layer._geo3dCache.key !== key) {
        layer._geo3dCache = {
            key,
            canvas: buildGeo3dCardCanvas(layer, theme, dpr),
        };
    }
    ctx.drawImage(layer._geo3dCache.canvas, layer.x, layer.y, layer.width, layer.height);
}

export function buildGeo3dInfoHtml(layer) {
    const shapeMeta = GEO3D_SHAPES.find(s => s.id === layer.shape) || GEO3D_SHAPES[0];
    const useNum = !!layer.useNumericDims;
    const mesh = buildSolidGeometry(layer.shape || 'cube', layer.dims || {}, useNum, layer.vertexOffsets || null);
    const fmt = (v) => (Number.isInteger(v) ? String(v) : Number(v).toFixed(2).replace(/\.?0+$/, ''));

    const d = layer.dims || {};
    const a = Math.max(0.5, Number(d.a) || 4);
    const b = Math.max(0.5, Number(d.b) || 3);
    const h = Math.max(0.5, Number(d.h) || 4);
    const r = Math.max(0.4, Number(d.r) || 2);
    const r2 = Math.max(0.2, Math.min(r * 0.95, Number(d.r2) || (r * 0.55)));

    const lines = [];
    lines.push(`<div><b>${shapeMeta.name}</b></div>`);

    // Размеры и характеристики фигуры (если включён числовой режим)
    if (useNum) {
        const dimNames = { a: 'a', b: 'b', h: 'h', r: 'R', r2: 'r' };
        const dimVals = { a, b, h, r, r2 };
        const dimParts = (shapeMeta.dims || []).map(k => `${dimNames[k]} = ${fmt(dimVals[k])}`);
        if (dimParts.length) {
            lines.push(`<div>Размеры: ${dimParts.join(', ')}</div>`);
        }

        // Объём и площадь поверхности
        let vol = null, surf = null, extra = '';
        const regArea = (n, side) => (n * side * side) / (4 * Math.tan(Math.PI / n));
        const regInrad = (n, side) => side / (2 * Math.tan(Math.PI / n));
        const sh = layer.shape;

        if (sh === 'cube') {
            vol = a ** 3;
            surf = 6 * a * a;
            extra = `, d = ${fmt(a * Math.sqrt(3))}`;
        } else if (sh === 'box') {
            vol = a * b * h;
            surf = 2 * (a * b + a * h + b * h);
            extra = `, d = ${fmt(Math.hypot(a, b, h))}`;
        } else if (sh === 'prism3' || sh === 'prism5' || sh === 'prism6') {
            const n = sh === 'prism3' ? 3 : (sh === 'prism5' ? 5 : 6);
            const sb = regArea(n, a);
            vol = sb * h;
            surf = 2 * sb + n * a * h;
        } else if (sh === 'tetrahedron' || sh === 'pyramid4' || sh === 'pyramid6') {
            const n = sh === 'tetrahedron' ? 3 : (sh === 'pyramid4' ? 4 : 6);
            const sb = regArea(n, a);
            const apothem = Math.hypot(h, regInrad(n, a));
            vol = (sb * h) / 3;
            surf = sb + 0.5 * n * a * apothem;
        } else if (sh === 'frustum3' || sh === 'frustum4') {
            const n = sh === 'frustum3' ? 3 : 4;
            const topSide = Math.min(a * 0.9, b);
            const s1 = regArea(n, a);
            const s2 = regArea(n, topSide);
            const apothem = Math.hypot(h, regInrad(n, a) - regInrad(n, topSide));
            vol = (h / 3) * (s1 + s2 + Math.sqrt(s1 * s2));
            surf = s1 + s2 + 0.5 * n * (a + topSide) * apothem;
        } else if (sh === 'octahedron') {
            vol = (a * a * h) / 3;
            const ap = Math.hypot(h / 2, a / 2);
            surf = 4 * a * ap;
        } else if (sh === 'cylinder') {
            vol = Math.PI * r * r * h;
            surf = 2 * Math.PI * r * (r + h);
        } else if (sh === 'cone') {
            const l = Math.hypot(r, h);
            vol = (Math.PI * r * r * h) / 3;
            surf = Math.PI * r * (r + l);
            extra = `, l = ${fmt(l)}`;
        } else if (sh === 'frustum_cone') {
            const l = Math.hypot(r - r2, h);
            vol = (Math.PI * h / 3) * (r * r + r * r2 + r2 * r2);
            surf = Math.PI * (r * r + r2 * r2 + (r + r2) * l);
            extra = `, l = ${fmt(l)}`;
        } else if (sh === 'sphere') {
            vol = (4 / 3) * Math.PI * r ** 3;
            surf = 4 * Math.PI * r * r;
        }

        if (vol !== null && surf !== null) {
            lines.push(`<div>V = ${fmt(vol)}, S<sub>полн</sub> = ${fmt(surf)}${extra}</div>`);
        }
    } else if (!mesh.isCurved) {
        const vLabels = mesh.vertices.map(v => v.label).filter(Boolean);
        if (vLabels.length) {
            lines.push(`<div>Вершины: ${vLabels.join(', ')}</div>`);
        }
    }

    // Данные по всем видимым валидным сечениям
    const validSections = (layer.sections || [])
        .map((sec, i) => ({ sec, i, res: computeSection(mesh, sec) }))
        .filter(item => item.sec && item.sec.visible !== false && item.res && item.res.valid);

    validSections.forEach(({ res }, k) => {
        const titlePrefix = validSections.length > 1 ? `Сечение ${k + 1}` : 'Сечение';
        lines.push(`<div><b>${titlePrefix}:</b> ${res.typeName}</div>`);

        if (!res.isCurvedSection && Array.isArray(res.points) && res.points.length > 0) {
            const ptDesc = res.points.map(p =>
                p.isVertex
                    ? `${p.label} (вершина)`
                    : (p.edgeLabel ? `${p.label} ∈ ${p.edgeLabel} (${p.ratioText})` : p.label)
            );
            lines.push(`<div>Точки: ${ptDesc.join(', ')}</div>`);

            if (useNum) {
                const sideDesc = res.points.map((p, idx) => {
                    const next = res.points[(idx + 1) % res.points.length];
                    return `${p.label}${next.label} = ${fmt(vDist(p.pos, next.pos))}`;
                });
                lines.push(`<div>Стороны: ${sideDesc.join(', ')}</div>`);
            }
        }

        if (useNum && Number.isFinite(res.area) && Number.isFinite(res.perimeter)) {
            lines.push(`<div>P<sub>сеч</sub> = ${fmt(res.perimeter)}, S<sub>сеч</sub> = ${fmt(res.area)}</div>`);
        }
    });

    if (validSections.length === 0) {
        lines.push(`<div>Сечения не заданы</div>`);
    }

    return lines.join('');
}

export async function exportGeo3dInfoToBoard(canvasState, layer) {
    if (!canvasState || !layer) return null;
    const isDark = typeof document !== 'undefined' && document.body.classList.contains('dark-theme');
    const content = buildGeo3dInfoHtml(layer);

    const textLayer = {
        type: 'text',
        id: `geo3d_info_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        x: Math.round(layer.x),
        y: Math.round(layer.y + (layer.height || 440) + 14),
        width: Math.max(440, Math.round(layer.width || 460)),
        height: 120,
        content,
        color: isDark ? '#e2e8f0' : '#0f172a',
        fontSize: 18,
        fontFamily: "'Roboto', sans-serif",
        align: 'left',
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
        rotation: 0,
        pivot: { x: 0, y: 0 },
    };

    try {
        const img = await createTextImage(textLayer);
        if (img) textLayer.cachedImage = img;
    } catch (e) {
        console.warn('Не удалось предварительно отрендерить текст сводки 3D:', e);
    }

    canvasState.layers.push(textLayer);

    if (canvasState.spatialGrid) {
        const box = getBoundingBox(textLayer) || { x: textLayer.x, y: textLayer.y, width: textLayer.width, height: textLayer.height };
        const startCol = Math.floor(box.x / 500);
        const endCol = Math.floor((box.x + box.width) / 500);
        const startRow = Math.floor(box.y / 500);
        const endRow = Math.floor((box.y + box.height) / 500);
        for (let row = startRow; row <= endRow; row++) {
            for (let col = startCol; col <= endCol; col++) {
                const key = `${col}_${row}`;
                if (!canvasState.spatialGrid.has(key)) canvasState.spatialGrid.set(key, []);
                canvasState.spatialGrid.get(key).push(textLayer);
            }
        }
    }

    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(textLayer, canvasState);
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'creation', before: [], after: cloneLayersForAction([textLayer]) });
    }
    canvasState.selectedLayers = [textLayer];
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
    return textLayer;
}

export function openGeo3dEditor(canvasState, layer = null, opts = {}) {
    if (!canvasState) return;
    import('./geo3dDialog.js?v=1.4.20').then(({ openGeo3dDialog }) => {
        openGeo3dDialog(layer, (fields) => {
            if (!layer) {
                const target = createGeo3dLayer(fields, {
                    x: opts.x !== undefined ? opts.x : 0,
                    y: opts.y !== undefined ? opts.y : 0,
                });
                addGeo3dToBoard(canvasState, target);
                return;
            }

            const before = cloneLayersForAction([layer]);
            Object.assign(layer, fields);
            layer._geo3dCache = null;

            if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
            const after = cloneLayersForAction([layer]);
            if (canvasState.saveState) canvasState.saveState({ type: 'update', before, after });
            if (canvasState.redraw) canvasState.redraw();
        });
    }).catch((err) => {
        console.error('Не удалось открыть 3D-редактор геометрии:', err);
    });
}
// --- END OF FILE js/geo3dLayer.js ---
