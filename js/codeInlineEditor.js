// --- START OF FILE js/codeInlineEditor.js ---
// Бесшовное редактирование кода прямо на доске (как текстовый блок: transform: scale(zoom), без отдельного окна).
// Компактная плавающая мини-панель сверху даёт выбор языка, stdin, смену темы и запуск в песочнице.

import {
    CODE_LANGUAGES,
    CODE_TEMPLATES,
    getLanguageMeta,
    highlightCodeToHtml,
    escapeHtml,
} from './codeHighlight.js?v=1.4.20';
import {
    runCodeSandboxed,
    stopActiveCodeRun,
    buildSandboxedHtmlSrcdoc,
} from './codeRunner.js?v=1.4.21';
import { cloneLayersForAction } from './utils.js?v=1.4.19';
import { estimateCodeCardSize } from './codeLayer.js?v=1.4.21';

const DEFAULT_NAMES = {
    python: 'main.py',
    javascript: 'script.js',
    html: 'index.html',
    cpp: 'main.cpp',
    pascal: 'program.pas',
    sql: 'query.sql',
};

const SVG = {
    play: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    sun: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    stdin: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>',
};

let activeSession = null;

export function isEditingCodeInline() {
    return !!activeSession;
}

export function finishInlineCodeEditing(commit = true) {
    if (!activeSession) return;
    activeSession.finish(commit);
}

export function syncInlineCodeEditorPosition() {
    if (activeSession && typeof activeSession.positionOverlay === 'function') {
        activeSession.positionOverlay();
    }
}

