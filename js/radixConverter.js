// --- START OF FILE js/radixConverter.js ---
// Плавающий калькулятор систем счисления (ОГЭ №10 / ЕГЭ №14):
// синхронный перевод BIN / OCT / DEC / HEX / произвольная база 2..36 на BigInt,
// пошаговое деление столбиком и развёрнутая форма, выражения со степенями (ЕГЭ №14),
// подсчёт цифр и суммы цифр, побитовые операции (AND/OR/XOR/сдвиги) и вставка на доску.

import { cloneLayersForAction, createTextImage } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function parseBigIntInBase(str, base) {
    const b = Math.max(2, Math.min(36, parseInt(base, 10) || 10));
    let s = String(str ?? '').trim().toUpperCase().replace(/[\s_]/g, '');
    if (!s) return null;
    let neg = false;
    if (s.startsWith('-')) { neg = true; s = s.slice(1); }
    else if (s.startsWith('+')) { s = s.slice(1); }
    if (!s) return null;

    const bigBase = BigInt(b);
    let acc = 0n;
    for (let i = 0; i < s.length; i++) {
        const val = DIGITS.indexOf(s[i]);
        if (val < 0 || val >= b) {
            throw new Error(`Цифра «${s[i]}» недопустима в системе счисления ${b}`);
        }
        acc = acc * bigBase + BigInt(val);
    }
    return neg ? -acc : acc;
}

export function bigIntToBase(num, base) {
    const b = Math.max(2, Math.min(36, parseInt(base, 10) || 10));
    if (num === null || num === undefined) return '';
    const bigBase = BigInt(b);
    const neg = num < 0n;
    let n = neg ? -num : num;
    if (n === 0n) return '0';
    const chars = [];
    while (n > 0n) {
        const rem = Number(n % bigBase);
        chars.push(DIGITS[rem]);
        n = n / bigBase;
    }
    return (neg ? '-' : '') + chars.reverse().join('');
}

export function countDigitsInStr(str) {
    const clean = String(str || '').replace(/^-/, '').toUpperCase();
    const map = {};
    let digitSum = 0;
    for (const ch of clean) {
        map[ch] = (map[ch] || 0) + 1;
        const v = DIGITS.indexOf(ch);
        if (v >= 0) digitSum += v;
    }
    return { length: clean.length, counts: map, digitSum };
}

// Безопасный рекурсивный вычислитель BigInt-выражений (для ЕГЭ №14: 4^2020 + 2^2017 - 15)
export function evalBigIntExpr(rawExpr) {
    const src = String(rawExpr || '')
        .replace(/\*\*/g, '^')
        .replace(/[×·]/g, '*')
        .replace(/[÷]/g, '/')
        .replace(/[−–—]/g, '-')
        .trim();
    if (!src) return null;

    const tokens = [];
    let i = 0;
    while (i < src.length) {
        const ch = src[i];
        if (/\s/.test(ch)) { i++; continue; }
        if (/[0-9]/.test(ch)) {
            if (ch === '0' && /[bBoOxX]/.test(src[i + 1] || '')) {
                const pfx = src[i + 1].toLowerCase();
                const base = pfx === 'b' ? 2 : (pfx === 'o' ? 8 : 16);
                let j = i + 2;
                while (j < src.length && /[0-9a-fA-F_]/.test(src[j])) j++;
                const v = parseBigIntInBase(src.slice(i + 2, j), base);
                if (v === null) throw new Error('Некорректный литерал');
                tokens.push({ t: 'num', v });
                i = j;
                continue;
            }
            let j = i;
            while (j < src.length && /[0-9_]/.test(src[j])) j++;
            tokens.push({ t: 'num', v: BigInt(src.slice(i, j).replace(/_/g, '')) });
            i = j;
            continue;
        }
        if ('+-*/%^()'.includes(ch)) {
            tokens.push({ t: 'op', v: ch });
            i++;
            continue;
        }
        throw new Error(`Неизвестный символ: ${ch}`);
    }

    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];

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
        while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/' || peek().v === '%')) {
            const op = next().v;
            const right = parseUnary();
            if ((op === '/' || op === '%') && right === 0n) throw new Error('Деление на ноль');
            if (op === '*') left *= right;
            else if (op === '/') left /= right;
            else left %= right;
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
        let base = parsePrimary();
        if (peek() && peek().t === 'op' && peek().v === '^') {
            next();
            const exp = parseUnary();
            if (exp < 0n) throw new Error('Степень должна быть ≥ 0');
            // Защита от зависания: ограничиваем итоговую битовую длину (~50 000 бит)
            const expNum = Number(exp);
            const bitEst = base === 0n || base === 1n || base === -1n
                ? 1
                : expNum * (base < 0n ? (-base).toString(2).length : base.toString(2).length);
            if (!Number.isFinite(expNum) || expNum > 20000 || bitEst > 50000) {
                throw new Error('Слишком большая степень (лимит ~50 000 бит)');
            }
            base = base ** exp;
        }
        return base;
    }

    function parsePrimary() {
        const tok = next();
        if (!tok) throw new Error('Незавершённое выражение');
        if (tok.t === 'num') return tok.v;
        if (tok.t === 'op' && tok.v === '(') {
            const v = parseAdd();
            if (!peek() || peek().t !== 'op' || peek().v !== ')') throw new Error('Нет закрывающей )');
            next();
            return v;
        }
        throw new Error('Ошибка синтаксиса');
    }

    const res = parseAdd();
    if (pos < tokens.length) throw new Error('Лишние символы');
    return res;
}

