// --- START OF FILE js/chemReactionEngine.js ---
// Точный стехиометрический уравниватель химических реакций (метод Гаусса на BigInt-дробях)
// + автоматический расчёт степеней окисления и электронного баланса ОВР (формат ОГЭ №20 / ЕГЭ №29).

// Школьные округлённые атомные массы (по таблице Менделеева ОГЭ / ЕГЭ ФИПИ, включая Cl = 35.5)
export const ATOMIC_MASS = {
    H: 1, He: 4, Li: 7, Be: 9, B: 11, C: 12, N: 14, O: 16, F: 19, Ne: 20,
    Na: 23, Mg: 24, Al: 27, Si: 28, P: 31, S: 32, Cl: 35.5, Ar: 40,
    K: 39, Ca: 40, Sc: 45, Ti: 48, V: 51, Cr: 52, Mn: 55, Fe: 56, Co: 59, Ni: 59,
    Cu: 64, Zn: 65, Ga: 70, Ge: 73, As: 75, Se: 79, Br: 80, Kr: 84,
    Rb: 85, Sr: 88, Y: 89, Zr: 91, Nb: 93, Mo: 96, Tc: 98, Ru: 101, Rh: 103, Pd: 106,
    Ag: 108, Cd: 112, In: 115, Sn: 119, Sb: 122, Te: 128, I: 127, Xe: 131,
    Cs: 133, Ba: 137, La: 139, Ce: 140, W: 184, Pt: 195, Au: 197, Hg: 201,
    Tl: 204, Pb: 207, Bi: 209, Po: 209, At: 210, Rn: 222, Fr: 223, Ra: 226, U: 238,
};

const SUB_MAP = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
const SUB_REV = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
const SUP_MAP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '/': '⁄' };

export function toSub(str) {
    return String(str).replace(/[0-9]/g, ch => SUB_MAP[ch] || ch);
}

export function fromSub(str) {
    return String(str).replace(/[₀-₉]/g, ch => SUB_REV[ch] || ch);
}

export function formatOxState(val) {
    if (val === null || val === undefined || !Number.isFinite(val)) return '';
    if (Math.abs(val) < 1e-6) return '0';
    const sign = val > 0 ? '+' : '−';
    const abs = Math.abs(val);
    if (Math.abs(abs - Math.round(abs)) < 1e-5) {
        return `${sign}${Math.round(abs)}`;
    }
    // Дробные степени окисления (например, Fe3O4 -> +8/3, KO2 -> -1/2)
    for (const denom of [2, 3, 4]) {
        const num = abs * denom;
        if (Math.abs(num - Math.round(num)) < 1e-4) {
            return `${sign}${Math.round(num)}/${denom}`;
        }
    }
    return `${sign}${Number(abs.toFixed(2))}`;
}

export function toSupOx(val) {
    const s = formatOxState(val);
    return s.split('').map(c => SUP_MAP[c] || c).join('');
}

