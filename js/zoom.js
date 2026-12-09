// js/zoom.js
import * as utils from './utils.js?v=1.4.19';
import { getTransformedBoundingBox } from './geometry.js?v=1.4.19';

export function performZoom(state, callbacks, direction, zoomCenter) {
    const { redrawCallback, saveViewStateCallback } = callbacks;
    const zoomFactor = 1.1;
    const oldZoom = state.zoom;
    let newZoom = (direction === 'in') ? oldZoom * zoomFactor : oldZoom / zoomFactor;

    state.zoom = Math.max(0.1, Math.min(newZoom, 10));

    if (!zoomCenter) {
        zoomCenter = {
            x: state.canvas.getBoundingClientRect().width / 2,
            y: state.canvas.getBoundingClientRect().height / 2
        };
    }

    state.panX = zoomCenter.x - (zoomCenter.x - state.panX) * (state.zoom / oldZoom);
    state.panY = zoomCenter.y - (zoomCenter.y - state.panY) * (state.zoom / oldZoom);

    // --- НАЧАЛО ИЗМЕНЕНИЙ ---
    // Удалена строка `state.isBBoxCacheDirty = true;`.
    // Кеш Bounding Box'ов хранит мировые координаты объектов, которые не меняются
    // при масштабировании вида. Поэтому инвалидация кеша здесь не требуется.
    // --- КОНЕЦ ИЗМЕНЕНИЙ ---

    if (state.activeTool === 'eraser' && state.canvas) {
        state.canvas.style.cursor = utils.getEraserCursorStyle(state.activeEraserWidth, state.zoom, document.body.classList.contains('dark-theme'));
    }

    if (state.syncTextEditorWithCanvas) {
        state.syncTextEditorWithCanvas(state);
    }
    if (state.syncCodeEditorWithCanvas) {
        state.syncCodeEditorWithCanvas(state);
    }

    redrawCallback();
    state.updateFloatingToolbar();
    if (saveViewStateCallback) {
        saveViewStateCallback();
    }
}

function fastLayerCenter(layer, bboxCache) {
    if (!layer) return null;
    if (bboxCache) {
        const cached = bboxCache.get(layer.id);
        if (cached && Number.isFinite(cached.x) && Number.isFinite(cached.y)) {
            return { cx: cached.x + (cached.width || 0) / 2, cy: cached.y + (cached.height || 0) / 2 };
        }
    }
    if (typeof layer.x === 'number' && typeof layer.y === 'number') {
        return { cx: layer.x + (layer.width || 0) / 2, cy: layer.y + (layer.height || 0) / 2 };
    }
    if (typeof layer.cx === 'number' && typeof layer.cy === 'number') {
        return { cx: layer.cx, cy: layer.cy };
    }
    if (typeof layer.x1 === 'number' && typeof layer.y1 === 'number' && typeof layer.x2 === 'number' && typeof layer.y2 === 'number') {
        return { cx: (layer.x1 + layer.x2) / 2, cy: (layer.y1 + layer.y2) / 2 };
    }
    if (layer.type === 'path' && Array.isArray(layer.points) && layer.points.length >= 2) {
        // Быстрая выборка без перебора всех тысяч точек штриха
        const pts = layer.points;
        const step = layer.hasPressure ? 3 : 2;
        const count = Math.floor(pts.length / step);
        const midIdx = Math.floor(count / 2) * step;
        const x0 = pts[0], y0 = pts[1];
        const xm = pts[midIdx], ym = pts[midIdx + 1];
        const xl = pts[(count - 1) * step], yl = pts[(count - 1) * step + 1];
        if (Number.isFinite(x0) && Number.isFinite(y0)) {
            return {
                cx: (x0 + (Number.isFinite(xm) ? xm : x0) + (Number.isFinite(xl) ? xl : x0)) / 3,
                cy: (y0 + (Number.isFinite(ym) ? ym : y0) + (Number.isFinite(yl) ? yl : y0)) / 3,
            };
        }
    }
    const box = getTransformedBoundingBox(layer);
    if (box && Number.isFinite(box.x) && Number.isFinite(box.y)) {
        if (bboxCache) bboxCache.set(layer.id, box);
        return { cx: box.x + (box.width || 0) / 2, cy: box.y + (box.height || 0) / 2 };
    }
    return null;
}

function showFindToast(text) {
    let toast = document.getElementById('find-drawings-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'find-drawings-toast';
        toast.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:9800;padding:8px 16px;border-radius:999px;font:600 13px Inter,system-ui,sans-serif;background:rgba(15,23,42,0.88);color:#fff;box-shadow:0 8px 24px rgba(15,23,42,0.25);pointer-events:none;transition:opacity 0.22s ease;opacity:0;';
        document.body.appendChild(toast);
    }
    toast.textContent = text;
    toast.style.opacity = '1';
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => { toast.style.opacity = '0'; }, 1700);
}

/**
 * Лёгкий и мгновенный переход к ближайшему рисунку (без тяжёлого отдаления всей доски,
 * которое раньше перерисовывало сотни тайлов и вешало вкладку).
 * Повторное нажатие перелистывает к следующей области рисунков, если их несколько.
 */
