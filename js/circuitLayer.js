// --- START OF FILE js/circuitLayer.js ---
// Интерактивный конструктор электрических схем (физика ОГЭ/ЕГЭ) с обозначениями по ГОСТу
// и реальным решателем цепей постоянного тока (метод узловых потенциалов / MNA):
// расчёт токов I, напряжений U, мощностей P и эквивалентного сопротивления R_общ.

import { cloneLayersForAction, createTextImage } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

export const CIRCUIT_COMPONENTS = [
    { id: 'wire',      name: 'Провод',        unit: '',    defaultVal: 0,  short: 'Провод' },
    { id: 'resistor',  name: 'Резистор (R)',  unit: 'Ом',  defaultVal: 10, short: 'R' },
    { id: 'battery',   name: 'Источник (U)',  unit: 'В',   defaultVal: 12, short: 'U' },
    { id: 'lamp',      name: 'Лампа',         unit: 'Ом',  defaultVal: 12, short: 'L' },
    { id: 'switch',    name: 'Ключ (K)',      unit: '',    defaultVal: 1,  short: 'K' }, // value 1 = замкнут, 0 = разомкнут
    { id: 'ammeter',   name: 'Амперметр (A)', unit: 'А',   defaultVal: 0,  short: 'A' },
    { id: 'voltmeter', name: 'Вольтметр (V)', unit: 'В',   defaultVal: 0,  short: 'V' },
    { id: 'capacitor', name: 'Конденсатор',   unit: 'мкФ', defaultVal: 10, short: 'C' },
    { id: 'rheostat',  name: 'Реостат',       unit: 'Ом',  defaultVal: 20, short: 'Rр' },
];

export const CIRCUIT_PRESETS = [
    {
        id: 'series',
        name: 'Последовательное (R₁ + R₂)',
        cols: 6, rows: 4,
        showValues: true,
        showSolved: true,
        elements: [
            { id: 'e1', type: 'battery',  x1: 1, y1: 3, x2: 1, y2: 1, value: 12, label: 'U' },
            { id: 'e2', type: 'ammeter',  x1: 1, y1: 1, x2: 2, y2: 1, value: 0,  label: 'A' },
            { id: 'e3', type: 'resistor', x1: 2, y1: 1, x2: 3, y2: 1, value: 4,  label: 'R₁' },
            { id: 'e4', type: 'resistor', x1: 3, y1: 1, x2: 4, y2: 1, value: 8,  label: 'R₂' },
            { id: 'e5', type: 'wire',     x1: 4, y1: 1, x2: 5, y2: 1, value: 0,  label: '' },
            { id: 'e6', type: 'wire',     x1: 5, y1: 1, x2: 5, y2: 3, value: 0,  label: '' },
            { id: 'e7', type: 'switch',   x1: 3, y1: 3, x2: 5, y2: 3, value: 1,  label: 'K' },
            { id: 'e8', type: 'wire',     x1: 1, y1: 3, x2: 3, y2: 3, value: 0,  label: '' },
            { id: 'e9', type: 'voltmeter',x1: 2, y1: 1, x2: 2, y2: 2, value: 0,  label: '' },
            { id: 'e10',type: 'voltmeter',x1: 2, y1: 2, x2: 3, y2: 2, value: 0,  label: 'V₁' },
            { id: 'e11',type: 'wire',     x1: 3, y1: 2, x2: 3, y2: 1, value: 0,  label: '' },
        ],
    },
    {
        id: 'parallel',
        name: 'Параллельное (R₁ ∥ R₂)',
        cols: 6, rows: 4,
        showValues: true,
        showSolved: true,
        elements: [
            { id: 'p1', type: 'battery',  x1: 1, y1: 3, x2: 1, y2: 1, value: 12, label: 'U' },
            { id: 'p2', type: 'ammeter',  x1: 1, y1: 1, x2: 2, y2: 1, value: 0,  label: 'A' },
            { id: 'p3', type: 'resistor', x1: 2, y1: 1, x2: 4, y2: 1, value: 6,  label: 'R₁' },
            { id: 'p4', type: 'wire',     x1: 2, y1: 1, x2: 2, y2: 2, value: 0,  label: '' },
            { id: 'p5', type: 'resistor', x1: 2, y1: 2, x2: 4, y2: 2, value: 12, label: 'R₂' },
            { id: 'p6', type: 'wire',     x1: 4, y1: 2, x2: 4, y2: 1, value: 0,  label: '' },
            { id: 'p7', type: 'wire',     x1: 4, y1: 1, x2: 5, y2: 1, value: 0,  label: '' },
            { id: 'p8', type: 'wire',     x1: 5, y1: 1, x2: 5, y2: 3, value: 0,  label: '' },
            { id: 'p9', type: 'switch',   x1: 3, y1: 3, x2: 5, y2: 3, value: 1,  label: 'K' },
            { id: 'p10',type: 'wire',     x1: 1, y1: 3, x2: 3, y2: 3, value: 0,  label: '' },
        ],
    },
    {
        id: 'mixed',
        name: 'Смешанное (R₁ + R₂ ∥ R₃)',
        cols: 6, rows: 4,
        showValues: true,
        showSolved: true,
        elements: [
            { id: 'm1', type: 'battery',  x1: 1, y1: 3, x2: 1, y2: 1, value: 18, label: 'U' },
            { id: 'm2', type: 'resistor', x1: 1, y1: 1, x2: 3, y2: 1, value: 5,  label: 'R₁' },
            { id: 'm3', type: 'resistor', x1: 3, y1: 1, x2: 5, y2: 1, value: 6,  label: 'R₂' },
            { id: 'm4', type: 'wire',     x1: 3, y1: 1, x2: 3, y2: 2, value: 0,  label: '' },
            { id: 'm5', type: 'resistor', x1: 3, y1: 2, x2: 5, y2: 2, value: 12, label: 'R₃' },
            { id: 'm6', type: 'wire',     x1: 5, y1: 2, x2: 5, y2: 1, value: 0,  label: '' },
            { id: 'm7', type: 'wire',     x1: 5, y1: 1, x2: 5, y2: 3, value: 0,  label: '' },
            { id: 'm8', type: 'wire',     x1: 1, y1: 3, x2: 5, y2: 3, value: 0,  label: '' },
        ],
    },
    {
        id: 'lamp-switch',
        name: 'Цепь с ключом и лампой',
        cols: 6, rows: 4,
        showValues: true,
        showSolved: true,
        elements: [
            { id: 'l1', type: 'battery',  x1: 1, y1: 3, x2: 1, y2: 1, value: 12, label: 'U' },
            { id: 'l2', type: 'rheostat', x1: 1, y1: 1, x2: 3, y2: 1, value: 6,  label: 'Rр' },
            { id: 'l3', type: 'lamp',     x1: 3, y1: 1, x2: 5, y2: 1, value: 6,  label: 'Л' },
            { id: 'l4', type: 'ammeter',  x1: 5, y1: 1, x2: 5, y2: 3, value: 0,  label: 'A' },
            { id: 'l5', type: 'switch',   x1: 3, y1: 3, x2: 5, y2: 3, value: 1,  label: 'K' },
            { id: 'l6', type: 'wire',     x1: 1, y1: 3, x2: 3, y2: 3, value: 0,  label: '' },
        ],
    },
    {
        id: 'empty',
        name: 'Чистая сетка',
        cols: 6, rows: 4,
        showValues: true,
        showSolved: false,
        elements: [
            { id: 'b1', type: 'battery',  x1: 1, y1: 3, x2: 1, y2: 1, value: 12, label: 'U' },
        ],
    },
];

// Исправляем вольтметр в пресете 'series': один провод слева, сам вольтметр внизу, провод справа
CIRCUIT_PRESETS[0].elements[8] = { id: 'e9', type: 'wire', x1: 2, y1: 1, x2: 2, y2: 2, value: 0, label: '' };

// --- Решатель линейных цепей постоянного тока (Modified Nodal Analysis + Гаусс) ---
function solveLinearSystem(A, b) {
    const n = b.length;
    const M = A.map((row, i) => [...row, b[i]]);
    for (let col = 0; col < n; col++) {
        let pivot = col;
        for (let r = col + 1; r < n; r++) {
            if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
        }
        if (Math.abs(M[pivot][col]) < 1e-12) return null;
        if (pivot !== col) { const tmp = M[col]; M[col] = M[pivot]; M[pivot] = tmp; }
        const div = M[col][col];
        for (let c = col; c <= n; c++) M[col][c] /= div;
        for (let r = 0; r < n; r++) {
            if (r === col) continue;
            const factor = M[r][col];
            if (Math.abs(factor) < 1e-14) continue;
            for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c];
        }
    }
    return M.map(row => row[n]);
}

function isPointStrictlyOnWire(px, py, w) {
    if (w.type !== 'wire') return false;
    if (w.y1 === w.y2 && py === w.y1) {
        return px > Math.min(w.x1, w.x2) && px < Math.max(w.x1, w.x2);
    }
    if (w.x1 === w.x2 && px === w.x1) {
        return py > Math.min(w.y1, w.y2) && py < Math.max(w.y1, w.y2);
    }
    return false;
}

function connectWiresAndTJunctions(elems, nodeCoords, uniteFn, includeAmmeters = false) {
    // 1. Соединяем концы проводов, замкнутых ключей (и амперметров, если нужно)
    elems.forEach(e => {
        if (e.type === 'wire' || (e.type === 'switch' && Number(e.value) !== 0) || (includeAmmeters && e.type === 'ammeter')) {
            uniteFn(`${e.x1},${e.y1}`, `${e.x2},${e.y2}`);
        }
    });
    // 2. Т-соединения: если любой узел (конец провода/элемента) касается середины провода,
    // электрически соединяем этот узел с проводом!
    elems.forEach(w => {
        if (w.type !== 'wire') return;
        const wk = `${w.x1},${w.y1}`;
        for (const pt of nodeCoords) {
            if (isPointStrictlyOnWire(pt.x, pt.y, w)) {
                uniteFn(pt.key, wk);
            }
        }
    });
}

