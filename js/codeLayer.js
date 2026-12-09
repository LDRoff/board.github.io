// --- START OF FILE js/codeLayer.js ---
// Виджет кода на доске: создание, отрисовка карточки с подсветкой синтаксиса и выводом, быстрый запуск, редактор.

import { cloneLayersForAction } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';
import { getRenderProfile } from './performanceConfig.js?v=1.4.20';
import {
    CODE_TEMPLATES,
    CANVAS_TOKEN_COLORS,
    getLanguageMeta,
    tokenizeLine,
} from './codeHighlight.js?v=1.4.20';
import { runCodeSandboxed } from './codeRunner.js?v=1.4.21';

const DEFAULT_FILENAMES = {
    python: 'main.py',
    javascript: 'script.js',
    html: 'index.html',
    cpp: 'main.cpp',
    pascal: 'program.pas',
    sql: 'query.sql',
};

export function defaultCodeConfig(opts = {}) {
    const language = opts.language || 'python';
    return {
        language,
        title: typeof opts.title === 'string' && opts.title.trim()
            ? opts.title.trim()
            : (DEFAULT_FILENAMES[language] || 'code.txt'),
        code: typeof opts.code === 'string' ? opts.code : (CODE_TEMPLATES[language] || ''),
        stdin: typeof opts.stdin === 'string' ? opts.stdin : '',
        cardTheme: opts.cardTheme || 'dark', // 'dark' | 'light'
        fontSize: Number(opts.fontSize) || 14,
        showLineNumbers: opts.showLineNumbers !== false,
        showOutputOnCard: opts.showOutputOnCard !== false,
        scrollLine: Math.max(0, Math.floor(Number(opts.scrollLine) || 0)),
        lastStdout: typeof opts.lastStdout === 'string' ? opts.lastStdout : '',
        lastStderr: typeof opts.lastStderr === 'string' ? opts.lastStderr : '',
        lastOk: typeof opts.lastOk === 'boolean' ? opts.lastOk : null,
        lastElapsed: typeof opts.lastElapsed === 'string' ? opts.lastElapsed : '',
    };
}

export function estimateCodeCardSize(cfg) {
    const codeLines = String(cfg.code || '').split('\n');
    const fontSize = Number(cfg.fontSize) || 14;
    const lineH = Math.round(fontSize * 1.52);
    const maxLineChars = codeLines.reduce((m, l) => Math.max(m, l.length), 24);
    const width = Math.max(440, Math.min(720, Math.round(maxLineChars * fontSize * 0.62 + 84)));

    const visibleCodeLines = Math.min(28, Math.max(5, codeLines.length));
    let height = 38 + visibleCodeLines * lineH + 20;

    const hasOut = cfg.showOutputOnCard !== false && (cfg.lastStdout || cfg.lastStderr);
    if (hasOut) {
        const outText = [cfg.lastStdout, cfg.lastStderr].filter(Boolean).join('\n');
        const outLines = Math.min(8, Math.max(1, outText.split('\n').length));
        height += 32 + outLines * Math.round((fontSize - 1) * 1.45) + 14;
    }

    return { width, height: Math.max(190, Math.min(760, height)) };
}

