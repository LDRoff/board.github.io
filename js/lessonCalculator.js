// --- START OF FILE js/lessonCalculator.js ---
// Полноценный инженерный калькулятор на доске:
// безопасный рекурсивный парсер (без eval), тригонометрия + обратные + гиперболические,
// степени/корни/логарифмы, комбинаторика (C, A, n!, НОД/НОК, mod), DEG/RAD/GRAD,
// SCI/ENG, автопоказ дробей S⇔D, память MC/MR/M+/M−, физ.-мат. константы и вставка на доску.

import { cloneLayersForAction, createTextImage } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

export const CALC_CONSTANTS = [
    { symbol: 'π',   insert: 'π',        label: 'Пи (π)',                       val: '3.1415926536' },
    { symbol: 'e',   insert: 'e',        label: 'Число Эйлера (e)',             val: '2.7182818285' },
    { symbol: 'φ',   insert: 'phi',      label: 'Золотое сечение (φ)',          val: '1.6180339887' },
    { symbol: 'g',   insert: '9.80665',  label: 'Ускорение своб. падения (g)',  val: '9.80665 м/с²' },
    { symbol: 'c',   insert: '299792458',label: 'Скорость света (c)',           val: '2.998×10⁸ м/с' },
    { symbol: 'G',   insert: '6.6743e-11',label: 'Гравитационная пост. (G)',    val: '6.674×10⁻¹¹' },
    { symbol: 'h',   insert: '6.62607e-34',label: 'Постоянная Планка (h)',      val: '6.626×10⁻³⁴ Дж·с' },
    { symbol: 'Nₐ',  insert: '6.02214e23',label: 'Число Авогадро (Nₐ)',         val: '6.022×10²³ моль⁻¹' },
    { symbol: 'R',   insert: '8.31446',  label: 'Универс. газовая пост. (R)',   val: '8.314 Дж/(моль·К)' },
    { symbol: 'k_B', insert: '1.38065e-23',label: 'Постоянная Больцмана (k)',   val: '1.381×10⁻²³ Дж/К' },
    { symbol: 'e₀',  insert: '1.60218e-19',label: 'Элементарный заряд (e)',     val: '1.602×10⁻¹⁹ Кл' },
];

// --- Математические хелперы ---
function factorial(n) {
    if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error('Факториал: целое от 0 до 170');
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
}

function nCr(n, k) {
    if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) {
        throw new Error('C(n; k): 0 ≤ k ≤ n (целые)');
    }
    const kk = Math.min(k, n - k);
    let res = 1;
    for (let i = 1; i <= kk; i++) {
        res = (res * (n - kk + i)) / i;
    }
    return Math.round(res);
}

function nPr(n, k) {
    if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) {
        throw new Error('A(n; k): 0 ≤ k ≤ n (целые)');
    }
    let res = 1;
    for (let i = 0; i < k; i++) res *= (n - i);
    return res;
}

function gcdInt(a, b) {
    if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error('НОД: нужны целые числа');
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
        const t = x % y;
        x = y;
        y = t;
    }
    return x;
}

function lcmInt(a, b) {
    if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error('НОК: нужны целые числа');
    if (a === 0 || b === 0) return 0;
    return Math.abs((a / gcdInt(a, b)) * b);
}

// Рациональная аппроксимация цепными дробями (для показа S⇔D, например 0.75 -> 3/4)
export function toFractionString(num, maxDen = 1000) {
    if (!Number.isFinite(num) || Number.isInteger(num)) return null;
    const sign = num < 0 ? '-' : '';
    const abs = Math.abs(num);
    if (abs < 1e-9 || abs > 1e7) return null;

    let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
    let b = abs;
    for (let iter = 0; iter < 16; iter++) {
        const a = Math.floor(b);
        const h = a * h1 + h2;
        const k = a * k1 + k2;
        if (k > maxDen) break;
        h2 = h1; h1 = h;
        k2 = k1; k1 = k;
        if (Math.abs(abs - h1 / k1) < 1e-9) {
            return k1 > 1 ? `${sign}${h1}/${k1}` : null;
        }
        const frac = b - a;
        if (frac < 1e-12) break;
        b = 1 / frac;
    }
    if (k1 > 1 && Math.abs(abs - h1 / k1) < 1e-7) {
        return `${sign}${h1}/${k1}`;
    }
    return null;
}

export function formatCalcResult(val, displayMode = 'NORM') {
    if (!Number.isFinite(val)) return '—';
    if (val === 0) return '0';

    if (displayMode === 'SCI') {
        const expStr = val.toExponential(6);
        const [mant, exp] = expStr.split('e');
        return `${Number(mant)}×10^(${Number(exp)})`;
    }
    if (displayMode === 'ENG') {
        const exp = Math.floor(Math.log10(Math.abs(val)));
        const engExp = Math.floor(exp / 3) * 3;
        const mant = Number((val / Math.pow(10, engExp)).toPrecision(7));
        return engExp === 0 ? String(mant) : `${mant}×10^(${engExp})`;
    }
    if (displayMode === 'FRAC') {
        const frac = toFractionString(val);
        if (frac) return frac;
    }
    // NORM
    if (Math.abs(val) >= 1e12 || (Math.abs(val) > 0 && Math.abs(val) < 1e-7)) {
        const [mant, exp] = val.toExponential(8).split('e');
        return `${Number(mant)}e${Number(exp)}`;
    }
    return String(val);
}