export function solveCircuitDC(layer) {
    const elems = Array.isArray(layer?.elements) ? layer.elements : [];
    const batteries = elems.filter(e => e.type === 'battery');
    if (batteries.length === 0) {
        return { valid: false, reason: 'no-battery', byId: {}, totalI: 0, totalU: 0, totalR: null };
    }

    // Собираем уникальные узлы (x,y) и схлопываем идеальные провода / замкнутые ключи / Т-узлы (Union-Find)
    const nodeKeys = new Set();
    const nodeCoords = [];
    const addNode = (x, y) => {
        const key = `${x},${y}`;
        if (!nodeKeys.has(key)) {
            nodeKeys.add(key);
            nodeCoords.push({ x, y, key });
        }
    };
    elems.forEach(e => { addNode(e.x1, e.y1); addNode(e.x2, e.y2); });

    const parent = {};
    const parentWithA = {};
    nodeKeys.forEach(k => { parent[k] = k; parentWithA[k] = k; });
    const makeFind = (p) => (k) => { while (p[k] !== k) { p[k] = p[p[k]]; k = p[k]; } return k; };
    const makeUnite = (p, f) => (a, b) => { const ra = f(a), rb = f(b); if (ra !== rb) p[ra] = rb; };
    const find = makeFind(parent);
    const unite = makeUnite(parent, find);
    const findWithA = makeFind(parentWithA);
    const uniteWithA = makeUnite(parentWithA, findWithA);

    connectWiresAndTJunctions(elems, nodeCoords, unite, false);
    connectWiresAndTJunctions(elems, nodeCoords, uniteWithA, true);

    // Прямое КЗ источника (полюса замкнуты проводами/ключами или через амперметр) — ловим сразу до MNA!
    if (batteries.some(b => Number(b.value) !== 0 && find(`${b.x1},${b.y1}`) === find(`${b.x2},${b.y2}`))) {
        return { valid: false, reason: 'short', byId: {}, totalI: 0, totalU: 0, totalR: 0 };
    }
    if (batteries.some(b => Number(b.value) !== 0 && findWithA(`${b.x1},${b.y1}`) === findWithA(`${b.x2},${b.y2}`))) {
        return { valid: false, reason: 'short-ammeter', byId: {}, totalI: 0, totalU: 0, totalR: 0 };
    }

    // Земля = отрицательный полюс первой батарейки (x1, y1 -> минус, x2, y2 -> плюс)
    const gndRoot = find(`${batteries[0].x1},${batteries[0].y1}`);
    const superNodes = [];
    const rootToIdx = {};
    nodeKeys.forEach(k => {
        const r = find(k);
        if (r === gndRoot) return;
        if (rootToIdx[r] === undefined) {
            rootToIdx[r] = superNodes.length;
            superNodes.push(r);
        }
    });

    const N = superNodes.length;
    const M = batteries.length;
    const dim = N + M;
    if (dim === 0) return { valid: false, reason: 'short', byId: {}, totalI: 0, totalU: 0, totalR: 0 };

    const G = Array.from({ length: dim }, () => new Array(dim).fill(0));
    const rhs = new Array(dim).fill(0);

    // Малая проводимость на землю (1e-10) для изоляции висячих узлов без сингулярности
    for (let i = 0; i < N; i++) G[i][i] += 1e-10;

    const getIdx = (x, y) => {
        const r = find(`${x},${y}`);
        return r === gndRoot ? -1 : rootToIdx[r];
    };

    const addConductance = (i1, i2, g) => {
        if (i1 >= 0) G[i1][i1] += g;
        if (i2 >= 0) G[i2][i2] += g;
        if (i1 >= 0 && i2 >= 0) { G[i1][i2] -= g; G[i2][i1] -= g; }
    };

    // Резисторы, лампы, реостаты, амперметры (1e-4 Ом), вольтметры (1e7 Ом)
    elems.forEach(e => {
        const i1 = getIdx(e.x1, e.y1);
        const i2 = getIdx(e.x2, e.y2);
        if (i1 === i2) return;
        if (e.type === 'resistor' || e.type === 'lamp' || e.type === 'rheostat') {
            const R = Math.max(0.01, Number(e.value) || 10);
            addConductance(i1, i2, 1 / R);
        } else if (e.type === 'ammeter') {
            addConductance(i1, i2, 1 / 1e-4);
        } else if (e.type === 'voltmeter') {
            addConductance(i1, i2, 1 / 1e7);
        } else if (e.type === 'capacitor') {
            // В установившемся DC конденсатор = разрыв (1e9 Ом)
            addConductance(i1, i2, 1 / 1e9);
        }
    });

    // Источники напряжения (MNA)
    batteries.forEach((bat, bi) => {
        const iMinus = getIdx(bat.x1, bat.y1);
        const iPlus = getIdx(bat.x2, bat.y2);
        const row = N + bi;
        if (iPlus >= 0) { G[row][iPlus] = 1; G[iPlus][row] = 1; }
        if (iMinus >= 0) { G[row][iMinus] = -1; G[iMinus][row] = -1; }
        rhs[row] = Number(bat.value) || 0;
    });

    const sol = solveLinearSystem(G, rhs);
    if (!sol) {
        return { valid: false, reason: 'short', byId: {}, totalI: 0, totalU: 0, totalR: 0 };
    }

    const pot = (x, y) => {
        const idx = getIdx(x, y);
        return idx < 0 ? 0 : sol[idx];
    };

    const byId = {};
    elems.forEach(e => {
        const u = Math.abs(pot(e.x2, e.y2) - pot(e.x1, e.y1));
        let curI = 0;
        if (e.type === 'resistor' || e.type === 'lamp' || e.type === 'rheostat') {
            const R = Math.max(0.01, Number(e.value) || 10);
            curI = u / R;
        } else if (e.type === 'ammeter') {
            curI = u / 1e-4;
        } else if (e.type === 'battery') {
            const bi = batteries.indexOf(e);
            curI = bi >= 0 ? Math.abs(sol[N + bi]) : 0;
        }
        const cleanU = u < 1e-5 ? 0 : Number(u.toFixed(2));
        const cleanI = curI < 1e-5 ? 0 : Number(curI.toFixed(2));
        const cleanP = Number((cleanU * cleanI).toFixed(2));
        byId[e.id] = { U: cleanU, I: cleanI, P: cleanP };
    });

    const mainBat = batteries[0];
    const mainU = Math.abs(Number(mainBat.value) || 0);
    const mainI = Math.abs(sol[N]);
    const totalI = mainI < 1e-5 ? 0 : Number(mainI.toFixed(2));
    const totalR = totalI > 1e-4 ? Number((mainU / mainI).toFixed(2)) : null;

    return {
        valid: true,
        byId,
        totalU: mainU,
        totalI,
        totalR,
        totalP: Number((mainU * totalI).toFixed(2)),
    };
}

export function formatCircuitSummary(layer) {
    const res = solveCircuitDC(layer);
    if (!res.valid) {
        if (res.reason === 'short-ammeter') return 'Короткое замыкание через амперметр!';
        if (res.reason === 'short') return 'Короткое замыкание (КЗ)!';
        return 'Добавьте источник напряжения (U)';
    }
    if (res.totalI === 0) return `Цепь разомкнута (U = ${res.totalU} В, I = 0 А)`;
    return `U = ${res.totalU} В · Rобщ = ${res.totalR} Ом · I = ${res.totalI} А · P = ${res.totalP} Вт`;
}

// ============================================================================
// РАЗРЕШЕНИЕ НАЛОЖЕНИЙ ЭЛЕМЕНТОВ И ДИАГНОСТИКА («ПРОВЕРКА СХЕМЫ»)
// ============================================================================
function segAxisInfo(el) {
    if (el.y1 === el.y2 && el.x1 !== el.x2) {
        return { axis: 'h', coord: el.y1, a: Math.min(el.x1, el.x2), b: Math.max(el.x1, el.x2) };
    }
    if (el.x1 === el.x2 && el.y1 !== el.y2) {
        return { axis: 'v', coord: el.x1, a: Math.min(el.y1, el.y2), b: Math.max(el.y1, el.y2) };
    }
    return null;
}

function makeWireSeg(axis, coord, a, b, idx = 0) {
    return {
        id: `w_${Date.now()}_${idx}_${Math.floor(Math.random() * 10000)}`,
        type: 'wire',
        x1: axis === 'h' ? a : coord,
        y1: axis === 'h' ? coord : a,
        x2: axis === 'h' ? b : coord,
        y2: axis === 'h' ? coord : b,
        value: 0,
        label: '',
    };
}

function subtractInterval(intervals, cutA, cutB) {
    const out = [];
    for (const [s, e] of intervals) {
        if (cutB <= s || cutA >= e) {
            out.push([s, e]);
        } else {
            if (cutA > s) out.push([s, cutA]);
            if (cutB < e) out.push([cutB, e]);
        }
    }
    return out;
}

/**
 * Автоматически разрешает наложения при добавлении нового элемента:
 * - если поверх провода ставится ключ/конденсатор/резистор и т.д. — провод в зоне элемента вырезается (делится на остатки);
 * - если поверх не-провода ставится другой не-провод на том же участке — старый заменяется новым без дублирования;
 * - если провод тянется поверх существующего элемента — провод сам дробится на свободные промежутки.
 */
function splitWiresAtTJunctions(elements) {
    // Собираем все концы всех элементов; если какой-то конец лежит строго внутри провода — делим провод в этой точке,
    // чтобы Т-соединение стало явным узлом с точкой спайки!
    const endpoints = [];
    elements.forEach(e => {
        endpoints.push({ x: e.x1, y: e.y1 });
        endpoints.push({ x: e.x2, y: e.y2 });
    });
    const result = [];
    elements.forEach((el, idx) => {
        if (el.type !== 'wire') {
            result.push(el);
            return;
        }
        const info = segAxisInfo(el);
        if (!info) {
            result.push(el);
            return;
        }
        const cuts = new Set([info.a, info.b]);
        endpoints.forEach(pt => {
            if (isPointStrictlyOnWire(pt.x, pt.y, el)) {
                cuts.add(info.axis === 'h' ? pt.x : pt.y);
            }
        });
        if (cuts.size <= 2) {
            result.push(el);
            return;
        }
        const sorted = Array.from(cuts).sort((u, v) => u - v);
        for (let k = 0; k < sorted.length - 1; k++) {
            result.push(makeWireSeg(info.axis, info.coord, sorted[k], sorted[k + 1], idx * 10 + k));
        }
    });
    return result;
}

export function resolveCircuitOverlap(elements, newEl) {
    const list = Array.isArray(elements) ? elements.map(e => ({ ...e })) : [];
    const nInfo = segAxisInfo(newEl);
    if (!nInfo) {
        list.push({ ...newEl });
        return { elements: splitWiresAtTJunctions(list), addedIdx: list.length - 1, note: '' };
    }

    if (newEl.type === 'wire') {
        // Провод не должен перекрывать уже стоящие элементы и дублировать другие провода
        let remaining = [[nInfo.a, nInfo.b]];
        for (const el of list) {
            const eInfo = segAxisInfo(el);
            if (!eInfo || eInfo.axis !== nInfo.axis || eInfo.coord !== nInfo.coord) continue;
            if (Math.min(eInfo.b, nInfo.b) > Math.max(eInfo.a, nInfo.a)) {
                remaining = subtractInterval(remaining, eInfo.a, eInfo.b);
            }
        }
        if (remaining.length === 0) {
            return { elements: list, addedIdx: -1, note: 'На этом участке уже есть элемент или провод' };
        }
        remaining.forEach(([s, e], i) => {
            list.push(makeWireSeg(nInfo.axis, nInfo.coord, s, e, i));
        });
        const finalList = splitWiresAtTJunctions(list);
        const note = remaining.length > 1 || remaining[0][0] !== nInfo.a || remaining[0][1] !== nInfo.b
            ? 'Провод автоматически проложен вокруг уже стоящих элементов'
            : '';
        return { elements: finalList, addedIdx: finalList.length - 1, note };
    }

    // Не-провод: вырезаем провода под ним и заменяем перекрытые не-провода на этой линии
    const nextList = [];
    let replacedWires = 0;
    let replacedComps = 0;
    for (const el of list) {
        const eInfo = segAxisInfo(el);
        if (!eInfo || eInfo.axis !== nInfo.axis || eInfo.coord !== nInfo.coord) {
            nextList.push(el);
            continue;
        }
        const overlaps = Math.min(eInfo.b, nInfo.b) > Math.max(eInfo.a, nInfo.a);
        if (!overlaps) {
            nextList.push(el);
            continue;
        }
        if (el.type === 'wire') {
            replacedWires++;
            const pieces = subtractInterval([[eInfo.a, eInfo.b]], nInfo.a, nInfo.b);
            pieces.forEach(([s, e], i) => nextList.push(makeWireSeg(eInfo.axis, eInfo.coord, s, e, i)));
        } else {
            // Заменяем конфликтующий элемент на этом же участке
            replacedComps++;
        }
    }
    const pushed = { ...newEl };
    nextList.push(pushed);
    const finalList = splitWiresAtTJunctions(nextList);
    const addedIdx = finalList.findIndex(e => e.id === pushed.id);
    let note = '';
    if (replacedComps > 0) note = 'Заменён перекрывающийся элемент на этом участке';
    else if (replacedWires > 0) note = 'Элемент врезан в провод (провод под ним убран автоматически)';
    return { elements: finalList, addedIdx, note };
}

