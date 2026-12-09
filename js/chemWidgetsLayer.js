// --- START OF FILE js/chemWidgetsLayer.js ---
// Интерактивные химические виджеты прямо на доске (векторные, WebRTC-совместимые, с прямым кликом по ячейкам):
// 1) Таблица Менделеева ('periodicTable') — 118 эл., прямой двойной клик по любой клетке, фильтры, вынос карточки.
// 2) Интерактивная карточка элемента ('chemElement') — p+/n0/e-, степени окисления, ЭО, оксиды, модель атома Бора, конфигурация.
// 3) Таблица растворимости ('solubilityTable') — прямой двойной клик по любой ячейке, формула осадка и M.

import { cloneLayersForAction } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';
import {
    ELEMENTS,
    CAT_LABELS,
    getElementDetails,
    getRomanGroup,
    SOL_CATIONS,
    SOL_ANIONS,
    SOL_MATRIX,
    buildCompoundFormula,
    calculateMolarMass,
} from './chemistryTools.js?v=1.4.26';

const CAT_COLORS = {
    alkali:    { light: '#fee2e2', dark: 'rgba(239, 68, 68, 0.34)',  accent: '#dc2626' },
    alkearth:  { light: '#ffedd5', dark: 'rgba(249, 115, 22, 0.34)', accent: '#ea580c' },
    trans:     { light: '#fef3c7', dark: 'rgba(234, 179, 8, 0.28)',  accent: '#ca8a04' },
    post:      { light: '#dcfce7', dark: 'rgba(34, 197, 94, 0.30)',  accent: '#16a34a' },
    metalloid: { light: '#ccfbf1', dark: 'rgba(20, 184, 166, 0.32)', accent: '#0d9488' },
    nonmetal:  { light: '#dbeafe', dark: 'rgba(59, 130, 246, 0.34)', accent: '#2563eb' },
    halogen:   { light: '#e0e7ff', dark: 'rgba(99, 102, 241, 0.36)', accent: '#4f46e5' },
    noble:     { light: '#f3e8ff', dark: 'rgba(168, 85, 247, 0.34)', accent: '#9333ea' },
    lanth:     { light: '#fce7f3', dark: 'rgba(236, 72, 153, 0.30)', accent: '#db2777' },
    act:       { light: '#ffe4e6', dark: 'rgba(244, 63, 94, 0.30)',  accent: '#e11d48' },
};

const METAL_CATS = new Set(['alkali', 'alkearth', 'trans', 'post', 'lanth', 'act']);
const NONMETAL_CATS = new Set(['nonmetal', 'halogen', 'noble']);

function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
}

function pushWidgetToBoard(canvasState, layer) {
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
    if (canvasState.activeTool !== 'select') {
        const selectBtn = document.querySelector('button[data-tool="select"]');
        if (selectBtn) {
            canvasState.activeTool = 'select';
            document.querySelectorAll('.toolbar button').forEach(btn => btn.classList.remove('active'));
            selectBtn.classList.add('active');
            if (canvasState.canvas) {
                canvasState.canvas.style.cursor = 'default';
                canvasState.canvas.classList.remove('cursor-brush', 'cursor-eraser');
            }
        }
    }
    canvasState.selectedLayers = [layer];
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
    return layer;
}

export function findElementByQuery(query) {
    const q = String(query ?? '').trim().toLowerCase();
    if (!q) return null;
    const zNum = Number(q);
    if (Number.isInteger(zNum) && zNum >= 1 && zNum <= 118) {
        return ELEMENTS.find(e => e.z === zNum) || null;
    }
    return ELEMENTS.find(e => e.sym.toLowerCase() === q)
        || ELEMENTS.find(e => e.name.toLowerCase() === q)
        || ELEMENTS.find(e => e.name.toLowerCase().startsWith(q))
        || ELEMENTS.find(e => e.sym.toLowerCase().startsWith(q) || e.name.toLowerCase().includes(q))
        || null;
}

