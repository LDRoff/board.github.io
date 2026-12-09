// --- START OF FILE js/codeHighlight.js ---
// Лёгкий безопасный токенизатор подсветки синтаксиса (без внешних зависимостей и без XSS).
// Используется и в редакторе кода (HTML), и при отрисовке карточки на холсте (Canvas 2D).

export const CODE_LANGUAGES = [
    { id: 'python',     name: 'Python 3',   short: 'Python', runnable: true,  kind: 'console', badge: 'PY',   color: '#3b82f6' },
    { id: 'javascript', name: 'JavaScript', short: 'JS',     runnable: true,  kind: 'console', badge: 'JS',   color: '#eab308' },
    { id: 'html',       name: 'HTML / CSS', short: 'HTML',   runnable: true,  kind: 'preview', badge: 'HTML', color: '#f97316' },
    { id: 'cpp',        name: 'C++',        short: 'C++',    runnable: false, kind: 'static',  badge: 'C++',  color: '#6366f1' },
    { id: 'pascal',     name: 'PascalABC',  short: 'Pascal', runnable: false, kind: 'static',  badge: 'PAS',  color: '#06b6d4' },
    { id: 'sql',        name: 'SQL',        short: 'SQL',    runnable: false, kind: 'static',  badge: 'SQL',  color: '#10b981' },
];

export const CODE_TEMPLATES = {
    python: `# Пример на Python 3 (работает прямо в браузере)
def is_prime(n):
    if n < 2:
        return False
    for d in range(2, int(n ** 0.5) + 1):
        if n % d == 0:
            return False
    return True

primes = [x for x in range(2, 40) if is_prime(x)]
print("Простые числа:", primes)
print("Количество:", len(primes))`,

    javascript: `// Пример на JavaScript (изолированный Web Worker)
function fibonacci(n) {
    const seq = [0, 1];
    for (let i = 2; i < n; i++) {
        seq.push(seq[i - 1] + seq[i - 2]);
    }
    return seq.slice(0, n);
}

console.log("Фибоначчи:", fibonacci(10).join(", "));`,

    html: `<!-- Превью в изолированном sandbox iframe -->
<style>
  body {
    font-family: system-ui, sans-serif;
    display: grid;
    place-items: center;
    min-height: 100vh;
    margin: 0;
    background: #f8fafc;
  }
  .card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    padding: 20px 26px;
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
    text-align: center;
  }
  h2 { margin: 0 0 8px; color: #1e293b; }
  p  { margin: 0; color: #64748b; }
</style>
<div class="card">
  <h2>Привет, доска!</h2>
  <p>HTML и CSS работают безопасно.</p>
</div>`,

    cpp: `// C++ (подсветка синтаксиса для разбора задач)
#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n = 10, sum = 0;
    for (int i = 1; i <= n; i++) {
        sum += i;
    }
    cout << "Сумма: " << sum << endl;
    return 0;
}`,

    pascal: `// PascalABC.NET (подсветка синтаксиса)
var
  i, s: integer;
begin
  s := 0;
  for i := 1 to 10 do
    s := s + i;
  writeln('Сумма = ', s);
end.`,

    sql: `-- SQL запрос (подсветка синтаксиса)
SELECT student_name, AVG(score) AS avg_score
FROM exam_results
WHERE subject = 'Информатика'
GROUP BY student_name
ORDER BY avg_score DESC
LIMIT 10;`,
};