/**
 * Комплексная проверка электрической схемы (работоспособность, КЗ, обрывы, ошибки подключения приборов, наложения).
 */
export function diagnoseCircuit(layer) {
    const elems = Array.isArray(layer?.elements) ? layer.elements : [];
    if (elems.length === 0) {
        return {
            status: 'empty',
            headline: 'Схема пустая',
            summary: 'Добавьте источник питания (U), нагрузку и соедините проводами.',
            issues: [],
        };
    }

    const issues = [];
    const batteries = elems.filter(e => e.type === 'battery');
    const loads = elems.filter(e => ['resistor', 'lamp', 'rheostat'].includes(e.type));
    const openSwitches = elems.filter(e => e.type === 'switch' && Number(e.value) === 0);
    const capacitors = elems.filter(e => e.type === 'capacitor');
    const ammeters = elems.filter(e => e.type === 'ammeter');
    const voltmeters = elems.filter(e => e.type === 'voltmeter');

    // 1. Проверка наложений (если остались из старых сохранённых схем)
    const overlapIds = new Set();
    for (let i = 0; i < elems.length; i++) {
        const a = segAxisInfo(elems[i]);
        if (!a) continue;
        for (let j = i + 1; j < elems.length; j++) {
            const b = segAxisInfo(elems[j]);
            if (!b || a.axis !== b.axis || a.coord !== b.coord) continue;
            if (Math.min(a.b, b.b) > Math.max(a.a, b.a)) {
                overlapIds.add(elems[i].id);
                overlapIds.add(elems[j].id);
            }
        }
    }
    if (overlapIds.size > 0) {
        issues.push({
            level: 'error',
            text: 'Обнаружено наложение элементов друг на друга (например, элемент поверх провода).',
            elemIds: Array.from(overlapIds),
        });
    }

    // 2. Нет источника питания
    if (batteries.length === 0) {
        issues.push({
            level: 'error',
            text: 'В схеме нет источника напряжения (U) — ток течь не сможет.',
            elemIds: [],
        });
    }

    // 3. Проверка висячих (неподключённых) выводов с учётом Т-узлов на проводах
    const nodeKeys = new Set();
    const nodeCoords = [];
    const addNode = (x, y) => {
        const key = `${x},${y}`;
        if (!nodeKeys.has(key)) {
            nodeKeys.add(key);
            nodeCoords.push({ x, y, key });
        }
    };
    const nodeDeg = {};
    elems.forEach(e => {
        addNode(e.x1, e.y1); addNode(e.x2, e.y2);
        const k1 = `${e.x1},${e.y1}`, k2 = `${e.x2},${e.y2}`;
        nodeDeg[k1] = (nodeDeg[k1] || 0) + 1;
        nodeDeg[k2] = (nodeDeg[k2] || 0) + 1;
    });
    // Если вывод касается середины провода (Т-узел), добавляем степень +2 (он подключён!)
    elems.forEach(w => {
        if (w.type !== 'wire') return;
        for (const pt of nodeCoords) {
            if (isPointStrictlyOnWire(pt.x, pt.y, w)) {
                nodeDeg[pt.key] = (nodeDeg[pt.key] || 0) + 2;
            }
        }
    });
    const dangling = elems.filter(e => nodeDeg[`${e.x1},${e.y1}`] < 2 || nodeDeg[`${e.x2},${e.y2}`] < 2);
    if (dangling.length > 0) {
        const names = dangling.map(e => e.label || (CIRCUIT_COMPONENTS.find(c => c.id === e.type)?.short) || 'провод');
        const uniqueNames = Array.from(new Set(names)).slice(0, 5);
        issues.push({
            level: 'warn',
            text: `Есть неподключённые (висячие) выводы: ${uniqueNames.join(', ')}${names.length > 5 ? '…' : ''}.`,
            elemIds: dangling.map(e => e.id),
        });
    }

    // 4. Решаем цепь по MNA и проверяем КЗ (полное, через амперметр и локальное шунтирование нагрузки!) / обрыв
    const solved = solveCircuitDC(layer);
    let isShort = false;
    let isPartialShort = false;
    let isOpen = false;

    const parentNoA = {}, parentWithA = {};
    nodeKeys.forEach(k => { parentNoA[k] = k; parentWithA[k] = k; });
    const findUF = (p, k) => { while (p[k] !== k) { p[k] = p[p[k]]; k = p[k]; } return k; };
    const uniteUF = (p, a, b) => { const ra = findUF(p, a), rb = findUF(p, b); if (ra !== rb) p[ra] = rb; };
    connectWiresAndTJunctions(elems, nodeCoords, (a, b) => uniteUF(parentNoA, a, b), false);
    connectWiresAndTJunctions(elems, nodeCoords, (a, b) => uniteUF(parentWithA, a, b), true);

    if (batteries.length > 0) {
        const shortedNoA = batteries.filter(b => Number(b.value) !== 0 && findUF(parentNoA, `${b.x1},${b.y1}`) === findUF(parentNoA, `${b.x2},${b.y2}`));
        const shortedWithA = batteries.filter(b => Number(b.value) !== 0 && findUF(parentWithA, `${b.x1},${b.y1}`) === findUF(parentWithA, `${b.x2},${b.y2}`));

        if (shortedNoA.length > 0 || (!solved.valid && solved.reason === 'short')) {
            isShort = true;
            const badRoots = new Set(shortedNoA.map(b => findUF(parentNoA, `${b.x1},${b.y1}`)));
            const shortedWires = elems.filter(e => (e.type === 'wire' || (e.type === 'switch' && Number(e.value) !== 0)) && badRoots.has(findUF(parentNoA, `${e.x1},${e.y1}`)));
            issues.push({
                level: 'error',
                text: 'Короткое замыкание (КЗ)! Полюса источника замкнуты напрямую без нагрузки (или конфликт источников).',
                elemIds: [...batteries.map(b => b.id), ...shortedWires.map(w => w.id)],
            });
        } else if (shortedWithA.length > 0 || (!solved.valid && solved.reason === 'short-ammeter') || (solved.valid && solved.totalR !== null && solved.totalR < 0.01 && solved.totalI > 50)) {
            isShort = true;
            issues.push({
                level: 'error',
                text: 'Короткое замыкание через амперметр! Амперметр нужно включать последовательно с нагрузкой, а не параллельно источнику.',
                elemIds: [...ammeters.map(a => a.id), ...batteries.map(b => b.id)],
            });
        } else if (solved.valid && solved.totalI === 0) {
            isOpen = true;
            if (openSwitches.length > 0) {
                issues.push({
                    level: 'warn',
                    text: `Цепь разомкнута: открыт ключ ${openSwitches.map(s => s.label || 'K').join(', ')} (2× клик по ключу, чтобы замкнуть).`,
                    elemIds: openSwitches.map(s => s.id),
                });
            } else if (capacitors.length > 0) {
                issues.push({
                    level: 'warn',
                    text: 'Постоянный ток не течёт (I = 0 А): конденсатор работает как разрыв в цепи постоянного тока.',
                    elemIds: capacitors.map(c => c.id),
                });
            } else if (voltmeters.length > 0 && loads.length > 0) {
                issues.push({
                    level: 'warn',
                    text: 'Ток почти нулевой: возможно, вольтметр включён последовательно (его нужно подключать параллельно).',
                    elemIds: voltmeters.map(v => v.id),
                });
            } else {
                issues.push({
                    level: 'error',
                    text: 'Цепь разомкнута: нет замкнутого контура между «+» и «−» источника питания.',
                    elemIds: batteries.map(b => b.id),
                });
            }
        }
    }

    // 4b. Короткое замыкание участка цепи: нагрузка (резистор/лампа/реостат) напрямую закорочена проводом/ключом/амперметром!
    const shortedLoads = loads.filter(e => findUF(parentWithA, `${e.x1},${e.y1}`) === findUF(parentWithA, `${e.x2},${e.y2}`));
    if (shortedLoads.length > 0 && !isShort) {
        isPartialShort = true;
        const names = shortedLoads.map(e => e.label || (CIRCUIT_COMPONENTS.find(c => c.id === e.type)?.short) || e.type);
        issues.push({
            level: 'error',
            text: `Короткое замыкание участка цепи: ${names.join(', ')} закорочен накоротко — ток идёт в обход через провод/амперметр.`,
            elemIds: shortedLoads.map(e => e.id),
        });
    }

    // 5. Проверка нулевой нагрузки при наличии источника
    if (batteries.length > 0 && loads.length === 0 && !isShort && !isOpen) {
        issues.push({
            level: 'warn',
            text: 'В схеме нет нагрузки (резистора, лампы или реостата).',
            elemIds: [],
        });
    }

    const hasError = issues.some(i => i.level === 'error');
    const hasWarn = issues.some(i => i.level === 'warn');

    if (hasError) {
        return {
            status: 'error',
            headline: isShort ? 'Короткое замыкание!' : (isPartialShort ? 'Короткое замыкание участка!' : 'Схема не работает'),
            summary: issues.find(i => i.level === 'error')?.text || '',
            issues,
        };
    }
    if (isOpen) {
        return {
            status: 'warn',
            headline: 'Цепь разомкнута (I = 0 А)',
            summary: issues[0]?.text || '',
            issues,
        };
    }
    if (hasWarn) {
        return {
            status: 'warn',
            headline: 'Схема рабочая (есть замечания)',
            summary: formatCircuitSummary(layer),
            issues,
        };
    }
    return {
        status: 'ok',
        headline: 'Схема рабочая!',
        summary: formatCircuitSummary(layer),
        issues: [],
    };
}

