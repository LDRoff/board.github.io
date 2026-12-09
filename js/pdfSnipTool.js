// --- START OF FILE js/pdfSnipTool.js ---
// Интерактивные «Ножницы» прямо на холсте доски (без модального окна!).
// Можно приближать колёсиком / двумя пальцами на телефоне, двигать доску,
// листать страницы PDF и обводить нужную задачу прямо поверх документа.

import { cloneLayersForAction, renderPdfPageToCanvas, mediaCache } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';
import { getPageLayout } from './pages.js?v=1.4.19';

let snipStackOffset = 0;

/**
 * Переводит мировую точку (wx, wy) в локальные нормированные координаты [0..1]
 * относительно прямоугольника слоя (с учётом его поворота).
 */
function worldToLayerNorm(layer, wx, wy) {
    const w = Math.max(1, layer.width || 1);
    const h = Math.max(1, layer.height || 1);
    const cx = layer.x + w / 2 + (layer.pivot ? layer.pivot.x : 0);
    const cy = layer.y + h / 2 + (layer.pivot ? layer.pivot.y : 0);
    const rot = layer.rotation || 0;
    let lx = wx;
    let ly = wy;
    if (rot) {
        const dx = wx - cx;
        const dy = wy - cy;
        const cos = Math.cos(-rot);
        const sin = Math.sin(-rot);
        lx = cx + dx * cos - dy * sin;
        ly = cy + dx * sin + dy * cos;
    }
    return {
        nx: (lx - layer.x) / w,
        ny: (ly - layer.y) / h,
        lx: lx - layer.x,
        ly: ly - layer.y,
    };
}

async function getHighResSourceCanvas(layer, pageNum) {
    if (layer.type === 'image') {
        const img = layer.image || layer.cachedImage || layer.img || layer.imageElement;
        if (!img || !img.naturalWidth) {
            const srcUrl = layer.src || layer.imageData || (img && img.src);
            if (srcUrl) {
                const loaded = await new Promise((resolve, reject) => {
                    const im = new Image();
                    im.crossOrigin = 'anonymous';
                    im.onload = () => resolve(im);
                    im.onerror = reject;
                    im.src = srcUrl;
                });
                const c = document.createElement('canvas');
                c.width = loaded.naturalWidth;
                c.height = loaded.naturalHeight;
                c.getContext('2d').drawImage(loaded, 0, 0);
                return c;
            }
            return null;
        }
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        return c;
    }

    if (layer.type === 'pdf') {
        const p = Math.max(1, Math.min(layer.numPages || 1, pageNum || layer.currentPage || 1));
        if (layer.pdfDoc && typeof layer.pdfDoc.getPage === 'function') {
            const pdfPage = await layer.pdfDoc.getPage(p);
            const vp = pdfPage.getViewport({ scale: 2.5 });
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(vp.width));
            c.height = Math.max(1, Math.round(vp.height));
            await pdfPage.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
            return c;
        }
        if (layer.renderedPages && layer.renderedPages.get(p)) {
            return layer.renderedPages.get(p);
        }
        if (typeof renderPdfPageToCanvas === 'function') {
            try {
                await renderPdfPageToCanvas(layer, p);
                if (layer.renderedPages && layer.renderedPages.get(p)) return layer.renderedPages.get(p);
            } catch (_) {}
        }
    }
    return null;
}