// Пресеты классических реакций ОГЭ №20 и ЕГЭ №29
export const CHEM_REACTION_PRESETS = [
    {
        id: 'kmno4_ki_acid',
        name: 'KMnO₄ + KI + H₂SO₄ (кислая)',
        tag: 'ЕГЭ №29',
        eq: 'KMnO4 + KI + H2SO4 -> MnSO4 + I2 + K2SO4 + H2O',
    },
    {
        id: 'kmno4_na2so3_neut',
        name: 'KMnO₄ + Na₂SO₃ + H₂O (нейтр.)',
        tag: 'ЕГЭ №29',
        eq: 'KMnO4 + Na2SO3 + H2O -> MnO2 + Na2SO4 + KOH',
    },
    {
        id: 'kmno4_na2so3_alk',
        name: 'KMnO₄ + Na₂SO₃ + KOH (щелоч.)',
        tag: 'ЕГЭ №29',
        eq: 'KMnO4 + Na2SO3 + KOH -> K2MnO4 + Na2SO4 + H2O',
    },
    {
        id: 'k2cr2o7_hcl',
        name: 'K₂Cr₂O₇ + HCl (дихромат)',
        tag: 'ЕГЭ №29',
        eq: 'K2Cr2O7 + HCl -> CrCl3 + Cl2 + KCl + H2O',
    },
    {
        id: 'cu_hno3_dil',
        name: 'Cu + HNO₃ (разб.)',
        tag: 'ОГЭ №20',
        eq: 'Cu + HNO3 -> Cu(NO3)2 + NO + H2O',
    },
    {
        id: 'feso4_kmno4',
        name: 'FeSO₄ + KMnO₄ + H₂SO₄',
        tag: 'ЕГЭ №29',
        eq: 'FeSO4 + KMnO4 + H2SO4 -> Fe2(SO4)3 + MnSO4 + K2SO4 + H2O',
    },
    {
        id: 'cl2_koh_hot',
        name: 'Cl₂ + KOH (диспропорц.)',
        tag: 'ЕГЭ №29',
        eq: 'Cl2 + KOH -> KCl + KClO3 + H2O',
    },
    {
        id: 'h2s_so2',
        name: 'H₂S + SO₂ (сопропорц.)',
        tag: 'ОГЭ №20',
        eq: 'H2S + SO2 -> S + H2O',
    },
    {
        id: 'fes2_o2',
        name: 'FeS₂ + O₂ (обжиг пирита)',
        tag: 'ЕГЭ №29',
        eq: 'FeS2 + O2 -> Fe2O3 + SO2',
    },
    {
        id: 'p_hno3',
        name: 'P + HNO₃ + H₂O',
        tag: 'ЕГЭ №29',
        eq: 'P + HNO3 + H2O -> H3PO4 + NO',
    },
    {
        id: 'al_naoh',
        name: 'Al + NaOH + H₂O (комплекс)',
        tag: 'ЕГЭ',
        eq: 'Al + NaOH + H2O -> Na[Al(OH)4] + H2',
    },
    {
        id: 'ion_exchange',
        name: 'BaCl₂ + Na₂SO₄ (обмен, не ОВР)',
        tag: 'ОГЭ',
        eq: 'BaCl2 + Na2SO4 -> BaSO4 + NaCl',
    },
];

// ============================================================================
// 1. ПАРСЕР ХИМИЧЕСКИХ ФОРМУЛ (СКОБКИ (), [], КРИСТАЛЛОГИДРАТЫ ·, ИНДЕКСЫ)
// ============================================================================
export function parseFormula(rawStr) {
    let s = fromSub(String(rawStr || '').trim())
        .replace(/[↓↑]/g, '')
        .replace(/\s+/g, '');
    if (!s) return null;
    // Снимаем ведущий стехиометрический коэффициент, если пользователь вставил уже уравненную реакцию
    s = s.replace(/^\d+/, '');
    if (!s) return null;

    // Разбиваем по точке кристаллогидрата (· или *)
    const parts = s.split(/[·*•]/);
    const totalCounts = {};
    const allTokens = [];

    for (let pi = 0; pi < parts.length; pi++) {
        let part = parts[pi];
        if (!part) return null;
        let mult = 1;
        const mLead = part.match(/^(\d+)(.+)$/);
        if (mLead) {
            mult = parseInt(mLead[1], 10);
            part = mLead[2];
        }
        if (pi > 0) allTokens.push({ type: 'dot', text: '·' });
        if (mult > 1) allTokens.push({ type: 'num', text: String(mult) });

        const stack = [{}];
        let i = 0;
        while (i < part.length) {
            const ch = part[i];
            if (ch === '(' || ch === '[') {
                stack.push({});
                allTokens.push({ type: 'punct', text: ch });
                i++;
            } else if (ch === ')' || ch === ']') {
                if (stack.length <= 1) return null;
                i++;
                let numStr = '';
                while (i < part.length && /[0-9]/.test(part[i])) { numStr += part[i++]; }
                const factor = numStr ? parseInt(numStr, 10) : 1;
                const grp = stack.pop();
                const top = stack[stack.length - 1];
                for (const [el, cnt] of Object.entries(grp)) {
                    top[el] = (top[el] || 0) + cnt * factor;
                }
                allTokens.push({ type: 'punct', text: ch });
                if (numStr) allTokens.push({ type: 'sub', text: numStr });
            } else if (/[A-Z]/.test(ch)) {
                let el = ch;
                i++;
                if (i < part.length && /[a-z]/.test(part[i])) {
                    el += part[i++];
                }
                if (!(el in ATOMIC_MASS)) return null;
                let numStr = '';
                while (i < part.length && /[0-9]/.test(part[i])) { numStr += part[i++]; }
                const cnt = numStr ? parseInt(numStr, 10) : 1;
                const top = stack[stack.length - 1];
                top[el] = (top[el] || 0) + cnt;
                allTokens.push({ type: 'el', el, count: cnt });
                if (numStr) allTokens.push({ type: 'sub', text: numStr });
            } else {
                return null;
            }
        }
        if (stack.length !== 1) return null;
        for (const [el, cnt] of Object.entries(stack[0])) {
            totalCounts[el] = (totalCounts[el] || 0) + cnt * mult;
        }
    }

    if (Object.keys(totalCounts).length === 0) return null;

    let molarMass = 0;
    for (const [el, cnt] of Object.entries(totalCounts)) {
        molarMass += (ATOMIC_MASS[el] || 0) * cnt;
    }

    const display = allTokens.map(t => {
        if (t.type === 'sub') return toSub(t.text);
        if (t.type === 'el') return t.el;
        return t.text;
    }).join('');

    return {
        raw: rawStr.trim(),
        clean: s,
        display,
        counts: totalCounts,
        tokens: allTokens,
        molarMass: Number(molarMass.toFixed(1)),
    };
}