// Пошаговое деление столбиком DEC -> base
export function buildDivisionSteps(num, base, maxSteps = 24) {
    const b = BigInt(Math.max(2, Math.min(36, base)));
    let n = num < 0n ? -num : num;
    if (n === 0n) return [{ dividend: '0', quotient: '0', rem: '0' }];
    const steps = [];
    while (n > 0n && steps.length < maxSteps) {
        const q = n / b;
        const r = Number(n % b);
        steps.push({ dividend: n.toString(), quotient: q.toString(), rem: DIGITS[r] });
        n = q;
    }
    return steps;
}

// Развёрнутая форма по степеням основания (N -> 10)
export function buildExpandedForm(strInBase, base) {
    const clean = String(strInBase || '').replace(/^-/, '').toUpperCase();
    if (!clean || clean.length > 16) return null;
    const sup = (k) => String(k).replace(/0/g, '⁰').replace(/1/g, '¹').replace(/2/g, '²').replace(/3/g, '³')
        .replace(/4/g, '⁴').replace(/5/g, '⁵').replace(/6/g, '⁶').replace(/7/g, '⁷').replace(/8/g, '⁸').replace(/9/g, '⁹');
    const terms = [];
    const len = clean.length;
    for (let i = 0; i < len; i++) {
        const v = DIGITS.indexOf(clean[i]);
        if (v < 0) continue;
        terms.push(`${v}·${base}${sup(len - 1 - i)}`);
    }
    return terms.join(' + ');
}

