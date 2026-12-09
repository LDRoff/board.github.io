// --- START OF FILE js/codeEditorDialog.js ---
// Модальный редактор кода с подсветкой синтаксиса, входными данными (stdin) и безопасным запуском в песочнице.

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
} from './codeRunner.js?v=1.4.20';
import { defaultCodeConfig } from './codeLayer.js?v=1.4.20';

const DEFAULT_NAMES = {
    python: 'main.py',
    javascript: 'script.js',
    html: 'index.html',
    cpp: 'main.cpp',
    pascal: 'program.pas',
    sql: 'query.sql',
};

const SVG = {
    code: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    shield: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
};

export function openCodeEditorDialog(existingLayer, onSave) {
    const old = document.querySelector('.code-modal-overlay');
    if (old) old.remove();

    const cfg = defaultCodeConfig(existingLayer ? {
        language: existingLayer.language,
        title: existingLayer.title,
        code: existingLayer.code,
        stdin: existingLayer.stdin,
        cardTheme: existingLayer.cardTheme,
        fontSize: existingLayer.fontSize,
        showLineNumbers: existingLayer.showLineNumbers,
        showOutputOnCard: existingLayer.showOutputOnCard,
        lastStdout: existingLayer.lastStdout,
        lastStderr: existingLayer.lastStderr,
        lastOk: existingLayer.lastOk,
        lastElapsed: existingLayer.lastElapsed,
    } : {});

    let isRunning = false;

    const overlay = document.createElement('div');
    overlay.className = 'code-modal-overlay';

    const modal = document.createElement('div');
    modal.className = 'code-modal';
    modal.innerHTML = `
        <div class="code-header">
            <div class="code-header-left">
                <div class="code-header-icon">${SVG.code}</div>
                <select class="code-lang-select" id="codeLangSelect" title="Язык программирования">
                    ${CODE_LANGUAGES.map(l => `<option value="${l.id}" ${l.id === cfg.language ? 'selected' : ''}>${l.name}${l.runnable ? '' : ' (подсветка)'}</option>`).join('')}
                </select>
                <input type="text" class="code-title-input" id="codeTitleInput" value="${escapeHtml(cfg.title)}" placeholder="Имя файла">
                <button type="button" class="code-ghost-btn" id="codeTemplateBtn" title="Подставить пример кода">Шаблон</button>
                <button type="button" class="code-ghost-btn" id="codeThemeBtn" title="Сменить тему карточки (тёмная / светлая)">
                    ${cfg.cardTheme === 'light' ? 'Светлая' : 'Тёмная'}
                </button>
            </div>
            <div class="code-header-right">
                <button type="button" class="code-run-btn" id="codeRunBtn" title="Запустить программу (Ctrl+Enter)">
                    ${SVG.play} <span>Запустить</span>
                </button>
                <button type="button" class="code-close-btn" title="Закрыть (Esc)">${SVG.close}</button>
            </div>
        </div>
        <div class="code-body">
            <div class="code-editor-pane ${cfg.cardTheme === 'light' ? 'theme-light' : ''}" id="codeEditorPane">
                <div class="code-editor-surface">
                    <div class="code-gutter" id="codeGutter">1</div>
                    <div class="code-input-wrap">
                        <pre class="code-highlight-layer" id="codeHighlight" aria-hidden="true"></pre>
                        <textarea class="code-textarea" id="codeTextarea" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off"></textarea>
                    </div>
                </div>
            </div>
            <div class="code-side-pane" id="codeSidePane">
                <div class="code-side-section stdin-box" id="codeStdinSection">
                    <div class="code-side-head">
                        <span>Входные данные (stdin / input())</span>
                    </div>
                    <textarea class="code-stdin-input" id="codeStdinInput" placeholder="Каждая строка — один вызов input()"></textarea>
                </div>
                <div class="code-side-section output-box">
                    <div class="code-side-head">
                        <span id="codeOutputTitle">Вывод программы</span>
                        <span class="code-status-badge" id="codeStatusBadge">Готов</span>
                    </div>
                    <div class="code-console" id="codeConsole"></div>
                    <iframe class="code-preview-frame" id="codePreviewFrame" sandbox="allow-scripts" referrerpolicy="no-referrer" style="display:none;"></iframe>
                    <div class="code-sandbox-note">
                        ${SVG.shield}
                        <span>Безопасная песочница в браузере · лимит 3.5 сек · без доступа к серверу и сети</span>
                    </div>
                </div>
            </div>
        </div>
        <div class="code-footer">
            <div class="code-footer-opts">
                <label class="code-check-label">
                    <input type="checkbox" id="codeShowOutputChk" ${cfg.showOutputOnCard !== false ? 'checked' : ''}>
                    Показывать вывод на карточке доски
                </label>
                <label class="code-check-label">
                    <input type="checkbox" id="codeShowLinesChk" ${cfg.showLineNumbers !== false ? 'checked' : ''}>
                    Нумерация строк
                </label>
            </div>
            <div class="code-footer-actions">
                <button type="button" class="code-btn" data-action="cancel">Отмена</button>
                <button type="button" class="code-btn primary" data-action="save">
                    ${existingLayer ? 'Сохранить на доске' : 'Добавить на доску'}
                </button>
            </div>
        </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const langSelect = modal.querySelector('#codeLangSelect');
    const titleInput = modal.querySelector('#codeTitleInput');
    const templateBtn = modal.querySelector('#codeTemplateBtn');
    const themeBtn = modal.querySelector('#codeThemeBtn');
    const runBtn = modal.querySelector('#codeRunBtn');
    const editorPane = modal.querySelector('#codeEditorPane');
    const gutter = modal.querySelector('#codeGutter');
    const highlightEl = modal.querySelector('#codeHighlight');
    const textarea = modal.querySelector('#codeTextarea');
    const stdinSection = modal.querySelector('#codeStdinSection');
    const stdinInput = modal.querySelector('#codeStdinInput');
    const outputTitle = modal.querySelector('#codeOutputTitle');
    const statusBadge = modal.querySelector('#codeStatusBadge');
    const consoleEl = modal.querySelector('#codeConsole');
    const previewFrame = modal.querySelector('#codePreviewFrame');
    const showOutputChk = modal.querySelector('#codeShowOutputChk');
    const showLinesChk = modal.querySelector('#codeShowLinesChk');

    textarea.value = cfg.code;
    stdinInput.value = cfg.stdin;

    function syncEditorVisuals() {
        const val = textarea.value;
        cfg.code = val;
        highlightEl.innerHTML = highlightCodeToHtml(val, cfg.language) || ' ';
        const lineCount = Math.max(1, val.split('\n').length);
        let nums = '';
        for (let i = 1; i <= lineCount; i++) nums += i + (i < lineCount ? '\n' : '');
        gutter.textContent = nums;
        gutter.style.display = cfg.showLineNumbers !== false ? '' : 'none';
    }

    function syncScroll() {
        highlightEl.scrollTop = textarea.scrollTop;
        highlightEl.scrollLeft = textarea.scrollLeft;
        gutter.scrollTop = textarea.scrollTop;
    }

    function renderOutputState() {
        const meta = getLanguageMeta(cfg.language);
        stdinSection.style.display = meta.kind === 'console' ? '' : 'none';
        runBtn.disabled = !meta.runnable && !isRunning;

        if (meta.kind === 'preview') {
            outputTitle.textContent = 'Превью HTML / CSS';
            consoleEl.style.display = 'none';
            previewFrame.style.display = '';
            runBtn.innerHTML = `${SVG.play} <span>Обновить превью</span>`;
            statusBadge.className = 'code-status-badge ok';
            statusBadge.textContent = 'Sandbox iframe';
            previewFrame.srcdoc = buildSandboxedHtmlSrcdoc(cfg.code);
            return;
        }

        outputTitle.textContent = 'Вывод программы';
        previewFrame.style.display = 'none';
        consoleEl.style.display = '';

        if (!meta.runnable) {
            runBtn.innerHTML = `${SVG.play} <span>Только подсветка</span>`;
            statusBadge.className = 'code-status-badge';
            statusBadge.textContent = 'Без запуска';
            consoleEl.innerHTML = `<div class="code-console-empty">Для ${meta.name} в браузере доступна подсветка синтаксиса и размещение на доске. Запуск поддерживается для Python 3, JavaScript и HTML/CSS.</div>`;
            return;
        }

        if (isRunning) {
            runBtn.classList.add('is-stop');
            runBtn.innerHTML = `${SVG.stop} <span>Стоп</span>`;
        } else {
            runBtn.classList.remove('is-stop');
            runBtn.innerHTML = `${SVG.play} <span>Запустить</span>`;
        }

        if (cfg.lastOk === true) {
            statusBadge.className = 'code-status-badge ok';
            statusBadge.textContent = cfg.lastElapsed ? `Выполнено · ${cfg.lastElapsed}` : 'Выполнено';
        } else if (cfg.lastOk === false) {
            statusBadge.className = 'code-status-badge err';
            statusBadge.textContent = cfg.lastElapsed ? `Ошибка · ${cfg.lastElapsed}` : 'Ошибка';
        } else if (!isRunning) {
            statusBadge.className = 'code-status-badge';
            statusBadge.textContent = 'Готов';
        }

        if (!cfg.lastStdout && !cfg.lastStderr) {
            consoleEl.innerHTML = `<div class="code-console-empty">Нажмите «Запустить» (или Ctrl+Enter), чтобы выполнить код в изолированной песочнице.</div>`;
        } else {
            let html = '';
            if (cfg.lastStdout) html += `<div class="code-console-stdout">${escapeHtml(cfg.lastStdout)}</div>`;
            if (cfg.lastStderr) html += `<div class="code-console-stderr">${escapeHtml(cfg.lastStderr)}</div>`;
            consoleEl.innerHTML = html;
        }
    }

    async function handleRun() {
        const meta = getLanguageMeta(cfg.language);
        if (meta.kind === 'preview') {
            previewFrame.srcdoc = buildSandboxedHtmlSrcdoc(cfg.code);
            return;
        }
        if (!meta.runnable) return;

        if (isRunning) {
            stopActiveCodeRun();
            return;
        }

        isRunning = true;
        statusBadge.className = 'code-status-badge';
        statusBadge.textContent = cfg.language === 'python' ? 'Запуск Python...' : 'Выполняется...';
        renderOutputState();

        const res = await runCodeSandboxed(cfg.language, cfg.code, cfg.stdin, {
            timeoutMs: 3500,
            onStatus: (txt) => {
                statusBadge.textContent = txt;
            },
        });

        isRunning = false;
        cfg.lastStdout = res.stdout || '';
        cfg.lastStderr = res.stderr || '';
        cfg.lastOk = !!res.ok;
        cfg.lastElapsed = res.elapsedText || '';
        renderOutputState();
    }

    // Events
    textarea.addEventListener('input', () => {
        syncEditorVisuals();
        syncScroll();
    });
    textarea.addEventListener('scroll', syncScroll);

    // Tab / Shift+Tab / Enter auto-indent / Ctrl+Enter run
    textarea.addEventListener('keydown', (e) => {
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
            syncEditorVisuals();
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
            if (cfg.language === 'python' && currentLine.trimEnd().endsWith(':')) {
                indent += '    ';
            } else if (currentLine.trimEnd().endsWith('{')) {
                indent += '    ';
            }
            if (indent.length > 0) {
                e.preventDefault();
                textarea.value = val.slice(0, start) + '\n' + indent + val.slice(end);
                textarea.selectionStart = textarea.selectionEnd = start + 1 + indent.length;
                syncEditorVisuals();
            }
        }
    });

    langSelect.addEventListener('change', () => {
        const prevLang = cfg.language;
        const nextLang = langSelect.value;
        cfg.language = nextLang;
        // Обновляем имя файла, если пользователь не задавал своё
        if (!titleInput.value.trim() || titleInput.value.trim() === DEFAULT_NAMES[prevLang]) {
            cfg.title = DEFAULT_NAMES[nextLang] || 'code.txt';
            titleInput.value = cfg.title;
        }
        // Если код совпадал со старым шаблоном или пустой — подставляем новый шаблон
        if (!cfg.code.trim() || cfg.code.trim() === (CODE_TEMPLATES[prevLang] || '').trim()) {
            cfg.code = CODE_TEMPLATES[nextLang] || '';
            textarea.value = cfg.code;
        }
        cfg.lastStdout = '';
        cfg.lastStderr = '';
        cfg.lastOk = null;
        cfg.lastElapsed = '';
        syncEditorVisuals();
        renderOutputState();
    });

    titleInput.addEventListener('input', () => {
        cfg.title = titleInput.value;
    });

    stdinInput.addEventListener('input', () => {
        cfg.stdin = stdinInput.value;
    });

    templateBtn.addEventListener('click', () => {
        cfg.code = CODE_TEMPLATES[cfg.language] || '';
        textarea.value = cfg.code;
        cfg.lastStdout = '';
        cfg.lastStderr = '';
        cfg.lastOk = null;
        cfg.lastElapsed = '';
        syncEditorVisuals();
        renderOutputState();
    });

    themeBtn.addEventListener('click', () => {
        cfg.cardTheme = cfg.cardTheme === 'light' ? 'dark' : 'light';
        editorPane.classList.toggle('theme-light', cfg.cardTheme === 'light');
        themeBtn.textContent = cfg.cardTheme === 'light' ? 'Светлая' : 'Тёмная';
    });

    showOutputChk.addEventListener('change', () => {
        cfg.showOutputOnCard = showOutputChk.checked;
    });

    showLinesChk.addEventListener('change', () => {
        cfg.showLineNumbers = showLinesChk.checked;
        syncEditorVisuals();
    });

    runBtn.addEventListener('click', handleRun);

    function close() {
        if (isRunning) stopActiveCodeRun();
        document.removeEventListener('keydown', onKeyDown);
        overlay.remove();
    }

    function onKeyDown(e) {
        if (e.key === 'Escape') {
            e.preventDefault();
            close();
        }
    }

    modal.querySelector('.code-close-btn').addEventListener('click', close);
    modal.querySelector('[data-action="cancel"]').addEventListener('click', close);
    modal.querySelector('[data-action="save"]').addEventListener('click', () => {
        if (isRunning) stopActiveCodeRun();
        cfg.title = titleInput.value.trim() || DEFAULT_NAMES[cfg.language] || 'code.txt';
        if (typeof onSave === 'function') onSave(cfg);
        close();
    });
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close();
    });
    document.addEventListener('keydown', onKeyDown);

    syncEditorVisuals();
    renderOutputState();
    setTimeout(() => textarea.focus(), 30);
}
// --- END OF FILE js/codeEditorDialog.js ---