export function createCircuitLayer(opts = {}) {
    const preset = CIRCUIT_PRESETS.find(p => p.id === opts.presetId) || CIRCUIT_PRESETS[0];
    const width = opts.width || 560;
    const height = opts.height || 360;
    return {
        id: `circuit_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'circuit',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width,
        height,
        rotation: 0,
        cols: opts.cols || preset.cols || 6,
        rows: opts.rows || preset.rows || 4,
        showValues: opts.showValues !== undefined ? !!opts.showValues : preset.showValues,
        showSolved: opts.showSolved !== undefined ? !!opts.showSolved : preset.showSolved,
        transparentBg: !!opts.transparentBg,
        elements: (opts.elements || preset.elements).map(e => ({ ...e })),
    };
}

export function addCircuitToBoard(canvasState, layer) {
    if (!canvasState || !layer) return null;
    canvasState.layers.push(layer);

    if (canvasState.spatialGrid) {
        const box = getBoundingBox(layer) || { x: layer.x, y: layer.y, width: layer.width, height: layer.height };
        const sc = Math.floor(box.x / 500), ec = Math.floor((box.x + box.width) / 500);
        const sr = Math.floor(box.y / 500), er = Math.floor((box.y + box.height) / 500);
        for (let r = sr; r <= er; r++) {
            for (let c = sc; c <= ec; c++) {
                const key = `${c}_${r}`;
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

function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
}

// Чистая векторная отрисовка электрической схемы по ГОСТу
// Поддерживает:
// 1) Бесконечную масштабируемую сетку с камерой { panX, panY, cellPx } в конструкторе (opts.camera)
// 2) Авто-обрезку по фактическим границам схемы на доске (никакого пустого места!)
// 3) Умную расстановку подписей с плашками и защитой от наложения на элементы и друг на друга.
export function drawCircuitLayer(ctx, layer, theme = 'light', opts = {}) {
    if (!layer) return;
    const dark = theme === 'dark';
    const x = opts.local ? 0 : layer.x;
    const y = opts.local ? 0 : layer.y;
    const w = Math.max(220, opts.width || layer.width || 560);
    const h = Math.max(160, opts.height || layer.height || 360);
    const elems = layer.elements || [];

    const showFooter = layer.showSolved && !opts.hideFooter;
    const baseScale = Math.max(0.55, Math.min(1.4, Math.min(w / 560, h / 360)));
    const footerH = showFooter ? Math.max(24, 30 * baseScale) : 0;

    let gridToScreen, screenToGrid, cellPx, scale;
    let visMinC = 0, visMaxC = Math.max(3, layer.cols || 6);
    let visMinR = 0, visMaxR = Math.max(3, layer.rows || 4);

    if (opts.camera) {
        // Свободная бесконечная сетка с зумом колёсиком и панорамированием
        cellPx = Math.max(28, Math.min(160, opts.camera.cellPx || 78));
        const ox = opts.camera.panX || 0;
        const oy = opts.camera.panY || 0;
        scale = Math.max(0.55, Math.min(1.45, cellPx / 82));
        gridToScreen = (gx, gy) => ({ sx: ox + gx * cellPx, sy: oy + gy * cellPx });
        screenToGrid = (sx, sy) => ({ gx: (sx - ox) / cellPx, gy: (sy - oy) / cellPx });
        visMinC = Math.floor(-ox / cellPx) - 1;
        visMaxC = Math.ceil((w - ox) / cellPx) + 1;
        visMinR = Math.floor(-oy / cellPx) - 1;
        visMaxR = Math.ceil((h - oy) / cellPx) + 1;
    } else {
        // На доске — плотная авто-компоновка по реальным границам элементов схемы (квадратные ячейки, без пустот!)
        let minGX = 0, maxGX = Math.max(3, layer.cols || 6);
        let minGY = 0, maxGY = Math.max(2, layer.rows || 4);
        if (elems.length > 0) {
            minGX = Infinity; maxGX = -Infinity; minGY = Infinity; maxGY = -Infinity;
            elems.forEach(e => {
                minGX = Math.min(minGX, e.x1, e.x2); maxGX = Math.max(maxGX, e.x1, e.x2);
                minGY = Math.min(minGY, e.y1, e.y2); maxGY = Math.max(maxGY, e.y1, e.y2);
            });
            if (maxGX - minGX < 2) { minGX -= 1; maxGX += 1; }
            if (maxGY - minGY < 2) { minGY -= 0.5; maxGY += 0.5; }
        }
        const spanX = Math.max(1, maxGX - minGX);
        const spanY = Math.max(1, maxGY - minGY);
        const padX = Math.max(68, 76 * baseScale);
        const padY = Math.max(36, 42 * baseScale);
        const availW = Math.max(100, w - padX * 2);
        const availH = Math.max(80, h - footerH - padY * 2);
        cellPx = Math.min(availW / spanX, availH / spanY);
        scale = Math.max(0.5, Math.min(1.25, cellPx / 88));
        const usedW = spanX * cellPx;
        const usedH = spanY * cellPx;
        const ox = x + (w - usedW) / 2 - minGX * cellPx;
        const oy = y + (h - footerH - usedH) / 2 - minGY * cellPx;
        gridToScreen = (gx, gy) => ({ sx: ox + gx * cellPx, sy: oy + gy * cellPx });
        screenToGrid = (sx, sy) => ({ gx: (sx - ox) / cellPx, gy: (sy - oy) / cellPx });
        visMinC = Math.floor(minGX); visMaxC = Math.ceil(maxGX);
        visMinR = Math.floor(minGY); visMaxR = Math.ceil(maxGY);
    }

    const solved = layer.showSolved ? solveCircuitDC(layer) : null;
    const wireColor = dark ? '#e2e8f0' : '#0f172a';
    const accentColor = dark ? '#818cf8' : '#4f46e5';

    ctx.save();

    if (!layer.transparentBg && !opts.local) {
        drawRoundedRect(ctx, x, y, w, h, Math.min(16, 16 * baseScale));
        ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.94)' : 'rgba(255, 255, 255, 0.96)';
        ctx.fill();
        ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.3)' : 'rgba(15, 23, 42, 0.14)';
        ctx.lineWidth = 1.2 * baseScale;
        ctx.stroke();
    }

    // В редакторе рисуем мягкую сетку узлов (видимую часть бесконечного поля)
    if (opts.showGrid) {
        ctx.save();
        for (let r = visMinR; r <= visMaxR; r++) {
            for (let c = visMinC; c <= visMaxC; c++) {
                const p = gridToScreen(c, r);
                if (p.sx < -10 || p.sx > w + 10 || p.sy < -10 || p.sy > h + 10) continue;
                const isStart = opts.startNode && opts.startNode.x === c && opts.startNode.y === r;
                const isOrigin = c === 0 && r === 0;
                ctx.beginPath();
                ctx.arc(p.sx, p.sy, isStart ? 6.5 : (isOrigin ? 4 : Math.max(2, Math.min(3.2, cellPx * 0.038))), 0, Math.PI * 2);
                ctx.fillStyle = isStart
                    ? '#4f46e5'
                    : isOrigin
                        ? (dark ? 'rgba(99,102,241,0.5)' : 'rgba(79,70,229,0.38)')
                        : (dark ? 'rgba(148,163,184,0.32)' : 'rgba(100,116,139,0.28)');
                ctx.fill();
            }
        }
        ctx.restore();
    }

    const nodeDegree = {};
    elems.forEach(e => {
        const k1 = `${e.x1},${e.y1}`, k2 = `${e.x2},${e.y2}`;
        nodeDegree[k1] = (nodeDegree[k1] || 0) + 1;
        nodeDegree[k2] = (nodeDegree[k2] || 0) + 1;
    });

    // Собираем зоны символов элементов, чтобы подписи на них не наезжали
    const occupiedRects = [];
    const labelsQueue = [];
    const intersectsAny = (rc, pad = 2) => occupiedRects.some(o =>
        rc.x < o.x + o.w + pad && rc.x + rc.w + pad > o.x &&
        rc.y < o.y + o.h + pad && rc.y + rc.h + pad > o.y
    );

    // Рисуем элементы схемы по ГОСТу
    elems.forEach((el, idx) => {
        const p1 = gridToScreen(el.x1, el.y1);
        const p2 = gridToScreen(el.x2, el.y2);
        const dx = p2.sx - p1.sx;
        const dy = p2.sy - p1.sy;
        const len = Math.hypot(dx, dy);
        if (len < 2) return;
        const ang = Math.atan2(dy, dx);
        const isSel = opts.selectedElemIdx === idx;
        const isErrHi = opts.highlightElemIds && opts.highlightElemIds.has(el.id);
        const stroke = isSel ? '#f59e0b' : (isErrHi ? '#ef4444' : wireColor);
        const lw = (isSel || isErrHi) ? Math.max(2.4, 3.2 * scale) : Math.max(1.5, 2.1 * scale);
        const solItem = solved && solved.valid ? solved.byId[el.id] : null;
        const midX = (p1.sx + p2.sx) / 2;
        const midY = (p1.sy + p2.sy) / 2;
        const isVertical = Math.abs(dy) > Math.abs(dx);

        // Регистрируем занятый прямоугольник самого символа
        if (el.type !== 'wire') {
            const symW = isVertical ? 28 * scale : Math.min(len * 0.6, 46 * scale);
            const symH = isVertical ? Math.min(len * 0.6, 46 * scale) : 24 * scale;
            occupiedRects.push({ x: midX - symW / 2, y: midY - symH / 2, w: symW, h: symH });
        }

        ctx.save();
        ctx.translate(midX, midY);
        ctx.rotate(ang);
        ctx.strokeStyle = stroke;
        ctx.fillStyle = dark ? '#1e293b' : '#ffffff';
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const half = len / 2;

        if (el.type === 'wire') {
            ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(half, 0); ctx.stroke();
        } else if (el.type === 'resistor' || el.type === 'rheostat') {
            const rw = Math.min(len * 0.56, 42 * scale);
            const rh = 14 * scale;
            ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(-rw / 2, 0); ctx.moveTo(rw / 2, 0); ctx.lineTo(half, 0); ctx.stroke();
            ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
            ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
            if (el.type === 'rheostat') {
                ctx.beginPath(); ctx.moveTo(-rw * 0.35, rh * 0.95); ctx.lineTo(rw * 0.35, -rh * 0.95); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(rw * 0.35, -rh * 0.95); ctx.lineTo(rw * 0.1, -rh * 0.85); ctx.lineTo(rw * 0.28, -rh * 0.52); ctx.closePath();
                ctx.fillStyle = stroke; ctx.fill();
            }
        } else if (el.type === 'battery') {
            const gap = 8 * scale, longH = 24 * scale, shortH = 12 * scale;
            ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(-gap / 2, 0); ctx.moveTo(gap / 2, 0); ctx.lineTo(half, 0); ctx.stroke();
            ctx.lineWidth = lw * 1.65;
            ctx.beginPath(); ctx.moveTo(-gap / 2, -shortH / 2); ctx.lineTo(-gap / 2, shortH / 2); ctx.stroke();
            ctx.lineWidth = lw;
            ctx.beginPath(); ctx.moveTo(gap / 2, -longH / 2); ctx.lineTo(gap / 2, longH / 2); ctx.stroke();
            ctx.fillStyle = accentColor;
            ctx.font = `700 ${Math.max(9.5, Math.round(11 * scale))}px Inter, sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('+', gap / 2 + 9 * scale, -longH / 2 + 1);
            ctx.fillText('−', -gap / 2 - 9 * scale, -shortH / 2 - 1);
        } else if (el.type === 'switch') {
            const closed = Number(el.value) !== 0;
            const sw = Math.min(len * 0.44, 32 * scale);
            ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(-sw / 2, 0); ctx.moveTo(sw / 2, 0); ctx.lineTo(half, 0); ctx.stroke();
            ctx.fillStyle = stroke;
            ctx.beginPath(); ctx.arc(-sw / 2, 0, 2.8 * scale, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(sw / 2, 0, 2.8 * scale, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.moveTo(-sw / 2, 0); ctx.lineTo(sw / 2, closed ? 0 : -14 * scale); ctx.stroke();
        } else if (el.type === 'lamp') {
            const r = Math.min(len * 0.28, 13 * scale);
            ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(-r, 0); ctx.moveTo(r, 0); ctx.lineTo(half, 0); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = (solItem && solItem.I > 0.01)
                ? (dark ? 'rgba(250, 204, 21, 0.35)' : 'rgba(254, 240, 138, 0.9)')
                : (dark ? '#1e293b' : '#ffffff');
            ctx.fill(); ctx.stroke();
            const d = r * 0.7;
            ctx.beginPath(); ctx.moveTo(-d, -d); ctx.lineTo(d, d); ctx.moveTo(-d, d); ctx.lineTo(d, -d); ctx.stroke();
        } else if (el.type === 'ammeter' || el.type === 'voltmeter') {
            const r = Math.min(len * 0.3, 14 * scale);
            ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(-r, 0); ctx.moveTo(r, 0); ctx.lineTo(half, 0); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = el.type === 'ammeter' ? '#2563eb' : '#9333ea';
            ctx.stroke();
            ctx.rotate(-ang);
            ctx.fillStyle = el.type === 'ammeter' ? (dark ? '#60a5fa' : '#1d4ed8') : (dark ? '#c084fc' : '#7e22ce');
            ctx.font = `800 ${Math.max(9.5, Math.round(12.5 * scale))}px Inter, sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(el.type === 'ammeter' ? 'A' : 'V', 0, 0.5);
        } else if (el.type === 'capacitor') {
            const gap = 7 * scale, ph = 22 * scale;
            ctx.beginPath();
            ctx.moveTo(-half, 0); ctx.lineTo(-gap / 2, 0); ctx.moveTo(gap / 2, 0); ctx.lineTo(half, 0);
            ctx.moveTo(-gap / 2, -ph / 2); ctx.lineTo(-gap / 2, ph / 2);
            ctx.moveTo(gap / 2, -ph / 2); ctx.lineTo(gap / 2, ph / 2);
            ctx.stroke();
        }
        ctx.restore();

        if (el.type !== 'wire') {
            const parts = [];
            if (el.label) parts.push(el.label === 'Лампа' ? 'L' : el.label);
            if (layer.showValues) {
                if (el.type === 'resistor' || el.type === 'lamp' || el.type === 'rheostat') parts.push(`${el.value} Ом`);
                else if (el.type === 'battery') parts.push(`${el.value} В`);
                else if (el.type === 'capacitor') parts.push(`${el.value} мкФ`);
            }
            const mainTxt = parts.join(' = ');
            let liveTxt = '';
            if (solItem) {
                if (el.type === 'ammeter') liveTxt = `${solItem.I} А`;
                else if (el.type === 'voltmeter') liveTxt = `${solItem.U} В`;
                else if (el.type === 'resistor' || el.type === 'lamp' || el.type === 'rheostat') liveTxt = `${solItem.I}А·${solItem.U}В`;
            }
            if (mainTxt || liveTxt) {
                labelsQueue.push({ midX, midY, isVertical, mainTxt, liveTxt });
            }
        }
    });

    // Рисуем подписи вторым проходом с мягкой плашкой и автоматическим разведением (без наложений!)
    const mainFs = Math.max(8.5, Math.min(11.5, Math.round(cellPx * 0.135)));
    const liveFs = Math.max(8, Math.min(10.5, Math.round(cellPx * 0.12)));

    const placePillLabel = (txt, fs, fgColor, candidates) => {
        ctx.font = `700 ${fs}px Inter, "JetBrains Mono", sans-serif`;
        const tw = ctx.measureText(txt).width;
        const pw = tw + 8;
        const ph = fs + 5;
        const clampRc = (rc) => {
            if (opts.local) return rc;
            const minX = x + 6, maxX = Math.max(minX, x + w - rc.w - 6);
            const minY = y + 6, maxY = Math.max(minY, y + h - footerH - rc.h - 4);
            return {
                x: Math.max(minX, Math.min(maxX, rc.x)),
                y: Math.max(minY, Math.min(maxY, rc.y)),
                w: rc.w,
                h: rc.h,
            };
        };
        let chosen = null;
        for (const c of candidates) {
            const rc = clampRc({ x: c.cx - pw / 2, y: c.cy - ph / 2, w: pw, h: ph });
            if (!intersectsAny(rc, 2)) { chosen = rc; break; }
        }
        if (!chosen) {
            // Запасной сдвиг вверх/вниз с небольшим шагом
            const base = candidates[0];
            for (let step = 1; step <= 4; step++) {
                const rcUp = clampRc({ x: base.cx - pw / 2, y: base.cy - ph / 2 - step * (ph + 2), w: pw, h: ph });
                if (!intersectsAny(rcUp, 1)) { chosen = rcUp; break; }
                const rcDn = clampRc({ x: base.cx - pw / 2, y: base.cy - ph / 2 + step * (ph + 2), w: pw, h: ph });
                if (!intersectsAny(rcDn, 1)) { chosen = rcDn; break; }
            }
            if (!chosen) chosen = clampRc({ x: base.cx - pw / 2, y: base.cy - ph / 2, w: pw, h: ph });
        }
        occupiedRects.push(chosen);
        ctx.save();
        drawRoundedRect(ctx, chosen.x, chosen.y, chosen.w, chosen.h, 5);
        ctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.9)';
        ctx.fill();
        ctx.fillStyle = fgColor;
        ctx.font = `700 ${fs}px Inter, "JetBrains Mono", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, chosen.x + chosen.w / 2, chosen.y + chosen.h / 2 + 0.5);
        ctx.restore();
    };

    labelsQueue.forEach(({ midX, midY, isVertical, mainTxt, liveTxt }) => {
        const dMain = Math.max(17, 19 * scale);
        const dSide = Math.max(30, 36 * scale);
        if (mainTxt) {
            const cands = isVertical
                ? [
                    { cx: midX - dSide, cy: midY },
                    { cx: midX + dSide, cy: midY },
                    { cx: midX - dSide, cy: midY - 14 },
                    { cx: midX + dSide, cy: midY - 14 },
                  ]
                : [
                    { cx: midX, cy: midY - dMain },
                    { cx: midX, cy: midY + dMain },
                    { cx: midX, cy: midY - dMain - 14 },
                  ];
            placePillLabel(mainTxt, mainFs, dark ? '#e2e8f0' : '#1e293b', cands);
        }
        if (liveTxt) {
            const cands = isVertical
                ? [
                    { cx: midX + dSide, cy: midY },
                    { cx: midX - dSide, cy: midY + 15 },
                    { cx: midX + dSide, cy: midY + 15 },
                  ]
                : [
                    { cx: midX, cy: midY + dMain },
                    { cx: midX, cy: midY - dMain - 15 },
                    { cx: midX, cy: midY + dMain + 15 },
                  ];
            placePillLabel(liveTxt, liveFs, dark ? '#34d399' : '#047857', cands);
        }
    });

    // Точки спайки в узлах с >= 3 соединениями (как на схемах по ГОСТу)
    ctx.fillStyle = wireColor;
    Object.entries(nodeDegree).forEach(([key, deg]) => {
        if (deg >= 3) {
            const [gx, gy] = key.split(',').map(Number);
            const p = gridToScreen(gx, gy);
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, 3.6 * scale, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // Подсветка узла под курсором и живого предпросмотра (ghost) в конструкторе
    if (opts.hoverNode) {
        const hp = gridToScreen(opts.hoverNode.x, opts.hoverNode.y);
        ctx.save();
        ctx.beginPath();
        ctx.arc(hp.sx, hp.sy, 7.5 * scale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(79, 70, 229, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#4f46e5';
        ctx.lineWidth = 2 * scale;
        ctx.stroke();
        ctx.restore();
    }

    if (opts.ghostElement) {
        const g = opts.ghostElement;
        const p1 = gridToScreen(g.x1, g.y1);
        const p2 = gridToScreen(g.x2, g.y2);
        ctx.save();
        ctx.strokeStyle = '#4f46e5';
        ctx.lineWidth = 3 * scale;
        ctx.setLineDash([7 * scale, 5 * scale]);
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
        ctx.setLineDash([]);
        const meta = CIRCUIT_COMPONENTS.find(c => c.id === g.type);
        if (meta && g.type !== 'wire') {
            const mx = (p1.sx + p2.sx) / 2, my = (p1.sy + p2.sy) / 2;
            ctx.font = `700 ${Math.max(11, Math.round(12 * scale))}px Inter, sans-serif`;
            const tw = ctx.measureText(meta.name).width + 14;
            drawRoundedRect(ctx, mx - tw / 2, my - 12, tw, 24, 12);
            ctx.fillStyle = '#4f46e5';
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(meta.name, mx, my);
        }
        ctx.restore();
    }

    // Ручки перетаскивания концов выделенного элемента в конструкторе
    if (opts.showEndpointHandles && opts.selectedElemIdx >= 0 && elems[opts.selectedElemIdx]) {
        const selEl = elems[opts.selectedElemIdx];
        [gridToScreen(selEl.x1, selEl.y1), gridToScreen(selEl.x2, selEl.y2)].forEach(ep => {
            ctx.save();
            ctx.beginPath();
            ctx.arc(ep.sx, ep.sy, 6.5 * scale, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.strokeStyle = '#4f46e5';
            ctx.lineWidth = 2.5 * scale;
            ctx.stroke();
            ctx.restore();
        });
    }

    // Итоговая строка расчёта внизу
    if (showFooter) {
        const sum = formatCircuitSummary(layer);
        let fs = Math.max(9.5, Math.round(13 * scale));
        ctx.font = `700 ${fs}px Inter, Roboto, sans-serif`;
        while (fs > 8.5 && ctx.measureText(sum).width > w - 24 * scale) {
            fs -= 0.5;
            ctx.font = `700 ${fs}px Inter, Roboto, sans-serif`;
        }
        ctx.fillStyle = dark ? '#6ee7b7' : '#047857';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sum, x + w / 2, y + h - footerH / 2 - 2 * scale);
    }

    ctx.restore();
    return {
        cols: Math.max(1, visMaxC - visMinC),
        rows: Math.max(1, visMaxR - visMinR),
        visMinC, visMaxC, visMinR, visMaxR,
        gridToScreen, screenToGrid, cellPx,
    };
}

export async function exportCircuitSummaryToBoard(canvasState, layer) {
    if (!canvasState || !layer) return;
    const res = solveCircuitDC(layer);
    const lines = [formatCircuitSummary(layer)];
    if (res.valid) {
        (layer.elements || []).forEach(el => {
            if (['resistor', 'lamp', 'rheostat', 'ammeter', 'voltmeter'].includes(el.type) && res.byId[el.id]) {
                const s = res.byId[el.id];
                const nm = el.label || el.type;
                if (el.type === 'ammeter') lines.push(`${nm}: I = ${s.I} А`);
                else if (el.type === 'voltmeter') lines.push(`${nm}: U = ${s.U} В`);
                else lines.push(`${nm} (${el.value} Ом): I = ${s.I} А, U = ${s.U} В, P = ${s.P} Вт`);
            }
        });
    }

    const isDark = document.body.classList.contains('dark-theme');
    const maxLen = Math.max(...lines.map(l => l.length), 16);
    const textLayer = {
        type: 'text',
        id: `circans_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        x: Math.round(layer.x + 12),
        y: Math.round(layer.y + (layer.height || 360) + 12),
        width: Math.min(620, Math.max(280, maxLen * 11.5 + 32)),
        height: Math.max(48, lines.length * 28 + 18),
        content: lines.map(l => `<div>${l.replace(/</g, '&lt;')}</div>`).join(''),
        color: isDark ? '#e2e8f0' : '#0f172a',
        fontSize: 19,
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

// Наглядные ГОСТ-иконки SVG для левой палитры конструктора схем
const COMP_SVG = {
    select: '<svg viewBox="0 0 36 22" width="32" height="20"><path d="M12 3l12 9-5 1.2 2.5 5.2-2.2 1-2.5-5.2L12 18z" fill="currentColor"/></svg>',
    wire: '<svg viewBox="0 0 36 22" width="32" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="3" y1="11" x2="33" y2="11"/><circle cx="5" cy="11" r="2.2" fill="currentColor"/><circle cx="31" cy="11" r="2.2" fill="currentColor"/></svg>',
    battery: '<svg viewBox="0 0 36 22" width="32" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="11" x2="14" y2="11"/><line x1="22" y1="11" x2="34" y2="11"/><line x1="14" y1="3" x2="14" y2="19" stroke-width="2.2"/><line x1="22" y1="7" x2="22" y2="15" stroke-width="3.6"/></svg>',
    resistor: '<svg viewBox="0 0 36 22" width="32" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="11" x2="9" y2="11"/><rect x="9" y="6" width="18" height="10" rx="1"/><line x1="27" y1="11" x2="34" y2="11"/></svg>',
    rheostat: '<svg viewBox="0 0 36 22" width="32" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="11" x2="9" y2="11"/><rect x="9" y="6" width="18" height="10" rx="1"/><line x1="27" y1="11" x2="34" y2="11"/><line x1="11" y1="19" x2="25" y2="3" stroke-width="1.8"/><polyline points="20 3 25 3 25 8" stroke-width="1.8"/></svg>',
    lamp: '<svg viewBox="0 0 36 22" width="32" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="11" x2="11" y2="11"/><circle cx="18" cy="11" r="7"/><line x1="13" y1="6" x2="23" y2="16"/><line x1="23" y1="6" x2="13" y2="16"/><line x1="25" y1="11" x2="34" y2="11"/></svg>',
    switch: '<svg viewBox="0 0 36 22" width="32" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="13" x2="11" y2="13"/><circle cx="11" cy="13" r="2" fill="currentColor"/><line x1="12" y1="12" x2="25" y2="5" stroke-width="2.2"/><circle cx="25" cy="13" r="2" fill="currentColor"/><line x1="25" y1="13" x2="34" y2="13"/></svg>',
    ammeter: '<svg viewBox="0 0 36 22" width="32" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="11" x2="10" y2="11"/><circle cx="18" cy="11" r="8" stroke="#2563eb"/><text x="18" y="14.5" text-anchor="middle" font-size="10" font-weight="800" fill="#2563eb" stroke="none">A</text><line x1="26" y1="11" x2="34" y2="11"/></svg>',
    voltmeter: '<svg viewBox="0 0 36 22" width="32" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="11" x2="10" y2="11"/><circle cx="18" cy="11" r="8" stroke="#9333ea"/><text x="18" y="14.5" text-anchor="middle" font-size="10" font-weight="800" fill="#9333ea" stroke="none">V</text><line x1="26" y1="11" x2="34" y2="11"/></svg>',
    capacitor: '<svg viewBox="0 0 36 22" width="32" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="11" x2="15" y2="11"/><line x1="15" y1="4" x2="15" y2="18"/><line x1="21" y1="4" x2="21" y2="18"/><line x1="21" y1="11" x2="34" y2="11"/></svg>',
    delete: '<svg viewBox="0 0 36 22" width="32" height="20" fill="none" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="24" y2="17"/><line x1="24" y1="5" x2="12" y2="17"/></svg>',
};

// --- Просторный интерактивный конструктор электрических схем (ГОСТ + Закон Ома) ---
let activeCircuitModal = null;

export function openCircuitEditor(canvasState, existingLayer = null, opts = {}) {
    if (!canvasState) return;
    if (activeCircuitModal) { activeCircuitModal.remove(); activeCircuitModal = null; }

    const isNew = !existingLayer;
    const before = existingLayer ? cloneLayersForAction([existingLayer]) : null;
    const draft = existingLayer
        ? JSON.parse(JSON.stringify(existingLayer))
        : createCircuitLayer({ presetId: 'series', x: opts.x || 0, y: opts.y || 0 });

    const historyStack = [];
    const pushUndo = () => {
        historyStack.push(JSON.stringify({ cols: draft.cols, rows: draft.rows, elements: draft.elements }));
        if (historyStack.length > 40) historyStack.shift();
    };

    let activeTool = 'select'; // 'select' | 'delete' | componentId
    let startNode = null;
    let hoverNode = null;
    let isDraggingCreate = false;
    let draggingEndpoint = null; // { idx, end: 1|2 }
    let isPanningCanvas = false;
    let panStart = null;
    let selectedElemIdx = -1;
    let lastDraw = null;
    let highlightElemIds = new Set();
    let lastOverlapNotice = '';

    // Свободная масштабируемая камера конструктора (зум колёсиком + панорамирование!)
    const camera = { panX: 120, panY: 90, cellPx: 88 };

    const paletteTools = [
        { id: 'select', name: 'Выбор / Перемещение', hint: 'V' },
        ...CIRCUIT_COMPONENTS.map(c => ({ id: c.id, name: c.name, hint: c.unit || '' })),
        { id: 'delete', name: 'Удалить элемент', hint: 'Del' },
    ];

    const overlay = document.createElement('div');
    overlay.className = 'lt-tpl-overlay';
    overlay.innerHTML = `
        <div class="lt-circ-modal">
            <div class="lt-tpl-head">
                <div class="lt-float-title" style="font-size:15.5px;">
                    <img src="icons_bord/icon-circuit.png" alt="Схема" style="width:22px;height:22px;">
                    <span>Конструктор электрических схем (ГОСТ + Закон Ома)</span>
                </div>
                <button type="button" class="lt-head-btn" data-act="cancel" title="Закрыть (Esc)">&times;</button>
            </div>

            <div class="lt-inline-bar lt-graph-topbar">
                <div class="lt-dd" id="ltCircPresetDd">
                    <button type="button" class="lt-dd-btn">
                        <span>Готовые схемы</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu">
                        ${CIRCUIT_PRESETS.map(p => `<button type="button" class="lt-dd-opt" data-preset="${p.id}">${p.name}</button>`).join('')}
                    </div>
                </div>
                <div class="lt-btn-group" title="Масштаб сетки (можно крутить колёсиком мыши!)">
                    <button type="button" class="lt-mini-btn" data-czoom="out" title="Отдалить (колёсико вниз)">−</button>
                    <button type="button" class="lt-mini-btn" data-czoom="fit" data-el="zoomLbl" title="Подогнать всю схему в окно">100%</button>
                    <button type="button" class="lt-mini-btn" data-czoom="in" title="Приблизить (колёсико вверх)">+</button>
                </div>
                <button type="button" class="lt-mini-btn" data-act="undo" title="Отменить (Ctrl+Z)">↶ Отмена</button>
                <button type="button" class="lt-mini-btn" data-act="check" title="Проверить схему на ошибки, обрывы и КЗ">✓ Проверить</button>
                <button type="button" class="lt-mini-btn lt-btn-danger-soft" data-act="clear" title="Очистить схему">Очистить</button>
                <div style="flex:1"></div>
                <button type="button" class="lt-mini-btn ${draft.showValues ? 'active' : ''}" data-copt="values">Номиналы</button>
                <button type="button" class="lt-mini-btn ${draft.showSolved ? 'active' : ''}" data-copt="solved">Токи и U</button>
                <button type="button" class="lt-mini-btn ${draft.transparentBg ? 'active' : ''}" data-copt="bg">Без фона</button>
            </div>

            <div class="lt-circ-studio">
                <aside class="lt-circ-left">
                    <div class="lt-circ-sec-lbl">Инструменты и элементы</div>
                    ${paletteTools.map(t => `
                        <button type="button" class="lt-circ-tool ${t.id === 'select' ? 'active' : ''} ${t.id === 'delete' ? 'is-danger' : ''}" data-ctool="${t.id}">
                            <span class="lt-circ-ico">${COMP_SVG[t.id] || ''}</span>
                            <span class="lt-circ-tname">${t.name}</span>
                            ${t.hint ? `<span class="lt-circ-thint">${t.hint}</span>` : ''}
                        </button>
                    `).join('')}
                </aside>

                <div class="lt-circ-canvas-wrap">
                    <canvas class="lt-graph-canvas"></canvas>
                    <div class="lt-graph-status" data-el="status"></div>
                </div>

                <aside class="lt-circ-right" data-el="side"></aside>
            </div>

            <div class="lt-graph-footer">
                <span class="lt-math-ans-text" data-el="summary"></span>
                <div style="display:flex;gap:8px;">
                    <button type="button" class="lt-btn-sec" data-act="cancel">Отмена</button>
                    <button type="button" class="lt-btn-primary" data-act="save">${isNew ? 'Добавить на доску' : 'Сохранить изменения'}</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    activeCircuitModal = overlay;

    const canvasWrap = overlay.querySelector('.lt-circ-canvas-wrap');
    const canvas = overlay.querySelector('.lt-graph-canvas');
    const ctx = canvas.getContext('2d');
    const statusEl = overlay.querySelector('[data-el="status"]');
    const sideEl = overlay.querySelector('[data-el="side"]');
    const summaryEl = overlay.querySelector('[data-el="summary"]');

    const zoomLbl = overlay.querySelector('[data-el="zoomLbl"]');

    const fitCameraToCircuit = () => {
        const rect = canvasWrap.getBoundingClientRect();
        const w = Math.max(320, Math.round(rect.width || 640));
        const h = Math.max(280, Math.round(rect.height || 520));
        const elems = draft.elements || [];
        let minX = 0, maxX = 6, minY = 0, maxY = 4;
        if (elems.length > 0) {
            minX = Infinity; maxX = -Infinity; minY = Infinity; maxY = -Infinity;
            elems.forEach(e => {
                minX = Math.min(minX, e.x1, e.x2); maxX = Math.max(maxX, e.x1, e.x2);
                minY = Math.min(minY, e.y1, e.y2); maxY = Math.max(maxY, e.y1, e.y2);
            });
        }
        const spanX = Math.max(3, maxX - minX + 2);
        const spanY = Math.max(2.5, maxY - minY + 2);
        camera.cellPx = Math.max(40, Math.min(105, Math.floor(Math.min((w - 80) / spanX, (h - 90) / spanY))));
        const midX = (minX + maxX) / 2;
        const midY = (minY + maxY) / 2;
        camera.panX = Math.round(w / 2 - midX * camera.cellPx);
        camera.panY = Math.round(h / 2 - midY * camera.cellPx);
    };

    const snapOrthogonal = (from, to) => {
        if (!from || !to) return to;
        const dx = Math.abs(to.x - from.x), dy = Math.abs(to.y - from.y);
        return dx >= dy ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
    };

    const redrawPreview = () => {
        const rect = canvasWrap.getBoundingClientRect();
        const w = Math.max(320, Math.round(rect.width));
        const h = Math.max(280, Math.round(rect.height));
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const theme = document.body.classList.contains('dark-theme') ? 'dark' : 'light';

        let ghostElement = null;
        if (startNode && hoverNode && activeTool !== 'select' && activeTool !== 'delete') {
            const target = snapOrthogonal(startNode, hoverNode);
            if (target.x !== startNode.x || target.y !== startNode.y) {
                ghostElement = { type: activeTool, x1: startNode.x, y1: startNode.y, x2: target.x, y2: target.y };
            }
        }

        lastDraw = drawCircuitLayer(ctx, draft, theme, {
            local: true, width: w, height: h, hideFooter: true, showGrid: true,
            camera,
            startNode, hoverNode: activeTool !== 'select' && activeTool !== 'delete' ? hoverNode : null,
            ghostElement, selectedElemIdx, highlightElemIds, showEndpointHandles: activeTool === 'select',
        });
        if (zoomLbl) zoomLbl.textContent = `${Math.round((camera.cellPx / 88) * 100)}%`;
        summaryEl.textContent = formatCircuitSummary(draft);

        if (lastOverlapNotice) {
            statusEl.textContent = lastOverlapNotice;
        } else if (activeTool === 'select') {
            statusEl.textContent = 'Колёсико — масштаб · тяните пустое поле для сдвига · клик — выбрать элемент · 2× клик по ключу K';
        } else if (activeTool === 'delete') {
            statusEl.textContent = 'Кликните по любому элементу или проводу, чтобы удалить его (колёсико — масштаб)';
        } else {
            const meta = CIRCUIT_COMPONENTS.find(c => c.id === activeTool);
            statusEl.textContent = startNode
                ? `Отпустите или кликните второй узел — ставится «${meta?.name || ''}»`
                : `Зажмите узел и протяните к соседнему — ставится «${meta?.name || ''}» · колёсико — масштаб, ПКМ — сдвиг`;
        }
    };

    const nearestGridNode = (sx, sy) => {
        if (!lastDraw || !lastDraw.screenToGrid) return null;
        const g = lastDraw.screenToGrid(sx, sy);
        const gx = Math.round(g.gx), gy = Math.round(g.gy);
        const p = lastDraw.gridToScreen(gx, gy);
        const maxDist = Math.max(20, camera.cellPx * 0.48);
        return Math.hypot(p.sx - sx, p.sy - sy) <= maxDist ? { x: gx, y: gy } : null;
    };

    const hitSelectedEndpoint = (sx, sy) => {
        if (!lastDraw || selectedElemIdx < 0 || !draft.elements[selectedElemIdx]) return null;
        const el = draft.elements[selectedElemIdx];
        const p1 = lastDraw.gridToScreen(el.x1, el.y1);
        const p2 = lastDraw.gridToScreen(el.x2, el.y2);
        if (Math.hypot(p1.sx - sx, p1.sy - sy) <= 13) return { idx: selectedElemIdx, end: 1 };
        if (Math.hypot(p2.sx - sx, p2.sy - sy) <= 13) return { idx: selectedElemIdx, end: 2 };
        return null;
    };

    const hitElement = (sx, sy) => {
        if (!lastDraw) return -1;
        for (let i = draft.elements.length - 1; i >= 0; i--) {
            const el = draft.elements[i];
            const p1 = lastDraw.gridToScreen(el.x1, el.y1);
            const p2 = lastDraw.gridToScreen(el.x2, el.y2);
            const dx = p2.sx - p1.sx, dy = p2.sy - p1.sy;
            const lenSq = dx * dx + dy * dy;
            if (lenSq < 1) continue;
            const t = Math.max(0.06, Math.min(0.94, ((sx - p1.sx) * dx + (sy - p1.sy) * dy) / lenSq));
            if (Math.hypot(sx - (p1.sx + t * dx), sy - (p1.sy + t * dy)) <= 16) return i;
        }
        return -1;
    };

    const addComponentBetween = (n1, n2) => {
        const end = snapOrthogonal(n1, n2);
        if (!n1 || !end || (n1.x === end.x && n1.y === end.y)) return;
        pushUndo();
        const meta = CIRCUIT_COMPONENTS.find(c => c.id === activeTool) || CIRCUIT_COMPONENTS[0];
        const sameCount = draft.elements.filter(el => el.type === activeTool).length + 1;
        const autoLabel = activeTool === 'wire' ? '' : (meta.short.length <= 2 ? `${meta.short}${sameCount > 1 ? sameCount : ''}` : meta.short);
        const newEl = {
            id: `c_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
            type: activeTool,
            x1: n1.x, y1: n1.y, x2: end.x, y2: end.y,
            value: meta.defaultVal,
            label: autoLabel,
        };
        const resolved = resolveCircuitOverlap(draft.elements, newEl);
        draft.elements = resolved.elements;
        selectedElemIdx = resolved.addedIdx;
        lastOverlapNotice = resolved.note || '';
        highlightElemIds = new Set();
    };

    const renderSide = () => {
        const el = selectedElemIdx >= 0 ? draft.elements[selectedElemIdx] : null;
        const meta = el ? CIRCUIT_COMPONENTS.find(c => c.id === el.type) : null;
        const quickVals = el?.type === 'battery' ? [3, 6, 9, 12, 18, 24] : [1, 2, 4, 6, 8, 10, 12, 20];

        sideEl.innerHTML = `
            ${el ? `
                <div class="lt-circ-card">
                    <div class="lt-circ-sec-lbl">${meta?.name || el.type}</div>
                    <div class="lt-graph-pick-row">
                        <span>Подпись:</span>
                        <input type="text" class="lt-num-in" style="width:92px;" data-el="elLabel" value="${String(el.label || '').replace(/"/g, '&quot;')}" maxlength="6">
                    </div>
                    ${el.type === 'switch' ? `
                        <button type="button" class="lt-mini-btn ${Number(el.value) !== 0 ? 'active' : ''}" style="width:100%;" data-act="toggle-sw">
                            ${Number(el.value) !== 0 ? '● Ключ замкнут (выключить)' : '○ Ключ разомкнут (включить)'}
                        </button>
                    ` : (meta && meta.unit && !['ammeter', 'voltmeter'].includes(el.type) ? `
                        <div class="lt-graph-pick-row">
                            <span>Номинал (${meta.unit}):</span>
                            <input type="number" class="lt-num-in" style="width:86px;" data-el="elVal" value="${el.value}" step="1" min="0.1" max="10000">
                        </div>
                        <div class="lt-trig-eq-row">
                            ${quickVals.map(v => `<button type="button" class="lt-chip ${Number(el.value) === v ? 'active' : ''}" data-qval="${v}">${v}</button>`).join('')}
                        </div>
                    ` : '')}
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${el.type === 'battery' ? `<button type="button" class="lt-mini-btn" style="flex:1;" data-act="flip-el">⇄ Полярность</button>` : ''}
                        <button type="button" class="lt-mini-btn lt-btn-danger-soft" style="flex:1;" data-act="del-el">Удалить</button>
                    </div>
                </div>
            ` : `
                <div class="lt-circ-card">
                    <div class="lt-circ-sec-lbl">Как собирать схему</div>
                    <div class="lt-muted-hint" style="line-height:1.45;">
                        1. Выберите элемент слева (например, <b>Резистор</b> или <b>Провод</b>).<br>
                        2. Зажмите точку сетки и протяните к другому узлу.<br>
                        3. В режиме <b>Выбор</b> кликните элемент, чтобы изменить Ом/В или потянуть его концы.
                    </div>
                </div>
            `}

            <div class="lt-circ-card" data-el="diagCard">
                <div class="lt-circ-sec-lbl">Проверка схемы</div>
                <div data-el="diagBox"></div>
            </div>

            <div class="lt-circ-card" style="flex:1;min-height:0;overflow-y:auto;">
                <div class="lt-circ-sec-lbl">Расчёт по закону Ома</div>
                <div data-el="ohmBox"></div>
            </div>
        `;

        const updateDiagBox = () => {
            const box = sideEl.querySelector('[data-el="diagBox"]');
            if (!box) return;
            const d = diagnoseCircuit(draft);
            const icon = d.status === 'ok' ? '✓' : (d.status === 'error' ? '!' : (d.status === 'warn' ? '⚠' : '○'));
            box.innerHTML = `
                <div class="lt-circ-diag is-${d.status}">
                    <span class="lt-circ-diag-ico">${icon}</span>
                    <div class="lt-circ-diag-body">
                        <b>${d.headline}</b>
                        ${d.issues.length === 0 ? `<div class="lt-circ-diag-sub">${d.summary}</div>` : ''}
                    </div>
                </div>
                ${d.issues.length > 0 ? `
                    <div class="lt-circ-diag-list">
                        ${d.issues.map((iss, idx) => `
                            <button type="button" class="lt-circ-diag-item is-${iss.level}" data-diag-idx="${idx}" title="${iss.elemIds.length ? 'Нажмите, чтобы подсветить проблемные элементы на схеме' : ''}">
                                <span>${iss.level === 'error' ? '●' : '▲'}</span>
                                <span>${iss.text}</span>
                            </button>
                        `).join('')}
                    </div>
                ` : ''}
            `;
            box.querySelectorAll('[data-diag-idx]').forEach(btn => btn.addEventListener('click', () => {
                const iss = d.issues[Number(btn.dataset.diagIdx)];
                highlightElemIds = new Set(iss?.elemIds || []);
                redrawPreview();
            }));
        };
        updateDiagBox();

        const updateOhmBox = () => {
            const box = sideEl.querySelector('[data-el="ohmBox"]');
            if (!box) return;
            const s = solveCircuitDC(draft);
            if (!s.valid) {
                box.innerHTML = `<div class="lt-muted-hint">${formatCircuitSummary(draft)}</div>`;
                return;
            }
            const rows = (draft.elements || [])
                .filter(e => ['resistor', 'lamp', 'rheostat', 'ammeter', 'voltmeter'].includes(e.type) && s.byId[e.id])
                .map(e => {
                    const st = s.byId[e.id];
                    const nm = e.label || e.type;
                    const extra = e.type === 'ammeter'
                        ? `<b>${st.I} А</b>`
                        : e.type === 'voltmeter'
                            ? `<b>${st.U} В</b>`
                            : `<span>${st.I} А · ${st.U} В · ${st.P} Вт</span>`;
                    return `<div class="lt-circ-ohm-row"><b>${nm}</b>${extra}</div>`;
                }).join('');

            box.innerHTML = `
                <div class="lt-circ-kpis">
                    <div><span>U<sub>ист</sub></span><b>${s.totalU} В</b></div>
                    <div><span>I<sub>общ</sub></span><b>${s.totalI} А</b></div>
                    <div><span>R<sub>общ</sub></span><b>${s.totalR !== null ? `${s.totalR} Ом` : '∞'}</b></div>
                    <div><span>P<sub>общ</sub></span><b>${s.totalP} Вт</b></div>
                </div>
                ${rows ? `<div class="lt-circ-ohm-list">${rows}</div>` : ''}
            `;
        };
        updateOhmBox();

        const lblIn = sideEl.querySelector('[data-el="elLabel"]');
        if (lblIn && el) {
            lblIn.addEventListener('input', () => { el.label = lblIn.value; redrawPreview(); updateOhmBox(); updateDiagBox(); });
            lblIn.addEventListener('keydown', e => e.stopPropagation());
        }
        const valIn = sideEl.querySelector('[data-el="elVal"]');
        if (valIn && el) {
            valIn.addEventListener('input', () => {
                const v = Number(valIn.value);
                if (Number.isFinite(v) && v >= 0) { el.value = v; redrawPreview(); updateOhmBox(); updateDiagBox(); }
            });
            valIn.addEventListener('keydown', e => e.stopPropagation());
        }
        sideEl.querySelectorAll('[data-qval]').forEach(b => b.addEventListener('click', () => {
            if (!el) return;
            pushUndo();
            el.value = Number(b.dataset.qval);
            redrawPreview(); renderSide();
        }));
        sideEl.querySelector('[data-act="toggle-sw"]')?.addEventListener('click', () => {
            pushUndo();
            el.value = Number(el.value) !== 0 ? 0 : 1;
            redrawPreview(); renderSide();
        });
        sideEl.querySelector('[data-act="flip-el"]')?.addEventListener('click', () => {
            pushUndo();
            const tx = el.x1, ty = el.y1; el.x1 = el.x2; el.y1 = el.y2; el.x2 = tx; el.y2 = ty;
            redrawPreview();
        });
        sideEl.querySelector('[data-act="del-el"]')?.addEventListener('click', () => {
            pushUndo();
            draft.elements.splice(selectedElemIdx, 1);
            selectedElemIdx = -1;
            redrawPreview(); renderSide();
        });
    };

    const syncButtons = () => {
        overlay.querySelectorAll('[data-ctool]').forEach(b => b.classList.toggle('active', b.dataset.ctool === activeTool));
        overlay.querySelector('[data-copt="values"]')?.classList.toggle('active', !!draft.showValues);
        overlay.querySelector('[data-copt="solved"]')?.classList.toggle('active', !!draft.showSolved);
        overlay.querySelector('[data-copt="bg"]')?.classList.toggle('active', !!draft.transparentBg);
        canvas.style.cursor = isPanningCanvas ? 'grabbing' : (activeTool === 'select' ? 'default' : (activeTool === 'delete' ? 'not-allowed' : 'crosshair'));
    };

    // Масштабирование колёсиком мыши вокруг курсора (можно отъезжать сколько угодно для больших схем!)
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.12 : (1 / 1.12);
        const nextCell = Math.max(28, Math.min(150, camera.cellPx * factor));
        const ratio = nextCell / camera.cellPx;
        camera.panX = sx - (sx - camera.panX) * ratio;
        camera.panY = sy - (sy - camera.panY) * ratio;
        camera.cellPx = nextCell;
        redrawPreview();
    }, { passive: false });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left, sy = e.clientY - rect.top;

        // Средняя или правая кнопка мыши всегда двигает бесконечное поле схемы
        if (e.button === 1 || e.button === 2) {
            isPanningCanvas = true;
            panStart = { sx, sy, panX: camera.panX, panY: camera.panY };
            syncButtons();
            return;
        }

        if (activeTool === 'select') {
            const ep = hitSelectedEndpoint(sx, sy);
            if (ep) {
                pushUndo();
                draggingEndpoint = ep;
                return;
            }
            const hit = hitElement(sx, sy);
            selectedElemIdx = hit;
            if (hit < 0) {
                // Зажатие на пустом месте в режиме «Выбор» удобно двигает холст схемы
                isPanningCanvas = true;
                panStart = { sx, sy, panX: camera.panX, panY: camera.panY };
                syncButtons();
            }
            renderSide();
            redrawPreview();
            return;
        }
        if (activeTool === 'delete') {
            const idx = hitElement(sx, sy);
            if (idx >= 0) {
                pushUndo();
                draft.elements.splice(idx, 1);
                selectedElemIdx = -1;
                renderSide();
                redrawPreview();
            }
            return;
        }

        const node = nearestGridNode(sx, sy);
        if (!node) return;
        if (!startNode) {
            startNode = node;
            hoverNode = node;
            isDraggingCreate = true;
            redrawPreview();
        } else {
            addComponentBetween(startNode, node);
            startNode = null;
            isDraggingCreate = false;
            renderSide();
            redrawPreview();
        }
    });

    canvas.addEventListener('pointermove', (e) => {
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left, sy = e.clientY - rect.top;

        if (isPanningCanvas && panStart) {
            camera.panX = panStart.panX + (sx - panStart.sx);
            camera.panY = panStart.panY + (sy - panStart.sy);
            redrawPreview();
            return;
        }

        const node = nearestGridNode(sx, sy);

        if (draggingEndpoint && node) {
            const el = draft.elements[draggingEndpoint.idx];
            if (el) {
                if (draggingEndpoint.end === 1 && (node.x !== el.x2 || node.y !== el.y2)) {
                    el.x1 = node.x; el.y1 = node.y;
                } else if (draggingEndpoint.end === 2 && (node.x !== el.x1 || node.y !== el.y1)) {
                    el.x2 = node.x; el.y2 = node.y;
                }
                redrawPreview();
                renderSide();
            }
            return;
        }

        if ((node?.x !== hoverNode?.x) || (node?.y !== hoverNode?.y)) {
            hoverNode = node;
            redrawPreview();
        }
    });

    canvas.addEventListener('pointerup', (e) => {
        if (isPanningCanvas) {
            isPanningCanvas = false;
            panStart = null;
            syncButtons();
            return;
        }
        if (draggingEndpoint) {
            const movedIdx = draggingEndpoint.idx;
            draggingEndpoint = null;
            if (movedIdx >= 0 && draft.elements[movedIdx]) {
                const movedEl = draft.elements[movedIdx];
                const others = draft.elements.filter((_, i) => i !== movedIdx);
                const resolved = resolveCircuitOverlap(others, movedEl);
                draft.elements = resolved.elements;
                selectedElemIdx = resolved.addedIdx;
                lastOverlapNotice = resolved.note || '';
            }
            renderSide();
            redrawPreview();
            return;
        }
        if (isDraggingCreate && startNode) {
            isDraggingCreate = false;
            const rect = canvas.getBoundingClientRect();
            const node = nearestGridNode(e.clientX - rect.left, e.clientY - rect.top);
            if (node && (node.x !== startNode.x || node.y !== startNode.y)) {
                addComponentBetween(startNode, node);
                startNode = null;
                renderSide();
                redrawPreview();
            }
        }
    });

    canvas.addEventListener('dblclick', (e) => {
        const rect = canvas.getBoundingClientRect();
        const idx = hitElement(e.clientX - rect.left, e.clientY - rect.top);
        if (idx >= 0 && draft.elements[idx].type === 'switch') {
            pushUndo();
            draft.elements[idx].value = Number(draft.elements[idx].value) !== 0 ? 0 : 1;
            selectedElemIdx = idx;
            renderSide();
            redrawPreview();
        }
    });

    const presetDd = overlay.querySelector('#ltCircPresetDd');
    presetDd.querySelector('.lt-dd-btn').addEventListener('click', (e) => { e.stopPropagation(); presetDd.classList.toggle('open'); });
    presetDd.querySelectorAll('[data-preset]').forEach(opt => opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const pr = CIRCUIT_PRESETS.find(p => p.id === opt.dataset.preset);
        if (pr) {
            pushUndo();
            draft.cols = pr.cols; draft.rows = pr.rows;
            draft.showValues = pr.showValues; draft.showSolved = pr.showSolved;
            draft.elements = pr.elements.map(el => ({ ...el }));
            selectedElemIdx = -1; startNode = null;
            presetDd.classList.remove('open');
            fitCameraToCircuit();
            syncButtons(); renderSide(); redrawPreview();
        }
    }));

    overlay.querySelectorAll('[data-czoom]').forEach(b => b.addEventListener('click', () => {
        const act = b.dataset.czoom;
        if (act === 'fit') {
            fitCameraToCircuit();
        } else {
            const rect = canvasWrap.getBoundingClientRect();
            const cx = rect.width / 2, cy = rect.height / 2;
            const factor = act === 'in' ? 1.2 : (1 / 1.2);
            const nextCell = Math.max(28, Math.min(150, camera.cellPx * factor));
            const ratio = nextCell / camera.cellPx;
            camera.panX = cx - (cx - camera.panX) * ratio;
            camera.panY = cy - (cy - camera.panY) * ratio;
            camera.cellPx = nextCell;
        }
        redrawPreview();
    }));

    const doUndo = () => {
        if (!historyStack.length) return;
        const prev = JSON.parse(historyStack.pop());
        draft.cols = prev.cols; draft.rows = prev.rows; draft.elements = prev.elements;
        selectedElemIdx = -1; startNode = null;
        syncButtons(); renderSide(); redrawPreview();
    };
    overlay.querySelector('[data-act="undo"]').addEventListener('click', doUndo);
    overlay.querySelector('[data-act="check"]')?.addEventListener('click', () => {
        const d = diagnoseCircuit(draft);
        const allIds = new Set();
        d.issues.forEach(iss => (iss.elemIds || []).forEach(id => allIds.add(id)));
        highlightElemIds = allIds;
        lastOverlapNotice = d.status === 'ok'
            ? '✓ Схема проверена: полностью рабочая, ошибок нет!'
            : `${d.headline}: ${d.summary}`;
        renderSide();
        redrawPreview();
        sideEl.querySelector('[data-el="diagCard"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    overlay.querySelector('[data-act="clear"]').addEventListener('click', () => {
        pushUndo();
        draft.elements = [];
        selectedElemIdx = -1; startNode = null; highlightElemIds = new Set(); lastOverlapNotice = '';
        renderSide(); redrawPreview();
    });

    overlay.querySelectorAll('[data-ctool]').forEach(btn => btn.addEventListener('click', () => {
        activeTool = btn.dataset.ctool; startNode = null; syncButtons(); redrawPreview();
    }));
    overlay.querySelectorAll('[data-copt]').forEach(btn => btn.addEventListener('click', () => {
        const k = btn.dataset.copt;
        if (k === 'values') draft.showValues = !draft.showValues;
        else if (k === 'solved') draft.showSolved = !draft.showSolved;
        else if (k === 'bg') draft.transparentBg = !draft.transparentBg;
        syncButtons(); redrawPreview();
    }));

    const closeModal = () => {
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', redrawPreview);
        overlay.remove();
        activeCircuitModal = null;
    };
    const onKey = (e) => {
        if (e.key === 'Escape') {
            if (startNode) { startNode = null; redrawPreview(); }
            else closeModal();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault(); doUndo();
        } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElemIdx >= 0 && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
            pushUndo();
            draft.elements.splice(selectedElemIdx, 1);
            selectedElemIdx = -1;
            renderSide(); redrawPreview();
        }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', redrawPreview);

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) { closeModal(); return; }
        if (!e.target.closest('.lt-dd')) presetDd.classList.remove('open');
    });
    overlay.querySelectorAll('[data-act="cancel"]').forEach(b => b.addEventListener('click', closeModal));
    overlay.querySelector('[data-act="save"]').addEventListener('click', () => {
        if (isNew) {
            addCircuitToBoard(canvasState, draft);
        } else {
            Object.assign(existingLayer, {
                cols: draft.cols, rows: draft.rows,
                showValues: draft.showValues, showSolved: draft.showSolved,
                transparentBg: draft.transparentBg,
                elements: draft.elements,
            });
            if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(existingLayer, canvasState);
            if (canvasState.saveState) {
                canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([existingLayer]) });
            }
            if (canvasState.redraw) canvasState.redraw();
            if (canvasState.saveViewState) canvasState.saveViewState();
        }
        closeModal();
    });

    syncButtons();
    renderSide();
    requestAnimationFrame(() => {
        fitCameraToCircuit();
        redrawPreview();
    });
}
// --- END OF FILE js/circuitLayer.js ---
