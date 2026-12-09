import { processImageFile, processPdfFile, serializeLayers, getMousePos, createTextImage } from './utils.js?v=1.4.19';
import { drawLayer } from './renderer.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';
import { getPageLayout, orderFilledPages, PAGE_PX_PER_MM } from './pages.js?v=1.4.19';

// --- Композитинг стикеров для экспорта -------------------------------------
// Стикеры живут в DOM (#stickers-layer), а экспорт собирается из канвасов,
// поэтому их приходится перерисовывать вручную в том же порядке и с той же
// геометрией, что видит пользователь.

function buildStickerPath(ctx, x, y, w, h, shape, radius) {
    if (shape === 'circle') {
        ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
    } else if (shape === 'rhombus') {
        ctx.moveTo(x + w / 2, y);
        ctx.lineTo(x + w, y + h / 2);
        ctx.lineTo(x + w / 2, y + h);
        ctx.lineTo(x, y + h / 2);
        ctx.closePath();
    } else if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, h, radius);
    } else {
        ctx.rect(x, y, w, h);
    }
}

const stickerImageCache = new Map();
function loadStickerImage(src) {
    if (!src) return Promise.resolve(null);
    if (stickerImageCache.has(src)) return stickerImageCache.get(src);
    const promise = new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
    });
    stickerImageCache.set(src, promise);
    return promise;
}

function drawCoverImage(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const scale = Math.max(w / iw, h / ih);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function getPortDirection(side) {
    if (side === 'top') return { x: 0, y: -1 };
    if (side === 'bottom') return { x: 0, y: 1 };
    if (side === 'left') return { x: -1, y: 0 };
    if (side === 'right') return { x: 1, y: 0 };
    return { x: 0, y: 0 };
}

function drawConnectionPath(ctx, x1, y1, side1, x2, y2, side2, color, style) {
    const d1 = getPortDirection(side1);
    const d2 = getPortDirection(side2);
    const dist = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 0.5 + 40;

    const cx1 = x1 + d1.x * dist;
    const cy1 = y1 + d1.y * dist;
    const cx2 = x2 + d2.x * dist;
    const cy2 = y2 + d2.y * dist;

    ctx.save();
    ctx.strokeStyle = color || '#a855f7';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    if (style === 'dashed') {
        ctx.setLineDash([8, 6]);
    } else if (style === 'dotted') {
        ctx.setLineDash([2, 6]);
    }
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Наконечник стрелки: тот же треугольник 8x6, что в SVG-маркере
    let tx = x2 - cx2;
    let ty = y2 - cy2;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const px = -ty;
    const py = tx;
    const L = 8;
    const W = 3;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - tx * L + px * W, y2 - ty * L + py * W);
    ctx.lineTo(x2 - tx * L - px * W, y2 - ty * L - py * W);
    ctx.closePath();
    ctx.fillStyle = color || '#a855f7';
    ctx.fill();
    ctx.restore();
}

