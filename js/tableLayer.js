// --- START OF FILE js/tableLayer.js ---
// Интерактивная таблица N×M на доске: векторная отрисовка с автоподгоном шрифта,
// пресеты, цветовые темы, индивидуальная ширина столбцов, форматирование ячеек и гибкий инлайн-редактор.

import { cloneLayersForAction } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

export const TABLE_THEMES = {
    blue: {
        name: 'Синяя',
        dot: '#3b82f6',
        headBgLight: 'rgba(59, 130, 246, 0.12)',
        headBgDark: 'rgba(59, 130, 246, 0.24)',
        headTextLight: '#1d4ed8',
        headTextDark: '#93c5fd',
        headBorderLight: 'rgba(59, 130, 246, 0.36)',
        headBorderDark: 'rgba(96, 165, 250, 0.45)',
    },
    violet: {
        name: 'Фиолетовая',
        dot: '#7c3aed',
        headBgLight: 'rgba(124, 58, 237, 0.12)',
        headBgDark: 'rgba(139, 92, 246, 0.24)',
        headTextLight: '#6d28d9',
        headTextDark: '#c4b5fd',
        headBorderLight: 'rgba(124, 58, 237, 0.36)',
        headBorderDark: 'rgba(167, 139, 250, 0.45)',
    },
    emerald: {
        name: 'Изумрудная',
        dot: '#10b981',
        headBgLight: 'rgba(16, 185, 129, 0.12)',
        headBgDark: 'rgba(16, 185, 129, 0.22)',
        headTextLight: '#047857',
        headTextDark: '#6ee7b7',
        headBorderLight: 'rgba(16, 185, 129, 0.35)',
        headBorderDark: 'rgba(52, 211, 153, 0.45)',
    },
    amber: {
        name: 'Янтарная',
        dot: '#f59e0b',
        headBgLight: 'rgba(245, 158, 11, 0.14)',
        headBgDark: 'rgba(245, 158, 11, 0.22)',
        headTextLight: '#b45309',
        headTextDark: '#fcd34d',
        headBorderLight: 'rgba(245, 158, 11, 0.38)',
        headBorderDark: 'rgba(251, 191, 36, 0.45)',
    },
    slate: {
        name: 'Строгая',
        dot: '#64748b',
        headBgLight: 'rgba(100, 116, 139, 0.12)',
        headBgDark: 'rgba(148, 163, 184, 0.2)',
        headTextLight: '#334155',
        headTextDark: '#e2e8f0',
        headBorderLight: 'rgba(100, 116, 139, 0.32)',
        headBorderDark: 'rgba(148, 163, 184, 0.4)',
    },
};

export const CELL_BG_PALETTE = [
    { id: '',       label: 'Без заливки', light: 'transparent',              dark: 'transparent',              swatch: 'transparent' },
    { id: 'violet', label: 'Фиолетовый',  light: 'rgba(139, 92, 246, 0.14)', dark: 'rgba(139, 92, 246, 0.24)', swatch: '#c4b5fd' },
    { id: 'blue',   label: 'Голубой',     light: 'rgba(59, 130, 246, 0.14)', dark: 'rgba(59, 130, 246, 0.24)', swatch: '#93c5fd' },
    { id: 'green',  label: 'Зелёный',     light: 'rgba(16, 185, 129, 0.15)', dark: 'rgba(16, 185, 129, 0.24)', swatch: '#6ee7b7' },
    { id: 'yellow', label: 'Жёлтый',      light: 'rgba(245, 158, 11, 0.18)', dark: 'rgba(245, 158, 11, 0.24)', swatch: '#fde68a' },
    { id: 'rose',   label: 'Розовый',     light: 'rgba(244, 63, 94, 0.14)',  dark: 'rgba(244, 63, 94, 0.24)',  swatch: '#fda4af' },
];

export const TABLE_PRESETS = [
    {
        id: 'empty',
        name: 'Пустая таблица (3×4)',
        hasHeader: true,
        theme: 'violet',
        cells: [
            ['Заголовок 1', 'Заголовок 2', 'Заголовок 3'],
            ['', '', ''],
            ['', '', ''],
            ['', '', ''],
        ],
    },
    {
        id: 'motion',
        name: 'Движение (v, t, S)',
        hasHeader: true,
        theme: 'blue',
        cells: [
            ['Объект', 'v (скорость)', 't (время)', 'S (путь)'],
            ['I', '', '', ''],
            ['II', '', '', ''],
        ],
    },
    {
        id: 'work',
        name: 'Работа (p, t, A)',
        hasHeader: true,
        theme: 'emerald',
        cells: [
            ['Рабочий / труба', 'p (произв.)', 't (время)', 'A (работа)'],
            ['I', '', '', ''],
            ['II', '', '', ''],
            ['Вместе', '', '', ''],
        ],
    },
    {
        id: 'mixtures',
        name: 'Смеси и растворы (m, ω)',
        hasHeader: true,
        theme: 'amber',
        cells: [
            ['Раствор', 'Масса (m)', 'Конц. (ω, %)', 'Вещество'],
            ['1-й раствор', '', '', ''],
            ['2-й раствор', '', '', ''],
            ['Итог', '', '', ''],
        ],
    },
    {
        id: 'truth',
        name: 'Таблица истинности',
        hasHeader: true,
        theme: 'violet',
        cells: [
            ['A', 'B', 'A ∧ B', 'A ∨ B', 'A → B'],
            ['0', '0', '', '', ''],
            ['0', '1', '', '', ''],
            ['1', '0', '', '', ''],
            ['1', '1', '', '', ''],
        ],
    },
    {
        id: 'compare',
        name: 'Сравнение (2 столбца)',
        hasHeader: true,
        theme: 'slate',
        cells: [
            ['Термин / Условие', 'Определение / Ответ'],
            ['', ''],
            ['', ''],
            ['', ''],
        ],
    },
];

