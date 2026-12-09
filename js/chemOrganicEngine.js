// --- START OF FILE js/chemOrganicEngine.js ---
// Интеллектуальный движок конструктора структурных органических формул (ОГЭ / ЕГЭ):
// - Графовая модель молекулы (чистый JSON для WebRTC), автовалентность и неявные атомы H
// - 3 школьных стиля: полуструктурный (CH₃–CH₂–OH), скелетный (зигзаг), полная структурная (с явными C–H)
// - Автоопределение брутто-формулы, молярной массы M, ароматических колец и класса соединения
// - Умное ветвление под оптимальными углами 120°/180° + 12 готовых пресетов ОГЭ/ЕГЭ.

import { ATOMIC_MASS, toSub } from './chemReactionEngine.js?v=1.4.41';

export const ORGANIC_VALENCE = {
    C: 4, N: 3, O: 2, S: 2, P: 3, F: 1, Cl: 1, Br: 1, I: 1, H: 1, NO2: 1,
};

export const ATOM_COLORS = {
    C:   { light: '#0f172a', dark: '#f1f5f9' },
    H:   { light: '#475569', dark: '#cbd5e1' },
    O:   { light: '#dc2626', dark: '#f87171' },
    N:   { light: '#2563eb', dark: '#60a5fa' },
    Cl:  { light: '#059669', dark: '#34d399' },
    Br:  { light: '#9a3412', dark: '#fb923c' },
    F:   { light: '#0d9488', dark: '#2dd4bf' },
    I:   { light: '#7c3aed', dark: '#c084fc' },
    S:   { light: '#ca8a04', dark: '#facc15' },
    NO2: { light: '#2563eb', dark: '#60a5fa' },
};

export function cloneMolecule(mol) {
    return JSON.parse(JSON.stringify(mol));
}

// Хелперы для чистой сборки пресетов
function makeMol() {
    let ai = 1, bi = 1;
    const atoms = [];
    const bonds = [];
    const addA = (el, x, y) => {
        const id = `a${ai++}`;
        atoms.push({ id, el, x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) });
        return id;
    };
    const addB = (a, b, order = 1) => {
        const id = `b${bi++}`;
        bonds.push({ id, a, b, order });
        return id;
    };
    const addRing = (cx, cy, n = 6, r = 1.0, startDeg = -90, aromatic = false) => {
        const ids = [];
        for (let k = 0; k < n; k++) {
            const ang = (startDeg + (k * 360) / n) * Math.PI / 180;
            ids.push(addA('C', cx + r * Math.cos(ang), cy + r * Math.sin(ang)));
        }
        for (let k = 0; k < n; k++) {
            const ord = (aromatic && k % 2 === 0) ? 2 : 1;
            addB(ids[k], ids[(k + 1) % n], ord);
        }
        return ids;
    };
    return { atoms, bonds, addA, addB, addRing };
}

