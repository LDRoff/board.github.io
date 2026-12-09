// --- START OF FILE js/mechanicsBuilder.js ---
// Понятный LEGO-компилятор для Конструктора Механики:
// Преобразует простые человеческие настройки (основа, грузы, связи Нить/Пружина,
// пружина к стене, блок с грузом, сила тяги F) в геометрически идеальную
// многотельную схему для физического PGS-движка mechanicsSandbox.js.

import { snapAllBodiesToSurfaces } from './mechanicsSandbox.js?v=1.4.36';

const SUB = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
const sub = (n) => String(n).split('').map(c => SUB[Number(c)] ?? c).join('');
const COLORS = ['#4f46e5', '#0e7490', '#b45309', '#7c3aed', '#047857', '#be123c'];

export const BUILDER_BASES = [
    { id: 'ramp',        icon: '◢', label: 'Склон',    title: 'Наклонная плоскость с трением' },
    { id: 'table',       icon: '▬', label: 'Стол',     title: 'Горизонтальная поверхность / стол' },
    { id: 'double_ramp', icon: '▲', label: '2 склона', title: 'Двойной клин с блоком на вершине (ЕГЭ №26)' },
    { id: 'hang',        icon: '┯', label: 'Подвес',   title: 'Потолок: машина Атвуда или цепочка пружин' },
];

export function createDefaultBuilderConfig(base = 'ramp') {
    const cfg = {
        base,
        g: 10,
        // ramp / table
        alpha: 30,
        mu: 0.15,
        flip: true, // подъём слева направо (блок естественно ставится на вершине справа)
        // double_ramp
        alphaL: 30,
        muL: 0.1,
        alphaR: 45,
        muR: 0.1,
        // hang
        hangMode: 'atwood', // 'atwood' | 'chain'
        // Главная группа грузов (на склоне / на столе / на левом склоне / слева у Атвуда / в цепочке)
        bodies: [
            { id: 1, m: 2, link: 'rope', k: 80, stretchCm: 15 },
        ],
        // Вторая группа (на правом склоне / справа у Атвуда)
        bodiesRight: [
            { id: 101, m: 3, link: 'rope', k: 80, stretchCm: 15 },
        ],
        // Пружина к стенке/упору (присоединяется к 1-му грузу)
        wallSpring: { enabled: false, k: 60, stretchCm: 15 },
        // Блок на вершине склона / краю стола с висящими грузами
        pulley: {
            enabled: false,
            bodies: [{ id: 201, m: 3, link: 'rope', k: 80, stretchCm: 10 }],
        },
        // Внешняя сила тяги F
        extForce: { enabled: false, mag: 20, beta: 0 },
    };

    if (base === 'table') {
        cfg.mu = 0.2;
        cfg.bodies = [{ id: 1, m: 2, link: 'rope', k: 80, stretchCm: 10 }];
        cfg.extForce = { enabled: true, mag: 15, beta: 0 };
    } else if (base === 'double_ramp') {
        cfg.bodies = [{ id: 1, m: 3, link: 'rope', k: 80, stretchCm: 10 }];
        cfg.bodiesRight = [{ id: 101, m: 4, link: 'rope', k: 80, stretchCm: 10 }];
    } else if (base === 'hang') {
        cfg.hangMode = 'atwood';
        cfg.bodies = [{ id: 1, m: 2, link: 'spring', k: 100, stretchCm: 15 }];
        cfg.bodiesRight = [{ id: 101, m: 3, link: 'rope', k: 100, stretchCm: 15 }];
    }
    return cfg;
}