export function startInlineCodeEditing(canvasState, layer) {
    if (!canvasState || !layer) return;

    if (activeSession && activeSession.layer && activeSession.layer.id === layer.id) {
        activeSession.focus();
        return;
    }

    if (activeSession) {
        activeSession.finish(true);
    }

    const beforeSnapshot = cloneLayersForAction([layer]);
    let isRunning = false;
    let stdinOpen = !!(layer.stdin && layer.stdin.trim().length > 0);

    layer.isEditing = true;
    canvasState.isEditingCode = true;
    canvasState.selectedLayers = [layer];
    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();

    // 1. Компактная плавающая мини-панель управления (как у текстового блока)
    const bar = document.createElement('div');
    bar.className = 'code-float-bar';
    const curLangMeta = getLanguageMeta(layer.language);
    bar.innerHTML = `
        <div class="lt-dd" data-el="langDd">
            <button type="button" class="lt-dd-btn code-bar-dd-btn" data-el="langBtn">
                <span class="code-bar-badge" data-el="langBadge" style="background:${curLangMeta.color};">${curLangMeta.badge}</span>
                <span data-el="langLabel">${curLangMeta.short}</span>
                ${SVG.chev}
            </button>
            <div class="lt-dd-menu">
                ${CODE_LANGUAGES.map(l => `<button type="button" class="lt-dd-opt ${l.id === layer.language ? 'active' : ''}" data-lang="${l.id}">${l.short} (${l.badge})</button>`).join('')}
            </div>
        </div>
        <button type="button" class="code-bar-btn ${stdinOpen ? 'active' : ''}" data-act="stdin" title="Входные данные для input()">${SVG.stdin}<span>Ввод</span></button>
        <button type="button" class="code-bar-btn" data-act="theme" title="Светлая / тёмная карточка">${layer.cardTheme === 'light' ? SVG.moon : SVG.sun}</button>
        <button type="button" class="code-bar-run" data-act="run" title="Запустить (Ctrl+Enter)">${SVG.play}<span>Запуск</span></button>
        <button type="button" class="code-bar-done" data-act="done" title="Готово (Esc или клик вне)">${SVG.check}</button>
    `;

    // 2. Сама карточка кода — лежит точно на месте слоя на доске (1-в-1 масштаб с zoom)
    const container = document.createElement('div');
    container.className = `code-inline-editor code-seamless ${layer.cardTheme === 'light' ? 'theme-light' : ''}`;
    container.innerHTML = `
        <div class="code-card-head-inline">
            <span class="code-card-badge" data-el="cardBadge" style="background:${curLangMeta.color};">${curLangMeta.badge}</span>
            <input type="text" class="code-inline-title" value="${escapeHtml(layer.title || DEFAULT_NAMES[layer.language] || 'main.py')}" placeholder="main.py" title="Имя файла">
            <span class="code-inline-status" data-el="headStatus"></span>
        </div>
        <div class="code-inline-stdin-bar" style="${stdinOpen ? '' : 'display:none;'}">
            <span class="code-inline-stdin-label">stdin:</span>
            <textarea class="code-inline-stdin" rows="2" placeholder="Строки для input()..."></textarea>
        </div>
        <div class="code-inline-body">
            <div class="code-gutter" data-el="gutter">1</div>
            <div class="code-input-wrap">
                <pre class="code-highlight-layer" data-el="highlight" aria-hidden="true"></pre>
                <textarea class="code-textarea" data-el="textarea" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off"></textarea>
            </div>
        </div>
        <div class="code-inline-output-wrap" data-el="outWrap">
            <div class="code-inline-output-head">
                <span class="code-inline-output-title" data-el="outTitle">Вывод программы</span>
                <span class="code-inline-status" data-el="status"></span>
                <button type="button" class="code-inline-clear-btn" data-act="clear-out" title="Скрыть вывод">&times;</button>
            </div>
            <div class="code-inline-console" data-el="console"></div>
            <iframe class="code-inline-preview" data-el="preview" sandbox="allow-scripts" referrerpolicy="no-referrer" style="display:none;"></iframe>
        </div>
    `;

    document.body.appendChild(container);
    document.body.appendChild(bar);

    const langDd = bar.querySelector('[data-el="langDd"]');
    const langBtn = bar.querySelector('[data-el="langBtn"]');
    const langBadge = bar.querySelector('[data-el="langBadge"]');
    const langLabel = bar.querySelector('[data-el="langLabel"]');
    const stdinBtn = bar.querySelector('[data-act="stdin"]');
    const themeBtn = bar.querySelector('[data-act="theme"]');
    const runBtn = bar.querySelector('[data-act="run"]');
    const doneBtn = bar.querySelector('[data-act="done"]');

    const cardBadge = container.querySelector('[data-el="cardBadge"]');
    const titleInput = container.querySelector('.code-inline-title');
    const headStatus = container.querySelector('[data-el="headStatus"]');
    const clearOutBtn = container.querySelector('[data-act="clear-out"]');
    const stdinBar = container.querySelector('.code-inline-stdin-bar');
    const stdinInput = container.querySelector('.code-inline-stdin');
    const gutter = container.querySelector('[data-el="gutter"]');
    const highlightEl = container.querySelector('[data-el="highlight"]');
    const textarea = container.querySelector('[data-el="textarea"]');
    const outWrap = container.querySelector('[data-el="outWrap"]');
    const outTitle = container.querySelector('[data-el="outTitle"]');
    const statusEl = container.querySelector('[data-el="status"]');
    const consoleEl = container.querySelector('[data-el="console"]');
    const previewEl = container.querySelector('[data-el="preview"]');

    const fontSize = Number(layer.fontSize) || 14;
    const lineH = Math.round(fontSize * 1.52);
    textarea.style.fontSize = `${fontSize}px`;
    textarea.style.lineHeight = `${lineH}px`;
    highlightEl.style.fontSize = `${fontSize}px`;
    highlightEl.style.lineHeight = `${lineH}px`;
    gutter.style.fontSize = `${fontSize}px`;
    gutter.style.lineHeight = `${lineH}px`;

    textarea.value = layer.code || '';
    stdinInput.value = layer.stdin || '';

    function autoGrowLayerHeight() {
        const est = estimateCodeCardSize(layer);
        const targetH = Math.max(layer.height || 190, est.height + (stdinOpen ? 52 : 0));
        if (targetH > (layer.height || 0)) {
            layer.height = targetH;
        }
        positionOverlay();
    }

    function positionOverlay() {
        const zoom = canvasState.zoom || 1;
        const rect = canvasState.canvas ? canvasState.canvas.getBoundingClientRect() : { left: 0, top: 0 };
        const screenLeft = rect.left + layer.x * zoom + (canvasState.panX || 0);
        const screenTop = rect.top + layer.y * zoom + (canvasState.panY || 0);
        const w = Math.max(240, Math.round(layer.width || 480));
        const h = Math.max(160, Math.round(layer.height || 240));

        // 1-в-1 совпадение с карточкой на холсте (как текстовый блок!)
        container.style.left = `${screenLeft}px`;
        container.style.top = `${screenTop}px`;
        container.style.width = `${w}px`;
        container.style.height = `${h}px`;
        container.style.transformOrigin = 'left top';
        container.style.transform = `scale(${zoom})`;

        // Компактная плавающая панель прямо над карточкой (без масштабирования zoom, всегда читаемая)
        const barW = bar.offsetWidth || 320;
        const barH = bar.offsetHeight || 38;
        const cardCenterX = screenLeft + (w * zoom) / 2;
        const barLeft = Math.max(10, Math.min(window.innerWidth - barW - 10, cardCenterX - barW / 2));
        let barTop = screenTop - barH - 10;
        if (barTop < 10) barTop = screenTop + h * zoom + 10;
        barTop = Math.max(10, Math.min(window.innerHeight - barH - 10, barTop));
        bar.style.left = `${Math.round(barLeft)}px`;
        bar.style.top = `${Math.round(barTop)}px`;
    }

    function syncVisuals() {
        layer.code = textarea.value;
        highlightEl.innerHTML = highlightCodeToHtml(layer.code, layer.language) || ' ';
        const lineCount = Math.max(1, layer.code.split('\n').length);
        let nums = '';
        for (let i = 1; i <= lineCount; i++) nums += i + (i < lineCount ? '\n' : '');
        gutter.textContent = nums;
        gutter.style.display = layer.showLineNumbers !== false ? '' : 'none';
        autoGrowLayerHeight();
    }

    function syncScroll() {
        highlightEl.scrollTop = textarea.scrollTop;
        highlightEl.scrollLeft = textarea.scrollLeft;
        gutter.scrollTop = textarea.scrollTop;
    }

    function syncOutputUI() {
        const meta = getLanguageMeta(layer.language);
        stdinBtn.style.display = meta.kind === 'console' ? '' : 'none';
        if (meta.kind !== 'console') stdinBar.style.display = 'none';

        if (meta.kind === 'preview') {
            runBtn.style.display = '';
            runBtn.classList.remove('is-stop');
            runBtn.innerHTML = `${SVG.play}<span>Превью</span>`;
            outWrap.style.display = '';
            outTitle.textContent = 'Превью HTML / CSS';
            consoleEl.style.display = 'none';
            previewEl.style.display = '';
            statusEl.className = 'code-inline-status ok';
            statusEl.textContent = 'Sandbox';
            headStatus.textContent = '';
            previewEl.srcdoc = buildSandboxedHtmlSrcdoc(layer.code);
            return;
        }

        previewEl.style.display = 'none';
        consoleEl.style.display = '';

        if (!meta.runnable) {
            runBtn.style.display = 'none';
            outWrap.style.display = 'none';
            return;
        }

        runBtn.style.display = '';
        if (isRunning) {
            runBtn.classList.add('is-stop');
            runBtn.innerHTML = `${SVG.stop}<span>Стоп</span>`;
        } else {
            runBtn.classList.remove('is-stop');
            runBtn.innerHTML = `${SVG.play}<span>Запуск</span>`;
        }

        const hasOut = isRunning || !!(layer.lastStdout || layer.lastStderr);
        outWrap.style.display = hasOut ? '' : 'none';
        outTitle.textContent = 'Вывод программы';

        let stText = '';
        let stCls = 'code-inline-status';
        if (isRunning) {
            stText = statusEl.textContent || 'Выполняется...';
        } else if (layer.lastOk === true) {
            stCls = 'code-inline-status ok';
            stText = layer.lastElapsed ? `OK · ${layer.lastElapsed}` : 'OK';
        } else if (layer.lastOk === false) {
            stCls = 'code-inline-status err';
            stText = layer.lastElapsed ? `Ошибка · ${layer.lastElapsed}` : 'Ошибка';
        }
        statusEl.className = stCls;
        statusEl.textContent = stText;
        headStatus.className = stCls;
        headStatus.textContent = stText;

        let html = '';
        if (layer.lastStdout) html += `<div class="code-console-stdout">${escapeHtml(layer.lastStdout)}</div>`;
        if (layer.lastStderr) html += `<div class="code-console-stderr">${escapeHtml(layer.lastStderr)}</div>`;
        if (!html && isRunning) html = `<div class="code-console-empty">Запуск в песочнице...</div>`;
        consoleEl.innerHTML = html;
        autoGrowLayerHeight();
    }

    async function handleRun() {
        const meta = getLanguageMeta(layer.language);
        if (meta.kind === 'preview') {
            previewEl.srcdoc = buildSandboxedHtmlSrcdoc(layer.code);
            return;
        }
        if (!meta.runnable) return;

        if (isRunning) {
            stopActiveCodeRun();
            return;
        }

        isRunning = true;
        layer.lastStdout = '';
        layer.lastStderr = '';
        layer.lastOk = null;
        statusEl.textContent = layer.language === 'python' ? 'Загрузка Python...' : 'Выполняется...';
        syncOutputUI();

        const res = await runCodeSandboxed(layer.language, layer.code, layer.stdin || '', {
            timeoutMs: 3500,
            onStatus: (txt) => {
                statusEl.textContent = txt;
                headStatus.textContent = txt;
            },
        });

        isRunning = false;
        layer.lastStdout = res.stdout || '';
        layer.lastStderr = res.stderr || '';
        layer.lastOk = !!res.ok;
        layer.lastElapsed = res.elapsedText || '';
        layer.showOutputOnCard = true;
        syncOutputUI();
    }

    ['pointerdown', 'mousedown', 'touchstart'].forEach((evName) => {
        container.addEventListener(evName, (e) => e.stopPropagation(), { passive: true });
        bar.addEventListener(evName, (e) => e.stopPropagation(), { passive: true });
    });

    textarea.addEventListener('input', () => {
        syncVisuals();
        syncScroll();
    });
    textarea.addEventListener('scroll', syncScroll);

    textarea.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
            e.preventDefault();
            finish(true);
            return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            handleRun();
            return;
        }
        if (e.key === 'Tab') {
            e.preventDefault();
            const start = textarea.selectionStart;
            const end = textarea.selectionEnd;
            const val = textarea.value;
            if (!e.shiftKey) {
                textarea.value = val.slice(0, start) + '    ' + val.slice(end);
                textarea.selectionStart = textarea.selectionEnd = start + 4;
            } else {
                const lineStart = val.lastIndexOf('\n', start - 1) + 1;
                const prefix = val.slice(lineStart, start);
                const remove = prefix.startsWith('    ') ? 4 : (prefix.startsWith('\t') ? 1 : 0);
                if (remove > 0) {
                    textarea.value = val.slice(0, lineStart) + val.slice(lineStart + remove);
                    textarea.selectionStart = Math.max(lineStart, start - remove);
                    textarea.selectionEnd = Math.max(lineStart, end - remove);
                }
            }
            syncVisuals();
            return;
        }
        if (e.key === 'Enter') {
            const start = textarea.selectionStart;
            const end = textarea.selectionEnd;
            const val = textarea.value;
            const lineStart = val.lastIndexOf('\n', start - 1) + 1;
            const currentLine = val.slice(lineStart, start);
            const indentMatch = currentLine.match(/^\s*/);
            let indent = indentMatch ? indentMatch[0] : '';
            if ((layer.language === 'python' && currentLine.trimEnd().endsWith(':')) || currentLine.trimEnd().endsWith('{')) {
                indent += '    ';
            }
            if (indent.length > 0) {
                e.preventDefault();
                textarea.value = val.slice(0, start) + '\n' + indent + val.slice(end);
                textarea.selectionStart = textarea.selectionEnd = start + 1 + indent.length;
                syncVisuals();
            }
        }
    });

    stdinInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            handleRun();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            finish(true);
        }
    });
    stdinInput.addEventListener('input', () => { layer.stdin = stdinInput.value; });

    titleInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter' || e.key === 'Escape') {
            e.preventDefault();
            textarea.focus();
        }
    });
    titleInput.addEventListener('input', () => { layer.title = titleInput.value; });

    // Кастомный скруглённый дропдаун языка
    langBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        langDd.classList.toggle('open');
    });
    bar.querySelectorAll('[data-lang]').forEach(opt => {
        opt.addEventListener('click', (e) => {
            e.stopPropagation();
            const prevLang = layer.language;
            const nextLang = opt.dataset.lang;
            layer.language = nextLang;
            const nextMeta = getLanguageMeta(nextLang);
            langBadge.textContent = nextMeta.badge;
            langBadge.style.background = nextMeta.color;
            cardBadge.textContent = nextMeta.badge;
            cardBadge.style.background = nextMeta.color;
            langLabel.textContent = nextMeta.short;
            bar.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('active', b.dataset.lang === nextLang));
            langDd.classList.remove('open');

            if (!titleInput.value.trim() || titleInput.value.trim() === DEFAULT_NAMES[prevLang]) {
                layer.title = DEFAULT_NAMES[nextLang] || 'code.txt';
                titleInput.value = layer.title;
            }
            if (!layer.code.trim() || layer.code.trim() === (CODE_TEMPLATES[prevLang] || '').trim()) {
                layer.code = CODE_TEMPLATES[nextLang] || '';
                textarea.value = layer.code;
            }
            layer.lastStdout = '';
            layer.lastStderr = '';
            layer.lastOk = null;
            layer.lastElapsed = '';
            syncVisuals();
            syncOutputUI();
            textarea.focus();
        });
    });

    stdinBtn.addEventListener('click', () => {
        stdinOpen = !stdinOpen;
        stdinBar.style.display = stdinOpen ? '' : 'none';
        stdinBtn.classList.toggle('active', stdinOpen);
        autoGrowLayerHeight();
        if (stdinOpen) stdinInput.focus();
    });

    themeBtn.addEventListener('click', () => {
        layer.cardTheme = layer.cardTheme === 'light' ? 'dark' : 'light';
        container.classList.toggle('theme-light', layer.cardTheme === 'light');
        themeBtn.innerHTML = layer.cardTheme === 'light' ? SVG.moon : SVG.sun;
    });

    runBtn.addEventListener('click', handleRun);
    doneBtn.addEventListener('click', () => finish(true));
    clearOutBtn.addEventListener('click', () => {
        layer.lastStdout = '';
        layer.lastStderr = '';
        layer.lastOk = null;
        layer.lastElapsed = '';
        syncOutputUI();
    });

    const onOutsidePointerDown = (e) => {
        if (!langDd.contains(e.target)) langDd.classList.remove('open');
        if (!container.contains(e.target) && !bar.contains(e.target)) {
            finish(true);
        }
    };
    const onResize = () => positionOverlay();

    canvasState.syncCodeEditorWithCanvas = positionOverlay;

    setTimeout(() => {
        if (activeSession && activeSession.container === container) {
            window.addEventListener('pointerdown', onOutsidePointerDown, true);
        }
    }, 30);
    window.addEventListener('resize', onResize);

    function finish(commit) {
        if (!activeSession || activeSession.container !== container) return;
        if (isRunning) stopActiveCodeRun();

        // Фиксируем текущую позицию прокрутки прямо в слое, чтобы после закрытия редактора
        // на доске отображалась именно та часть кода, на которой остановились!
        layer.scrollLine = Math.max(0, Math.round((textarea.scrollTop || 0) / lineH));

        window.removeEventListener('pointerdown', onOutsidePointerDown, true);
        window.removeEventListener('resize', onResize);
        container.remove();
        bar.remove();
        activeSession = null;
        if (canvasState.syncCodeEditorWithCanvas === positionOverlay) {
            canvasState.syncCodeEditorWithCanvas = null;
        }

        layer.title = (titleInput.value || '').trim() || DEFAULT_NAMES[layer.language] || 'code.txt';
        layer.isEditing = false;
        canvasState.isEditingCode = false;

        const est = estimateCodeCardSize(layer);
        layer.width = Math.max(layer.width || 440, est.width);
        // Не раздуваем карточку бесконечно — сохраняем текущую удобную высоту (до ~540px), остальное скроллится
        if (!layer.height || layer.height < 190) {
            layer.height = Math.min(540, est.height);
        }
        layer._codeCache = null;

        if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);

        if (commit && canvasState.saveState) {
            const afterSnapshot = cloneLayersForAction([layer]);
            if (JSON.stringify(beforeSnapshot) !== JSON.stringify(afterSnapshot)) {
                canvasState.saveState({ type: 'update', before: beforeSnapshot, after: afterSnapshot });
            }
        }
        if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
        if (canvasState.redraw) canvasState.redraw();
        if (canvasState.saveViewState) canvasState.saveViewState();
    }

    activeSession = {
        layer,
        container,
        bar,
        finish,
        positionOverlay,
        focus: () => textarea.focus(),
    };

    syncVisuals();
    syncOutputUI();
    positionOverlay();
    // Восстанавливаем сохранённую позицию прокрутки при входе в редактирование
    if (layer.scrollLine > 0) {
        textarea.scrollTop = layer.scrollLine * lineH;
        syncScroll();
    }
    setTimeout(() => textarea.focus(), 20);
}
// --- END OF FILE js/codeInlineEditor.js ---