// --- Безопасный рекурсивный вычислитель математических выражений (без eval / Function) ---
// Поддерживает angleMode: true/'DEG' | false/'RAD' | 'GRAD'
export function evaluateCalcExpression(rawExpr, angleMode = 'DEG', context = {}) {
    const mode = angleMode === true ? 'DEG' : angleMode === false ? 'RAD' : String(angleMode || 'DEG').toUpperCase();
    const src = String(rawExpr || '')
        .replace(/[×·]/g, '*')
        .replace(/[÷]/g, '/')
        .replace(/[−–—]/g, '-')
        .replace(/π/g, 'pi')
        .replace(/φ/g, 'phi')
        .replace(/∛/g, 'cbrt')
        .replace(/√/g, 'sqrt')
        .replace(/²/g, '^2')
        .replace(/³/g, '^3')
        .trim();

    if (!src) return null;

    // Токенизация
    const tokens = [];
    let i = 0;
    while (i < src.length) {
        const ch = src[i];
        if (/\s/.test(ch)) { i++; continue; }

        if (/[0-9.]/.test(ch)) {
            let j = i;
            let hasDot = ch === '.';
            while (j < src.length) {
                const c = src[j];
                if (/[0-9]/.test(c)) { j++; continue; }
                if (c === '.' && !hasDot) { hasDot = true; j++; continue; }
                // Запятая внутри числа без пробела — десятичная, только если мы НЕ внутри аргументов многоаргументной функции,
                // иначе пусть токенизируется отдельно ниже.
                if ((c === 'e' || c === 'E') && j > i && /[0-9+-]/.test(src[j + 1] || '')) {
                    j++;
                    if (src[j] === '+' || src[j] === '-') j++;
                    continue;
                }
                break;
            }
            const num = Number(src.slice(i, j));
            if (!Number.isFinite(num)) throw new Error('Некорректное число');
            tokens.push({ t: 'num', v: num });
            i = j;
            continue;
        }
        if (ch === ',') {
            // Если прямо перед и после запятой цифры и без пробелов — проверим, нужно ли трактовать как разделитель аргументов:
            // В парсере ';' всегда разделитель аргументов, а ',' тоже разделитель внутри функций с несколькими аргументами,
            // либо десятичная точка если стоит между цифрами вне таких вызовов.
            // Удобнее: если справа и слева цифры (например 2,5) — склеиваем в десятичное число,
            // кроме случая когда перед выражением стоит многоаргументная функция без ';' (обработаем через токен ',').
            tokens.push({ t: 'comma', v: ',' });
            i++;
            continue;
        }
        if (ch === ';') {
            tokens.push({ t: 'sep', v: ';' });
            i++;
            continue;
        }
        if (/[a-zA-Z_]/.test(ch)) {
            let j = i;
            while (j < src.length && /[a-zA-Z0-9_]/.test(src[j])) j++;
            const id = src.slice(i, j).toLowerCase();
            if (id === 'mod') {
                // Может быть как инфикс `17 mod 5`, так и функцией `mod(17; 5)`
                tokens.push({ t: 'mod', v: 'mod' });
            } else {
                tokens.push({ t: 'id', v: id });
            }
            i = j;
            continue;
        }
        if ('+-*/^()!%'.includes(ch)) {
            tokens.push({ t: 'op', v: ch });
            i++;
            continue;
        }
        throw new Error(`Неизвестный символ: ${ch}`);
    }

    // Постобработка запятых: если num ',' num и НЕТ контекста многоаргументной функции (или это десятичная дробь),
    // преобразуем запятую: внутри C(...), A(...), gcd(...), lcm(...), root(...), mod(...), log(...) ',' = разделитель аргументов;
    // в остальных местах num ',' num склеиваем в число с точкой (поддержка русской запятой 2,5!).
    const MULTI_ARG_FNS = new Set(['c', 'ncr', 'a', 'npr', 'gcd', 'lcm', 'root', 'log', 'mod', 'max', 'min', 'pow']);
    const normalized = [];
    const fnStack = [];
    for (let k = 0; k < tokens.length; k++) {
        const cur = tokens[k];
        if (cur.t === 'op' && cur.v === '(') {
            const prev = normalized[normalized.length - 1];
            const isMulti = prev && (prev.t === 'id' || prev.t === 'mod') && MULTI_ARG_FNS.has(prev.v);
            fnStack.push(isMulti);
            normalized.push(cur);
            continue;
        }
        if (cur.t === 'op' && cur.v === ')') {
            fnStack.pop();
            normalized.push(cur);
            continue;
        }
        if (cur.t === 'comma') {
            const insideMulti = fnStack.length > 0 && fnStack[fnStack.length - 1];
            if (insideMulti) {
                normalized.push({ t: 'sep', v: ';' });
            } else {
                const prev = normalized[normalized.length - 1];
                const nxt = tokens[k + 1];
                if (prev && prev.t === 'num' && nxt && nxt.t === 'num' && Number.isInteger(prev.v) && Number.isInteger(nxt.v)) {
                    const combined = Number(`${prev.v}.${nxt.v}`);
                    normalized[normalized.length - 1] = { t: 'num', v: combined };
                    k++;
                } else {
                    normalized.push({ t: 'sep', v: ';' });
                }
            }
            continue;
        }
        normalized.push(cur);
    }

    const toRad = (v) => {
        if (mode === 'DEG') return (v * Math.PI) / 180;
        if (mode === 'GRAD') return (v * Math.PI) / 200;
        return v;
    };
    const fromRad = (v) => {
        if (mode === 'DEG') return (v * 180) / Math.PI;
        if (mode === 'GRAD') return (v * 200) / Math.PI;
        return v;
    };

    const FUNCS = {
        // Тригонометрия
        sin: (x) => Math.sin(toRad(x)),
        cos: (x) => Math.cos(toRad(x)),
        tan: (x) => {
            const c = Math.cos(toRad(x));
            if (Math.abs(c) < 1e-14) throw new Error('tg не определён');
            return Math.sin(toRad(x)) / c;
        },
        tg: (x) => FUNCS.tan(x),
        cot: (x) => {
            const s = Math.sin(toRad(x));
            if (Math.abs(s) < 1e-14) throw new Error('ctg не определён');
            return Math.cos(toRad(x)) / s;
        },
        ctg: (x) => FUNCS.cot(x),
        sec: (x) => {
            const c = Math.cos(toRad(x));
            if (Math.abs(c) < 1e-14) throw new Error('sec не определён');
            return 1 / c;
        },
        csc: (x) => {
            const s = Math.sin(toRad(x));
            if (Math.abs(s) < 1e-14) throw new Error('csc не определён');
            return 1 / s;
        },

        // Обратная тригонометрия
        asin: (x) => {
            if (x < -1 || x > 1) throw new Error('arcsin: |x| ≤ 1');
            return fromRad(Math.asin(x));
        },
        arcsin: (x) => FUNCS.asin(x),
        acos: (x) => {
            if (x < -1 || x > 1) throw new Error('arccos: |x| ≤ 1');
            return fromRad(Math.acos(x));
        },
        arccos: (x) => FUNCS.acos(x),
        atan: (x) => fromRad(Math.atan(x)),
        arctg: (x) => fromRad(Math.atan(x)),
        arctan: (x) => fromRad(Math.atan(x)),
        acot: (x) => fromRad(Math.PI / 2 - Math.atan(x)),
        arcctg: (x) => FUNCS.acot(x),

        // Гиперболические
        sinh: Math.sinh,
        sh: Math.sinh,
        cosh: Math.cosh,
        ch: Math.cosh,
        tanh: Math.tanh,
        th: Math.tanh,
        asinh: Math.asinh,
        acosh: (x) => { if (x < 1) throw new Error('acosh: x ≥ 1'); return Math.acosh(x); },
        atanh: (x) => { if (x <= -1 || x >= 1) throw new Error('atanh: |x| < 1'); return Math.atanh(x); },

        // Корни и степени
        sqrt: (x) => { if (x < 0) throw new Error('Корень из отрицательного'); return Math.sqrt(x); },
        cbrt: Math.cbrt,
        root: (n, x) => {
            if (x === undefined) throw new Error('root(степень; число)');
            if (n === 0) throw new Error('Степень корня ≠ 0');
            if (x < 0) {
                if (Number.isInteger(n) && Math.abs(n) % 2 === 1) return -Math.pow(-x, 1 / n);
                throw new Error('Чётный корень из отрицательного');
            }
            return Math.pow(x, 1 / n);
        },
        exp: Math.exp,
        pow: (a, b) => {
            if (b === undefined) throw new Error('pow(основание; степень)');
            return Math.pow(a, b);
        },

        // Логарифмы
        ln: (x) => { if (x <= 0) throw new Error('Логарифм ≤ 0'); return Math.log(x); },
        lg: (x) => { if (x <= 0) throw new Error('Логарифм ≤ 0'); return Math.log10(x); },
        log10: (x) => FUNCS.lg(x),
        log2: (x) => { if (x <= 0) throw new Error('Логарифм ≤ 0'); return Math.log2(x); },
        log: (a, b) => {
            if (b === undefined) return FUNCS.lg(a);
            if (a <= 0 || a === 1 || b <= 0) throw new Error('log(a; b): a>0, a≠1, b>0');
            return Math.log(b) / Math.log(a);
        },

        // Комбинаторика, теория чисел, округление
        c: (n, k) => nCr(n, k),
        ncr: (n, k) => nCr(n, k),
        a: (n, k) => nPr(n, k),
        npr: (n, k) => nPr(n, k),
        gcd: (a, b) => {
            if (b === undefined) throw new Error('gcd(a; b)');
            return gcdInt(a, b);
        },
        lcm: (a, b) => {
            if (b === undefined) throw new Error('lcm(a; b)');
            return lcmInt(a, b);
        },
        mod: (a, b) => {
            if (b === undefined) throw new Error('mod(a; b)');
            if (Math.abs(b) < 1e-15) throw new Error('Остаток от деления на 0');
            return ((a % b) + Math.abs(b)) % Math.abs(b);
        },
        abs: Math.abs,
        floor: Math.floor,
        ceil: Math.ceil,
        round: Math.round,
        sign: Math.sign,
        max: (...args) => Math.max(...args),
        min: (...args) => Math.min(...args),
    };

    let pos = 0;
    const peek = () => normalized[pos];
    const next = () => normalized[pos++];

    function parseAdd() {
        let left = parseMul();
        while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
            const op = next().v;
            const right = parseMul();
            left = op === '+' ? left + right : left - right;
        }
        return left;
    }

    function parseMul() {
        let left = parseUnary();
        while (peek()) {
            const p = peek();
            if (p.t === 'op' && (p.v === '*' || p.v === '/')) {
                next();
                const right = parseUnary();
                if (p.v === '/' && Math.abs(right) < 1e-15) throw new Error('Деление на ноль');
                left = p.v === '*' ? left * right : left / right;
            } else if (p.t === 'mod') {
                next();
                const right = parseUnary();
                if (Math.abs(right) < 1e-15) throw new Error('Остаток от деления на 0');
                left = ((left % right) + Math.abs(right)) % Math.abs(right);
            } else if (p.t === 'id' || (p.t === 'op' && p.v === '(')) {
                // Неявное умножение: 2pi, 3(4+1), 2sin(30)
                left *= parseUnary();
            } else {
                break;
            }
        }
        return left;
    }

    function parseUnary() {
        if (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
            const op = next().v;
            const v = parseUnary();
            return op === '-' ? -v : v;
        }
        return parsePow();
    }

    function parsePow() {
        let base = parsePostfix();
        if (peek() && peek().t === 'op' && peek().v === '^') {
            next();
            const exp = parseUnary();
            base = Math.pow(base, exp);
        }
        return base;
    }

    function parsePostfix() {
        let val = parsePrimary();
        while (peek() && peek().t === 'op' && (peek().v === '!' || peek().v === '%')) {
            const op = next().v;
            val = op === '!' ? factorial(val) : val / 100;
        }
        return val;
    }

    function parseArgs() {
        const args = [];
        if (peek() && peek().t === 'op' && peek().v === ')') return args;
        args.push(parseAdd());
        while (peek() && peek().t === 'sep') {
            next();
            args.push(parseAdd());
        }
        return args;
    }

    function parsePrimary() {
        const tok = next();
        if (!tok) throw new Error('Незавершённое выражение');
        if (tok.t === 'num') return tok.v;

        if (tok.t === 'mod' && peek() && peek().t === 'op' && peek().v === '(') {
            next();
            const args = parseArgs();
            if (!peek() || peek().t !== 'op' || peek().v !== ')') throw new Error('Нет закрывающей )');
            next();
            return FUNCS.mod(...args);
        }

        if (tok.t === 'id') {
            const hasParen = !!(peek() && peek().t === 'op' && peek().v === '(');
            const vars = context.vars || {};

            // 1) Вызов функции со скобками имеет приоритет для имён вроде C(5; 2), A(5; 2), sin(x)
            if (hasParen && FUNCS[tok.v]) {
                next();
                const args = parseArgs();
                if (!peek() || peek().t !== 'op' || peek().v !== ')') throw new Error('Нет закрывающей )');
                next();
                return FUNCS[tok.v](...args);
            }

            // 2) Пользовательская переменная (x, y, a, b, v, t, ...)
            if (Object.prototype.hasOwnProperty.call(vars, tok.v)) {
                const v = Number(vars[tok.v]);
                if (!Number.isFinite(v)) throw new Error(`Переменная ${tok.v} не задана`);
                return v;
            }

            // 3) Встроенные константы и регистры
            if (tok.v === 'pi') return Math.PI;
            if (tok.v === 'e') return Math.E;
            if (tok.v === 'phi') return (1 + Math.sqrt(5)) / 2;
            if (tok.v === 'ans') return Number(context.ans || 0);
            if (tok.v === 'mem' || tok.v === 'm') return Number(context.mem || 0);

            // 4) Вызов функции без скобок (например sin 30, sqrt 9)
            if (FUNCS[tok.v]) {
                const arg = parseUnary();
                return FUNCS[tok.v](arg);
            }
            throw new Error(`Неизвестная переменная или функция: ${tok.v}`);
        }
        if (tok.t === 'op' && tok.v === '(') {
            const v = parseAdd();
            if (!peek() || peek().t !== 'op' || peek().v !== ')') throw new Error('Нет закрывающей )');
            next();
            return v;
        }
        throw new Error('Ошибка синтаксиса');
    }

    const result = parseAdd();
    if (pos < normalized.length) throw new Error('Лишние символы');
    if (!Number.isFinite(result)) throw new Error('Результат не определён');
    // Убираем погрешность float вида 0.30000000000000004 и sin(180°) ≈ 1.2e-16
    const clean = Math.abs(result) < 1e-12 ? 0 : Number(result.toPrecision(12));
    return clean;
}