export const BUILDER_PRESETS = [
    {
        id: 'ramp_spring_pulley',
        name: 'Склон + пружина + блок',
        build: () => {
            const c = createDefaultBuilderConfig('ramp');
            c.alpha = 30; c.mu = 0.15;
            c.bodies = [{ id: 1, m: 2, link: 'rope', k: 80, stretchCm: 15 }];
            c.wallSpring = { enabled: true, k: 60, stretchCm: 18 };
            c.pulley = { enabled: true, bodies: [{ id: 201, m: 3, link: 'rope', k: 80, stretchCm: 10 }] };
            return c;
        },
    },
    {
        id: 'ramp_2_blocks',
        name: '2 груза на склоне',
        build: () => {
            const c = createDefaultBuilderConfig('ramp');
            c.alpha = 30; c.mu = 0.15; c.flip = false;
            c.bodies = [
                { id: 1, m: 2, link: 'rope', k: 80, stretchCm: 10 },
                { id: 2, m: 3, link: 'rope', k: 80, stretchCm: 10 },
            ];
            return c;
        },
    },
    {
        id: 'table_train_3',
        name: 'Стол: 3 груза (нить + пружина + F)',
        build: () => {
            const c = createDefaultBuilderConfig('table');
            c.mu = 0.15;
            c.bodies = [
                { id: 1, m: 1, link: 'rope', k: 100, stretchCm: 10 },
                { id: 2, m: 2, link: 'rope', k: 100, stretchCm: 10 },
                { id: 3, m: 3, link: 'spring', k: 120, stretchCm: 15 },
            ];
            c.extForce = { enabled: true, mag: 30, beta: 20 };
            return c;
        },
    },
    {
        id: 'table_2_pulley',
        name: 'Стол + 2 груза + блок',
        build: () => {
            const c = createDefaultBuilderConfig('table');
            c.mu = 0.2;
            c.extForce = { enabled: false, mag: 20, beta: 0 };
            c.bodies = [
                { id: 1, m: 2, link: 'rope', k: 80, stretchCm: 10 },
                { id: 2, m: 2, link: 'rope', k: 80, stretchCm: 10 },
            ];
            c.pulley = { enabled: true, bodies: [{ id: 201, m: 3, link: 'rope', k: 80, stretchCm: 10 }] };
            return c;
        },
    },
    {
        id: 'double_wedge',
        name: 'Двойной клин (ЕГЭ №26)',
        build: () => createDefaultBuilderConfig('double_ramp'),
    },
    {
        id: 'atwood',
        name: 'Машина Атвуда',
        build: () => createDefaultBuilderConfig('hang'),
    },
    {
        id: 'spring_chain',
        name: 'Цепочка пружин (m₁, m₂)',
        build: () => {
            const c = createDefaultBuilderConfig('hang');
            c.hangMode = 'chain';
            c.bodies = [
                { id: 1, m: 2, link: 'spring', k: 120, stretchCm: 25 },
                { id: 2, m: 1.5, link: 'spring', k: 80, stretchCm: 18 },
            ];
            return c;
        },
    },
];

