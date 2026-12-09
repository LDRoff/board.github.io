// --- START OF FILE js/examReference.js ---
// Официальные справочные материалы ОГЭ / ЕГЭ (ФИПИ) + учебные карточки для подготовки:
// Математика (с чертежами и настоящими формулами!), Физика, Химия (включая интерактивный ряд напряжений),
// Русский язык (орфоэпический словник и паронимы ФИПИ, орфография, пунктуация) и Информатика.
// Все карточки доски (type: 'refCard') хранят чистый JSON — готовы к P2P-синхронизации.

import { cloneLayersForAction } from './utils.js?v=1.4.19';

// ============================================================================
// 1. РЯД НАПРЯЖЕНИЙ МЕТАЛЛОВ (ФИПИ — ХИМИЯ ОГЭ / ЕГЭ)
// ============================================================================
export const ACTIVITY_SERIES_METALS = [
    { sym: 'Li', name: 'Литий',    zone: 'active', note: 'Активный металл: бурно реагирует с водой (→ LiOH + H₂↑) и кислотами' },
    { sym: 'K',  name: 'Калий',    zone: 'active', note: 'Активный металл: реагирует с водой со взрывом (→ KOH + H₂↑)' },
    { sym: 'Ba', name: 'Барий',    zone: 'active', note: 'Щелочноземельный: реагирует с водой при н.у. (→ Ba(OH)₂ + H₂↑)' },
    { sym: 'Sr', name: 'Стронций', zone: 'active', note: 'Щелочноземельный: реагирует с водой (→ Sr(OH)₂ + H₂↑)' },
    { sym: 'Ca', name: 'Кальций',  zone: 'active', note: 'Активный металл: реагирует с водой (→ Ca(OH)₂ + H₂↑)' },
    { sym: 'Na', name: 'Натрий',   zone: 'active', note: 'Активный металл: бегает по воде (→ NaOH + H₂↑)' },
    { sym: 'Mg', name: 'Магний',   zone: 'mid',    note: 'Реагирует с горячей водой и вытесняет H₂ из кислот' },
    { sym: 'Al', name: 'Алюминий', zone: 'mid',    note: 'Амфотерный металл: растворяется в кислотах и щелочах; оксидная плёнка' },
    { sym: 'Mn', name: 'Марганец', zone: 'mid',    note: 'Средней активности: вытесняет H₂ из HCl и разб. H₂SO₄' },
    { sym: 'Zn', name: 'Цинк',     zone: 'mid',    note: 'Амфотерный металл: реагирует с кислотами (→ H₂↑) и щелочами' },
    { sym: 'Cr', name: 'Хром',     zone: 'mid',    note: 'Средней активности: пассивируется конц. HNO₃/H₂SO₄ на холоду' },
    { sym: 'Fe', name: 'Железо',   zone: 'mid',    note: 'С HCl/разб. H₂SO₄ → Fe²⁺ + H₂↑; пассивируется конц. HNO₃/H₂SO₄' },
    { sym: 'Ni', name: 'Никель',   zone: 'mid',    note: 'Средней активности: вытесняет H₂ из разбавленных кислот' },
    { sym: 'Sn', name: 'Олово',    zone: 'mid',    note: 'Медленно вытесняет H₂ из разбавленных кислот' },
    { sym: 'Pb', name: 'Свинец',   zone: 'mid',    note: 'Стоит прямо перед H₂: с HCl/H₂SO₄ покрывается нерастворимой плёнкой' },
    { sym: 'H₂', name: 'Водород',  zone: 'h2',     note: 'Граница: металлы ЛЕВЕЕ вытесняют H₂ из разб. кислот, ПРАВЕЕ — нет!' },
    { sym: 'Cu', name: 'Медь',     zone: 'noble',  note: 'После H₂: НЕ реагирует с HCl и разб. H₂SO₄; только с HNO₃ и конц. H₂SO₄' },
    { sym: 'Hg', name: 'Ртуть',    zone: 'noble',  note: 'Жидкий металл после H₂: реагирует с кислотами-окислителями' },
    { sym: 'Ag', name: 'Серебро',  zone: 'noble',  note: 'Благородный металл: реагирует с HNO₃ и конц. H₂SO₄ при нагревании' },
    { sym: 'Pt', name: 'Платина',  zone: 'noble',  note: 'Благородный металл: растворяется только в «царской водке»' },
    { sym: 'Au', name: 'Золото',   zone: 'noble',  note: 'Самый малоактивный металл: растворяется в «царской водке» (3HCl+HNO₃)' },
];

// ============================================================================
// 2. ПРЕДМЕТЫ И ЭКЗАМЕНЫ (ОГЭ / ЕГЭ)
// ============================================================================
export const EXAM_SUBJECTS = [
    {
        id: 'math',
        name: 'Математика',
        exams: [
            { id: 'oge', name: 'ОГЭ (ФИПИ)' },
            { id: 'ege_base', name: 'ЕГЭ База (ФИПИ)' },
            { id: 'ege_prof', name: 'ЕГЭ Профиль (ФИПИ)' },
        ],
    },
    {
        id: 'phys',
        name: 'Физика',
        exams: [
            { id: 'oge', name: 'ОГЭ (ФИПИ)' },
            { id: 'ege', name: 'ЕГЭ (ФИПИ)' },
        ],
    },
    {
        id: 'chem',
        name: 'Химия',
        exams: [
            { id: 'oge', name: 'ОГЭ (ФИПИ)' },
            { id: 'ege', name: 'ЕГЭ (ФИПИ)' },
        ],
    },
    {
        id: 'rus',
        name: 'Русский язык',
        exams: [
            { id: 'oge', name: 'ОГЭ' },
            { id: 'ege', name: 'ЕГЭ (ФИПИ)' },
        ],
    },
    {
        id: 'inf',
        name: 'Информатика',
        exams: [
            { id: 'oge', name: 'ОГЭ' },
            { id: 'ege', name: 'ЕГЭ' },
        ],
    },
];

// ============================================================================
// 3. ПАРСЕР «НАСТОЯЩИХ» ШКОЛЬНЫХ ФОРМУЛ (ДРОБИ, КОРНИ, СТЕПЕНИ, ИНДЕКСЫ)
// Поддерживает чистый мини-LaTeX: \frac{a}{b}, \sqrt{x}, x^{2}, a_{1}, \cdot, \pm, \pi, \alpha...
// Рендерится И в HTML (модалка), И напрямую в векторный Canvas (карточка на доске)!
// ============================================================================
const MATH_SYMBOLS = {
    cdot: '·', pm: '±', mp: '∓', times: '×',
    le: '≤', ge: '≥', ne: '≠', approx: '≈', equiv: '≡',
    pi: 'π', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ',
    rho: 'ρ', lambda: 'λ', omega: 'ω', mu: 'μ', eps: 'ε', phi: 'φ',
    deg: '°', to: '→', imp: '→', iff: '↔',
    land: '∧', lor: '∨', neg: '¬',
    par: '∥', perp: '⊥', ang: '∠', tri: '△', infty: '∞',
    left: '', right: '',
};

function readBraceGroup(src, startIdx) {
    if (src[startIdx] !== '{') {
        return { text: src[startIdx] || '', next: Math.min(src.length, startIdx + 1) };
    }
    let depth = 0;
    let i = startIdx;
    for (; i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}') {
            depth--;
            if (depth === 0) {
                return { text: src.slice(startIdx + 1, i), next: i + 1 };
            }
        }
    }
    return { text: src.slice(startIdx + 1), next: src.length };
}

function parseMathNodes(src) {
    const nodes = [];
    let i = 0;
    let buf = '';
    const flush = () => {
        if (buf) {
            nodes.push({ t: 'txt', v: buf });
            buf = '';
        }
    };

    while (i < src.length) {
        const ch = src[i];
        if (ch === '\\') {
            if (src[i + 1] === ',') {
                buf += '\u2009';
                i += 2;
                continue;
            }
            let j = i + 1;
            while (j < src.length && /[a-zA-Z]/.test(src[j])) j++;
            const cmd = src.slice(i + 1, j);
            if (cmd === 'frac') {
                flush();
                const g1 = readBraceGroup(src, j);
                const g2 = readBraceGroup(src, g1.next);
                nodes.push({ t: 'frac', num: parseMathNodes(g1.text), den: parseMathNodes(g2.text) });
                i = g2.next;
                continue;
            }
            if (cmd === 'sqrt') {
                flush();
                const g = readBraceGroup(src, j);
                nodes.push({ t: 'sqrt', body: parseMathNodes(g.text) });
                i = g.next;
                continue;
            }
            if (cmd === 'text') {
                flush();
                const g = readBraceGroup(src, j);
                nodes.push({ t: 'txt', v: g.text, plain: true });
                i = g.next;
                continue;
            }
            if (Object.prototype.hasOwnProperty.call(MATH_SYMBOLS, cmd)) {
                buf += MATH_SYMBOLS[cmd];
                i = j;
                continue;
            }
            buf += cmd || '\\';
            i = j;
            continue;
        }
        if (ch === '^' || ch === '_') {
            flush();
            const g = readBraceGroup(src, i + 1);
            const last = nodes[nodes.length - 1];
            // Объединяем одновременный верхний и нижний индекс у одного основания, если нужно
            nodes.push({ t: ch === '^' ? 'sup' : 'sub', body: parseMathNodes(g.text) });
            i = g.next;
            continue;
        }
        buf += ch;
        i++;
    }
    flush();
    return nodes;
}

function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function mathNodesToHtml(nodes) {
    return nodes.map(n => {
        if (n.t === 'txt') return escHtml(n.v);
        if (n.t === 'sup') return `<sup class="rm-sup">${mathNodesToHtml(n.body)}</sup>`;
        if (n.t === 'sub') return `<sub class="rm-sub">${mathNodesToHtml(n.body)}</sub>`;
        if (n.t === 'frac') {
            return `<span class="rm-frac"><span class="rm-num">${mathNodesToHtml(n.num)}</span><span class="rm-den">${mathNodesToHtml(n.den)}</span></span>`;
        }
        if (n.t === 'sqrt') {
            return `<span class="rm-sqrt"><span class="rm-rad">√</span><span class="rm-radbody">${mathNodesToHtml(n.body)}</span></span>`;
        }
        return '';
    }).join('');
}

