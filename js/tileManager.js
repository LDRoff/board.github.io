// --- START OF FILE js/tileManager.js ---

import { getTransformedBoundingBox, doBoxesIntersect } from './geometry.js?v=1.4.19';
import { getRenderProfile } from './performanceConfig.js?v=1.4.20';

// Размер одной плитки в ЛОГИЧЕСКИХ пикселях
const TILE_SIZE = 1024;
// Размер ячейки сетки (должен совпадать с utils.js, но здесь для расчетов)
const SPATIAL_CELL = 500;
// Предел памяти под текстуры тайлов (одна плитка — до 2048x2048x4 ≈ 16 МБ)
const MAX_TILE_BYTES = 256 * 1024 * 1024;

export class TileManager {
    constructor() {
        this.tiles = new Map();
        this.cachedZoom = 1;
        this.renderQueue = new Map();
        this.isProcessingQueue = false;
        this.updateTimeout = null;
        this.totalBytes = 0;
        // Базовый бюджет времени. Для ластика будем его динамически повышать.
        this.frameBudget = 16;
        this.isColdStart = true; // First render gets a higher budget
    }

    clear() {
        // Обнуляем размеры канвасов, чтобы GPU-память освобождалась сразу,
        // а не после сборки мусора.
        this.tiles.forEach(tile => {
            if (tile.canvas) {
                tile.canvas.width = 0;
                tile.canvas.height = 0;
            }
        });
        this.tiles.clear();
        this.totalBytes = 0;
        this.renderQueue.clear();
        this.isProcessingQueue = false;
    }

    _disposeTile(key, tile) {
        if (tile && tile.canvas) {
            tile.canvas.width = 0;
            tile.canvas.height = 0;
        }
        this.totalBytes = Math.max(0, this.totalBytes - ((tile && tile.bytes) || 0));
        this.tiles.delete(key);
    }

    invalidateLayer(layer, state) {
        const box = getTransformedBoundingBox(layer);

        if (state && state.layerBBoxCache) {
            if (box) {
                state.layerBBoxCache.set(layer.id, box);
            } else {
                state.layerBBoxCache.delete(layer.id);
            }
        }

        if (!box) return;

        const startCol = Math.floor(box.x / TILE_SIZE);
        const endCol = Math.floor((box.x + box.width) / TILE_SIZE);
        const startRow = Math.floor(box.y / TILE_SIZE);
        const endRow = Math.floor((box.y + box.height) / TILE_SIZE);

        for (let row = startRow; row <= endRow; row++) {
            for (let col = startCol; col <= endCol; col++) {
                const key = `${col}_${row}`;
                if (this.tiles.has(key)) {
                    this.tiles.get(key).isDirty = true;
                }
                // Если плитка помечена грязной, удаляем её из очереди, 
                // чтобы она была добавлена заново с актуальными параметрами при отрисовке
                if (this.renderQueue.has(key)) {
                    this.renderQueue.delete(key);
                }
            }
        }
    }

    // skipRedraw: если true — не вызывать state.redraw() после обработки
    // (используется когда processQueue вызывается из drawVisibleTiles)
    processQueue(state, drawLayerCallback, skipRedraw = false) {
        const isEraser = state.activeTool === 'eraser';
        const isPerformanceCriticalAction = (state.isInteracting || state.isPanning || state.isMultiTouching || (state.isDrawing && !isEraser));

        if (isPerformanceCriticalAction) {
            this.isProcessingQueue = false;
            setTimeout(() => {
                if (this.renderQueue.size > 0 && !this.isProcessingQueue) {
                    this.processQueue(state, drawLayerCallback);
                }
            }, 100);
            return;
        }

        if (this.renderQueue.size === 0) {
            this.isProcessingQueue = false;
            return;
        }

        this.isProcessingQueue = true;

        const startTime = performance.now();
        // Cold start: render tiles faster to reduce initial load freeze
        const currentBudget = this.isColdStart ? 32 : (isEraser ? 48 : this.frameBudget);

        const viewportCenterCol = Math.floor((-state.panX / state.zoom + (state.canvas.width / state.zoom) / 2) / TILE_SIZE);
        const viewportCenterRow = Math.floor((-state.panY / state.zoom + (state.canvas.height / state.zoom) / 2) / TILE_SIZE);

        const queueEntries = Array.from(this.renderQueue.entries());

        queueEntries.sort((a, b) => {
            const distA = Math.abs(a[1].col - viewportCenterCol) + Math.abs(a[1].row - viewportCenterRow);
            const distB = Math.abs(b[1].col - viewportCenterCol) + Math.abs(b[1].row - viewportCenterRow);
            return distA - distB;
        });

        let processedCount = 0;

        for (const [key, params] of queueEntries) {
            if (performance.now() - startTime > currentBudget) {
                break;
            }

            if ((state.isInteracting || state.isPanning) && !isEraser) {
                break;
            }

            this.renderQueue.delete(key);
            processedCount++;

            this._renderTile(key, params, state, drawLayerCallback);
        }

        // Вызываем redraw только если это фоновая обработка (не из drawVisibleTiles)
        if (processedCount > 0 && state.redraw && !skipRedraw) {
            requestAnimationFrame(() => {
                if (state.redraw) state.redraw();
            });
        }

        if (this.renderQueue.size > 0) {
            // Use setTimeout to yield to the UI event loop between batches
            // This prevents frame-stacking that causes sustained freeze
            setTimeout(() => this.processQueue(state, drawLayerCallback), 0);
        } else {
            this.isProcessingQueue = false;
            // Cold start is over once all initial tiles are rendered
            if (this.isColdStart) this.isColdStart = false;
        }
    }