export const ORGANIC_PRESETS = [
    {
        id: 'ethanol',
        name: 'Этанол',
        formulaHint: 'C₂H₅OH',
        build: () => {
            const m = makeMol();
            const c1 = m.addA('C', -1.0, 0.25);
            const c2 = m.addA('C', 0.0, -0.25);
            const o1 = m.addA('O', 1.0, 0.25);
            m.addB(c1, c2, 1); m.addB(c2, o1, 1);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'acetic_acid',
        name: 'Уксусная кислота',
        formulaHint: 'CH₃COOH',
        build: () => {
            const m = makeMol();
            const c1 = m.addA('C', -1.0, 0.0);
            const c2 = m.addA('C', 0.1, 0.0);
            const o1 = m.addA('O', 0.65, -0.92);
            const o2 = m.addA('O', 0.95, 0.62);
            m.addB(c1, c2, 1); m.addB(c2, o1, 2); m.addB(c2, o2, 1);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'benzene',
        name: 'Бензол',
        formulaHint: 'C₆H₆',
        build: () => {
            const m = makeMol();
            m.addRing(0, 0, 6, 1.0, -90, true);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'toluene',
        name: 'Толуол',
        formulaHint: 'C₆H₅CH₃',
        build: () => {
            const m = makeMol();
            const ring = m.addRing(-0.3, 0, 6, 1.0, -90, true);
            const ch3 = m.addA('C', -0.3, -2.0);
            m.addB(ring[0], ch3, 1);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'phenol',
        name: 'Фенол',
        formulaHint: 'C₆H₅OH',
        build: () => {
            const m = makeMol();
            const ring = m.addRing(-0.35, 0, 6, 1.0, -90, true);
            const oh = m.addA('O', -0.35 + 1.73, -0.5);
            m.addB(ring[1], oh, 1);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'aniline',
        name: 'Анилин',
        formulaHint: 'C₆H₅NH₂',
        build: () => {
            const m = makeMol();
            const ring = m.addRing(-0.35, 0, 6, 1.0, -90, true);
            const n = m.addA('N', -0.35 + 1.73, -0.5);
            m.addB(ring[1], n, 1);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'glycine',
        name: 'Глицин (аминокислота)',
        formulaHint: 'H₂N–CH₂–COOH',
        build: () => {
            const m = makeMol();
            const n = m.addA('N', -1.8, 0.35);
            const c1 = m.addA('C', -0.8, -0.2);
            const c2 = m.addA('C', 0.25, 0.35);
            const o1 = m.addA('O', 0.25, 1.35);
            const o2 = m.addA('O', 1.2, -0.2);
            m.addB(n, c1, 1); m.addB(c1, c2, 1); m.addB(c2, o1, 2); m.addB(c2, o2, 1);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'butadiene',
        name: 'Бутадиен-1,3',
        formulaHint: 'CH₂=CH–CH=CH₂',
        build: () => {
            const m = makeMol();
            const c1 = m.addA('C', -1.5, 0.3);
            const c2 = m.addA('C', -0.5, -0.3);
            const c3 = m.addA('C', 0.5, 0.3);
            const c4 = m.addA('C', 1.5, -0.3);
            m.addB(c1, c2, 2); m.addB(c2, c3, 1); m.addB(c3, c4, 2);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'acetylene',
        name: 'Ацетилен (этин)',
        formulaHint: 'HC≡CH',
        build: () => {
            const m = makeMol();
            const c1 = m.addA('C', -0.65, 0);
            const c2 = m.addA('C', 0.65, 0);
            m.addB(c1, c2, 3);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'acetone',
        name: 'Ацетон (пропанон)',
        formulaHint: 'CH₃–CO–CH₃',
        build: () => {
            const m = makeMol();
            const c1 = m.addA('C', -1.0, 0.45);
            const c2 = m.addA('C', 0.0, -0.1);
            const c3 = m.addA('C', 1.0, 0.45);
            const o = m.addA('O', 0.0, -1.1);
            m.addB(c1, c2, 1); m.addB(c2, c3, 1); m.addB(c2, o, 2);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'isooctane',
        name: '2,2,4-Триметилпентан',
        formulaHint: 'C₈H₁₈ (изооктан)',
        build: () => {
            const m = makeMol();
            const c1 = m.addA('C', -2.0, 0.25);
            const c2 = m.addA('C', -1.0, -0.25);
            const c3 = m.addA('C', 0.0, 0.25);
            const c4 = m.addA('C', 1.0, -0.25);
            const c5 = m.addA('C', 2.0, 0.25);
            const m1 = m.addA('C', -1.45, -1.18);
            const m2 = m.addA('C', -0.55, -1.18);
            const m3 = m.addA('C', 1.0, -1.25);
            m.addB(c1, c2, 1); m.addB(c2, c3, 1); m.addB(c3, c4, 1); m.addB(c4, c5, 1);
            m.addB(c2, m1, 1); m.addB(c2, m2, 1); m.addB(c4, m3, 1);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
    {
        id: 'tnt',
        name: '2,4,6-Тринитротолуол (ТНТ)',
        formulaHint: 'C₇H₅N₃O₆',
        build: () => {
            const m = makeMol();
            const ring = m.addRing(0, 0, 6, 1.0, -90, true);
            const ch3 = m.addA('C', 0, -2.0);
            const n1 = m.addA('NO2', 1.73, -0.98);
            const n2 = m.addA('NO2', 0, 2.0);
            const n3 = m.addA('NO2', -1.73, -0.98);
            m.addB(ring[0], ch3, 1);
            m.addB(ring[1], n1, 1);
            m.addB(ring[3], n2, 1);
            m.addB(ring[5], n3, 1);
            return { atoms: m.atoms, bonds: m.bonds };
        },
    },
];

export function createDefaultOrganicMolecule(presetId = 'acetic_acid') {
    const pr = ORGANIC_PRESETS.find(p => p.id === presetId) || ORGANIC_PRESETS[0];
    return pr.build();
}

// ============================================================================
// 1. АНАЛИЗ МОЛЕКУЛЫ: ВАЛЕНТНОСТЬ, АРОМАТИКА, БРУТТО-ФОРМУЛА, КЛАСС ВЕЩЕСТВА
// ============================================================================
export function detectAromaticSixRings(mol) {
    const atoms = mol.atoms || [];
    const bonds = mol.bonds || [];
    const atomMap = new Map(atoms.map(a => [a.id, a]));
    const adj = new Map(atoms.map(a => [a.id, []]));
    for (const b of bonds) {
        if (!adj.has(b.a) || !adj.has(b.b)) continue;
        adj.get(b.a).push({ to: b.b, order: b.order || 1, bond: b });
        adj.get(b.b).push({ to: b.a, order: b.order || 1, bond: b });
    }

    const foundKeys = new Set();
    const rings = [];

    for (const start of atoms) {
        if (start.el !== 'C') continue;
        const dfs = (cur, path, bondOrders) => {
            if (path.length === 6) {
                const closeEdge = (adj.get(cur) || []).find(e => e.to === start.id);
                if (!closeEdge) return;
                const allOrd = [...bondOrders, closeEdge.order];
                // Проверяем чередование 1,2,1,2,1,2 (бензольное кольцо!)
                const alt1 = allOrd.every((o, i) => o === (i % 2 === 0 ? 1 : 2));
                const alt2 = allOrd.every((o, i) => o === (i % 2 === 0 ? 2 : 1));
                if (!alt1 && !alt2) return;
                const key = [...path].sort().join(',');
                if (foundKeys.has(key)) return;
                foundKeys.add(key);
                let cx = 0, cy = 0;
                for (const id of path) {
                    const a = atomMap.get(id);
                    cx += a.x; cy += a.y;
                }
                cx /= 6; cy /= 6;
                let avgR = 0;
                for (const id of path) {
                    const a = atomMap.get(id);
                    avgR += Math.hypot(a.x - cx, a.y - cy);
                }
                avgR /= 6;
                rings.push({ ids: [...path], cx, cy, r: avgR });
                return;
            }
            for (const e of (adj.get(cur) || [])) {
                if (path.includes(e.to)) continue;
                const nb = atomMap.get(e.to);
                if (!nb || nb.el !== 'C') continue;
                if (e.order !== 1 && e.order !== 2) continue;
                if (bondOrders.length > 0 && bondOrders[bondOrders.length - 1] === e.order) continue;
                dfs(e.to, [...path, e.to], [...bondOrders, e.order]);
            }
        };
        dfs(start.id, [start.id], []);
    }
    return rings;
}

export function analyzeOrganicMolecule(mol) {
    const atoms = mol.atoms || [];
    const bonds = mol.bonds || [];
    const atomMap = new Map(atoms.map(a => [a.id, a]));
    const adj = new Map(atoms.map(a => [a.id, []]));

    for (const b of bonds) {
        if (!atomMap.has(b.a) || !atomMap.has(b.b)) continue;
        const ord = Math.max(1, Math.min(3, Number(b.order) || 1));
        adj.get(b.a).push({ to: b.b, order: ord, bond: b });
        adj.get(b.b).push({ to: b.a, order: ord, bond: b });
    }

    const counts = {};
    const atomInfo = new Map();
    const valenceWarnings = [];

    for (const a of atoms) {
        const inc = adj.get(a.id) || [];
        const bondSum = inc.reduce((s, e) => s + e.order, 0);
        const val = ORGANIC_VALENCE[a.el] ?? 4;
        const implicitH = Math.max(0, val - bondSum);
        const overValence = bondSum > val;
        if (overValence) valenceWarnings.push(`${a.el}: связей ${bondSum} > ${val}`);

        atomInfo.set(a.id, { bondSum, val, implicitH, overValence, neighbors: inc });

        if (a.el === 'NO2') {
            counts.N = (counts.N || 0) + 1;
            counts.O = (counts.O || 0) + 2;
        } else {
            counts[a.el] = (counts[a.el] || 0) + 1;
        }
        if (implicitH > 0) counts.H = (counts.H || 0) + implicitH;
    }

    // Брутто-формула по системе Хилла (C, H, затем алфавит)
    const keys = Object.keys(counts).filter(k => counts[k] > 0);
    const orderedKeys = [];
    if (counts.C) orderedKeys.push('C');
    if (counts.H) orderedKeys.push('H');
    keys.filter(k => k !== 'C' && k !== 'H').sort().forEach(k => orderedKeys.push(k));

    const formula = orderedKeys.map(el => `${el}${counts[el] > 1 ? toSub(counts[el]) : ''}`).join('') || '—';

    let molarMass = 0;
    for (const [el, cnt] of Object.entries(counts)) {
        molarMass += (ATOMIC_MASS[el] || 0) * cnt;
    }

    const aromaticRings = detectAromaticSixRings(mol);
    const aromaticAtomSet = new Set(aromaticRings.flatMap(r => r.ids));

    // Определение класса органического соединения (ОГЭ/ЕГЭ)
    let hasCOOH = false, hasEster = false, hasAldehyde = false, hasKetone = false;
    let hasPhenol = false, hasAlcohol = false, hasAmine = false, hasNitro = false, hasHalogen = false;
    let hasDoubleCC = false, hasTripleCC = false, doubleCCCount = 0;

    for (const a of atoms) {
        const info = atomInfo.get(a.id);
        if (a.el === 'NO2') hasNitro = true;
        if (['F', 'Cl', 'Br', 'I'].includes(a.el)) hasHalogen = true;
        if (a.el === 'N') hasAmine = true;
        if (a.el === 'O' && info.implicitH === 1) {
            const nbC = info.neighbors.find(e => atomMap.get(e.to)?.el === 'C');
            if (nbC) {
                const cInfo = atomInfo.get(nbC.to);
                const hasDblO = cInfo?.neighbors.some(e => e.order === 2 && atomMap.get(e.to)?.el === 'O');
                if (hasDblO) hasCOOH = true;
                else if (aromaticAtomSet.has(nbC.to)) hasPhenol = true;
                else hasAlcohol = true;
            }
        }
        if (a.el === 'C') {
            const dblO = info.neighbors.find(e => e.order === 2 && atomMap.get(e.to)?.el === 'O');
            if (dblO) {
                const singleO = info.neighbors.find(e => e.order === 1 && atomMap.get(e.to)?.el === 'O');
                if (singleO) {
                    const oInfo = atomInfo.get(singleO.to);
                    if (oInfo?.implicitH === 1) hasCOOH = true;
                    else if ((oInfo?.neighbors.length || 0) >= 2) hasEster = true;
                } else if (info.implicitH >= 1) {
                    hasAldehyde = true;
                } else {
                    hasKetone = true;
                }
            }
        }
    }

    for (const b of bonds) {
        const a1 = atomMap.get(b.a), a2 = atomMap.get(b.b);
        if (!a1 || !a2 || a1.el !== 'C' || a2.el !== 'C') continue;
        if (aromaticAtomSet.has(b.a) && aromaticAtomSet.has(b.b)) continue;
        if (b.order === 2) { hasDoubleCC = true; doubleCCCount++; }
        if (b.order === 3) hasTripleCC = true;
    }

    // Проверка на наличие циклов (E - V + components > 0)
    const visited = new Set();
    let comps = 0;
    for (const a of atoms) {
        if (visited.has(a.id)) continue;
        comps++;
        const q = [a.id];
        visited.add(a.id);
        while (q.length) {
            const cur = q.shift();
            for (const e of (adj.get(cur) || [])) {
                if (!visited.has(e.to)) { visited.add(e.to); q.push(e.to); }
            }
        }
    }
    const ringCount = Math.max(0, bonds.length - atoms.length + comps);

    let compoundClass = 'Органическое соединение';
    if (atoms.length === 0) compoundClass = 'Пустой холст';
    else if (hasCOOH && hasAmine) compoundClass = 'Аминокислота';
    else if (hasCOOH) compoundClass = 'Карбоновая кислота';
    else if (hasEster) compoundClass = 'Сложный эфир';
    else if (hasAldehyde) compoundClass = 'Альдегид';
    else if (hasKetone) compoundClass = 'Кетон';
    else if (hasPhenol) compoundClass = 'Фенол';
    else if (hasAlcohol) compoundClass = 'Спирт';
    else if (hasNitro && aromaticRings.length) compoundClass = 'Нитроарен';
    else if (hasNitro) compoundClass = 'Нитросоединение';
    else if (hasAmine && aromaticRings.length) compoundClass = 'Ароматический амин';
    else if (hasAmine) compoundClass = 'Амин';
    else if (hasHalogen) compoundClass = aromaticRings.length ? 'Галогенарен' : 'Галогеналкан / галогенпроизводное';
    else if (aromaticRings.length) compoundClass = 'Арен (ароматический углеводород)';
    else if (hasTripleCC) compoundClass = 'Алкин';
    else if (doubleCCCount >= 2) compoundClass = 'Алкадиен';
    else if (hasDoubleCC) compoundClass = 'Алкен';
    else if (ringCount > 0 && counts.C) compoundClass = 'Циклоалкан';
    else if (counts.C) compoundClass = 'Алкан';

    return {
        formula,
        counts,
        molarMass: Number(molarMass.toFixed(1)),
        compoundClass,
        atomInfo,
        aromaticRings,
        aromaticAtomSet,
        valenceWarnings,
        ringCount,
    };
}

// ============================================================================
// 2. УМНОЕ ДОБАВЛЕНИЕ АТОМОВ, ФУНКЦИОНАЛЬНЫХ ГРУПП И ЦИКЛОВ ПОД ИДЕАЛЬНЫМ УГЛОМ
// ============================================================================
function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function pickIdealSproutAngle(mol, atomId) {
    const atomMap = new Map((mol.atoms || []).map(a => [a.id, a]));
    const a = atomMap.get(atomId);
    if (!a) return 0;

    const nbAngles = [];
    let hasTriple = false;
    for (const b of (mol.bonds || [])) {
        let other = null;
        if (b.a === atomId) other = atomMap.get(b.b);
        else if (b.b === atomId) other = atomMap.get(b.a);
        if (!other) continue;
        if (b.order === 3) hasTriple = true;
        nbAngles.push(Math.atan2(other.y - a.y, other.x - a.x));
    }

    if (nbAngles.length === 0) return -Math.PI / 6; // лёгкий зигзаг вправо-вверх
    if (nbAngles.length === 1) {
        const base = nbAngles[0];
        if (hasTriple) return base + Math.PI; // линейный sp-угол 180°!
        // Зигзаг: если сосед левее и ниже -> идём правее и ниже (+120°), иначе (-120°)
        const c1 = base + (2 * Math.PI) / 3;
        const c2 = base - (2 * Math.PI) / 3;
        // Выбираем угол, ведущий правее (cos больше) или с большим запасом от других атомов
        const score = (ang) => {
            const nx = a.x + Math.cos(ang), ny = a.y + Math.sin(ang);
            let minD = 99;
            for (const o of mol.atoms) {
                if (o.id === atomId) continue;
                minD = Math.min(minD, Math.hypot(o.x - nx, o.y - ny));
            }
            return minD * 3 + Math.cos(ang) * 0.4;
        };
        return score(c1) >= score(c2) ? c1 : c2;
    }

    // 2+ соседа: ищем биссектрису наибольшего углового сектора!
    const sorted = [...nbAngles].sort((u, v) => u - v);
    let bestGap = -1;
    let bestAng = 0;
    for (let i = 0; i < sorted.length; i++) {
        const a1 = sorted[i];
        const a2 = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + Math.PI * 2;
        const gap = a2 - a1;
        if (gap > bestGap) {
            bestGap = gap;
            bestAng = a1 + gap * 0.5;
        }
    }
    return bestAng;
}

export function addTemplateToMolecule(mol, kind, targetAtomId = null, dropWorld = { x: 0, y: 0 }) {
    const atomMap = new Map((mol.atoms || []).map(a => [a.id, a]));
    const baseAtom = targetAtomId ? atomMap.get(targetAtomId) : null;
    const addA = (el, x, y) => {
        const id = uid('a');
        mol.atoms.push({ id, el, x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) });
        return id;
    };
    const addB = (a, b, order = 1) => {
        const id = uid('b');
        mol.bonds.push({ id, a, b, order });
        return id;
    };

    // Циклы: бензол, циклогексан, циклопентан, циклобутан, циклопропан
    const ringSpec = {
        benzene:      { n: 6, aromatic: true },
        cyclohexane:  { n: 6, aromatic: false },
        cyclopentane: { n: 5, aromatic: false },
        cyclobutane:  { n: 4, aromatic: false },
        cyclopropane: { n: 3, aromatic: false },
    }[kind];

    if (ringSpec) {
        const { n, aromatic } = ringSpec;
        const r = n === 3 ? 0.65 : (n === 4 ? 0.78 : (n === 5 ? 0.88 : 1.0));
        if (baseAtom) {
            const ang = pickIdealSproutAngle(mol, baseAtom.id);
            const cx = baseAtom.x + Math.cos(ang) * (1.0 + r);
            const cy = baseAtom.y + Math.sin(ang) * (1.0 + r);
            const startAng = ang + Math.PI; // вершина 0 смотрит точно к baseAtom!
            const ids = [];
            for (let k = 0; k < n; k++) {
                const a = startAng + (k * Math.PI * 2) / n;
                ids.push(addA('C', cx + r * Math.cos(a), cy + r * Math.sin(a)));
            }
            for (let k = 0; k < n; k++) addB(ids[k], ids[(k + 1) % n], (aromatic && k % 2 === 0) ? 2 : 1);
            addB(baseAtom.id, ids[0], 1);
            return ids[0];
        }
        const cx = dropWorld.x, cy = dropWorld.y;
        const ids = [];
        for (let k = 0; k < n; k++) {
            const a = -Math.PI / 2 + (k * Math.PI * 2) / n;
            ids.push(addA('C', cx + r * Math.cos(a), cy + r * Math.sin(a)));
        }
        for (let k = 0; k < n; k++) addB(ids[k], ids[(k + 1) % n], (aromatic && k % 2 === 0) ? 2 : 1);
        return ids[0];
    }

    // Функциональные группы, присоединяемые к атому или на пустой холст
    const ang = baseAtom ? pickIdealSproutAngle(mol, baseAtom.id) : 0;
    const ox = baseAtom ? baseAtom.x : dropWorld.x;
    const oy = baseAtom ? baseAtom.y : dropWorld.y;

    if (kind === 'COOH') {
        const cId = baseAtom ? addA('C', ox + Math.cos(ang), oy + Math.sin(ang)) : addA('C', ox, oy);
        if (baseAtom) addB(baseAtom.id, cId, 1);
        const o1 = addA('O', (baseAtom ? ox + Math.cos(ang) : ox) + Math.cos(ang - Math.PI / 3), (baseAtom ? oy + Math.sin(ang) : oy) + Math.sin(ang - Math.PI / 3));
        const o2 = addA('O', (baseAtom ? ox + Math.cos(ang) : ox) + Math.cos(ang + Math.PI / 3), (baseAtom ? oy + Math.sin(ang) : oy) + Math.sin(ang + Math.PI / 3));
        addB(cId, o1, 2);
        addB(cId, o2, 1);
        return cId;
    }
    if (kind === 'CHO') {
        const cId = baseAtom ? addA('C', ox + Math.cos(ang), oy + Math.sin(ang)) : addA('C', ox, oy);
        if (baseAtom) addB(baseAtom.id, cId, 1);
        const o1 = addA('O', (baseAtom ? ox + Math.cos(ang) : ox) + Math.cos(ang - Math.PI / 3), (baseAtom ? oy + Math.sin(ang) : oy) + Math.sin(ang - Math.PI / 3));
        addB(cId, o1, 2);
        return cId;
    }
    if (kind === 'CO') {
        if (baseAtom) {
            const oId = addA('O', ox + Math.cos(ang), oy + Math.sin(ang));
            addB(baseAtom.id, oId, 2);
            return oId;
        }
        const cId = addA('C', ox, oy);
        const oId = addA('O', ox, oy - 1.0);
        addB(cId, oId, 2);
        return cId;
    }
    if (kind === 'C2') {
        const c1 = baseAtom ? addA('C', ox + Math.cos(ang), oy + Math.sin(ang)) : addA('C', ox - 0.5, oy);
        if (baseAtom) addB(baseAtom.id, c1, 1);
        const a2 = ang + (Math.sin(ang) >= 0 ? -Math.PI / 3 : Math.PI / 3);
        const p1 = mol.atoms[mol.atoms.length - 1];
        const c2 = addA('C', p1.x + Math.cos(a2), p1.y + Math.sin(a2));
        addB(c1, c2, 1);
        return c2;
    }

    // Одиночные атомы / группы (C, OH->O, NH2->N, Cl, Br, F, S, NO2)
    const elMap = { OH: 'O', NH2: 'N', CH3: 'C' };
    const el = elMap[kind] || kind;
    if (baseAtom) {
        const id = addA(el, ox + Math.cos(ang), oy + Math.sin(ang));
        addB(baseAtom.id, id, 1);
        return id;
    }
    return addA(el, ox, oy);
}

// ============================================================================
// 3. ВЕКТОРНЫЙ РЕНДЕРЕР СТРУКТУРНОЙ ОРГАНИЧЕСКОЙ ФОРМУЛЫ (3 ШКОЛЬНЫХ СТИЛЯ!)
// ============================================================================
export function computeOrganicFitCamera(mol, w, h, topPad = 36, botPad = 40) {
    const atoms = mol.atoms || [];
    if (!atoms.length) return { pxPerUnit: 56, panX: 0, panY: 0 };
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const a of atoms) {
        minX = Math.min(minX, a.x); maxX = Math.max(maxX, a.x);
        minY = Math.min(minY, a.y); maxY = Math.max(maxY, a.y);
    }
    const spanX = Math.max(2.2, (maxX - minX) + 1.9);
    const spanY = Math.max(1.8, (maxY - minY) + 1.8);
    const availW = Math.max(120, w - 48);
    const availH = Math.max(100, h - topPad - botPad - 20);
    const pxPerUnit = Math.max(26, Math.min(72, Math.min(availW / spanX, availH / spanY)));
    const midX = (minX + maxX) * 0.5;
    const midY = (minY + maxY) * 0.5;
    return {
        pxPerUnit,
        panX: -midX * pxPerUnit,
        panY: -midY * pxPerUnit,
    };
}

function drawAtomLabel(ctx, text, x, y, color, bgCol, fontSize, showHalo = true) {
    ctx.save();
    ctx.font = `800 ${fontSize}px "Inter", sans-serif`;
    const tw = ctx.measureText(text).width;
    if (showHalo) {
        ctx.fillStyle = bgCol;
        const padX = 4.5, padY = 2.5;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(x - tw / 2 - padX, y - fontSize * 0.52 - padY, tw + padX * 2, fontSize * 1.04 + padY * 2, 5);
        else ctx.rect(x - tw / 2 - padX, y - fontSize * 0.52 - padY, tw + padX * 2, fontSize * 1.04 + padY * 2);
        ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
}

export function drawOrganicScene(ctx, data, w, h, opts = {}) {
    const dark = opts.theme === 'dark';
    const isEditor = !!opts.isEditor;
    const mol = data.molecule || { atoms: [], bonds: [] };
    const style = data.style || 'condensed'; // 'condensed' | 'skeletal' | 'expanded'
    const showNumbers = !!data.showNumbers;
    const showAromaticCircle = data.showAromaticCircle !== false;
    const selected = opts.selected || null; // { kind: 'atom'|'bond', id }
    const hover = opts.hover || null;
    const dragBond = opts.dragBond || null; // { fromId, sx, sy }

    const analysis = analyzeOrganicMolecule(mol);
    const hasTopTitle = !isEditor && data.showTitle !== false && !!data.title;
    const hasBotBar = !isEditor && data.showFormula !== false;
    const topPad = hasTopTitle ? 32 : 14;
    const botPad = hasBotBar ? 34 : 14;

    const cam = opts.camera || computeOrganicFitCamera(mol, w, h, topPad, botPad);
    const s = cam.pxPerUnit;
    const cx0 = w * 0.5 + (cam.panX || 0);
    const cy0 = topPad + (h - topPad - botPad) * 0.5 + (cam.panY || 0);
    const toSX = (wx) => cx0 + wx * s;
    const toSY = (wy) => cy0 + wy * s;
    const toWorld = (sx, sy) => ({ x: (sx - cx0) / s, y: (sy - cy0) / s });

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    const bgFill = dark ? '#0f172a' : '#ffffff';
    if (isEditor || !data.transparentBg) {
        ctx.fillStyle = bgFill;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(1, 1, w - 2, h - 2, isEditor ? 0 : 14);
        else ctx.rect(1, 1, w - 2, h - 2);
        ctx.fill();
        if (!isEditor) {
            ctx.strokeStyle = dark ? 'rgba(129, 140, 248, 0.34)' : 'rgba(79, 70, 229, 0.22)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
        }
    }

    // Сетка в редакторе
    if (isEditor) {
        const step = s;
        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.07)' : 'rgba(15,23,42,0.045)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = ((cx0 % step) + step) % step; x < w; x += step) {
            ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, h);
        }
        for (let y = ((cy0 % step) + step) % step; y < h; y += step) {
            ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(w, Math.round(y) + 0.5);
        }
        ctx.stroke();
    }

    const atomMap = new Map(mol.atoms.map(a => [a.id, a]));
    const aromaticBondKeys = new Set();
    if (showAromaticCircle) {
        for (const ring of analysis.aromaticRings) {
            for (let i = 0; i < ring.ids.length; i++) {
                const a = ring.ids[i], b = ring.ids[(i + 1) % ring.ids.length];
                aromaticBondKeys.add(`${a}|${b}`);
                aromaticBondKeys.add(`${b}|${a}`);
            }
        }
    }

    const bondCol = dark ? '#cbd5e1' : '#1e293b';
    const selCol = '#2563eb';
    const hovCol = '#4f46e5';

    // 1. Связи (1, 2, 3 или ароматические)
    for (const b of mol.bonds) {
        const a1 = atomMap.get(b.a), a2 = atomMap.get(b.b);
        if (!a1 || !a2) continue;
        const x1 = toSX(a1.x), y1 = toSY(a1.y);
        const x2 = toSX(a2.x), y2 = toSY(a2.y);
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const isSel = selected?.kind === 'bond' && selected.id === b.id;
        const isHov = hover?.kind === 'bond' && hover.id === b.id;
        const isAromBond = showAromaticCircle && aromaticBondKeys.has(`${b.a}|${b.b}`);
        const ord = isAromBond ? 1 : (b.order || 1);

        ctx.save();
        ctx.strokeStyle = isSel ? selCol : (isHov ? hovCol : bondCol);
        ctx.lineWidth = isSel ? 3.2 : (isHov ? 2.8 : 2.2);
        ctx.lineCap = 'round';

        const gap = Math.max(4, Math.min(6.5, s * 0.11));
        if (ord === 1) {
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        } else if (ord === 2) {
            ctx.beginPath();
            ctx.moveTo(x1 + nx * gap * 0.55, y1 + ny * gap * 0.55);
            ctx.lineTo(x2 + nx * gap * 0.55, y2 + ny * gap * 0.55);
            ctx.moveTo(x1 - nx * gap * 0.55, y1 - ny * gap * 0.55);
            ctx.lineTo(x2 - nx * gap * 0.55, y2 - ny * gap * 0.55);
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
            ctx.moveTo(x1 + nx * gap, y1 + ny * gap); ctx.lineTo(x2 + nx * gap, y2 + ny * gap);
            ctx.moveTo(x1 - nx * gap, y1 - ny * gap); ctx.lineTo(x2 - nx * gap, y2 - ny * gap);
            ctx.stroke();
        }
        ctx.restore();
    }

    // 2. Ароматические кольца (круг внутри бензольного шестиугольника!)
    if (showAromaticCircle) {
        for (const ring of analysis.aromaticRings) {
            ctx.save();
            ctx.strokeStyle = bondCol;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.arc(toSX(ring.cx), toSY(ring.cy), ring.r * s * 0.62, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }

    // 3. Явные связи C–H / O–H / N–H в режиме «Полная структурная»!
    if (style === 'expanded') {
        const hLen = Math.max(22, s * 0.56);
        const hFont = Math.max(11, Math.min(14, s * 0.24));
        for (const a of mol.atoms) {
            const info = analysis.atomInfo.get(a.id);
            if (!info || info.implicitH <= 0) continue;
            const ax = toSX(a.x), ay = toSY(a.y);
            const nbAngles = info.neighbors.map(e => {
                const nb = atomMap.get(e.to);
                return nb ? Math.atan2(nb.y - a.y, nb.x - a.x) : 0;
            }).sort((u, v) => u - v);

            // Находим наибольший открытый сектор и равномерно распределяем в нём H
            let startAng = -Math.PI / 2, span = Math.PI * 2;
            if (nbAngles.length === 1) {
                startAng = nbAngles[0] + 0.65;
                span = Math.PI * 2 - 1.3;
            } else if (nbAngles.length >= 2) {
                let bestG = -1, bestA = 0;
                for (let i = 0; i < nbAngles.length; i++) {
                    const a1 = nbAngles[i];
                    const a2 = i + 1 < nbAngles.length ? nbAngles[i + 1] : nbAngles[0] + Math.PI * 2;
                    if (a2 - a1 > bestG) { bestG = a2 - a1; bestA = a1; }
                }
                startAng = bestA + bestG * 0.18;
                span = bestG * 0.64;
            }
            const hCount = info.implicitH;
            for (let k = 0; k < hCount; k++) {
                const ang = hCount === 1
                    ? (nbAngles.length === 0 ? -Math.PI / 2 : startAng + span * 0.5)
                    : (nbAngles.length === 0 ? (k * Math.PI * 2) / hCount : startAng + (span * k) / (hCount - 1));
                const hx = ax + Math.cos(ang) * hLen;
                const hy = ay + Math.sin(ang) * hLen;
                ctx.save();
                ctx.strokeStyle = dark ? 'rgba(148,163,184,0.75)' : 'rgba(71,85,105,0.78)';
                ctx.lineWidth = 1.65;
                ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hx, hy); ctx.stroke();
                ctx.restore();
                drawAtomLabel(ctx, 'H', hx, hy, dark ? '#cbd5e1' : '#475569', bgFill, hFont, !data.transparentBg || isEditor);
            }
        }
    }

    // 4. Живая протягиваемая связь (если пользователь тянет от атома к атому)
    if (isEditor && dragBond) {
        const fromA = atomMap.get(dragBond.fromId);
        if (fromA) {
            ctx.save();
            ctx.strokeStyle = '#2563eb';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(toSX(fromA.x), toSY(fromA.y));
            ctx.lineTo(dragBond.sx, dragBond.sy);
            ctx.stroke();
            ctx.restore();
        }
    }

    // 5. Атомы и подписи (CH₃, CH₂, OH, NH₂, NO₂...)
    const fontSize = Math.max(12.5, Math.min(17.5, s * 0.30));
    let cNum = 0;
    for (const a of mol.atoms) {
        const info = analysis.atomInfo.get(a.id) || { implicitH: 0, overValence: false };
        const sx = toSX(a.x), sy = toSY(a.y);
        const isSel = selected?.kind === 'atom' && selected.id === a.id;
        const isHov = hover?.kind === 'atom' && hover.id === a.id;
        if (a.el === 'C') cNum++;

        // Подсветка выделения / наведения / ошибки валентности
        if (info.overValence) {
            ctx.save();
            ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.arc(sx, sy, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
        } else if (isSel || isHov) {
            ctx.save();
            ctx.fillStyle = isSel ? 'rgba(37, 99, 235, 0.16)' : 'rgba(79, 70, 229, 0.12)';
            ctx.strokeStyle = isSel ? '#2563eb' : '#6366f1';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(sx, sy, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
        }

        // Решаем, какой текст рисовать в узле
        let label = '';
        if (a.el === 'NO2') {
            label = 'NO₂';
        } else if (style === 'skeletal') {
            if (a.el !== 'C' || info.neighbors.length === 0) {
                const hStr = info.implicitH > 0 ? (info.implicitH === 1 ? 'H' : `H${toSub(info.implicitH)}`) : '';
                label = `${a.el}${hStr}`;
            }
        } else if (style === 'expanded') {
            label = a.el;
        } else {
            // condensed: полуструктурный школьный стиль (CH₃, CH₂, CH, C, OH, NH₂)
            // Для бензольного кольца в condensed тоже аккуратно оставляем чистый шестиугольник (или CH если одиночный), либо показываем C/CH если не в ароматическом кольце!
            const inArom = showAromaticCircle && analysis.aromaticAtomSet.has(a.id);
            if (!inArom) {
                const hStr = info.implicitH > 0 ? (info.implicitH === 1 ? 'H' : `H${toSub(info.implicitH)}`) : '';
                // Для ОН/NH₂ слева от соседа пишем HO / H₂N, справа — OH / NH₂
                const leftSide = info.neighbors.length === 1 && (atomMap.get(info.neighbors[0].to)?.x ?? a.x) > a.x + 0.15;
                label = (leftSide && (a.el === 'O' || a.el === 'N' || a.el === 'S') && hStr)
                    ? `${hStr}${a.el}`
                    : `${a.el}${hStr}`;
            }
        }

        if (label) {
            const colObj = ATOM_COLORS[a.el] || ATOM_COLORS.C;
            const col = dark ? colObj.dark : colObj.light;
            drawAtomLabel(ctx, label, sx, sy, col, bgFill, fontSize, true);
        }

        // Нумерация атомов углерода (полезно для номенклатуры ИЮПАК!)
        if (showNumbers && a.el === 'C') {
            ctx.save();
            ctx.font = '800 10px "Inter", sans-serif';
            ctx.fillStyle = '#4f46e5';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'bottom';
            ctx.fillText(String(cNum), sx + 9, sy - 7);
            ctx.restore();
        }
    }

    // 6. Заголовок и строка формулы на доске
    if (hasTopTitle) {
        ctx.font = '800 13px "Inter", sans-serif';
        ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(data.title, w / 2, 17, w - 24);
    }

    if (hasBotBar && mol.atoms.length > 0) {
        ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.88)' : 'rgba(241, 245, 249, 0.92)';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(2, h - botPad + 2, w - 4, botPad - 4, [0, 0, 12, 12]);
        else ctx.rect(2, h - botPad + 2, w - 4, botPad - 4);
        ctx.fill();

        const summary = `${analysis.formula}  •  M = ${analysis.molarMass} г/моль  •  ${analysis.compoundClass}`;
        ctx.font = '700 11.5px "Inter", sans-serif';
        ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(summary, w / 2, h - botPad * 0.5 + 1, w - 24);
    }

    ctx.restore();
    return { analysis, cam, toSX, toSY, toWorld };
}

function distToSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-6) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTestOrganic(mol, sx, sy, geom) {
    if (!geom || !mol) return null;
    const { toSX, toSY } = geom;
    for (let i = mol.atoms.length - 1; i >= 0; i--) {
        const a = mol.atoms[i];
        if (Math.hypot(sx - toSX(a.x), sy - toSY(a.y)) <= 16) {
            return { kind: 'atom', id: a.id, item: a };
        }
    }
    const atomMap = new Map(mol.atoms.map(a => [a.id, a]));
    for (let i = mol.bonds.length - 1; i >= 0; i--) {
        const b = mol.bonds[i];
        const a1 = atomMap.get(b.a), a2 = atomMap.get(b.b);
        if (!a1 || !a2) continue;
        if (distToSeg(sx, sy, toSX(a1.x), toSY(a1.y), toSX(a2.x), toSY(a2.y)) <= 10) {
            return { kind: 'bond', id: b.id, item: b };
        }
    }
    return null;
}
