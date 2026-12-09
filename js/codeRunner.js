// --- START OF FILE js/codeRunner.js ---
// Изолированный безопасный запуск кода прямо в браузере (ZERO выполнения на сервере!).
// - JavaScript: эфемерный Blob Web Worker с заблокированными сетевыми/storage API + жёсткий terminate() по таймауту.
// - Python 3: Pyodide WebAssembly в отдельном Web Worker + лимит вывода/рекурсии + жёсткий terminate() по таймауту.
// - HTML / CSS: строго изолированный srcdoc с CSP для <iframe sandbox="allow-scripts"> (без allow-same-origin).

const DEFAULT_TIMEOUT_MS = 3500;
const MAX_OUTPUT_CHARS = 16000;
const MAX_OUTPUT_LINES = 200;
const PYODIDE_CDN = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';

let activeJsWorker = null;
let pyWorker = null;
let pyWorkerReady = false;
let pyWorkerBusy = false;
let pyCurrentReject = null;
let pyTimeoutTimer = null;

function formatElapsed(ms) {
    if (ms < 1) return '< 1 мс';
    if (ms < 1000) return `${Math.round(ms)} мс`;
    return `${(ms / 1000).toFixed(2)} с`;
}

// --- 1. Изолированный JavaScript Web Worker ---
const JS_WORKER_SOURCE = `
'use strict';
// Блокируем сетевые и storage API внутри воркера
const BLOCKED = [
    'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts',
    'indexedDB', 'caches', 'BroadcastChannel', 'SharedWorker', 'Worker',
    'FileReaderSync', 'openDatabase'
];
for (const name of BLOCKED) {
    try {
        Object.defineProperty(self, name, { value: undefined, writable: false, configurable: false });
    } catch (_) {
        try { self[name] = undefined; } catch (__) {}
    }
}
try {
    if (self.navigator && self.navigator.sendBeacon) {
        Object.defineProperty(self.navigator, 'sendBeacon', { value: undefined });
    }
} catch (_) {}

self.onmessage = async (ev) => {
    const { code, stdin, maxChars, maxLines } = ev.data;
    const stdinLines = String(stdin || '').split(/\\r?\\n/);
    let stdinCursor = 0;

    let outChars = 0;
    let outLines = 0;
    let truncated = false;
    const stdout = [];
    const stderr = [];

    const fmt = (val) => {
        if (val === undefined) return 'undefined';
        if (val === null) return 'null';
        if (typeof val === 'string') return val;
        if (typeof val === 'number' || typeof val === 'boolean' || typeof val === 'bigint') return String(val);
        try { return JSON.stringify(val); } catch (_) { return String(val); }
    };

    const pushOut = (target, args) => {
        if (truncated) return;
        const line = args.map(fmt).join(' ');
        outLines += 1;
        outChars += line.length + 1;
        if (outLines > maxLines || outChars > maxChars) {
            truncated = true;
            target.push('[Вывод обрезан: превышен лимит безопасности]');
            return;
        }
        target.push(line);
    };

    const safeConsole = Object.freeze({
        log: (...a) => pushOut(stdout, a),
        info: (...a) => pushOut(stdout, a),
        warn: (...a) => pushOut(stderr, a),
        error: (...a) => pushOut(stderr, a),
    });

    const input = (promptText) => {
        if (promptText !== undefined && String(promptText).length > 0) {
            pushOut(stdout, [String(promptText)]);
        }
        if (stdinCursor < stdinLines.length) {
            return stdinLines[stdinCursor++];
        }
        return '';
    };

    const t0 = performance.now();
    try {
        const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
        // Скрываем self/globalThis/postMessage/onmessage от пользовательского кода
        const fn = new AsyncFunction(
            'console', 'input', 'self', 'globalThis', 'postMessage', 'onmessage', 'close',
            '"use strict";\\n' + code
        );
        await fn(safeConsole, input, undefined, undefined, undefined, undefined, undefined);
        self.postMessage({
            ok: true,
            stdout: stdout.join('\\n'),
            stderr: stderr.join('\\n'),
            truncated,
            elapsedMs: performance.now() - t0,
        });
    } catch (err) {
        const msg = err && err.message ? (err.name + ': ' + err.message) : String(err);
        stderr.push(msg);
        self.postMessage({
            ok: false,
            stdout: stdout.join('\\n'),
            stderr: stderr.join('\\n'),
            truncated,
            elapsedMs: performance.now() - t0,
        });
    }
};
`;