    _renderTile(key, params, state, drawLayerCallback) {
        const { col, row, scaleFactor, dpr } = params;
        const profile = getRenderProfile();

        // Размер текстуры зависит от выбранного качества рендера (4096 / 2048 / 1024)
        // Добавляем PADDING (2px), чтобы избежать сглаживания краев при масштабировании на границах
        const PADDING = 2;
        const textureSize = Math.min(profile.maxTileTexture, Math.ceil((TILE_SIZE + PADDING * 2) * scaleFactor * dpr));

        const c = document.createElement('canvas');
        c.width = textureSize;
        c.height = textureSize;

        const tCtx = c.getContext('2d', { alpha: true });

        // realScale учитывает clamp: если текстура была ограничена maxTileTexture,
        // масштаб уменьшается пропорционально, чтобы контент не вылезал за границы
        const realScale = textureSize / (TILE_SIZE + PADDING * 2);
        tCtx.scale(realScale, realScale);
        tCtx.translate(-(col * TILE_SIZE - PADDING), -(row * TILE_SIZE - PADDING));

        tCtx.imageSmoothingEnabled = true;
        tCtx.imageSmoothingQuality = profile.smoothingQuality;

        const tileRect = {
            x: col * TILE_SIZE - PADDING,
            y: row * TILE_SIZE - PADDING,
            width: TILE_SIZE + PADDING * 2,
            height: TILE_SIZE + PADDING * 2
        };

        let candidateSet = null;
        if (state.spatialGrid && state.spatialGrid.size > 0) {
            candidateSet = new Set();
            const startGridCol = Math.floor(tileRect.x / SPATIAL_CELL);
            const endGridCol = Math.floor((tileRect.x + tileRect.width) / SPATIAL_CELL);
            const startGridRow = Math.floor(tileRect.y / SPATIAL_CELL);
            const endGridRow = Math.floor((tileRect.y + tileRect.height) / SPATIAL_CELL);

            for (let r = startGridRow; r <= endGridRow; r++) {
                for (let cc = startGridCol; cc <= endGridCol; cc++) {
                    const cellKey = `${cc}_${r}`;
                    const cellLayers = state.spatialGrid.get(cellKey);
                    if (cellLayers) {
                        for (let i = 0; i < cellLayers.length; i++) {
                            candidateSet.add(cellLayers[i]);
                        }
                    }
                }
            }
        }

        let renderedLayerCount = 0;
        
        // --- ИЗМЕНЕНИЕ: Всегда перебираем state.layers для сохранения правильного Z-индекса (порядка слоев). ---
        // Если использовать итерацию по Set (candidateSet), порядок элементов сбивается 
        // из-за порядка обхода ячеек сетки, что приводит к неправильному наложению слоев на границах тайлов.
        state.layers.forEach(layer => {
            if (candidateSet && !candidateSet.has(layer)) {
                return; // Пропускаем слои, которых нет в сетке для этого тайла
            }

            if (state.layersToErase.has(layer)) {
                return;
            }

            // Skip layers currently being edited — the DOM editor shows them instead.
            if (layer.isEditing || layer._liveSimActive) {
                return;
            }

            // Фильтр привязанных к PDF слоев
            if (layer.parentId) {
                const parent = state.layers.find(l => l.id === layer.parentId);
                if (parent && parent.type === 'pdf') {
                    if (parent.currentPage !== layer.parentPage) {
                        return; // Пропускаем, если страница не та
                    }
                }
            }

            let box = state.layerBBoxCache ? state.layerBBoxCache.get(layer.id) : null;
            if (!box) {
                box = getTransformedBoundingBox(layer);
                if (box && state.layerBBoxCache) state.layerBBoxCache.set(layer.id, box);
            }

            if (box && !doBoxesIntersect(box, tileRect)) {
                return;
            }

            drawLayerCallback(tCtx, layer, { zoom: realScale, isTileRender: true, layers: state.layers, tileManager: this, redraw: state.redraw });
            renderedLayerCount++;
        });

        // Отладочный вывод по тайлу удалён: он выполнялся на каждый тайл

        // Пересчёт памяти: старую текстуру того же ключа освобождаем,
        // иначе учёт байтов «уплывал» бы при каждом перерендере тайла.
        const previous = this.tiles.get(key);
        if (previous) {
            this.totalBytes = Math.max(0, this.totalBytes - (previous.bytes || 0));
            if (previous.canvas) {
                previous.canvas.width = 0;
                previous.canvas.height = 0;
            }
        }

        const bytes = c.width * c.height * 4;
        this.totalBytes += bytes;

        this.tiles.set(key, {
            canvas: c,
            ctx: tCtx,
            isDirty: false,
            zoom: scaleFactor,
            dpr: dpr,
            realScale: realScale,
            padding: PADDING,
            bytes: bytes
        });
    }