const KEYWORDS = {
    python: new Set([
        'def', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and', 'or',
        'break', 'continue', 'pass', 'import', 'from', 'as', 'class', 'try', 'except',
        'finally', 'with', 'lambda', 'yield', 'global', 'nonlocal', 'assert', 'del',
        'raise', 'True', 'False', 'None', 'is', 'async', 'await', 'match', 'case',
    ]),
    javascript: new Set([
        'function', 'return', 'const', 'let', 'var', 'if', 'else', 'for', 'while', 'do',
        'switch', 'case', 'default', 'break', 'continue', 'class', 'extends', 'new',
        'this', 'super', 'try', 'catch', 'finally', 'throw', 'async', 'await', 'import',
        'export', 'from', 'of', 'in', 'typeof', 'instanceof', 'true', 'false', 'null', 'undefined',
    ]),
    cpp: new Set([
        'int', 'long', 'double', 'float', 'char', 'bool', 'void', 'auto', 'const', 'static',
        'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'return',
        'class', 'struct', 'public', 'private', 'protected', 'namespace', 'using', 'include',
        'true', 'false', 'nullptr', 'new', 'delete', 'template', 'typename', 'string', 'vector',
    ]),
    pascal: new Set([
        'program', 'var', 'const', 'type', 'begin', 'end', 'if', 'then', 'else', 'for', 'to',
        'downto', 'do', 'while', 'repeat', 'until', 'function', 'procedure', 'array', 'of',
        'integer', 'real', 'boolean', 'string', 'char', 'and', 'or', 'not', 'div', 'mod',
        'true', 'false', 'uses', 'case', 'record',
    ]),
    sql: new Set([
        'select', 'from', 'where', 'join', 'inner', 'left', 'right', 'outer', 'on', 'as',
        'group', 'by', 'order', 'asc', 'desc', 'having', 'limit', 'offset', 'insert', 'into',
        'values', 'update', 'set', 'delete', 'create', 'table', 'drop', 'alter', 'and', 'or',
        'not', 'in', 'is', 'null', 'distinct', 'union', 'all', 'between', 'like', 'case', 'when', 'then', 'else', 'end',
    ]),
};

const BUILTINS = {
    python: new Set([
        'print', 'input', 'range', 'len', 'int', 'float', 'str', 'bool', 'list', 'dict',
        'set', 'tuple', 'sum', 'min', 'max', 'abs', 'sorted', 'reversed', 'enumerate',
        'zip', 'map', 'filter', 'any', 'all', 'round', 'pow', 'bin', 'oct', 'hex', 'ord', 'chr', 'type',
    ]),
    javascript: new Set([
        'console', 'Math', 'Array', 'Object', 'String', 'Number', 'Boolean', 'Set', 'Map',
        'JSON', 'Date', 'RegExp', 'parseInt', 'parseFloat', 'isNaN', 'input', 'log',
    ]),
    cpp: new Set(['std', 'cout', 'cin', 'endl', 'printf', 'scanf', 'sort', 'max', 'min', 'abs', 'sqrt', 'pow']),
    pascal: new Set(['writeln', 'write', 'readln', 'read', 'length', 'sqrt', 'sqr', 'abs', 'round', 'trunc', 'inc', 'dec']),
    sql: new Set(['count', 'sum', 'avg', 'min', 'max', 'coalesce', 'lower', 'upper', 'length', 'round']),
};

export function getLanguageMeta(langId) {
    return CODE_LANGUAGES.find(l => l.id === langId) || CODE_LANGUAGES[0];
}