function makeDraggable(widget, handle) {
    let drag = null;
    handle.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        e.preventDefault();
        handle.setPointerCapture(e.pointerId);
        const rect = widget.getBoundingClientRect();
        drag = { sx: e.clientX, sy: e.clientY, left: rect.left, top: rect.top };
    });
    handle.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const left = Math.max(8, Math.min(window.innerWidth - widget.offsetWidth - 8, drag.left + (e.clientX - drag.sx)));
        const top = Math.max(8, Math.min(window.innerHeight - widget.offsetHeight - 8, drag.top + (e.clientY - drag.sy)));
        widget.style.left = `${Math.round(left)}px`;
        widget.style.top = `${Math.round(top)}px`;
        widget.style.right = 'auto';
    });
    const end = () => { drag = null; };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
}

let calcEl = null;

// Раскладка 6×7: 2 верхних научных ряда переключаются клавишей 2nd
const SCI_KEYS_PRIMARY = [
    { label: '2nd',     ins: '__2ND__',   cls: 'shift' },
    { label: 'sin',     ins: 'sin(',      cls: 'fn' },
    { label: 'cos',     ins: 'cos(',      cls: 'fn' },
    { label: 'tg',      ins: 'tg(',       cls: 'fn' },
    { label: 'ctg',     ins: 'ctg(',      cls: 'fn' },
    { label: 'π',       ins: 'π',         cls: 'fn' },

    { label: 'x²',      ins: '^2',        cls: 'fn' },
    { label: '√x',      ins: '√(',        cls: 'fn' },
    { label: 'xʸ',      ins: '^',         cls: 'fn' },
    { label: 'ln',      ins: 'ln(',       cls: 'fn' },
    { label: 'lg',      ins: 'lg(',       cls: 'fn' },
    { label: 'logₐ',    ins: 'log(',      cls: 'fn', title: 'log(основание; число)' },

    { label: '1/x',     ins: '1/(',       cls: 'fn' },
    { label: '|x|',     ins: 'abs(',      cls: 'fn' },
    { label: 'n!',      ins: '!',         cls: 'fn' },
    { label: 'C(n;k)',  ins: 'C(',        cls: 'fn', title: 'Сочетания: C(n; k)' },
    { label: 'A(n;k)',  ins: 'A(',        cls: 'fn', title: 'Размещения: A(n; k)' },
    { label: 'e',       ins: 'e',         cls: 'fn' },
];