export function createCodeLayer(config = {}, opts = {}) {
    const cfg = defaultCodeConfig(config);
    const est = estimateCodeCardSize(cfg);
    const width = opts.width || est.width;
    const height = opts.height || est.height;
    return {
        id: `code_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'code',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width,
        height,
        rotation: 0,
        ...cfg,
    };
}

export function addCodeToBoard(canvasState, layer) {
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
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'creation', before: [], after: cloneLayersForAction([layer]) });
    }
    canvasState.selectedLayers = [layer];
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
    return layer;
}

function codeCacheKey(layer) {
    return JSON.stringify({
        w: Math.round(layer.width || 0),
        h: Math.round(layer.height || 0),
        lang: layer.language,
        title: layer.title,
        code: layer.code,
        cardTheme: layer.cardTheme,
        fontSize: layer.fontSize,
        showLineNumbers: layer.showLineNumbers,
        showOutputOnCard: layer.showOutputOnCard,
        scrollLine: Math.max(0, Math.floor(Number(layer.scrollLine) || 0)),
        lastStdout: layer.lastStdout,
        lastStderr: layer.lastStderr,
        lastOk: layer.lastOk,
        lastElapsed: layer.lastElapsed,
        isRunning: !!layer._isRunning,
    });
}

export function getCodeScrollMetrics(layer) {
    const h = Math.max(140, layer?.height || 300);
    const headerH = 36;
    const fontSize = Number(layer?.fontSize) || 14;
    const lineH = Math.round(fontSize * 1.52);
    const showOut = layer?.showOutputOnCard !== false && !!(layer?.lastStdout || layer?.lastStderr);
    let outAreaH = 0;
    if (showOut) {
        const outFontSize = Math.max(11, fontSize - 1);
        const outLineH = Math.round(outFontSize * 1.42);
        const outRows = (layer.lastStdout ? layer.lastStdout.split('\n').length : 0)
            + (layer.lastStderr ? layer.lastStderr.split('\n').length : 0);
        const maxOutH = Math.round((h - headerH) * 0.42);
        outAreaH = Math.min(maxOutH, 26 + Math.min(8, outRows) * outLineH + 10);
    }
    const codeAreaH = Math.max(30, h - headerH - outAreaH);
    const lines = String(layer?.code || '').split('\n');
    const maxVisibleLines = Math.max(1, Math.floor((codeAreaH - 14) / lineH));
    const maxScroll = Math.max(0, lines.length - maxVisibleLines);
    const scrollLine = Math.max(0, Math.min(maxScroll, Math.floor(Number(layer?.scrollLine) || 0)));
    return { totalLines: lines.length, maxVisibleLines, maxScroll, scrollLine, lineH, headerH, codeAreaH, outAreaH };
}

export function scrollCodeLayerBy(canvasState, layer, deltaLines) {
    if (!layer || layer.type !== 'code') return false;
    const m = getCodeScrollMetrics(layer);
    if (m.maxScroll <= 0) return false;
    const next = Math.max(0, Math.min(m.maxScroll, m.scrollLine + deltaLines));
    if (next === m.scrollLine) return true; // поглощаем скролл на границе, но не зумим доску случайно
    layer.scrollLine = next;
    layer._codeCache = null;
    if (canvasState?.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    if (canvasState?.redraw) canvasState.redraw();
    if (canvasState?.saveViewState) canvasState.saveViewState();
    return true;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, h, r);
    } else {
        ctx.rect(x, y, w, h);
    }
}

function renderCodeCardIntoCtx(ctx, w, h, layer) {
    const dark = layer.cardTheme !== 'light';
    const langMeta = getLanguageMeta(layer.language);
    const palette = dark ? CANVAS_TOKEN_COLORS.dark : CANVAS_TOKEN_COLORS.light;

    // Фон карточки
    ctx.save();
    drawRoundedRectPath(ctx, 0.5, 0.5, w - 1, h - 1, 14);
    ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
    ctx.fill();
    ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.clip();

    // Шапка карточки
    const headerH = 36;
    ctx.fillStyle = dark ? '#1e293b' : '#f1f5f9';
    ctx.fillRect(0, 0, w, headerH);
    ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)';
    ctx.fillRect(0, headerH - 1, w, 1);

    // Бейдж языка
    ctx.font = '700 10.5px Inter, system-ui, sans-serif';
    const badgeTxt = langMeta.badge;
    const badgeW = ctx.measureText(badgeTxt).width + 14;
    drawRoundedRectPath(ctx, 12, 9, badgeW, 18, 6);
    ctx.fillStyle = langMeta.color;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeTxt, 12 + badgeW / 2, 18.5);

    // Имя файла / заголовок
    ctx.font = '600 12.5px Inter, system-ui, sans-serif';
    ctx.fillStyle = dark ? '#e2e8f0' : '#1e293b';
    ctx.textAlign = 'left';
    ctx.fillText(layer.title || DEFAULT_FILENAMES[layer.language] || 'code', 12 + badgeW + 10, 18.5);

    // Статус запуска справа
    let statusTxt = '';
    let statusBg = '';
    let statusFg = '';
    if (layer._isRunning) {
        statusTxt = 'Выполняется...';
        statusBg = dark ? 'rgba(59, 130, 246, 0.25)' : 'rgba(59, 130, 246, 0.14)';
        statusFg = dark ? '#93c5fd' : '#1d4ed8';
    } else if (layer.lastOk === true) {
        statusTxt = layer.lastElapsed ? `OK · ${layer.lastElapsed}` : 'OK';
        statusBg = dark ? 'rgba(34, 197, 94, 0.2)' : 'rgba(34, 197, 94, 0.14)';
        statusFg = dark ? '#86efac' : '#15803d';
    } else if (layer.lastOk === false) {
        statusTxt = 'Ошибка';
        statusBg = dark ? 'rgba(239, 68, 68, 0.22)' : 'rgba(239, 68, 68, 0.14)';
        statusFg = dark ? '#fca5a5' : '#b91c1c';
    }

    if (statusTxt) {
        ctx.font = '600 11px Inter, system-ui, sans-serif';
        const sw = ctx.measureText(statusTxt).width + 14;
        drawRoundedRectPath(ctx, w - sw - 10, 9, sw, 18, 999);
        ctx.fillStyle = statusBg;
        ctx.fill();
        ctx.fillStyle = statusFg;
        ctx.textAlign = 'center';
        ctx.fillText(statusTxt, w - sw / 2 - 10, 18.5);
    }

    // Расчёт зоны вывода (внизу карточки)
    const showOut = layer.showOutputOnCard !== false && (layer.lastStdout || layer.lastStderr);
    const outFontSize = Math.max(11, (Number(layer.fontSize) || 14) - 1);
    const outLineH = Math.round(outFontSize * 1.42);
    const outRows = [];
    if (showOut) {
        if (layer.lastStdout) {
            layer.lastStdout.split('\n').forEach(t => outRows.push({ text: t, isErr: false }));
        }
        if (layer.lastStderr) {
            layer.lastStderr.split('\n').forEach(t => outRows.push({ text: t, isErr: true }));
        }
    }
    const maxOutH = Math.round((h - headerH) * 0.42);
    const rawOutH = showOut ? (26 + Math.min(8, outRows.length) * outLineH + 10) : 0;
    const outAreaH = showOut ? Math.min(maxOutH, rawOutH) : 0;
    const codeAreaH = h - headerH - outAreaH;

    // Отрисовка кода
    const fontSize = Number(layer.fontSize) || 14;
    const lineH = Math.round(fontSize * 1.52);
    const gutterW = layer.showLineNumbers !== false ? 40 : 12;
    const lines = String(layer.code || '').split('\n');

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, headerH, w, codeAreaH);
    ctx.clip();

    if (layer.showLineNumbers !== false) {
        ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.48)' : '#f8fafc';
        ctx.fillRect(0, headerH, gutterW - 4, codeAreaH);
    }

    ctx.font = `400 ${fontSize}px "JetBrains Mono", "Fira Code", Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'top';

    const maxVisibleLines = Math.max(1, Math.floor((codeAreaH - 14) / lineH));
    const maxScroll = Math.max(0, lines.length - maxVisibleLines);
    const startLine = Math.max(0, Math.min(maxScroll, Math.floor(Number(layer.scrollLine) || 0)));
    const drawCount = Math.min(lines.length - startLine, maxVisibleLines);

    for (let i = 0; i < drawCount; i++) {
        const lineIdx = startLine + i;
        const y = headerH + 10 + i * lineH;
        if (layer.showLineNumbers !== false) {
            ctx.fillStyle = dark ? '#475569' : '#94a3b8';
            ctx.textAlign = 'right';
            ctx.fillText(String(lineIdx + 1), gutterW - 12, y);
        }

        ctx.textAlign = 'left';
        let curX = gutterW + 6;
        const toks = tokenizeLine(lines[lineIdx], layer.language);
        for (const tok of toks) {
            if (curX > w - 16) break;
            ctx.fillStyle = palette[tok.type] || palette.plain;
            ctx.fillText(tok.text, curX, y);
            curX += ctx.measureText(tok.text).width;
        }
    }

    // Скроллбар и счётчик строк справа, если код длиннее видимой области (листается колёсиком без входа в редактор!)
    if (maxScroll > 0) {
        const trackX = w - 9;
        const trackY = headerH + 6;
        const trackH = Math.max(24, codeAreaH - 12);
        const thumbH = Math.max(22, Math.round(trackH * (maxVisibleLines / lines.length)));
        const thumbY = trackY + Math.round((trackH - thumbH) * (startLine / maxScroll));

        drawRoundedRectPath(ctx, trackX, trackY, 5, trackH, 3);
        ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
        ctx.fill();

        drawRoundedRectPath(ctx, trackX, thumbY, 5, thumbH, 3);
        ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(71, 85, 105, 0.45)';
        ctx.fill();

        const rangeTxt = `↕ ${startLine + 1}–${startLine + drawCount} / ${lines.length}`;
        ctx.font = '600 10.5px "JetBrains Mono", Consolas, monospace';
        const rw = ctx.measureText(rangeTxt).width + 12;
        drawRoundedRectPath(ctx, w - rw - 14, headerH + codeAreaH - 22, rw, 17, 8);
        ctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(241, 245, 249, 0.92)';
        ctx.fill();
        ctx.fillStyle = dark ? '#94a3b8' : '#475569';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rangeTxt, w - rw / 2 - 14, headerH + codeAreaH - 13.5);
    }
    ctx.restore();

    // Отрисовка консоли вывода внизу карточки
    if (showOut && outAreaH > 24) {
        const outY = headerH + codeAreaH;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, outY, w, outAreaH);
        ctx.clip();

        ctx.fillStyle = dark ? '#020617' : '#f8fafc';
        ctx.fillRect(0, outY, w, outAreaH);
        ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.2)' : 'rgba(15, 23, 42, 0.1)';
        ctx.fillRect(0, outY, w, 1);

        ctx.font = '700 10px Inter, system-ui, sans-serif';
        ctx.fillStyle = dark ? '#64748b' : '#64748b';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('ВЫВОД ПРОГРАММЫ', 14, outY + 7);

        ctx.font = `400 ${outFontSize}px "JetBrains Mono", Consolas, monospace`;
        const maxOutLines = Math.max(1, Math.floor((outAreaH - 26) / outLineH));
        for (let i = 0; i < Math.min(outRows.length, maxOutLines); i++) {
            const row = outRows[i];
            ctx.fillStyle = row.isErr
                ? (dark ? '#f87171' : '#dc2626')
                : (dark ? '#a7f3d0' : '#0f766e');
            ctx.fillText(row.text, 14, outY + 23 + i * outLineH);
        }
        ctx.restore();
    }

    ctx.restore();
}

