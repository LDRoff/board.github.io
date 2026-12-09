// --- START OF FILE js/curtainLayer.js ---
// Шторка «Скрытый ответ»: закрывает решение/ответ на доске и открывается в 1 клик (двойной клик или кнопка на панели).

import { cloneLayersForAction } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

export const CURTAIN_THEMES = [
    { id: 'violet', name: 'Фиолетовая', bg: '#6366f1', bgDark: '#4f46e5', stripe: 'rgba(255,255,255,0.12)', text: '#ffffff' },
    { id: 'blue',   name: 'Синяя',      bg: '#2563eb', bgDark: '#1d4ed8', stripe: 'rgba(255,255,255,0.12)', text: '#ffffff' },
    { id: 'green',  name: 'Зелёная',    bg: '#16a34a', bgDark: '#15803d', stripe: 'rgba(255,255,255,0.12)', text: '#ffffff' },
    { id: 'slate',  name: 'Серая',      bg: '#334155', bgDark: '#1e293b', stripe: 'rgba(255,255,255,0.10)', text: '#f8fafc' },
];

export function createCurtainLayer(opts = {}) {
    const width = opts.width || 360;
    const height = opts.height || 140;
    return {
        id: `curtain_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'curtain',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width,
        height,
        rotation: 0,
        revealed: false,
        colorTheme: opts.colorTheme || 'violet',
        label: opts.label || 'Ответ скрыт',
    };
}

export function addCurtainToBoard(canvasState, layer) {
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

export function toggleCurtainReveal(canvasState, layer) {
    if (!canvasState || !layer || layer.type !== 'curtain') return;
    const before = cloneLayersForAction([layer]);
    layer.revealed = !layer.revealed;
    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([layer]) });
    }
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.saveViewState) canvasState.saveViewState();
}

export function cycleCurtainTheme(canvasState, layer) {
    if (!canvasState || !layer || layer.type !== 'curtain') return;
    const before = cloneLayersForAction([layer]);
    const idx = CURTAIN_THEMES.findIndex(t => t.id === layer.colorTheme);
    layer.colorTheme = CURTAIN_THEMES[(idx + 1) % CURTAIN_THEMES.length].id;
    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([layer]) });
    }
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
}

function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
}

export function drawCurtainLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    const dark = theme === 'dark';
    const ct = CURTAIN_THEMES.find(t => t.id === layer.colorTheme) || CURTAIN_THEMES[0];
    const x = layer.x;
    const y = layer.y;
    const w = Math.max(120, layer.width || 360);
    const h = Math.max(48, layer.height || 140);

    ctx.save();

    if (layer.revealed) {
        // Открытая шторка: аккуратная пунктирная рамка + верхняя плашка, ответ под ней полностью виден!
        drawRoundedRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 14);
        ctx.strokeStyle = ct.bg;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        const barH = 26;
        drawRoundedRect(ctx, x, y, Math.min(w, 210), barH, 10);
        ctx.fillStyle = ct.bg;
        ctx.globalAlpha = 0.85;
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.font = '600 11.5px Inter, Roboto, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('Ответ открыт · 2× клик скрыть', x + 10, y + barH / 2 + 0.5);
        ctx.restore();
        return;
    }

    // Закрытая шторка: полностью перекрывает решение под ней
    drawRoundedRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = dark ? ct.bgDark : ct.bg;
    ctx.fill();

    ctx.save();
    ctx.clip();
    // Диагональные мягкие полоски (узнаваемый стиль «спойлера»)
    ctx.strokeStyle = ct.stripe;
    ctx.lineWidth = 10;
    const step = 28;
    ctx.beginPath();
    for (let d = -h; d < w + h; d += step) {
        ctx.moveTo(x + d, y);
        ctx.lineTo(x + d - h, y + h);
    }
    ctx.stroke();
    ctx.restore();

    // Центральная подпись
    const label = layer.label || 'Ответ скрыт';
    ctx.font = '700 15px Inter, Roboto, sans-serif';
    ctx.fillStyle = ct.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 - (h > 80 ? 8 : 0));

    if (h > 80) {
        ctx.font = '500 11.5px Inter, Roboto, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.fillText('Двойной клик — показать ответ', x + w / 2, y + h / 2 + 14);
    }

    ctx.restore();
}
// --- END OF FILE js/curtainLayer.js ---