export function runJavaScriptSandboxed(code, stdin = '', opts = {}) {
    const timeoutMs = Math.min(5000, Math.max(500, Number(opts.timeoutMs) || DEFAULT_TIMEOUT_MS));
    const maxChars = Number(opts.maxChars) || MAX_OUTPUT_CHARS;
    const maxLines = Number(opts.maxLines) || MAX_OUTPUT_LINES;

    if (activeJsWorker) {
        try { activeJsWorker.terminate(); } catch (_) {}
        activeJsWorker = null;
    }

    return new Promise((resolve) => {
        const blob = new Blob([JS_WORKER_SOURCE], { type: 'application/javascript' });
        const url = URL.createObjectURL(blob);
        const worker = new Worker(url);
        activeJsWorker = worker;
        let finished = false;

        const cleanup = () => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            try { worker.terminate(); } catch (_) {}
            URL.revokeObjectURL(url);
            if (activeJsWorker === worker) activeJsWorker = null;
        };

        const timer = setTimeout(() => {
            cleanup();
            resolve({
                ok: false,
                timedOut: true,
                stdout: '',
                stderr: `Превышен лимит времени (${(timeoutMs / 1000).toFixed(1)} с). Возможно, в коде бесконечный цикл — выполнение остановлено.`,
                elapsedMs: timeoutMs,
                elapsedText: formatElapsed(timeoutMs),
            });
        }, timeoutMs);

        worker.onmessage = (ev) => {
            const data = ev.data || {};
            cleanup();
            resolve({
                ok: !!data.ok,
                timedOut: false,
                stdout: data.stdout || '',
                stderr: data.stderr || '',
                truncated: !!data.truncated,
                elapsedMs: data.elapsedMs || 0,
                elapsedText: formatElapsed(data.elapsedMs || 0),
            });
        };

        worker.onerror = (err) => {
            cleanup();
            resolve({
                ok: false,
                timedOut: false,
                stdout: '',
                stderr: err.message || 'Ошибка выполнения JavaScript',
                elapsedMs: 0,
                elapsedText: '< 1 мс',
            });
        };

        worker.postMessage({ code: String(code || ''), stdin: String(stdin || ''), maxChars, maxLines });
    });
}

// --- 2. Изолированный Python 3 Web Worker (Pyodide WebAssembly) ---
// Выносим Python-обёртку в отдельную строку и передаём через JSON.stringify,
// чтобы избежать двойного экранирования \n внутри вложенных template literals.
const PY_BOOTSTRAP_CODE = [
    'import sys, io, traceback, builtins',
    '',
    'class _LimitedStream(io.StringIO):',
    '    def __init__(self, max_chars, max_lines):',
    '        super().__init__()',
    '        self._max_chars = max_chars',
    '        self._max_lines = max_lines',
    '        self._chars = 0',
    '        self._lines = 0',
    '        self.truncated = False',
    '',
    '    def write(self, s):',
    '        if self.truncated:',
    '            return len(s)',
    '        s = str(s)',
    '        self._chars += len(s)',
    '        self._lines += s.count("\\n")',
    '        if self._chars > self._max_chars or self._lines > self._max_lines:',
    '            self.truncated = True',
    '            super().write("\\n[Вывод обрезан: превышен лимит безопасности]")',
    '            return len(s)',
    '        return super().write(s)',
    '',
    'def _run_user_code(user_code, stdin_text, max_chars, max_lines):',
    '    sys.setrecursionlimit(500)',
    '    out_stream = _LimitedStream(max_chars, max_lines)',
    '    err_stream = _LimitedStream(max_chars, max_lines)',
    '    stdin_lines = stdin_text.splitlines()',
    '    stdin_idx = [0]',
    '',
    '    def _safe_input(prompt=""):',
    '        if prompt:',
    '            out_stream.write(str(prompt))',
    '        if stdin_idx[0] < len(stdin_lines):',
    '            val = stdin_lines[stdin_idx[0]]',
    '            stdin_idx[0] += 1',
    '            return val',
    '        raise EOFError("Недостаточно строк во входных данных (stdin) для input()")',
    '',
    '    def _blocked_open(*args, **kwargs):',
    '        raise PermissionError("Работа с файлами отключена в песочнице")',
    '',
    '    safe_builtins = dict(builtins.__dict__)',
    '    safe_builtins["input"] = _safe_input',
    '    safe_builtins["open"] = _blocked_open',
    '    orig_import = builtins.__import__',
    '    BLOCKED_MODS = {"js", "pyodide_js", "micropip", "urllib", "http", "socket", "ssl", "ctypes", "subprocess", "os", "shutil", "pathlib"}',
    '',
    '    def _safe_import(name, globals=None, locals=None, fromlist=(), level=0):',
    '        root = str(name).split(".")[0]',
    '        if root in BLOCKED_MODS:',
    '            raise ImportError(f"Модуль {root!r} отключён в песочнице из соображений безопасности")',
    '        return orig_import(name, globals, locals, fromlist, level)',
    '',
    '    safe_builtins["__import__"] = _safe_import',
    '    ns = {"__builtins__": safe_builtins, "__name__": "__main__"}',
    '    old_out, old_err = sys.stdout, sys.stderr',
    '    sys.stdout, sys.stderr = out_stream, err_stream',
    '    ok = True',
    '    try:',
    '        compiled = compile(user_code, "<board>", "exec")',
    '        exec(compiled, ns, ns)',
    '    except Exception:',
    '        ok = False',
    '        err_stream.write(traceback.format_exc())',
    '    finally:',
    '        sys.stdout, sys.stderr = old_out, old_err',
    '',
    '    return {',
    '        "ok": ok,',
    '        "stdout": out_stream.getvalue(),',
    '        "stderr": err_stream.getvalue(),',
    '        "truncated": out_stream.truncated or err_stream.truncated,',
    '    }',
].join('\n');