export function renderRichMathHtml(expr) {
    const s = String(expr || '');
    // Если это обычная русская фраза без спец-команд — просто экранируем и выделяем ударные гласные, если есть
    if (!/[\\^_]/.test(s)) {
        return escHtml(s);
    }
    return `<span class="rm-expr">${mathNodesToHtml(parseMathNodes(s))}</span>`;
}

// ============================================================================
// 4. ВЕКТОРНЫЙ РЕНДЕР ФОРМУЛ НА CANVAS (НАСТОЯЩИЕ ДРОБИ И КОРНИ НА ДОСКЕ!)
// ============================================================================
function measureMathNodesCanvas(ctx, nodes, fontSize, fontWeight = '600') {
    let w = 0;
    let ascent = fontSize * 0.78;
    let descent = fontSize * 0.28;

    for (const n of nodes) {
        if (n.t === 'txt') {
            ctx.font = `${fontWeight} ${fontSize}px "Inter", "Segoe UI", sans-serif`;
            w += ctx.measureText(n.v).width;
        } else if (n.t === 'sup') {
            const m = measureMathNodesCanvas(ctx, n.body, fontSize * 0.68, fontWeight);
            w += m.w + 0.5;
            ascent = Math.max(ascent, fontSize * 0.42 + m.ascent);
        } else if (n.t === 'sub') {
            const m = measureMathNodesCanvas(ctx, n.body, fontSize * 0.68, fontWeight);
            w += m.w + 0.5;
            descent = Math.max(descent, fontSize * 0.22 + m.descent);
        } else if (n.t === 'frac') {
            const fs = Math.max(8.5, fontSize * 0.8);
            const m1 = measureMathNodesCanvas(ctx, n.num, fs, fontWeight);
            const m2 = measureMathNodesCanvas(ctx, n.den, fs, fontWeight);
            const fw = Math.max(m1.w, m2.w) + 6;
            w += fw + 3;
            ascent = Math.max(ascent, m1.ascent + m1.descent + 4.5);
            descent = Math.max(descent, m2.ascent + m2.descent + 1.5);
        } else if (n.t === 'sqrt') {
            const m = measureMathNodesCanvas(ctx, n.body, fontSize * 0.94, fontWeight);
            const radW = fontSize * 0.62;
            w += radW + m.w + 3;
            ascent = Math.max(ascent, m.ascent + 3.5);
            descent = Math.max(descent, m.descent);
        }
    }
    return { w, ascent, descent };
}

function drawMathNodesCanvas(ctx, nodes, x, baselineY, fontSize, color, fontWeight = '600') {
    let cx = x;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    for (const n of nodes) {
        if (n.t === 'txt') {
            ctx.font = `${fontWeight} ${fontSize}px "Inter", "Segoe UI", sans-serif`;
            ctx.fillText(n.v, cx, baselineY);
            cx += ctx.measureText(n.v).width;
        } else if (n.t === 'sup') {
            const fs = fontSize * 0.68;
            const m = measureMathNodesCanvas(ctx, n.body, fs, fontWeight);
            drawMathNodesCanvas(ctx, n.body, cx, baselineY - fontSize * 0.42, fs, color, fontWeight);
            cx += m.w + 0.5;
        } else if (n.t === 'sub') {
            const fs = fontSize * 0.68;
            const m = measureMathNodesCanvas(ctx, n.body, fs, fontWeight);
            drawMathNodesCanvas(ctx, n.body, cx, baselineY + fontSize * 0.24, fs, color, fontWeight);
            cx += m.w + 0.5;
        } else if (n.t === 'frac') {
            const fs = Math.max(8.5, fontSize * 0.8);
            const m1 = measureMathNodesCanvas(ctx, n.num, fs, fontWeight);
            const m2 = measureMathNodesCanvas(ctx, n.den, fs, fontWeight);
            const fw = Math.max(m1.w, m2.w) + 6;
            const barY = baselineY - fontSize * 0.32;
            // Числитель
            drawMathNodesCanvas(ctx, n.num, cx + (fw - m1.w) / 2, barY - m1.descent - 2.5, fs, color, fontWeight);
            // Горизонтальная дробная черта
            ctx.fillStyle = color;
            ctx.fillRect(cx + 1.5, barY, fw - 3, 1.35);
            // Знаменатель
            drawMathNodesCanvas(ctx, n.den, cx + (fw - m2.w) / 2, barY + m2.ascent + 3.2, fs, color, fontWeight);
            cx += fw + 3;
        } else if (n.t === 'sqrt') {
            const fs = fontSize * 0.94;
            const m = measureMathNodesCanvas(ctx, n.body, fs, fontWeight);
            const radW = fontSize * 0.62;
            const topY = baselineY - m.ascent - 2.5;
            const botY = baselineY + 1;
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.35;
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(cx + 0.5, baselineY - fontSize * 0.32);
            ctx.lineTo(cx + radW * 0.34, baselineY - fontSize * 0.38);
            ctx.lineTo(cx + radW * 0.58, botY);
            ctx.lineTo(cx + radW, topY);
            ctx.lineTo(cx + radW + m.w + 2, topY);
            ctx.stroke();
            ctx.restore();
            drawMathNodesCanvas(ctx, n.body, cx + radW + 1, baselineY, fs, color, fontWeight);
            cx += radW + m.w + 3;
        }
    }
    return cx;
}