export function zoomToFit(state, callbacks) {
    if (!state || !state.layers || state.layers.length === 0) {
        showFindToast('На доске пока нет рисунков');
        return;
    }

    const rect = state.canvas.getBoundingClientRect();
    const viewportWidth = rect.width || window.innerWidth;
    const viewportHeight = rect.height || window.innerHeight;
    const curZoom = state.zoom || 1;
    const viewCX = (viewportWidth / 2 - state.panX) / curZoom;
    const viewCY = (viewportHeight / 2 - state.panY) / curZoom;

    // Группируем слои в крупные ячейки (1200x900) за O(N) — быстро даже при 10 000 штрихов
    const CELL_W = 1200, CELL_H = 900;
    const buckets = new Map();
    for (let i = 0; i < state.layers.length; i++) {
        const layer = state.layers[i];
        if (layer.parentId) continue;
        const c = fastLayerCenter(layer, state.layerBBoxCache);
        if (!c || !Number.isFinite(c.cx) || !Number.isFinite(c.cy)) continue;
        const key = `${Math.floor(c.cx / CELL_W)}_${Math.floor(c.cy / CELL_H)}`;
        let b = buckets.get(key);
        if (!b) {
            b = { key, sumX: 0, sumY: 0, count: 0 };
            buckets.set(key, b);
        }
        b.sumX += c.cx;
        b.sumY += c.cy;
        b.count++;
    }

    const clusters = Array.from(buckets.values()).map(b => {
        const cx = b.sumX / b.count;
        const cy = b.sumY / b.count;
        return { key: b.key, cx, cy, count: b.count, dist: Math.hypot(cx - viewCX, cy - viewCY) };
    });
    if (clusters.length === 0) return;

    // Сортируем области по близости к текущему экрану
    clusters.sort((a, b) => a.dist - b.dist);

    // Если ближайшая область уже прямо перед глазами и есть другие области — переходим к следующей!
    const nearThreshold = Math.min(viewportWidth, viewportHeight) * 0.35 / curZoom;
    let chosen = clusters[0];
    let chosenOrder = 1;

    if (clusters.length > 1) {
        if (clusters[0].dist < nearThreshold) {
            // Листаем области по кругу
            const stableOrder = [...clusters].sort((a, b) => (a.cy - b.cy) || (a.cx - b.cx));
            const curIdx = stableOrder.findIndex(c => c.key === clusters[0].key);
            const nextIdx = (curIdx + 1) % stableOrder.length;
            chosen = stableOrder[nextIdx];
            chosenOrder = nextIdx + 1;
        } else {
            const stableOrder = [...clusters].sort((a, b) => (a.cy - b.cy) || (a.cx - b.cx));
            chosenOrder = stableOrder.findIndex(c => c.key === chosen.key) + 1;
        }
    }

    // Не отдаляем доску в 10% (это и вызывало зависания!). Сохраняем комфортный масштаб.
    const targetZoom = (curZoom < 0.55 || curZoom > 2.2) ? 1 : curZoom;
    const targetPanX = (viewportWidth / 2) - (chosen.cx * targetZoom);
    const targetPanY = (viewportHeight / 2) - (chosen.cy * targetZoom);

    if (clusters.length > 1) {
        showFindToast(`Область рисунков ${chosenOrder} из ${clusters.length}`);
    } else {
        showFindToast('Переход к рисункам');
    }

    animateView(state, callbacks, targetPanX, targetPanY, targetZoom);
}

let activeViewAnimId = null;

function animateView(state, callbacks, targetPanX, targetPanY, targetZoom) {
    if (activeViewAnimId) {
        cancelAnimationFrame(activeViewAnimId);
        activeViewAnimId = null;
    }

    const startPanX = state.panX;
    const startPanY = state.panY;
    const startZoom = state.zoom;

    if (Math.abs(startPanX - targetPanX) < 1 && Math.abs(startPanY - targetPanY) < 1 && Math.abs(startZoom - targetZoom) < 0.01) return;

    // Если анимации отключены или масштаб меняется — сразу ставим целевой zoom,
    // чтобы tileManager не перестраивал кэш на каждом кадре!
    const noAnim = document.body.classList.contains('no-animations');
    if (noAnim) {
        state.panX = targetPanX;
        state.panY = targetPanY;
        state.zoom = targetZoom;
        if (state.syncTextEditorWithCanvas) state.syncTextEditorWithCanvas(state);
        if (state.syncCodeEditorWithCanvas) state.syncCodeEditorWithCanvas(state);
        callbacks.redrawCallback();
        if (state.updateFloatingToolbar) state.updateFloatingToolbar();
        if (callbacks.saveViewStateCallback) callbacks.saveViewStateCallback();
        return;
    }

    // При изменении зума сразу переключаем zoom и плавно двигаем только pan (0 лишних пересборок тайлов!)
    state.zoom = targetZoom;
    const duration = 240;
    const startTime = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 3);

    function step(currentTime) {
        let progress = (currentTime - startTime) / duration;
        if (progress > 1) progress = 1;
        const eased = ease(progress);

        state.panX = startPanX + (targetPanX - startPanX) * eased;
        state.panY = startPanY + (targetPanY - startPanY) * eased;

        if (state.syncTextEditorWithCanvas) state.syncTextEditorWithCanvas(state);
        if (state.syncCodeEditorWithCanvas) state.syncCodeEditorWithCanvas(state);

        callbacks.redrawCallback();
        if (state.updateFloatingToolbar) state.updateFloatingToolbar();

        if (progress < 1) {
            activeViewAnimId = requestAnimationFrame(step);
        } else {
            activeViewAnimId = null;
            if (callbacks.saveViewStateCallback) callbacks.saveViewStateCallback();
        }
    }

    activeViewAnimId = requestAnimationFrame(step);
}