const SCI_KEYS_SECOND = [
    { label: '2nd',     ins: '__2ND__',   cls: 'shift active' },
    { label: 'asin',    ins: 'arcsin(',   cls: 'fn' },
    { label: 'acos',    ins: 'arccos(',   cls: 'fn' },
    { label: 'atg',     ins: 'arctg(',    cls: 'fn' },
    { label: 'actg',    ins: 'arcctg(',   cls: 'fn' },
    { label: 'φ',       ins: 'φ',         cls: 'fn' },

    { label: 'x³',      ins: '^3',        cls: 'fn' },
    { label: '∛x',      ins: 'cbrt(',     cls: 'fn' },
    { label: 'ʸ√x',     ins: 'root(',     cls: 'fn', title: 'Корень степени y: root(y; x)' },
    { label: 'eˣ',      ins: 'exp(',      cls: 'fn' },
    { label: '10ˣ',     ins: '10^(',      cls: 'fn' },
    { label: 'log₂',    ins: 'log2(',     cls: 'fn' },

    { label: 'sinh',    ins: 'sinh(',     cls: 'fn' },
    { label: 'cosh',    ins: 'cosh(',     cls: 'fn' },
    { label: 'tanh',    ins: 'tanh(',     cls: 'fn' },
    { label: 'НОД',     ins: 'gcd(',      cls: 'fn', title: 'НОД: gcd(a; b)' },
    { label: 'НОК',     ins: 'lcm(',      cls: 'fn', title: 'НОК: lcm(a; b)' },
    { label: 'mod',     ins: ' mod ',     cls: 'fn', title: 'Остаток от деления' },
];

