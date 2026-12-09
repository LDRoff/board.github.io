// --- START OF FILE js/graphLayer.js ---
// Интерактивный конструктор графов для уроков информатики (ЕГЭ №1, №13, ОГЭ №4, алгоритмы):
// ориентированный и неориентированный граф, веса рёбер, авто-подсчёт количества путей (DAG с обязательной/исключённой вершиной),
// кратчайший путь (алгоритм Дейкстры), отображение степеней вершин, перетаскивание вершин и экспорт сводки на доску.

import { cloneLayersForAction, createTextImage } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

const RU_LABELS = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З', 'И', 'К', 'Л', 'М', 'Н', 'П', 'Р', 'С', 'Т', 'У'];

export const GRAPH_PRESETS = [
    {
        id: 'ege13',
        name: 'ЕГЭ №13: подсчёт путей (А→К)',
        directed: true,
        weighted: false,
        analysisMode: 'paths', // 'none' | 'paths' | 'dijkstra'
        showDegrees: false,
        startId: 'v0',
        endId: 'v7',
        mustPassId: '',
        avoidId: '',
        nodes: [
            { id: 'v0', label: 'А', x: 0.10, y: 0.50 },
            { id: 'v1', label: 'Б', x: 0.30, y: 0.22 },
            { id: 'v2', label: 'В', x: 0.30, y: 0.52 },
            { id: 'v3', label: 'Г', x: 0.30, y: 0.80 },
            { id: 'v4', label: 'Д', x: 0.56, y: 0.24 },
            { id: 'v5', label: 'Е', x: 0.56, y: 0.54 },
            { id: 'v6', label: 'Ж', x: 0.56, y: 0.80 },
            { id: 'v7', label: 'К', x: 0.86, y: 0.50 },
        ],
        edges: [
            { from: 'v0', to: 'v1', weight: 1 },
            { from: 'v0', to: 'v2', weight: 1 },
            { from: 'v0', to: 'v3', weight: 1 },
            { from: 'v1', to: 'v2', weight: 1 },
            { from: 'v1', to: 'v4', weight: 1 },
            { from: 'v2', to: 'v4', weight: 1 },
            { from: 'v2', to: 'v5', weight: 1 },
            { from: 'v3', to: 'v2', weight: 1 },
            { from: 'v3', to: 'v6', weight: 1 },
            { from: 'v4', to: 'v7', weight: 1 },
            { from: 'v5', to: 'v4', weight: 1 },
            { from: 'v5', to: 'v7', weight: 1 },
            { from: 'v6', to: 'v5', weight: 1 },
            { from: 'v6', to: 'v7', weight: 1 },
        ],
    },
    {
        id: 'dijkstra',
        name: 'ОГЭ №4 / ЕГЭ №1: веса + Дейкстра',
        directed: false,
        weighted: true,
        analysisMode: 'dijkstra',
        showDegrees: true,
        startId: 'v0',
        endId: 'v5',
        mustPassId: '',
        avoidId: '',
        nodes: [
            { id: 'v0', label: 'А', x: 0.12, y: 0.50 },
            { id: 'v1', label: 'Б', x: 0.36, y: 0.20 },
            { id: 'v2', label: 'В', x: 0.38, y: 0.80 },
            { id: 'v3', label: 'Г', x: 0.64, y: 0.24 },
            { id: 'v4', label: 'Д', x: 0.64, y: 0.78 },
            { id: 'v5', label: 'Е', x: 0.88, y: 0.50 },
        ],
        edges: [
            { from: 'v0', to: 'v1', weight: 4 },
            { from: 'v0', to: 'v2', weight: 2 },
            { from: 'v1', to: 'v2', weight: 1 },
            { from: 'v1', to: 'v3', weight: 5 },
            { from: 'v2', to: 'v3', weight: 8 },
            { from: 'v2', to: 'v4', weight: 6 },
            { from: 'v3', to: 'v4', weight: 2 },
            { from: 'v3', to: 'v5', weight: 3 },
            { from: 'v4', to: 'v5', weight: 4 },
        ],
    },
    {
        id: 'tree',
        name: 'Двоичное дерево (коды / Фано)',
        directed: true,
        weighted: true,
        analysisMode: 'none',
        showDegrees: false,
        startId: 'v0',
        endId: '',
        mustPassId: '',
        avoidId: '',
        nodes: [
            { id: 'v0', label: '●', x: 0.50, y: 0.14 },
            { id: 'v1', label: '0', x: 0.26, y: 0.44 },
            { id: 'v2', label: '1', x: 0.74, y: 0.44 },
            { id: 'v3', label: 'А', x: 0.14, y: 0.78 },
            { id: 'v4', label: 'Б', x: 0.38, y: 0.78 },
            { id: 'v5', label: 'В', x: 0.62, y: 0.78 },
            { id: 'v6', label: 'Г', x: 0.86, y: 0.78 },
        ],
        edges: [
            { from: 'v0', to: 'v1', weight: 0 },
            { from: 'v0', to: 'v2', weight: 1 },
            { from: 'v1', to: 'v3', weight: 0 },
            { from: 'v1', to: 'v4', weight: 1 },
            { from: 'v2', to: 'v5', weight: 0 },
            { from: 'v2', to: 'v6', weight: 1 },
        ],
    },
    {
        id: 'empty',
        name: 'Чистый граф (3 вершины)',
        directed: false,
        weighted: false,
        analysisMode: 'none',
        showDegrees: false,
        startId: 'v0',
        endId: 'v2',
        mustPassId: '',
        avoidId: '',
        nodes: [
            { id: 'v0', label: 'А', x: 0.22, y: 0.62 },
            { id: 'v1', label: 'Б', x: 0.50, y: 0.26 },
            { id: 'v2', label: 'В', x: 0.78, y: 0.62 },
        ],
        edges: [
            { from: 'v0', to: 'v1', weight: 1 },
            { from: 'v1', to: 'v2', weight: 1 },
        ],
    },
];

// --- Алгоритмы на графе ---

