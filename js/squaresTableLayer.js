// --- START OF FILE js/squaresTableLayer.js ---
// Интерактивная таблица квадратов (10–99 / 0–99 / 0–29) как векторный слой на доске (готов к WebRTC):
// прямой выбор ячейки по двойному клику на доске + живой поиск по n или √k в инлайн-панели.

import { cloneLayersForAction } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

export function createSquaresTableLayer(opts = {}) {
    const range = opts.range || '10-99';
    const width = opts.width || (range === '1-30' ? 520 : 620);
    const height = opts.height || (range === '1-30' ? 240 : 410);
    return {
        id: `sqtab_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'squaresTable',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width,
        height,
        rotation: 0,
        range,
        highlightN: Number.isInteger(opts.highlightN) ? opts.highlightN : null,
        showFormulaBar: opts.showFormulaBar !== false,
    };
}

export function addSquaresTableToBoard(canvasState, layer) {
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

export function lookupSquareOrRoot(rawInput) {
    const num = Number(String(rawInput ?? '').replace(/\s+/g, ''));
    if (!Number.isFinite(num) || num < 0) return null;
    if (Number.isInteger(num) && num >= 0 && num <= 99) {
        return { n: num, sq: num * num, exact: true };
    }
    const rt = Math.round(Math.sqrt(num));
    if (rt >= 0 && rt <= 99) {
        return { n: rt, sq: rt * rt, exact: rt * rt === num, query: num };
    }
    return null;
}

// Определяет, на какое число n кликнули в таблице квадратов на холсте
export function hitTestSquaresTableCell(layer, worldX, worldY) {
    if (!layer) return null;
    const lx = worldX - layer.x;
    const ly = worldY - layer.y;
    const w = Math.max(360, layer.width || 620);
    const h = Math.max(180, layer.height || 410);
    const barH = layer.showFormulaBar !== false ? 36 : 0;
    if (lx < 0 || lx > w || ly < barH || ly > h) return null;

    const range = layer.range || '10-99';
    const startTen = range === '10-99' ? 1 : 0;
    const endTen = range === '1-30' ? 2 : 9;
    const totalRows = (endTen - startTen + 1) + 1;
    const colW = w / 11;
    const rowH = (h - barH) / totalRows;

    const cIdx = Math.floor(lx / colW) - 1;
    const rIdx = Math.floor((ly - barH) / rowH) - 1;
    if (cIdx < 0 || cIdx > 9 || rIdx < 0 || rIdx > (endTen - startTen)) return null;
    return (startTen + rIdx) * 10 + cIdx;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
}

export function drawSquaresTableLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    const dark = theme === 'dark';
    const w = Math.max(360, layer.width || 620);
    const h = Math.max(180, layer.height || 410);
    const range = layer.range || '10-99';
    const startTen = range === '10-99' ? 1 : 0;
    const endTen = range === '1-30' ? 2 : 9;
    const rowCount = endTen - startTen + 1;

    const hiN = Number.isInteger(layer.highlightN) ? layer.highlightN : null;
    const hiTen = hiN !== null ? Math.floor(hiN / 10) : -1;
    const hiOne = hiN !== null ? hiN % 10 : -1;

    const cardBg = dark ? '#0f172a' : '#ffffff';
    const borderCol = dark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.14)';
    const gridCol = dark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.1)';
    const headBg = dark ? '#1e293b' : '#f1f5f9';
    const stripeBg = dark ? 'rgba(30, 41, 59, 0.42)' : '#f8fafc';
    const textCol = dark ? '#e2e8f0' : '#0f172a';
    const headText = dark ? '#93c5fd' : '#3730a3';
    const crossBg = dark ? 'rgba(99, 102, 241, 0.22)' : 'rgba(99, 102, 241, 0.12)';
    const hitBg = '#f59e0b';

    ctx.save();
    ctx.translate(layer.x, layer.y);

    drawRoundedRect(ctx, 0.5, 0.5, w - 1, h - 1, 14);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.clip();

    const barH = layer.showFormulaBar !== false ? 36 : 0;
    if (barH > 0) {
        ctx.fillStyle = headBg;
        ctx.fillRect(0, 0, w, barH);
        ctx.fillStyle = gridCol;
        ctx.fillRect(0, barH - 1, w, 1);

        ctx.font = '700 13px "Inter", system-ui, sans-serif';
        ctx.fillStyle = textCol;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('Таблица квадратов натуральных чисел', 14, barH / 2);

        if (hiN !== null && hiN >= 0 && hiN <= 99) {
            const badge = `${hiN}² = ${hiN * hiN}  ·  √${hiN * hiN} = ${hiN}`;
            ctx.font = '700 12.5px "JetBrains Mono", Consolas, monospace';
            const bw = ctx.measureText(badge).width + 18;
            drawRoundedRect(ctx, w - bw - 10, 6, bw, 24, 999);
            ctx.fillStyle = dark ? 'rgba(245, 158, 11, 0.24)' : 'rgba(245, 158, 11, 0.18)';
            ctx.fill();
            ctx.fillStyle = dark ? '#fcd34d' : '#b45309';
            ctx.textAlign = 'center';
            ctx.fillText(badge, w - bw / 2 - 10, barH / 2);
        }
    }

    const bodyTop = barH;
    const bodyH = h - bodyTop;
    const totalRows = rowCount + 1;
    const totalCols = 11;
    const colW = w / totalCols;
    const rowH = bodyH / totalRows;
    const cellFont = Math.max(9.5, Math.min(14, Math.min(colW * 0.25, rowH * 0.44)));

    ctx.fillStyle = headBg;
    ctx.fillRect(0, bodyTop, w, rowH);
    ctx.fillRect(0, bodyTop, colW, bodyH);

    if (hiTen >= startTen && hiTen <= endTen && hiOne >= 0 && hiOne <= 9) {
        const rIdx = hiTen - startTen + 1;
        const cIdx = hiOne + 1;
        ctx.fillStyle = crossBg;
        ctx.fillRect(0, bodyTop + rIdx * rowH, w, rowH);
        ctx.fillRect(cIdx * colW, bodyTop, colW, bodyH);
    }

    for (let r = 0; r < rowCount; r++) {
        const ten = startTen + r;
        const y = bodyTop + (r + 1) * rowH;
        if (r % 2 === 1 && ten !== hiTen) {
            ctx.fillStyle = stripeBg;
            ctx.fillRect(colW, y, w - colW, rowH);
        }
    }

    if (hiTen >= startTen && hiTen <= endTen && hiOne >= 0 && hiOne <= 9) {
        const rIdx = hiTen - startTen + 1;
        const cIdx = hiOne + 1;
        drawRoundedRect(ctx, cIdx * colW + 2, bodyTop + rIdx * rowH + 2, colW - 4, rowH - 4, 6);
        ctx.fillStyle = hitBg;
        ctx.fill();
    }

    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    for (let c = 1; c < totalCols; c++) {
        const x = Math.round(c * colW) + 0.5;
        ctx.beginPath(); ctx.moveTo(x, bodyTop); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let r = 1; r < totalRows; r++) {
        const y = Math.round(bodyTop + r * rowH) + 0.5;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.max(9, cellFont - 1)}px "Inter", sans-serif`;
    ctx.fillStyle = headText;
    ctx.fillText('Д\\Е', colW / 2, bodyTop + rowH / 2);

    ctx.font = `700 ${cellFont}px "JetBrains Mono", Consolas, monospace`;
    for (let one = 0; one <= 9; one++) {
        ctx.fillStyle = one === hiOne ? (dark ? '#fcd34d' : '#b45309') : headText;
        ctx.fillText(String(one), (one + 1.5) * colW, bodyTop + rowH / 2);
    }

    for (let r = 0; r < rowCount; r++) {
        const ten = startTen + r;
        const cy = bodyTop + (r + 1.5) * rowH;
        ctx.font = `700 ${cellFont}px "JetBrains Mono", Consolas, monospace`;
        ctx.fillStyle = ten === hiTen ? (dark ? '#fcd34d' : '#b45309') : headText;
        ctx.fillText(String(ten), colW / 2, cy);

        for (let one = 0; one <= 9; one++) {
            const n = ten * 10 + one;
            const isHit = n === hiN;
            ctx.font = `${isHit ? '800' : '500'} ${cellFont}px "JetBrains Mono", Consolas, monospace`;
            ctx.fillStyle = isHit ? '#0f172a' : textCol;
            ctx.fillText(String(n * n), (one + 1.5) * colW, cy);
        }
    }

    ctx.restore();
}

// --- Живой инлайн-редактор таблицы квадратов (.lt-math-editor!) ---
let activeSqSession = null;

export function finishInlineSquaresEditing(commit = true) {
    if (activeSqSession) activeSqSession.finish(commit);
}

export function startInlineSquaresEditing(canvasState, layer) {
    if (!canvasState || !layer) return;
    if (activeSqSession && activeSqSession.layer.id === layer.id) return;
    if (activeSqSession) activeSqSession.finish(true);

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
        const pw = Math.min(540, window.innerWidth - 20);
        const screenX = rect.left + (layer.x + layer.width / 2) * zoom + (canvasState.panX || 0);
        const screenTop = rect.top + layer.y * zoom + (canvasState.panY || 0);
        const screenBottom = rect.top + (layer.y + layer.height) * zoom + (canvasState.panY || 0);
        const ph = panel.offsetHeight || 115;
        const left = Math.max(10, Math.min(window.innerWidth - pw - 10, screenX - pw / 2));
        let top = screenTop - ph - 10;
        if (top < 10) top = Math.min(window.innerHeight - ph - 10, screenBottom + 10);
        panel.style.width = `${pw}px`;
        panel.style.left = `${Math.round(left)}px`;
        panel.style.top = `${Math.round(top)}px`;
    };

    const render = () => {
        const hiN = Number.isInteger(layer.highlightN) ? layer.highlightN : '';
        panel.innerHTML = `
            <div class="lt-inline-bar">
                <span style="font-size:12px;font-weight:700;">Найти n или √k:</span>
                <input type="text" class="lt-num-in" style="width:94px;" data-el="sqSearch" value="${hiN}" placeholder="37 или 1369">
                <button type="button" class="lt-mini-btn" data-act="clear-hi">Сброс</button>
                <div class="lt-btn-group">
                    <button type="button" class="lt-mini-btn ${layer.range === '10-99' ? 'active' : ''}" data-rng="10-99">10–99</button>
                    <button type="button" class="lt-mini-btn ${layer.range === '1-99' ? 'active' : ''}" data-rng="1-99">0–99</button>
                    <button type="button" class="lt-mini-btn ${layer.range === '1-30' ? 'active' : ''}" data-rng="1-30">0–29</button>
                </div>
                <div style="flex:1"></div>
                <button type="button" class="lt-mini-btn active" data-act="done">Готово</button>
            </div>
            <div class="lt-math-body" style="padding:8px 12px;">
                <div class="lt-trig-eq-row">
                    ${[12, 13, 15, 16, 17, 19, 25, 37, 45, 64, 75, 99].map(n =>
                        `<button type="button" class="lt-chip ${layer.highlightN === n ? 'active' : ''}" data-pick="${n}">${n}²=${n * n}</button>`
                    ).join('')}
                </div>
            </div>
        `;

        const sIn = panel.querySelector('[data-el="sqSearch"]');
        sIn.addEventListener('keydown', e => e.stopPropagation());
        sIn.addEventListener('input', () => {
            const raw = sIn.value.trim();
            if (!raw) { layer.highlightN = null; syncBoard(); return; }
            const found = lookupSquareOrRoot(raw);
            if (found) {
                layer.highlightN = found.n;
                if (found.n < 10 && layer.range === '10-99') layer.range = '1-99';
                syncBoard();
            }
        });
        panel.querySelector('[data-act="clear-hi"]').addEventListener('click', () => {
            layer.highlightN = null; syncBoard(); render();
        });
        panel.querySelectorAll('[data-rng]').forEach(b => b.addEventListener('click', () => {
            layer.range = b.dataset.rng;
            layer.height = layer.range === '1-30' ? 240 : 410;
            syncBoard(); render();
        }));
        panel.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
            layer.highlightN = Number(b.dataset.pick);
            syncBoard(); render();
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
        if (activeSqSession && activeSqSession.panel === panel) {
            window.addEventListener('pointerdown', onOutside, true);
        }
    }, 40);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', positionPanel);

    function finish(commit) {
        if (!activeSqSession || activeSqSession.panel !== panel) return;
        window.removeEventListener('pointerdown', onOutside, true);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', positionPanel);
        panel.remove();
        activeSqSession = null;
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

    activeSqSession = { panel, layer, finish };
    render();
}

export function openNewSquaresTable(canvasState, opts = {}) {
    const layer = createSquaresTableLayer({ range: opts.range || '10-99', x: opts.x || 0, y: opts.y || 0 });
    addSquaresTableToBoard(canvasState, layer);
    startInlineSquaresEditing(canvasState, layer);
    return layer;
}
// --- END OF FILE js/squaresTableLayer.js ---