    drawVisibleTiles(ctx, state, drawLayerCallback) {
        const { panX, panY, zoom, canvas, isInteracting, isMultiTouching, isPanning, isDrawing } = state;
        const profile = getRenderProfile();
        const screenDpr = window.devicePixelRatio || 1;
        const renderDpr = profile.effectiveDpr;

        const isEraser = state.activeTool === 'eraser';
        const isActionActive = isMultiTouching || isPanning || (isDrawing && !isEraser) || isInteracting;

        const zoomDiff = Math.abs(zoom - this.cachedZoom);
        if (zoomDiff > this.cachedZoom * profile.zoomRefetchRatio && !isActionActive) {
            if (this.updateTimeout) clearTimeout(this.updateTimeout);
            this.updateTimeout = setTimeout(() => {
                this.cachedZoom = zoom;
                if (state.redraw) state.redraw();
                this.updateTimeout = null;
            }, profile.zoomDebounceMs);
        }

        const logicalCanvasWidth = canvas.width / screenDpr;
        const logicalCanvasHeight = canvas.height / screenDpr;

        const worldLeft = -panX / zoom;
        const worldTop = -panY / zoom;
        const worldRight = (logicalCanvasWidth - panX) / zoom;
        const worldBottom = (logicalCanvasHeight - panY) / zoom;

        const startCol = Math.floor(worldLeft / TILE_SIZE);
        const endCol = Math.floor(worldRight / TILE_SIZE);
        const startRow = Math.floor(worldTop / TILE_SIZE);
        const endRow = Math.floor(worldBottom / TILE_SIZE);

        const targetZoom = this.cachedZoom;

        // --- ШАГ 1: Собираем грязные тайлы в очередь ---
        let queuedCount = 0;
        for (let row = startRow; row <= endRow; row++) {
            for (let col = startCol; col <= endCol; col++) {
                const key = `${col}_${row}`;
                const tile = this.tiles.get(key);

                const needsUpdate = !tile || tile.isDirty || tile.zoom !== targetZoom || tile.dpr !== renderDpr;

                if (needsUpdate && !this.renderQueue.has(key)) {
                    if (!isActionActive) {
                        const renderingScale = targetZoom;
                        this.renderQueue.set(key, {
                            col, row, scaleFactor: renderingScale, dpr: renderDpr
                        });
                        queuedCount++;
                    }
                }
            }
        }

        // Отладочный вывод по кадру удалён: он выполнялся на каждый кадр

        // --- ШАГ 2: Обрабатываем очередь СИНХРОННО, но БЕЗ вызова state.redraw() ---
        // skipRedraw=true предотвращает рекурсивный вход в redrawCanvas
        if (this.renderQueue.size > 0 && !isActionActive) {
            this.processQueue(state, drawLayerCallback, true);
        }

        // --- ШАГ 3: Рисуем тайлы ---
        for (let row = startRow; row <= endRow; row++) {
            for (let col = startCol; col <= endCol; col++) {
                const key = `${col}_${row}`;
                const tile = this.tiles.get(key);

                if (tile) {
                    const P = tile.padding !== undefined ? tile.padding : 2;
                    const rScale = tile.realScale || (tile.canvas.width / (TILE_SIZE + P * 2));
                    const screenOverlap = 0.5 / zoom;
                    const safeOverlap = Math.min(screenOverlap, P - 0.1);

                    ctx.drawImage(
                        tile.canvas,
                        (P - safeOverlap) * rScale,
                        (P - safeOverlap) * rScale,
                        (TILE_SIZE + safeOverlap * 2) * rScale,
                        (TILE_SIZE + safeOverlap * 2) * rScale,
                        col * TILE_SIZE - safeOverlap,
                        row * TILE_SIZE - safeOverlap,
                        TILE_SIZE + safeOverlap * 2,
                        TILE_SIZE + safeOverlap * 2
                    );
                }
            }
        }

        // Фоновая обработка оставшихся тайлов (если не успели за бюджет)
        if (this.renderQueue.size > 0 && !this.isProcessingQueue) {
            requestAnimationFrame(() => {
                if (this.renderQueue.size > 0 && !this.isProcessingQueue) {
                    this.processQueue(state, drawLayerCallback);
                }
            });
        }

        if (this.tiles.size > profile.maxTiles || this.totalBytes > profile.maxTileBytes) {
            // Удаляем только тайлы за пределами вьюпорта (+2 тайла запаса):
            // видимые трогать нельзя, иначе появятся «дыры» до перерисовки.
            const keysToDispose = [];
            for (const [key, tile] of this.tiles) {
                const [c, r] = key.split('_').map(Number);
                if (c < startCol - 2 || c > endCol + 2 || r < startRow - 2 || r > endRow + 2) {
                    keysToDispose.push([key, tile]);
                }
            }
            keysToDispose.forEach(([key, tile]) => this._disposeTile(key, tile));
        }
    }
}
// --- END OF FILE js/tileManager.js ---