function insertSnippedImageToBoard(canvasState, dataUrl, srcW, srcH, sourceLayer, selRect) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const zoom = canvasState.zoom || 1;
            const natW = img.naturalWidth || srcW;
            const natH = img.naturalHeight || srcH;

            // Сохраняем естественный зрительный масштаб фрагмента (как на PDF/картинке)
            const visualW = Math.round((selRect?.w || 0.5) * (sourceLayer.width || 400));
            const visualH = Math.round((selRect?.h || 0.3) * (sourceLayer.height || 300));
            let width = Math.max(80, visualW);
            let height = Math.max(40, Math.round(width * (natH / Math.max(1, natW))));

            if (canvasState.canvasMode === 'notebook') {
                const maxNbW = Math.min(640, getPageLayout(canvasState).width * 0.8);
                if (width > maxNbW) {
                    const k = maxNbW / width;
                    width = Math.round(width * k);
                    height = Math.round(height * k);
                }
            } else if (width > 640) {
                const k = 640 / width;
                width = Math.round(width * k);
                height = Math.round(height * k);
            }

            let x, y;
            if (canvasState.canvasMode === 'notebook') {
                const layout = getPageLayout(canvasState);
                const viewTopWorld = -canvasState.panY / zoom;
                const targetY = Math.max(28, viewTopWorld + 48 + (snipStackOffset % 4) * 34);
                x = Math.round((layout.width - width) / 2);
                y = Math.round(targetY);
            } else {
                // Размещаем вырезанную задачу аккуратно справа от PDF/картинки
                const shift = (snipStackOffset % 5) * 28;
                x = Math.round(sourceLayer.x + (sourceLayer.width || 300) + 32 + shift);
                y = Math.round(sourceLayer.y + (selRect?.y || 0) * (sourceLayer.height || 300) + shift);
            }
            snipStackOffset++;

            const newLayer = {
                id: `snip_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
                type: 'image',
                x,
                y,
                width,
                height,
                rotation: 0,
                pivot: { x: 0, y: 0 },
                src: dataUrl,
                image: img,
                fromSnipSourceId: sourceLayer?.id || null,
            };

            if (mediaCache) {
                mediaCache[newLayer.id] = { image: img, src: dataUrl };
            }

            canvasState.layers.push(newLayer);
            if (canvasState.spatialGrid) {
                const box = getBoundingBox(newLayer) || newLayer;
                const sc = Math.floor(box.x / 500), ec = Math.floor((box.x + box.width) / 500);
                const sr = Math.floor(box.y / 500), er = Math.floor((box.y + box.height) / 500);
                for (let r = sr; r <= er; r++) {
                    for (let c = sc; c <= ec; c++) {
                        const key = `${c}_${r}`;
                        if (!canvasState.spatialGrid.has(key)) canvasState.spatialGrid.set(key, []);
                        canvasState.spatialGrid.get(key).push(newLayer);
                    }
                }
            }
            if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(newLayer, canvasState);
            if (canvasState.saveState) {
                canvasState.saveState({ type: 'creation', before: [], after: cloneLayersForAction([newLayer]) });
            }
            canvasState.selectedLayers = [newLayer];
            if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
            if (canvasState.redraw) canvasState.redraw();
            if (canvasState.saveViewState) canvasState.saveViewState();
            resolve(newLayer);
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl;
    });
}

export function cancelBoardSnipMode(canvasState) {
    if (!canvasState || !canvasState.snipSession) return;
    const sess = canvasState.snipSession;
    if (sess.barEl) sess.barEl.remove();
    if (sess.onKeyDown) window.removeEventListener('keydown', sess.onKeyDown);
    canvasState.snipSession = null;
    if (canvasState.canvas) canvasState.canvas.style.cursor = 'default';
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
}

/**
 * Запускает режим «Ножницы» прямо поверх PDF или картинки на холсте доски.
 * Работает и с мышкой, и на телефоне (зум/свайп двумя пальцами остаются активными!).
 */
export function startBoardSnipMode(canvasState, targetLayer) {
    if (!canvasState || !targetLayer || (targetLayer.type !== 'pdf' && targetLayer.type !== 'image')) return;

    // Если уже активен — сбрасываем предыдущую сессию
    if (canvasState.snipSession) {
        cancelBoardSnipMode(canvasState);
    }

    // Прячем плавающие тулбары, чтобы не загораживали документ
    document.querySelectorAll('.floating-toolbar').forEach(tb => tb.classList.remove('visible'));

    const bar = document.createElement('div');
    bar.className = 'lt-snip-bar';
    const isMultiPdf = targetLayer.type === 'pdf' && (targetLayer.numPages || 1) > 1;
    bar.innerHTML = `
        <img src="icons_bord/icon-snip.png" alt="Ножницы" class="lt-snip-bar-ico">
        <span class="lt-snip-bar-text" data-el="status">Обведите область на ${targetLayer.type === 'pdf' ? 'PDF' : 'картинке'} (можно приближать)</span>
        ${isMultiPdf ? `
            <div class="lt-snip-bar-pages">
                <button type="button" class="lt-mini-btn" data-act="prev-page" title="Предыдущая страница">‹</button>
                <span data-el="pageLbl">${targetLayer.currentPage || 1} / ${targetLayer.numPages}</span>
                <button type="button" class="lt-mini-btn" data-act="next-page" title="Следующая страница">›</button>
            </div>
        ` : ''}
        <button type="button" class="lt-btn-primary lt-snip-bar-cut" data-act="cut" disabled>Вырезать</button>
        <button type="button" class="lt-btn-sec lt-snip-bar-more" data-act="cut-more" disabled title="Вырезать и продолжить выделять следующую задачу">+ Ещё</button>
        <button type="button" class="lt-head-btn" data-act="cancel" title="Выйти из режима ножниц (Esc)">&times;</button>
    `;
    document.body.appendChild(bar);

    const statusEl = bar.querySelector('[data-el="status"]');
    const pageLblEl = bar.querySelector('[data-el="pageLbl"]');
    const btnCut = bar.querySelector('[data-act="cut"]');
    const btnMore = bar.querySelector('[data-act="cut-more"]');

    const session = {
        layer: targetLayer,
        selRect: null, // { x, y, w, h } в нормированных [0..1] координатах слоя
        dragMode: null, // 'create' | 'move' | 'tl' | 'tr' | 'bl' | 'br'
        dragStart: null,
        snippedCount: 0,
        barEl: bar,
        onKeyDown: null,

        updateBar() {
            const hasRect = !!(session.selRect && session.selRect.w > 0.015 && session.selRect.h > 0.015);
            btnCut.disabled = !hasRect;
            btnMore.disabled = !hasRect;
            if (pageLblEl && targetLayer.type === 'pdf') {
                pageLblEl.textContent = `${targetLayer.currentPage || 1} / ${targetLayer.numPages || 1}`;
            }
            if (hasRect) {
                const pw = Math.round(session.selRect.w * (targetLayer.width || 1));
                const ph = Math.round(session.selRect.h * (targetLayer.height || 1));
                statusEl.textContent = `Выделено ${pw} × ${ph} — потяните углы или нажмите «Вырезать»`;
            } else if (session.snippedCount > 0) {
                statusEl.textContent = `Вырезано: ${session.snippedCount}. Обведите следующую задачу или закройте`;
            } else {
                statusEl.textContent = `Обведите область на ${targetLayer.type === 'pdf' ? 'PDF' : 'картинке'} (можно приближать)`;
            }
        },

        async performCrop(keepOpen) {
            if (!session.selRect || session.selRect.w < 0.015 || session.selRect.h < 0.015) return;
            statusEl.textContent = 'Вырезаю фрагмент в высоком качестве…';
            btnCut.disabled = true;
            btnMore.disabled = true;

            const srcCanvas = await getHighResSourceCanvas(targetLayer, targetLayer.currentPage);
            if (!srcCanvas) {
                statusEl.textContent = 'Не удалось прочитать изображение';
                session.updateBar();
                return;
            }

            const sx = Math.max(0, Math.round(session.selRect.x * srcCanvas.width));
            const sy = Math.max(0, Math.round(session.selRect.y * srcCanvas.height));
            const sw = Math.max(12, Math.min(srcCanvas.width - sx, Math.round(session.selRect.w * srcCanvas.width)));
            const sh = Math.max(12, Math.min(srcCanvas.height - sy, Math.round(session.selRect.h * srcCanvas.height)));

            const out = document.createElement('canvas');
            out.width = sw;
            out.height = sh;
            const octx = out.getContext('2d');
            octx.fillStyle = '#ffffff';
            octx.fillRect(0, 0, sw, sh);
            octx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

            const dataUrl = out.toDataURL('image/png');
            const rectCopy = { ...session.selRect };
            session.snippedCount++;

            if (keepOpen) {
                session.selRect = null;
                await insertSnippedImageToBoard(canvasState, dataUrl, sw, sh, targetLayer, rectCopy);
                // Остаёмся в режиме ножниц, прячем тулбар новой картинки
                document.querySelectorAll('.floating-toolbar').forEach(tb => tb.classList.remove('visible'));
                canvasState.selectedLayers = [targetLayer];
                session.updateBar();
                if (canvasState.redraw) canvasState.redraw();
            } else {
                cancelBoardSnipMode(canvasState);
                await insertSnippedImageToBoard(canvasState, dataUrl, sw, sh, targetLayer, rectCopy);
            }
        },

        /**
         * Возвращает true, если нажатие обработано режимом ножниц,
         * или false, если пользователь нажал ВНЕ целевого документа (тогда доска может панорамироваться).
         */
        onPointerDown(worldPos, e) {
            const p = worldToLayerNorm(targetLayer, worldPos.x, worldPos.y);
            const zoom = canvasState.zoom || 1;
            const hitR = (e?.pointerType === 'touch' ? 24 : 15) / zoom; // крупные ручки для телефона!
            const w = Math.max(1, targetLayer.width || 1);
            const h = Math.max(1, targetLayer.height || 1);

            if (session.selRect) {
                const rx = session.selRect.x * w;
                const ry = session.selRect.y * h;
                const rw = session.selRect.w * w;
                const rh = session.selRect.h * h;
                if (Math.hypot(p.lx - rx, p.ly - ry) <= hitR) session.dragMode = 'tl';
                else if (Math.hypot(p.lx - (rx + rw), p.ly - ry) <= hitR) session.dragMode = 'tr';
                else if (Math.hypot(p.lx - rx, p.ly - (ry + rh)) <= hitR) session.dragMode = 'bl';
                else if (Math.hypot(p.lx - (rx + rw), p.ly - (ry + rh)) <= hitR) session.dragMode = 'br';
                else if (p.lx >= rx && p.lx <= rx + rw && p.ly >= ry && p.ly <= ry + rh) session.dragMode = 'move';
            }

            if (!session.dragMode) {
                // Если нажали внутри (или вплотную к границе) PDF/картинки — начинаем новую рамку
                const margin = 10 / zoom;
                if (p.lx < -margin || p.lx > w + margin || p.ly < -margin || p.ly > h + margin) {
                    return false; // Вне документа — позволяем панорамировать доску!
                }
                session.dragMode = 'create';
                const cnx = Math.max(0, Math.min(1, p.nx));
                const cny = Math.max(0, Math.min(1, p.ny));
                session.selRect = { x: cnx, y: cny, w: 0, h: 0 };
            }

            session.dragStart = {
                nx: Math.max(0, Math.min(1, p.nx)),
                ny: Math.max(0, Math.min(1, p.ny)),
                origRect: session.selRect ? { ...session.selRect } : null,
            };
            session.updateBar();
            if (canvasState.redraw) canvasState.redraw();
            return true;
        },

        onPointerMove(worldPos) {
            if (!session.dragMode || !session.dragStart) return;
            const p = worldToLayerNorm(targetLayer, worldPos.x, worldPos.y);
            const nx = Math.max(0, Math.min(1, p.nx));
            const ny = Math.max(0, Math.min(1, p.ny));

            if (session.dragMode === 'create') {
                session.selRect = {
                    x: Math.min(session.dragStart.nx, nx),
                    y: Math.min(session.dragStart.ny, ny),
                    w: Math.abs(nx - session.dragStart.nx),
                    h: Math.abs(ny - session.dragStart.ny),
                };
            } else if (session.dragMode === 'move' && session.dragStart.origRect) {
                const o = session.dragStart.origRect;
                const dx = nx - session.dragStart.nx;
                const dy = ny - session.dragStart.ny;
                session.selRect = {
                    x: Math.max(0, Math.min(1 - o.w, o.x + dx)),
                    y: Math.max(0, Math.min(1 - o.h, o.y + dy)),
                    w: o.w,
                    h: o.h,
                };
            } else if (session.dragStart.origRect) {
                const o = session.dragStart.origRect;
                let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
                if (session.dragMode === 'tl' || session.dragMode === 'bl') x1 = nx;
                if (session.dragMode === 'tr' || session.dragMode === 'br') x2 = nx;
                if (session.dragMode === 'tl' || session.dragMode === 'tr') y1 = ny;
                if (session.dragMode === 'bl' || session.dragMode === 'br') y2 = ny;
                session.selRect = {
                    x: Math.min(x1, x2),
                    y: Math.min(y1, y2),
                    w: Math.abs(x2 - x1),
                    h: Math.abs(y2 - y1),
                };
            }
            session.updateBar();
            if (canvasState.redraw) canvasState.redraw();
        },

        onPointerUp() {
            if (!session.dragMode) return;
            session.dragMode = null;
            session.dragStart = null;
            if (session.selRect && (session.selRect.w < 0.015 || session.selRect.h < 0.015)) {
                session.selRect = null;
            }
            session.updateBar();
            if (canvasState.redraw) canvasState.redraw();
        },
    };

    const onKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            cancelBoardSnipMode(canvasState);
        } else if (e.key === 'Enter' && session.selRect && session.selRect.w > 0.015 && session.selRect.h > 0.015) {
            e.preventDefault();
            session.performCrop(false);
        }
    };
    session.onKeyDown = onKeyDown;
    window.addEventListener('keydown', onKeyDown);

    btnCut.addEventListener('click', () => session.performCrop(false));
    btnMore.addEventListener('click', () => session.performCrop(true));
    bar.querySelector('[data-act="cancel"]').addEventListener('click', () => cancelBoardSnipMode(canvasState));

    if (isMultiPdf) {
        const changePdfPage = async (dir) => {
            const next = Math.max(1, Math.min(targetLayer.numPages || 1, (targetLayer.currentPage || 1) + dir));
            if (next === targetLayer.currentPage) return;
            targetLayer.currentPage = next;
            session.selRect = null;
            if (typeof renderPdfPageToCanvas === 'function') {
                try { await renderPdfPageToCanvas(targetLayer, next); } catch (_) {}
            }
            if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(targetLayer, canvasState);
            session.updateBar();
            if (canvasState.redraw) canvasState.redraw();
        };
        bar.querySelector('[data-act="prev-page"]')?.addEventListener('click', () => changePdfPage(-1));
        bar.querySelector('[data-act="next-page"]')?.addEventListener('click', () => changePdfPage(1));
    }

    canvasState.snipSession = session;
    if (canvasState.canvas) canvasState.canvas.style.cursor = 'crosshair';
    if (canvasState.redraw) canvasState.redraw();
}

/**
 * Отрисовывает оверлей «Ножниц» прямо на overlayCanvas доски в мировых координатах.
 */
export function drawSnipOverlay(ctx, canvasState) {
    const sess = canvasState && canvasState.snipSession;
    if (!sess || !sess.layer) return;
    const layer = sess.layer;
    const w = Math.max(1, layer.width || 1);
    const h = Math.max(1, layer.height || 1);
    const zoom = canvasState.zoom || 1;
    const rot = layer.rotation || 0;
    const cx = layer.x + w / 2 + (layer.pivot ? layer.pivot.x : 0);
    const cy = layer.y + h / 2 + (layer.pivot ? layer.pivot.y : 0);

    ctx.save();
    if (rot) {
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.translate(-cx, -cy);
    }
    ctx.translate(layer.x, layer.y);

    // Аккуратная фиолетовая рамка вокруг активного документа
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.85)';
    ctx.lineWidth = 2.5 / zoom;
    ctx.strokeRect(0, 0, w, h);

    if (sess.selRect && sess.selRect.w > 0.004 && sess.selRect.h > 0.004) {
        const rx = sess.selRect.x * w;
        const ry = sess.selRect.y * h;
        const rw = sess.selRect.w * w;
        const rh = sess.selRect.h * h;

        // Затемняем всё за пределами вырезаемой рамки
        ctx.fillStyle = 'rgba(15, 23, 42, 0.44)';
        ctx.fillRect(0, 0, w, ry);
        ctx.fillRect(0, ry + rh, w, h - (ry + rh));
        ctx.fillRect(0, ry, rx, rh);
        ctx.fillRect(rx + rw, ry, w - (rx + rw), rh);

        // Яркая пунктирная рамка вырезки
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 2.2 / zoom;
        ctx.setLineDash([7 / zoom, 4 / zoom]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);

        // Крупные угловые ручки (удобно тянуть и мышкой, и пальцем на телефоне)
        const hr = 6.5 / zoom;
        const corners = [
            [rx, ry], [rx + rw, ry], [rx, ry + rh], [rx + rw, ry + rh],
        ];
        corners.forEach(([px, py]) => {
            ctx.beginPath();
            ctx.arc(px, py, hr, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.strokeStyle = '#4f46e5';
            ctx.lineWidth = 2.2 / zoom;
            ctx.stroke();
        });
    } else {
        // Лёгкая подсветка области вырезки, пока рамка не протянута
        ctx.fillStyle = 'rgba(99, 102, 241, 0.07)';
        ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
}
// --- END OF FILE js/pdfSnipTool.js ---