// ============================================================================
// 2. ТОЧНАЯ АРИФМЕТИКА ДРОБЕЙ НА BIGINT + МЕТОД ГАУССА-ЖОРДАНА (RREF)
// ============================================================================
function bgcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b !== 0n) { const t = a % b; a = b; b = t; }
    return a || 1n;
}
function blcm(a, b) {
    if (a === 0n || b === 0n) return 0n;
    const g = bgcd(a, b);
    const res = (a / g) * b;
    return res < 0n ? -res : res;
}
function frac(n, d = 1n) {
    if (d < 0n) { n = -n; d = -d; }
    if (n === 0n) return { n: 0n, d: 1n };
    const g = bgcd(n, d);
    return { n: n / g, d: d / g };
}
const fAdd = (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
const fSub = (a, b) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
const fMul = (a, b) => frac(a.n * b.n, a.d * b.d);
const fDiv = (a, b) => frac(a.n * b.d, a.d * b.n);

function solveNullSpace(matrix) {
    const rows = matrix.length;
    const cols = matrix[0]?.length || 0;
    const M = matrix.map(r => r.map(v => frac(BigInt(v), 1n)));
    const pivotCols = [];
    let r = 0;

    for (let c = 0; c < cols && r < rows; c++) {
        let piv = -1;
        for (let i = r; i < rows; i++) {
            if (M[i][c].n !== 0n) { piv = i; break; }
        }
        if (piv < 0) continue;
        if (piv !== r) [M[r], M[piv]] = [M[piv], M[r]];
        const pv = M[r][c];
        for (let j = c; j < cols; j++) M[r][j] = fDiv(M[r][j], pv);
        for (let i = 0; i < rows; i++) {
            if (i === r || M[i][c].n === 0n) continue;
            const factor = M[i][c];
            for (let j = c; j < cols; j++) {
                M[i][j] = fSub(M[i][j], fMul(factor, M[r][j]));
            }
        }
        pivotCols.push(c);
        r++;
    }

    const pivotSet = new Set(pivotCols);
    const freeCols = [];
    for (let c = 0; c < cols; c++) if (!pivotSet.has(c)) freeCols.push(c);
    if (freeCols.length === 0) return [];

    const basis = [];
    for (const fc of freeCols) {
        const vec = Array(cols).fill(null).map(() => frac(0n, 1n));
        vec[fc] = frac(1n, 1n);
        for (let i = 0; i < pivotCols.length; i++) {
            const pc = pivotCols[i];
            vec[pc] = frac(-M[i][fc].n, M[i][fc].d);
        }
        let lcmD = 1n;
        for (const v of vec) lcmD = blcm(lcmD, v.d);
        let ints = vec.map(v => (v.n * (lcmD / v.d)));
        let g = 0n;
        for (const x of ints) if (x !== 0n) g = g === 0n ? (x < 0n ? -x : x) : bgcd(g, x);
        if (g > 1n) ints = ints.map(x => x / g);
        basis.push(ints);
    }
    return basis;
}

function findPositiveCoefficients(basis) {
    if (!basis.length) return null;
    if (basis.length === 1) {
        let v = basis[0];
        if (v.every(x => x < 0n)) v = v.map(x => -x);
        if (v.every(x => x > 0n)) return v.map(x => Number(x));
        return null;
    }
    if (basis.length === 2) {
        // Ищем минимальную положительную целочисленную линейную комбинацию
        let best = null;
        let bestSum = Infinity;
        for (let a = -6; a <= 6; a++) {
            for (let b = -6; b <= 6; b++) {
                if (a === 0 && b === 0) continue;
                const comb = basis[0].map((v, idx) => BigInt(a) * v + BigInt(b) * basis[1][idx]);
                if (!comb.every(x => x > 0n)) continue;
                let g = 0n;
                for (const x of comb) g = g === 0n ? x : bgcd(g, x);
                const red = comb.map(x => Number(x / g));
                const sum = red.reduce((s, x) => s + x, 0);
                if (sum < bestSum) { bestSum = sum; best = red; }
            }
        }
        return best;
    }
    return null;
}

// ============================================================================
// 3. ОПРЕДЕЛЕНИЕ СТЕПЕНЕЙ ОКИСЛЕНИЯ (ШКОЛЬНАЯ ХИМИЯ ОГЭ / ЕГЭ)
// ============================================================================
const SPECIAL_OX = {
    H2O2: { H: 1, O: -1 },
    Na2O2: { Na: 1, O: -1 },
    K2O2: { K: 1, O: -1 },
    BaO2: { Ba: 2, O: -1 },
    KO2: { K: 1, O: -0.5 },
    OF2: { O: 2, F: -1 },
    O2F2: { O: 1, F: -1 },
    FeS2: { Fe: 2, S: -1 },
    Fe3O4: { Fe: 8 / 3, O: -2 },
    NH3: { N: -3, H: 1 },
    NH4OH: { N: -3, H: 1, O: -2 },
    NH4Cl: { N: -3, H: 1, Cl: -1 },
    '(NH4)2SO4': { N: -3, H: 1, S: 6, O: -2 },
    '(NH4)2Cr2O7': { N: -3, H: 1, Cr: 6, O: -2 },
    '(NH4)2CO3': { N: -3, H: 1, C: 4, O: -2 },
    NH4NO2: { N: 0, H: 1, O: -2 },
    'K4[Fe(CN)6]': { K: 1, Fe: 2, C: 2, N: -3 },
    'K3[Fe(CN)6]': { K: 1, Fe: 3, C: 2, N: -3 },
    'Na[Al(OH)4]': { Na: 1, Al: 3, O: -2, H: 1 },
    'K[Al(OH)4]': { K: 1, Al: 3, O: -2, H: 1 },
    'Na2[Zn(OH)4]': { Na: 1, Zn: 2, O: -2, H: 1 },
    'K2[Zn(OH)4]': { K: 1, Zn: 2, O: -2, H: 1 },
    Cu2S: { Cu: 1, S: -2 },
    CuS: { Cu: 2, S: -2 },
    FeS: { Fe: 2, S: -2 },
    CH4: { C: -4, H: 1 },
    C2H4: { C: -2, H: 1 },
    C2H2: { C: -1, H: 1 },
    C6H6: { C: -1, H: 1 },
    C2H5OH: { C: -2, H: 1, O: -2 },
    C2H6O: { C: -2, H: 1, O: -2 },
    CH3CHO: { C: -1, H: 1, O: -2 },
    CH3COOH: { C: 0, H: 1, O: -2 },
    HCOOH: { C: 2, H: 1, O: -2 },
    H2C2O4: { H: 1, C: 3, O: -2 },
    Na2C2O4: { Na: 1, C: 3, O: -2 },
    K2C2O4: { K: 1, C: 3, O: -2 },
    C6H12O6: { C: 0, H: 1, O: -2 },
};

const FIXED_OX = {
    F: -1,
    Li: 1, Na: 1, K: 1, Rb: 1, Cs: 1, Ag: 1,
    Be: 2, Mg: 2, Ca: 2, Sr: 2, Ba: 2, Zn: 2, Cd: 2,
    Al: 3,
};

const ANION_PATTERNS = [
    { re: /\(SO4\)(\d*)$|SO4$/, charge: -2, ox: { S: 6, O: -2 } },
    { re: /\(SO3\)(\d*)$|SO3$/, charge: -2, ox: { S: 4, O: -2 } },
    { re: /\(S2O3\)(\d*)$|S2O3$/, charge: -2, ox: { S: 2, O: -2 } },
    { re: /\(NO3\)(\d*)$|NO3$/, charge: -1, ox: { N: 5, O: -2 } },
    { re: /\(NO2\)(\d*)$|NO2$/, charge: -1, ox: { N: 3, O: -2 } },
    { re: /\(PO4\)(\d*)$|PO4$/, charge: -3, ox: { P: 5, O: -2 } },
    { re: /\(CO3\)(\d*)$|CO3$/, charge: -2, ox: { C: 4, O: -2 } },
    { re: /\(SiO3\)(\d*)$|SiO3$/, charge: -2, ox: { Si: 4, O: -2 } },
    { re: /\(MnO4\)(\d*)$|MnO4$/, charge: -1, ox: { Mn: 7, O: -2 } },
    { re: /\(Cr2O7\)(\d*)$|Cr2O7$/, charge: -2, ox: { Cr: 6, O: -2 } },
    { re: /\(CrO4\)(\d*)$|CrO4$/, charge: -2, ox: { Cr: 6, O: -2 } },
    { re: /\(ClO4\)(\d*)$|ClO4$/, charge: -1, ox: { Cl: 7, O: -2 } },
    { re: /\(ClO3\)(\d*)$|ClO3$/, charge: -1, ox: { Cl: 5, O: -2 } },
    { re: /\(ClO\)(\d*)$|ClO$/, charge: -1, ox: { Cl: 1, O: -2 } },
    { re: /\(IO3\)(\d*)$|IO3$/, charge: -1, ox: { I: 5, O: -2 } },
    { re: /\(C2O4\)(\d*)$|C2O4$/, charge: -2, ox: { C: 3, O: -2 } },
    { re: /\(OH\)(\d*)$|OH$/, charge: -1, ox: { O: -2, H: 1 } },
];

export function computeOxidationStates(sp) {
    if (!sp || !sp.counts) return {};
    const els = Object.keys(sp.counts);
    // 1. Простое вещество -> 0
    if (els.length === 1) return { [els[0]]: 0 };

    // 2. Специальный словарь
    if (SPECIAL_OX[sp.clean]) return { ...SPECIAL_OX[sp.clean] };

    // 3. Базовые правила + распознавание кислотного остатка для солей переменных металлов (FeSO4, Fe2(SO4)3, Cu(NO3)2, MnSO4...)
    const ox = {};
    // Гидриды активных металлов (NaH, CaH2, LiH, KH, BaH2, MgH2, AlH3)
    if (els.length === 2 && sp.counts.H && els.some(e => e !== 'H' && FIXED_OX[e] > 0)) {
        const metal = els.find(e => e !== 'H');
        ox[metal] = FIXED_OX[metal];
        ox.H = -1;
        return ox;
    }

    for (const el of els) {
        if (el in FIXED_OX) ox[el] = FIXED_OX[el];
        else if (el === 'H') ox[el] = 1;
        else if (el === 'O') ox[el] = -2;
    }

    // Если осталось 2 неизвестных (например, Fe и S в Fe2(SO4)3 или Cu и N в Cu(NO3)2) — пробуем распознать анион
    let unknown = els.filter(e => !(e in ox));
    if (unknown.length >= 2) {
        for (const pat of ANION_PATTERNS) {
            if (pat.re.test(sp.clean)) {
                for (const [ael, aox] of Object.entries(pat.ox)) {
                    if (ael in sp.counts && !(ael in ox)) ox[ael] = aox;
                }
                break;
            }
        }
        unknown = els.filter(e => !(e in ox));
    }

    // Бинарные галогениды / сульфиды / нитриды переменных металлов (FeCl2, FeCl3, CrCl3, MnCl2, CuCl2, FeS...)
    if (unknown.length === 2) {
        const nonMetals = { Cl: -1, Br: -1, I: -1, S: -2, Se: -2, N: -3, P: -3, C: -4 };
        const nm = unknown.find(e => e in nonMetals);
        if (nm) {
            ox[nm] = nonMetals[nm];
            unknown = els.filter(e => !(e in ox));
        }
    }

    // Если ровно 1 неизвестный элемент — решаем из электронейтральности!
    if (unknown.length === 1) {
        const u = unknown[0];
        let knownSum = 0;
        for (const [el, cnt] of Object.entries(sp.counts)) {
            if (el !== u) knownSum += (ox[el] || 0) * cnt;
        }
        const val = -knownSum / sp.counts[u];
        ox[u] = Number.isFinite(val) ? Number(val.toFixed(4)) : 0;
    }

    return ox;
}

// ============================================================================
// 4. ПОСТРОЕНИЕ ЭЛЕКТРОННОГО БАЛАНСА ОВР (ФОРМАТ ЕГЭ №29 / ОГЭ №20)
// ============================================================================
function igcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b) { const t = a % b; a = b; b = t; }
    return a || 1;
}