// 1. Степени вершин (для ЕГЭ №1)
export function computeNodeDegrees(layer) {
    const deg = {};
    (layer.nodes || []).forEach(n => { deg[n.id] = 0; });
    (layer.edges || []).forEach(e => {
        if (deg[e.from] !== undefined) deg[e.from]++;
        if (deg[e.to] !== undefined) deg[e.to]++;
    });
    return deg;
}

// 2. Подсчёт числа путей в ориентированном ациклическом графе (ЕГЭ №13),
// с поддержкой обязательной вершины mustPassId и исключённой вершины avoidId!
function countDagWaysFrom(nodes, edges, startId, avoidId) {
    const validIds = new Set(nodes.map(n => n.id).filter(id => id !== avoidId));
    if (!validIds.has(startId)) return { counts: {}, hasCycle: false };

    const adj = {};
    const inDeg = {};
    validIds.forEach(id => { adj[id] = []; inDeg[id] = 0; });

    edges.forEach(e => {
        if (!validIds.has(e.from) || !validIds.has(e.to)) return;
        adj[e.from].push(e.to);
        inDeg[e.to]++;
    });

    // Топологическая сортировка (алгоритм Кана)
    const queue = [];
    validIds.forEach(id => { if (inDeg[id] === 0) queue.push(id); });
    const order = [];
    while (queue.length) {
        const u = queue.shift();
        order.push(u);
        for (const v of adj[u]) {
            inDeg[v]--;
            if (inDeg[v] === 0) queue.push(v);
        }
    }

    if (order.length < validIds.size) {
        return { counts: {}, hasCycle: true };
    }

    const counts = {};
    validIds.forEach(id => { counts[id] = 0; });
    counts[startId] = 1;
    for (const u of order) {
        if (!counts[u]) continue;
        for (const v of adj[u]) {
            counts[v] += counts[u];
        }
    }
    return { counts, hasCycle: false };
}

export function computeGraphPaths(layer) {
    const nodes = layer.nodes || [];
    const edges = layer.edges || [];
    const startId = layer.startId;
    const endId = layer.endId;
    const mustId = layer.mustPassId || '';
    const avoidId = layer.avoidId || '';

    if (!layer.directed) {
        return { valid: false, reason: 'not-directed', counts: {}, total: 0 };
    }
    if (!startId || !nodes.some(n => n.id === startId)) {
        return { valid: false, reason: 'no-start', counts: {}, total: 0 };
    }

    const fromStart = countDagWaysFrom(nodes, edges, startId, avoidId);
    if (fromStart.hasCycle) {
        return { valid: false, reason: 'cycle', counts: {}, total: 0 };
    }

    // Без обязательной вершины: показываем число путей из startId в каждую вершину!
    if (!mustId || mustId === startId || mustId === endId) {
        const total = endId && fromStart.counts[endId] !== undefined ? fromStart.counts[endId] : 0;
        return { valid: true, counts: fromStart.counts, total, hasCycle: false };
    }

    // С обязательной вершиной mustId: число путей start -> must -> v = ways(start -> must) * ways(must -> v)
    if (mustId === avoidId) {
        return { valid: true, counts: {}, total: 0, hasCycle: false };
    }
    const waysToMust = fromStart.counts[mustId] || 0;
    const fromMust = countDagWaysFrom(nodes, edges, mustId, avoidId);
    const combined = {};
    nodes.forEach(n => {
        if (n.id === avoidId) { combined[n.id] = 0; return; }
        if (n.id === mustId) { combined[n.id] = waysToMust; return; }
        const afterMust = fromMust.counts[n.id] || 0;
        combined[n.id] = afterMust > 0 ? waysToMust * afterMust : (fromStart.counts[n.id] || 0);
    });
    const total = endId ? waysToMust * (fromMust.counts[endId] || 0) : waysToMust;
    return { valid: true, counts: combined, total, hasCycle: false, mustPassUsed: true };
}

// 3. Алгоритм Дейкстры (кратчайший путь, для ОГЭ №4 / ЕГЭ №1)
export function computeDijkstra(layer) {
    const nodes = layer.nodes || [];
    const edges = layer.edges || [];
    const startId = layer.startId;
    const endId = layer.endId;
    const avoidId = layer.avoidId || '';

    if (!startId || !endId || startId === avoidId || endId === avoidId) {
        return { found: false, dist: Infinity, path: [], edgeKeys: new Set() };
    }

    const adj = {};
    nodes.forEach(n => { if (n.id !== avoidId) adj[n.id] = []; });
    edges.forEach(e => {
        if (!adj[e.from] || !adj[e.to]) return;
        const w = Math.max(0, Number(e.weight) || 0);
        adj[e.from].push({ to: e.to, w });
        if (!layer.directed) {
            adj[e.to].push({ to: e.from, w });
        }
    });

    const dist = {};
    const prev = {};
    const visited = new Set();
    Object.keys(adj).forEach(id => { dist[id] = Infinity; });
    if (dist[startId] === undefined) return { found: false, dist: Infinity, path: [], edgeKeys: new Set() };
    dist[startId] = 0;

    while (true) {
        let u = null;
        let bestD = Infinity;
        for (const id of Object.keys(adj)) {
            if (!visited.has(id) && dist[id] < bestD) {
                bestD = dist[id];
                u = id;
            }
        }
        if (u === null || u === endId) break;
        visited.add(u);
        for (const nb of adj[u]) {
            if (visited.has(nb.to)) continue;
            const nd = dist[u] + nb.w;
            if (nd < dist[nb.to]) {
                dist[nb.to] = nd;
                prev[nb.to] = u;
            }
        }
    }

    if (!Number.isFinite(dist[endId])) {
        return { found: false, dist: Infinity, path: [], edgeKeys: new Set() };
    }

    const path = [];
    let cur = endId;
    while (cur) {
        path.unshift(cur);
        cur = prev[cur];
    }
    const edgeKeys = new Set();
    for (let i = 0; i < path.length - 1; i++) {
        edgeKeys.add(`${path[i]}->${path[i + 1]}`);
        if (!layer.directed) edgeKeys.add(`${path[i + 1]}->${path[i]}`);
    }
    return { found: true, dist: dist[endId], path, edgeKeys };
}