// ============================================================================
// 1. ВИДЖЕТ КАРТОЧКИ ЭЛЕМЕНТА ('chemElement') — богатая научная карточка + Бор!
// ============================================================================
export function createChemElementLayer(opts = {}) {
    const el = ELEMENTS.find(e => e.z === Number(opts.z)) || ELEMENTS[25]; // Fe
    const width = opts.width || 400;
    const height = opts.height || 285;
    return {
        id: `chemel_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'chemElement',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width,
        height,
        rotation: 0,
        z: el.z,
        showBohr: opts.showBohr !== false,
        showParticles: opts.showParticles !== false,
        showOxidation: opts.showOxidation !== false,
        showConfig: opts.showConfig !== false,
        useEgeMass: opts.useEgeMass !== false,
    };
}

export function addChemElementToBoard(canvasState, opts = {}) {
    const layer = createChemElementLayer(opts);
    return pushWidgetToBoard(canvasState, layer);
}

export function drawChemElementLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    const dark = theme === 'dark';
    const el = ELEMENTS.find(e => e.z === Number(layer.z)) || ELEMENTS[0];
    const pal = CAT_COLORS[el.cat] || CAT_COLORS.nonmetal;
    const d = getElementDetails(el);

    const w = Math.max(290, layer.width || 400);
    const h = Math.max(210, layer.height || 285);

    const cardBg = dark ? '#0f172a' : '#ffffff';
    const borderCol = dark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(15, 23, 42, 0.14)';
    const textCol = dark ? '#f8fafc' : '#0f172a';
    const subCol = dark ? '#94a3b8' : '#64748b';
    const pillBg = dark ? 'rgba(30, 41, 59, 0.85)' : '#f8fafc';

    ctx.save();
    ctx.translate(layer.x, layer.y);

    drawRoundedRect(ctx, 0.5, 0.5, w - 1, h - 1, 16);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.clip();

    // Верхняя шапка категории
    const headH = 34;
    ctx.fillStyle = dark ? pal.dark : pal.light;
    ctx.fillRect(0, 0, w, headH);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(0, 0, 5, h);

    ctx.font = '700 12px "Inter", system-ui, sans-serif';
    ctx.fillStyle = dark ? '#f8fafc' : pal.accent;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(CAT_LABELS[el.cat] || '', 14, headH / 2);

    ctx.font = '700 11.5px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = dark ? '#e2e8f0' : '#334155';
    ctx.textAlign = 'right';
    ctx.fillText(`Пер. ${el.period} · ${d.romanGroup}`, w - 12, headH / 2);

    const footH = layer.showConfig !== false ? 36 : 0;
    const showBohr = layer.showBohr !== false && w >= 290;
    const leftW = showBohr ? Math.round(w * 0.56) : (w - 14);

    // Z, Символ, Название + Латынь, Ar
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '800 15px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = pal.accent;
    ctx.fillText(`Z = ${el.z}`, 16, headH + 10);

    ctx.font = '800 44px "Inter", system-ui, sans-serif';
    ctx.fillStyle = textCol;
    ctx.fillText(el.sym, 16, headH + 26);

    let curY = headH + 76;
    ctx.font = '700 16px "Inter", system-ui, sans-serif';
    ctx.fillStyle = textCol;
    ctx.fillText(el.name + (d.latin ? ` (${d.latin})` : ''), 16, curY, leftW - 18);
    curY += 22;

    const arStr = layer.useEgeMass !== false
        ? `Ar (ЕГЭ) = ${el.egeMass}  ·  точн. ${el.mass}`
        : `Ar = ${el.mass}`;
    ctx.font = '600 11.5px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = subCol;
    ctx.fillText(arStr, 16, curY, leftW - 18);
    curY += 20;

    if (layer.showParticles !== false) {
        drawRoundedRect(ctx, 14, curY, leftW - 20, 24, 7);
        ctx.fillStyle = pillBg;
        ctx.fill();
        ctx.font = '700 11px "JetBrains Mono", Consolas, monospace';
        ctx.fillStyle = textCol;
        ctx.textBaseline = 'middle';
        ctx.fillText(`p⁺ ${d.protons}   n⁰ ${d.neutrons}   e⁻ ${d.electrons}`, 22, curY + 12, leftW - 34);
        curY += 30;
    }

    if (layer.showOxidation !== false) {
        ctx.textBaseline = 'top';
        ctx.font = '600 11px "Inter", sans-serif';
        ctx.fillStyle = subCol;
        ctx.fillText(`Ст. окисл.: `, 16, curY);
        ctx.font = '700 11.5px "JetBrains Mono", Consolas, monospace';
        ctx.fillStyle = textCol;
        ctx.fillText(d.oxidation, 82, curY, leftW - 88);
        curY += 18;

        const enTxt = d.en !== null ? `ЭО: ${d.en}` : 'ЭО: —';
        ctx.font = '600 11px "Inter", sans-serif';
        ctx.fillStyle = subCol;
        ctx.fillText(`${enTxt}  ·  Оксид: ${d.oxideType}`, 16, curY, leftW - 18);
    }

    // Правая колонка: модель электронных оболочек Бора
    if (showBohr) {
        const bx = leftW + 4;
        const bw = w - bx - 10;
        const bh = h - headH - footH - 8;
        const bcx = bx + bw / 2;
        const bcy = headH + bh / 2 + 4;
        const maxR = Math.max(28, Math.min(bw, bh) * 0.44);
        const numShells = Math.max(1, d.shells.length);
        const innerR = Math.min(17, maxR * 0.30);

        d.shells.forEach((cnt, si) => {
            const r = numShells === 1 ? maxR * 0.72 : innerR + ((si + 1) / numShells) * (maxR - innerR);
            ctx.beginPath();
            ctx.arc(bcx, bcy, r, 0, Math.PI * 2);
            ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.36)' : 'rgba(100, 116, 139, 0.30)';
            ctx.lineWidth = 1.15;
            ctx.stroke();

            const drawDots = Math.min(cnt, 24);
            const dotR = numShells > 5 ? 2.1 : 2.8;
            ctx.fillStyle = si === numShells - 1 ? pal.accent : (dark ? '#60a5fa' : '#3b82f6');
            for (let k = 0; k < drawDots; k++) {
                const a = -Math.PI / 2 + (2 * Math.PI * k) / drawDots;
                ctx.beginPath();
                ctx.arc(bcx + r * Math.cos(a), bcy + r * Math.sin(a), dotR, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        ctx.beginPath();
        ctx.arc(bcx, bcy, Math.max(11, innerR * 0.78), 0, Math.PI * 2);
        ctx.fillStyle = pal.accent;
        ctx.fill();
        ctx.font = '700 10.5px "JetBrains Mono", Consolas, monospace';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`+${el.z}`, bcx, bcy + 0.5);
    }

    // Нижняя полоса: электронная конфигурация и слои
    if (footH > 0) {
        const fy = h - footH;
        ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.8)' : '#f8fafc';
        ctx.fillRect(5, fy, w - 5, footH);
        ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)';
        ctx.fillRect(5, fy, w - 5, 1);

        ctx.font = '600 11.5px "JetBrains Mono", Consolas, monospace';
        ctx.fillStyle = dark ? '#c4b5fd' : '#4338ca';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(d.config, 14, fy + footH / 2, w - 120);

        ctx.font = '700 11.5px "JetBrains Mono", Consolas, monospace';
        ctx.fillStyle = subCol;
        ctx.textAlign = 'right';
        ctx.fillText(`[${d.shells.join(', ')}]`, w - 12, fy + footH / 2);
    }

    ctx.restore();
}

// ============================================================================
// 2. ТАБЛИЦА МЕНДЕЛЕЕВА НА ДОСКЕ ('periodicTable') — с прямым кликом по клеткам!
// ============================================================================
function getPeriodicGridMetrics(layer) {
    const w = Math.max(580, layer.width || 940);
    const h = Math.max(360, layer.height || 550);
    const headH = 54;
    const padX = 12, padY = 10, leftLblW = 20, topLblH = 22, gap = 2.5, fGapY = 10;
    const gridW = w - padX * 2 - leftLblW;
    const gridH = h - headH - padY * 2 - topLblH;
    const cellW = (gridW - gap * 17) / 18;
    const cellH = (gridH - fGapY - gap * 8) / 9;
    const gridX0 = padX + leftLblW;
    const gridY0 = headH + padY + topLblH;
    const fY1 = gridY0 + 7 * (cellH + gap) + fGapY;
    const fY2 = fY1 + cellH + gap;
    return { w, h, headH, padX, padY, leftLblW, topLblH, gap, fGapY, cellW, cellH, gridX0, gridY0, fY1, fY2 };
}

export function hitTestPeriodicTableCell(layer, worldX, worldY) {
    if (!layer) return null;
    const lx = worldX - layer.x;
    const ly = worldY - layer.y;
    const m = getPeriodicGridMetrics(layer);
    if (lx < m.gridX0 || lx > m.w || ly < m.gridY0 || ly > m.h) return null;

    // 7 основных периодов
    for (const el of ELEMENTS) {
        if (el.group > 0) {
            const x = m.gridX0 + (el.group - 1) * (m.cellW + m.gap);
            const y = m.gridY0 + (el.period - 1) * (m.cellH + m.gap);
            if (lx >= x && lx <= x + m.cellW && ly >= y && ly <= y + m.cellH) return el.z;
        }
    }
    // Лантаноиды и актиноиды
    const lanths = ELEMENTS.filter(e => e.z >= 58 && e.z <= 71);
    for (let i = 0; i < lanths.length; i++) {
        const x = m.gridX0 + (i + 3) * (m.cellW + m.gap);
        if (lx >= x && lx <= x + m.cellW && ly >= m.fY1 && ly <= m.fY1 + m.cellH) return lanths[i].z;
    }
    const acts = ELEMENTS.filter(e => e.z >= 90 && e.z <= 103);
    for (let i = 0; i < acts.length; i++) {
        const x = m.gridX0 + (i + 3) * (m.cellW + m.gap);
        if (lx >= x && lx <= x + m.cellW && ly >= m.fY2 && ly <= m.fY2 + m.cellH) return acts[i].z;
    }
    return null;
}

export function createPeriodicTableLayer(opts = {}) {
    const width = opts.width || 940;
    const height = opts.height || 550;
    return {
        id: `ptable_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'periodicTable',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width,
        height,
        rotation: 0,
        selectedZ: Number.isInteger(opts.selectedZ) ? opts.selectedZ : 26,
        filter: opts.filter || 'all',
    };
}