async function drawStickersForExport(ctx, canvasState, targetCanvas, dprOverride = null) {
    const app = window.stickerApp;
    if (!app || !Array.isArray(app.stickers) || app.stickers.length === 0) return;

    const dpr = dprOverride || window.devicePixelRatio || 1;
    const zoom = canvasState.zoom || 1;
    const panX = canvasState.panX || 0;
    const panY = canvasState.panY || 0;
    const viewW = targetCanvas.width / dpr;
    const viewH = targetCanvas.height / dpr;

    // Для drawLayer дочерние слои стикера считаются "локальным" рендером.
    const localState = Object.create(canvasState);
    localState.isLocalRender = true;

    // 1. Связи между стикерами (в DOM они лежат под карточками)
    if (Array.isArray(app.links) && app.links.length > 0) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.translate(panX, panY);
        ctx.scale(zoom, zoom);
        app.links.forEach(link => {
            if (!link || !link.from || !link.to) return;
            const from = link.from.getPortCoords(link.fromSide);
            const to = link.to.getPortCoords(link.toSide);
            drawConnectionPath(ctx, from.x, from.y, link.fromSide, to.x, to.y, link.toSide, link.color, link.style);
        });
        ctx.restore();
    }

    // 2. Карточки в том же порядке, в котором они лежат в DOM
    for (const sticker of app.stickers) {
        const w = sticker.w * zoom;
        const h = sticker.h * zoom;
        if (w < 1 || h < 1) continue;

        const x = sticker.x * zoom + panX;
        const y = sticker.y * zoom + panY;
        if (x + w < 0 || y + h < 0 || x > viewW || y > viewH) continue;

        const shape = sticker.shape || 'rect';
        const radius = 16 * zoom;
        const pad = shape === 'circle' ? Math.min(w, h) * 0.15
            : shape === 'rhombus' ? Math.min(w, h) * 0.25
                : 20 * zoom;

        ctx.save();
        ctx.scale(dpr, dpr);

        // Тень + фон
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.08)';
        ctx.shadowBlur = 6 * zoom;
        ctx.shadowOffsetY = 4 * zoom;
        ctx.fillStyle = sticker.color || '#fef08a';
        ctx.beginPath();
        buildStickerPath(ctx, x, y, w, h, shape, radius);
        ctx.fill();
        ctx.restore();

        // Рамка
        ctx.beginPath();
        buildStickerPath(ctx, x, y, w, h, shape, radius);
        ctx.strokeStyle = sticker.color === '#ffffff' ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Картинка стикера
        if (sticker.imageSrc) {
            const img = await loadStickerImage(sticker.imageSrc);
            if (img) {
                ctx.save();
                ctx.beginPath();
                buildStickerPath(ctx, x, y, w, h, shape, radius);
                ctx.clip();
                drawCoverImage(ctx, img, x, y, w, h);
                ctx.restore();
            }
        }

        // Текст (на экране он под рисунками: .sticker-content z-index 3, canvas z-index 4)
        if (sticker.content && sticker.content.trim()) {
            const innerW = w - pad * 2;
            const innerH = h - pad * 2;
            if (innerW > 4 && innerH > 4) {
                const textLayer = {
                    width: Math.max(1, innerW / zoom + 20), // внутренние отступы createTextImage = 10px
                    height: Math.max(1, innerH / zoom),
                    content: sticker.content,
                    color: '#334155',
                    fontSize: 15,
                    fontFamily: 'sans-serif',
                    align: shape === 'rect' ? 'left' : 'center',
                    fontWeight: 'normal',
                    fontStyle: 'normal',
                    textDecoration: 'none'
                };

                const textImg = await createTextImage(textLayer, true, 1.5);
                if (textImg) {
                    const iw = (textImg.naturalWidth || textImg.width) * zoom;
                    const ih = (textImg.naturalHeight || textImg.height) * zoom;
                    const drawX = x + pad - 10 * zoom;
                    const drawY = shape === 'rect'
                        ? y + pad - 10 * zoom
                        : y + pad + (innerH - ih) / 2;

                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(x + pad, y + pad, innerW, innerH);
                    ctx.clip();
                    ctx.drawImage(textImg, drawX, drawY, iw, ih);
                    ctx.restore();
                }
            }
        }

        // Рисунки, сделанные внутри стикера (поверх текста, как в DOM)
        const children = canvasState.layers ? canvasState.layers.filter(l => l.parentId === sticker.id) : [];
        if (children.length > 0) {
            ctx.save();
            ctx.beginPath();
            buildStickerPath(ctx, x, y, w, h, shape, radius);
            ctx.clip();
            ctx.translate(panX, panY);
            ctx.scale(zoom, zoom);
            children.forEach(child => drawLayer(ctx, child, localState));
            ctx.restore();
        }

        ctx.restore();
    }
}
// ---------------------------------------------------------------------------