export function formatGraphSummary(layer) {
    const byId = {};
    (layer.nodes || []).forEach(n => { byId[n.id] = n.label; });
    const sLbl = byId[layer.startId] || '?';
    const eLbl = byId[layer.endId] || '?';

    if (layer.analysisMode === 'paths') {
        const res = computeGraphPaths(layer);
        if (!res.valid) {
            if (res.reason === 'cycle') return 'В графе есть цикл — число путей бесконечно';
            if (res.reason === 'not-directed') return 'Включите «Ориентированный» для подсчёта путей';
            return 'Выберите начальную и конечную вершины';
        }
        const extras = [];
        if (layer.mustPassId && byId[layer.mustPassId]) extras.push(`через ${byId[layer.mustPassId]}`);
        if (layer.avoidId && byId[layer.avoidId]) extras.push(`без ${byId[layer.avoidId]}`);
        const cond = extras.length ? ` (${extras.join(', ')})` : '';
        return `Путей ${sLbl} → ${eLbl}${cond}: ${res.total}`;
    }

    if (layer.analysisMode === 'dijkstra') {
        const res = computeDijkstra(layer);
        if (!res.found) return `Нет пути из ${sLbl} в ${eLbl}`;
        const chain = res.path.map(id => byId[id] || id).join(' → ');
        return `Кратчайший путь: ${chain} (длина ${res.dist})`;
    }

    return `Вершин: ${(layer.nodes || []).length}, рёбер: ${(layer.edges || []).length}`;
}