function buildElectronicBalance(left, right) {
    // Для каждого элемента собираем наборы (ox, coeff, count, species) слева и справа
    const allEls = new Set();
    left.forEach(item => Object.keys(item.counts).forEach(e => allEls.add(e)));

    const oxTransitions = []; // { el, fromOx, toOx, fromSpecies, toSpecies, delta, fromCount, toCount, diatomic }
    for (const el of allEls) {
        const lMap = new Map();
        const rMap = new Map();
        for (const item of left) {
            if (!(el in item.counts)) continue;
            const ox = item.ox[el];
            if (ox === undefined) continue;
            const k = Number(ox.toFixed(3));
            if (!lMap.has(k)) lMap.set(k, { ox: k, totalAtoms: 0, items: [] });
            const e = lMap.get(k);
            e.totalAtoms += item.coeff * item.counts[el];
            e.items.push(item);
        }
        for (const item of right) {
            if (!(el in item.counts)) continue;
            const ox = item.ox[el];
            if (ox === undefined) continue;
            const k = Number(ox.toFixed(3));
            if (!rMap.has(k)) rMap.set(k, { ox: k, totalAtoms: 0, items: [] });
            const e = rMap.get(k);
            e.totalAtoms += item.coeff * item.counts[el];
            e.items.push(item);
        }

        // Вычитаем неизменившиеся атомы с одинаковой С.О. (например, H2SO4 -> SO4^2-, или избыток HCl в K2Cr2O7 + HCl!)
        const lRem = new Map();
        const rRem = new Map();
        for (const [k, v] of lMap.entries()) {
            const sameR = rMap.get(k)?.totalAtoms || 0;
            const rem = v.totalAtoms - sameR;
            if (rem > 0) lRem.set(k, { ...v, rem });
        }
        for (const [k, v] of rMap.entries()) {
            const sameL = lMap.get(k)?.totalAtoms || 0;
            const rem = v.totalAtoms - sameL;
            if (rem > 0) rRem.set(k, { ...v, rem });
        }

        if (lRem.size === 0 || rRem.size === 0) continue;

        // Строим переходы С.О. (включая диспропорционирование и сопропорционирование!)
        for (const [lk, lv] of lRem.entries()) {
            for (const [rk, rv] of rRem.entries()) {
                if (Math.abs(lk - rk) < 1e-4) continue;
                const fromSp = lv.items[0];
                const toSp = rv.items[0];
                // Проверяем двухатомные молекулы (I2, Cl2, Br2, H2, O2, N2) или Cr2O7^2- (индекс 2)
                const isLeftDiat = Object.keys(fromSp.counts).length === 1 && fromSp.counts[el] === 2;
                const isRightDiat = Object.keys(toSp.counts).length === 1 && toSp.counts[el] === 2;
                const atomMult = (isLeftDiat || isRightDiat) ? 2 : 1;
                const perAtomDelta = rk - lk; // >0 окисление (отдал e-), <0 восстановление (принял e-)
                const eCount = Math.abs(perAtomDelta) * atomMult;
                oxTransitions.push({
                    el,
                    fromOx: lk,
                    toOx: rk,
                    delta: perAtomDelta,
                    atomMult,
                    isLeftDiat,
                    isRightDiat,
                    eCount,
                    role: perAtomDelta < 0 ? 'reduction' : 'oxidation', // reduction = окислитель, oxidation = восстановитель
                    fromSpecies: fromSp,
                    toSpecies: toSp,
                });
            }
        }
    }

    if (oxTransitions.length === 0) {
        return {
            isRedox: false,
            reactionType: 'Не ОВР (степени окисления не меняются)',
            halfReactions: [],
            oxidizer: null,
            reducer: null,
            changedElements: [],
        };
    }

    const reds = oxTransitions.filter(t => t.role === 'reduction'); // принимают e- (окислители)
    const oxs = oxTransitions.filter(t => t.role === 'oxidation');  // отдают e- (восстановители)

    const fmtHalf = (t) => {
        const lSym = t.isLeftDiat
            ? `${t.el}₂${toSupOx(t.fromOx)}`
            : `${t.atomMult > 1 ? t.atomMult : ''}${t.el}${toSupOx(t.fromOx)}`;
        const rSym = t.isRightDiat
            ? `${t.el}₂${toSupOx(t.toOx)}`
            : `${t.atomMult > 1 ? t.atomMult : ''}${t.el}${toSupOx(t.toOx)}`;
        const sign = t.role === 'reduction' ? '+' : '−';
        const eTxt = Number.isInteger(t.eCount) ? String(t.eCount) : fmtNum(t.eCount);
        return `${lSym} ${sign} ${eTxt}e⁻ → ${rSym}`;
    };

    const halfReactions = [];
    let isDisprop = false;
    let isComprop = false;

    if (reds.length === 1 && oxs.length === 1) {
        const r = reds[0], o = oxs[0];
        if (r.el === o.el && r.fromSpecies.clean === o.fromSpecies.clean) isDisprop = true;
        if (r.el === o.el && r.toSpecies.clean === o.toSpecies.clean) isComprop = true;
        const g = igcd(r.eCount, o.eCount);
        const multR = Math.round(o.eCount / g);
        const multO = Math.round(r.eCount / g);
        halfReactions.push({
            text: fmtHalf(r),
            electrons: r.eCount,
            multiplier: multR,
            role: 'reduction',
            roleLabel: 'восстановление',
            el: r.el,
        });
        halfReactions.push({
            text: fmtHalf(o),
            electrons: o.eCount,
            multiplier: multO,
            role: 'oxidation',
            roleLabel: 'окисление',
            el: o.el,
        });
    } else if (reds.length === 1 && oxs.length === 2 && oxs[0].fromSpecies.clean === oxs[1].fromSpecies.clean) {
        // Классика ЕГЭ: 2 восстановителя в одном веществе (например, FeS2 + O2 -> Fe2O3 + SO2!)
        const r = reds[0];
        const sp = oxs[0].fromSpecies;
        const sumOxE = oxs.reduce((acc, o) => acc + Math.abs(o.delta) * (sp.counts[o.el] || 1), 0);
        const g = igcd(r.eCount, sumOxE);
        const multR = Math.round(sumOxE / g);
        const multO = Math.round(r.eCount / g);
        const partsText = oxs.map(o => {
            const c = sp.counts[o.el] || 1;
            const cStr = c > 1 ? String(c) : '';
            return `${cStr}${o.el}${toSupOx(o.fromOx)} → ${cStr}${o.el}${toSupOx(o.toOx)}`;
        }).join('; ');
        halfReactions.push({
            text: fmtHalf(r),
            electrons: r.eCount,
            multiplier: multR,
            role: 'reduction',
            roleLabel: 'восстановление',
            el: r.el,
        });
        halfReactions.push({
            text: `${partsText} (−${sumOxE}e⁻)`,
            electrons: sumOxE,
            multiplier: multO,
            role: 'oxidation',
            roleLabel: 'окисление (2 элемента)',
            el: oxs.map(o => o.el).join(','),
        });
    } else {
        for (const t of [...reds, ...oxs]) {
            halfReactions.push({
                text: fmtHalf(t),
                electrons: t.eCount,
                multiplier: 1,
                role: t.role,
                roleLabel: t.role === 'reduction' ? 'восстановление' : 'окисление',
                el: t.el,
            });
        }
    }

    const oxItem = reds[0];
    const redItem = oxs[0];
    const oxidizer = oxItem
        ? `${oxItem.fromSpecies.display} (за счёт ${oxItem.el}${toSupOx(oxItem.fromOx)})`
        : null;
    const reducer = redItem
        ? (oxs.length === 2 && oxs[0].fromSpecies.clean === oxs[1].fromSpecies.clean
            ? `${redItem.fromSpecies.display} (за счёт ${oxs.map(o => `${o.el}${toSupOx(o.fromOx)}`).join(' и ')})`
            : `${redItem.fromSpecies.display} (за счёт ${redItem.el}${toSupOx(redItem.fromOx)})`)
        : null;

    let reactionType = 'Окислительно-восстановительная реакция (ОВР)';
    if (isDisprop) reactionType = 'ОВР: диспропорционирование (самоокисление-самовосстановление)';
    else if (isComprop) reactionType = 'ОВР: сопропорционирование (конпропорционирование)';

    return {
        isRedox: true,
        reactionType,
        halfReactions,
        oxidizer,
        reducer,
        changedElements: Array.from(new Set(oxTransitions.map(t => t.el))),
    };
}