// ============================================================================
// 5. ВЕКТОРНЫЕ ЧЕРТЕЖИ ФИПИ (SVG для модалки + Canvas для доски!)
// ============================================================================
const GEOM_DIAGRAMS_SVG = {
    triangle: `
        <svg viewBox="0 0 210 112" class="lt-geom-svg">
            <polygon points="22,94 186,94 128,18" fill="rgba(99,102,241,0.08)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
            <line x1="128" y1="18" x2="128" y2="94" stroke="#6366f1" stroke-width="1.7" stroke-dasharray="4 3"/>
            <polyline points="128,84 138,84 138,94" fill="none" stroke="#6366f1" stroke-width="1.5"/>
            <line x1="75" y1="56" x2="157" y2="56" stroke="#10b981" stroke-width="1.7"/>
            <circle cx="75" cy="56" r="2.5" fill="#10b981"/><circle cx="157" cy="56" r="2.5" fill="#10b981"/>
            <path d="M 38,94 A 18,18 0 0 0 33,81" fill="none" stroke="#f59e0b" stroke-width="1.6"/>
            <text x="12" y="102" font-size="11" font-weight="700" fill="currentColor">A</text>
            <text x="125" y="13" font-size="11" font-weight="700" fill="currentColor">B</text>
            <text x="190" y="102" font-size="11" font-weight="700" fill="currentColor">C</text>
            <text x="102" y="107" font-size="11.5" font-style="italic" font-weight="700" fill="currentColor">a</text>
            <text x="64" y="47" font-size="11" font-style="italic" font-weight="700" fill="currentColor">b</text>
            <text x="133" y="68" font-size="11.5" font-style="italic" font-weight="700" fill="#6366f1">h</text>
            <text x="41" y="88" font-size="10.5" font-style="italic" font-weight="700" fill="#d97706">γ</text>
            <text x="86" y="52" font-size="9.5" font-weight="700" fill="#059669">MN = ½AC</text>
        </svg>`,
    right_triangle: `
        <svg viewBox="0 0 210 112" class="lt-geom-svg">
            <polygon points="34,94 172,94 34,20" fill="rgba(99,102,241,0.08)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
            <polyline points="34,82 46,82 46,94" fill="none" stroke="#6366f1" stroke-width="1.7"/>
            <path d="M 148,94 A 24,24 0 0 1 152,83" fill="none" stroke="#f59e0b" stroke-width="1.8"/>
            <text x="20" y="103" font-size="11" font-weight="700" fill="currentColor">C</text>
            <text x="22" y="18" font-size="11" font-weight="700" fill="currentColor">A</text>
            <text x="176" y="103" font-size="11" font-weight="700" fill="currentColor">B</text>
            <text x="18" y="61" font-size="12" font-style="italic" font-weight="700" fill="#6366f1">a</text>
            <text x="99" y="108" font-size="12" font-style="italic" font-weight="700" fill="#10b981">b</text>
            <text x="108" y="51" font-size="12" font-style="italic" font-weight="700" fill="currentColor">c</text>
            <text x="135" y="88" font-size="11.5" font-style="italic" font-weight="700" fill="#d97706">α</text>
        </svg>`,
    parallelogram: `
        <svg viewBox="0 0 240 108" class="lt-geom-svg">
            <!-- Параллелограмм -->
            <polygon points="14,90 98,90 120,24 36,24" fill="rgba(99,102,241,0.08)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
            <line x1="36" y1="24" x2="36" y2="90" stroke="#6366f1" stroke-width="1.6" stroke-dasharray="4 3"/>
            <polyline points="36,81 45,81 45,90" fill="none" stroke="#6366f1" stroke-width="1.4"/>
            <path d="M 28,90 A 14,14 0 0 0 19,77" fill="none" stroke="#f59e0b" stroke-width="1.6"/>
            <text x="55" y="103" font-size="11.5" font-style="italic" font-weight="700" fill="currentColor">a</text>
            <text x="13" y="56" font-size="11" font-style="italic" font-weight="700" fill="currentColor">b</text>
            <text x="41" y="60" font-size="11.5" font-style="italic" font-weight="700" fill="#6366f1">h</text>
            <text x="27" y="83" font-size="10" font-style="italic" font-weight="700" fill="#d97706">γ</text>
            <!-- Ромб -->
            <polygon points="184,18 228,57 184,96 140,57" fill="rgba(16,185,129,0.08)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
            <line x1="184" y1="18" x2="184" y2="96" stroke="#10b981" stroke-width="1.5" stroke-dasharray="4 3"/>
            <line x1="140" y1="57" x2="228" y2="57" stroke="#10b981" stroke-width="1.5" stroke-dasharray="4 3"/>
            <polyline points="184,49 192,49 192,57" fill="none" stroke="#10b981" stroke-width="1.3"/>
            <text x="188" y="38" font-size="10.5" font-style="italic" font-weight="700" fill="#059669">d₁</text>
            <text x="206" y="53" font-size="10.5" font-style="italic" font-weight="700" fill="#059669">d₂</text>
        </svg>`,
    trapezoid: `
        <svg viewBox="0 0 220 108" class="lt-geom-svg">
            <polygon points="22,92 198,92 162,22 60,22" fill="rgba(99,102,241,0.08)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
            <line x1="60" y1="22" x2="60" y2="92" stroke="#6366f1" stroke-width="1.6" stroke-dasharray="4 3"/>
            <polyline points="60,83 69,83 69,92" fill="none" stroke="#6366f1" stroke-width="1.4"/>
            <line x1="41" y1="57" x2="180" y2="57" stroke="#10b981" stroke-width="1.8"/>
            <circle cx="41" cy="57" r="2.6" fill="#10b981"/><circle cx="180" cy="57" r="2.6" fill="#10b981"/>
            <text x="108" y="16" font-size="11.5" font-style="italic" font-weight="700" fill="currentColor">b</text>
            <text x="108" y="105" font-size="11.5" font-style="italic" font-weight="700" fill="currentColor">a</text>
            <text x="65" y="45" font-size="11.5" font-style="italic" font-weight="700" fill="#6366f1">h</text>
            <text x="115" y="53" font-size="11" font-style="italic" font-weight="700" fill="#059669">m</text>
        </svg>`,
    circle: `
        <svg viewBox="0 0 220 112" class="lt-geom-svg">
            <circle cx="72" cy="56" r="42" fill="rgba(99,102,241,0.07)" stroke="currentColor" stroke-width="2"/>
            <circle cx="72" cy="56" r="2.5" fill="currentColor"/>
            <line x1="72" y1="56" x2="108" y2="35" stroke="#6366f1" stroke-width="1.8"/>
            <line x1="72" y1="56" x2="108" y2="77" stroke="#6366f1" stroke-width="1.8"/>
            <polyline points="108,35 32,46 108,77" fill="none" stroke="#10b981" stroke-width="1.6"/>
            <text x="62" y="54" font-size="10.5" font-weight="700" fill="currentColor">O</text>
            <text x="87" y="41" font-size="10.5" font-style="italic" font-weight="700" fill="#6366f1">R</text>
            <text x="77" y="61" font-size="10" font-weight="700" fill="#6366f1">2α</text>
            <text x="41" y="51" font-size="10" font-weight="700" fill="#059669">α</text>
            <!-- Касательная -->
            <circle cx="168" cy="56" r="32" fill="rgba(245,158,11,0.07)" stroke="currentColor" stroke-width="1.8"/>
            <circle cx="168" cy="56" r="2.2" fill="currentColor"/>
            <line x1="168" y1="56" x2="168" y2="88" stroke="#f59e0b" stroke-width="1.7"/>
            <line x1="132" y1="88" x2="206" y2="88" stroke="#f59e0b" stroke-width="1.8"/>
            <polyline points="168,80 176,80 176,88" fill="none" stroke="#f59e0b" stroke-width="1.4"/>
            <text x="173" y="74" font-size="10" font-style="italic" font-weight="700" fill="#d97706">r</text>
        </svg>`,
    prism_pyramid: `
        <svg viewBox="0 0 240 112" class="lt-geom-svg">
            <!-- Призма -->
            <polygon points="18,92 84,92 102,74 36,74" fill="rgba(99,102,241,0.12)" stroke="currentColor" stroke-width="1.6"/>
            <polygon points="18,32 84,32 102,14 36,14" fill="rgba(99,102,241,0.06)" stroke="currentColor" stroke-width="1.8"/>
            <line x1="18" y1="32" x2="18" y2="92" stroke="currentColor" stroke-width="1.8"/>
            <line x1="84" y1="32" x2="84" y2="92" stroke="currentColor" stroke-width="1.8"/>
            <line x1="102" y1="14" x2="102" y2="74" stroke="currentColor" stroke-width="1.8"/>
            <line x1="36" y1="14" x2="36" y2="74" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 3"/>
            <text x="90" y="62" font-size="11" font-style="italic" font-weight="700" fill="#6366f1">h</text>
            <text x="42" y="106" font-size="10" font-weight="700" fill="currentColor">Призма</text>
            <!-- Пирамида -->
            <polygon points="134,92 204,92 222,74 152,74" fill="rgba(16,185,129,0.12)" stroke="currentColor" stroke-width="1.5"/>
            <line x1="178" y1="16" x2="134" y2="92" stroke="currentColor" stroke-width="1.8"/>
            <line x1="178" y1="16" x2="204" y2="92" stroke="currentColor" stroke-width="1.8"/>
            <line x1="178" y1="16" x2="222" y2="74" stroke="currentColor" stroke-width="1.8"/>
            <line x1="178" y1="16" x2="152" y2="74" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 3"/>
            <line x1="178" y1="16" x2="178" y2="83" stroke="#10b981" stroke-width="1.7" stroke-dasharray="4 2"/>
            <polyline points="178,76 185,76 185,83" fill="none" stroke="#10b981" stroke-width="1.3"/>
            <text x="182" y="58" font-size="11" font-style="italic" font-weight="700" fill="#059669">h</text>
            <text x="155" y="106" font-size="10" font-weight="700" fill="currentColor">Пирамида</text>
        </svg>`,
    cyl_cone_sphere: `
        <svg viewBox="0 0 250 112" class="lt-geom-svg">
            <!-- Цилиндр -->
            <ellipse cx="42" cy="26" rx="24" ry="8" fill="rgba(99,102,241,0.08)" stroke="currentColor" stroke-width="1.7"/>
            <path d="M 18,26 L 18,84 A 24,8 0 0 0 66,84 L 66,26" fill="rgba(99,102,241,0.06)" stroke="currentColor" stroke-width="1.7"/>
            <path d="M 18,84 A 24,8 0 0 1 66,84" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 3"/>
            <line x1="42" y1="26" x2="42" y2="84" stroke="#6366f1" stroke-width="1.4" stroke-dasharray="3 2"/>
            <line x1="42" y1="84" x2="66" y2="84" stroke="#6366f1" stroke-width="1.5"/>
            <text x="45" y="58" font-size="10" font-style="italic" font-weight="700" fill="#6366f1">h</text>
            <text x="51" y="81" font-size="9.5" font-style="italic" font-weight="700" fill="#6366f1">R</text>
            <!-- Конус -->
            <ellipse cx="122" cy="84" rx="25" ry="8" fill="rgba(16,185,129,0.08)" stroke="currentColor" stroke-width="1.5"/>
            <line x1="122" y1="20" x2="97" y2="84" stroke="currentColor" stroke-width="1.8"/>
            <line x1="122" y1="20" x2="147" y2="84" stroke="currentColor" stroke-width="1.8"/>
            <line x1="122" y1="20" x2="122" y2="84" stroke="#10b981" stroke-width="1.5" stroke-dasharray="3 2"/>
            <line x1="122" y1="84" x2="147" y2="84" stroke="#10b981" stroke-width="1.4"/>
            <text x="125" y="58" font-size="10" font-style="italic" font-weight="700" fill="#059669">h</text>
            <text x="139" y="51" font-size="10" font-style="italic" font-weight="700" fill="currentColor">l</text>
            <text x="131" y="81" font-size="9.5" font-style="italic" font-weight="700" fill="#059669">R</text>
            <!-- Шар -->
            <circle cx="206" cy="56" r="32" fill="rgba(245,158,11,0.08)" stroke="currentColor" stroke-width="1.8"/>
            <ellipse cx="206" cy="56" rx="32" ry="10" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 3"/>
            <circle cx="206" cy="56" r="2.2" fill="#d97706"/>
            <line x1="206" y1="56" x2="233" y2="39" stroke="#d97706" stroke-width="1.7"/>
            <text x="215" y="45" font-size="10.5" font-style="italic" font-weight="700" fill="#d97706">R</text>
        </svg>`,
};