const BASE_KEYS = [
    { label: '(',       ins: '(',         cls: 'fn' },
    { label: ')',       ins: ')',         cls: 'fn' },
    { label: ';',       ins: '; ',        cls: 'fn', title: 'Разделитель аргументов (например C(5; 2))' },
    { label: 'EE',      ins: 'e',         cls: 'fn', title: 'Научная запись (×10ⁿ)' },
    { label: '⌫',       ins: '__BS__',    cls: 'fn' },
    { label: 'AC',      ins: '__AC__',    cls: 'danger' },

    { label: '7',       ins: '7',         cls: '' },
    { label: '8',       ins: '8',         cls: '' },
    { label: '9',       ins: '9',         cls: '' },
    { label: '÷',       ins: '÷',         cls: 'op' },
    { label: '%',       ins: '%',         cls: 'fn' },
    { label: 'Ans',     ins: 'Ans',       cls: 'fn' },

    { label: '4',       ins: '4',         cls: '' },
    { label: '5',       ins: '5',         cls: '' },
    { label: '6',       ins: '6',         cls: '' },
    { label: '×',       ins: '×',         cls: 'op' },
    { label: '±',       ins: '__SIGN__',  cls: 'fn' },
    { label: 'floor',   ins: 'floor(',    cls: 'fn' },

    { label: '1',       ins: '1',         cls: '' },
    { label: '2',       ins: '2',         cls: '' },
    { label: '3',       ins: '3',         cls: '' },
    { label: '−',       ins: '-',         cls: 'op' },
    { label: 'round',   ins: 'round(',    cls: 'fn' },
    { label: '=',       ins: '__EQ__',    cls: 'eq span-v2' },

    { label: '0',       ins: '0',         cls: 'span-h2' },
    { label: '.',       ins: '.',         cls: '' },
    { label: '+',       ins: '+',         cls: 'op' },
    { label: 'ceil',    ins: 'ceil(',     cls: 'fn' },
];

const RESERVED_VAR_NAMES = new Set([
    'pi', 'e', 'phi', 'ans', 'mem', 'm', 'mod',
    'sin', 'cos', 'tan', 'tg', 'cot', 'ctg', 'sec', 'csc',
    'asin', 'arcsin', 'acos', 'arccos', 'atan', 'arctg', 'arctan', 'acot', 'arcctg',
    'sinh', 'sh', 'cosh', 'ch', 'tanh', 'th', 'asinh', 'acosh', 'atanh',
    'sqrt', 'cbrt', 'root', 'exp', 'pow', 'ln', 'lg', 'log', 'log10', 'log2',
    'ncr', 'npr', 'gcd', 'lcm', 'abs', 'floor', 'ceil', 'round', 'sign', 'max', 'min',
]);

// Проверяет, является ли строка присваиванием переменной вида `x = 5` или `v = 2 + 3`
export function parseVarAssignment(raw) {
    const m = /^\s*([a-zA-Z_][a-zA-Z0-9_]{0,11})\s*=\s*(.+)$/.exec(String(raw || ''));
    if (!m) return null;
    const name = m[1].toLowerCase();
    const rhs = m[2].trim();
    if (!rhs || RESERVED_VAR_NAMES.has(name)) return null;
    return { name, rhs };
}