function fmtNum(v) {
    if (!Number.isFinite(v)) return '0';
    return Number(v.toFixed(2)).toString();
}

// ============================================================================
// 5. ГЛАВНАЯ ФУНКЦИЯ: УРАВНИВАНИЕ + СТЕПЕНИ ОКИСЛЕНИЯ + ЭЛЕКТРОННЫЙ БАЛАНС
// ============================================================================
export function solveChemicalReaction(rawEquation) {
    const raw = String(rawEquation || '').trim();
    if (!raw) return { ok: false, error: 'Введите химическое уравнение (например: KMnO4 + KI + H2SO4 -> MnSO4 + I2 + K2SO4 + H2O)' };

    const sides = raw.split(/<->|⇌|->|=>|→|=/);
    if (sides.length !== 2) {
        return { ok: false, error: 'Уравнение должно содержать одну стрелку «→», «->» или знак «=»' };
    }

    const leftRaw = sides[0].split('+').map(s => s.trim()).filter(Boolean);
    const rightRaw = sides[1].split('+').map(s => s.trim()).filter(Boolean);
    if (!leftRaw.length || !rightRaw.length) {
        return { ok: false, error: 'Укажите вещества и слева (реагенты), и справа (продукты)' };
    }

    const leftSp = [];
    for (const s of leftRaw) {
        const p = parseFormula(s);
        if (!p) return { ok: false, error: `Не удалось распознать формулу «${s}». Проверьте регистр элементов (например: NaCl, H2SO4).` };
        leftSp.push(p);
    }
    const rightSp = [];
    for (const s of rightRaw) {
        const p = parseFormula(s);
        if (!p) return { ok: false, error: `Не удалось распознать формулу «${s}». Проверьте регистр элементов (например: Fe2(SO4)3).` };
        rightSp.push(p);
    }

    // Проверяем совпадение множеств элементов слева и справа
    const leftEls = new Set();
    const rightEls = new Set();
    leftSp.forEach(p => Object.keys(p.counts).forEach(e => leftEls.add(e)));
    rightSp.forEach(p => Object.keys(p.counts).forEach(e => rightEls.add(e)));
    const missingRight = [...leftEls].filter(e => !rightEls.has(e));
    const missingLeft = [...rightEls].filter(e => !leftEls.has(e));
    if (missingRight.length || missingLeft.length) {
        const msg = [];
        if (missingRight.length) msg.push(`слева есть ${missingRight.join(', ')}, но нет справа`);
        if (missingLeft.length) msg.push(`справа есть ${missingLeft.join(', ')}, но нет слева`);
        return { ok: false, error: `Нарушен баланс элементов: ${msg.join('; ')}.` };
    }

    const elements = [...leftEls];
    const allSp = [...leftSp, ...rightSp];
    const matrix = elements.map(el => allSp.map((sp, idx) => {
        const c = sp.counts[el] || 0;
        return idx < leftSp.length ? c : -c;
    }));

    const basis = solveNullSpace(matrix);
    const coeffs = findPositiveCoefficients(basis);
    if (!coeffs) {
        return { ok: false, error: 'Невозможно подобрать положительные коэффициенты — проверьте продукты и реагенты.' };
    }

    // Финальная проверка сохранения каждого элемента
    for (const el of elements) {
        let sumL = 0, sumR = 0;
        leftSp.forEach((sp, i) => { sumL += (sp.counts[el] || 0) * coeffs[i]; });
        rightSp.forEach((sp, i) => { sumR += (sp.counts[el] || 0) * coeffs[leftSp.length + i]; });
        if (sumL !== sumR) {
            return { ok: false, error: `Ошибка проверки баланса по элементу ${el}` };
        }
    }

    const left = leftSp.map((sp, i) => ({ ...sp, coeff: coeffs[i], ox: computeOxidationStates(sp) }));
    const right = rightSp.map((sp, i) => ({ ...sp, coeff: coeffs[leftSp.length + i], ox: computeOxidationStates(sp) }));
    const balance = buildElectronicBalance(left, right);

    const fmtSide = (arr, hideCoeffs = false) => arr.map(sp => {
        const c = (!hideCoeffs && sp.coeff > 1) ? `${sp.coeff}` : '';
        return `${c}${sp.display}`;
    }).join(' + ');

    const balancedText = `${fmtSide(left, false)} → ${fmtSide(right, false)}`;
    const unbalancedText = `${fmtSide(left, true)} → ${fmtSide(right, true)}`;
    const sumCoeffs = coeffs.reduce((a, b) => a + b, 0);

    return {
        ok: true,
        left,
        right,
        coeffs,
        sumCoeffs,
        balancedText,
        unbalancedText,
        balance,
    };
}