function groupBits(binStr, size) {
    const neg = binStr.startsWith('-');
    let clean = neg ? binStr.slice(1) : binStr;
    const pad = (size - (clean.length % size)) % size;
    clean = '0'.repeat(pad) + clean;
    const chunks = [];
    for (let i = 0; i < clean.length; i += size) chunks.push(clean.slice(i, i + size));
    return (neg ? '-' : '') + chunks.join(' ');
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

let radixEl = null;

async function insertTextToBoard(canvasState, lines) {
    if (!canvasState) return;
    const dpr = window.devicePixelRatio || 1;
    const cx = ((canvasState.canvas.width / dpr) / 2 - canvasState.panX) / canvasState.zoom;
    const cy = ((canvasState.canvas.height / dpr) / 2 - canvasState.panY) / canvasState.zoom;
    const isDark = document.body.classList.contains('dark-theme');
    const html = lines.map(l => `<div>${String(l).replace(/</g, '&lt;')}</div>`).join('');
    const maxLineLen = Math.max(...lines.map(l => String(l).length), 12);

    const textLayer = {
        type: 'text',
        id: `radix_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        x: Math.round(cx - 180),
        y: Math.round(cy - 30),
        width: Math.min(680, Math.max(280, maxLineLen * 12 + 40)),
        height: Math.max(48, lines.length * 30 + 18),
        content: html,
        color: isDark ? '#e2e8f0' : '#0f172a',
        fontSize: 20,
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
}

export function openRadixConverter(canvasState) {
    if (radixEl) {
        radixEl.querySelector('input')?.focus();
        return;
    }

    let tab = 'convert'; // 'convert' | 'ege14' | 'bitwise'
    let curValue = 42n;
    let customBase = 5;
    let showSteps = false;
    let egeExpr = '4^12 + 2^10 - 15';
    let egeBase = 2;
    let bitA = '42';
    let bitB = '27';
    let bitOp = 'AND';

    const widget = document.createElement('div');
    widget.className = 'lt-float-widget lt-radix-widget';
    widget.style.top = '68px';
    widget.style.right = '24px';

    widget.innerHTML = `
        <div class="lt-float-head">
            <div class="lt-float-title">
                <img src="icons_bord/icon-radix.png" alt="Системы счисления">
                <span>Системы счисления</span>
            </div>
            <div class="lt-float-actions">
                <button type="button" class="lt-head-btn" data-act="close" title="Закрыть">&times;</button>
            </div>
        </div>
        <div class="lt-radix-body">
            <div class="lt-timer-tabs">
                <button type="button" class="lt-timer-tab active" data-rtab="convert">Перевод</button>
                <button type="button" class="lt-timer-tab" data-rtab="ege14">ЕГЭ №14</button>
                <button type="button" class="lt-timer-tab" data-rtab="bitwise">Биты</button>
            </div>
            <div data-el="content"></div>
        </div>
    `;

    document.body.appendChild(widget);
    radixEl = widget;

    const head = widget.querySelector('.lt-float-head');
    const contentEl = widget.querySelector('[data-el="content"]');
    makeDraggable(widget, head);
    ['pointerdown', 'mousedown', 'wheel'].forEach(ev => {
        widget.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev !== 'wheel' });
    });

    function renderConvertTab() {
        const bin = bigIntToBase(curValue, 2);
        const oct = bigIntToBase(curValue, 8);
        const dec = bigIntToBase(curValue, 10);
        const hex = bigIntToBase(curValue, 16);
        const cust = bigIntToBase(curValue, customBase);
        const stats = countDigitsInStr(bin);
        const steps = showSteps ? buildDivisionSteps(curValue, customBase) : [];
        const expForm = showSteps ? buildExpandedForm(bin, 2) : null;

        contentEl.innerHTML = `
            <div class="lt-radix-fields">
                <label class="lt-radix-row">
                    <span class="lt-radix-tag">10</span>
                    <input type="text" class="lt-radix-in" data-base="10" value="${dec}" placeholder="Десятичное">
                </label>
                <label class="lt-radix-row">
                    <span class="lt-radix-tag">2</span>
                    <input type="text" class="lt-radix-in" data-base="2" value="${bin}" placeholder="Двоичное">
                </label>
                <label class="lt-radix-row">
                    <span class="lt-radix-tag">8</span>
                    <input type="text" class="lt-radix-in" data-base="8" value="${oct}" placeholder="Восьмеричное">
                </label>
                <label class="lt-radix-row">
                    <span class="lt-radix-tag">16</span>
                    <input type="text" class="lt-radix-in" data-base="16" value="${hex}" placeholder="Шестнадцатеричное">
                </label>
                <div class="lt-radix-row">
                    <input type="number" class="lt-radix-base-in" data-el="custBase" min="2" max="36" value="${customBase}" title="Произвольное основание (2–36)">
                    <input type="text" class="lt-radix-in" data-base="custom" value="${cust}" placeholder="В системе ${customBase}">
                </div>
            </div>
            <div class="lt-radix-err" data-el="convErr"></div>
            <div class="lt-radix-stats">
                <span>Бит: <b>${stats.length}</b></span>
                <span>0: <b>${stats.counts['0'] || 0}</b></span>
                <span>1: <b>${stats.counts['1'] || 0}</b></span>
                <span title="Тетрады (группы по 4 бита)">4-бит: <b>${groupBits(bin, 4)}</b></span>
            </div>
            <div class="lt-radix-actions">
                <button type="button" class="lt-mini-btn ${showSteps ? 'active' : ''}" data-act="steps">Пошаговое решение</button>
                <button type="button" class="lt-btn-primary" data-act="insert-conv">На доску</button>
            </div>
            ${showSteps ? `
                <div class="lt-radix-steps">
                    <div class="lt-steps-title">Деление ${dec} на ${customBase} (остатки ↑):</div>
                    <div class="lt-steps-list">
                        ${steps.map(s => `<div>${s.dividend} ÷ ${customBase} = ${s.quotient}, ост. <b>${s.rem}</b></div>`).join('')}
                    </div>
                    ${expForm ? `<div class="lt-steps-title" style="margin-top:6px;">Развёрнутая форма (2 → 10):</div><div class="lt-steps-exp">${expForm} = <b>${dec}</b></div>` : ''}
                </div>
            ` : ''}
        `;

        const errEl = contentEl.querySelector('[data-el="convErr"]');
        const syncInputsExcept = (skipEl) => {
            const vals = {
                '10': bigIntToBase(curValue, 10),
                '2': bigIntToBase(curValue, 2),
                '8': bigIntToBase(curValue, 8),
                '16': bigIntToBase(curValue, 16),
                'custom': bigIntToBase(curValue, customBase),
            };
            contentEl.querySelectorAll('.lt-radix-in').forEach(inp => {
                if (inp !== skipEl) inp.value = vals[inp.dataset.base];
            });
            const bStr = vals['2'];
            const st = countDigitsInStr(bStr);
            const statsEl = contentEl.querySelector('.lt-radix-stats');
            if (statsEl) {
                statsEl.innerHTML = `<span>Бит: <b>${st.length}</b></span><span>0: <b>${st.counts['0'] || 0}</b></span><span>1: <b>${st.counts['1'] || 0}</b></span><span>4-бит: <b>${groupBits(bStr, 4)}</b></span>`;
            }
        };

        contentEl.querySelectorAll('.lt-radix-in').forEach(inp => {
            inp.addEventListener('input', () => {
                const raw = inp.value.trim();
                if (!raw) { errEl.textContent = ''; return; }
                const b = inp.dataset.base === 'custom' ? customBase : Number(inp.dataset.base);
                try {
                    const parsed = parseBigIntInBase(raw, b);
                    if (parsed !== null) {
                        curValue = parsed;
                        errEl.textContent = '';
                        inp.classList.remove('is-invalid');
                        syncInputsExcept(inp);
                    }
                } catch (err) {
                    errEl.textContent = err.message;
                    inp.classList.add('is-invalid');
                }
            });
            inp.addEventListener('keydown', e => e.stopPropagation());
        });

        const custBaseIn = contentEl.querySelector('[data-el="custBase"]');
        custBaseIn.addEventListener('input', () => {
            const v = parseInt(custBaseIn.value, 10);
            if (Number.isInteger(v) && v >= 2 && v <= 36) {
                customBase = v;
                const custIn = contentEl.querySelector('.lt-radix-in[data-base="custom"]');
                if (custIn) custIn.value = bigIntToBase(curValue, customBase);
                if (showSteps) renderConvertTab();
            }
        });
        custBaseIn.addEventListener('keydown', e => e.stopPropagation());

        contentEl.querySelector('[data-act="steps"]').addEventListener('click', () => {
            showSteps = !showSteps;
            renderConvertTab();
        });

        contentEl.querySelector('[data-act="insert-conv"]').addEventListener('click', () => {
            const d = bigIntToBase(curValue, 10);
            const lines = [
                `${d}₁₀ = ${bigIntToBase(curValue, 2)}₂ = ${bigIntToBase(curValue, 8)}₈ = ${bigIntToBase(curValue, 16)}₁₆`,
            ];
            if (![2, 8, 10, 16].includes(customBase)) {
                lines.push(`В системе с основанием ${customBase}: ${bigIntToBase(curValue, customBase)}`);
            }
            if (showSteps) {
                const exp = buildExpandedForm(bigIntToBase(curValue, 2), 2);
                if (exp) lines.push(`${exp} = ${d}`);
            }
            insertTextToBoard(canvasState, lines);
        });
    }

    function renderEge14Tab() {
        let outStr = '';
        let errMsg = '';
        let stats = null;
        try {
            const val = evalBigIntExpr(egeExpr);
            if (val !== null) {
                outStr = bigIntToBase(val, egeBase);
                stats = countDigitsInStr(outStr);
            }
        } catch (err) {
            errMsg = err.message;
        }

        const previewOut = outStr.length > 160 ? `${outStr.slice(0, 80)} ... ${outStr.slice(-40)}` : outStr;
        const sortedCounts = stats
            ? Object.entries(stats.counts).sort((a, b) => DIGITS.indexOf(a[0]) - DIGITS.indexOf(b[0]))
            : [];

        contentEl.innerHTML = `
            <div class="lt-radix-fields">
                <input type="text" class="lt-radix-in" data-el="egeExprIn" value="${egeExpr.replace(/"/g, '&quot;')}" placeholder="Напр.: 4^2020 + 2^2017 - 15">
                <div class="lt-ege-bases">
                    <span>Основание:</span>
                    ${[2, 3, 4, 7, 8, 9, 16].map(b => `<button type="button" class="lt-chip ${egeBase === b ? 'active' : ''}" data-ebase="${b}">${b}</button>`).join('')}
                    <input type="number" class="lt-radix-base-in" data-el="egeBaseIn" min="2" max="36" value="${egeBase}">
                </div>
            </div>
            ${errMsg ? `<div class="lt-radix-err">${errMsg}</div>` : `
                <div class="lt-ege-result">
                    <div class="lt-ege-out" title="${outStr.length > 160 ? `Полная длина: ${outStr.length} цифр` : ''}">${previewOut || '—'}</div>
                    ${stats ? `
                        <div class="lt-ege-meta">Разрядов: <b>${stats.length}</b> · Сумма цифр: <b>${stats.digitSum}</b></div>
                        <div class="lt-ege-counts">
                            ${sortedCounts.map(([d, c]) => `<span class="lt-digit-pill">«${d}»: <b>${c}</b></span>`).join('')}
                        </div>
                    ` : ''}
                </div>
            `}
            <div class="lt-radix-actions">
                <button type="button" class="lt-btn-primary" data-act="insert-ege" ${errMsg || !stats ? 'disabled' : ''}>Вставить расчёт на доску</button>
            </div>
        `;

        const exprIn = contentEl.querySelector('[data-el="egeExprIn"]');
        exprIn.addEventListener('input', () => {
            egeExpr = exprIn.value;
            renderEge14Tab();
            const restored = contentEl.querySelector('[data-el="egeExprIn"]');
            if (restored) { restored.focus(); restored.setSelectionRange(egeExpr.length, egeExpr.length); }
        });
        exprIn.addEventListener('keydown', e => e.stopPropagation());

        contentEl.querySelectorAll('[data-ebase]').forEach(btn => {
            btn.addEventListener('click', () => {
                egeBase = Number(btn.dataset.ebase);
                renderEge14Tab();
            });
        });

        const baseIn = contentEl.querySelector('[data-el="egeBaseIn"]');
        baseIn.addEventListener('input', () => {
            const v = parseInt(baseIn.value, 10);
            if (Number.isInteger(v) && v >= 2 && v <= 36) {
                egeBase = v;
                renderEge14Tab();
            }
        });
        baseIn.addEventListener('keydown', e => e.stopPropagation());

        const insBtn = contentEl.querySelector('[data-act="insert-ege"]');
        if (insBtn) {
            insBtn.addEventListener('click', () => {
                if (!stats) return;
                const countsLine = sortedCounts.map(([d, c]) => `«${d}»: ${c}`).join(', ');
                const lines = [
                    `${egeExpr} (основание ${egeBase})`,
                    outStr.length <= 52 ? `Запись: ${outStr}` : `Длина записи: ${stats.length} разр.`,
                    `Цифры: ${countsLine} (сумма = ${stats.digitSum})`,
                ];
                insertTextToBoard(canvasState, lines);
            });
        }
    }

    function renderBitwiseTab() {
        let aVal = 0n, bVal = 0n, resVal = 0n, errMsg = '';
        try {
            aVal = evalBigIntExpr(bitA) ?? 0n;
            bVal = evalBigIntExpr(bitB) ?? 0n;
            if (bitOp === 'AND') resVal = aVal & bVal;
            else if (bitOp === 'OR') resVal = aVal | bVal;
            else if (bitOp === 'XOR') resVal = aVal ^ bVal;
            else if (bitOp === 'SHL') {
                if (bVal < 0n || bVal > 256n) throw new Error('Сдвиг от 0 до 256');
                resVal = aVal << bVal;
            } else if (bitOp === 'SHR') {
                if (bVal < 0n || bVal > 256n) throw new Error('Сдвиг от 0 до 256');
                resVal = aVal >> bVal;
            }
        } catch (err) {
            errMsg = err.message;
        }

        const aBin = bigIntToBase(aVal < 0n ? -aVal : aVal, 2);
        const bBin = bigIntToBase(bVal < 0n ? -bVal : bVal, 2);
        const rBin = bigIntToBase(resVal < 0n ? -resVal : resVal, 2);
        const width = Math.max(8, aBin.length, bBin.length, rBin.length);
        const padBin = (s) => s.padStart(width, '0');
        const opSym = { AND: '&', OR: '|', XOR: '^', SHL: '<<', SHR: '>>' }[bitOp] || '&';

        contentEl.innerHTML = `
            <div class="lt-bit-inputs">
                <input type="text" class="lt-radix-in" data-el="bitA" value="${bitA}" placeholder="A (напр. 42 или 0b1010)">
                <input type="text" class="lt-radix-in" data-el="bitB" value="${bitB}" placeholder="B">
            </div>
            <div class="lt-ege-bases">
                ${['AND', 'OR', 'XOR', 'SHL', 'SHR'].map(op => `<button type="button" class="lt-chip ${bitOp === op ? 'active' : ''}" data-bop="${op}">${op}</button>`).join('')}
            </div>
            ${errMsg ? `<div class="lt-radix-err">${errMsg}</div>` : `
                <div class="lt-bit-table">
                    <div><span>A:</span><code>${padBin(aBin)}</code><small>${aVal}</small></div>
                    <div><span>${opSym} B:</span><code>${padBin(bBin)}</code><small>${bVal}</small></div>
                    <div class="is-res"><span>=</span><code>${padBin(rBin)}</code><small>${resVal}</small></div>
                </div>
            `}
            <div class="lt-radix-actions">
                <button type="button" class="lt-btn-primary" data-act="insert-bit" ${errMsg ? 'disabled' : ''}>На доску</button>
            </div>
        `;

        const inA = contentEl.querySelector('[data-el="bitA"]');
        const inB = contentEl.querySelector('[data-el="bitB"]');
        inA.addEventListener('input', () => { bitA = inA.value; renderBitwiseTab(); contentEl.querySelector('[data-el="bitA"]')?.focus(); });
        inB.addEventListener('input', () => { bitB = inB.value; renderBitwiseTab(); contentEl.querySelector('[data-el="bitB"]')?.focus(); });
        [inA, inB].forEach(el => el.addEventListener('keydown', e => e.stopPropagation()));

        contentEl.querySelectorAll('[data-bop]').forEach(btn => {
            btn.addEventListener('click', () => { bitOp = btn.dataset.bop; renderBitwiseTab(); });
        });
        contentEl.querySelector('[data-act="insert-bit"]')?.addEventListener('click', () => {
            insertTextToBoard(canvasState, [
                `${aVal} ${opSym} ${bVal} = ${resVal}`,
                `BIN: ${padBin(aBin)} ${opSym} ${padBin(bBin)} = ${padBin(rBin)}`,
            ]);
        });
    }

    function renderActive() {
        widget.querySelectorAll('[data-rtab]').forEach(b => b.classList.toggle('active', b.dataset.rtab === tab));
        if (tab === 'convert') renderConvertTab();
        else if (tab === 'ege14') renderEge14Tab();
        else renderBitwiseTab();
    }

    widget.querySelectorAll('[data-rtab]').forEach(btn => {
        btn.addEventListener('click', () => { tab = btn.dataset.rtab; renderActive(); });
    });

    widget.querySelector('[data-act="close"]').addEventListener('click', () => {
        widget.remove();
        radixEl = null;
    });

    renderActive();
}
// --- END OF FILE js/radixConverter.js ---