// Кэш растрированных SVG-чертежей для мгновенной и идеально чёткой отрисовки на доске!
const _diagramImgCache = new Map();
function getDiagramImage(diagramKey, dark) {
    if (!diagramKey || !GEOM_DIAGRAMS_SVG[diagramKey]) return null;
    const cacheKey = `${diagramKey}_${dark ? 'd' : 'l'}`;
    if (_diagramImgCache.has(cacheKey)) return _diagramImgCache.get(cacheKey);
    const strokeCol = dark ? '#e2e8f0' : '#1e293b';
    const rawSvg = GEOM_DIAGRAMS_SVG[diagramKey].replace(/currentColor/g, strokeCol);
    const wrapped = rawSvg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(wrapped)}`;
    _diagramImgCache.set(cacheKey, img);
    return img;
}

// ============================================================================
// 6. ПОЛНАЯ БАЗА КАРТОЧЕК СПРАВОЧНЫХ МАТЕРИАЛОВ (ОГЭ / ЕГЭ ФИПИ)
// ============================================================================
export const EXAM_REF_CARDS = [
    // ======================= МАТЕМАТИКА =======================
    {
        id: 'math_quad',
        subject: 'math',
        exams: ['oge', 'ege_base'],
        fipi: true,
        badge: 'Официально в бланке ФИПИ',
        title: 'Квадратное уравнение и парабола',
        rows: [
            ['Уравнение', 'ax^2 + bx + c = 0  (a \\ne 0)'],
            ['Дискриминант', 'D = b^2 - 4ac'],
            ['Формула корней', 'x_{1,2} = \\frac{-b \\pm \\sqrt{D}}{2a}'],
            ['Разложение на множители', 'ax^2 + bx + c = a(x - x_1)(x - x_2)'],
            ['Вершина параболы y = ax²+bx+c', 'x_0 = -\\frac{b}{2a},   y_0 = y(x_0)'],
        ],
    },
    {
        id: 'math_fsu_pow',
        subject: 'math',
        exams: ['oge', 'ege_base'],
        fipi: true,
        badge: 'Официально в бланке ФИПИ',
        title: 'ФСУ, степени и корни',
        rows: [
            ['Квадрат суммы / разности', '(a \\pm b)^2 = a^2 \\pm 2ab + b^2'],
            ['Разность квадратов', 'a^2 - b^2 = (a - b)(a + b)'],
            ['Произведение и частное степеней', 'a^m \\cdot a^n = a^{m+n},   \\frac{a^m}{a^n} = a^{m-n}'],
            ['Степень степени и произведения', '(a^m)^n = a^{mn},   (ab)^n = a^n b^n'],
            ['Отрицательная степень', 'a^{-n} = \\frac{1}{a^n},   a^0 = 1'],
            ['Арифметический корень', '\\sqrt{ab} = \\sqrt{a}\\cdot\\sqrt{b},   \\sqrt{\\frac{a}{b}} = \\frac{\\sqrt{a}}{\\sqrt{b}}'],
            ['Квадрат корня и корень квадрата', '(\\sqrt{a})^2 = a,   \\sqrt{a^2} = |a|'],
        ],
    },
    {
        id: 'math_prog',
        subject: 'math',
        exams: ['oge', 'ege_base'],
        fipi: true,
        badge: 'Официально в бланке ФИПИ',
        title: 'Арифметическая и геометрическая прогрессии',
        rows: [
            ['n-й член арифметической', 'a_n = a_1 + d(n - 1)'],
            ['Сумма n членов арифметической', 'S_n = \\frac{a_1 + a_n}{2} \\cdot n'],
            ['n-й член геометрической', 'b_n = b_1 \\cdot q^{n-1}'],
            ['Сумма n членов геометрической', 'S_n = \\frac{b_1(q^n - 1)}{q - 1}   (q \\ne 1)'],
        ],
    },
    {
        id: 'math_geom_tri',
        subject: 'math',
        exams: ['oge', 'ege_base', 'ege_prof'],
        fipi: true,
        badge: 'ФИПИ ОГЭ / ЕГЭ База (с чертежом)',
        title: 'Треугольник: площади, Пифагор, синусы и косинусы',
        diagram: 'triangle',
        rows: [
            ['Площадь через высоту', 'S = \\frac{1}{2} a h'],
            ['Площадь через две стороны и угол', 'S = \\frac{1}{2} a b \\sin\\gamma'],
            ['Средняя линия MN', 'MN \\par AC,   MN = \\frac{1}{2} AC'],
            ['Теорема синусов', '\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R'],
            ['Теорема косинусов', 'c^2 = a^2 + b^2 - 2ab\\cos C'],
            ['Сумма углов треугольника', '\\ang A + \\ang B + \\ang C = 180\\deg'],
        ],
    },
    {
        id: 'math_geom_right',
        subject: 'math',
        exams: ['oge', 'ege_base', 'ege_prof'],
        fipi: true,
        badge: 'ФИПИ ОГЭ / ЕГЭ База (с чертежом)',
        title: 'Прямоугольный треугольник и таблица sin, cos, tg',
        diagram: 'right_triangle',
        rows: [
            ['Теорема Пифагора', 'a^2 + b^2 = c^2'],
            ['Синус, косинус, тангенс', '\\sin\\alpha = \\frac{a}{c},   \\cos\\alpha = \\frac{b}{c},   \\text{tg}\\alpha = \\frac{a}{b}'],
            ['Угол 30°', '\\sin 30\\deg = \\frac{1}{2},   \\cos 30\\deg = \\frac{\\sqrt{3}}{2},   \\text{tg}30\\deg = \\frac{\\sqrt{3}}{3}'],
            ['Угол 45°', '\\sin 45\\deg = \\frac{\\sqrt{2}}{2},   \\cos 45\\deg = \\frac{\\sqrt{2}}{2},   \\text{tg}45\\deg = 1'],
            ['Угол 60°', '\\sin 60\\deg = \\frac{\\sqrt{3}}{2},   \\cos 60\\deg = \\frac{1}{2},   \\text{tg}60\\deg = \\sqrt{3}'],
        ],
    },
    {
        id: 'math_geom_par',
        subject: 'math',
        exams: ['oge', 'ege_base'],
        fipi: true,
        badge: 'ФИПИ ОГЭ / ЕГЭ База (с чертежом)',
        title: 'Параллелограмм и ромб',
        diagram: 'parallelogram',
        rows: [
            ['Площадь параллелограмма (высота)', 'S = a \\cdot h'],
            ['Площадь параллелограмма (угол)', 'S = a \\cdot b \\cdot \\sin\\gamma'],
            ['Площадь ромба через диагонали', 'S = \\frac{1}{2} d_1 \\cdot d_2'],
            ['Свойство диагоналей ромба', 'd_1 \\perp d_2,  делятся пополам'],
        ],
    },
    {
        id: 'math_geom_trap',
        subject: 'math',
        exams: ['oge', 'ege_base'],
        fipi: true,
        badge: 'ФИПИ ОГЭ / ЕГЭ База (с чертежом)',
        title: 'Трапеция: площадь и средняя линия',
        diagram: 'trapezoid',
        rows: [
            ['Средняя линия трапеции', 'm = \\frac{a + b}{2}'],
            ['Площадь трапеции', 'S = \\frac{a + b}{2} \\cdot h = m \\cdot h'],
            ['Углы при боковой стороне', '\\ang A + \\ang B = 180\\deg'],
        ],
    },
    {
        id: 'math_geom_circle',
        subject: 'math',
        exams: ['oge', 'ege_base', 'ege_prof'],
        fipi: true,
        badge: 'ФИПИ ОГЭ / ЕГЭ База (с чертежом)',
        title: 'Окружность, круг и правильные многоугольники',
        diagram: 'circle',
        rows: [
            ['Длина окружности и площадь круга', 'C = 2\\pi R,   S = \\pi R^2'],
            ['Вписанный и центральный угол', '\\alpha = \\frac{1}{2} \\cdot 2\\alpha  (половина дуги)'],
            ['Касательная к окружности', 'r \\perp касательной в точке касания'],
            ['Прав. треугольник (радиусы)', 'R = \\frac{\\sqrt{3}}{3} a,   r = \\frac{\\sqrt{3}}{6} a'],
            ['Сумма углов n-угольника', '180\\deg \\cdot (n - 2)'],
        ],
    },
    {
        id: 'math_logs',
        subject: 'math',
        exams: ['ege_base', 'ege_prof'],
        fipi: true,
        badge: 'ФИПИ ЕГЭ База (Профиль — выучить)',
        title: 'Логарифмы: определение и свойства',
        rows: [
            ['Основное тождество', 'a^{\\log_a b} = b   (a>0, a\\ne 1, b>0)'],
            ['Логарифм произведения', '\\log_a(bc) = \\log_a b + \\log_a c'],
            ['Логарифм частного', '\\log_a\\frac{b}{c} = \\log_a b - \\log_a c'],
            ['Степень внутри / основания', '\\log_a b^k = k\\log_a b,   \\log_{a^k} b = \\frac{1}{k}\\log_a b'],
            ['Переход к новому основанию', '\\log_a b = \\frac{\\log_c b}{\\log_c a}'],
        ],
    },
    {
        id: 'math_trig_fipi',
        subject: 'math',
        exams: ['ege_prof', 'ege_base'],
        fipi: true,
        badge: 'Официально в бланке ЕГЭ Профиль и База',
        title: 'Тригонометрия (официальные 5 формул ФИПИ)',
        rows: [
            ['Основное тождество', '\\sin^2\\alpha + \\cos^2\\alpha = 1'],
            ['Синус двойного угла', '\\sin 2\\alpha = 2\\sin\\alpha\\cos\\alpha'],
            ['Косинус двойного угла', '\\cos 2\\alpha = \\cos^2\\alpha - \\sin^2\\alpha'],
            ['Синус суммы', '\\sin(\\alpha + \\beta) = \\sin\\alpha\\cos\\beta + \\cos\\alpha\\sin\\beta'],
            ['Косинус суммы', '\\cos(\\alpha + \\beta) = \\cos\\alpha\\cos\\beta - \\sin\\alpha\\sin\\beta'],
        ],
    },
    {
        id: 'math_deriv',
        subject: 'math',
        exams: ['ege_base', 'ege_prof'],
        fipi: true,
        badge: 'ФИПИ ЕГЭ База (Профиль — выучить)',
        title: 'Таблица производных и касательная',
        rows: [
            ['Степенная функция', '(x^n)\' = n x^{n-1},   (\\sqrt{x})\' = \\frac{1}{2\\sqrt{x}}'],
            ['Показательная и логарифм', '(e^x)\' = e^x,   (a^x)\' = a^x \\ln a,   (\\ln x)\' = \\frac{1}{x}'],
            ['Тригонометрия', '(\\sin x)\' = \\cos x,   (\\cos x)\' = -\\sin x'],
            ['Произведение и частное', '(uv)\' = u\'v + uv\',   \\left(\\frac{u}{v}\\right)\' = \\frac{u\'v - uv\'}{v^2}'],
            ['Геометрический смысл', 'f\'(x_0) = k = \\text{tg}\\alpha'],
        ],
    },
    {
        id: 'math_stereo_poly',
        subject: 'math',
        exams: ['ege_base', 'ege_prof'],
        fipi: true,
        badge: 'ФИПИ ЕГЭ База (с чертежом)',
        title: 'Стереометрия: Призма и пирамида',
        diagram: 'prism_pyramid',
        rows: [
            ['Объём призмы', 'V = S_{\\text{осн}} \\cdot h'],
            ['Боковая поверхность прямой призмы', 'S_{\\text{бок}} = P_{\\text{осн}} \\cdot h'],
            ['Объём пирамиды', 'V = \\frac{1}{3} S_{\\text{осн}} \\cdot h'],
            ['Бок. пов. прав. пирамиды (апофема l)', 'S_{\\text{бок}} = \\frac{1}{2} P_{\\text{осн}} \\cdot l'],
        ],
    },
    {
        id: 'math_stereo_round',
        subject: 'math',
        exams: ['ege_base', 'ege_prof'],
        fipi: true,
        badge: 'ФИПИ ЕГЭ База (с чертежом)',
        title: 'Стереометрия: Цилиндр, конус и шар',
        diagram: 'cyl_cone_sphere',
        rows: [
            ['Цилиндр: объём и бок. пов.', 'V = \\pi R^2 h,   S_{\\text{бок}} = 2\\pi R h'],
            ['Конус: объём и бок. пов.', 'V = \\frac{1}{3}\\pi R^2 h,   S_{\\text{бок}} = \\pi R l'],
            ['Шар: объём', 'V = \\frac{4}{3}\\pi R^3'],
            ['Сфера: площадь поверхности', 'S = 4\\pi R^2'],
        ],
    },

    // ======================= ФИЗИКА =======================
    {
        id: 'phys_prefixes',
        subject: 'phys',
        exams: ['oge', 'ege'],
        fipi: true,
        badge: 'Официально в бланке ФИПИ',
        title: 'Десятичные приставки СИ',
        rows: [
            ['гига (Г, G)  /  мега (М, M)', '10^9   /   10^6'],
            ['кило (к, k)  /  гекто (г, h)', '10^3   /   10^2'],
            ['деци (д, d)  /  санти (с, c)', '10^{-1}   /   10^{-2}'],
            ['милли (м, m)  /  микро (мк, μ)', '10^{-3}   /   10^{-6}'],
            ['нано (н, n)  /  пико (п, p)', '10^{-9}   /   10^{-12}'],
        ],
    },
    {
        id: 'phys_const',
        subject: 'phys',
        exams: ['oge', 'ege'],
        fipi: true,
        badge: 'Официально в бланке ФИПИ',
        title: 'Фундаментальные физические константы',
        rows: [
            ['Ускорение своб. падения g', '10 м/с^2'],
            ['Гравитационная постоянная G', '6,7 \\cdot 10^{-11} Н\\cdot м^2/кг^2'],
            ['Скорость света в вакууме c', '3 \\cdot 10^8 м/с'],
            ['Универс. газовая постоянная R', '8,31 Дж/(моль\\cdot К)'],
            ['Постоянная Больцмана k', '1,38 \\cdot 10^{-23} Дж/К'],
            ['Число Авогадро N_A', '6 \\cdot 10^{23} моль^{-1}'],
            ['Элементарный заряд e', '1,6 \\cdot 10^{-19} Кл'],
            ['Коэффициент в законе Кулона k', '9 \\cdot 10^9 Н\\cdot м^2/Кл^2'],
            ['Постоянная Планка h', '6,6 \\cdot 10^{-34} Дж\\cdot с'],
            ['Нормальные условия (н.у.)', 'p_0 = 10^5 Па,   T_0 = 273 К (0\\deg С)'],
        ],
    },
    {
        id: 'phys_density',
        subject: 'phys',
        exams: ['oge', 'ege'],
        fipi: true,
        badge: 'Официально в бланке ФИПИ',
        title: 'Плотности веществ (кг/м³)',
        rows: [
            ['Вода / Лёд', '1000   /   900 кг/м^3'],
            ['Спирт / Керосин / Масло подсолн.', '800   /   800   /   900 кг/м^3'],
            ['Бензин / Ртуть', '710   /   13\\,600 кг/м^3'],
            ['Алюминий / Мрамор / Стекло', '2700   /   2700   /   2500 кг/м^3'],
            ['Железо (сталь) / Латунь / Цинк', '7800   /   8500   /   7100 кг/м^3'],
            ['Медь / Серебро / Свинец', '8900   /   10\\,500   /   11\\,300 кг/м^3'],
            ['Пробка / Сосна сухая', '240   /   400 кг/м^3'],
        ],
    },
    {
        id: 'phys_thermal',
        subject: 'phys',
        exams: ['oge', 'ege'],
        fipi: true,
        badge: 'Официально в бланке ФИПИ',
        title: 'Тепловые характеристики веществ (c, λ, L, q)',
        rows: [
            ['Уд. теплоёмкость c: Вода / Лёд', '4200   /   2100 Дж/(кг\\cdot\\deg С)'],
            ['c: Алюминий / Железо / Медь', '920   /   460   /   400 Дж/(кг\\cdot\\deg С)'],
            ['c: Свинец / Спирт / Керосин', '130   /   2400   /   2100 Дж/(кг\\cdot\\deg С)'],
            ['Плавление λ: Лёд / Алюминий / Свинец', '3,3\\cdot 10^5   /   3,9\\cdot 10^5   /   2,5\\cdot 10^4 Дж/кг'],
            ['Парообразование L: Вода / Спирт', '2,3\\cdot 10^6   /   9\\cdot 10^5 Дж/кг'],
            ['Сгорание q: Бензин / Керосин / Спирт', '4,6\\cdot 10^7   /   4,6\\cdot 10^7   /   2,9\\cdot 10^7 Дж/кг'],
            ['t плавл.: Лёд / Олово / Свинец / Железо', '0\\deg   /   232\\deg   /   327\\deg   /   1535\\deg С'],
        ],
    },
    {
        id: 'phys_resist',
        subject: 'phys',
        exams: ['oge'],
        fipi: true,
        badge: 'Официально в бланке ОГЭ ФИПИ',
        title: 'Удельное электрическое сопротивление ρ',
        rows: [
            ['Серебро / Медь', '0,016   /   0,017 Ом\\cdot мм^2/м'],
            ['Алюминий / Железо', '0,028   /   0,10 Ом\\cdot мм^2/м'],
            ['Никелин / Константан', '0,40   /   0,50 Ом\\cdot мм^2/м'],
            ['Нихром / Фехраль', '1,1   /   1,2 Ом\\cdot мм^2/м'],
        ],
    },
    {
        id: 'phys_molar_particles',
        subject: 'phys',
        exams: ['ege'],
        fipi: true,
        badge: 'Официально в бланке ЕГЭ ФИПИ',
        title: 'Молярные массы и элементарные частицы',
        rows: [
            ['Водород H₂ / Гелий He', '2\\cdot 10^{-3}   /   4\\cdot 10^{-3} кг/моль'],
            ['Азот N₂ / Воздух / Кислород O₂', '28   /   29   /   32 \\cdot 10^{-3} кг/моль'],
            ['Вода H₂O / Аргон Ar / CO₂', '18   /   40   /   44 \\cdot 10^{-3} кг/моль'],
            ['Масса электрона m_e', '9,1 \\cdot 10^{-31} кг'],
            ['Масса протона / нейтрона', '1,673 \\cdot 10^{-27}  /  1,675 \\cdot 10^{-27} кг'],
            ['1 а.е.м.  /  1 эВ', '1,66 \\cdot 10^{-27} кг   /   1,6 \\cdot 10^{-19} Дж'],
        ],
    },

    // ======================= ХИМИЯ =======================
    {
        id: 'chem_activity',
        subject: 'chem',
        exams: ['oge', 'ege'],
        fipi: true,
        kind: 'activitySeries',
        badge: 'Официально в бланке ФИПИ',
        title: 'Электрохимический ряд напряжений металлов',
        rows: [],
    },
    {
        id: 'chem_indicators',
        subject: 'chem',
        exams: ['oge', 'ege'],
        fipi: false,
        badge: 'ОГЭ / ЕГЭ — выучить',
        title: 'Цвета индикаторов в разных средах',
        rows: [
            ['Лакмус (кислая / нейтр. / щелочная)', 'Красный  |  Фиолетовый  |  Синий'],
            ['Метилоранж (кисл. / нейтр. / щел.)', 'Красный  |  Оранжевый  |  Жёлтый'],
            ['Фенолфталеин (кисл. / нейтр. / щел.)', 'Бесцветный  |  Бесцветный  |  Малиновый'],
        ],
    },
    {
        id: 'chem_qual',
        subject: 'chem',
        exams: ['oge', 'ege'],
        fipi: false,
        badge: 'ОГЭ №24 / ЕГЭ №24 — выучить',
        title: 'Качественные реакции: цвета осадков и газов',
        rows: [
            ['AgCl ↓  /  AgBr ↓  /  AgI ↓', 'Белый творож.  |  Св.-жёлтый  |  Жёлтый'],
            ['BaSO₄ ↓  /  CaCO₃ ↓  /  BaCO₃ ↓', 'Белые (BaSO_4 не раств. в кислотах!)'],
            ['Cu(OH)₂ ↓  /  CuS ↓', 'Голубой студенистый  |  Чёрный'],
            ['Fe(OH)₂ ↓  /  Fe(OH)₃ ↓', 'Серо-зелёный  |  Бурый'],
            ['Al(OH)₃ ↓  /  Zn(OH)₂ ↓', 'Белые (амфотерны — раств. в NaOH)'],
            ['NH₃ ↑  /  H₂S ↑  /  NO₂ ↑', 'Резкий запах  |  Тухлых яиц  |  Бурый «лисий хвост»'],
        ],
    },
    {
        id: 'chem_trivial',
        subject: 'chem',
        exams: ['oge', 'ege'],
        fipi: false,
        badge: 'ОГЭ / ЕГЭ — частые названия',
        title: 'Тривиальные названия веществ',
        rows: [
            ['Пищевая / кальцинированная сода', 'NaHCO_3   /   Na_2CO_3'],
            ['Едкий натр / Едкое кали', 'NaOH   /   KOH'],
            ['Негашёная / гашёная известь', 'CaO   /   Ca(OH)_2'],
            ['Известняк (мел, мрамор) / Пирит', 'CaCO_3   /   FeS_2'],
            ['Угарный / Углекислый / Веселящий газ', 'CO   /   CO_2   /   N_2O'],
            ['Медный купорос / Поташ / Силан', 'CuSO_4\\cdot 5H_2O   /   K_2CO_3   /   SiH_4'],
        ],
    },

    // ======================= РУССКИЙ ЯЗЫК =======================
    {
        id: 'rus_orthoepy_nouns',
        subject: 'rus',
        exams: ['ege', 'oge'],
        fipi: true,
        badge: 'Словник ФИПИ (ЕГЭ №4)',
        title: 'Ударения ФИПИ: существительные и прилагательные',
        rows: [
            ['Неподвижное ударение на основе', 'бАнты, бОроду, Иксы, крАны, срЕдства, тОрты, шАрфы'],
            ['Частые ловушки (существительные)', 'вероисповЕдание, граждАнство, диспансЕр, договОр, жалюзИ'],
            ['Ещё существительные ФИПИ', 'каталОг, квартАл, кремЕнь, лыжнЯ, мусоропровОд, некролОг'],
            ['Окончания и еда/быт', 'портфЕль, свЁкла, сирОты, столЯр, цемЕнт, щавЕль, экспЕрт'],
            ['Прилагательные ФИПИ', 'кУхонный, мозАичный, оптОвый, прозорлИва, слИвовый'],
        ],
    },
    {
        id: 'rus_orthoepy_verbs',
        subject: 'rus',
        exams: ['ege', 'oge'],
        fipi: true,
        badge: 'Словник ФИПИ (ЕГЭ №4)',
        title: 'Ударения ФИПИ: глаголы, причастия, наречия',
        rows: [
            ['На -ИТЬ (ударение на И)', 'включИт, вручИт, звонИт, кровоточИт, наделИт, облегчИт'],
            ['Прошедшее время ж.р. (на -А)', 'бралА, взялА, гналА, ждалА, звалА, лгалА, прибылА, снялА'],
            ['Исключения ж.р. (НЕ на -А!)', 'клАла, крАла, послАла, слАла, стлАла'],
            ['Глаголы-ловушки', 'баловАть, закУпорить, начАть, откУпорить, плодоносИть, чЕрпать'],
            ['Причастия и наречия', 'зАгнутый, зАнятый, налИвший, понЯвший, дОверху, дОнизу, завИдно'],
        ],
    },
    {
        id: 'rus_paronyms',
        subject: 'rus',
        exams: ['ege'],
        fipi: true,
        badge: 'Словник ФИПИ (ЕГЭ №5)',
        title: 'Частые паронимы ФИПИ',
        rows: [
            ['Адресат / Адресант', 'получатель письма  /  отправитель'],
            ['Надеть / Одеть', 'надеть ЧТО-ТО (пальто)  /  одеть КОГО-ТО (ребёнка)'],
            ['Невежа / Невежда', 'грубый человек  /  необразованный'],
            ['Представить / Предоставить', 'познакомить, вообразить  /  дать возможность, право'],
            ['Гарантийный / Гарантированный', 'талон, ремонт  /  успех, результат'],
            ['Дипломат / Дипломант', 'политик  /  награждённый дипломом конкурса'],
            ['Эффектный / Эффективный', 'впечатляющий на вид  /  дающий результат'],
            ['Гуманный / Гуманитарный', 'человечный  /  относящийся к наукам о человеке'],
        ],
    },
    {
        id: 'rus_roots',
        subject: 'rus',
        exams: ['oge', 'ege'],
        fipi: false,
        badge: 'ОГЭ №6–7 / ЕГЭ №9',
        title: 'Корни с чередованием гласных',
        rows: [
            ['От ударения (без удар. — О / А)', 'гар/гор (О), клан/клон (О), твар/твор (О), зар/зор (А)'],
            ['От суффикса -А- (есть -А- → И)', 'бер/бир, дер/дир, мер/мир, пер/пир, тер/тир, стел/стил, чет/чит'],
            ['Ещё от -А- (есть -А- → А / ИМ)', 'кас/кос, блест/блист, жег/жиг, жа/жим, ня/ним (снять/снимать)'],
            ['От согласной в корне', 'лаг/лож, раст/ращ/рос (искл.: росток, Ростов, отрасль), скак/скоч'],
            ['От значения слова', 'мак (в жидкость) / мок (пропускать); равн (одинак.) / ровн (гладк.)'],
        ],
    },
    {
        id: 'rus_prefixes_nn',
        subject: 'rus',
        exams: ['oge', 'ege'],
        fipi: false,
        badge: 'ЕГЭ №10, №12, №15',
        title: 'Приставки, спряжения и Н / НН',
        rows: [
            ['ПРИ- (значения)', 'приближение, присоединение, близость, неполнота действия'],
            ['ПРЕ- (значения)', '= «очень» (премудрый)  или  = «пере-» (преградить)'],
            ['Ы / И после приставок', 'русская прист. на согл. → Ы (сыграть); меж-, сверх-, инояз. → И'],
            ['II спряжение глаголов', 'все на -ИТЬ (искл.: брить, стелить) + 11 искл. (гнать, держать...)'],
            ['НН в причастиях (хотя бы 1 из 4)', '1) приставка (не НЕ-)  2) завис. слово  3) сов. вид  4) -ова-/-ева-'],
        ],
    },
    {
        id: 'rus_punct',
        subject: 'rus',
        exams: ['oge', 'ege'],
        fipi: false,
        badge: 'ОГЭ №4–5 / ЕГЭ №16–21',
        title: 'Пунктуация и «ложные вводные» слова',
        rows: [
            ['ССП (запятая перед И не ставится)', 'если есть общий второстепенный член (Утром шел дождь и дул ветер)'],
            ['Причастный оборот', 'выделяется, если стоит ПОСЛЕ определяемого слова (или это местоим.)'],
            ['Деепричастный оборот', 'выделяется всегда (кроме фразеологизмов: спустя рукава, сломя голову)'],
            ['НЕ являются вводными (БЕЗ запятых!)', 'вряд ли, якобы, всё-таки, именно, как будто, причём, почти, даже'],
            ['Ещё ложные вводные (БЕЗ запятых!)', 'будто, словно, исключительно, по традиции, между тем, ведь, вот'],
        ],
    },
    {
        id: 'rus_tropes',
        subject: 'rus',
        exams: ['oge', 'ege'],
        fipi: false,
        badge: 'ОГЭ №11 / ЕГЭ №22',
        title: 'Средства художественной выразительности',
        rows: [
            ['Эпитет / Метафора', 'образное определение (золотая осень)  /  скрытое сравнение (море огня)'],
            ['Олицетворение / Сравнение', 'неживое как живое (ветер поёт)  /  как, словно, будто'],
            ['Гипербола / Литота', 'сильное преувеличение  /  сильное преуменьшение'],
            ['Антитеза / Оксюморон', 'противопоставление (день и ночь)  /  несочетаемое (живой труп)'],
            ['Анафора / Парцелляция', 'одинаковое начало строк  /  дробление фразы точками (Он шёл. Один.)'],
        ],
    },

    // ======================= ИНФОРМАТИКА =======================
    {
        id: 'inf_pow2',
        subject: 'inf',
        exams: ['oge', 'ege'],
        fipi: false,
        badge: 'ОГЭ / ЕГЭ №7, №11',
        title: 'Степени двойки и единицы информации',
        rows: [
            ['2⁰ – 2⁵', '1,  2,  4,  8,  16,  32'],
            ['2⁶ – 2¹⁰', '64,  128,  256,  512,  1024'],
            ['2¹¹ – 2¹³', '2048,  4096,  8192'],
            ['2¹⁴ – 2¹⁶', '16\\,384,  32\\,768,  65\\,536'],
            ['Единицы измерения', '1 байт = 8 бит = 2^3 бит;   1 Кбайт = 2^{10} байт'],
            ['Формулы Хартли и объёма', 'N = 2^i,   I = k \\cdot i'],
        ],
    },
    {
        id: 'inf_logic',
        subject: 'inf',
        exams: ['oge', 'ege'],
        fipi: false,
        badge: 'ОГЭ №3 / ЕГЭ №2, №15',
        title: 'Законы алгебры логики',
        rows: [
            ['Приоритет операций', 'скобки \\to \\neg \\to \\land \\to \\lor \\to \\to \\to \\equiv'],
            ['Раскрытие импликации', 'A \\to B \\equiv \\neg A \\lor B  (ложь только при 1 \\to 0)'],
            ['Эквивалентность', 'A \\equiv B  (истина при 0=0 и 1=1)'],
            ['Законы де Моргана', '\\neg(A \\lor B) = \\neg A \\land \\neg B,   \\neg(A \\land B) = \\neg A \\lor \\neg B'],
            ['Поглощение', 'A \\lor (A \\land B) = A,   A \\land (A \\lor B) = A'],
        ],
    },
    {
        id: 'inf_python',
        subject: 'inf',
        exams: ['ege', 'oge'],
        fipi: false,
        badge: 'Шпаргалка ЕГЭ (Python)',
        title: 'Полезные приёмы Python на ЕГЭ',
        rows: [
            ['Перевод в 10-ю / из 10-й', 'int("1011", 2)   |   bin(n)[2:]  oct(n)[2:]  hex(n)[2:]'],
            ['Перебор слов (ЕГЭ №8)', 'from itertools import product, permutations'],
            ['Маски чисел (ЕГЭ №25)', 'from fnmatch import fnmatch;  fnmatch(str(x), "12*3?5")'],
            ['IP-сети и маски (ЕГЭ №13)', 'from ipaddress import ip_network'],
            ['Кэш рекурсии (ЕГЭ №16, №23)', 'from functools import lru_cache;  @lru_cache(None)'],
        ],
    },
];

// ============================================================================
// 7. СОЗДАНИЕ И РАЗМЕЩЕНИЕ КАРТОЧКИ НА ДОСКЕ (type: 'refCard')
// ============================================================================
export function createRefCardLayer(cardDef, opts = {}) {
    const isActivity = cardDef.kind === 'activitySeries';
    const hasDiagram = !!cardDef.diagram;
    const rows = Array.isArray(cardDef.rows) ? cardDef.rows.map(r => [r[0], r[1]]) : [];

    // Учитываем, есть ли дроби (им нужна чуть большая высота строки, чтобы не было тесно!)
    const rowHeights = rows.map(r => /\\frac\{/.test(r[1]) ? 46 : 31);
    const totalRowsH = rowHeights.reduce((a, b) => a + b, 0);
    const diagH = hasDiagram ? 124 : 0;

    const width = opts.width || (isActivity ? 790 : 580);
    const height = opts.height || (isActivity ? 174 : Math.max(160, 56 + diagH + totalRowsH + 14));

    const cx = opts.x ?? 420;
    const cy = opts.y ?? 300;
    return {
        id: `ref_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'refCard',
        cardId: cardDef.id,
        subject: cardDef.subject,
        exam: opts.exam || (cardDef.exams && cardDef.exams[0]) || 'oge',
        kind: cardDef.kind || 'table',
        diagram: cardDef.diagram || null,
        fipi: !!cardDef.fipi,
        badge: cardDef.badge || '',
        title: cardDef.title || 'Справочник',
        rows,
        highlightIdx: isActivity ? 15 : -1,
        x: Math.round(cx - width / 2),
        y: Math.round(cy - height / 2),
        width,
        height,
        rotation: 0,
        pivot: { x: 0, y: 0 },
    };
}