function dataUrlToBytes(dataUrl) {
    const base64 = String(dataUrl || '').split(',')[1] || '';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

// Простой PDF-генератор: каждая страница — отдельная страница PDF.
// Картинка встраивается как JPEG (DCTDecode), поэтому не нужен внешний CDN.
function createPdfFromCanvases(entries, defaultWidthPt, defaultHeightPt) {
    const chunks = [];
    let length = 0;
    const offsets = [];
    const encoder = new TextEncoder();

    const push = (data) => {
        const bytes = typeof data === 'string' ? encoder.encode(data) : data;
        chunks.push(bytes);
        length += bytes.length;
    };
    const startObject = (id) => {
        offsets[id] = length;
        push(`${id} 0 obj\n`);
    };

    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    startObject(1);
    push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    const kids = entries.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
    startObject(2);
    push(`<< /Type /Pages /Kids [${kids}] /Count ${entries.length} >>\nendobj\n`);

    entries.forEach((entry, i) => {
        const canvas = entry && entry.canvas ? entry.canvas : entry;
        const wPt = Number((entry && entry.widthPt) || defaultWidthPt).toFixed(2);
        const hPt = Number((entry && entry.heightPt) || defaultHeightPt).toFixed(2);
        const pageId = 3 + i * 3;
        const imageId = 4 + i * 3;
        const contentId = 5 + i * 3;
        const image = dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.93));
        const content = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;

        startObject(pageId);
        push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] ` +
            `/Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`);

        startObject(imageId);
        push(`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} ` +
            `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`);
        push(image);
        push('\nendstream\nendobj\n');

        startObject(contentId);
        push(`<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);
    });

    const xrefStart = length;
    const objectCount = 2 + entries.length * 3;
    push(`xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`);
    for (let id = 1; id <= objectCount; id++) {
        push(`${String(offsets[id] || 0).padStart(10, '0')} 00000 n \n`);
    }
    push(`trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

    return new Blob(chunks, { type: 'application/pdf' });
}

function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function initializeFileHandlers(canvasState, loadState, redrawCallback, saveState) {
    const drawingCanvas = canvasState.canvas;
    const backgroundCanvas = document.getElementById('backgroundCanvas');

    // --- Export to JPG / PNG ---
    async function buildBoardExportCanvas() {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = drawingCanvas.width;
        tempCanvas.height = drawingCanvas.height;
        const tempCtx = tempCanvas.getContext('2d');

        tempCtx.fillStyle = window.getComputedStyle(backgroundCanvas).backgroundColor || '#FFFFFF';
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);

        tempCtx.drawImage(backgroundCanvas, 0, 0);
        tempCtx.drawImage(drawingCanvas, 0, 0);

        // Стикеры и их связи живут в DOM — дорисовываем их поверх холста
        try {
            await drawStickersForExport(tempCtx, canvasState, tempCanvas);
        } catch (err) {
            console.error('Не удалось добавить стикеры в экспорт:', err);
        }

        return tempCanvas;
    }

    function downloadCanvas(canvas, mimeType, fileName, quality) {
        const link = document.createElement('a');
        link.download = fileName;
        link.href = canvas.toDataURL(mimeType, quality);
        link.click();
    }

    function collectFilledPages() {
        const layout = getPageLayout(canvasState);
        const boxes = [];

        (canvasState.layers || []).forEach(layer => {
            if (layer.isEditing) return;
            const box = getBoundingBox(layer);
            if (box) boxes.push(box);
        });

        const app = window.stickerApp;
        if (app && Array.isArray(app.stickers)) {
            app.stickers.forEach(s => boxes.push({ x: s.x, y: s.y, width: s.w, height: s.h }));
        }

        return orderFilledPages(boxes, layout, {
            notebookOnly: canvasState.canvasMode === 'notebook'
        });
    }

    function formatPageRanges(nums) {
        if (!nums || nums.length === 0) return '';
        const sorted = [...new Set(nums)].sort((a, b) => a - b);
        const ranges = [];
        let start = sorted[0];
        let prev = sorted[0];
        for (let i = 1; i < sorted.length; i++) {
            if (sorted[i] === prev + 1) {
                prev = sorted[i];
            } else {
                ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
                start = sorted[i];
                prev = sorted[i];
            }
        }
        ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
        return ranges.join(', ');
    }

    function getAnnotatedPdfPages(pdfLayer) {
        const pages = new Set();
        (canvasState.layers || []).forEach(l => {
            if (!l || l.isEditing) return;
            if (l.parentId === pdfLayer.id) {
                const p = Number(l.parentPage);
                if (Number.isFinite(p) && p >= 1 && p <= (pdfLayer.numPages || 1)) {
                    pages.add(p);
                }
            }
        });
        return [...pages].sort((a, b) => a - b);
    }

    function buildExportPlan({ includePdfPages = true, pdfPagesScope = 'annotated' } = {}) {
        const boardPages = collectFilledPages();
        const multiPagePdfs = (canvasState.layers || []).filter(
            l => l && !l.isEditing && l.type === 'pdf' && (l.numPages || 1) > 1
        );

        // Привязываем каждый многостраничный PDF к одному основному листу (с наибольшим пересечением),
        // чтобы при пересечении границ двух листов его страницы не дублировались.
        const pdfsByBoardIndex = new Map();
        let totalAnnotatedExtra = 0;
        let totalAllExtra = 0;
        let multiPagePdfCount = 0;

        multiPagePdfs.forEach(pdfLayer => {
            const box = getBoundingBox(pdfLayer);
            if (!box) return;
            let bestIdx = -1;
            let bestArea = 0;
            boardPages.forEach((p, idx) => {
                const ix = Math.max(0, Math.min(box.x + box.width, p.x + p.width) - Math.max(box.x, p.x));
                const iy = Math.max(0, Math.min(box.y + box.height, p.y + p.height) - Math.max(box.y, p.y));
                const area = ix * iy;
                if (area > bestArea) {
                    bestArea = area;
                    bestIdx = idx;
                }
            });
            if (bestIdx === -1) return;

            multiPagePdfCount++;
            const annotatedPages = getAnnotatedPdfPages(pdfLayer);
            const allPages = [];
            for (let p = 1; p <= pdfLayer.numPages; p++) {
                allPages.push(p);
            }
            totalAnnotatedExtra += annotatedPages.length;
            totalAllExtra += allPages.length;

            const chosenExtra = !includePdfPages
                ? []
                : (pdfPagesScope === 'all' ? allPages : annotatedPages);

            if (!pdfsByBoardIndex.has(bestIdx)) pdfsByBoardIndex.set(bestIdx, []);
            pdfsByBoardIndex.get(bestIdx).push({ pdfLayer, extraPages: chosenExtra });
        });

        const items = [];
        boardPages.forEach((page, idx) => {
            const attached = pdfsByBoardIndex.get(idx) || [];
            const pdfNotices = new Map();
            attached.forEach(({ pdfLayer, extraPages }) => {
                if (extraPages.length > 0) {
                    pdfNotices.set(pdfLayer.id, {
                        pages: extraPages,
                        currentPage: pdfLayer.currentPage || 1,
                        numPages: pdfLayer.numPages || 1
                    });
                }
            });
            items.push({ kind: 'board-page', page, pdfNotices });

            attached.forEach(({ pdfLayer, extraPages }) => {
                extraPages.forEach(pageNum => {
                    items.push({
                        kind: 'pdf-page',
                        pdfLayer,
                        pageNum,
                        totalPages: pdfLayer.numPages || 1,
                        sourceBoardOrder: page.order
                    });
                });
            });
        });

        return {
            boardPagesCount: boardPages.length,
            multiPagePdfCount,
            totalAnnotatedExtra,
            totalAllExtra,
            items
        };
    }

    function drawPdfExpandNotice(ctx, layer, notice) {
        if (!layer || !notice || !notice.pages || notice.pages.length === 0) return;
        const w = layer.width || 0;
        const h = layer.height || 0;
        if (w < 60 || h < 40) return;

        ctx.save();
        const rotation = layer.rotation || 0;
        if (rotation) {
            const cx = layer.x + w / 2 + (layer.pivot ? layer.pivot.x : 0);
            const cy = layer.y + h / 2 + (layer.pivot ? layer.pivot.y : 0);
            ctx.translate(cx, cy);
            ctx.rotate(rotation);
            ctx.translate(-cx, -cy);
        }

        // Тонкая пунктирная рамка вокруг многостраничного PDF, чтобы обозначить вложенный документ
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(layer.x, layer.y, w, h);
        ctx.setLineDash([]);

        const rangeText = formatPageRanges(notice.pages);
        let label = `PDF · стр. ${notice.currentPage}/${notice.numPages} · далее стр. ${rangeText}`;
        ctx.font = '600 11px Arial, sans-serif';
        const maxBadgeW = Math.max(80, w - 16);
        if (ctx.measureText(label).width + 18 > maxBadgeW) {
            label = `PDF · далее ${notice.pages.length} стр. →`;
        }

        const badgeW = Math.min(maxBadgeW, ctx.measureText(label).width + 18);
        const badgeH = 22;
        const bx = layer.x + w - badgeW - 8;
        const by = layer.y + h - badgeH - 8;

        ctx.fillStyle = 'rgba(30, 64, 175, 0.9)';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(bx, by, badgeW, badgeH, 6);
        } else {
            ctx.rect(bx, by, badgeW, badgeH);
        }
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + badgeW / 2, by + badgeH / 2 + 0.5, badgeW - 10);
        ctx.restore();
    }

    async function buildPageExportCanvas(page, scale = 3, includeGrid = true, pdfNotices = null) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(page.width * scale);
        canvas.height = Math.round(page.height * scale);
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.scale(scale, scale);
        ctx.translate(-page.x, -page.y);
        ctx.beginPath();
        ctx.rect(page.x, page.y, page.width, page.height);
        ctx.clip();

        // Лёгкая клетка/точки страницы, как на экране.
        const style = localStorage.getItem('boardBackgroundStyle') || 'grid';
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.16)';
        ctx.fillStyle = 'rgba(100, 116, 139, 0.22)';
        ctx.lineWidth = 0.7 / scale;
        const step = 20;
        if (!includeGrid) {
            // Для PDF сетку не рисуем: меньше лишних линий и вес файла.
        } else if (style === 'lined') {
            ctx.strokeStyle = 'rgba(96, 165, 250, 0.45)';
            ctx.lineWidth = 0.8 / scale;
            ctx.beginPath();
            for (let y = page.y + 24; y < page.y + page.height; y += 24) {
                ctx.moveTo(page.x, y);
                ctx.lineTo(page.x + page.width, y);
            }
            ctx.stroke();
            ctx.strokeStyle = 'rgba(96, 165, 250, 0.26)';
            ctx.beginPath();
            const slant = Math.tan(65 * Math.PI / 180);
            for (let offset = page.x - page.height * slant; offset <= page.x + page.width; offset += 72) {
                ctx.moveTo(offset, page.y + page.height);
                ctx.lineTo(offset + page.height * slant, page.y);
            }
            ctx.stroke();
        } else if (style === 'dot') {
            for (let x = page.x; x <= page.x + page.width; x += step) {
                for (let y = page.y; y <= page.y + page.height; y += step) {
                    ctx.fillRect(x - 0.5 / scale, y - 0.5 / scale, 1 / scale, 1 / scale);
                }
            }
        } else {
            ctx.beginPath();
            for (let x = page.x; x <= page.x + page.width; x += step) {
                ctx.moveTo(x, page.y);
                ctx.lineTo(x, page.y + page.height);
            }
            for (let y = page.y; y <= page.y + page.height; y += step) {
                ctx.moveTo(page.x, y);
                ctx.lineTo(page.x + page.width, y);
            }
            ctx.stroke();
        }

        const localState = Object.create(canvasState);
        localState.zoom = 1;
        localState.isLocalRender = false;
        localState.layers = canvasState.layers;

        (canvasState.layers || []).forEach(layer => {
            if (layer.isEditing) return;
            drawLayer(ctx, layer, localState);
            if (pdfNotices && layer.type === 'pdf' && pdfNotices.has(layer.id)) {
                drawPdfExpandNotice(ctx, layer, pdfNotices.get(layer.id));
            }
        });
        ctx.restore();

        // Стикеры и связи — отдельным проходом, но на той же странице.
        try {
            const stickerState = Object.create(canvasState);
            stickerState.zoom = scale;
            stickerState.panX = -page.x * scale;
            stickerState.panY = -page.y * scale;
            await drawStickersForExport(ctx, stickerState, canvas, 1);
        } catch (err) {
            console.error('Не удалось добавить стикеры на страницу:', err);
        }

        return canvas;
    }

    async function buildExpandedPdfPageCanvas(pdfLayer, pageNum, scale = 2, sourceBoardOrder = 1) {
        const baseW = Math.max(1, pdfLayer.width || 595);
        const baseH = Math.max(1, pdfLayer.height || 842);
        const MAX_EXPORT_SIDE = 2800;
        const effScale = Math.min(scale, MAX_EXPORT_SIDE / Math.max(baseW, baseH));

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(baseW * effScale));
        canvas.height = Math.max(1, Math.round(baseH * effScale));
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (pdfLayer.pdfDoc) {
            try {
                const pdfPage = await pdfLayer.pdfDoc.getPage(pageNum);
                const unscaled = pdfPage.getViewport({ scale: 1 });
                const renderScaleX = canvas.width / unscaled.width;
                const renderScaleY = canvas.height / unscaled.height;
                const renderScale = Math.min(renderScaleX, renderScaleY);
                const viewport = pdfPage.getViewport({ scale: renderScale });

                const tmp = document.createElement('canvas');
                tmp.width = Math.max(1, Math.round(viewport.width));
                tmp.height = Math.max(1, Math.round(viewport.height));
                const tmpCtx = tmp.getContext('2d');
                await pdfPage.render({ canvasContext: tmpCtx, viewport }).promise;
                ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);
                tmp.width = 0;
                tmp.height = 0;
            } catch (err) {
                console.error(`Не удалось отрендерить страницу PDF ${pageNum} при экспорте:`, err);
            }
        }

        // Рисуем все дочерние пометки, относящиеся к этой странице PDF, в локальной системе координат PDF-блока.
        const children = (canvasState.layers || []).filter(
            l => l && !l.isEditing && l.parentId === pdfLayer.id && Number(l.parentPage) === pageNum
        );
        if (children.length > 0) {
            const localState = Object.create(canvasState);
            localState.zoom = 1;
            localState.isLocalRender = false;
            localState.layers = canvasState.layers;

            const savedCurrentPage = pdfLayer.currentPage;
            pdfLayer.currentPage = pageNum;
            try {
                ctx.save();
                ctx.scale(effScale, effScale);
                ctx.translate(-pdfLayer.x, -pdfLayer.y);

                const rotation = pdfLayer.rotation || 0;
                if (rotation) {
                    const cx = pdfLayer.x + baseW / 2 + (pdfLayer.pivot ? pdfLayer.pivot.x : 0);
                    const cy = pdfLayer.y + baseH / 2 + (pdfLayer.pivot ? pdfLayer.pivot.y : 0);
                    ctx.translate(cx, cy);
                    ctx.rotate(-rotation);
                    ctx.translate(-cx, -cy);
                }

                children.forEach(child => drawLayer(ctx, child, localState));
                ctx.restore();
            } finally {
                pdfLayer.currentPage = savedCurrentPage;
            }
        }

        // Аккуратная пометка в правом нижнем углу, к какому листу и странице PDF относится разворот
        ctx.save();
        const tag = `PDF · стр. ${pageNum}/${pdfLayer.numPages || 1} (к листу ${sourceBoardOrder})`;
        ctx.font = '600 11px Arial, sans-serif';
        const tagScale = Math.max(1, effScale * 0.75);
        ctx.scale(tagScale, tagScale);
        const logicalW = canvas.width / tagScale;
        const logicalH = canvas.height / tagScale;
        const padW = 14;
        const badgeW = ctx.measureText(tag).width + padW;
        const badgeH = 20;
        const bx = logicalW - badgeW - 10;
        const by = logicalH - badgeH - 10;
        ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(bx, by, badgeW, badgeH, 6);
        } else {
            ctx.rect(bx, by, badgeW, badgeH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#334155';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, bx + badgeW / 2, by + badgeH / 2 + 0.5);
        ctx.restore();

        return canvas;
    }

    async function downloadPageCanvas(canvas, fileName) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // --- Export dialog ---
    const exportBtn = document.getElementById('exportBtn');
    const exportModal = document.getElementById('export-modal');
    const exportModeBadge = document.getElementById('exportModeBadge');
    const exportFormatGrid = document.getElementById('exportFormatGrid');
    const exportFileName = document.getElementById('exportFileName');
    const exportFileExt = document.getElementById('exportFileExt');
    const exportPagesOptions = document.getElementById('exportPagesOptions');
    const exportPdfQualityRow = document.getElementById('exportPdfQualityRow');
    const exportPdfQualityGroup = document.getElementById('exportPdfQualityGroup');
    const exportIncludeGrid = document.getElementById('exportIncludeGrid');
    const exportPdfAttachBox = document.getElementById('exportPdfAttachBox');
    const exportExpandPdfs = document.getElementById('exportExpandPdfs');
    const exportPdfScopeGroup = document.getElementById('exportPdfScopeGroup');
    const exportPdfAnnotatedCount = document.getElementById('exportPdfAnnotatedCount');
    const exportPdfAllCount = document.getElementById('exportPdfAllCount');
    const exportSummaryCard = document.getElementById('exportSummaryCard');
    const exportSummaryStats = document.getElementById('exportSummaryStats');
    const exportHint = document.getElementById('exportHint');
    const exportStartBtn = document.getElementById('exportStartBtn');

    let selectedFormat = 'pdf-pages';
    let selectedPdfQuality = 2;

    const getSelectedPdfScope = () => {
        const checked = document.querySelector('input[name="exportPdfScope"]:checked');
        return checked ? checked.value : 'annotated';
    };

    const safeBaseName = () => {
        const raw = (exportFileName && exportFileName.value || 'my-board').trim();
        return (raw.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'my-board');
    };

    const updateExportUi = () => {
        const format = selectedFormat;
        const isPaged = format === 'pdf-pages' || format === 'png-pages';
        const includeGrid = exportIncludeGrid ? exportIncludeGrid.checked : true;
        const includePdfPages = exportExpandPdfs ? exportExpandPdfs.checked : true;
        const pdfPagesScope = getSelectedPdfScope();

        if (exportModeBadge) {
            const layout = getPageLayout(canvasState);
            const modeLabel = canvasState.canvasMode === 'notebook' ? 'Тетрадный лист' : 'Бесконечный холст';
            const orientLabel = layout.orientation === 'landscape' ? 'альбомная' : 'книжная';
            exportModeBadge.textContent = `${modeLabel} · ${layout.format} (${orientLabel})`;
        }

        if (exportFileExt) {
            const extMap = {
                'pdf-pages': '.pdf',
                'png-pages': '.png',
                'jpg-view': '.jpg',
                'png-view': '.png',
                'board': '.board'
            };
            exportFileExt.textContent = extMap[format] || '';
        }

        if (exportPagesOptions) {
            exportPagesOptions.classList.toggle('hidden', !isPaged);
        }
        if (exportPdfQualityRow) {
            exportPdfQualityRow.classList.toggle('hidden', format !== 'pdf-pages');
        }

        const plan = isPaged ? buildExportPlan({ includePdfPages, pdfPagesScope }) : null;

        if (exportPdfAttachBox && plan) {
            const hasMultiPdf = plan.multiPagePdfCount > 0;
            exportPdfAttachBox.classList.toggle('hidden', !hasMultiPdf);
            if (exportPdfAnnotatedCount) exportPdfAnnotatedCount.textContent = `${plan.totalAnnotatedExtra} стр.`;
            if (exportPdfAllCount) exportPdfAllCount.textContent = `${plan.totalAllExtra} стр.`;
            if (exportPdfScopeGroup) {
                exportPdfScopeGroup.classList.toggle('hidden', !includePdfPages);
            }
        }

        if (exportSummaryCard && exportSummaryStats && exportHint) {
            exportSummaryCard.classList.remove('is-warning');
            exportSummaryStats.innerHTML = '';

            if (isPaged && plan) {
                if (plan.boardPagesCount === 0) {
                    exportSummaryCard.classList.add('is-warning');
                    exportHint.textContent = canvasState.canvasMode === 'notebook'
                        ? 'На листах столбика пока ничего не нарисовано (объекты сбоку от листов не экспортируются).'
                        : 'На страницах пока ничего не нарисовано.';
                    if (exportStartBtn) exportStartBtn.disabled = true;
                } else {
                    if (exportStartBtn) exportStartBtn.disabled = false;
                    const extraCount = plan.items.length - plan.boardPagesCount;
                    const pills = [
                        `<span class="export-stat-pill">Листов доски: <strong>${plan.boardPagesCount}</strong></span>`
                    ];
                    if (plan.multiPagePdfCount > 0) {
                        pills.push(`<span class="export-stat-pill">Страниц из PDF: <strong>+${extraCount}</strong></span>`);
                    }
                    pills.push(`<span class="export-stat-pill">Итого: <strong>${plan.items.length} стр.</strong></span>`);
                    exportSummaryStats.innerHTML = pills.join('');

                    if (extraCount > 0) {
                        exportHint.textContent = format === 'pdf-pages'
                            ? 'На листе с многостраничным PDF появится пометка, а выбранные страницы PDF будут добавлены сразу после него.'
                            : 'Лист доски с PDF будет помечен, а выбранные страницы PDF сохранятся отдельными PNG сразу после него.';
                    } else if (plan.multiPagePdfCount > 0 && includePdfPages && pdfPagesScope === 'annotated') {
                        exportHint.textContent = 'На других страницах вложенных PDF пока нет пометок — экспортируются только листы доски.';
                    } else {
                        exportHint.textContent = format === 'pdf-pages'
                            ? `Каждая заполненная страница${includeGrid ? ' (с фоном)' : ''} станет отдельной страницей PDF.`
                            : 'Каждая заполненная страница сохранится в отдельный PNG-файл.';
                    }
                }
            } else {
                if (exportStartBtn) exportStartBtn.disabled = false;
                if (format === 'jpg-view' || format === 'png-view') {
                    const dpr = window.devicePixelRatio || 1;
                    const w = Math.round((drawingCanvas.width || 0) / dpr);
                    const h = Math.round((drawingCanvas.height || 0) / dpr);
                    exportSummaryStats.innerHTML = `<span class="export-stat-pill">Область: <strong>${w} × ${h} px</strong></span>`;
                    exportHint.textContent = format === 'jpg-view'
                        ? 'Текущий видимый экран холста сохранится одной лёгкой картинкой JPG.'
                        : 'Текущий видимый экран холста сохранится в PNG без потери качества.';
                } else {
                    const layersCount = (canvasState.layers || []).length;
                    exportSummaryStats.innerHTML = `<span class="export-stat-pill">Объектов на доске: <strong>${layersCount}</strong></span>`;
                    exportHint.textContent = 'Сохранит весь проект в файл .board — его можно снова загрузить для редактирования.';
                }
            }
        }
    };

    if (exportFormatGrid) {
        exportFormatGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('.export-format-card');
            if (!btn) return;
            selectedFormat = btn.dataset.value || 'pdf-pages';
            exportFormatGrid.querySelectorAll('.export-format-card').forEach(c => {
                c.classList.toggle('active', c === btn);
            });
            updateExportUi();
        });
    }

    if (exportPdfQualityGroup) {
        exportPdfQualityGroup.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-value]');
            if (!btn) return;
            selectedPdfQuality = parseFloat(btn.dataset.value) || 2;
            exportPdfQualityGroup.querySelectorAll('button').forEach(b => {
                b.classList.toggle('active', b === btn);
            });
        });
    }

    if (exportIncludeGrid) exportIncludeGrid.addEventListener('change', updateExportUi);
    if (exportExpandPdfs) exportExpandPdfs.addEventListener('change', updateExportUi);
    document.querySelectorAll('input[name="exportPdfScope"]').forEach(r => {
        r.addEventListener('change', updateExportUi);
    });

    const openExportModal = () => {
        if (!exportModal) return;
        const settingsMenu = document.getElementById('settingsMenu');
        if (settingsMenu) settingsMenu.classList.remove('visible');
        exportModal.classList.remove('hidden');
        exportModal.classList.add('active');
        updateExportUi();
    };

    const closeExportModal = () => {
        if (!exportModal) return;
        exportModal.classList.add('hidden');
        exportModal.classList.remove('active');
    };

    if (exportBtn) {
        exportBtn.addEventListener('click', (e) => {
            e.preventDefault();
            openExportModal();
        });
    }
    const exportCloseBtn = document.getElementById('exportCloseBtn');
    const exportCancelBtn = document.getElementById('exportCancelBtn');
    if (exportCloseBtn) exportCloseBtn.addEventListener('click', closeExportModal);
    if (exportCancelBtn) exportCancelBtn.addEventListener('click', closeExportModal);
    if (exportModal) {
        exportModal.addEventListener('click', (e) => {
            if (e.target === exportModal) closeExportModal();
        });
    }

    if (exportStartBtn) {
        exportStartBtn.addEventListener('click', async () => {
            const format = selectedFormat;
            const baseName = safeBaseName();

            if (format === 'board') {
                window.__pendingProjectName = baseName;
                closeExportModal();
                const saveBtn = document.getElementById('saveProjectBtn');
                if (saveBtn) saveBtn.click();
                return;
            }

            if (format === 'jpg-view' || format === 'png-view') {
                const canvas = await buildBoardExportCanvas();
                if (format === 'jpg-view') {
                    downloadCanvas(canvas, 'image/jpeg', `${baseName}.jpg`, 0.95);
                } else {
                    downloadCanvas(canvas, 'image/png', `${baseName}.png`);
                }
                closeExportModal();
                return;
            }

            const includeGrid = exportIncludeGrid ? exportIncludeGrid.checked : true;
            const includePdfPages = exportExpandPdfs ? exportExpandPdfs.checked : true;
            const pdfPagesScope = getSelectedPdfScope();
            const plan = buildExportPlan({ includePdfPages, pdfPagesScope });

            if (plan.items.length === 0) {
                alert('На страницах пока ничего не нарисовано.');
                return;
            }

            const origLabel = exportStartBtn.textContent;
            exportStartBtn.disabled = true;

            try {
                if (format === 'pdf-pages') {
                    const scale = selectedPdfQuality || 2;
                    const layout = getPageLayout(canvasState);
                    const boardWidthPt = (layout.width / PAGE_PX_PER_MM) * (72 / 25.4);
                    const boardHeightPt = (layout.height / PAGE_PX_PER_MM) * (72 / 25.4);
                    const entries = [];

                    for (let i = 0; i < plan.items.length; i++) {
                        exportStartBtn.textContent = `Сборка ${i + 1} / ${plan.items.length}...`;
                        const item = plan.items[i];
                        if (item.kind === 'board-page') {
                            const canvas = await buildPageExportCanvas(item.page, scale, includeGrid, item.pdfNotices);
                            entries.push({ canvas, widthPt: boardWidthPt, heightPt: boardHeightPt });
                        } else {
                            const canvas = await buildExpandedPdfPageCanvas(
                                item.pdfLayer, item.pageNum, scale, item.sourceBoardOrder
                            );
                            const wPt = ((item.pdfLayer.width || layout.width) / PAGE_PX_PER_MM) * (72 / 25.4);
                            const hPt = ((item.pdfLayer.height || layout.height) / PAGE_PX_PER_MM) * (72 / 25.4);
                            entries.push({ canvas, widthPt: wPt, heightPt: hPt });
                        }
                    }

                    const pdf = createPdfFromCanvases(entries, boardWidthPt, boardHeightPt);
                    downloadBlob(pdf, `${baseName}.pdf`);
                    closeExportModal();
                    return;
                }

                for (let i = 0; i < plan.items.length; i++) {
                    exportStartBtn.textContent = `Экспорт ${i + 1} / ${plan.items.length}...`;
                    const item = plan.items[i];
                    const indexLabel = String(i + 1).padStart(2, '0');
                    if (item.kind === 'board-page') {
                        const canvas = await buildPageExportCanvas(item.page, 3, includeGrid, item.pdfNotices);
                        await downloadPageCanvas(canvas, `${baseName}-${indexLabel}.png`);
                    } else {
                        const canvas = await buildExpandedPdfPageCanvas(
                            item.pdfLayer, item.pageNum, 3, item.sourceBoardOrder
                        );
                        await downloadPageCanvas(canvas, `${baseName}-${indexLabel}-pdf-p${item.pageNum}.png`);
                    }
                    await new Promise(resolve => setTimeout(resolve, 250));
                }
                closeExportModal();
            } finally {
                exportStartBtn.textContent = origLabel;
                exportStartBtn.disabled = false;
            }
        });
    }

    // --- Save Project ---
    document.getElementById('saveProjectBtn').addEventListener('click', (e) => {
        e.preventDefault();
        
        const projectData = {
            viewState: {
                panX: canvasState.panX,
                panY: canvasState.panY,
                zoom: canvasState.zoom,
                canvasMode: canvasState.canvasMode || 'infinite',
                pageFormat: canvasState.pageFormat || 'A4',
                pageOrientation: canvasState.pageOrientation || 'portrait',
                showPageGuides: canvasState.showPageGuides !== false,
                rulers: canvasState.rulers || [],
                stickerLinks: canvasState.viewState ? (canvasState.viewState.stickerLinks || []) : []
            },
            layers: serializeLayers(canvasState.layers)
        };

        const dataStr = JSON.stringify(projectData);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `${window.__pendingProjectName || 'project'}.board`;
        window.__pendingProjectName = null;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
    });

    // --- Open Project ---
    const projectUploadInput = document.getElementById('projectUpload');
    document.getElementById('openProjectBtn').addEventListener('click', (e) => {
        e.preventDefault();
        projectUploadInput.click();
    });

    projectUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            loadState(event.target.result);
        };
        reader.onerror = () => {
            console.error("Не удалось прочитать файл.");
            alert("Ошибка при чтении файла.");
        }
        reader.readAsText(file);
        e.target.value = null;
    });

    // --- Image Upload Logic ---
    const imageUploadInput = document.getElementById('imageUpload');

    imageUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const centerPos = {
            x: (drawingCanvas.width / 2 - canvasState.panX) / canvasState.zoom,
            y: (drawingCanvas.height / 2 - canvasState.panY) / canvasState.zoom
        };

        processImageFile(file, centerPos, canvasState, redrawCallback, saveState);
        
        e.target.value = null;
    });

    // --- PDF Upload Logic ---
    const pdfUploadInput = document.getElementById('pdfUpload');

    pdfUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const centerPos = {
            x: (drawingCanvas.width / 2 - canvasState.panX) / canvasState.zoom,
            y: (drawingCanvas.height / 2 - canvasState.panY) / canvasState.zoom
        };

        processPdfFile(file, centerPos, canvasState, redrawCallback, saveState);

        e.target.value = null;
    });

    // --- Централизованная обработка Drag-and-Drop ---
    const dropZone = document.body; // Слушаем на всем body для удобства

    dropZone.addEventListener('dragenter', (e) => {
        e.preventDefault();
        e.stopPropagation();
        // Показываем оверлей, только если перетаскивается файл
        if (e.dataTransfer.types.includes('Files')) {
            document.body.classList.add('drag-over');
        }
    });

    dropZone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        // Убираем подсветку, если курсор покинул окно
        if (e.relatedTarget === null || e.target === document.body) {
             document.body.classList.remove('drag-over');
        }
    });

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault(); 
        e.stopPropagation();
    });
    
    dropZone.addEventListener('drop', (e) => { 
        e.preventDefault(); 
        e.stopPropagation();
        document.body.classList.remove('drag-over');

        // Используем getMousePos, чтобы координаты были относительно холста
        const pos = getMousePos(e, canvasState); 
        
        let file = null;

        // Приоритет 1: Проверяем e.dataTransfer.items - это часто работает лучше на Android.
        if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
            // Итерируем в поиске первого элемента, который является файлом.
            for (let i = 0; i < e.dataTransfer.items.length; i++) {
                if (e.dataTransfer.items[i].kind === 'file') {
                    file = e.dataTransfer.items[i].getAsFile();
                    break; // Берем только первый найденный файл.
                }
            }
        } 
        // Приоритет 2 (Fallback): Если .items не сработал или пуст, пробуем старый метод .files.
        else if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            file = e.dataTransfer.files[0];
        }

        if (file) {
            if (file.type.startsWith('image/')) {
                processImageFile(file, pos, canvasState, redrawCallback, saveState);
            } else if (file.type === 'application/pdf') {
                processPdfFile(file, pos, canvasState, redrawCallback, saveState);
            }
        }
    });
}