function buildCodeCardCanvas(layer, dpr = 1) {
    const w = Math.max(220, Math.round(layer.width || 500));
    const h = Math.max(140, Math.round(layer.height || 300));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    renderCodeCardIntoCtx(ctx, w, h, layer);
    return canvas;
}

export function drawCodeLayer(ctx, layer) {
    if (!layer) return;
    const profile = getRenderProfile();
    const w = Math.max(220, layer.width || 500);
    const h = Math.max(140, layer.height || 300);

    // В высоком и сбалансированном качестве рисуем векторно прямо в тайл/холст (максимальная чёткость текста)
    if (profile.vectorWidgets) {
        ctx.save();
        ctx.translate(layer.x, layer.y);
        renderCodeCardIntoCtx(ctx, w, h, layer);
        ctx.restore();
        return;
    }

    const dpr = profile.widgetCacheDpr || 1;
    const key = `${dpr}_${codeCacheKey(layer)}`;
    if (!layer._codeCache || layer._codeCache.key !== key) {
        layer._codeCache = {
            key,
            canvas: buildCodeCardCanvas(layer, dpr),
        };
    }
    ctx.drawImage(layer._codeCache.canvas, layer.x, layer.y, layer.width, layer.height);
}

export async function quickRunCodeLayer(canvasState, layer) {
    if (!canvasState || !layer || layer._isRunning) return;
    const langMeta = getLanguageMeta(layer.language);
    if (!langMeta.runnable || langMeta.kind !== 'console') {
        openCodeEditor(canvasState, layer);
        return;
    }

    const before = cloneLayersForAction([layer]);
    layer._isRunning = true;
    layer._codeCache = null;
    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    if (canvasState.redraw) canvasState.redraw();

    const res = await runCodeSandboxed(layer.language, layer.code, layer.stdin || '');

    layer._isRunning = false;
    layer.lastStdout = res.stdout || '';
    layer.lastStderr = res.stderr || '';
    layer.lastOk = !!res.ok;
    layer.lastElapsed = res.elapsedText || '';
    layer.showOutputOnCard = true;
    // Подстраиваем высоту, если вывод раньше был скрыт и карточка слишком низкая
    const est = estimateCodeCardSize(layer);
    if (layer.height < est.height) {
        layer.height = est.height;
    }
    layer._codeCache = null;

    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([layer]) });
    }
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
}

export function openCodeEditor(canvasState, layer = null, opts = {}) {
    if (!canvasState) return;
    let target = layer;
    if (!target) {
        // Сразу создаём компактную карточку кода на доске без перекрывающего окна
        target = createCodeLayer({}, {
            x: opts.x !== undefined ? opts.x : 0,
            y: opts.y !== undefined ? opts.y : 0,
        });
        addCodeToBoard(canvasState, target);
    }

    import('./codeInlineEditor.js?v=1.4.25').then(({ startInlineCodeEditing }) => {
        startInlineCodeEditing(canvasState, target);
    }).catch((err) => {
        console.error('Не удалось открыть встроенный редактор кода:', err);
    });
}
// --- END OF FILE js/codeLayer.js ---