export function addPeriodicTableToBoard(canvasState, opts = {}) {
    const layer = createPeriodicTableLayer(opts);
    return pushWidgetToBoard(canvasState, layer);
}

function elementMatchesFilter(el, filter) {
    if (!filter || filter === 'all') return true;
    if (filter === 'metals') return METAL_CATS.has(el.cat);
    if (filter === 'nonmetals') return NONMETAL_CATS.has(el.cat);
    if (filter.startsWith('period:')) return el.period === Number(filter.split(':')[1]);
    if (filter.startsWith('group:')) return el.group === Number(filter.split(':')[1]);
    return el.cat === filter;
}

export function drawPeriodicTableLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    const dark = theme === 'dark';
    const m = getPeriodicGridMetrics(layer);
    const { w, h, headH, padX, padY, leftLblW, topLblH, gap, cellW, cellH, gridX0, gridY0, fY1, fY2 } = m;

    const cardBg = dark ? '#0f172a' : '#ffffff';
    const borderCol = dark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.14)';
    const textCol = dark ? '#f8fafc' : '#0f172a';
    const subCol = dark ? '#94a3b8' : '#64748b';

    ctx.save();
    ctx.translate(layer.x, layer.y);

    drawRoundedRect(ctx, 0.5, 0.5, w - 1, h - 1, 16);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.clip();

    // Верхний подробный баннер выбранного элемента
    ctx.fillStyle = dark ? '#1e293b' : '#f1f5f9';
    ctx.fillRect(0, 0, w, headH);
    ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)';
    ctx.fillRect(0, headH - 1, w, 1);

    const sel = ELEMENTS.find(e => e.z === Number(layer.selectedZ)) || null;
    ctx.textBaseline = 'middle';
    if (sel) {
        const pal = CAT_COLORS[sel.cat] || CAT_COLORS.nonmetal;
        const d = getElementDetails(sel);
        drawRoundedRect(ctx, 10, 8, 42, 38, 10);
        ctx.fillStyle = pal.accent;
        ctx.fill();
        ctx.font = '800 17px "Inter", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(sel.sym, 31, 27);

        ctx.font = '700 14px "Inter", sans-serif';
        ctx.fillStyle = textCol;
        ctx.textAlign = 'left';
        const line1 = `${sel.z}. ${sel.name}${d.latin ? ` (${d.latin})` : ''}  ·  Ar = ${sel.egeMass} (${sel.mass})  ·  Пер. ${sel.period}, ${d.romanGroup}  ·  ${CAT_LABELS[sel.cat]}`;
        ctx.fillText(line1, 62, 18, w - 76);

        ctx.font = '600 11.5px "JetBrains Mono", Consolas, monospace';
        ctx.fillStyle = dark ? '#a5b4fc' : '#4338ca';
        const line2 = `p⁺=${d.protons} n⁰=${d.neutrons} e⁻=${d.electrons}  |  Ст. окисл.: ${d.oxidation}  |  ЭО: ${d.en ?? '—'}  |  ${d.config}  [${d.shells.join(', ')}]`;
        ctx.fillText(line2, 62, 38, w - 76);
    } else {
        ctx.font = '700 14px "Inter", sans-serif';
        ctx.fillStyle = textCol;
        ctx.textAlign = 'left';
        ctx.fillText('Периодическая система химических элементов Д. И. Менделеева (1 клик — выбрать · 2× — карточка)', 14, headH / 2);
    }

    // Номера групп 1..18 + IA..VIIIA
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let g = 1; g <= 18; g++) {
        const cx = gridX0 + (g - 1) * (cellW + gap) + cellW / 2;
        ctx.font = `700 ${Math.max(8, Math.min(10, cellW * 0.22))}px "JetBrains Mono", monospace`;
        ctx.fillStyle = textCol;
        ctx.fillText(String(g), cx, headH + padY + 6);
        ctx.font = `600 ${Math.max(7, Math.min(8.5, cellW * 0.18))}px "Inter", sans-serif`;
        ctx.fillStyle = subCol;
        ctx.fillText(getRomanGroup(g), cx, headH + padY + 16);
    }
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = subCol;
    for (let p = 1; p <= 7; p++) {
        ctx.fillText(String(p), padX + leftLblW / 2 - 2, gridY0 + (p - 1) * (cellH + gap) + cellH / 2);
    }

    const drawElCell = (el, x, y) => {
        const pal = CAT_COLORS[el.cat] || CAT_COLORS.nonmetal;
        const matched = elementMatchesFilter(el, layer.filter);
        const isSel = sel && sel.z === el.z;
        ctx.save();
        if (!matched) ctx.globalAlpha = 0.2;
        drawRoundedRect(ctx, x, y, cellW, cellH, 5);
        ctx.fillStyle = dark ? pal.dark : pal.light;
        ctx.fill();
        ctx.strokeStyle = isSel ? '#4f46e5' : (dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)');
        ctx.lineWidth = isSel ? 2.6 : 0.8;
        ctx.stroke();

        const zFs = Math.max(7, Math.min(9.5, cellH * 0.20));
        const symFs = Math.max(10, Math.min(15, Math.min(cellW * 0.36, cellH * 0.37)));
        const mFs = Math.max(6.5, Math.min(8.5, cellH * 0.18));

        ctx.fillStyle = dark ? '#e2e8f0' : '#334155';
        ctx.font = `600 ${zFs}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(String(el.z), x + 3, y + 2);

        ctx.fillStyle = dark ? '#ffffff' : '#0f172a';
        ctx.font = `800 ${symFs}px "Inter", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(el.sym, x + cellW / 2, y + cellH * 0.52);

        if (cellH >= 32) {
            ctx.fillStyle = dark ? '#cbd5e1' : '#475569';
            ctx.font = `500 ${mFs}px "JetBrains Mono", monospace`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
            ctx.fillText(String(el.egeMass), x + cellW / 2, y + cellH - 2);
        }
        ctx.restore();
    };

    ELEMENTS.forEach(el => {
        if (el.group > 0) drawElCell(el, gridX0 + (el.group - 1) * (cellW + gap), gridY0 + (el.period - 1) * (cellH + gap));
    });

    const lanths = ELEMENTS.filter(e => e.z >= 58 && e.z <= 71);
    const acts = ELEMENTS.filter(e => e.z >= 90 && e.z <= 103);
    ctx.font = '700 10px "Inter", sans-serif'; ctx.fillStyle = subCol;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('La*', gridX0 + 3 * (cellW + gap) - 6, fY1 + cellH / 2);
    ctx.fillText('Ac**', gridX0 + 3 * (cellW + gap) - 6, fY2 + cellH / 2);
    lanths.forEach((el, i) => drawElCell(el, gridX0 + (i + 3) * (cellW + gap), fY1));
    acts.forEach((el, i) => drawElCell(el, gridX0 + (i + 3) * (cellW + gap), fY2));

    ctx.restore();
}