function cloneCells(cells) {
    return (cells || []).map(row => row.map(c => String(c ?? '')));
}

function normalizeColWeights(weights, cols) {
    if (!Array.isArray(weights) || weights.length !== cols) {
        return new Array(cols).fill(1 / cols);
    }
    const safe = weights.map(w => Math.max(0.05, Number(w) || 0.1));
    const sum = safe.reduce((a, b) => a + b, 0) || 1;
    return safe.map(w => w / sum);
}

function colIndexToLetter(idx) {
    let n = idx;
    let out = '';
    while (n >= 0) {
        out = String.fromCharCode(65 + (n % 26)) + out;
        n = Math.floor(n / 26) - 1;
    }
    return out;
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function shiftCellStyles(styles, { insertRowAt, removeRowAt, insertColAt, removeColAt }) {
    if (!styles || typeof styles !== 'object') return {};
    const next = {};
    for (const [key, val] of Object.entries(styles)) {
        const [rStr, cStr] = key.split('_');
        let r = Number(rStr);
        let c = Number(cStr);
        if (!Number.isInteger(r) || !Number.isInteger(c)) continue;

        if (typeof removeRowAt === 'number') {
            if (r === removeRowAt) continue;
            if (r > removeRowAt) r -= 1;
        }
        if (typeof insertRowAt === 'number' && r >= insertRowAt) {
            r += 1;
        }
        if (typeof removeColAt === 'number') {
            if (c === removeColAt) continue;
            if (c > removeColAt) c -= 1;
        }
        if (typeof insertColAt === 'number' && c >= insertColAt) {
            c += 1;
        }
        next[`${r}_${c}`] = { ...val };
    }
    return next;
}

export function createTableLayer(opts = {}) {
    const preset = TABLE_PRESETS.find(p => p.id === opts.presetId) || TABLE_PRESETS[0];
    const cells = Array.isArray(opts.cells) ? cloneCells(opts.cells) : cloneCells(preset.cells);
    const rows = Math.max(1, cells.length);
    const cols = Math.max(1, cells[0]?.length || 3);
    const width = opts.width || Math.max(380, cols * 132);
    const height = opts.height || Math.max(160, rows * 46);
    return {
        id: `table_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'table',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width,
        height,
        rotation: 0,
        hasHeader: opts.hasHeader !== false,
        striped: opts.striped !== false,
        theme: opts.theme || preset.theme || 'violet',
        fontSize: Number(opts.fontSize) || 15,
        colWeights: normalizeColWeights(opts.colWeights, cols),
        cellStyles: opts.cellStyles ? { ...opts.cellStyles } : {},
        cells,
    };
}

export function addTableToBoard(canvasState, layer) {
    if (!canvasState || !layer) return null;
    canvasState.layers.push(layer);

    if (canvasState.spatialGrid) {
        const box = getBoundingBox(layer) || { x: layer.x, y: layer.y, width: layer.width, height: layer.height };
        const startCol = Math.floor(box.x / 500);
        const endCol = Math.floor((box.x + box.width) / 500);
        const startRow = Math.floor(box.y / 500);
        const endRow = Math.floor((box.y + box.height) / 500);
        for (let r = startRow; r <= endRow; r++) {
            for (let c = startCol; c <= endCol; c++) {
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

// Умный перенос строк и автоуменьшение шрифта, чтобы текст ВСЕГДА помещался в ячейку при сжатии таблицы
function wrapLinesForFont(ctx, text, maxW) {
    const paragraphs = String(text).split('\n');
    const lines = [];
    for (const para of paragraphs) {
        const trimmed = para.trim();
        if (!trimmed) {
            lines.push('');
            continue;
        }
        const words = trimmed.split(/\s+/);
        let cur = words[0];
        for (let i = 1; i < words.length; i++) {
            const candidate = cur + ' ' + words[i];
            if (ctx.measureText(candidate).width <= maxW) {
                cur = candidate;
            } else {
                lines.push(cur);
                cur = words[i];
            }
        }
        lines.push(cur);
    }
    return lines;
}

function layoutCellText(ctx, text, maxW, maxH, startFontSize, weight) {
    const minFont = 5.5;
    let fs = Math.max(minFont, startFontSize);

    while (fs > minFont) {
        ctx.font = `${weight} ${fs}px Inter, Roboto, Arial, sans-serif`;
        const lines = wrapLinesForFont(ctx, text, maxW);
        const lineH = fs * 1.24;
        const totalH = lines.length * lineH;
        const widest = lines.reduce((m, ln) => Math.max(m, ctx.measureText(ln).width), 0);

        if (widest <= maxW + 0.5 && totalH <= maxH + 0.5) {
            return { fontSize: fs, lines, lineH };
        }

        // Быстрый расчёт коэффициента уменьшения, чтобы не делать много итераций
        const shrinkW = widest > maxW ? (maxW / Math.max(1, widest)) : 1;
        const shrinkH = totalH > maxH ? (maxH / Math.max(1, totalH)) : 1;
        const step = Math.min(0.92, Math.max(0.68, Math.min(shrinkW, shrinkH) * 0.96));
        const nextFs = Math.floor(fs * step * 2) / 2;
        fs = nextFs < fs ? Math.max(minFont, nextFs) : Math.max(minFont, fs - 0.5);
    }

    ctx.font = `${weight} ${minFont}px Inter, Roboto, Arial, sans-serif`;
    const lines = wrapLinesForFont(ctx, text, maxW);
    return { fontSize: minFont, lines, lineH: minFont * 1.22 };
}

// Чистая векторная отрисовка таблицы прямо на холст (автоподгон шрифта + идеальная чёткость при любом зуме)
export function drawTableLayer(ctx, layer, theme = 'light') {
    if (!layer || layer.isEditing) return;
    const dark = theme === 'dark';
    const cells = Array.isArray(layer.cells) && layer.cells.length > 0 ? layer.cells : [['', '']];
    const rows = cells.length;
    const cols = Math.max(1, cells[0].length);
    const x = layer.x;
    const y = layer.y;
    const w = Math.max(60, layer.width || 380);
    const h = Math.max(36, layer.height || 180);
    const cellH = h / rows;

    const weights = normalizeColWeights(layer.colWeights, cols);
    const colX = [];
    const colW = [];
    let accX = x;
    for (let c = 0; c < cols; c++) {
        const cw = w * weights[c];
        colX.push(accX);
        colW.push(cw);
        accX += cw;
    }

    const palette = TABLE_THEMES[layer.theme] || TABLE_THEMES.blue;
    const styles = layer.cellStyles || {};
    const radius = Math.min(12, w * 0.08, h * 0.12);

    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = dark ? '#1e293b' : '#ffffff';
    ctx.fill();
    ctx.save();
    ctx.clip();

    // Подсветка зебры (через строку, кроме шапки)
    if (layer.striped !== false) {
        ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.06)' : 'rgba(15, 23, 42, 0.025)';
        for (let r = 0; r < rows; r++) {
            if (layer.hasHeader !== false && r === 0) continue;
            if (r % 2 === 0) {
                ctx.fillRect(x, y + r * cellH, w, cellH);
            }
        }
    }

    // Подсветка шапки (1-й строки)
    if (layer.hasHeader !== false && rows > 0) {
        ctx.fillStyle = dark ? palette.headBgDark : palette.headBgLight;
        ctx.fillRect(x, y, w, cellH);
    }

    // Индивидуальная заливка ячеек
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const st = styles[`${r}_${c}`];
            if (st && st.bg) {
                const bgDef = CELL_BG_PALETTE.find(p => p.id === st.bg);
                if (bgDef && bgDef.id) {
                    ctx.fillStyle = dark ? bgDef.dark : bgDef.light;
                    ctx.fillRect(colX[c], y + r * cellH, colW[c], cellH);
                }
            }
        }
    }

    // Линии сетки
    ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(15, 23, 42, 0.15)';
    ctx.lineWidth = Math.max(0.6, Math.min(1.1, Math.min(w, h) / 140));
    ctx.beginPath();
    for (let c = 1; c < cols; c++) {
        ctx.moveTo(colX[c], y);
        ctx.lineTo(colX[c], y + h);
    }
    for (let r = 1; r < rows; r++) {
        const ly = y + r * cellH;
        ctx.moveTo(x, ly);
        ctx.lineTo(x + w, ly);
    }
    ctx.stroke();

    if (layer.hasHeader !== false && rows > 1) {
        ctx.strokeStyle = dark ? palette.headBorderDark : palette.headBorderLight;
        ctx.lineWidth = Math.max(0.9, Math.min(1.6, cellH / 26));
        ctx.beginPath();
        ctx.moveTo(x, y + cellH);
        ctx.lineTo(x + w, y + cellH);
        ctx.stroke();
    }

    // Автоподгон базового шрифта под текущую высоту строки и ширину таблицы
    const requestedFont = Number(layer.fontSize) || 15;
    const heightCappedFont = Math.min(requestedFont, Math.max(6, cellH * 0.54));

    ctx.textBaseline = 'middle';

    for (let r = 0; r < rows; r++) {
        const isHead = layer.hasHeader !== false && r === 0;
        const cy = y + r * cellH;

        for (let c = 0; c < cols; c++) {
            const rawText = String(cells[r]?.[c] ?? '');
            const text = rawText.trim();
            if (!text) continue;

            const st = styles[`${r}_${c}`] || {};
            const isBold = st.bold !== undefined ? st.bold : isHead;
            const align = st.align || 'center';
            const weight = isBold ? '700' : '500';

            const padX = Math.max(3, Math.min(8, colW[c] * 0.08));
            const padY = Math.max(2, Math.min(5, cellH * 0.1));
            const availW = Math.max(8, colW[c] - padX * 2);
            const availH = Math.max(8, cellH - padY * 2);

            const layout = layoutCellText(ctx, text, availW, availH, heightCappedFont, weight);
            ctx.font = `${weight} ${layout.fontSize}px Inter, Roboto, Arial, sans-serif`;
            ctx.fillStyle = isHead
                ? (dark ? palette.headTextDark : palette.headTextLight)
                : (dark ? '#e2e8f0' : '#0f172a');
            ctx.textAlign = align;

            const drawX = align === 'left'
                ? colX[c] + padX
                : align === 'right'
                    ? colX[c] + colW[c] - padX
                    : colX[c] + colW[c] / 2;

            const totalTextH = layout.lines.length * layout.lineH;
            const startY = cy + (cellH - totalTextH) / 2 + layout.lineH / 2;

            ctx.save();
            ctx.beginPath();
            ctx.rect(colX[c] + 1, cy + 1, Math.max(1, colW[c] - 2), Math.max(1, cellH - 2));
            ctx.clip();
            for (let li = 0; li < layout.lines.length; li++) {
                ctx.fillText(layout.lines[li], drawX, startY + li * layout.lineH);
            }
            ctx.restore();
        }
    }

    ctx.restore(); // снимаем clip

    // Внешняя рамка
    drawRoundedRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius);
    ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(15, 23, 42, 0.2)';
    ctx.lineWidth = Math.max(0.8, Math.min(1.25, Math.min(w, h) / 100));
    ctx.stroke();
    ctx.restore();
}

export function modifyTableDimensions(canvasState, layer, { addRow, removeRow, addCol, removeCol }) {
    if (!canvasState || !layer || layer.type !== 'table') return;
    const before = cloneLayersForAction([layer]);
    const cells = cloneCells(layer.cells || [['', '']]);
    const rows = cells.length;
    const cols = Math.max(1, cells[0]?.length || 1);
    const avgRowH = Math.max(28, (layer.height || 160) / rows);
    const avgColW = Math.max(64, (layer.width || 360) / cols);

    if (addRow && rows < 20) {
        cells.push(new Array(cols).fill(''));
        layer.height = Math.round((layer.height || 160) + avgRowH);
    } else if (removeRow && rows > 1) {
        cells.pop();
        layer.cellStyles = shiftCellStyles(layer.cellStyles, { removeRowAt: rows - 1 });
        layer.height = Math.max(54, Math.round((layer.height || 160) - avgRowH));
    } else if (addCol && cols < 12) {
        cells.forEach(r => r.push(''));
        const wts = normalizeColWeights(layer.colWeights, cols);
        wts.push(1 / (cols + 1));
        layer.colWeights = normalizeColWeights(wts, cols + 1);
        layer.width = Math.round((layer.width || 360) + avgColW);
    } else if (removeCol && cols > 1) {
        cells.forEach(r => r.pop());
        const wts = normalizeColWeights(layer.colWeights, cols);
        wts.pop();
        layer.colWeights = normalizeColWeights(wts, cols - 1);
        layer.cellStyles = shiftCellStyles(layer.cellStyles, { removeColAt: cols - 1 });
        layer.width = Math.max(120, Math.round((layer.width || 360) - avgColW));
    } else {
        return;
    }

    layer.cells = cells;
    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([layer]) });
    }
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.saveViewState) canvasState.saveViewState();
}

// --- Гибкий инлайн-редактор таблицы прямо поверх карточки на доске ---
let activeTableSession = null;

export function finishInlineTableEditing(commit = true) {
    if (activeTableSession) activeTableSession.finish(commit);
}

export function startInlineTableEditing(canvasState, layer) {
    if (!canvasState || !layer) return;
    if (activeTableSession && activeTableSession.layer.id === layer.id) return;
    if (activeTableSession) activeTableSession.finish(true);

    const before = cloneLayersForAction([layer]);
    if (!Array.isArray(layer.cells) || !layer.cells.length) layer.cells = [['', '']];
    if (!layer.cellStyles) layer.cellStyles = {};
    if (!layer.theme) layer.theme = 'blue';
    layer.colWeights = normalizeColWeights(layer.colWeights, Math.max(1, layer.cells[0]?.length || 1));

    layer.isEditing = true;
    canvasState.isEditingWidget = true;
    canvasState.selectedLayers = [layer];
    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();

    let activeR = 0;
    let activeC = 0;

    const boxEl = document.createElement('div');
    boxEl.className = 'lt-table-inline';

    const getCellStyle = (r, c) => layer.cellStyles[`${r}_${c}`] || {};
    const patchCellStyle = (r, c, patch) => {
        const key = `${r}_${c}`;
        layer.cellStyles[key] = { ...(layer.cellStyles[key] || {}), ...patch };
    };

    const clampActive = () => {
        const rows = layer.cells.length;
        const cols = Math.max(1, layer.cells[0]?.length || 1);
        activeR = Math.max(0, Math.min(rows - 1, activeR));
        activeC = Math.max(0, Math.min(cols - 1, activeC));
    };

    const focusCell = (r, c, selectAll = false) => {
        activeR = r;
        activeC = c;
        clampActive();
        updateContextBar();
        highlightActiveHeaders();
        const target = boxEl.querySelector(`.lt-cell-input[data-r="${activeR}"][data-c="${activeC}"]`);
        if (target) {
            target.focus();
            if (selectAll && target.select) target.select();
        }
    };

    const highlightActiveHeaders = () => {
        boxEl.querySelectorAll('.lt-col-th').forEach(el => {
            el.classList.toggle('is-active', Number(el.dataset.c) === activeC);
        });
        boxEl.querySelectorAll('.lt-row-th').forEach(el => {
            el.classList.toggle('is-active', Number(el.dataset.r) === activeR);
        });
        boxEl.querySelectorAll('.lt-table-grid td.lt-data-td').forEach(td => {
            td.classList.toggle('is-active', Number(td.dataset.r) === activeR && Number(td.dataset.c) === activeC);
        });
    };

    const updateContextBar = () => {
        const badge = boxEl.querySelector('[data-el="cellBadge"]');
        if (badge) badge.textContent = `${colIndexToLetter(activeC)}${activeR + 1}`;

        const st = getCellStyle(activeR, activeC);
        const isHead = layer.hasHeader !== false && activeR === 0;
        const isBold = st.bold !== undefined ? st.bold : isHead;
        const align = st.align || 'center';
        const curBg = st.bg || '';

        const boldBtn = boxEl.querySelector('[data-act="cell-bold"]');
        if (boldBtn) boldBtn.classList.toggle('active', !!isBold);

        boxEl.querySelectorAll('[data-align]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.align === align);
        });
        boxEl.querySelectorAll('[data-bg]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.bg === curBg);
        });
    };

    const render = (restoreFocus = false) => {
        clampActive();
        const rows = layer.cells.length;
        const cols = Math.max(1, layer.cells[0]?.length || 1);
        layer.colWeights = normalizeColWeights(layer.colWeights, cols);
        const curTheme = TABLE_THEMES[layer.theme] || TABLE_THEMES.blue;
        const isDark = document.body.classList.contains('dark-theme');
        const fontPx = Math.round(Number(layer.fontSize) || 15);
        const previewFontPx = Math.max(11, Math.min(22, Math.round(fontPx * Math.min(1.15, Math.max(0.75, canvasState.zoom || 1)))));

        boxEl.innerHTML = `
            <div class="lt-inline-bar">
                <div class="lt-dd" id="ltTablePresetDd">
                    <button type="button" class="lt-dd-btn" title="Выбрать готовый шаблон таблицы">
                        <span>Шаблон</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu">
                        ${TABLE_PRESETS.map(p => `<button type="button" class="lt-dd-opt" data-preset="${p.id}">${p.name}</button>`).join('')}
                    </div>
                </div>

                <div class="lt-dd" id="ltTableThemeDd">
                    <button type="button" class="lt-dd-btn" title="Цветовая тема таблицы">
                        <span class="lt-theme-dot" style="background:${curTheme.dot}"></span>
                        <span>${curTheme.name}</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu">
                        ${Object.entries(TABLE_THEMES).map(([id, t]) => `
                            <button type="button" class="lt-dd-opt ${id === layer.theme ? 'is-selected' : ''}" data-theme="${id}">
                                <span class="lt-theme-dot" style="background:${t.dot}"></span>
                                <span>${t.name}</span>
                            </button>
                        `).join('')}
                    </div>
                </div>

                <button type="button" class="lt-mini-btn ${layer.hasHeader !== false ? 'active' : ''}" data-act="header" title="Выделить первую строку как шапку">Шапка</button>
                <button type="button" class="lt-mini-btn ${layer.striped !== false ? 'active' : ''}" data-act="striped" title="Чередование цвета строк">Зебра</button>

                <div class="lt-seg-group" title="Размер шрифта таблицы">
                    <button type="button" class="lt-mini-btn" data-act="font-dec">A−</button>
                    <span class="lt-font-val">${fontPx}</span>
                    <button type="button" class="lt-mini-btn" data-act="font-inc">A+</button>
                </div>

                <div style="flex:1"></div>
                <button type="button" class="lt-done-btn lt-done-pill" data-act="done" title="Сохранить и закрыть (Esc)">✓ Готово</button>
            </div>

            <div class="lt-inline-subbar">
                <span class="lt-cell-badge" data-el="cellBadge" title="Выбранная ячейка">${colIndexToLetter(activeC)}${activeR + 1}</span>

                <div class="lt-sub-group" title="Строки (относительно выбранной)">
                    <button type="button" class="lt-mini-btn" data-act="row-above" title="Вставить строку выше">+↑</button>
                    <button type="button" class="lt-mini-btn" data-act="row-below" title="Вставить строку ниже">+↓</button>
                    <button type="button" class="lt-mini-btn lt-btn-danger-soft" data-act="row-del" title="Удалить текущую строку">−стр</button>
                </div>

                <div class="lt-sub-group" title="Столбцы (относительно выбранного)">
                    <button type="button" class="lt-mini-btn" data-act="col-left" title="Вставить столбец слева">+←</button>
                    <button type="button" class="lt-mini-btn" data-act="col-right" title="Вставить столбец справа">+→</button>
                    <button type="button" class="lt-mini-btn lt-btn-danger-soft" data-act="col-del" title="Удалить текущий столбец">−стлб</button>
                </div>

                <div class="lt-sub-sep"></div>

                <button type="button" class="lt-mini-btn" data-act="cell-bold" title="Жирный шрифт ячейки"><b>B</b></button>
                <div class="lt-sub-group" title="Выравнивание в ячейке">
                    <button type="button" class="lt-mini-btn" data-align="left" title="По левому краю">◧</button>
                    <button type="button" class="lt-mini-btn" data-align="center" title="По центру">◫</button>
                    <button type="button" class="lt-mini-btn" data-align="right" title="По правому краю">◨</button>
                </div>

                <div class="lt-swatch-row" title="Цвет фона ячейки">
                    ${CELL_BG_PALETTE.map(p => `
                        <button type="button" class="lt-swatch ${p.id === '' ? 'is-none' : ''}" data-bg="${p.id}" title="${p.label}" style="${p.id ? `background:${p.swatch}` : ''}"></button>
                    `).join('')}
                </div>

                <div style="flex:1"></div>
                <button type="button" class="lt-mini-btn" data-act="clear-cells" title="Очистить содержимое всех ячеек">Очистить</button>
            </div>

            <div class="lt-table-stage">
                <div class="lt-table-grid-wrap">
                    <table class="lt-table-grid">
                        <colgroup>
                            <col style="width:26px">
                            ${layer.colWeights.map(w => `<col style="width:${(w * 100).toFixed(2)}%">`).join('')}
                        </colgroup>
                        <thead>
                            <tr>
                                <th class="lt-corner-th" title="Двойной клик — выровнять ширину столбцов">⋮⋮</th>
                                ${layer.colWeights.map((_, ci) => `
                                    <th class="lt-col-th ${ci === activeC ? 'is-active' : ''}" data-c="${ci}">
                                        <span>${colIndexToLetter(ci)}</span>
                                        ${ci < cols - 1 ? `<div class="lt-col-resizer" data-resizer="${ci}" title="Потяните для изменения ширины (двойной клик — сбросить)"></div>` : ''}
                                    </th>
                                `).join('')}
                            </tr>
                        </thead>
                        <tbody>
                            ${layer.cells.map((row, ri) => {
                                const isHeadRow = layer.hasHeader !== false && ri === 0;
                                const isZebra = layer.striped !== false && !isHeadRow && ri % 2 === 0;
                                return `
                                <tr class="${isHeadRow ? 'is-head' : ''} ${isZebra ? 'is-zebra' : ''}" style="${isHeadRow ? `background:${isDark ? curTheme.headBgDark : curTheme.headBgLight}` : ''}">
                                    <th class="lt-row-th ${ri === activeR ? 'is-active' : ''}" data-r="${ri}">${ri + 1}</th>
                                    ${row.map((val, ci) => {
                                        const st = getCellStyle(ri, ci);
                                        const bgDef = st.bg ? CELL_BG_PALETTE.find(p => p.id === st.bg) : null;
                                        const cellBg = bgDef && bgDef.id ? (isDark ? bgDef.dark : bgDef.light) : '';
                                        const isBold = st.bold !== undefined ? st.bold : isHeadRow;
                                        const align = st.align || 'center';
                                        const textColor = isHeadRow ? (isDark ? curTheme.headTextDark : curTheme.headTextLight) : '';
                                        return `
                                        <td class="lt-data-td ${ri === activeR && ci === activeC ? 'is-active' : ''}" data-r="${ri}" data-c="${ci}" style="${cellBg ? `background:${cellBg}` : ''}">
                                            <textarea rows="1" class="lt-cell-input" data-r="${ri}" data-c="${ci}" style="font-size:${previewFontPx}px;font-weight:${isBold ? 700 : 500};text-align:${align};${textColor ? `color:${textColor};` : ''}">${escapeHtml(val)}</textarea>
                                        </td>`;
                                    }).join('')}
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
                <button type="button" class="lt-edge-add lt-edge-add-col" data-act="quick-add-col" title="Добавить столбец справа">+</button>
                <button type="button" class="lt-edge-add lt-edge-add-row" data-act="quick-add-row" title="Добавить строку снизу">+ строка</button>
            </div>
            <div class="lt-table-hint">Enter — ниже · Shift+Enter — перенос · Tab — вправо · Границы A|B можно тянуть · Ctrl+V вставляет из Excel</div>
        `;

        // Автоподстройка высоты textarea под многострочный контент
        const autoResizeTA = (ta) => {
            ta.style.height = 'auto';
            ta.style.height = `${Math.max(34, ta.scrollHeight)}px`;
        };
        boxEl.querySelectorAll('.lt-cell-input').forEach(autoResizeTA);

        // Дропдауны (Шаблон и Тема)
        const closeAllDds = () => boxEl.querySelectorAll('.lt-dd.open').forEach(d => d.classList.remove('open'));
        boxEl.querySelectorAll('.lt-dd').forEach(dd => {
            dd.querySelector('.lt-dd-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                const wasOpen = dd.classList.contains('open');
                closeAllDds();
                if (!wasOpen) dd.classList.add('open');
            });
        });

        boxEl.querySelectorAll('[data-preset]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const pr = TABLE_PRESETS.find(p => p.id === btn.dataset.preset);
                if (pr) {
                    layer.cells = cloneCells(pr.cells);
                    layer.hasHeader = pr.hasHeader;
                    layer.theme = pr.theme || layer.theme;
                    layer.cellStyles = {};
                    const newCols = layer.cells[0].length;
                    layer.colWeights = new Array(newCols).fill(1 / newCols);
                    layer.width = Math.max(380, newCols * 132);
                    layer.height = Math.max(160, layer.cells.length * 46);
                    activeR = 0;
                    activeC = 0;
                    position();
                    render(true);
                }
            });
        });

        boxEl.querySelectorAll('[data-theme]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (TABLE_THEMES[btn.dataset.theme]) {
                    layer.theme = btn.dataset.theme;
                    render(true);
                }
            });
        });

        // Двойной клик по уголку сетки — сброс ширины всех столбцов к равным
        const cornerTh = boxEl.querySelector('.lt-corner-th');
        if (cornerTh) {
            cornerTh.addEventListener('dblclick', () => {
                layer.colWeights = new Array(cols).fill(1 / cols);
                render(true);
            });
        }

        // Клик по заголовку строки/столбца фокусирует первую ячейку
        boxEl.querySelectorAll('.lt-col-th').forEach(th => {
            th.addEventListener('click', (e) => {
                if (e.target.closest('.lt-col-resizer')) return;
                focusCell(activeR, Number(th.dataset.c));
            });
        });
        boxEl.querySelectorAll('.lt-row-th').forEach(th => {
            th.addEventListener('click', () => focusCell(Number(th.dataset.r), activeC));
        });

        // Перетаскивание границ столбцов для настройки ширины колонок
        boxEl.querySelectorAll('.lt-col-resizer').forEach(handle => {
            handle.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                layer.colWeights = new Array(cols).fill(1 / cols);
                render(true);
            });
            handle.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
                e.preventDefault();
                const ci = Number(handle.dataset.resizer);
                const tableEl = boxEl.querySelector('.lt-table-grid');
                const totalW = Math.max(120, (tableEl ? tableEl.getBoundingClientRect().width : 360) - 26);
                const startX = e.clientX;
                const startW1 = layer.colWeights[ci];
                const startW2 = layer.colWeights[ci + 1];
                const minW = 0.08;
                const colEls = boxEl.querySelectorAll('.lt-table-grid colgroup col');

                const onMove = (me) => {
                    const dxFrac = (me.clientX - startX) / totalW;
                    let nw1 = startW1 + dxFrac;
                    let nw2 = startW2 - dxFrac;
                    if (nw1 < minW) { nw2 -= (minW - nw1); nw1 = minW; }
                    if (nw2 < minW) { nw1 -= (minW - nw2); nw2 = minW; }
                    layer.colWeights[ci] = Math.max(minW, nw1);
                    layer.colWeights[ci + 1] = Math.max(minW, nw2);
                    if (colEls[ci + 1]) colEls[ci + 1].style.width = `${(layer.colWeights[ci] * 100).toFixed(2)}%`;
                    if (colEls[ci + 2]) colEls[ci + 2].style.width = `${(layer.colWeights[ci + 1] * 100).toFixed(2)}%`;
                };
                const onUp = () => {
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                    layer.colWeights = normalizeColWeights(layer.colWeights, cols);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
            });
        });

        // Действия панели инструментов
        boxEl.querySelectorAll('[data-act]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const act = btn.dataset.act;
                const rCount = layer.cells.length;
                const cCount = Math.max(1, layer.cells[0]?.length || 1);
                const avgRowH = Math.max(30, (layer.height || 160) / rCount);
                const avgColW = Math.max(80, (layer.width || 380) / cCount);

                if (act === 'row-above' && rCount < 20) {
                    layer.cells.splice(activeR, 0, new Array(cCount).fill(''));
                    layer.cellStyles = shiftCellStyles(layer.cellStyles, { insertRowAt: activeR });
                    layer.height = Math.round((layer.height || 160) + avgRowH);
                    position(); render(true);
                } else if ((act === 'row-below' || act === 'quick-add-row') && rCount < 20) {
                    const insertAt = act === 'quick-add-row' ? rCount : activeR + 1;
                    layer.cells.splice(insertAt, 0, new Array(cCount).fill(''));
                    layer.cellStyles = shiftCellStyles(layer.cellStyles, { insertRowAt: insertAt });
                    layer.height = Math.round((layer.height || 160) + avgRowH);
                    activeR = insertAt;
                    position(); render(true);
                } else if (act === 'row-del' && rCount > 1) {
                    layer.cells.splice(activeR, 1);
                    layer.cellStyles = shiftCellStyles(layer.cellStyles, { removeRowAt: activeR });
                    layer.height = Math.max(60, Math.round((layer.height || 160) - avgRowH));
                    activeR = Math.min(activeR, layer.cells.length - 1);
                    position(); render(true);
                } else if (act === 'col-left' && cCount < 12) {
                    layer.cells.forEach(r => r.splice(activeC, 0, ''));
                    const wts = normalizeColWeights(layer.colWeights, cCount);
                    wts.splice(activeC, 0, 1 / (cCount + 1));
                    layer.colWeights = normalizeColWeights(wts, cCount + 1);
                    layer.cellStyles = shiftCellStyles(layer.cellStyles, { insertColAt: activeC });
                    layer.width = Math.round((layer.width || 380) + avgColW);
                    position(); render(true);
                } else if ((act === 'col-right' || act === 'quick-add-col') && cCount < 12) {
                    const insertAt = act === 'quick-add-col' ? cCount : activeC + 1;
                    layer.cells.forEach(r => r.splice(insertAt, 0, ''));
                    const wts = normalizeColWeights(layer.colWeights, cCount);
                    wts.splice(insertAt, 0, 1 / (cCount + 1));
                    layer.colWeights = normalizeColWeights(wts, cCount + 1);
                    layer.cellStyles = shiftCellStyles(layer.cellStyles, { insertColAt: insertAt });
                    layer.width = Math.round((layer.width || 380) + avgColW);
                    activeC = insertAt;
                    position(); render(true);
                } else if (act === 'col-del' && cCount > 1) {
                    layer.cells.forEach(r => r.splice(activeC, 1));
                    const wts = normalizeColWeights(layer.colWeights, cCount);
                    wts.splice(activeC, 1);
                    layer.colWeights = normalizeColWeights(wts, cCount - 1);
                    layer.cellStyles = shiftCellStyles(layer.cellStyles, { removeColAt: activeC });
                    layer.width = Math.max(150, Math.round((layer.width || 380) - avgColW));
                    activeC = Math.min(activeC, cCount - 2);
                    position(); render(true);
                } else if (act === 'header') {
                    layer.hasHeader = layer.hasHeader === false;
                    render(true);
                } else if (act === 'striped') {
                    layer.striped = layer.striped === false;
                    render(true);
                } else if (act === 'font-dec') {
                    layer.fontSize = Math.max(8, Math.round((Number(layer.fontSize) || 15) - 2));
                    render(true);
                } else if (act === 'font-inc') {
                    layer.fontSize = Math.min(36, Math.round((Number(layer.fontSize) || 15) + 2));
                    render(true);
                } else if (act === 'cell-bold') {
                    const st = getCellStyle(activeR, activeC);
                    const isHead = layer.hasHeader !== false && activeR === 0;
                    const curBold = st.bold !== undefined ? st.bold : isHead;
                    patchCellStyle(activeR, activeC, { bold: !curBold });
                    render(true);
                } else if (act === 'clear-cells') {
                    layer.cells = layer.cells.map(row => row.map(() => ''));
                    render(true);
                } else if (act === 'done') {
                    finish(true);
                }
            });
        });

        // Выравнивание и цвет ячейки
        boxEl.querySelectorAll('[data-align]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                patchCellStyle(activeR, activeC, { align: btn.dataset.align });
                render(true);
            });
        });
        boxEl.querySelectorAll('[data-bg]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                patchCellStyle(activeR, activeC, { bg: btn.dataset.bg });
                render(true);
            });
        });

        // Ввод, навигация и вставка из Excel / Google Sheets
        boxEl.querySelectorAll('.lt-cell-input').forEach(inp => {
            const ri = Number(inp.dataset.r);
            const ci = Number(inp.dataset.c);

            inp.addEventListener('focus', () => {
                activeR = ri;
                activeC = ci;
                updateContextBar();
                highlightActiveHeaders();
            });

            inp.addEventListener('input', () => {
                if (layer.cells[ri]) layer.cells[ri][ci] = inp.value;
                autoResizeTA(inp);
            });

            inp.addEventListener('paste', (e) => {
                const raw = e.clipboardData?.getData('text/plain') || '';
                if (!raw.includes('\t') && !raw.includes('\n')) return;
                e.preventDefault();
                const pastedRows = raw.replace(/\r/g, '').split('\n').filter((line, idx, arr) => idx < arr.length - 1 || line.length > 0);
                if (!pastedRows.length) return;
                const matrix = pastedRows.map(line => line.split('\t'));
                const neededRows = Math.min(20, ri + matrix.length);
                const neededCols = Math.min(12, Math.max(layer.cells[0].length, ci + Math.max(...matrix.map(r => r.length))));

                while (layer.cells.length < neededRows) {
                    layer.cells.push(new Array(layer.cells[0].length).fill(''));
                    layer.height = Math.round((layer.height || 160) + 42);
                }
                if (neededCols > layer.cells[0].length) {
                    const diff = neededCols - layer.cells[0].length;
                    layer.cells.forEach(r => { for (let k = 0; k < diff; k++) r.push(''); });
                    layer.colWeights = new Array(neededCols).fill(1 / neededCols);
                    layer.width = Math.round((layer.width || 380) + diff * 105);
                }
                for (let pr = 0; pr < matrix.length && ri + pr < 20; pr++) {
                    for (let pc = 0; pc < matrix[pr].length && ci + pc < 12; pc++) {
                        layer.cells[ri + pr][ci + pc] = matrix[pr][pc];
                    }
                }
                position();
                render(true);
            });

            inp.addEventListener('keydown', (e) => {
                e.stopPropagation();
                if (e.key === 'Escape') {
                    e.preventDefault();
                    finish(true);
                    return;
                }
                if (e.key === 'Tab') {
                    e.preventDefault();
                    if (e.shiftKey) {
                        if (ci > 0) focusCell(ri, ci - 1, true);
                        else if (ri > 0) focusCell(ri - 1, cols - 1, true);
                    } else {
                        if (ci + 1 < cols) focusCell(ri, ci + 1, true);
                        else if (ri + 1 < rows) focusCell(ri + 1, 0, true);
                        else if (rows < 20) {
                            // Tab в последней ячейке удобно добавляет новую строку!
                            layer.cells.push(new Array(cols).fill(''));
                            layer.height = Math.round((layer.height || 160) + Math.max(30, (layer.height || 160) / rows));
                            activeR = rows;
                            activeC = 0;
                            position();
                            render(true);
                        }
                    }
                } else if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (ri + 1 < rows) focusCell(ri + 1, ci, true);
                    else finish(true);
                } else if (e.key === 'ArrowDown' && ri + 1 < rows && inp.selectionEnd === inp.value.length) {
                    e.preventDefault();
                    focusCell(ri + 1, ci);
                } else if (e.key === 'ArrowUp' && ri > 0 && inp.selectionStart === 0) {
                    e.preventDefault();
                    focusCell(ri - 1, ci);
                }
            });
        });

        updateContextBar();
        if (restoreFocus) {
            const target = boxEl.querySelector(`.lt-cell-input[data-r="${activeR}"][data-c="${activeC}"]`);
            if (target) target.focus();
        }
    };

    const position = () => {
        const zoom = canvasState.zoom || 1;
        const rect = canvasState.canvas ? canvasState.canvas.getBoundingClientRect() : { left: 0, top: 0 };
        const w = Math.max(520, Math.min(window.innerWidth - 24, Math.round((layer.width || 460) * zoom + 56)));
        const approxH = Math.max(240, Math.min(window.innerHeight - 24, Math.round((layer.height || 180) * zoom + 128)));
        const rawLeft = rect.left + layer.x * zoom + (canvasState.panX || 0) - 24;
        const rawTop = rect.top + layer.y * zoom + (canvasState.panY || 0) - 86;
        boxEl.style.left = `${Math.round(Math.max(12, Math.min(window.innerWidth - w - 12, rawLeft)))}px`;
        boxEl.style.top = `${Math.round(Math.max(12, Math.min(window.innerHeight - approxH - 12, rawTop)))}px`;
        boxEl.style.width = `${w}px`;
    };

    ['pointerdown', 'mousedown', 'wheel'].forEach(ev => {
        boxEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev !== 'wheel' });
    });

    boxEl.addEventListener('click', (e) => {
        if (!e.target.closest('.lt-dd')) {
            boxEl.querySelectorAll('.lt-dd.open').forEach(d => d.classList.remove('open'));
        }
    });

    document.body.appendChild(boxEl);
    position();
    render(true);

    const onOutside = (e) => {
        if (!boxEl.contains(e.target)) finish(true);
    };
    setTimeout(() => {
        if (activeTableSession && activeTableSession.el === boxEl) {
            window.addEventListener('pointerdown', onOutside, true);
        }
    }, 30);

    function finish(commit) {
        if (!activeTableSession || activeTableSession.el !== boxEl) return;
        window.removeEventListener('pointerdown', onOutside, true);
        boxEl.remove();
        activeTableSession = null;

        layer.isEditing = false;
        canvasState.isEditingWidget = false;
        if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
        if (commit && canvasState.saveState) {
            const after = cloneLayersForAction([layer]);
            if (JSON.stringify(before) !== JSON.stringify(after)) {
                canvasState.saveState({ type: 'update', before, after });
            }
        }
        if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
        if (canvasState.redraw) canvasState.redraw();
        if (canvasState.saveViewState) canvasState.saveViewState();
    }

    activeTableSession = { layer, el: boxEl, finish };
}

export function openNewTable(canvasState, opts = {}) {
    const layer = createTableLayer(opts);
    addTableToBoard(canvasState, layer);
    startInlineTableEditing(canvasState, layer);
    return layer;
}
// --- END OF FILE js/tableLayer.js ---