export function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Токенизация одной строки кода — безопасно и быстро (O(n))
export function tokenizeLine(line, langId = 'python') {
    const tokens = [];
    const len = line.length;
    if (len === 0) return tokens;

    if (langId === 'html') {
        let i = 0;
        while (i < len) {
            if (line.startsWith('<!--', i)) {
                const end = line.indexOf('-->', i + 4);
                const to = end === -1 ? len : end + 3;
                tokens.push({ type: 'comment', text: line.slice(i, to) });
                i = to;
            } else if (line[i] === '<') {
                const end = line.indexOf('>', i + 1);
                const to = end === -1 ? len : end + 1;
                const chunk = line.slice(i, to);
                // Разбираем тег и атрибуты просто и безопасно
                const m = chunk.match(/^(<\/?[a-zA-Z0-9-]+)([\s\S]*?)(\/?>?)$/);
                if (m) {
                    tokens.push({ type: 'keyword', text: m[1] });
                    if (m[2]) {
                        let rest = m[2];
                        const attrRe = /("[^"]*"|'[^']*'|[a-zA-Z-]+(?=\s*=))/g;
                        let last = 0, am;
                        while ((am = attrRe.exec(rest)) !== null) {
                            if (am.index > last) tokens.push({ type: 'plain', text: rest.slice(last, am.index) });
                            const val = am[0];
                            tokens.push({ type: (val[0] === '"' || val[0] === "'") ? 'string' : 'builtin', text: val });
                            last = am.index + val.length;
                        }
                        if (last < rest.length) tokens.push({ type: 'plain', text: rest.slice(last) });
                    }
                    if (m[3]) tokens.push({ type: 'keyword', text: m[3] });
                } else {
                    tokens.push({ type: 'keyword', text: chunk });
                }
                i = to;
            } else {
                const next = line.indexOf('<', i);
                const to = next === -1 ? len : next;
                tokens.push({ type: 'plain', text: line.slice(i, to) });
                i = to;
            }
        }
        return tokens;
    }

    const kwSet = KEYWORDS[langId] || KEYWORDS.python;
    const biSet = BUILTINS[langId] || BUILTINS.python;
    const caseInsensitive = langId === 'pascal' || langId === 'sql';
    const lineComment = langId === 'python' ? '#' : (langId === 'sql' ? '--' : '//');

    let i = 0;
    while (i < len) {
        const ch = line[i];

        // Комментарий до конца строки
        if (line.startsWith(lineComment, i)) {
            tokens.push({ type: 'comment', text: line.slice(i) });
            break;
        }
        // Директива препроцессора C++ (#include)
        if (langId === 'cpp' && ch === '#') {
            let j = i + 1;
            while (j < len && /[a-zA-Z_]/.test(line[j])) j++;
            tokens.push({ type: 'keyword', text: line.slice(i, j) });
            i = j;
            continue;
        }
        // Строки
        if (ch === '"' || ch === "'" || (langId === 'javascript' && ch === '`')) {
            let j = i + 1;
            while (j < len) {
                if (line[j] === '\\' && j + 1 < len) { j += 2; continue; }
                if (line[j] === ch) { j++; break; }
                j++;
            }
            tokens.push({ type: 'string', text: line.slice(i, j) });
            i = j;
            continue;
        }
        // Числа
        if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z0-9_]/.test(line[i - 1]))) {
            let j = i + 1;
            while (j < len && /[0-9a-fA-FxX._]/.test(line[j])) j++;
            tokens.push({ type: 'number', text: line.slice(i, j) });
            i = j;
            continue;
        }
        // Идентификаторы / ключевые слова
        if (/[a-zA-Z_а-яА-ЯёЁ]/.test(ch)) {
            let j = i + 1;
            while (j < len && /[a-zA-Z0-9_а-яА-ЯёЁ]/.test(line[j])) j++;
            const word = line.slice(i, j);
            const lookup = caseInsensitive ? word.toLowerCase() : word;
            if (kwSet.has(lookup)) tokens.push({ type: 'keyword', text: word });
            else if (biSet.has(lookup)) tokens.push({ type: 'builtin', text: word });
            else tokens.push({ type: 'plain', text: word });
            i = j;
            continue;
        }
        // Операторы
        if (/[+\-*/%=<>!&|^~:?]/.test(ch)) {
            let j = i + 1;
            while (j < len && /[+\-*/%=<>!&|^~:?]/.test(line[j])) j++;
            tokens.push({ type: 'operator', text: line.slice(i, j) });
            i = j;
            continue;
        }
        // Обычные символы (пробелы, скобки, запятые)
        let j = i + 1;
        while (j < len && !/[a-zA-Z0-9_а-яА-ЯёЁ"'`#+\-*/%=<>!&|^~:?]/.test(line[j])) j++;
        tokens.push({ type: 'plain', text: line.slice(i, j) });
        i = j;
    }

    return tokens;
}

export function highlightCodeToHtml(code, langId = 'python') {
    const lines = String(code ?? '').split('\n');
    return lines.map((line) => {
        const toks = tokenizeLine(line, langId);
        if (toks.length === 0) return '';
        return toks.map((t) => {
            const safe = escapeHtml(t.text);
            return t.type === 'plain' ? safe : `<span class="tok-${t.type}">${safe}</span>`;
        }).join('');
    }).join('\n') + (String(code ?? '').endsWith('\n') ? '\n' : '');
}

export const CANVAS_TOKEN_COLORS = {
    dark: {
        keyword:  '#c084fc',
        builtin:  '#60a5fa',
        string:   '#4ade80',
        number:   '#fbbf24',
        comment:  '#64748b',
        operator: '#38bdf8',
        plain:    '#e2e8f0',
    },
    light: {
        keyword:  '#7c3aed',
        builtin:  '#2563eb',
        string:   '#15803d',
        number:   '#b45309',
        comment:  '#94a3b8',
        operator: '#0284c7',
        plain:    '#1e293b',
    },
};
// --- END OF FILE js/codeHighlight.js ---