const PY_WORKER_SOURCE = `
'use strict';
let pyodide = null;
const PY_BOOTSTRAP = ${JSON.stringify(PY_BOOTSTRAP_CODE)};

async function ensurePyodide() {
    if (pyodide) return pyodide;
    self.postMessage({ type: 'status', text: 'Загрузка Python 3 (первый запуск ~3–5 сек)...' });
    importScripts('${PYODIDE_CDN}');
    pyodide = await loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/'
    });
    await pyodide.runPythonAsync(PY_BOOTSTRAP);
    self.postMessage({ type: 'ready' });
    return pyodide;
}

self.onmessage = async (ev) => {
    const { code, stdin, maxChars, maxLines } = ev.data;
    try {
        const py = await ensurePyodide();
        self.postMessage({ type: 'running' });
        const t0 = performance.now();
        const runner = py.globals.get('_run_user_code');
        const proxy = runner(String(code || ''), String(stdin || ''), maxChars, maxLines);
        const res = proxy.toJs({ dict_converter: Object.fromEntries });
        proxy.destroy();
        runner.destroy();
        self.postMessage({
            type: 'result',
            ok: !!res.ok,
            stdout: res.stdout || '',
            stderr: res.stderr || '',
            truncated: !!res.truncated,
            elapsedMs: performance.now() - t0,
        });
    } catch (err) {
        self.postMessage({
            type: 'result',
            ok: false,
            stdout: '',
            stderr: 'Не удалось запустить Python 3: ' + (err && err.message ? err.message : String(err)),
            elapsedMs: 0,
        });
    }
};
`;

function killPyWorker() {
    clearTimeout(pyTimeoutTimer);
    pyTimeoutTimer = null;
    if (pyWorker) {
        try { pyWorker.terminate(); } catch (_) {}
        pyWorker = null;
    }
    pyWorkerReady = false;
    pyWorkerBusy = false;
}