export function openLessonCalculator(canvasState) {
    if (calcEl) {
        calcEl.querySelector('.lt-calc-expr')?.focus();
        return;
    }

    const ANGLE_MODES = ['DEG', 'RAD', 'GRAD'];
    const DISPLAY_MODES = ['NORM', 'SCI', 'ENG'];
    let angleIdx = 0;
    let displayIdx = 0;
    let secondMode = false;
    let showFrac = false;
    let varsPanelOpen = false;
    let lastValue = null;
    let ansValue = 0;
    let memValue = 0;
    const vars = { x: 1, y: 2, a: 3, b: 4 };
    const defaultVarKeys = new Set(['x', 'y', 'a', 'b']);
    const history = [];

    const widget = document.createElement('div');
    widget.className = 'lt-float-widget lt-calc-widget';
    widget.style.top = '64px';
    widget.style.right = '22px';

    widget.innerHTML = `
        <div class="lt-float-head">
            <div class="lt-float-title">
                <img src="icons_bord/icon-calc.svg" alt="Калькулятор">
                <span>Инженерный калькулятор</span>
            </div>
            <div class="lt-float-actions">
                <button type="button" class="lt-head-btn" data-act="close" title="Закрыть">&times;</button>
            </div>
        </div>
        <div class="lt-calc-body">
            <div class="lt-calc-modebar">
                <button type="button" class="lt-mini-btn active" data-act="angle" title="Единицы углов: DEG / RAD / GRAD">DEG</button>
                <button type="button" class="lt-mini-btn" data-act="fmt" title="Формат вывода: NORM / SCI / ENG">NORM</button>
                <button type="button" class="lt-mini-btn" data-act="frac" title="Показать ответ дробью (S⇔D)">S⇔D</button>
                <button type="button" class="lt-mini-btn" data-act="vars-toggle" title="Настроить значения переменных (x, y, a, b или свои)">x = ?</button>
                <div class="lt-dd" id="ltCalcConstDd">
                    <button type="button" class="lt-dd-btn" title="Физические и математические константы">
                        <span>Константы</span>
                        <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu lt-const-menu">
                        ${CALC_CONSTANTS.map((c, idx) => `
                            <button type="button" class="lt-dd-opt lt-const-opt" data-const="${idx}">
                                <span class="lt-const-sym">${c.symbol}</span>
                                <span class="lt-const-label">${c.label}</span>
                                <span class="lt-const-val">${c.val}</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>

            <div class="lt-calc-membar">
                <button type="button" class="lt-mem-btn" data-mem="MC" title="Очистить память">MC</button>
                <button type="button" class="lt-mem-btn" data-mem="MR" title="Вставить из памяти (mem)">MR</button>
                <button type="button" class="lt-mem-btn" data-mem="M+" title="Прибавить результат к памяти">M+</button>
                <button type="button" class="lt-mem-btn" data-mem="M-" title="Вычесть результат из памяти">M−</button>
                <span class="lt-mem-badge" data-el="memBadge"></span>
            </div>

            <div class="lt-calc-varstrip" data-el="varStrip"></div>

            <div class="lt-calc-varpanel" data-el="varPanel" style="display:none;">
                <div class="lt-varpanel-list" data-el="varList"></div>
                <div class="lt-varpanel-add">
                    <input type="text" class="lt-var-name-in" data-el="newVarName" placeholder="Имя (v, t, k)" maxlength="10">
                    <input type="text" class="lt-var-val-in" data-el="newVarVal" placeholder="Значение">
                    <button type="button" class="lt-mini-btn active" data-act="add-var">+ Добавить</button>
                </div>
                <div class="lt-varpanel-hint">Клик по кнопке переменной вставляет её в формулу. Можно писать прямо в строке: <b>x = 5</b></div>
            </div>

            <div class="lt-calc-history" data-el="hist"></div>
            <div class="lt-calc-screen">
                <input type="text" class="lt-calc-expr" placeholder="Напр.: x^2 + 2*x  или  x = 5" autocomplete="off">
                <div class="lt-calc-res-row">
                    <span class="lt-calc-frac-hint" data-el="fracHint"></span>
                    <div class="lt-calc-result" data-el="res">0</div>
                </div>
            </div>

            <div class="lt-calc-grid-sci" data-el="sciGrid"></div>
            <div class="lt-calc-grid-base" data-el="baseGrid"></div>

            <div class="lt-calc-footer">
                <button type="button" class="lt-btn-primary" data-act="insert" title="Вставить выражение и ответ на доску">Вставить на доску</button>
                <button type="button" class="lt-btn-sec" data-act="copy" title="Скопировать ответ">Копировать</button>
            </div>
        </div>
    `;

    document.body.appendChild(widget);
    calcEl = widget;

    const head = widget.querySelector('.lt-float-head');
    const exprInput = widget.querySelector('.lt-calc-expr');
    const resEl = widget.querySelector('[data-el="res"]');
    const fracHintEl = widget.querySelector('[data-el="fracHint"]');
    const histEl = widget.querySelector('[data-el="hist"]');
    const memBadge = widget.querySelector('[data-el="memBadge"]');
    const angleBtn = widget.querySelector('[data-act="angle"]');
    const fmtBtn = widget.querySelector('[data-act="fmt"]');
    const fracBtn = widget.querySelector('[data-act="frac"]');
    const varsToggleBtn = widget.querySelector('[data-act="vars-toggle"]');
    const varStrip = widget.querySelector('[data-el="varStrip"]');
    const varPanel = widget.querySelector('[data-el="varPanel"]');
    const varList = widget.querySelector('[data-el="varList"]');
    const newVarNameIn = widget.querySelector('[data-el="newVarName"]');
    const newVarValIn = widget.querySelector('[data-el="newVarVal"]');
    const sciGrid = widget.querySelector('[data-el="sciGrid"]');
    const baseGrid = widget.querySelector('[data-el="baseGrid"]');
    const constDd = widget.querySelector('#ltCalcConstDd');

    makeDraggable(widget, head);
    ['pointerdown', 'mousedown', 'wheel'].forEach(ev => {
        widget.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev !== 'wheel' });
    });

    function renderVarStrip() {
        const entries = Object.entries(vars);
        varStrip.innerHTML = entries.map(([k, v]) =>
            `<button type="button" class="lt-var-chip" data-ins-var="${k}" title="Вставить переменную «${k}» в формулу"><b>${k}</b><span>=${formatCalcResult(v, 'NORM')}</span></button>`
        ).join('') + `<button type="button" class="lt-var-edit-btn" data-act="vars-toggle-inline" title="Задать значения или добавить свою переменную">✎</button>`;
    }

    function renderVarPanel() {
        varPanel.style.display = varsPanelOpen ? 'flex' : 'none';
        varsToggleBtn.classList.toggle('active', varsPanelOpen);
        if (!varsPanelOpen) return;

        varList.innerHTML = Object.entries(vars).map(([k, v]) => `
            <div class="lt-var-row">
                <button type="button" class="lt-var-row-name" data-ins-var="${k}" title="Вставить «${k}» в выражение">${k} =</button>
                <input type="text" class="lt-var-row-input" data-var-edit="${k}" value="${formatCalcResult(v, 'NORM')}">
                <button type="button" class="lt-mini-btn" data-var-sto="${k}" title="Записать текущий ответ в «${k}» (STO→)">←</button>
                ${defaultVarKeys.has(k) ? '' : `<button type="button" class="lt-mini-btn lt-btn-danger-soft" data-var-del="${k}" title="Удалить переменную">×</button>`}
            </div>
        `).join('');

        varList.querySelectorAll('[data-var-edit]').forEach(inp => {
            const key = inp.dataset.varEdit;
            const applyVal = () => {
                const raw = inp.value.trim();
                if (!raw) return;
                try {
                    const evaluated = evaluateCalcExpression(raw, ANGLE_MODES[angleIdx], { ans: ansValue, mem: memValue, vars });
                    if (evaluated !== null) {
                        vars[key] = evaluated;
                        inp.classList.remove('is-invalid');
                        renderVarStrip();
                        computeLive();
                    }
                } catch (_) {
                    inp.classList.add('is-invalid');
                }
            };
            inp.addEventListener('input', applyVal);
            inp.addEventListener('keydown', (e) => {
                e.stopPropagation();
                if (e.key === 'Enter') { applyVal(); exprInput.focus(); }
            });
        });
    }

    function addCustomVariable() {
        const name = newVarNameIn.value.trim().toLowerCase();
        const rawVal = newVarValIn.value.trim() || '0';
        if (!/^[a-z_][a-z0-9_]{0,10}$/.test(name) || RESERVED_VAR_NAMES.has(name)) {
            newVarNameIn.classList.add('is-invalid');
            return;
        }
        try {
            const val = evaluateCalcExpression(rawVal, ANGLE_MODES[angleIdx], { ans: ansValue, mem: memValue, vars });
            vars[name] = val ?? 0;
            newVarNameIn.value = '';
            newVarValIn.value = '';
            newVarNameIn.classList.remove('is-invalid');
            renderVarStrip();
            renderVarPanel();
            computeLive();
        } catch (_) {
            newVarValIn.classList.add('is-invalid');
        }
    }

    function renderSciKeys() {
        const list = secondMode ? SCI_KEYS_SECOND : SCI_KEYS_PRIMARY;
        sciGrid.innerHTML = list.map(k =>
            `<button type="button" class="lt-calc-key ${k.cls}" data-ins="${k.ins}" ${k.title ? `title="${k.title}"` : ''}>${k.label}</button>`
        ).join('');
    }

    function renderBaseKeys() {
        baseGrid.innerHTML = BASE_KEYS.map(k =>
            `<button type="button" class="lt-calc-key ${k.cls}" data-ins="${k.ins}" ${k.title ? `title="${k.title}"` : ''}>${k.label}</button>`
        ).join('');
    }

    function insertAtCursor(str) {
        const start = exprInput.selectionStart ?? exprInput.value.length;
        const end = exprInput.selectionEnd ?? exprInput.value.length;
        const v = exprInput.value;
        exprInput.value = v.slice(0, start) + str + v.slice(end);
        const pos = start + str.length;
        exprInput.setSelectionRange(pos, pos);
        computeLive();
        exprInput.focus();
    }

    function syncMemBadge() {
        memBadge.textContent = memValue !== 0 ? `M = ${formatCalcResult(memValue, 'NORM')}` : '';
    }

    function getFormattedOutput() {
        if (lastValue === null) return null;
        if (showFrac) {
            const f = toFractionString(lastValue);
            if (f) return f;
        }
        return formatCalcResult(lastValue, DISPLAY_MODES[displayIdx]);
    }

    function computeLive() {
        const raw = exprInput.value.trim();
        if (!raw) {
            lastValue = null;
            resEl.className = 'lt-calc-result';
            resEl.textContent = '0';
            fracHintEl.textContent = '';
            return;
        }
        try {
            const assign = parseVarAssignment(raw);
            const exprToEval = assign ? assign.rhs : raw;
            const val = evaluateCalcExpression(exprToEval, ANGLE_MODES[angleIdx], { ans: ansValue, mem: memValue, vars });
            lastValue = val;
            resEl.className = 'lt-calc-result';
            resEl.textContent = assign ? `${assign.name} ← ${getFormattedOutput()}` : getFormattedOutput();
            const frac = toFractionString(val);
            fracHintEl.textContent = assign
                ? 'Нажмите = чтобы сохранить'
                : (frac && !showFrac ? `= ${frac}` : (showFrac && frac ? `≈ ${formatCalcResult(val, 'NORM')}` : ''));
        } catch (err) {
            lastValue = null;
            resEl.className = 'lt-calc-result is-err';
            resEl.textContent = err.message;
            fracHintEl.textContent = '';
        }
    }

    function renderHistory() {
        histEl.innerHTML = history.map((item, idx) =>
            `<div class="lt-calc-hist-item" data-idx="${idx}">${item.expr} = <b>${item.formatted}</b></div>`
        ).join('');
    }

    function commitCalc() {
        const raw = exprInput.value.trim();
        const assign = parseVarAssignment(raw);
        computeLive();
        if (lastValue !== null && raw) {
            if (assign) {
                vars[assign.name] = lastValue;
                renderVarStrip();
                if (varsPanelOpen) renderVarPanel();
                ansValue = lastValue;
                history.unshift({ expr: `${assign.name} = ${assign.rhs}`, val: lastValue, formatted: getFormattedOutput() });
                if (history.length > 8) history.pop();
                renderHistory();
                exprInput.value = '';
                resEl.textContent = `${assign.name} = ${formatCalcResult(lastValue, 'NORM')}`;
                fracHintEl.textContent = 'Сохранено';
                return;
            }
            ansValue = lastValue;
            history.unshift({ expr: raw, val: lastValue, formatted: getFormattedOutput() });
            if (history.length > 8) history.pop();
            renderHistory();
        }
    }

    const handleKeyClick = (e) => {
        const btn = e.target.closest('[data-ins]');
        if (!btn) return;
        const ins = btn.dataset.ins;
        if (ins === '__2ND__') {
            secondMode = !secondMode;
            renderSciKeys();
        } else if (ins === '__AC__') {
            exprInput.value = '';
            computeLive();
            exprInput.focus();
        } else if (ins === '__BS__') {
            const s = exprInput.selectionStart ?? exprInput.value.length;
            const en = exprInput.selectionEnd ?? exprInput.value.length;
            if (s !== en) {
                exprInput.value = exprInput.value.slice(0, s) + exprInput.value.slice(en);
                exprInput.setSelectionRange(s, s);
            } else if (s > 0) {
                exprInput.value = exprInput.value.slice(0, s - 1) + exprInput.value.slice(s);
                exprInput.setSelectionRange(s - 1, s - 1);
            }
            computeLive();
            exprInput.focus();
        } else if (ins === '__SIGN__') {
            const v = exprInput.value.trim();
            if (!v) insertAtCursor('-');
            else if (v.startsWith('-(') && v.endsWith(')')) { exprInput.value = v.slice(2, -1); computeLive(); }
            else if (v.startsWith('-')) { exprInput.value = v.slice(1); computeLive(); }
            else { exprInput.value = `-(${v})`; computeLive(); }
            exprInput.focus();
        } else if (ins === '__EQ__') {
            commitCalc();
            exprInput.focus();
        } else {
            insertAtCursor(ins);
        }
    };

    sciGrid.addEventListener('click', handleKeyClick);
    baseGrid.addEventListener('click', handleKeyClick);

    // Память MC / MR / M+ / M-
    widget.querySelector('.lt-calc-membar').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-mem]');
        if (!btn) return;
        const m = btn.dataset.mem;
        if (m === 'MC') memValue = 0;
        else if (m === 'MR') insertAtCursor(String(memValue));
        else if (m === 'M+' && lastValue !== null) memValue = Number((memValue + lastValue).toPrecision(12));
        else if (m === 'M-' && lastValue !== null) memValue = Number((memValue - lastValue).toPrecision(12));
        syncMemBadge();
    });

    // Константы
    constDd.querySelector('.lt-dd-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        constDd.classList.toggle('open');
    });
    constDd.querySelectorAll('[data-const]').forEach(opt => {
        opt.addEventListener('click', (e) => {
            e.stopPropagation();
            const item = CALC_CONSTANTS[Number(opt.dataset.const)];
            constDd.classList.remove('open');
            if (item) insertAtCursor(item.insert);
        });
    });
    widget.addEventListener('click', (e) => {
        if (!constDd.contains(e.target)) constDd.classList.remove('open');
    });

    histEl.addEventListener('click', (e) => {
        const row = e.target.closest('[data-idx]');
        if (!row) return;
        const item = history[Number(row.dataset.idx)];
        if (item) {
            exprInput.value = item.expr;
            computeLive();
            exprInput.focus();
        }
    });

    exprInput.addEventListener('input', computeLive);
    exprInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
            e.preventDefault();
            commitCalc();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            widget.remove();
            calcEl = null;
        }
    });

    angleBtn.addEventListener('click', () => {
        angleIdx = (angleIdx + 1) % ANGLE_MODES.length;
        angleBtn.textContent = ANGLE_MODES[angleIdx];
        computeLive();
    });

    fmtBtn.addEventListener('click', () => {
        displayIdx = (displayIdx + 1) % DISPLAY_MODES.length;
        fmtBtn.textContent = DISPLAY_MODES[displayIdx];
        fmtBtn.classList.toggle('active', displayIdx !== 0);
        computeLive();
    });

    fracBtn.addEventListener('click', () => {
        showFrac = !showFrac;
        fracBtn.classList.toggle('active', showFrac);
        computeLive();
    });

    widget.querySelector('[data-act="copy"]').addEventListener('click', async (e) => {
        computeLive();
        if (lastValue === null) return;
        const out = getFormattedOutput();
        try {
            await navigator.clipboard.writeText(out);
            const btn = e.currentTarget;
            const prev = btn.textContent;
            btn.textContent = '✓ Скопировано';
            setTimeout(() => { btn.textContent = prev; }, 1200);
        } catch (_) {}
    });

    // Полоса и панель переменных
    const toggleVarsPanel = () => {
        varsPanelOpen = !varsPanelOpen;
        renderVarPanel();
    };
    varsToggleBtn.addEventListener('click', toggleVarsPanel);

    varStrip.addEventListener('click', (e) => {
        const insBtn = e.target.closest('[data-ins-var]');
        if (insBtn) {
            insertAtCursor(insBtn.dataset.insVar);
            return;
        }
        if (e.target.closest('[data-act="vars-toggle-inline"]')) {
            toggleVarsPanel();
        }
    });

    varList.addEventListener('click', (e) => {
        const insBtn = e.target.closest('[data-ins-var]');
        if (insBtn) {
            insertAtCursor(insBtn.dataset.insVar);
            return;
        }
        const stoBtn = e.target.closest('[data-var-sto]');
        if (stoBtn) {
            const key = stoBtn.dataset.varSto;
            const srcVal = lastValue !== null ? lastValue : ansValue;
            vars[key] = srcVal;
            renderVarStrip();
            renderVarPanel();
            computeLive();
            return;
        }
        const delBtn = e.target.closest('[data-var-del]');
        if (delBtn) {
            delete vars[delBtn.dataset.varDel];
            renderVarStrip();
            renderVarPanel();
            computeLive();
        }
    });

    widget.querySelector('[data-act="add-var"]').addEventListener('click', addCustomVariable);
    [newVarNameIn, newVarValIn].forEach(inp => {
        inp.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') addCustomVariable();
        });
    });

    widget.querySelector('[data-act="insert"]').addEventListener('click', async () => {
        if (!canvasState) return;
        computeLive();
        if (lastValue === null) return;
        const formatted = getFormattedOutput();
        const expr = exprInput.value.trim();
        const assign = parseVarAssignment(expr);
        let text;
        if (assign) {
            text = `${assign.name} = ${formatted}`;
        } else {
            const usedVars = Object.keys(vars).filter(k => new RegExp(`\\b${k}\\b`, 'i').test(expr));
            const suffix = usedVars.length
                ? ` (${usedVars.map(k => `${k} = ${formatCalcResult(vars[k], 'NORM')}`).join(', ')})`
                : '';
            text = expr && formatted !== expr ? `${expr} = ${formatted}${suffix}` : formatted;
        }
        const dpr = window.devicePixelRatio || 1;
        const cx = ((canvasState.canvas.width / dpr) / 2 - canvasState.panX) / canvasState.zoom;
        const cy = ((canvasState.canvas.height / dpr) / 2 - canvasState.panY) / canvasState.zoom;
        const isDark = document.body.classList.contains('dark-theme');

        const textLayer = {
            type: 'text',
            id: `calc_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
            x: Math.round(cx - 150),
            y: Math.round(cy - 24),
            width: Math.max(240, text.length * 14 + 36),
            height: 48,
            content: `<div>${text.replace(/</g, '&lt;')}</div>`,
            color: isDark ? '#e2e8f0' : '#0f172a',
            fontSize: 24,
            fontFamily: "'Roboto', sans-serif",
            align: 'left',
            fontWeight: 'normal',
            fontStyle: 'normal',
            textDecoration: 'none',
            rotation: 0,
            pivot: { x: 0, y: 0 },
        };

        try {
            const img = await createTextImage(textLayer);
            if (img) textLayer.cachedImage = img;
        } catch (_) {}

        canvasState.layers.push(textLayer);
        if (canvasState.spatialGrid) {
            const box = getBoundingBox(textLayer) || textLayer;
            const sc = Math.floor(box.x / 500), ec = Math.floor((box.x + box.width) / 500);
            const sr = Math.floor(box.y / 500), er = Math.floor((box.y + box.height) / 500);
            for (let r = sr; r <= er; r++) {
                for (let c = sc; c <= ec; c++) {
                    const key = `${c}_${r}`;
                    if (!canvasState.spatialGrid.has(key)) canvasState.spatialGrid.set(key, []);
                    canvasState.spatialGrid.get(key).push(textLayer);
                }
            }
        }
        if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(textLayer, canvasState);
        if (canvasState.saveState) {
            canvasState.saveState({ type: 'creation', before: [], after: cloneLayersForAction([textLayer]) });
        }
        canvasState.selectedLayers = [textLayer];
        if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
        if (canvasState.redraw) canvasState.redraw();
        if (canvasState.saveViewState) canvasState.saveViewState();
    });

    widget.querySelector('[data-act="close"]').addEventListener('click', () => {
        widget.remove();
        calcEl = null;
    });

    renderSciKeys();
    renderBaseKeys();
    renderVarStrip();
    syncMemBadge();
    exprInput.focus();
}
// --- END OF FILE js/lessonCalculator.js ---