// ============================================================================
// 3. ТАБЛИЦА РАСТВОРИМОСТИ НА ДОСКЕ ('solubilityTable') — с прямым кликом!
// ============================================================================
export function hitTestSolubilityTableCell(layer, worldX, worldY) {
    if (!layer) return null;
    const lx = worldX - layer.x;
    const ly = worldY - layer.y;
    const w = Math.max(460, layer.width || 720);
    const h = Math.max(280, layer.height || 440);
    const barH = 38;
    const firstColW = Math.max(56, w * 0.11);
    const colW = (w - firstColW) / SOL_CATIONS.length;
    const rowH = (h - barH) / (SOL_ANIONS.length + 1);
    if (lx < firstColW || lx > w || ly < barH + rowH || ly > h) return null;
    const c = Math.floor((lx - firstColW) / colW);
    const r = Math.floor((ly - barH - rowH) / rowH);
    if (r < 0 || r >= SOL_ANIONS.length || c < 0 || c >= SOL_CATIONS.length) return null;
    return { r, c };
}

export function createSolubilityTableLayer(opts = {}) {
    const width = opts.width || 720;
    const height = opts.height || 440;
    return {
        id: `soltab_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'solubilityTable',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width, height, rotation: 0,
        selectedR: Number.isInteger(opts.selectedR) ? opts.selectedR : 7,
        selectedC: Number.isInteger(opts.selectedC) ? opts.selectedC : 5,
    };
}

export function addSolubilityTableToBoard(canvasState, opts = {}) {
    return pushWidgetToBoard(canvasState, createSolubilityTableLayer(opts));
}

export function drawSolubilityTableLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    const dark = theme === 'dark';
    const w = Math.max(460, layer.width || 720);
    const h = Math.max(280, layer.height || 440);
    const selR = Number.isInteger(layer.selectedR) ? Math.max(-1, Math.min(SOL_ANIONS.length - 1, layer.selectedR)) : -1;
    const selC = Number.isInteger(layer.selectedC) ? Math.max(-1, Math.min(SOL_CATIONS.length - 1, layer.selectedC)) : -1;

    const cardBg = dark ? '#0f172a' : '#ffffff';
    const borderCol = dark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.14)';
    const gridCol = dark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.1)';
    const headBg = dark ? '#1e293b' : '#f1f5f9';
    const textCol = dark ? '#f8fafc' : '#0f172a';

    ctx.save();
    ctx.translate(layer.x, layer.y);

    drawRoundedRect(ctx, 0.5, 0.5, w - 1, h - 1, 14);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.clip();

    const barH = 38;
    ctx.fillStyle = headBg; ctx.fillRect(0, 0, w, barH);
    ctx.fillStyle = gridCol; ctx.fillRect(0, barH - 1, w, 1);

    ctx.textBaseline = 'middle';
    if (selR >= 0 && selC >= 0) {
        const cat = SOL_CATIONS[selC], an = SOL_ANIONS[selR], code = SOL_MATRIX[selR][selC];
        const comp = buildCompoundFormula(cat, an);
        let massTxt = '';
        try { const m = calculateMolarMass(comp.plain, true); if (m) massTxt = ` · M = ${m.molarMass} г/моль`; } catch (_) {}
        const desc = { 'Р': 'растворимо', 'М': 'малорастворимо', 'Н': 'осадок ↓', '—': 'разлагается водой' }[code] || '';
        ctx.font = '700 13px "Inter", sans-serif'; ctx.fillStyle = textCol; ctx.textAlign = 'left';
        ctx.fillText(`Таблица растворимости:  ${cat.disp} + ${an.disp} → ${comp.pretty} (${desc}${massTxt})`, 14, barH / 2, w - 28);
    } else {
        ctx.font = '700 13.5px "Inter", sans-serif'; ctx.fillStyle = textCol; ctx.textAlign = 'left';
        ctx.fillText('Таблица растворимости кислот, оснований и солей в воде', 14, barH / 2);
    }

    const totalRows = SOL_ANIONS.length + 1;
    const firstColW = Math.max(56, w * 0.11);
    const colW = (w - firstColW) / SOL_CATIONS.length;
    const rowH = (h - barH) / totalRows;
    const headFs = Math.max(8.5, Math.min(11.5, Math.min(colW * 0.27, rowH * 0.44)));
    const cellFs = Math.max(9, Math.min(12.5, Math.min(colW * 0.34, rowH * 0.48)));

    ctx.fillStyle = headBg;
    ctx.fillRect(0, barH, w, rowH);
    ctx.fillRect(0, barH, firstColW, h - barH);

    if (selR >= 0) { ctx.fillStyle = dark ? 'rgba(99, 102, 241, 0.2)' : 'rgba(99, 102, 241, 0.1)'; ctx.fillRect(0, barH + (selR + 1) * rowH, w, rowH); }
    if (selC >= 0) { ctx.fillStyle = dark ? 'rgba(99, 102, 241, 0.2)' : 'rgba(99, 102, 241, 0.1)'; ctx.fillRect(firstColW + selC * colW, barH, colW, h - barH); }

    const codeStyle = (v) => {
        if (v === 'Р') return dark ? { bg: 'rgba(16,185,129,0.22)', fg: '#6ee7b7' } : { bg: 'rgba(16,185,129,0.14)', fg: '#047857' };
        if (v === 'М') return dark ? { bg: 'rgba(245,158,11,0.24)', fg: '#fcd34d' } : { bg: 'rgba(245,158,11,0.16)', fg: '#b45309' };
        if (v === 'Н') return dark ? { bg: 'rgba(244,63,94,0.24)',  fg: '#fda4af' } : { bg: 'rgba(244,63,94,0.15)',  fg: '#be123c' };
        return dark ? { bg: 'rgba(148,163,184,0.14)', fg: '#94a3b8' } : { bg: 'rgba(148,163,184,0.12)', fg: '#64748b' };
    };

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let r = 0; r < SOL_ANIONS.length; r++) {
        const y = barH + (r + 1) * rowH;
        for (let c = 0; c < SOL_CATIONS.length; c++) {
            const x = firstColW + c * colW;
            const v = SOL_MATRIX[r][c], st = codeStyle(v);
            ctx.fillStyle = st.bg; ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);
            if (r === selR && c === selC) {
                ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 2.4; ctx.strokeRect(x + 1.5, y + 1.5, colW - 3, rowH - 3);
            }
            ctx.font = `800 ${cellFs}px "Inter", sans-serif`; ctx.fillStyle = st.fg;
            ctx.fillText(v, x + colW / 2, y + rowH / 2);
        }
    }

    ctx.strokeStyle = gridCol; ctx.lineWidth = 0.8;
    for (let c = 0; c < SOL_CATIONS.length; c++) {
        const x = Math.round(firstColW + c * colW) + 0.5;
        ctx.beginPath(); ctx.moveTo(x, barH); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let r = 1; r < totalRows; r++) {
        const y = Math.round(barH + r * rowH) + 0.5;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    ctx.font = `700 ${headFs}px "Inter", sans-serif`; ctx.fillStyle = dark ? '#94a3b8' : '#475569';
    ctx.fillText('Ионы', firstColW / 2, barH + rowH / 2);
    SOL_CATIONS.forEach((cat, ci) => {
        ctx.fillStyle = ci === selC ? (dark ? '#a5b4fc' : '#4338ca') : textCol;
        ctx.fillText(cat.disp, firstColW + (ci + 0.5) * colW, barH + rowH / 2);
    });
    SOL_ANIONS.forEach((an, ri) => {
        ctx.fillStyle = ri === selR ? (dark ? '#a5b4fc' : '#4338ca') : textCol;
        ctx.fillText(an.disp, firstColW / 2, barH + (ri + 1.5) * rowH);
    });
    ctx.restore();
}

// ============================================================================
// 4. ИНЛАЙН-ПАНЕЛИ (.lt-math-editor!) — удобно для живого объяснения и WebRTC
// ============================================================================
let activeChemWidgetSession = null;

export function finishInlineChemWidgetEditing(commit = true) {
    if (activeChemWidgetSession) activeChemWidgetSession.finish(commit);
}

export function startInlineChemWidgetEditing(canvasState, layer) {
    if (!canvasState || !layer) return;
    if (activeChemWidgetSession && activeChemWidgetSession.layer.id === layer.id) return;
    if (activeChemWidgetSession) activeChemWidgetSession.finish(true);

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
        const pw = Math.min(600, window.innerWidth - 20);
        const screenX = rect.left + (layer.x + layer.width / 2) * zoom + (canvasState.panX || 0);
        const screenTop = rect.top + layer.y * zoom + (canvasState.panY || 0);
        const screenBottom = rect.top + (layer.y + layer.height) * zoom + (canvasState.panY || 0);
        const ph = panel.offsetHeight || 130;
        const left = Math.max(10, Math.min(window.innerWidth - pw - 10, screenX - pw / 2));
        let top = screenTop - ph - 10;
        if (top < 10) top = Math.min(window.innerHeight - ph - 10, screenBottom + 10);
        panel.style.width = `${pw}px`;
        panel.style.left = `${Math.round(left)}px`;
        panel.style.top = `${Math.round(top)}px`;
    };

    const render = () => {
        if (layer.type === 'chemElement') {
            const cur = ELEMENTS.find(e => e.z === Number(layer.z)) || ELEMENTS[0];
            panel.innerHTML = `
                <div class="lt-inline-bar">
                    <span style="font-size:12px;font-weight:700;">Элемент:</span>
                    <input type="text" class="lt-num-in" style="width:128px;text-align:left;" data-el="elQ" value="${cur.sym}" placeholder="Fe, 26, Кислород">
                    <button type="button" class="lt-mini-btn ${layer.showBohr !== false ? 'active' : ''}" data-tog="showBohr">Атом Бора</button>
                    <button type="button" class="lt-mini-btn ${layer.showParticles !== false ? 'active' : ''}" data-tog="showParticles">p⁺ n⁰ e⁻</button>
                    <button type="button" class="lt-mini-btn ${layer.showOxidation !== false ? 'active' : ''}" data-tog="showOxidation">Ст. окисл./ЭО</button>
                    <button type="button" class="lt-mini-btn ${layer.showConfig !== false ? 'active' : ''}" data-tog="showConfig">Конфиг.</button>
                    <div style="flex:1"></div>
                    <button type="button" class="lt-mini-btn active" data-act="done">Готово</button>
                </div>
                <div class="lt-math-body" style="padding:8px 12px;">
                    <div class="lt-trig-eq-row">
                        ${['H','C','N','O','Na','Mg','Al','S','Cl','K','Ca','Cr','Mn','Fe','Cu','Ag','Au'].map(sym => {
                            const e = ELEMENTS.find(x => x.sym === sym);
                            return `<button type="button" class="lt-chip ${e && e.z === cur.z ? 'active' : ''}" data-pick-z="${e.z}">${e.z} ${e.sym}</button>`;
                        }).join('')}
                    </div>
                </div>
            `;
            const qIn = panel.querySelector('[data-el="elQ"]');
            qIn.addEventListener('keydown', e => e.stopPropagation());
            qIn.addEventListener('input', () => {
                const found = findElementByQuery(qIn.value);
                if (found) { layer.z = found.z; syncBoard(); }
            });
            panel.querySelectorAll('[data-tog]').forEach(b => b.addEventListener('click', () => {
                layer[b.dataset.tog] = !(layer[b.dataset.tog] !== false);
                syncBoard(); render();
            }));
            panel.querySelectorAll('[data-pick-z]').forEach(b => b.addEventListener('click', () => {
                layer.z = Number(b.dataset.pickZ); syncBoard(); render();
            }));
        } else if (layer.type === 'periodicTable') {
            const cur = ELEMENTS.find(e => e.z === Number(layer.selectedZ)) || null;
            const filters = [
                ['all', 'Все'], ['metals', 'Металлы'], ['nonmetals', 'Неметаллы'],
                ['alkali', 'Щелочные'], ['halogen', 'Галогены'], ['noble', 'Инертные'], ['trans', 'd-металлы'],
            ];
            panel.innerHTML = `
                <div class="lt-inline-bar">
                    <input type="text" class="lt-num-in" style="width:130px;text-align:left;" data-el="ptQ" value="${cur ? cur.sym : ''}" placeholder="Элемент: Fe, 26...">
                    ${cur ? `<button type="button" class="lt-mini-btn active" data-act="pop-card" title="Вынести ${cur.sym} отдельной интерактивной карточкой">+ Карточку ${cur.sym}</button>` : ''}
                    <span class="lt-muted-hint" style="margin-left:2px;">1 клик — выбрать · 2× — карточка</span>
                    <div style="flex:1"></div>
                    <button type="button" class="lt-mini-btn active" data-act="done">Готово</button>
                </div>
                <div class="lt-math-body" style="padding:8px 12px;">
                    <div class="lt-trig-eq-row">
                        ${filters.map(([id, lbl]) => `<button type="button" class="lt-chip ${(layer.filter || 'all') === id ? 'active' : ''}" data-flt="${id}">${lbl}</button>`).join('')}
                        ${[1,2,3,4,5,6,7].map(p => `<button type="button" class="lt-chip ${layer.filter === `period:${p}` ? 'active' : ''}" data-flt="period:${p}">${p} пер.</button>`).join('')}
                    </div>
                </div>
            `;
            const qIn = panel.querySelector('[data-el="ptQ"]');
            qIn.addEventListener('keydown', e => e.stopPropagation());
            qIn.addEventListener('input', () => {
                const raw = qIn.value.trim();
                if (!raw) { layer.selectedZ = null; syncBoard(); return; }
                const found = findElementByQuery(raw);
                if (found) { layer.selectedZ = found.z; syncBoard(); }
            });
            panel.querySelectorAll('[data-flt]').forEach(b => b.addEventListener('click', () => {
                layer.filter = b.dataset.flt; syncBoard(); render();
            }));
            panel.querySelector('[data-act="pop-card"]')?.addEventListener('click', () => {
                if (!cur) return;
                finish(true);
                addChemElementToBoard(canvasState, { z: cur.z, x: layer.x + layer.width + 220, y: layer.y + 150 });
            });
        } else if (layer.type === 'solubilityTable') {
            const quickSalts = [
                { lbl: 'BaSO₄ ↓', r: 7, c: 5 }, { lbl: 'AgCl ↓', r: 2, c: 13 },
                { lbl: 'CaCO₃ ↓', r: 9, c: 6 }, { lbl: 'Fe(OH)₃ ↓', r: 0, c: 11 },
                { lbl: 'Cu(OH)₂ ↓', r: 0, c: 12 }, { lbl: 'PbI₂ ↓', r: 4, c: 14 },
                { lbl: 'NaCl (Р)', r: 2, c: 2 },
            ];
            const cat = SOL_CATIONS[layer.selectedC] || SOL_CATIONS[0];
            const an = SOL_ANIONS[layer.selectedR] || SOL_ANIONS[0];
            panel.innerHTML = `
                <div class="lt-inline-bar">
                    <div class="lt-dd" data-el="catDd">
                        <button type="button" class="lt-dd-btn"><span>Катион: ${cat.disp}</span></button>
                        <div class="lt-dd-menu" style="max-height:200px;overflow-y:auto;">
                            ${SOL_CATIONS.map((c, ci) => `<button type="button" class="lt-dd-opt ${ci === layer.selectedC ? 'active' : ''}" data-sc="${ci}">${c.disp}</button>`).join('')}
                        </div>
                    </div>
                    <div class="lt-dd" data-el="anDd">
                        <button type="button" class="lt-dd-btn"><span>Анион: ${an.disp}</span></button>
                        <div class="lt-dd-menu" style="max-height:200px;overflow-y:auto;">
                            ${SOL_ANIONS.map((a, ri) => `<button type="button" class="lt-dd-opt ${ri === layer.selectedR ? 'active' : ''}" data-sr="${ri}">${a.disp}</button>`).join('')}
                        </div>
                    </div>
                    <span class="lt-muted-hint">2× клик по ячейке выбирает соль</span>
                    <div style="flex:1"></div>
                    <button type="button" class="lt-mini-btn active" data-act="done">Готово</button>
                </div>
                <div class="lt-math-body" style="padding:8px 12px;">
                    <div class="lt-trig-eq-row">
                        ${quickSalts.map(s => `<button type="button" class="lt-chip ${layer.selectedR === s.r && layer.selectedC === s.c ? 'active' : ''}" data-qs="${s.r},${s.c}">${s.lbl}</button>`).join('')}
                    </div>
                </div>
            `;
            const catDd = panel.querySelector('[data-el="catDd"]');
            const anDd = panel.querySelector('[data-el="anDd"]');
            catDd.querySelector('.lt-dd-btn').addEventListener('click', (e) => { e.stopPropagation(); anDd.classList.remove('open'); catDd.classList.toggle('open'); });
            anDd.querySelector('.lt-dd-btn').addEventListener('click', (e) => { e.stopPropagation(); catDd.classList.remove('open'); anDd.classList.toggle('open'); });
            panel.querySelectorAll('[data-sc]').forEach(b => b.addEventListener('click', (e) => {
                e.stopPropagation(); layer.selectedC = Number(b.dataset.sc); syncBoard(); render();
            }));
            panel.querySelectorAll('[data-sr]').forEach(b => b.addEventListener('click', (e) => {
                e.stopPropagation(); layer.selectedR = Number(b.dataset.sr); syncBoard(); render();
            }));
            panel.querySelectorAll('[data-qs]').forEach(b => b.addEventListener('click', () => {
                const [r, c] = b.dataset.qs.split(',').map(Number);
                layer.selectedR = r; layer.selectedC = c; syncBoard(); render();
            }));
        }

        panel.querySelector('[data-act="done"]')?.addEventListener('click', () => finish(true));
        positionPanel();
        requestAnimationFrame(positionPanel);
    };

    document.body.appendChild(panel);
    ['pointerdown', 'mousedown', 'wheel'].forEach(ev => panel.addEventListener(ev, e => e.stopPropagation(), { passive: ev !== 'wheel' }));

    const onOutside = (e) => { if (!panel.contains(e.target)) finish(true); };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); finish(true); } };
    setTimeout(() => {
        if (activeChemWidgetSession && activeChemWidgetSession.panel === panel) {
            window.addEventListener('pointerdown', onOutside, true);
        }
    }, 40);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', positionPanel);

    function finish(commit) {
        if (!activeChemWidgetSession || activeChemWidgetSession.panel !== panel) return;
        window.removeEventListener('pointerdown', onOutside, true);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', positionPanel);
        panel.remove();
        activeChemWidgetSession = null;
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

    activeChemWidgetSession = { panel, layer, finish };
    render();
}
// --- END OF FILE js/chemWidgetsLayer.js ---