// ============================================================================
// КОМПИЛЯТОР LEGO-КОНФИГА -> ГЕОМЕТРИЧЕСКИ ИДЕАЛЬНАЯ СХЕМА SANDBOX
// ============================================================================
export function compileBuilderToSandbox(cfg) {
    const sb = {
        g: Number(cfg.g) === 9.8 ? 9.8 : 10,
        surfaces: [],
        pulleys: [],
        bodies: [],
        springs: [],
        ropes: [],
        forces: [],
    };

    let bodyCounter = 0;
    let ropeCounter = 0;
    let springCounter = 0;

    const addBody = (x, y, m, w = 1.2, h = 0.78, customId = null) => {
        bodyCounter++;
        const id = customId || `b_${bodyCounter}`;
        const b = {
            id,
            label: `m${sub(bodyCounter)}`,
            x: Number(x.toFixed(3)),
            y: Number(y.toFixed(3)),
            m: Math.max(0.1, Number(m) || 1),
            w, h,
            color: COLORS[(bodyCounter - 1) % COLORS.length],
            vx: 0, vy: 0,
        };
        sb.bodies.push(b);
        return b;
    };

    const connectBodies = (bA, bB, linkType, k, stretchCm, viaPulleys = []) => {
        if (linkType === 'spring' && viaPulleys.length === 0) {
            springCounter++;
            const dist = Math.hypot(bB.x - bA.x, bB.y - bA.y);
            const restLen = Math.max(0.3, dist - (Number(stretchCm) || 0) / 100);
            sb.springs.push({
                id: `sp_${springCounter}`,
                a: { type: 'body', id: bA.id },
                b: { type: 'body', id: bB.id },
                k: Math.max(5, Number(k) || 80),
                restLen: Number(restLen.toFixed(3)),
                label: `k${sub(springCounter)}`,
            });
        } else {
            ropeCounter++;
            sb.ropes.push({
                id: `rp_${ropeCounter}`,
                a: { type: 'body', id: bA.id },
                b: { type: 'body', id: bB.id },
                viaPulleys: [...viaPulleys],
                label: `T${sub(ropeCounter)}`,
            });
        }
    };

    const connectAnchorToBody = (ax, ay, bTarget, linkType, k, stretchCm) => {
        if (linkType === 'spring') {
            springCounter++;
            const dist = Math.hypot(bTarget.x - ax, bTarget.y - ay);
            const restLen = Math.max(0.3, dist - (Number(stretchCm) || 0) / 100);
            sb.springs.push({
                id: `sp_${springCounter}`,
                a: { type: 'anchor', x: Number(ax.toFixed(3)), y: Number(ay.toFixed(3)) },
                b: { type: 'body', id: bTarget.id },
                k: Math.max(5, Number(k) || 60),
                restLen: Number(restLen.toFixed(3)),
                label: `k${sub(springCounter)}`,
            });
        } else {
            ropeCounter++;
            sb.ropes.push({
                id: `rp_${ropeCounter}`,
                a: { type: 'anchor', x: Number(ax.toFixed(3)), y: Number(ay.toFixed(3)) },
                b: { type: 'body', id: bTarget.id },
                viaPulleys: [],
                label: `T${sub(ropeCounter)}`,
            });
        }
    };

    const base = cfg.base || 'ramp';

    // ------------------------------------------------------------------------
    // 1. НАКЛОННАЯ ПЛОСКОСТЬ (◢ Склон)
    // ------------------------------------------------------------------------
    if (base === 'ramp') {
        const alpha = Math.max(5, Math.min(60, Number(cfg.alpha) || 30));
        const mu = Math.max(0, Number(cfg.mu) || 0);
        const flip = cfg.flip !== false;
        const aRad = alpha * Math.PI / 180;
        const list = (cfg.bodies && cfg.bodies.length) ? cfg.bodies : [{ id: 1, m: 2, link: 'rope', k: 80, stretchCm: 15 }];
        const N = list.length;

        const hasWallSp = !!cfg.wallSpring?.enabled;
        const hasPulley = !!cfg.pulley?.enabled;
        const hyp = Math.max(7.2, N * 2.25 + (hasWallSp ? 2.2 : 1.0) + (hasPulley ? 0.6 : 0));
        const rw = hyp * Math.cos(aRad);
        const rh = hyp * Math.sin(aRad);

        const y0 = -2.2;
        const x0 = hasPulley ? (flip ? -rw * 0.60 : -rw * 0.40) : -rw * 0.5;
        const floorL = x0 - (hasWallSp && flip ? 1.5 : (hasPulley && !flip ? 2.4 : 1.3));
        const floorR = x0 + rw + (hasPulley && flip ? 2.4 : (hasWallSp && !flip ? 1.5 : 1.3));

        sb.surfaces.push({ id: 'floor_main', kind: 'floor', x1: floorL, y1: y0, x2: floorR, y2: y0, mu: 0.2 });
        sb.surfaces.push({ id: 'ramp_main', kind: 'ramp', x: x0, y: y0, width: rw, height: rh, flip, mu });

        const footX = flip ? x0 : (x0 + rw);
        const footY = y0;
        const peakX = flip ? (x0 + rw) : x0;
        const peakY = y0 + rh;
        const uUp = flip ? { x: Math.cos(aRad), y: Math.sin(aRad) } : { x: -Math.cos(aRad), y: Math.sin(aRad) };
        const nOut = flip ? { x: -Math.sin(aRad), y: Math.cos(aRad) } : { x: Math.sin(aRad), y: Math.cos(aRad) };

        const bw = 1.2, bh = 0.78;
        const startS = hasWallSp ? 2.7 : (N === 1 ? hyp * 0.50 : 1.55);
        const endS = hyp - (hasPulley ? 1.35 : 1.25);

        const placed = [];
        for (let i = 0; i < N; i++) {
            const s = N === 1 ? (hasWallSp ? hyp * 0.56 : hyp * 0.50) : startS + (i / (N - 1)) * (endS - startS);
            const bx = footX + uUp.x * s + nOut.x * (bh / 2);
            const by = footY + uUp.y * s + nOut.y * (bh / 2);
            const b = addBody(bx, by, list[i].m, bw, bh);
            placed.push(b);
            if (i > 0) connectBodies(placed[i - 1], b, list[i].link, list[i].k, list[i].stretchCm);
        }

        if (hasWallSp && placed.length) {
            const wx = footX + (flip ? -0.35 : 0.35);
            sb.surfaces.push({ id: 'wall_foot', kind: 'wall', x1: wx, y1: y0, x2: wx, y2: y0 + 1.45 });
            const ax = footX + nOut.x * (bh / 2);
            const ay = footY + nOut.y * (bh / 2);
            connectAnchorToBody(ax, ay, placed[0], 'spring', cfg.wallSpring.k, cfg.wallSpring.stretchCm);
        }

        if (hasPulley && placed.length) {
            const pr = 0.36;
            const px = peakX + (flip ? 0.34 : -0.34);
            const py = peakY + 0.34;
            sb.pulleys.push({ id: 'p_top', x: Number(px.toFixed(3)), y: Number(py.toFixed(3)), r: pr });

            const hangList = (cfg.pulley.bodies && cfg.pulley.bodies.length) ? cfg.pulley.bodies : [{ id: 201, m: 3, link: 'rope', k: 80, stretchCm: 10 }];
            const hx = px + (flip ? pr : -pr);
            const topHangY = Math.max(y0 + 0.95 + (hangList.length - 1) * 1.45, py - 1.85);
            const hung = [];
            for (let i = 0; i < hangList.length; i++) {
                const hy = topHangY - i * 1.55;
                const hb = addBody(hx, hy, hangList[i].m, 1.05, 0.82);
                hung.push(hb);
                if (i > 0) connectBodies(hung[i - 1], hb, hangList[i].link, hangList[i].k, hangList[i].stretchCm);
            }
            connectBodies(placed[placed.length - 1], hung[0], 'rope', 80, 0, ['p_top']);
        }

        if (cfg.extForce?.enabled && placed.length) {
            const lead = placed[placed.length - 1];
            const baseDeg = flip ? alpha : (180 - alpha);
            const angDeg = flip ? (baseDeg + (Number(cfg.extForce.beta) || 0)) : (baseDeg - (Number(cfg.extForce.beta) || 0));
            sb.forces.push({
                id: 'f_ext', bodyId: lead.id, mag: Math.max(0, Number(cfg.extForce.mag) || 20),
                angleDeg: Math.round(angDeg), label: 'F', color: '#059669',
            });
        }
        snapAllBodiesToSurfaces(sb, 0.4);
        return sb;
    }

    // ------------------------------------------------------------------------
    // 2. ГОРИЗОНТАЛЬНЫЙ СТОЛ (▬ Стол)
    // ------------------------------------------------------------------------
    if (base === 'table') {
        const mu = Math.max(0, Number(cfg.mu) || 0);
        const list = (cfg.bodies && cfg.bodies.length) ? cfg.bodies : [{ id: 1, m: 2, link: 'rope', k: 80, stretchCm: 10 }];
        const N = list.length;
        const hasWallSp = !!cfg.wallSpring?.enabled;
        const hasPulley = !!cfg.pulley?.enabled;
        const bw = 1.2, bh = 0.8;

        const y0 = hasPulley ? 0.35 : -1.5;
        const spacing = 2.55;
        const trackW = Math.max(5.8, (N - 1) * spacing + 2.8 + (hasWallSp ? 2.1 : 0));
        const xLeft = hasPulley ? (-trackW * 0.62) : (-trackW * 0.5);
        const xRight = xLeft + trackW;

        sb.surfaces.push({ id: 'table_top', kind: 'floor', x1: xLeft, y1: y0, x2: xRight, y2: y0, mu });
        if (hasPulley) {
            sb.surfaces.push({ id: 'table_leg', kind: 'wall', x1: xRight, y1: y0, x2: xRight, y2: y0 - 3.2 });
        }

        const startX = hasWallSp ? (xLeft + 2.55) : (N === 1 ? (xLeft + xRight) * 0.5 : xLeft + 1.35);
        const placed = [];
        for (let i = 0; i < N; i++) {
            const bx = N === 1 ? startX : startX + i * spacing;
            const b = addBody(bx, y0 + bh / 2, list[i].m, bw, bh);
            placed.push(b);
            if (i > 0) connectBodies(placed[i - 1], b, list[i].link, list[i].k, list[i].stretchCm);
        }

        if (hasWallSp && placed.length) {
            sb.surfaces.push({ id: 'wall_left', kind: 'wall', x1: xLeft, y1: y0, x2: xLeft, y2: y0 + 2.1 });
            connectAnchorToBody(xLeft, y0 + bh / 2, placed[0], 'spring', cfg.wallSpring.k, cfg.wallSpring.stretchCm);
        }

        if (hasPulley && placed.length) {
            const pr = 0.36;
            const px = xRight + 0.30;
            // Верхний обод блока строго на уровне центров грузов (y0 + bh/2) => идеально горизонтальная нить!
            const py = y0 + bh / 2 - pr;
            sb.pulleys.push({ id: 'p_edge', x: Number(px.toFixed(3)), y: Number(py.toFixed(3)), r: pr });

            const hangList = (cfg.pulley.bodies && cfg.pulley.bodies.length) ? cfg.pulley.bodies : [{ id: 201, m: 3, link: 'rope', k: 80, stretchCm: 10 }];
            const hx = px + pr;
            const hung = [];
            for (let i = 0; i < hangList.length; i++) {
                const hy = py - 1.65 - i * 1.5;
                const hb = addBody(hx, hy, hangList[i].m, 1.05, 0.82);
                hung.push(hb);
                if (i > 0) connectBodies(hung[i - 1], hb, hangList[i].link, hangList[i].k, hangList[i].stretchCm);
            }
            connectBodies(placed[placed.length - 1], hung[0], 'rope', 80, 0, ['p_edge']);
        }

        if (cfg.extForce?.enabled && placed.length) {
            const lead = placed[placed.length - 1];
            sb.forces.push({
                id: 'f_ext', bodyId: lead.id, mag: Math.max(0, Number(cfg.extForce.mag) || 20),
                angleDeg: Math.round(Number(cfg.extForce.beta) || 0), label: 'F', color: '#059669',
            });
        }
        return sb;
    }

    // ------------------------------------------------------------------------
    // 3. ДВОЙНОЙ КЛИН (▲ 2 склона — ЕГЭ №26)
    // ------------------------------------------------------------------------
    if (base === 'double_ramp') {
        const aL = Math.max(12, Math.min(60, Number(cfg.alphaL) || 30));
        const aR = Math.max(12, Math.min(60, Number(cfg.alphaR) || 45));
        const muL = Math.max(0, Number(cfg.muL) || 0);
        const muR = Math.max(0, Number(cfg.muR) || 0);
        const leftList = (cfg.bodies && cfg.bodies.length) ? cfg.bodies : [{ id: 1, m: 3, link: 'rope', k: 80, stretchCm: 10 }];
        const rightList = (cfg.bodiesRight && cfg.bodiesRight.length) ? cfg.bodiesRight : [{ id: 101, m: 4, link: 'rope', k: 80, stretchCm: 10 }];

        const maxN = Math.max(leftList.length, rightList.length);
        const H = maxN > 1 ? 3.9 : 3.2;
        const wL = H / Math.tan(aL * Math.PI / 180);
        const wR = H / Math.tan(aR * Math.PI / 180);
        const y0 = -2.2;

        sb.surfaces.push({ id: 'floor_dw', kind: 'floor', x1: -wL - 1.2, y1: y0, x2: wR + 1.2, y2: y0, mu: 0.15 });
        sb.surfaces.push({ id: 'ramp_L', kind: 'ramp', x: -wL, y: y0, width: wL, height: H, flip: true, mu: muL });
        sb.surfaces.push({ id: 'ramp_R', kind: 'ramp', x: 0, y: y0, width: wR, height: H, flip: false, mu: muR });

        const pr = 0.36;
        sb.pulleys.push({ id: 'p_peak', x: 0, y: Number((y0 + H + 0.42).toFixed(3)), r: pr });

        const bh = 0.76, bw = 1.18;
        // Левые грузы (снизу вверх к вершине)
        const radL = aL * Math.PI / 180;
        const hypL = Math.hypot(wL, H);
        const uL = { x: Math.cos(radL), y: Math.sin(radL) };
        const nL = { x: -Math.sin(radL), y: Math.cos(radL) };
        const placedL = [];
        for (let i = 0; i < leftList.length; i++) {
            const frac = leftList.length === 1 ? 0.52 : (0.28 + (i / (leftList.length - 1)) * 0.42);
            const s = hypL * frac;
            const b = addBody(-wL + uL.x * s + nL.x * (bh / 2), y0 + uL.y * s + nL.y * (bh / 2), leftList[i].m, bw, bh);
            placedL.push(b);
            if (i > 0) connectBodies(placedL[i - 1], b, leftList[i].link, leftList[i].k, leftList[i].stretchCm);
        }

        // Правые грузы (от вершины вниз)
        const radR = aR * Math.PI / 180;
        const hypR = Math.hypot(wR, H);
        const uR = { x: Math.cos(radR), y: -Math.sin(radR) };
        const nR = { x: Math.sin(radR), y: Math.cos(radR) };
        const placedR = [];
        for (let i = 0; i < rightList.length; i++) {
            const frac = rightList.length === 1 ? 0.48 : (0.30 + (i / (rightList.length - 1)) * 0.42);
            const s = hypR * frac;
            const b = addBody(0 + uR.x * s + nR.x * (bh / 2), (y0 + H) + uR.y * s + nR.y * (bh / 2), rightList[i].m, bw, bh);
            placedR.push(b);
            if (i > 0) connectBodies(placedR[i - 1], b, rightList[i].link, rightList[i].k, rightList[i].stretchCm);
        }

        // Главная нить через блок на вершине
        connectBodies(placedL[placedL.length - 1], placedR[0], 'rope', 80, 0, ['p_peak']);

        if (cfg.wallSpring?.enabled && placedL.length) {
            connectAnchorToBody(-wL + nL.x * (bh / 2), y0 + nL.y * (bh / 2), placedL[0], 'spring', cfg.wallSpring.k, cfg.wallSpring.stretchCm);
        }
        if (cfg.extForce?.enabled && placedR.length) {
            const lead = placedR[placedR.length - 1];
            sb.forces.push({
                id: 'f_ext', bodyId: lead.id, mag: Math.max(0, Number(cfg.extForce.mag) || 15),
                angleDeg: Math.round(-aR + (Number(cfg.extForce.beta) || 0)), label: 'F', color: '#059669',
            });
        }
        snapAllBodiesToSurfaces(sb, 0.4);
        return sb;
    }

    // ------------------------------------------------------------------------
    // 4. ПОТОЛОК / ПОДВЕС (┯ Атвуд или вертикальная цепочка пружин)
    // ------------------------------------------------------------------------
    const ceilY = 2.65;
    sb.surfaces.push({ id: 'ceil', kind: 'wall', x1: -2.8, y1: ceilY, x2: 2.8, y2: ceilY });

    if (cfg.hangMode === 'chain') {
        const list = (cfg.bodies && cfg.bodies.length) ? cfg.bodies : [{ id: 1, m: 2, link: 'spring', k: 100, stretchCm: 20 }];
        const placed = [];
        for (let i = 0; i < list.length; i++) {
            const by = ceilY - 2.0 - i * 2.15;
            const b = addBody(0, by, list[i].m, 1.25, 0.82);
            placed.push(b);
            if (i === 0) connectAnchorToBody(0, ceilY, b, list[0].link || 'spring', list[0].k, list[0].stretchCm);
            else connectBodies(placed[i - 1], b, list[i].link || 'spring', list[i].k, list[i].stretchCm);
        }
        if (cfg.extForce?.enabled && placed.length) {
            sb.forces.push({
                id: 'f_ext', bodyId: placed[placed.length - 1].id,
                mag: Math.max(0, Number(cfg.extForce.mag) || 15),
                angleDeg: -90, label: 'F', color: '#059669',
            });
        }
        return sb;
    }

    // Машина Атвуда (по 1–2 груза с каждой стороны блока!)
    const pr = 0.46;
    const py = 1.85;
    sb.surfaces.push({ id: 'pulley_rod', kind: 'wall', x1: 0, y1: ceilY, x2: 0, y2: py });
    sb.pulleys.push({ id: 'p_atwood', x: 0, y: py, r: pr });

    const leftList = (cfg.bodies && cfg.bodies.length) ? cfg.bodies : [{ id: 1, m: 2, link: 'rope', k: 80, stretchCm: 10 }];
    const rightList = (cfg.bodiesRight && cfg.bodiesRight.length) ? cfg.bodiesRight : [{ id: 101, m: 3, link: 'rope', k: 80, stretchCm: 10 }];

    const placedL = [];
    for (let i = 0; i < leftList.length; i++) {
        const b = addBody(-pr, py - 2.0 - i * 1.65, leftList[i].m, 1.1, 0.82);
        placedL.push(b);
        if (i > 0) connectBodies(placedL[i - 1], b, leftList[i].link, leftList[i].k, leftList[i].stretchCm);
    }
    const placedR = [];
    for (let i = 0; i < rightList.length; i++) {
        const b = addBody(pr, py - 2.0 - i * 1.65, rightList[i].m, 1.1, 0.82);
        placedR.push(b);
        if (i > 0) connectBodies(placedR[i - 1], b, rightList[i].link, rightList[i].k, rightList[i].stretchCm);
    }
    connectBodies(placedL[0], placedR[0], 'rope', 80, 0, ['p_atwood']);

    if (cfg.extForce?.enabled && placedR.length) {
        sb.forces.push({
            id: 'f_ext', bodyId: placedR[placedR.length - 1].id,
            mag: Math.max(0, Number(cfg.extForce.mag) || 10),
            angleDeg: -90, label: 'F', color: '#059669',
        });
    }
    return sb;
}