export function runPythonSandboxed(code, stdin = '', opts = {}) {
    const timeoutMs = Math.min(5000, Math.max(500, Number(opts.timeoutMs) || DEFAULT_TIMEOUT_MS));
    const maxChars = Number(opts.maxChars) || MAX_OUTPUT_CHARS;
    const maxLines = Number(opts.maxLines) || MAX_OUTPUT_LINES;
    const onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : null;

    if (pyWorkerBusy) {
        killPyWorker();
    }

    return new Promise((resolve) => {
        if (!pyWorker) {
            const blob = new Blob([PY_WORKER_SOURCE], { type: 'application/javascript' });
            const url = URL.createObjectURL(blob);
            pyWorker = new Worker(url);
            URL.revokeObjectURL(url);
        }

        pyWorkerBusy = true;
        let finished = false;
        // Таймаут запускается ПОСЛЕ загрузки Pyodide (во время выполнения самого кода!)
        let loadTimer = null;

        const finish = (res) => {
            if (finished) return;
            finished = true;
            clearTimeout(pyTimeoutTimer);
            clearTimeout(loadTimer);
            pyTimeoutTimer = null;
            pyWorkerBusy = false;
            pyCurrentReject = null;
            resolve(res);
        };

        pyCurrentReject = () => {
            killPyWorker();
            finish({
                ok: false,
                timedOut: true,
                stdout: '',
                stderr: 'Выполнение остановлено пользователем.',
                elapsedMs: 0,
                elapsedText: '—',
            });
        };

        // Защита от зависания загрузки CDN (25 сек)
        if (!pyWorkerReady) {
            loadTimer = setTimeout(() => {
                killPyWorker();
                finish({
                    ok: false,
                    timedOut: true,
                    stdout: '',
                    stderr: 'Не удалось загрузить Python-движок (проверьте интернет-соединение).',
                    elapsedMs: 0,
                    elapsedText: '—',
                });
            }, 25000);
        }

        pyWorker.onmessage = (ev) => {
            const msg = ev.data || {};
            if (msg.type === 'status') {
                if (onStatus) onStatus(msg.text);
                return;
            }
            if (msg.type === 'ready') {
                pyWorkerReady = true;
                clearTimeout(loadTimer);
                return;
            }
            if (msg.type === 'running') {
                clearTimeout(loadTimer);
                if (onStatus) onStatus('Выполняется...');
                // Жёсткий таймаут именно на пользовательский код
                pyTimeoutTimer = setTimeout(() => {
                    killPyWorker();
                    finish({
                        ok: false,
                        timedOut: true,
                        stdout: '',
                        stderr: `Превышен лимит времени (${(timeoutMs / 1000).toFixed(1)} с). Возможно, в коде бесконечный цикл — выполнение остановлено.`,
                        elapsedMs: timeoutMs,
                        elapsedText: formatElapsed(timeoutMs),
                    });
                }, timeoutMs);
                return;
            }
            if (msg.type === 'result') {
                finish({
                    ok: !!msg.ok,
                    timedOut: false,
                    stdout: msg.stdout || '',
                    stderr: msg.stderr || '',
                    truncated: !!msg.truncated,
                    elapsedMs: msg.elapsedMs || 0,
                    elapsedText: formatElapsed(msg.elapsedMs || 0),
                });
            }
        };

        pyWorker.onerror = (err) => {
            killPyWorker();
            finish({
                ok: false,
                timedOut: false,
                stdout: '',
                stderr: err.message || 'Ошибка Web Worker Python',
                elapsedMs: 0,
                elapsedText: '—',
            });
        };

        pyWorker.postMessage({ code: String(code || ''), stdin: String(stdin || ''), maxChars, maxLines });
    });
}

// --- 3. Изолированное HTML/CSS превью (CSP + sandbox без allow-same-origin) ---
export function buildSandboxedHtmlSrcdoc(userHtml) {
    const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:;">`;
    return `<!doctype html><html><head><meta charset="utf-8">${csp}</head><body>${String(userHtml || '')}</body></html>`;
}

// --- 4. Единая точка запуска и остановки ---
export function stopActiveCodeRun() {
    if (activeJsWorker) {
        try { activeJsWorker.terminate(); } catch (_) {}
        activeJsWorker = null;
    }
    if (pyCurrentReject) {
        pyCurrentReject();
    } else if (pyWorkerBusy) {
        killPyWorker();
    }
}

export async function runCodeSandboxed(language, code, stdin = '', opts = {}) {
    if (language === 'javascript') {
        return runJavaScriptSandboxed(code, stdin, opts);
    }
    if (language === 'python') {
        return runPythonSandboxed(code, stdin, opts);
    }
    return {
        ok: false,
        stdout: '',
        stderr: 'Запуск в браузере поддерживается для Python 3, JavaScript и HTML/CSS.',
        elapsedMs: 0,
        elapsedText: '—',
    };
}
// --- END OF FILE js/codeRunner.js ---