export function createGraphLayer(opts = {}) {
    const preset = GRAPH_PRESETS.find(p => p.id === opts.presetId) || GRAPH_PRESETS[0];
    const width = opts.width || 560;
    const height = opts.height || 360;
    return {
        id: `graph_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'graph',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width,
        height,
        rotation: 0,
        directed: opts.directed !== undefined ? !!opts.directed : preset.directed,
        weighted: opts.weighted !== undefined ? !!opts.weighted : preset.weighted,
        analysisMode: opts.analysisMode ?? preset.analysisMode ?? 'paths',
        showDegrees: opts.showDegrees !== undefined ? !!opts.showDegrees : preset.showDegrees,
        transparentBg: !!opts.transparentBg,
        startId: opts.startId ?? preset.startId ?? '',
        endId: opts.endId ?? preset.endId ?? '',
        mustPassId: opts.mustPassId ?? preset.mustPassId ?? '',
        avoidId: opts.avoidId ?? preset.avoidId ?? '',
        nodes: (opts.nodes || preset.nodes).map(n => ({ ...n })),
        edges: (opts.edges || preset.edges).map(e => ({ ...e })),
    };
}

export function addGraphToBoard(canvasState, layer) {
    if (!canvasState || !layer) return null;
    canvasState.layers.push(layer);

    if (canvasState.spatialGrid) {
        const box = getBoundingBox(layer) || { x: layer.x, y: layer.y, width: layer.width, height: layer.height };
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

// Чистая векторная отрисовка графа прямо на холсте (и в интерактивном превью редактора)
export function drawGraphLayer(ctx, layer, theme = 'light', opts = {}) {
    if (!layer) return;
    const dark = theme === 'dark';
    const x = opts.local ? 0 : layer.x;
    const y = opts.local ? 0 : layer.y;
    const w = Math.max(200, opts.width || layer.width || 560);
    const h = Math.max(150, opts.height || layer.height || 360);
    const scale = Math.max(0.5, Math.min(1.5, Math.min(w / 560, h / 360)));

    const showFooter = layer.analysisMode !== 'none' && !opts.hideFooter;
    const footerH = showFooter ? Math.max(24, 32 * scale) : 0;
    const padX = 28 * scale;
    const padY = 24 * scale;
    const areaW = Math.max(80, w - padX * 2);
    const areaH = Math.max(60, h - footerH - padY * 2);

    const nodes = layer.nodes || [];
    const edges = layer.edges || [];
    const nodePos = {};
    nodes.forEach(n => {
        nodePos[n.id] = {
            sx: x + padX + (Number(n.x) || 0.5) * areaW,
            sy: y + padY + (Number(n.y) || 0.5) * areaH,
        };
    });

    const pathsRes = layer.analysisMode === 'paths' ? computeGraphPaths(layer) : null;
    const dijkstraRes = layer.analysisMode === 'dijkstra' ? computeDijkstra(layer) : null;
    const degrees = layer.showDegrees ? computeNodeDegrees(layer) : null;

    ctx.save();

    if (!layer.transparentBg && !opts.local) {
        drawRoundedRect(ctx, x, y, w, h, Math.min(16, 16 * scale));
        ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.94)' : 'rgba(255, 255, 255, 0.96)';
        ctx.fill();
        ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.3)' : 'rgba(15, 23, 42, 0.14)';
        ctx.lineWidth = 1.2 * scale;
        ctx.stroke();
    }

    const nodeR = Math.max(12, 18 * scale);

    // 1) Рёбра
    const edgeSet = new Set(edges.map(e => `${e.from}->${e.to}`));
    edges.forEach((e, idx) => {
        const p1 = nodePos[e.from];
        const p2 = nodePos[e.to];
        if (!p1 || !p2) return;

        const isAvoided = layer.avoidId && (e.from === layer.avoidId || e.to === layer.avoidId);
        const isOnShortest = !!(dijkstraRes && dijkstraRes.found && dijkstraRes.edgeKeys.has(`${e.from}->${e.to}`));
        const isSelEdge = opts.selectedEdgeIdx === idx;
        const hasReverse = layer.directed && edgeSet.has(`${e.to}->${e.from}`);

        const dx = p2.sx - p1.sx;
        const dy = p2.sy - p1.sy;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;

        const startX = p1.sx + ux * (nodeR + 2);
        const startY = p1.sy + uy * (nodeR + 2);
        const endX = p2.sx - ux * (nodeR + (layer.directed ? 5 : 2));
        const endY = p2.sy - uy * (nodeR + (layer.directed ? 5 : 2));

        // Если есть встречное ребро в орграфе — слегка изгибаем дугу
        const curveOff = hasReverse ? 18 * scale : 0;
        const midX = (startX + endX) / 2 - uy * curveOff;
        const midY = (startY + endY) / 2 + ux * curveOff;

        ctx.save();
        ctx.globalAlpha = isAvoided ? 0.22 : 1;
        ctx.strokeStyle = isSelEdge
            ? '#f59e0b'
            : isOnShortest
                ? (dark ? '#34d399' : '#059669')
                : (dark ? '#94a3b8' : '#475569');
        ctx.lineWidth = isOnShortest || isSelEdge ? Math.max(2.5, 3.6 * scale) : Math.max(1.4, 2.1 * scale);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        if (curveOff) ctx.quadraticCurveTo(midX, midY, endX, endY);
        else ctx.lineTo(endX, endY);
        ctx.stroke();

        // Стрелка для ориентированного графа
        if (layer.directed) {
            const tx = curveOff ? endX - midX : dx;
            const ty = curveOff ? endY - midY : dy;
            const tl = Math.hypot(tx, ty) || 1;
            const aux = tx / tl;
            const auy = ty / tl;
            const arrLen = Math.max(8, 11 * scale);
            const arrW = Math.max(4, 5.2 * scale);
            ctx.fillStyle = ctx.strokeStyle;
            ctx.beginPath();
            ctx.moveTo(endX + aux * 3, endY + auy * 3);
            ctx.lineTo(endX - aux * arrLen - auy * arrW, endY - auy * arrLen + aux * arrW);
            ctx.lineTo(endX - aux * arrLen + auy * arrW, endY - auy * arrLen - aux * arrW);
            ctx.closePath();
            ctx.fill();
        }

        // Подпись веса ребра
        if (layer.weighted) {
            const wTxt = String(e.weight ?? 1);
            const lx = curveOff ? (startX + 2 * midX + endX) / 4 : (startX + endX) / 2;
            const ly = curveOff ? (startY + 2 * midY + endY) / 4 : (startY + endY) / 2;
            const fs = Math.max(9.5, Math.round(12 * scale));
            ctx.font = `700 ${fs}px Inter, Roboto, sans-serif`;
            const tw = ctx.measureText(wTxt).width + 9 * scale;
            const th = fs + 5 * scale;
            drawRoundedRect(ctx, lx - tw / 2, ly - th / 2, tw, th, 6 * scale);
            ctx.fillStyle = isOnShortest
                ? (dark ? '#065f46' : '#d1fae5')
                : (dark ? '#1e293b' : '#ffffff');
            ctx.fill();
            ctx.strokeStyle = isOnShortest
                ? (dark ? '#34d399' : '#059669')
                : (dark ? 'rgba(148,163,184,0.35)' : 'rgba(15,23,42,0.16)');
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = isOnShortest
                ? (dark ? '#6ee7b7' : '#047857')
                : (dark ? '#e2e8f0' : '#0f172a');
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(wTxt, lx, ly + 0.5);
        }
        ctx.restore();
    });

    // 2) Вершины + бейджи количества путей (ЕГЭ №13) и степеней (ЕГЭ №1)
    nodes.forEach(n => {
        const p = nodePos[n.id];
        if (!p) return;
        const isStart = n.id === layer.startId && layer.analysisMode !== 'none';
        const isEnd = n.id === layer.endId && layer.analysisMode !== 'none';
        const isMust = n.id === layer.mustPassId && layer.analysisMode === 'paths';
        const isAvoid = n.id === layer.avoidId && layer.analysisMode !== 'none';
        const isSel = opts.selectedNodeId === n.id;
        const isEdgeSrc = opts.edgeFromId === n.id;
        const isOnShortest = !!(dijkstraRes && dijkstraRes.found && dijkstraRes.path.includes(n.id));

        ctx.save();
        if (isSel || isEdgeSrc) {
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, nodeR + 5 * scale, 0, Math.PI * 2);
            ctx.fillStyle = isEdgeSrc ? 'rgba(245, 158, 11, 0.25)' : 'rgba(99, 102, 241, 0.22)';
            ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(p.sx, p.sy, nodeR, 0, Math.PI * 2);
        if (isAvoid) {
            ctx.fillStyle = dark ? 'rgba(239, 68, 68, 0.2)' : '#fee2e2';
            ctx.strokeStyle = '#ef4444';
        } else if (isStart) {
            ctx.fillStyle = '#4f46e5';
            ctx.strokeStyle = dark ? '#c7d2fe' : '#312e81';
        } else if (isEnd) {
            ctx.fillStyle = '#059669';
            ctx.strokeStyle = dark ? '#a7f3d0' : '#065f46';
        } else if (isMust) {
            ctx.fillStyle = '#d97706';
            ctx.strokeStyle = '#fef3c7';
        } else if (isOnShortest) {
            ctx.fillStyle = dark ? '#065f46' : '#ecfdf5';
            ctx.strokeStyle = '#10b981';
        } else {
            ctx.fillStyle = dark ? '#1e293b' : '#ffffff';
            ctx.strokeStyle = dark ? '#818cf8' : '#4f46e5';
        }
        ctx.lineWidth = Math.max(1.8, 2.5 * scale);
        ctx.fill();
        ctx.stroke();

        // Подпись вершины
        const lblFs = Math.max(10, Math.round(14 * scale));
        ctx.font = `700 ${lblFs}px Inter, Roboto, sans-serif`;
        ctx.fillStyle = (isStart || isEnd || isMust)
            ? '#ffffff'
            : (isAvoid ? '#dc2626' : (dark ? '#f1f5f9' : '#1e293b'));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.label || '', p.sx, p.sy + 0.5);

        // Зачёркивание исключённой вершины
        if (isAvoid) {
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2 * scale;
            ctx.beginPath();
            ctx.moveTo(p.sx - nodeR * 0.72, p.sy - nodeR * 0.72);
            ctx.lineTo(p.sx + nodeR * 0.72, p.sy + nodeR * 0.72);
            ctx.stroke();
        }

        // Бейдж числа путей (ЕГЭ №13) в правом верхнем углу вершины
        if (pathsRes && pathsRes.valid && !isAvoid && pathsRes.counts[n.id] !== undefined) {
            const cntTxt = String(pathsRes.counts[n.id]);
            const bfs = Math.max(9, Math.round(11 * scale));
            ctx.font = `800 ${bfs}px JetBrains Mono, Consolas, monospace`;
            const bw = Math.max(18 * scale, ctx.measureText(cntTxt).width + 8 * scale);
            const bh = bfs + 5 * scale;
            const bx = p.sx + nodeR * 0.75;
            const by = p.sy - nodeR * 0.92;
            drawRoundedRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, 999);
            ctx.fillStyle = isEnd ? '#059669' : '#4f46e5';
            ctx.fill();
            ctx.strokeStyle = dark ? '#1e293b' : '#ffffff';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.fillText(cntTxt, bx, by + 0.5);
        }

        // Бейдж степени вершины (ЕГЭ №1) снизу-справа
        if (degrees && degrees[n.id] !== undefined) {
            const dTxt = `d=${degrees[n.id]}`;
            const dfs = Math.max(8, Math.round(9.5 * scale));
            ctx.font = `700 ${dfs}px Inter, sans-serif`;
            const bw = ctx.measureText(dTxt).width + 6 * scale;
            const bh = dfs + 4 * scale;
            const bx = p.sx + nodeR * 0.88;
            const by = p.sy + nodeR * 0.85;
            drawRoundedRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, 5 * scale);
            ctx.fillStyle = dark ? 'rgba(51, 65, 85, 0.94)' : 'rgba(241, 245, 249, 0.96)';
            ctx.fill();
            ctx.fillStyle = dark ? '#cbd5e1' : '#475569';
            ctx.fillText(dTxt, bx, by + 0.5);
        }
        ctx.restore();
    });

    // 3) Итоговая сводка внизу карточки
    if (showFooter) {
        const summary = formatGraphSummary(layer);
        let fs = Math.max(10, Math.round(13.5 * scale));
        ctx.font = `700 ${fs}px Inter, Roboto, sans-serif`;
        while (fs > 8.5 && ctx.measureText(summary).width > w - 24 * scale) {
            fs -= 0.5;
            ctx.font = `700 ${fs}px Inter, Roboto, sans-serif`;
        }
        ctx.fillStyle = layer.analysisMode === 'dijkstra'
            ? (dark ? '#6ee7b7' : '#047857')
            : (dark ? '#c4b5fd' : '#4338ca');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(summary, x + w / 2, y + h - footerH / 2 - 2 * scale);
    }

    ctx.restore();
    return { nodePos, nodeR };
}

// Экспорт результата расчёта графа на доску текстовым слоем
export async function exportGraphSummaryToBoard(canvasState, layer) {
    if (!canvasState || !layer) return;
    const text = formatGraphSummary(layer);
    const isDark = document.body.classList.contains('dark-theme');
    const textLayer = {
        type: 'text',
        id: `graphans_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        x: Math.round(layer.x + 12),
        y: Math.round(layer.y + (layer.height || 360) + 12),
        width: Math.max(260, text.length * 13 + 36),
        height: 46,
        content: `<div>${text.replace(/</g, '&lt;')}</div>`,
        color: isDark ? '#c4b5fd' : '#3730a3',
        fontSize: 21,
        fontFamily: "'Roboto', sans-serif",
        align: 'left',
        fontWeight: 'bold',
        fontStyle: 'normal',
        textDecoration: 'none',
        rotation: 0,
        pivot: { x: 0, y: 0 },
    };

    try {
        const img = await createTextImage(textLayer);
        if (img) textLayer.cachedImage = img;
    } catch (_) {}

    canvasState.layers.push(textLayer);
    if (canvasState.spatialGrid) {
        const box = getBoundingBox(textLayer) || textLayer;
        const sc = Math.floor(box.x / 500), ec = Math.floor((box.x + box.width) / 500);
        const sr = Math.floor(box.y / 500), er = Math.floor((box.y + box.height) / 500);
        for (let r = sr; r <= er; r++) {
            for (let c = sc; c <= ec; c++) {
                const key = `${c}_${r}`;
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
}

// --- Интерактивный редактор графа ---
let activeGraphModal = null;

export function openGraphEditor(canvasState, existingLayer = null, opts = {}) {
    if (!canvasState) return;
    if (activeGraphModal) { activeGraphModal.remove(); activeGraphModal = null; }

    const isNew = !existingLayer;
    const before = existingLayer ? cloneLayersForAction([existingLayer]) : null;
    const draft = existingLayer
        ? JSON.parse(JSON.stringify(existingLayer))
        : createGraphLayer({ presetId: 'ege13', x: opts.x || 0, y: opts.y || 0 });

    let toolMode = 'move'; // 'move' | 'addNode' | 'addEdge' | 'delete'
    let selectedNodeId = null;
    let selectedEdgeIdx = -1;
    let edgeFromId = null;
    let draggingNode = null;
    let lastDraw = null;

    const overlay = document.createElement('div');
    overlay.className = 'lt-tpl-overlay lt-graph-overlay';
    overlay.innerHTML = `
        <div class="lt-graph-modal">
            <div class="lt-tpl-head">
                <h3>Конструктор графов (ЕГЭ №1 / №13)</h3>
                <button type="button" class="lt-head-btn" data-act="cancel" title="Закрыть">&times;</button>
            </div>
            <div class="lt-inline-bar lt-graph-topbar">
                <div class="lt-dd" id="ltGraphPresetDd">
                    <button type="button" class="lt-dd-btn">
                        <span>Шаблон</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu">
                        ${GRAPH_PRESETS.map(p => `<button type="button" class="lt-dd-opt" data-preset="${p.id}">${p.name}</button>`).join('')}
                    </div>
                </div>
                <div class="lt-sub-group">
                    <button type="button" class="lt-mini-btn active" data-tool="move" title="Перетаскивать вершины">✋ Двигать</button>
                    <button type="button" class="lt-mini-btn" data-tool="addNode" title="Клик по полю добавит вершину">+ Вершина</button>
                    <button type="button" class="lt-mini-btn" data-tool="addEdge" title="Кликните 2 вершины чтобы соединить">+ Ребро</button>
                    <button type="button" class="lt-mini-btn lt-btn-danger-soft" data-tool="delete" title="Кликните по вершине или ребру для удаления">✕ Удалить</button>
                </div>
                <div style="flex:1"></div>
                <button type="button" class="lt-mini-btn ${draft.directed ? 'active' : ''}" data-opt="directed" title="Стрелки направления">Орграф</button>
                <button type="button" class="lt-mini-btn ${draft.weighted ? 'active' : ''}" data-opt="weighted" title="Показывать веса рёбер">Веса</button>
                <button type="button" class="lt-mini-btn ${draft.showDegrees ? 'active' : ''}" data-opt="degrees" title="Подписывать степени вершин (ЕГЭ №1)">Степени</button>
            </div>

            <div class="lt-graph-workspace">
                <div class="lt-graph-canvas-wrap">
                    <canvas class="lt-graph-canvas"></canvas>
                    <div class="lt-graph-status" data-el="status"></div>
                </div>
                <div class="lt-graph-side" data-el="side"></div>
            </div>

            <div class="lt-graph-footer">
                <span class="lt-math-ans-text" data-el="summary"></span>
                <div style="display:flex;gap:8px;">
                    <button type="button" class="lt-btn-sec" data-act="cancel">Отмена</button>
                    <button type="button" class="lt-btn-primary" data-act="save">${isNew ? 'Добавить на доску' : 'Сохранить'}</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    activeGraphModal = overlay;

    const canvasWrap = overlay.querySelector('.lt-graph-canvas-wrap');
    const canvas = overlay.querySelector('.lt-graph-canvas');
    const ctx = canvas.getContext('2d');
    const statusEl = overlay.querySelector('[data-el="status"]');
    const sideEl = overlay.querySelector('[data-el="side"]');
    const summaryEl = overlay.querySelector('[data-el="summary"]');

    const nextNodeLabel = () => {
        const used = new Set(draft.nodes.map(n => n.label));
        for (const ch of RU_LABELS) if (!used.has(ch)) return ch;
        return `V${draft.nodes.length + 1}`;
    };

    const redrawPreview = () => {
        const rect = canvasWrap.getBoundingClientRect();
        const w = Math.max(260, Math.round(rect.width));
        const h = Math.max(240, Math.round(rect.height));
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const theme = document.body.classList.contains('dark-theme') ? 'dark' : 'light';
        lastDraw = drawGraphLayer(ctx, draft, theme, {
            local: true,
            width: w,
            height: h,
            hideFooter: true,
            selectedNodeId,
            selectedEdgeIdx,
            edgeFromId,
        });
        summaryEl.textContent = formatGraphSummary(draft);
        const hints = {
            move: 'Тяните вершины мышкой · двойной клик по пустому месту добавляет вершину',
            addNode: 'Кликните в любое место поля, чтобы добавить вершину',
            addEdge: edgeFromId
                ? `Выберите вторую вершину для ребра из «${draft.nodes.find(n => n.id === edgeFromId)?.label || ''}»`
                : 'Кликните первую вершину, затем вторую, чтобы провести ребро',
            delete: 'Кликните по вершине или ребру, чтобы удалить',
        };
        statusEl.textContent = hints[toolMode] || '';
    };

    const hitNode = (sx, sy) => {
        if (!lastDraw) return null;
        const r = Math.max(18, (lastDraw.nodeR || 18) + 6);
        for (let i = draft.nodes.length - 1; i >= 0; i--) {
            const n = draft.nodes[i];
            const p = lastDraw.nodePos[n.id];
            if (p && Math.hypot(p.sx - sx, p.sy - sy) <= r) return n;
        }
        return null;
    };

    const hitEdge = (sx, sy) => {
        if (!lastDraw) return -1;
        for (let i = 0; i < draft.edges.length; i++) {
            const e = draft.edges[i];
            const p1 = lastDraw.nodePos[e.from];
            const p2 = lastDraw.nodePos[e.to];
            if (!p1 || !p2) continue;
            const dx = p2.sx - p1.sx, dy = p2.sy - p1.sy;
            const lenSq = dx * dx + dy * dy;
            if (lenSq < 1) continue;
            const t = Math.max(0.1, Math.min(0.9, ((sx - p1.sx) * dx + (sy - p1.sy) * dy) / lenSq));
            const px = p1.sx + t * dx, py = p1.sy + t * dy;
            if (Math.hypot(sx - px, sy - py) <= 12) return i;
        }
        return -1;
    };

    const makeNodePicker = (label, field, allowEmpty = false) => {
        const curNode = draft.nodes.find(n => n.id === draft[field]);
        const curLabel = curNode ? curNode.label : '— нет —';
        return `
            <div class="lt-graph-pick-row">
                <span>${label}</span>
                <div class="lt-dd" data-pick-dd="${field}">
                    <button type="button" class="lt-dd-btn">
                        <span>${curLabel}</span>
                        <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu lt-dd-right">
                        ${allowEmpty ? `<button type="button" class="lt-dd-opt ${!draft[field] ? 'is-selected' : ''}" data-pick-val="">— нет —</button>` : ''}
                        ${draft.nodes.map(n => `<button type="button" class="lt-dd-opt ${draft[field] === n.id ? 'is-selected' : ''}" data-pick-val="${n.id}">${n.label}</button>`).join('')}
                    </div>
                </div>
            </div>
        `;
    };

    const renderSide = () => {
        const modeNames = { paths: 'Подсчёт путей (ЕГЭ №13)', dijkstra: 'Кратч. путь (Дейкстра)', none: 'Без расчёта' };
        const selNode = draft.nodes.find(n => n.id === selectedNodeId);
        const selEdge = selectedEdgeIdx >= 0 ? draft.edges[selectedEdgeIdx] : null;

        sideEl.innerHTML = `
            <div class="lt-math-section">
                <div class="lt-math-sec-head"><span>Режим анализа</span></div>
                <div class="lt-dd" id="ltGraphModeDd">
                    <button type="button" class="lt-dd-btn" style="width:100%;justify-content:space-between;">
                        <span>${modeNames[draft.analysisMode] || modeNames.none}</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu" style="width:100%;">
                        ${Object.entries(modeNames).map(([id, name]) => `
                            <button type="button" class="lt-dd-opt ${draft.analysisMode === id ? 'is-selected' : ''}" data-amode="${id}">${name}</button>
                        `).join('')}
                    </div>
                </div>
            </div>

            ${draft.analysisMode !== 'none' ? `
                <div class="lt-math-section">
                    <div class="lt-math-sec-head"><span>Параметры маршрута</span></div>
                    ${makeNodePicker('Старт:', 'startId', false)}
                    ${makeNodePicker('Финиш:', 'endId', false)}
                    ${draft.analysisMode === 'paths' ? makeNodePicker('Через:', 'mustPassId', true) : ''}
                    ${makeNodePicker('Исключить:', 'avoidId', true)}
                </div>
            ` : ''}

            ${selNode ? `
                <div class="lt-math-section">
                    <div class="lt-math-sec-head"><span>Выбранная вершина</span></div>
                    <div class="lt-graph-pick-row">
                        <span>Имя:</span>
                        <input type="text" class="lt-tpl-input lt-compact-in" data-el="nodeLblIn" value="${String(selNode.label || '').replace(/"/g, '&quot;')}" maxlength="4">
                    </div>
                </div>
            ` : ''}

            ${selEdge ? `
                <div class="lt-math-section">
                    <div class="lt-math-sec-head"><span>Ребро ${draft.nodes.find(n => n.id === selEdge.from)?.label || ''}→${draft.nodes.find(n => n.id === selEdge.to)?.label || ''}</span></div>
                    <div class="lt-graph-pick-row">
                        <span>Вес:</span>
                        <input type="number" class="lt-tpl-input lt-compact-in" data-el="edgeWIn" value="${selEdge.weight ?? 1}" step="1" min="0" max="999">
                    </div>
                    <button type="button" class="lt-mini-btn lt-btn-danger-soft" data-act="del-sel-edge">Удалить ребро</button>
                </div>
            ` : ''}

            <div class="lt-math-section">
                <div class="lt-math-sec-head"><span>Оформление</span></div>
                <button type="button" class="lt-mini-btn ${draft.transparentBg ? 'active' : ''}" data-opt-side="bg">Прозрачный фон на доске</button>
            </div>
        `;

        // Дропдаун режима анализа
        const modeDd = sideEl.querySelector('#ltGraphModeDd');
        modeDd.querySelector('.lt-dd-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            const was = modeDd.classList.contains('open');
            overlay.querySelectorAll('.lt-dd.open').forEach(d => d.classList.remove('open'));
            if (!was) modeDd.classList.add('open');
        });
        modeDd.querySelectorAll('[data-amode]').forEach(opt => {
            opt.addEventListener('click', (e) => {
                e.stopPropagation();
                draft.analysisMode = opt.dataset.amode;
                if (draft.analysisMode === 'paths') draft.directed = true;
                if (draft.analysisMode === 'dijkstra') draft.weighted = true;
                syncTopBtns();
                renderSide();
                redrawPreview();
            });
        });

        // Дропдауны выбора вершин маршрута
        sideEl.querySelectorAll('[data-pick-dd]').forEach(dd => {
            const field = dd.dataset.pickDd;
            dd.querySelector('.lt-dd-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                const was = dd.classList.contains('open');
                overlay.querySelectorAll('.lt-dd.open').forEach(d => d.classList.remove('open'));
                if (!was) dd.classList.add('open');
            });
            dd.querySelectorAll('[data-pick-val]').forEach(opt => {
                opt.addEventListener('click', (e) => {
                    e.stopPropagation();
                    draft[field] = opt.dataset.pickVal;
                    renderSide();
                    redrawPreview();
                });
            });
        });

        const nodeLblIn = sideEl.querySelector('[data-el="nodeLblIn"]');
        if (nodeLblIn && selNode) {
            nodeLblIn.addEventListener('input', () => {
                selNode.label = nodeLblIn.value.trim() || selNode.label;
                redrawPreview();
            });
        }
        const edgeWIn = sideEl.querySelector('[data-el="edgeWIn"]');
        if (edgeWIn && selEdge) {
            edgeWIn.addEventListener('input', () => {
                const v = Number(edgeWIn.value);
                if (Number.isFinite(v) && v >= 0) {
                    selEdge.weight = v;
                    draft.weighted = true;
                    syncTopBtns();
                    redrawPreview();
                }
            });
        }
        const delSelEdge = sideEl.querySelector('[data-act="del-sel-edge"]');
        if (delSelEdge) {
            delSelEdge.addEventListener('click', () => {
                draft.edges.splice(selectedEdgeIdx, 1);
                selectedEdgeIdx = -1;
                renderSide();
                redrawPreview();
            });
        }
        const bgBtn = sideEl.querySelector('[data-opt-side="bg"]');
        if (bgBtn) {
            bgBtn.addEventListener('click', () => {
                draft.transparentBg = !draft.transparentBg;
                renderSide();
            });
        }
    };

    const syncTopBtns = () => {
        overlay.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === toolMode));
        overlay.querySelector('[data-opt="directed"]')?.classList.toggle('active', !!draft.directed);
        overlay.querySelector('[data-opt="weighted"]')?.classList.toggle('active', !!draft.weighted);
        overlay.querySelector('[data-opt="degrees"]')?.classList.toggle('active', !!draft.showDegrees);
    };

    // Взаимодействие с холстом превью графа
    canvas.addEventListener('pointerdown', (e) => {
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const nHit = hitNode(sx, sy);

        if (toolMode === 'addNode') {
            if (nHit || draft.nodes.length >= 20) return;
            const nx = Math.max(0.06, Math.min(0.94, (sx - 28) / Math.max(80, rect.width - 56)));
            const ny = Math.max(0.08, Math.min(0.92, (sy - 24) / Math.max(60, rect.height - 48)));
            const newNode = { id: `v_${Date.now()}_${Math.floor(Math.random() * 100)}`, label: nextNodeLabel(), x: nx, y: ny };
            draft.nodes.push(newNode);
            selectedNodeId = newNode.id;
            selectedEdgeIdx = -1;
            renderSide();
            redrawPreview();
            return;
        }

        if (toolMode === 'addEdge') {
            if (!nHit) { edgeFromId = null; redrawPreview(); return; }
            if (!edgeFromId) {
                edgeFromId = nHit.id;
                selectedNodeId = nHit.id;
                redrawPreview();
            } else if (edgeFromId !== nHit.id) {
                const exists = draft.edges.some(ed =>
                    (ed.from === edgeFromId && ed.to === nHit.id)
                    || (!draft.directed && ed.from === nHit.id && ed.to === edgeFromId)
                );
                if (!exists) {
                    draft.edges.push({ from: edgeFromId, to: nHit.id, weight: 1 });
                    selectedEdgeIdx = draft.edges.length - 1;
                }
                edgeFromId = null;
                renderSide();
                redrawPreview();
            }
            return;
        }

        if (toolMode === 'delete') {
            if (nHit) {
                draft.nodes = draft.nodes.filter(n => n.id !== nHit.id);
                draft.edges = draft.edges.filter(ed => ed.from !== nHit.id && ed.to !== nHit.id);
                if (selectedNodeId === nHit.id) selectedNodeId = null;
                renderSide();
                redrawPreview();
                return;
            }
            const eIdx = hitEdge(sx, sy);
            if (eIdx >= 0) {
                draft.edges.splice(eIdx, 1);
                selectedEdgeIdx = -1;
                renderSide();
                redrawPreview();
            }
            return;
        }

        // Режим 'move'
        if (nHit) {
            selectedNodeId = nHit.id;
            selectedEdgeIdx = -1;
            draggingNode = nHit;
            canvas.setPointerCapture(e.pointerId);
            renderSide();
            redrawPreview();
        } else {
            const eIdx = hitEdge(sx, sy);
            selectedEdgeIdx = eIdx;
            selectedNodeId = null;
            renderSide();
            redrawPreview();
        }
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!draggingNode) return;
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        draggingNode.x = Math.max(0.06, Math.min(0.94, (sx - 28) / Math.max(80, rect.width - 56)));
        draggingNode.y = Math.max(0.08, Math.min(0.92, (sy - 24) / Math.max(60, rect.height - 48)));
        redrawPreview();
    });

    const endDrag = () => { draggingNode = null; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('dblclick', (e) => {
        if (toolMode !== 'move' || draft.nodes.length >= 20) return;
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        if (hitNode(sx, sy)) return;
        const nx = Math.max(0.06, Math.min(0.94, (sx - 28) / Math.max(80, rect.width - 56)));
        const ny = Math.max(0.08, Math.min(0.92, (sy - 24) / Math.max(60, rect.height - 48)));
        const newNode = { id: `v_${Date.now()}_${Math.floor(Math.random() * 100)}`, label: nextNodeLabel(), x: nx, y: ny };
        draft.nodes.push(newNode);
        selectedNodeId = newNode.id;
        renderSide();
        redrawPreview();
    });

    // Верхняя панель инструментов
    const presetDd = overlay.querySelector('#ltGraphPresetDd');
    presetDd.querySelector('.lt-dd-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        const was = presetDd.classList.contains('open');
        overlay.querySelectorAll('.lt-dd.open').forEach(d => d.classList.remove('open'));
        if (!was) presetDd.classList.add('open');
    });
    presetDd.querySelectorAll('[data-preset]').forEach(opt => {
        opt.addEventListener('click', (e) => {
            e.stopPropagation();
            const pr = GRAPH_PRESETS.find(p => p.id === opt.dataset.preset);
            if (pr) {
                draft.directed = pr.directed;
                draft.weighted = pr.weighted;
                draft.analysisMode = pr.analysisMode;
                draft.showDegrees = pr.showDegrees;
                draft.startId = pr.startId;
                draft.endId = pr.endId;
                draft.mustPassId = pr.mustPassId;
                draft.avoidId = pr.avoidId;
                draft.nodes = pr.nodes.map(n => ({ ...n }));
                draft.edges = pr.edges.map(ed => ({ ...ed }));
                selectedNodeId = null;
                selectedEdgeIdx = -1;
                edgeFromId = null;
                presetDd.classList.remove('open');
                syncTopBtns();
                renderSide();
                redrawPreview();
            }
        });
    });

    overlay.querySelectorAll('[data-tool]').forEach(btn => {
        btn.addEventListener('click', () => {
            toolMode = btn.dataset.tool;
            edgeFromId = null;
            syncTopBtns();
            redrawPreview();
        });
    });

    overlay.querySelectorAll('[data-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
            const k = btn.dataset.opt;
            if (k === 'directed') draft.directed = !draft.directed;
            else if (k === 'weighted') draft.weighted = !draft.weighted;
            else if (k === 'degrees') draft.showDegrees = !draft.showDegrees;
            syncTopBtns();
            redrawPreview();
        });
    });

    const closeModal = () => {
        window.removeEventListener('keydown', onKey);
        overlay.remove();
        activeGraphModal = null;
    };

    const onKey = (e) => {
        if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) { closeModal(); return; }
        if (!e.target.closest('.lt-dd')) {
            overlay.querySelectorAll('.lt-dd.open').forEach(d => d.classList.remove('open'));
        }
    });

    overlay.querySelectorAll('[data-act="cancel"]').forEach(b => b.addEventListener('click', closeModal));
    overlay.querySelector('[data-act="save"]').addEventListener('click', () => {
        if (isNew) {
            addGraphToBoard(canvasState, draft);
        } else {
            Object.assign(existingLayer, {
                directed: draft.directed,
                weighted: draft.weighted,
                analysisMode: draft.analysisMode,
                showDegrees: draft.showDegrees,
                transparentBg: draft.transparentBg,
                startId: draft.startId,
                endId: draft.endId,
                mustPassId: draft.mustPassId,
                avoidId: draft.avoidId,
                nodes: draft.nodes,
                edges: draft.edges,
            });
            if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(existingLayer, canvasState);
            if (canvasState.saveState) {
                canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([existingLayer]) });
            }
            if (canvasState.redraw) canvasState.redraw();
            if (canvasState.saveViewState) canvasState.saveViewState();
        }
        closeModal();
    });

    renderSide();
    requestAnimationFrame(redrawPreview);
}
// --- END OF FILE js/graphLayer.js ---