export function addRefCardToBoard(canvasState, cardDef, opts = {}) {
    if (!canvasState || !cardDef) return null;
    const layer = createRefCardLayer(cardDef, opts);
    canvasState.layers.push(layer);
    if (canvasState.spatialGrid) {
        const sc = Math.floor(layer.x / 500), ec = Math.floor((layer.x + layer.width) / 500);
        const sr = Math.floor(layer.y / 500), er = Math.floor((layer.y + layer.height) / 500);
        for (let r = sr; r <= er; r++) {
            for (let c = sc; c <= ec; c++) {
                const key = `${c}_${r}`;
                if (!canvasState.spatialGrid.has(key)) canvasState.spatialGrid.set(key, []);
                canvasState.spatialGrid.get(key).push(layer);
            }
        }
    }
    if (canvasState.activeTool !== 'select') {
        const selectBtn = document.querySelector('button[data-tool="select"]');
        if (selectBtn) {
            canvasState.activeTool = 'select';
            document.querySelectorAll('.toolbar button').forEach(btn => btn.classList.remove('active'));
            selectBtn.classList.add('active');
            if (canvasState.canvas) {
                canvasState.canvas.style.cursor = 'default';
                canvasState.canvas.classList.remove('cursor-brush', 'cursor-eraser');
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

function getRowWeights(rows) {
    return rows.map(r => /\\frac\{/.test(r[1] || '') ? 1.52 : 1.0);
}

export function hitTestRefCardItem(layer, worldX, worldY) {
    if (!layer) return null;
    const lx = worldX - layer.x;
    const ly = worldY - layer.y;
    const w = Math.max(300, layer.width || 580);
    const h = Math.max(100, layer.height || 240);
    if (lx < 0 || lx > w || ly < 0 || ly > h) return null;

    const headH = 44;
    if (ly < headH) return null;

    if (layer.kind === 'activitySeries') {
        const padX = 12;
        const innerW = w - padX * 2;
        const n = ACTIVITY_SERIES_METALS.length;
        const cellW = innerW / n;
        const idx = Math.floor((lx - padX) / cellW);
        if (idx >= 0 && idx < n && ly >= headH + 4 && ly <= headH + 62) {
            return idx;
        }
        return null;
    }

    const rows = Array.isArray(layer.rows) ? layer.rows : [];
    if (rows.length === 0) return null;
    const diagH = layer.diagram ? Math.min(124, Math.max(82, h * 0.3)) : 0;
    const bodyTop = headH + 6 + diagH;
    if (ly < bodyTop) return null;

    const bodyH = Math.max(40, h - bodyTop - 8);
    const weights = getRowWeights(rows);
    const totalW = weights.reduce((a, b) => a + b, 0);
    let curY = bodyTop;
    for (let i = 0; i < rows.length; i++) {
        const rh = (weights[i] / totalW) * bodyH;
        if (ly >= curY && ly <= curY + rh) return i;
        curY += rh;
    }
    return null;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
}

export function drawRefCardLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    const dark = theme === 'dark';
    const w = Math.max(300, layer.width || 580);
    const h = Math.max(110, layer.height || 240);
    const headH = 44;

    const bg = dark ? '#0f172a' : '#ffffff';
    const headBg = dark ? '#1e293b' : '#f1f5f9';
    const borderCol = dark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.14)';
    const textCol = dark ? '#f8fafc' : '#0f172a';
    const subCol = dark ? '#94a3b8' : '#475569';
    const formulaCol = dark ? '#a5b4fc' : '#312e81';
    const hiBg = dark ? 'rgba(99, 102, 241, 0.26)' : 'rgba(99, 102, 241, 0.13)';
    const stripeBg = dark ? 'rgba(255, 255, 255, 0.025)' : 'rgba(15, 23, 42, 0.024)';

    ctx.save();
    ctx.translate(layer.x, layer.y);

    drawRoundedRect(ctx, 0.5, 0.5, w - 1, h - 1, 14);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.clip();

    // Шапка карточки
    ctx.fillStyle = headBg;
    ctx.fillRect(0, 0, w, headH);
    ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
    ctx.fillRect(0, headH - 1, w, 1);

    // Акцентная полоска слева в шапке
    ctx.fillStyle = layer.fipi ? '#10b981' : '#6366f1';
    ctx.fillRect(0, 0, 5, headH);

    // Бейдж ФИПИ справа
    const badgeText = layer.fipi ? 'ФИПИ' : (layer.badge || 'Справочник');
    const shortBadge = badgeText.length > 26 ? (layer.fipi ? 'ФИПИ' : badgeText.slice(0, 24) + '…') : badgeText;
    ctx.font = '700 10.5px "Inter", sans-serif';
    const bw = ctx.measureText(shortBadge).width + 16;
    const bx = w - bw - 10;
    drawRoundedRect(ctx, bx, 11, bw, 22, 11);
    ctx.fillStyle = layer.fipi
        ? (dark ? 'rgba(16, 185, 129, 0.22)' : 'rgba(16, 185, 129, 0.15)')
        : (dark ? 'rgba(99, 102, 241, 0.24)' : 'rgba(99, 102, 241, 0.13)');
    ctx.fill();
    ctx.fillStyle = layer.fipi ? (dark ? '#6ee7b7' : '#047857') : (dark ? '#c4b5fd' : '#4338ca');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shortBadge, bx + bw / 2, 22);

    // Заголовок
    ctx.font = '700 13.5px "Inter", sans-serif';
    ctx.fillStyle = textCol;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const maxTitleW = Math.max(80, bx - 22);
    let title = layer.title || '';
    while (title.length > 4 && ctx.measureText(title).width > maxTitleW) {
        title = title.slice(0, -2) + '…';
    }
    ctx.fillText(title, 14, headH / 2);

    if (layer.kind === 'activitySeries') {
        const padX = 12;
        const innerW = w - padX * 2;
        const n = ACTIVITY_SERIES_METALS.length;
        const gap = 3;
        const cellW = (innerW - gap * (n - 1)) / n;
        const rowY = headH + 10;
        const cellH = 44;

        const zoneColors = {
            active: dark ? ['rgba(239, 68, 68, 0.26)', '#fca5a5', '#ef4444'] : ['#fee2e2', '#b91c1c', '#f87171'],
            mid:    dark ? ['rgba(245, 158, 11, 0.24)', '#fcd34d', '#f59e0b'] : ['#fef3c7', '#b45309', '#fbbf24'],
            h2:     dark ? ['rgba(99, 102, 241, 0.34)', '#c7d2fe', '#818cf8'] : ['#e0e7ff', '#3730a3', '#6366f1'],
            noble:  dark ? ['rgba(148, 163, 184, 0.22)', '#cbd5e1', '#94a3b8'] : ['#f1f5f9', '#334155', '#94a3b8'],
        };

        ACTIVITY_SERIES_METALS.forEach((m, i) => {
            const cx = padX + i * (cellW + gap);
            const isSel = layer.highlightIdx === i;
            const [fillC, txtC, strokeC] = zoneColors[m.zone] || zoneColors.mid;
            drawRoundedRect(ctx, cx, rowY, cellW, cellH, 7);
            ctx.fillStyle = fillC;
            ctx.fill();
            ctx.strokeStyle = isSel ? '#4f46e5' : strokeC;
            ctx.lineWidth = isSel ? 2.4 : 1;
            ctx.stroke();

            ctx.font = `800 ${Math.min(13.5, Math.max(10, cellW * 0.4))}px "Inter", sans-serif`;
            ctx.fillStyle = txtC;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(m.sym, cx + cellW / 2, rowY + cellH / 2 + 1);
        });

        const arrowY = rowY + cellH + 15;
        ctx.font = '700 10.5px "Inter", sans-serif';
        ctx.fillStyle = dark ? '#93c5fd' : '#3730a3';
        ctx.textAlign = 'left';
        ctx.fillText('← Активность и восстановительные свойства растут', padX, arrowY);
        ctx.textAlign = 'right';
        ctx.fillStyle = subCol;
        ctx.fillText('Металлы левее H₂ вытесняют водород из кислот →', w - padX, arrowY);

        const selIdx = (layer.highlightIdx >= 0 && layer.highlightIdx < n) ? layer.highlightIdx : 15;
        const selM = ACTIVITY_SERIES_METALS[selIdx];
        const infoY = arrowY + 14;
        drawRoundedRect(ctx, padX, infoY, innerW, Math.max(28, h - infoY - 10), 9);
        ctx.fillStyle = hiBg;
        ctx.fill();
        ctx.font = '700 11.5px "Inter", sans-serif';
        ctx.fillStyle = textCol;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${selM.sym} (${selM.name}):  ${selM.note}`, padX + 10, infoY + Math.max(28, h - infoY - 10) / 2);

        ctx.restore();
        return;
    }

    // Опциональный геометрический чертёж ФИПИ сверху карточки!
    let bodyTop = headH + 6;
    if (layer.diagram && GEOM_DIAGRAMS_SVG[layer.diagram]) {
        const diagH = Math.min(124, Math.max(82, h * 0.3));
        const diagImg = getDiagramImage(layer.diagram, dark);
        drawRoundedRect(ctx, 10, bodyTop, w - 20, diagH - 6, 10);
        ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.55)' : '#f8fafc';
        ctx.fill();
        if (diagImg && diagImg.complete && diagImg.naturalWidth > 0) {
            const ratio = Math.min((w - 36) / diagImg.naturalWidth, (diagH - 14) / diagImg.naturalHeight);
            const dw = diagImg.naturalWidth * ratio;
            const dh = diagImg.naturalHeight * ratio;
            ctx.drawImage(diagImg, (w - dw) / 2, bodyTop + (diagH - 6 - dh) / 2, dw, dh);
        } else if (diagImg && !diagImg._redrawHooked) {
            diagImg._redrawHooked = true;
            diagImg.onload = () => {
                if (window.canvasState?.tileManager) window.canvasState.tileManager.clear();
                if (window.canvasState?.redraw) window.canvasState.redraw();
            };
        }
        bodyTop += diagH;
    }

    // Строки формул и правил (с настоящими дробями и корнями!)
    const rows = Array.isArray(layer.rows) ? layer.rows : [];
    const bodyH = Math.max(40, h - bodyTop - 8);
    const weights = getRowWeights(rows);
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    const baseFs = Math.max(10.5, Math.min(13.5, w * 0.023));
    const splitX = Math.round(w * 0.42);

    let curY = bodyTop;
    rows.forEach((row, i) => {
        const rh = (weights[i] / totalWeight) * bodyH;
        const isHi = layer.highlightIdx === i;

        if (isHi) {
            drawRoundedRect(ctx, 8, curY + 1, w - 16, rh - 2, 7);
            ctx.fillStyle = hiBg;
            ctx.fill();
        } else if (i % 2 === 1) {
            ctx.fillStyle = stripeBg;
            ctx.fillRect(8, curY, w - 16, rh);
        }

        // Левая колонка: понятное название
        ctx.font = `${isHi ? '700' : '600'} ${baseFs * 0.92}px "Inter", sans-serif`;
        ctx.fillStyle = isHi ? textCol : subCol;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const maxLeftW = splitX - 24;
        let leftTxt = String(row[0] || '');
        while (leftTxt.length > 4 && ctx.measureText(leftTxt).width > maxLeftW) {
            leftTxt = leftTxt.slice(0, -2) + '…';
        }
        ctx.fillText(leftTxt, 16, curY + rh / 2);

        // Правая колонка: настоящая формула (дроби, корни, степени) или правило!
        const valStr = String(row[1] || '');
        const nodes = parseMathNodes(valStr);
        let fSize = baseFs;
        let measured = measureMathNodesCanvas(ctx, nodes, fSize, '700');
        const availRightW = w - splitX - 18;
        if (measured.w > availRightW && measured.w > 0) {
            fSize = Math.max(8.5, fSize * (availRightW / measured.w));
            measured = measureMathNodesCanvas(ctx, nodes, fSize, '700');
        }
        const baselineY = curY + rh / 2 + (measured.ascent - measured.descent) / 2;
        drawMathNodesCanvas(ctx, nodes, splitX + 4, baselineY, fSize, formulaCol, '700');

        curY += rh;
    });

    ctx.restore();
}

// ============================================================================
// 8. МОДАЛЬНОЕ ОКНО СПРАВОЧНЫХ МАТЕРИАЛОВ ОГЭ / ЕГЭ (ФИПИ)
// ============================================================================
let activeExamRefOverlay = null;

export function openExamReference(canvasState, opts = {}) {
    if (activeExamRefOverlay) activeExamRefOverlay.remove();

    let activeSubject = opts.subject || 'math';
    let activeExam = opts.exam || (EXAM_SUBJECTS.find(s => s.id === activeSubject)?.exams[0]?.id || 'oge');
    let searchQuery = '';

    const getCenter = () => {
        if (!canvasState || !canvasState.canvas) return { x: 420, y: 320 };
        const dpr = window.devicePixelRatio || 1;
        const vw = canvasState.canvas.width / dpr;
        const vh = canvasState.canvas.height / dpr;
        return {
            x: Math.round((vw / 2 - canvasState.panX) / (canvasState.zoom || 1)),
            y: Math.round((vh / 2 - canvasState.panY) / (canvasState.zoom || 1)),
        };
    };

    const overlay = document.createElement('div');
    overlay.className = 'lt-tpl-overlay';
    overlay.innerHTML = `
        <div class="lt-exam-modal">
            <div class="lt-tpl-head">
                <div class="lt-float-title" style="font-size:15.5px;">
                    <img src="icons_bord/icon-exam-ref.png" alt="Справочник ОГЭ/ЕГЭ" style="width:24px;height:24px;">
                    <span>Официальные справочные материалы ОГЭ / ЕГЭ (ФИПИ)</span>
                </div>
                <button type="button" class="lt-head-btn" data-act="close" title="Закрыть (Esc)">&times;</button>
            </div>

            <div class="lt-exam-topbar">
                <div class="lt-exam-subjects" data-el="subjects"></div>
                <div class="lt-exam-exams" data-el="exams"></div>
                <div class="lt-chem-searchbox" style="margin-left:auto;max-width:250px;">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input type="text" data-el="search" placeholder="Поиск: трапеция, плотность, ударения...">
                </div>
            </div>

            <div class="lt-exam-quickbar" data-el="quickbar"></div>
            <div class="lt-exam-body" data-el="body"></div>
        </div>
    `;

    document.body.appendChild(overlay);
    activeExamRefOverlay = overlay;

    const subjectsEl = overlay.querySelector('[data-el="subjects"]');
    const examsEl = overlay.querySelector('[data-el="exams"]');
    const quickbarEl = overlay.querySelector('[data-el="quickbar"]');
    const bodyEl = overlay.querySelector('[data-el="body"]');
    const searchIn = overlay.querySelector('[data-el="search"]');

    const renderAll = () => {
        const subjMeta = EXAM_SUBJECTS.find(s => s.id === activeSubject) || EXAM_SUBJECTS[0];
        if (!subjMeta.exams.some(e => e.id === activeExam)) {
            activeExam = subjMeta.exams[0].id;
        }

        subjectsEl.innerHTML = EXAM_SUBJECTS.map(s => `
            <button type="button" class="lt-exam-subj-btn ${s.id === activeSubject ? 'active' : ''}" data-subj="${s.id}">${s.name}</button>
        `).join('');

        examsEl.innerHTML = subjMeta.exams.map(ex => `
            <button type="button" class="lt-chip ${ex.id === activeExam ? 'active' : ''}" data-ex="${ex.id}">${ex.name}</button>
        `).join('');

        // Быстрые кнопки для больших официальных таблиц ФИПИ
        if (activeSubject === 'math' && (activeExam === 'oge' || activeExam === 'ege_base')) {
            quickbarEl.style.display = 'flex';
            quickbarEl.innerHTML = `
                <span class="lt-muted-hint">Также входит в официальный комплект ФИПИ:</span>
                <button type="button" class="lt-mini-btn" data-quick="squares">Таблица квадратов на доску</button>
            `;
        } else if (activeSubject === 'chem') {
            quickbarEl.style.display = 'flex';
            quickbarEl.innerHTML = `
                <span class="lt-muted-hint">Официальные таблицы ФИПИ (выдаются на экзамене):</span>
                <button type="button" class="lt-mini-btn" data-quick="periodic">Таблица Менделеева на доску</button>
                <button type="button" class="lt-mini-btn" data-quick="solubility">Таблица растворимости на доску</button>
            `;
        } else {
            quickbarEl.style.display = 'none';
            quickbarEl.innerHTML = '';
        }

        const q = searchQuery.trim().toLowerCase();
        const cards = EXAM_REF_CARDS.filter(c => {
            if (q) {
                const hay = `${c.title} ${c.badge} ${(c.rows || []).map(r => r.join(' ')).join(' ')} ${c.kind === 'activitySeries' ? 'ряд напряжений металлов активность бекетов' : ''}`.toLowerCase();
                return hay.includes(q);
            }
            return c.subject === activeSubject && c.exams.includes(activeExam);
        });

        if (cards.length === 0) {
            bodyEl.innerHTML = `<div class="lt-muted-hint" style="padding:32px;text-align:center;">Ничего не найдено по запросу «${escHtml(searchQuery)}»</div>`;
        } else {
            bodyEl.innerHTML = `<div class="lt-exam-grid">${cards.map(c => {
                // Для ЕГЭ Профиль уточняем бейдж на карточках, которые даются только в Базе/ОГЭ
                const isOfficialHere = (activeExam === 'ege_prof' && c.subject === 'math')
                    ? (c.id === 'math_trig_fipi')
                    : c.fipi;
                const displayBadge = (activeExam === 'ege_prof' && c.subject === 'math' && c.id !== 'math_trig_fipi')
                    ? 'ЕГЭ Профиль — знать наизусть'
                    : c.badge;

                return `
                <div class="lt-exam-card">
                    <div class="lt-exam-card-head">
                        <div>
                            <div class="lt-exam-card-title">${escHtml(c.title)}</div>
                            <span class="lt-exam-badge ${isOfficialHere ? 'is-fipi' : ''}">${escHtml(displayBadge)}</span>
                        </div>
                        <button type="button" class="lt-btn-primary lt-exam-put-btn" data-put-card="${c.id}">+ На доску</button>
                    </div>
                    ${c.diagram && GEOM_DIAGRAMS_SVG[c.diagram] ? `
                        <div class="lt-exam-diag-box">${GEOM_DIAGRAMS_SVG[c.diagram]}</div>
                    ` : ''}
                    ${c.kind === 'activitySeries' ? `
                        <div class="lt-exam-metals">
                            ${ACTIVITY_SERIES_METALS.map(m => `<span class="lt-metal-chip z-${m.zone}">${m.sym}</span>`).join('')}
                        </div>
                        <div class="lt-muted-hint" style="margin-top:4px;">На доске можно кликать по любому металлу для подсветки его свойств!</div>
                    ` : `
                        <div class="lt-exam-rows">
                            ${c.rows.map(r => `
                                <div class="lt-exam-row">
                                    <span class="lt-exam-rkey">${escHtml(r[0])}</span>
                                    <span class="lt-exam-rval">${renderRichMathHtml(r[1])}</span>
                                </div>
                            `).join('')}
                        </div>
                    `}
                </div>`;
            }).join('')}</div>`;
        }

        subjectsEl.querySelectorAll('[data-subj]').forEach(b => b.addEventListener('click', () => {
            activeSubject = b.dataset.subj;
            searchQuery = '';
            searchIn.value = '';
            renderAll();
        }));
        examsEl.querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => {
            activeExam = b.dataset.ex;
            renderAll();
        }));
        quickbarEl.querySelectorAll('[data-quick]').forEach(b => b.addEventListener('click', () => {
            const c = getCenter();
            if (b.dataset.quick === 'squares') {
                import('./squaresTableLayer.js?v=1.4.27').then(m => m.addSquaresTableToBoard(canvasState, { x: c.x, y: c.y })).catch(() => {});
            } else if (b.dataset.quick === 'periodic') {
                import('./chemWidgetsLayer.js?v=1.4.27').then(m => m.addPeriodicTableToBoard(canvasState, { x: c.x, y: c.y })).catch(() => {});
            } else if (b.dataset.quick === 'solubility') {
                import('./chemWidgetsLayer.js?v=1.4.27').then(m => m.addSolubilityTableToBoard(canvasState, { x: c.x, y: c.y })).catch(() => {});
            }
            closeModal();
        }));
        bodyEl.querySelectorAll('[data-put-card]').forEach(b => b.addEventListener('click', () => {
            const card = EXAM_REF_CARDS.find(x => x.id === b.dataset.putCard);
            if (card) {
                const c = getCenter();
                addRefCardToBoard(canvasState, card, { x: c.x, y: c.y, exam: activeExam });
                closeModal();
            }
        }));
    };

    searchIn.addEventListener('keydown', e => e.stopPropagation());
    searchIn.addEventListener('input', () => { searchQuery = searchIn.value; renderAll(); });

    const closeModal = () => {
        window.removeEventListener('keydown', onKey);
        overlay.remove();
        activeExamRefOverlay = null;
    };
    const onKey = (e) => { if (e.key === 'Escape') closeModal(); };
    window.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
    overlay.querySelector('[data-act="close"]').addEventListener('click', closeModal);

    renderAll();
}
// --- END OF FILE js/examReference.js ---
