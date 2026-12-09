// --- START OF FILE js/mechanicsSandbox.js ---
// Полноценный модульный Конструктор Механики (Sandbox) для ОГЭ, ЕГЭ и олимпиад:
// Произвольные комбинации: несколько грузов, наклонные плоскости, столы/стенки, неподвижные блоки,
// пружины (между телами и к опорам), нити через 0/1/2+ блока и произвольные внешние силы F.
// Многотельный физический PGS-солвер (натяжения Tᵢ, реакции Nᵢ, трение покоя/скольжения Fтр,
// закон Гука Fупр = k·Δx, ускорения aᵢ) + живая 60fps симуляция ▶/⏸/↺ + чистый JSON для WebRTC.

function fmt(v, d = 2) {
    if (!Number.isFinite(v)) return '0';
    return Number(v.toFixed(d)).toString();
}

const BODY_COLORS = ['#4f46e5', '#0e7490', '#b45309', '#7c3aed', '#047857', '#be123c'];

export function cloneSandbox(sb) {
    return JSON.parse(JSON.stringify(sb));
}

// ============================================================================
// 1. ГОТОВЫЕ СЛОЖНЫЕ ПРЕСЕТЫ (СОБРАНЫ ИЗ ТЕХ ЖЕ МОДУЛЬНЫХ ДЕТАЛЕЙ!)
// ============================================================================
export const SANDBOX_PRESETS = [
    {
        id: 'ramp_spring_pulley',
        name: 'Склон + пружина + блок',
        desc: 'Груз m₁ на наклонной доске соединён пружиной со стенкой и нитью через блок с m₂',
        build: () => ({
            g: 10,
            surfaces: [
                { id: 's1', kind: 'floor', x1: -6.5, y1: -2.2, x2: 6.5, y2: -2.2, mu: 0.2 },
                { id: 'r1', kind: 'ramp', x: -4.2, y: -2.2, width: 6.2, height: 3.58, flip: true, mu: 0.15 },
                { id: 'w1', kind: 'wall', x1: -4.6, y1: -2.2, x2: -4.6, y2: -0.6 },
            ],
            pulleys: [
                { id: 'p1', x: 2.32, y: 1.70, r: 0.36 },
            ],
            bodies: [
                { id: 'b1', label: 'm₁', x: -1.35, y: -0.10, m: 2, w: 1.25, h: 0.78, color: '#4f46e5', vx: 0, vy: 0 },
                { id: 'b2', label: 'm₂', x: 2.68, y: -0.25, m: 3, w: 1.05, h: 0.85, color: '#0e7490', vx: 0, vy: 0 },
            ],
            springs: [
                { id: 'sp1', a: { type: 'anchor', x: -4.2, y: -2.2 }, b: { type: 'body', id: 'b1' }, k: 60, restLen: 3.35, label: 'k₁' },
            ],
            ropes: [
                { id: 'rp1', a: { type: 'body', id: 'b1' }, b: { type: 'body', id: 'b2' }, viaPulleys: ['p1'], label: 'T₁' },
            ],
            forces: [],
        }),
    },
    {
        id: 'two_on_ramp',
        name: '2 груза на склоне',
        desc: 'Два связанных груза m₁ и m₂ на одной наклонной плоскости с трением',
        build: () => ({
            g: 10,
            surfaces: [
                { id: 's1', kind: 'floor', x1: -6.2, y1: -2.2, x2: 6.2, y2: -2.2, mu: 0.2 },
                { id: 'r1', kind: 'ramp', x: -4.6, y: -2.2, width: 9.2, height: 4.8, flip: false, mu: 0.15 },
            ],
            pulleys: [],
            bodies: [
                { id: 'b1', label: 'm₁', x: -2.15, y: 1.65, m: 2, w: 1.2, h: 0.76, color: '#4f46e5', vx: 0, vy: 0 },
                { id: 'b2', label: 'm₂', x: 0.85, y: 0.10, m: 3, w: 1.25, h: 0.76, color: '#0e7490', vx: 0, vy: 0 },
            ],
            springs: [],
            ropes: [
                { id: 'rp1', a: { type: 'body', id: 'b1' }, b: { type: 'body', id: 'b2' }, viaPulleys: [], label: 'T₁' },
            ],
            forces: [],
        }),
    },
    {
        id: 'double_wedge',
        name: 'Двойной клин (ЕГЭ)',
        desc: 'Классика ЕГЭ №26: два склона (30° и 45°), блок на вершине, m₁ и m₂',
        build: () => ({
            g: 10,
            surfaces: [
                { id: 's1', kind: 'floor', x1: -6.5, y1: -2.2, x2: 6.5, y2: -2.2, mu: 0.15 },
                { id: 'r1', kind: 'ramp', x: -5.4, y: -2.2, width: 5.4, height: 3.12, flip: true, mu: 0.1 },
                { id: 'r2', kind: 'ramp', x: 0.0, y: -2.2, width: 3.12, height: 3.12, flip: false, mu: 0.1 },
            ],
            pulleys: [
                { id: 'p1', x: 0.0, y: 1.32, r: 0.36 },
            ],
            bodies: [
                { id: 'b1', label: 'm₁', x: -2.9, y: -0.42, m: 3, w: 1.2, h: 0.76, color: '#4f46e5', vx: 0, vy: 0 },
                { id: 'b2', label: 'm₂', x: 1.85, y: -0.35, m: 4, w: 1.2, h: 0.76, color: '#0e7490', vx: 0, vy: 0 },
            ],
            springs: [],
            ropes: [
                { id: 'rp1', a: { type: 'body', id: 'b1' }, b: { type: 'body', id: 'b2' }, viaPulleys: ['p1'], label: 'T₁' },
            ],
            forces: [],
        }),
    },
    {
        id: 'train_3',
        name: 'Поезд из 3 грузов',
        desc: 'm₁ — нить T₁ — m₂ — пружина k — m₃ + внешняя сила тяги F под углом',
        build: () => ({
            g: 10,
            surfaces: [
                { id: 's1', kind: 'floor', x1: -6.2, y1: -1.6, x2: 6.2, y2: -1.6, mu: 0.15 },
            ],
            pulleys: [],
            bodies: [
                { id: 'b1', label: 'm₁', x: -4.2, y: -1.2, m: 1, w: 1.15, h: 0.8, color: '#4f46e5', vx: 0, vy: 0 },
                { id: 'b2', label: 'm₂', x: -1.4, y: -1.2, m: 2, w: 1.2, h: 0.8, color: '#0e7490', vx: 0, vy: 0 },
                { id: 'b3', label: 'm₃', x: 1.7, y: -1.2, m: 3, w: 1.25, h: 0.8, color: '#b45309', vx: 0, vy: 0 },
            ],
            springs: [
                { id: 'sp1', a: { type: 'body', id: 'b2' }, b: { type: 'body', id: 'b3' }, k: 120, restLen: 2.95, label: 'k₁' },
            ],
            ropes: [
                { id: 'rp1', a: { type: 'body', id: 'b1' }, b: { type: 'body', id: 'b2' }, viaPulleys: [], label: 'T₁' },
            ],
            forces: [
                { id: 'f1', bodyId: 'b3', mag: 30, angleDeg: 20, label: 'F₁', color: '#059669' },
            ],
        }),
    },
    {
        id: 'table_2_pulley',
        name: 'Стол + 2 груза + блок',
        desc: 'Два груза на столе (m₁ и m₂) связаны нитями через блок с висящим m₃',
        build: () => ({
            g: 10,
            surfaces: [
                { id: 's1', kind: 'floor', x1: -5.8, y1: 0.2, x2: 2.0, y2: 0.2, mu: 0.2 },
                { id: 'w1', kind: 'wall', x1: 2.0, y1: 0.2, x2: 2.0, y2: -2.6 },
            ],
            pulleys: [
                { id: 'p1', x: 2.28, y: 0.24, r: 0.36 },
            ],
            bodies: [
                { id: 'b1', label: 'm₁', x: -3.9, y: 0.6, m: 2, w: 1.2, h: 0.8, color: '#4f46e5', vx: 0, vy: 0 },
                { id: 'b2', label: 'm₂', x: -0.9, y: 0.6, m: 2, w: 1.2, h: 0.8, color: '#0e7490', vx: 0, vy: 0 },
                { id: 'b3', label: 'm₃', x: 2.64, y: -1.35, m: 3, w: 1.05, h: 0.85, color: '#b45309', vx: 0, vy: 0 },
            ],
            springs: [],
            ropes: [
                { id: 'rp1', a: { type: 'body', id: 'b1' }, b: { type: 'body', id: 'b2' }, viaPulleys: [], label: 'T₁' },
                { id: 'rp2', a: { type: 'body', id: 'b2' }, b: { type: 'body', id: 'b3' }, viaPulleys: ['p1'], label: 'T₂' },
            ],
            forces: [],
        }),
    },
    {
        id: 'spring_chain',
        name: 'Цепочка пружин (m₁, m₂)',
        desc: 'Два груза последовательно на двух вертикальных пружинах k₁ и k₂',
        build: () => ({
            g: 10,
            surfaces: [
                { id: 'w1', kind: 'wall', x1: -2.6, y1: 2.7, x2: 2.6, y2: 2.7 },
            ],
            pulleys: [],
            bodies: [
                { id: 'b1', label: 'm₁', x: 0, y: 0.65, m: 2, w: 1.3, h: 0.82, color: '#4f46e5', vx: 0, vy: 0 },
                { id: 'b2', label: 'm₂', x: 0, y: -1.75, m: 1.5, w: 1.2, h: 0.82, color: '#0e7490', vx: 0, vy: 0 },
            ],
            springs: [
                { id: 'sp1', a: { type: 'anchor', x: 0, y: 2.7 }, b: { type: 'body', id: 'b1' }, k: 120, restLen: 1.75, label: 'k₁' },
                { id: 'sp2', a: { type: 'body', id: 'b1' }, b: { type: 'body', id: 'b2' }, k: 80, restLen: 2.15, label: 'k₂' },
            ],
            ropes: [],
            forces: [],
        }),
    },
    {
        id: 'movable_pulley_system',
        name: 'Подвижный блок (полиспаст)',
        desc: 'Классика ЕГЭ: одна нить через подвижный блок (выигрыш в силе 2×) и два неподвижных блока',
        build: () => ({
            g: 10,
            surfaces: [
                { id: 'w1', kind: 'wall', x1: -3.4, y1: 2.85, x2: 3.4, y2: 2.85 },
            ],
            pulleys: [
                { id: 'p1', x: -1.9, y: 0.45, r: 0.36, movableBodyId: 'b2', offsetY: 1.0 },
                { id: 'p2', x: -1.18, y: 2.05, r: 0.36 },
                { id: 'p3', x: 1.5, y: 2.05, r: 0.36 },
            ],
            bodies: [
                { id: 'b2', label: 'm₂', x: -1.9, y: -0.55, m: 4, w: 1.25, h: 0.82, color: '#0e7490', vx: 0, vy: 0 },
                { id: 'b1', label: 'm₁', x: 1.86, y: 0.25, m: 3, w: 1.12, h: 0.82, color: '#4f46e5', vx: 0, vy: 0 },
            ],
            springs: [],
            ropes: [
                {
                    id: 'rp1',
                    a: { type: 'anchor', x: -2.26, y: 2.85 },
                    b: { type: 'body', id: 'b1' },
                    viaPulleys: ['p1', 'p2', 'p3'],
                    label: 'T₁',
                },
            ],
            forces: [],
        }),
    },
    {
        id: 'two_pulleys_table',
        name: 'Система из 2 блоков',
        desc: 'Стол с двумя блоками по краям: m₁ и m₃ на свисающих концах, m₂ с трением на столе',
        build: () => ({
            g: 10,
            surfaces: [
                { id: 's1', kind: 'floor', x1: -2.8, y1: 0.35, x2: 2.8, y2: 0.35, mu: 0.15 },
                { id: 'w1', kind: 'wall', x1: -2.8, y1: 0.35, x2: -2.8, y2: -2.5 },
                { id: 'w2', kind: 'wall', x1: 2.8, y1: 0.35, x2: 2.8, y2: -2.5 },
            ],
            pulleys: [
                { id: 'p1', x: -3.08, y: 0.38, r: 0.36 },
                { id: 'p2', x: 3.08, y: 0.38, r: 0.36 },
            ],
            bodies: [
                { id: 'b1', label: 'm₁', x: -3.44, y: -1.25, m: 1.5, w: 1.05, h: 0.82, color: '#4f46e5', vx: 0, vy: 0 },
                { id: 'b2', label: 'm₂', x: 0, y: 0.75, m: 2, w: 1.25, h: 0.8, color: '#0e7490', vx: 0, vy: 0 },
                { id: 'b3', label: 'm₃', x: 3.44, y: -1.25, m: 3.5, w: 1.05, h: 0.82, color: '#b45309', vx: 0, vy: 0 },
            ],
            springs: [],
            ropes: [
                { id: 'rp1', a: { type: 'body', id: 'b1' }, b: { type: 'body', id: 'b2' }, viaPulleys: ['p1'], label: 'T₁' },
                { id: 'rp2', a: { type: 'body', id: 'b2' }, b: { type: 'body', id: 'b3' }, viaPulleys: ['p2'], label: 'T₂' },
            ],
            forces: [],
        }),
    },
    {
        id: 'empty',
        name: 'Чистый лист',
        desc: 'Пустой горизонтальный пол — собирайте свою конфигурацию с нуля',
        build: () => ({
            g: 10,
            surfaces: [
                { id: 's1', kind: 'floor', x1: -6.2, y1: -2.0, x2: 6.2, y2: -2.0, mu: 0.2 },
            ],
            pulleys: [],
            bodies: [
                { id: 'b1', label: 'm₁', x: 0, y: -1.6, m: 2, w: 1.25, h: 0.8, color: '#4f46e5', vx: 0, vy: 0 },
            ],
            springs: [],
            ropes: [],
            forces: [],
        }),
    },
];

export function createDefaultSandbox(presetId = 'ramp_spring_pulley') {
    const pr = SANDBOX_PRESETS.find(p => p.id === presetId) || SANDBOX_PRESETS[0];
    const sb = pr.build();
    snapAllBodiesToSurfaces(sb, 0.55);
    syncMovablePulleys(sb);
    return sb;
}

export function syncMovablePulleys(sb) {
    if (!sb || !sb.pulleys?.length) return;
    const bodiesMap = new Map((sb.bodies || []).map(b => [b.id, b]));
    for (const p of sb.pulleys) {
        if (!p.movableBodyId) continue;
        const b = bodiesMap.get(p.movableBodyId);
        if (!b) {
            delete p.movableBodyId;
            continue;
        }
        const offY = Number.isFinite(p.offsetY) ? p.offsetY : 1.0;
        p.x = b.x;
        p.y = b.y + offY;
    }
}

// ============================================================================
// 2. ГЕОМЕТРИЯ ОПОР И МАГНИТНОЕ ПРИЛИПАНИЕ ГРУЗОВ К СКЛОНАМ И СТОЛАМ
// ============================================================================
export function getSupportSegments(surfaces = []) {
    const segs = [];
    for (const s of surfaces) {
        if (s.kind === 'floor') {
            const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
            const len = Math.hypot(dx, dy);
            if (len < 0.05) continue;
            // Гарантируем ориентацию слева направо, нормаль вверх
            const flipDir = dx < 0;
            const p1 = flipDir ? { x: s.x2, y: s.y2 } : { x: s.x1, y: s.y1 };
            const p2 = flipDir ? { x: s.x1, y: s.y1 } : { x: s.x2, y: s.y2 };
            const tx = (p2.x - p1.x) / len, ty = (p2.y - p1.y) / len;
            segs.push({
                id: s.id, kind: 'floor', surface: s,
                p1, p2, len,
                t: { x: tx, y: ty },
                n: { x: -ty, y: tx },
                mu: Math.max(0, Number(s.mu) || 0),
                alphaDeg: Math.abs(Math.atan2(ty, tx) * 180 / Math.PI),
            });
        } else if (s.kind === 'ramp') {
            const x = Number(s.x) || 0, y = Number(s.y) || 0;
            const rw = Math.max(0.5, Number(s.width) || 4);
            const rh = Math.max(0.2, Number(s.height) || 2.5);
            const p1 = s.flip ? { x, y } : { x, y: y + rh };
            const p2 = s.flip ? { x: x + rw, y: y + rh } : { x: x + rw, y };
            const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            const tx = (p2.x - p1.x) / len, ty = (p2.y - p1.y) / len;
            segs.push({
                id: s.id, kind: 'ramp', surface: s,
                p1, p2, len,
                t: { x: tx, y: ty },
                n: { x: -ty, y: tx }, // всегда направлена ВВЕРХ от гипотенузы!
                mu: Math.max(0, Number(s.mu) || 0),
                alphaDeg: Math.atan2(rh, rw) * 180 / Math.PI,
            });
        }
    }
    return segs;
}

export function findBodySurfaceContact(body, segs, maxGap = 0.28) {
    const halfH = (body.h || 0.8) / 2;
    let best = null;
    let bestErr = Infinity;
    for (const seg of segs) {
        const rx = body.x - seg.p1.x, ry = body.y - seg.p1.y;
        const proj = rx * seg.t.x + ry * seg.t.y;
        if (proj < -0.15 || proj > seg.len + 0.15) continue;
        const distN = rx * seg.n.x + ry * seg.n.y;
        const err = Math.abs(distN - halfH);
        if (err <= maxGap && err < bestErr) {
            bestErr = err;
            best = { seg, proj, distN, halfH };
        }
    }
    return best;
}

export function snapBodyToSurface(body, surfaces, maxGap = 0.48) {
    const segs = getSupportSegments(surfaces);
    const contact = findBodySurfaceContact(body, segs, maxGap);
    if (!contact) return null;
    const clampedProj = Math.max((body.w || 1.2) * 0.35, Math.min(contact.seg.len - (body.w || 1.2) * 0.35, contact.proj));
    body.x = contact.seg.p1.x + contact.seg.t.x * clampedProj + contact.seg.n.x * contact.halfH;
    body.y = contact.seg.p1.y + contact.seg.t.y * clampedProj + contact.seg.n.y * contact.halfH;
    return contact.seg;
}

export function snapAllBodiesToSurfaces(sb, maxGap = 0.52) {
    const segs = getSupportSegments(sb.surfaces || []);
    for (const b of (sb.bodies || [])) {
        const contact = findBodySurfaceContact(b, segs, maxGap);
        if (contact) {
            const clampedProj = Math.max(0.2, Math.min(contact.seg.len - 0.2, contact.proj));
            b.x = contact.seg.p1.x + contact.seg.t.x * clampedProj + contact.seg.n.x * contact.halfH;
            b.y = contact.seg.p1.y + contact.seg.t.y * clampedProj + contact.seg.n.y * contact.halfH;
        }
    }
}

// Магнитное выравнивание подвесного груза строго вертикально под ободом блока или верхним креплением
export function snapBodyVerticalPlumb(sb, body, maxDx = 0.62) {
    if (!sb || !body) return null;
    if ((sb.pulleys || []).some(p => p.movableBodyId === body.id)) return null;
    const candidates = [];
    const bodiesMap = new Map((sb.bodies || []).map(b => [b.id, b]));
    const pulleysMap = new Map((sb.pulleys || []).map(p => [p.id, p]));

    // 1. Блоки, через которые проходит нить к этому грузу (высший приоритет)
    for (const rp of (sb.ropes || [])) {
        const isA = rp.a?.type === 'body' && rp.a.id === body.id;
        const isB = rp.b?.type === 'body' && rp.b.id === body.id;
        if (!isA && !isB) continue;
        const pids = rp.viaPulleys || [];
        if (pids.length) {
            const p = pulleysMap.get(isA ? pids[0] : pids[pids.length - 1]);
            if (p && body.y < p.y + 0.15) {
                const r = p.r || 0.36;
                candidates.push({ x: p.x + r, topY: p.y, prio: 1 });
                candidates.push({ x: p.x - r, topY: p.y, prio: 1 });
            }
        } else {
            const other = isA ? getEndpointWorld(rp.b, bodiesMap) : getEndpointWorld(rp.a, bodiesMap);
            if (body.y < other.y - 0.1) candidates.push({ x: other.x, topY: other.y, prio: 1 });
        }
    }

    // 2. Пружины, идущие вверх от этого груза
    for (const sp of (sb.springs || [])) {
        const isA = sp.a?.type === 'body' && sp.a.id === body.id;
        const isB = sp.b?.type === 'body' && sp.b.id === body.id;
        if (!isA && !isB) continue;
        const other = isA ? getEndpointWorld(sp.b, bodiesMap) : getEndpointWorld(sp.a, bodiesMap);
        if (body.y < other.y - 0.1) candidates.push({ x: other.x, topY: other.y, prio: 1 });
    }

    // 3. Любые блоки на схеме, под которыми перетаскивают груз
    for (const p of (sb.pulleys || [])) {
        if (body.y < p.y + 0.15) {
            const r = p.r || 0.36;
            candidates.push({ x: p.x + r, topY: p.y, prio: 2 });
            candidates.push({ x: p.x - r, topY: p.y, prio: 2 });
        }
    }

    let best = null;
    let bestScore = Infinity;
    for (const c of candidates) {
        const dx = Math.abs(body.x - c.x);
        if (dx <= maxDx) {
            const score = dx + (c.prio - 1) * 0.12;
            if (score < bestScore) { bestScore = score; best = c; }
        }
    }
    if (!best) return null;
    body.x = Number(best.x.toFixed(3));
    return { x: best.x, topY: best.topY, botY: body.y };
}

export function getEndpointWorld(ep, bodiesMap) {
    if (!ep) return { x: 0, y: 0 };
    if (ep.type === 'body') {
        const b = bodiesMap.get(ep.id);
        return b ? { x: b.x, y: b.y } : { x: 0, y: 0 };
    }
    return { x: Number(ep.x) || 0, y: Number(ep.y) || 0 };
}

export function getRopePolyline(rope, bodiesMap, pulleysMap) {
    const pts = [getEndpointWorld(rope.a, bodiesMap)];
    for (const pid of (rope.viaPulleys || [])) {
        const p = pulleysMap.get(pid);
        if (p) pts.push({ x: p.x, y: p.y, pulley: p });
    }
    pts.push(getEndpointWorld(rope.b, bodiesMap));
    return pts;
}

// Единая точная касательная геометрия нити на ободе блоков (используется и физикой, и рендером!)
function worldTangentPair(px, py, cx, cy, r) {
    const dx = px - cx, dy = py - cy;
    const d = Math.hypot(dx, dy);
    if (d <= r + 1e-3) {
        const ang = Math.atan2(dy, dx);
        const pt = { x: cx, y: cy, ang };
        return [pt, pt];
    }
    const base = Math.atan2(dy, dx);
    const off = Math.acos(Math.min(1, r / d));
    const a1 = base + off, a2 = base - off;
    return [
        { x: cx + Math.cos(a1) * r, y: cy + Math.sin(a1) * r, ang: a1 },
        { x: cx + Math.cos(a2) * r, y: cy + Math.sin(a2) * r, ang: a2 },
    ];
}

function pickBestPulleyWrap(prevPt, nextPt, cx, cy, r, preferUnder = false) {
    const [in1, in2] = worldTangentPair(prevPt.x, prevPt.y, cx, cy, r);
    const [out1, out2] = worldTangentPair(nextPt.x, nextPt.y, cx, cy, r);
    const makeCand = (tIn) => {
        const crossIn = (prevPt.x - cx) * (tIn.y - cy) - (prevPt.y - cy) * (tIn.x - cx);
        const crossOut1 = (nextPt.x - cx) * (out1.y - cy) - (nextPt.y - cy) * (out1.x - cx);
        const tOut = (crossIn * crossOut1 <= 0) ? out1 : out2;
        const anticlockwiseScreen = crossIn > 0;
        const dAng = anticlockwiseScreen
            ? ((tOut.ang - tIn.ang) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)
            : ((tIn.ang - tOut.ang) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const midAng = anticlockwiseScreen ? (tIn.ang + dAng * 0.5) : (tIn.ang - dAng * 0.5);
        const midY = cy + Math.sin(midAng) * r;
        return { tIn, tOut, anticlockwiseScreen, dAng, midY };
    };
    const c1 = makeCand(in1);
    const c2 = makeCand(in2);
    // При явной разнице углов охвата берём кратчайшее несамопересекающееся огибание (≤180° —
    // автоматически огибает ВЕРХ неподвижного блока и НИЗ подвижного блока!).
    if (Math.abs(c1.dAng - c2.dAng) > 0.08) {
        return c1.dAng <= c2.dAng ? c1 : c2;
    }
    return preferUnder ? (c1.midY <= c2.midY ? c1 : c2) : (c1.midY >= c2.midY ? c1 : c2);
}

export function computeRopeGeometry(rope, bodiesMap, pulleysMap) {
    const pts = getRopePolyline(rope, bodiesMap, pulleysMap);
    const n = pts.length;
    if (n < 2) {
        return { pts, wraps: [], uA: { x: 1, y: 0 }, uB: { x: -1, y: 0 }, lenA: 1, lenB: 1, totalLen: 0 };
    }

    // Двухпроходный расчёт касательных (чтобы нить между 2+ соседними блоками касалась ОБОИХ ободов!)
    let wraps = [];
    const passes = n > 3 ? 2 : 1;
    let totalLen = 0;

    for (let pass = 0; pass < passes; pass++) {
        const prevWraps = wraps;
        wraps = [];
        let prevPt = { x: pts[0].x, y: pts[0].y };
        totalLen = 0;

        for (let i = 1; i < n - 1; i++) {
            const pt = pts[i];
            if (!pt.pulley) {
                totalLen += Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y);
                prevPt = { x: pt.x, y: pt.y };
                continue;
            }
            const nextWrap = pass > 0 ? prevWraps.find(w => w.idx === i + 1) : null;
            const nextPt = nextWrap ? nextWrap.tIn : { x: pts[i + 1].x, y: pts[i + 1].y };
            const cx = pt.x, cy = pt.y, r = pt.pulley.r || 0.36;
            const picked = pickBestPulleyWrap(prevPt, nextPt, cx, cy, r, !!pt.pulley.movableBodyId);

            const inDx = prevPt.x - picked.tIn.x, inDy = prevPt.y - picked.tIn.y;
            const inLen = Math.hypot(inDx, inDy) || 1;
            const outDx = nextPt.x - picked.tOut.x, outDy = nextPt.y - picked.tOut.y;
            const outLen = Math.hypot(outDx, outDy) || 1;

            totalLen += Math.hypot(picked.tIn.x - prevPt.x, picked.tIn.y - prevPt.y) + r * picked.dAng;
            wraps.push({
                idx: i,
                pulley: pt.pulley,
                cx, cy, r,
                tIn: picked.tIn,
                tOut: picked.tOut,
                uIn: { x: inDx / inLen, y: inDy / inLen },
                uOut: { x: outDx / outLen, y: outDy / outLen },
                anticlockwiseScreen: picked.anticlockwiseScreen,
                dAng: picked.dAng,
            });
            prevPt = picked.tOut;
        }

        const lastPt = pts[n - 1];
        totalLen += Math.hypot(lastPt.x - prevPt.x, lastPt.y - prevPt.y);
    }

    const lastPt = pts[n - 1];
    const targetA = wraps.length ? wraps[0].tIn : pts[1];
    const dAx = targetA.x - pts[0].x, dAy = targetA.y - pts[0].y;
    const lenA = Math.hypot(dAx, dAy) || 1;
    const uA = { x: dAx / lenA, y: dAy / lenA };

    const targetB = wraps.length ? wraps[wraps.length - 1].tOut : pts[n - 2];
    const dBx = targetB.x - lastPt.x, dBy = targetB.y - lastPt.y;
    const lenB = Math.hypot(dBx, dBy) || 1;
    const uB = { x: dBx / lenB, y: dBy / lenB };

    return { pts, wraps, uA, uB, lenA, lenB, totalLen };
}

export function getRopeLength(rope, bodiesMap, pulleysMap) {
    return computeRopeGeometry(rope, bodiesMap, pulleysMap).totalLen;
}

// ============================================================================
// 3. МНОГОТЕЛЬНЫЙ ФИЗИЧЕСКИЙ PGS-СОЛВЕР (ТОЧНЫЕ СИЛЫ, НАТЯЖЕНИЯ T, ТРЕНИЕ, УСКОРЕНИЯ)
// ============================================================================
export function solveSandboxState(sb, opts = {}) {
    syncMovablePulleys(sb);
    const g = Number(sb.g) === 9.8 ? 9.8 : 10;
    const bodies = sb.bodies || [];
    const surfaces = sb.surfaces || [];
    const pulleys = sb.pulleys || [];
    const springs = sb.springs || [];
    const ropes = sb.ropes || [];
    const forces = sb.forces || [];
    const isDynamic = !!opts.isDynamic;

    const segs = getSupportSegments(surfaces);
    const bodiesMap = new Map(bodies.map(b => [b.id, b]));
    const pulleysMap = new Map(pulleys.map(p => [p.id, p]));

    // 1. Определяем опору, гравитацию, внешние силы и упругость пружин для каждого тела
    const bState = new Map();
    for (const b of bodies) {
        const m = Math.max(0.1, Number(b.m) || 1);
        const contact = findBodySurfaceContact(b, segs, 0.26);
        bState.set(b.id, {
            body: b,
            m,
            invM: 1 / m,
            contact,
            fxExt: 0,
            fyExt: -m * g, // +y ВВЕРХ, сила тяжести вниз
            springVecs: [],
            ropeVecs: [],
            extVecs: [],
            N: 0,
            Ftr: 0,
            FtrMax: 0,
            ax: 0,
            ay: 0,
            aMag: 0,
            aTan: 0,
        });
    }

    // Внешние силы F
    for (const f of forces) {
        const st = bState.get(f.bodyId);
        if (!st) continue;
        const mag = Math.max(0, Number(f.mag) || 0);
        const rad = (Number(f.angleDeg) || 0) * Math.PI / 180;
        const fx = mag * Math.cos(rad);
        const fy = mag * Math.sin(rad);
        st.fxExt += fx;
        st.fyExt += fy;
        st.extVecs.push({ id: f.id, label: f.label || 'F', fx, fy, mag, color: f.color || '#059669' });
    }

    // Пружины (закон Гука Fупр = k·(L - L₀))
    const springResults = [];
    for (const sp of springs) {
        const pa = getEndpointWorld(sp.a, bodiesMap);
        const pb = getEndpointWorld(sp.b, bodiesMap);
        const dx = pb.x - pa.x, dy = pb.y - pa.y;
        const curLen = Math.hypot(dx, dy);
        const k = Math.max(1, Number(sp.k) || 100);
        const restLen = Math.max(0.2, Number(sp.restLen) || curLen);
        const stretch = curLen - restLen; // > 0 растянута, < 0 сжата
        const Fmag = k * stretch;
        const ux = curLen > 1e-4 ? dx / curLen : 1;
        const uy = curLen > 1e-4 ? dy / curLen : 0;

        // Если пружина растянута (Fmag > 0): тянет A в сторону B (+u), а B в сторону A (-u)
        if (sp.a?.type === 'body' && bState.has(sp.a.id)) {
            const stA = bState.get(sp.a.id);
            const fx = Fmag * ux, fy = Fmag * uy;
            stA.fxExt += fx; stA.fyExt += fy;
            stA.springVecs.push({ id: sp.id, label: `Fупр`, fx, fy, mag: Math.abs(Fmag) });
        }
        if (sp.b?.type === 'body' && bState.has(sp.b.id)) {
            const stB = bState.get(sp.b.id);
            const fx = -Fmag * ux, fy = -Fmag * uy;
            stB.fxExt += fx; stB.fyExt += fy;
            stB.springVecs.push({ id: sp.id, label: `Fупр`, fx, fy, mag: Math.abs(Fmag) });
        }
        springResults.push({
            id: sp.id,
            label: sp.label || 'k',
            k,
            restLen,
            curLen,
            stretch,
            Fmag: Math.abs(Fmag),
            signedF: Fmag,
            Ep: 0.5 * k * stretch * stretch,
        });
    }

    // Подготовка нитей (единая точная касательная геометрия + обобщённый якобиан для 0/1/2+ подвижных и неподвижных блоков!)
    const ropeData = ropes.map((rp) => {
        const geom = computeRopeGeometry(rp, bodiesMap, pulleysMap);
        const { pts, wraps, uA, uB, lenA, lenB, totalLen: curLen } = geom;
        const taut = !isDynamic || !rp.restLen || curLen >= rp.restLen - 0.03;

        const stA = rp.a?.type === 'body' ? bState.get(rp.a.id) : null;
        const stB = rp.b?.type === 'body' ? bState.get(rp.b.id) : null;

        // Обобщённый якобиан J_i (направление силы натяжения T на каждое связанное тело, включая подвижные блоки!)
        const jacMap = new Map();
        const addJac = (st, jx, jy, centLen = 0) => {
            if (!st) return;
            let entry = jacMap.get(st.body.id);
            if (!entry) {
                entry = { st, jx: 0, jy: 0, centLen: 0, multCount: 0 };
                jacMap.set(st.body.id, entry);
            }
            entry.jx += jx;
            entry.jy += jy;
            entry.multCount += 1;
            if (centLen > 0) entry.centLen = entry.centLen ? Math.min(entry.centLen, centLen) : centLen;
        };

        if (stA) addJac(stA, uA.x, uA.y, lenA);
        if (stB) addJac(stB, uB.x, uB.y, lenB);
        for (const wr of wraps) {
            if (wr.pulley?.movableBodyId) {
                const stP = bState.get(wr.pulley.movableBodyId);
                if (stP) addJac(stP, wr.uIn.x + wr.uOut.x, wr.uIn.y + wr.uOut.y, 0);
            }
        }
        const jacEntries = Array.from(jacMap.values());

        let wEff = 0;
        for (const je of jacEntries) {
            if (je.st.contact) {
                const jTan = je.jx * je.st.contact.seg.t.x + je.jy * je.st.contact.seg.t.y;
                wEff += Math.max(0.01, jTan * jTan) * je.st.invM;
            } else {
                wEff += (je.jx * je.jx + je.jy * je.jy) * je.st.invM;
            }
        }

        return { rp, pts, wraps, uA, uB, lenA, lenB, stA, stB, jacEntries, wEff: Math.max(1e-4, wEff), T: 0, taut, curLen };
    });

    // 2. Итерационный PGS-солвер (натяжения Tᵣ ≥ 0, реакции Nᵢ ≥ 0, кулоново трение покоя/скольжения)
    const updateBodyAccelerations = () => {
        for (const st of bState.values()) {
            let fx = st.fxExt, fy = st.fyExt;
            for (const rd of ropeData) {
                if (!rd.taut || rd.T <= 0) continue;
                for (const je of rd.jacEntries) {
                    if (je.st === st) {
                        fx += rd.T * je.jx;
                        fy += rd.T * je.jy;
                    }
                }
            }

            if (st.contact) {
                const { t, n, mu } = st.contact.seg;
                const fn = fx * n.x + fy * n.y;
                const N = Math.max(0, -fn);
                const FtrMax = mu * N;
                const ft = fx * t.x + fy * t.y;

                const vt = (st.body.vx || 0) * t.x + (st.body.vy || 0) * t.y;
                let Ftr = 0;
                if (Math.abs(vt) < 0.025) {
                    // Трение покоя: стремится обнулить тангенциальную силу в пределах [-μN, +μN]
                    Ftr = -Math.max(-FtrMax, Math.min(FtrMax, ft));
                } else {
                    // Трение скольжения: строго против скорости
                    Ftr = -Math.sign(vt) * FtrMax;
                }

                const aTan = (ft + Ftr) * st.invM;
                st.N = N;
                st.Ftr = Ftr;
                st.FtrMax = FtrMax;
                st.aTan = aTan;
                st.ax = aTan * t.x;
                st.ay = aTan * t.y;
            } else {
                st.N = 0;
                st.Ftr = 0;
                st.FtrMax = 0;
                st.ax = fx * st.invM;
                st.ay = fy * st.invM;
            }
            st.aMag = Math.hypot(st.ax, st.ay);
        }
    };

    const ITERS = 85;
    const RELAX = 0.72;
    for (let it = 0; it < ITERS; it++) {
        updateBodyAccelerations();
        let maxDelta = 0;
        for (const rd of ropeData) {
            if (!rd.taut) { rd.T = 0; continue; }
            let aRel = 0;
            let vRel = 0;
            let aCent = 0;
            for (const je of rd.jacEntries) {
                aRel += je.st.ax * je.jx + je.st.ay * je.jy;
                if (isDynamic) {
                    const vx = je.st.body.vx || 0, vy = je.st.body.vy || 0;
                    const vProj = vx * je.jx + vy * je.jy;
                    vRel += vProj * 6.0;
                    if (!je.st.contact && je.centLen > 0) {
                        const v2 = vx * vx + vy * vy;
                        aCent += Math.max(0, v2 - vProj * vProj) / Math.max(0.25, je.centLen);
                    }
                }
            }
            const deltaT = -(aRel - aCent + vRel) / rd.wEff;
            const nextT = Math.max(0, rd.T + deltaT * RELAX);
            maxDelta = Math.max(maxDelta, Math.abs(nextT - rd.T));
            rd.T = nextT;
        }
        if (maxDelta < 1e-5 && it > 12) break;
    }
    updateBodyAccelerations();

    // Сохраняем векторы натяжений для рендеринга (для подвижного блока автоматически подписываем 2T₁!)
    const ropeResults = ropeData.map((rd) => {
        if (rd.T > 0.01) {
            for (const je of rd.jacEntries) {
                const jMag = Math.hypot(je.jx, je.jy);
                if (jMag < 0.05) continue;
                const baseLbl = rd.rp.label || 'T';
                const lbl = Math.abs(jMag - 1) < 0.16
                    ? baseLbl
                    : (Math.abs(jMag - Math.round(jMag)) < 0.15 ? `${Math.round(jMag)}${baseLbl}` : `${fmt(jMag, 1)}${baseLbl}`);
                je.st.ropeVecs.push({
                    id: rd.rp.id,
                    label: lbl,
                    fx: rd.T * je.jx,
                    fy: rd.T * je.jy,
                    mag: rd.T * jMag,
                });
            }
        }
        return {
            id: rd.rp.id,
            label: rd.rp.label || 'T',
            T: rd.T,
            taut: rd.taut,
            pts: rd.pts,
            wraps: rd.wraps,
        };
    });

    const bodyResults = bodies.map(b => bState.get(b.id));
    const allRest = bodyResults.every(st => st.aMag < 0.02);

    // Сводные строки для боковой панели и доски
    const lines = [];
    for (const st of bodyResults) {
        const parts = [`${st.body.label || 'm'}: a=${fmt(st.aMag)} м/с²`];
        if (st.contact) parts.push(`N=${fmt(st.N, 1)} Н`, `Fтр=${fmt(Math.abs(st.Ftr), 1)} Н`);
        lines.push(parts.join(' • '));
    }
    if (ropeResults.length) {
        lines.push(ropeResults.map(r => `${r.label} = ${fmt(r.T)} Н`).join(' • '));
    }
    if (springResults.length) {
        lines.push(springResults.map(s => `${s.label}: Fупр=${fmt(s.Fmag)} Н (Δx=${fmt(s.stretch * 100, 1)} см)`).join(' • '));
    }

    const firstA = bodyResults.find(st => st.aMag >= 0.02);
    const statusText = allRest
        ? 'Система в равновесии (покой, a = 0)'
        : `Движение: ${bodyResults.slice(0, 3).map(st => `${st.body.label}: a=${fmt(st.aMag)}`).join(', ')} м/с²`;

    const summaryParts = [];
    if (bodyResults.length) summaryParts.push(bodyResults.map(s => `${s.body.label}=${fmt(s.m, 1)} кг`).join(', '));
    if (ropeResults.length) summaryParts.push(ropeResults.map(r => `${r.label}=${fmt(r.T, 1)} Н`).join(', '));
    if (springResults.length) summaryParts.push(springResults.map(s => `Fупр=${fmt(s.Fmag, 1)} Н`).join(', '));
    summaryParts.push(allRest ? 'Покой' : `a=${fmt(firstA.aMag)} м/с²`);

    const exportLines = [
        `Схема механики (${bodyResults.length} тел, g = ${g} м/с²): ${bodyResults.map(s => `${s.body.label} = ${fmt(s.m, 1)} кг`).join(', ')}`,
        ...bodyResults.map(st => st.contact
            ? `${st.body.label} (на опоре α=${fmt(st.contact.seg.alphaDeg, 0)}°, μ=${fmt(st.contact.seg.mu)}): N = ${fmt(st.N)} Н,  Fтр = ${fmt(Math.abs(st.Ftr))} Н,  a = ${fmt(st.aMag)} м/с²`
            : `${st.body.label} (свободное тело): mg = ${fmt(st.m * g, 1)} Н,  a = ${fmt(st.aMag)} м/с²`),
    ];
    if (ropeResults.length) exportLines.push(`Натяжение нитей: ${ropeResults.map(r => `${r.label} = ${fmt(r.T)} Н`).join(',  ')}`);
    if (springResults.length) exportLines.push(`Пружины: ${springResults.map(s => `${s.label} (k=${fmt(s.k, 0)} Н/м): Δx = ${fmt(s.stretch * 100, 1)} см,  Fупр = ${fmt(s.Fmag)} Н,  Eₚ = ${fmt(s.Ep)} Дж`).join(';  ')}`);

    return {
        scene: 'sandbox',
        g,
        bodyResults,
        ropeResults,
        springResults,
        allRest,
        isRest: allRest,
        lines,
        statusText,
        boardSummary: summaryParts.join(' • '),
        exportLines,
    };
}

// ============================================================================
// 4. ЖИВОЙ ШАГ ФИЗИЧЕСКОЙ СИМУЛЯЦИИ ▶ (SYMPLECTIC EULER + ПРОЕКЦИЯ НИТЕЙ И СТОЛКНОВЕНИЙ)
// ============================================================================
export function prepareSandboxForSimulation(sb) {
    syncMovablePulleys(sb);
    const bodiesMap = new Map((sb.bodies || []).map(b => [b.id, b]));
    const pulleysMap = new Map((sb.pulleys || []).map(p => [p.id, p]));
    for (const b of (sb.bodies || [])) { b.vx = 0; b.vy = 0; }
    for (const rp of (sb.ropes || [])) {
        rp.restLen = getRopeLength(rp, bodiesMap, pulleysMap);
    }
}

export function stepSandboxPhysics(sb, dtTotal = 1 / 60) {
    const substeps = 4;
    const dt = Math.min(dtTotal, 1 / 30) / substeps;
    const bodies = sb.bodies || [];
    const surfaces = sb.surfaces || [];
    const pulleys = sb.pulleys || [];
    const ropes = sb.ropes || [];
    const segs = getSupportSegments(surfaces);
    const bodiesMap = new Map(bodies.map(b => [b.id, b]));
    const pulleysMap = new Map(pulleys.map(p => [p.id, p]));

    for (let step = 0; step < substeps; step++) {
        syncMovablePulleys(sb);
        const res = solveSandboxState(sb, { isDynamic: true });

        // Интегрируем скорость и позицию + сверхмягкое демпфирование (сохраняет E = Eк + Eп на графике!)
        const damp = Math.exp(-0.03 * dt);
        for (const st of res.bodyResults) {
            const b = st.body;
            b.vx = ((b.vx || 0) + st.ax * dt) * damp;
            b.vy = ((b.vy || 0) + st.ay * dt) * damp;

            if (st.contact) {
                const { t, n, p1, len } = st.contact.seg;
                const vt = b.vx * t.x + b.vy * t.y;
                b.vx = vt * t.x;
                b.vy = vt * t.y;
                let nextProj = st.contact.proj + vt * dt;
                const pad = (b.w || 1.2) * 0.5;
                if (nextProj < pad) { nextProj = pad; b.vx = 0; b.vy = 0; }
                if (nextProj > len - pad) { nextProj = len - pad; b.vx = 0; b.vy = 0; }
                b.x = p1.x + t.x * nextProj + n.x * st.contact.halfH;
                b.y = p1.y + t.y * nextProj + n.y * st.contact.halfH;
            } else {
                b.x += b.vx * dt;
                b.y += b.vy * dt;
                // Ограничение рабочей зоны + упор подвижного блока в верхний блок/потолок
                if (b.y < -5.5) { b.y = -5.5; b.vy = 0; }
                if (b.y > 5.5) { b.y = 5.5; b.vy = 0; }
                const myMovPulley = pulleys.find(p => p.movableBodyId === b.id);
                if (myMovPulley) {
                    const offY = Number.isFinite(myMovPulley.offsetY) ? myMovPulley.offsetY : 1.0;
                    const pr = myMovPulley.r || 0.36;
                    let ceilY = Infinity;
                    for (const rp of ropes) {
                        if (!(rp.viaPulleys || []).includes(myMovPulley.id)) continue;
                        if (rp.a?.type === 'anchor') ceilY = Math.min(ceilY, rp.a.y);
                        if (rp.b?.type === 'anchor') ceilY = Math.min(ceilY, rp.b.y);
                        for (const pid of (rp.viaPulleys || [])) {
                            if (pid === myMovPulley.id) continue;
                            const op = pulleysMap.get(pid);
                            if (op && !op.movableBodyId) ceilY = Math.min(ceilY, op.y);
                        }
                    }
                    const maxBy = ceilY - pr * 2.1 - offY;
                    if (Number.isFinite(maxBy) && b.y > maxBy) {
                        b.y = maxBy;
                        if (b.vy > 0) b.vy = 0;
                        // Останавливаем и связанный груз на той же нити, чтобы он не «продолжал» ускоряться сквозь упор!
                        for (const rp of ropes) {
                            if (!(rp.viaPulleys || []).includes(myMovPulley.id)) continue;
                            const bA = rp.a?.type === 'body' ? bodiesMap.get(rp.a.id) : null;
                            const bB = rp.b?.type === 'body' ? bodiesMap.get(rp.b.id) : null;
                            if (bA && bA !== b && bA.vy < 0) bA.vy = 0;
                            if (bB && bB !== b && bB.vy < 0) bB.vy = 0;
                        }
                    }
                }
            }
        }
        syncMovablePulleys(sb);

        // Разделение грузов на одной опоре (не проходят сквозь друг друга!)
        for (let i = 0; i < res.bodyResults.length; i++) {
            const si = res.bodyResults[i];
            if (!si.contact) continue;
            for (let j = i + 1; j < res.bodyResults.length; j++) {
                const sj = res.bodyResults[j];
                if (!sj.contact || sj.contact.seg.id !== si.contact.seg.id) continue;
                const { t } = si.contact.seg;
                const bi = si.body, bj = sj.body;
                const d = (bj.x - bi.x) * t.x + (bj.y - bi.y) * t.y;
                const minDist = ((bi.w || 1.2) + (bj.w || 1.2)) * 0.52;
                if (Math.abs(d) < minDist) {
                    const sign = d >= 0 ? 1 : -1;
                    const push = (minDist - Math.abs(d)) * 0.5;
                    bi.x -= t.x * sign * push; bi.y -= t.y * sign * push;
                    bj.x += t.x * sign * push; bj.y += t.y * sign * push;
                    const vi = bi.vx * t.x + bi.vy * t.y;
                    const vj = bj.vx * t.x + bj.vy * t.y;
                    const vAvg = (vi * si.m + vj * sj.m) / (si.m + sj.m);
                    bi.vx = vAvg * t.x; bi.vy = vAvg * t.y;
                    bj.vx = vAvg * t.x; bj.vy = vAvg * t.y;
                }
            }
        }

        // Геометрическая коррекция длин натянутых нитей (включая подвижные блоки!)
        for (let it = 0; it < 3; it++) {
            for (const rp of ropes) {
                if (!rp.restLen) continue;
                syncMovablePulleys(sb);
                const geom = computeRopeGeometry(rp, bodiesMap, pulleysMap);
                const err = geom.totalLen - rp.restLen;
                if (err <= 0.002) continue;

                const jacMap = new Map();
                const addJ = (b, jx, jy) => {
                    if (!b) return;
                    let e = jacMap.get(b.id);
                    if (!e) { e = { b, jx: 0, jy: 0 }; jacMap.set(b.id, e); }
                    e.jx += jx; e.jy += jy;
                };
                if (rp.a?.type === 'body') addJ(bodiesMap.get(rp.a.id), geom.uA.x, geom.uA.y);
                if (rp.b?.type === 'body') addJ(bodiesMap.get(rp.b.id), geom.uB.x, geom.uB.y);
                for (const wr of geom.wraps) {
                    if (wr.pulley?.movableBodyId) {
                        addJ(bodiesMap.get(wr.pulley.movableBodyId), wr.uIn.x + wr.uOut.x, wr.uIn.y + wr.uOut.y);
                    }
                }
                const entries = Array.from(jacMap.values());
                let wSum = 0;
                for (const e of entries) {
                    wSum += (e.jx * e.jx + e.jy * e.jy) / Math.max(0.1, e.b.m);
                }
                if (wSum < 1e-6) continue;
                for (const e of entries) {
                    const invM = 1 / Math.max(0.1, e.b.m);
                    const scale = err * (invM / wSum) * 0.65;
                    const c = findBodySurfaceContact(e.b, segs, 0.35);
                    if (c) {
                        const sDir = e.jx * c.seg.t.x + e.jy * c.seg.t.y;
                        e.b.x += c.seg.t.x * sDir * scale;
                        e.b.y += c.seg.t.y * sDir * scale;
                    } else {
                        e.b.x += e.jx * scale;
                        e.b.y += e.jy * scale;
                    }
                }
                syncMovablePulleys(sb);
            }
        }
    }
}

// ============================================================================
// 4B. СЭМПЛЕР ТРАЕКТОРИИ ДЛЯ ИНТЕРАКТИВНЫХ ГРАФИКОВ И ПЕРЕМОТКИ ПО ВРЕМЕНИ
// ============================================================================
export function simulateSandboxTrajectory(initSb, opts = {}) {
    const duration = Math.max(1, Math.min(20, Number(opts.duration) || 5));
    const fps = Math.max(20, Math.min(60, Number(opts.fps) || 50));
    const dt = 1 / fps;
    const steps = Math.round(duration * fps);

    const sb = cloneSandbox(initSb);
    prepareSandboxForSimulation(sb);
    const g = Number(sb.g) === 9.8 ? 9.8 : 10;

    // Нулевой уровень потенциальной энергии Eп (нижняя опора или минимум начальных высот - 1.5 м)
    let yRef = Infinity;
    for (const s of (sb.surfaces || [])) {
        if (s.kind === 'ramp') yRef = Math.min(yRef, s.y);
        else if (s.kind === 'floor') yRef = Math.min(yRef, s.y1, s.y2);
    }
    for (const b of (sb.bodies || [])) yRef = Math.min(yRef, b.y - 1.5);
    if (!Number.isFinite(yRef)) yRef = -4;

    const initPos = new Map((sb.bodies || []).map(b => [b.id, { x: b.x, y: b.y }]));
    const prevPos = new Map((sb.bodies || []).map(b => [b.id, { x: b.x, y: b.y }]));
    const distMap = new Map((sb.bodies || []).map(b => [b.id, 0]));

    const frames = [];
    for (let k = 0; k <= steps; k++) {
        const t = Number((k * dt).toFixed(3));
        const sol = solveSandboxState(sb, { isDynamic: k > 0 });

        const bodyMetrics = {};
        let EkTotal = 0;
        let EpTotal = 0;
        for (const st of sol.bodyResults) {
            const b = st.body;
            const prev = prevPos.get(b.id) || { x: b.x, y: b.y };
            const ds = Math.hypot(b.x - prev.x, b.y - prev.y);
            const s = (distMap.get(b.id) || 0) + ds;
            distMap.set(b.id, s);
            prevPos.set(b.id, { x: b.x, y: b.y });

            const p0 = initPos.get(b.id) || { x: b.x, y: b.y };
            const vx = b.vx || 0;
            const vy = b.vy || 0;
            const v = Math.hypot(vx, vy);
            const Ek = 0.5 * st.m * v * v;
            const Ep = st.m * g * (b.y - yRef);
            EkTotal += Ek;
            EpTotal += Ep;

            bodyMetrics[b.id] = {
                x: b.x,
                y: b.y,
                dx: b.x - p0.x,
                dy: b.y - p0.y,
                v,
                vx,
                vy,
                a: st.aMag,
                s,
                N: st.N,
                Ftr: Math.abs(st.Ftr),
                Ek,
                Ep,
            };
        }

        const ropeMetrics = {};
        for (const r of sol.ropeResults) {
            ropeMetrics[r.id] = { T: r.T };
        }

        const springMetrics = {};
        for (const sp of sol.springResults) {
            EpTotal += sp.Ep;
            springMetrics[sp.id] = { Fsp: sp.Fmag, dxCm: sp.stretch * 100, Ep: sp.Ep };
        }

        frames.push({
            t,
            bodies: (sb.bodies || []).map(b => ({ id: b.id, x: b.x, y: b.y, vx: b.vx || 0, vy: b.vy || 0 })),
            metrics: {
                body: bodyMetrics,
                rope: ropeMetrics,
                spring: springMetrics,
                sys: { Ek: EkTotal, Ep: EpTotal, Etot: EkTotal + EpTotal },
            },
        });

        if (k < steps) stepSandboxPhysics(sb, dt);
    }

    return {
        duration,
        fps,
        yRef,
        frames,
        bodies: (initSb.bodies || []).map(b => ({ id: b.id, label: b.label || 'm', color: b.color || '#4f46e5' })),
        ropes: (initSb.ropes || []).map(r => ({ id: r.id, label: r.label || 'T' })),
        springs: (initSb.springs || []).map(s => ({ id: s.id, label: s.label || 'k' })),
    };
}

export function applyTrajectoryFrame(sb, frame) {
    if (!sb || !frame || !frame.bodies) return;
    const fMap = new Map(frame.bodies.map(b => [b.id, b]));
    for (const b of (sb.bodies || [])) {
        const fb = fMap.get(b.id);
        if (!fb) continue;
        b.x = fb.x;
        b.y = fb.y;
        b.vx = fb.vx;
        b.vy = fb.vy;
    }
    syncMovablePulleys(sb);
}

// ============================================================================
// 5. КАМЕРА И ВЕКТОРНЫЙ РЕНДЕРЕР КОНСТРУКТОРА (ZERO JITTER!)
// ============================================================================
export function computeSandboxFitCamera(sb, w, h) {
    let minX = -4, maxX = 4, minY = -2.6, maxY = 2.6;
    const expand = (x, y) => {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    };
    for (const s of (sb.surfaces || [])) {
        if (s.kind === 'ramp') {
            expand(s.x, s.y); expand(s.x + s.width, s.y + s.height);
        } else {
            expand(s.x1, s.y1); expand(s.x2, s.y2);
        }
    }
    for (const b of (sb.bodies || [])) { expand(b.x - 1, b.y - 1.2); expand(b.x + 1, b.y + 1.2); }
    for (const p of (sb.pulleys || [])) { expand(p.x - 0.6, p.y - 0.6); expand(p.x + 0.6, p.y + 0.6); }

    const spanX = Math.max(6, maxX - minX + 2.4);
    const spanY = Math.max(4.5, maxY - minY + 2.2);
    const pxPerM = Math.max(24, Math.min(74, Math.min((w - 40) / spanX, (h - 60) / spanY)));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    return {
        pxPerM,
        panX: -midX * pxPerM,
        panY: midY * pxPerM,
    };
}

function drawVec(ctx, x1, y1, x2, y2, color, label, opts = {}) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 4) return;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const lw = opts.lw || 2.5;
    const head = Math.min(10.5, Math.max(7, lw * 3.3));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    if (opts.dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * head * 0.65, y2 - Math.sin(ang) * head * 0.65);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.36), y2 - head * Math.sin(ang - 0.36));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.36), y2 - head * Math.sin(ang + 0.36));
    ctx.closePath();
    ctx.fill();
    if (label) {
        const dist = opts.lblDist ?? 12;
        const lx = x2 + Math.cos(ang) * dist + (opts.lblDx || 0);
        const ly = y2 + Math.sin(ang) * dist + (opts.lblDy || 0);
        ctx.font = `800 ${opts.fontSize || 11.5}px "Inter", sans-serif`;
        ctx.textAlign = opts.align || 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, lx, ly);
    }
    ctx.restore();
}

function drawCoil(ctx, x1, y1, x2, y2, coils, amp, color, selected = false) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 10) return;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const lead = Math.min(14, len * 0.14);
    const body = len - lead * 2;
    ctx.save();
    ctx.strokeStyle = selected ? '#2563eb' : color;
    ctx.lineWidth = selected ? 3.2 : 2.3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + ux * lead, y1 + uy * lead);
    const segs = coils * 2;
    for (let i = 0; i < segs; i++) {
        const s = lead + ((i + 0.5) / segs) * body;
        const side = (i % 2 === 0 ? 1 : -1) * amp;
        ctx.lineTo(x1 + ux * s + nx * side, y1 + uy * s + ny * side);
    }
    ctx.lineTo(x2 - ux * lead, y2 - uy * lead);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
}

function drawHatch(ctx, x1, y1, x2, y2, dark, dir = 1, selected = false) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 2) return;
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const nx = -uy * dir, ny = ux * dir;
    ctx.save();
    ctx.strokeStyle = selected ? '#2563eb' : (dark ? '#94a3b8' : '#334155');
    ctx.lineWidth = selected ? 3.2 : 2.3;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.lineWidth = 1.15;
    ctx.strokeStyle = dark ? 'rgba(148,163,184,0.45)' : 'rgba(51,65,85,0.38)';
    ctx.beginPath();
    for (let s = 6; s < len - 2; s += 11) {
        const px = x1 + ux * s, py = y1 + uy * s;
        ctx.moveTo(px, py);
        ctx.lineTo(px + (nx - ux * 0.45) * 8, py + (ny - uy * 0.45) * 8);
    }
    ctx.stroke();
    ctx.restore();
}

export function drawSandboxScene(ctx, sb, w, h, opts = {}) {
    const dark = !!opts.dark;
    const isEditor = !!opts.isEditor;
    const selected = opts.selected || null; // { kind, id }
    const showForces = opts.showForces !== false;
    const showProj = opts.showProjections !== false;
    const showAccel = opts.showAccel !== false;
    const showGrid = isEditor && opts.showGrid !== false;
    const pendingLink = opts.pendingLink || null;

    const cam = opts.camera || computeSandboxFitCamera(sb, w, h - (!isEditor && opts.showSummary !== false ? 34 : 0));
    const pxPerM = cam.pxPerM;
    const cx0 = w * 0.5 + (cam.panX || 0);
    const cy0 = h * 0.54 + (cam.panY || 0);
    const toSX = (wx) => cx0 + wx * pxPerM;
    const toSY = (wy) => cy0 - wy * pxPerM;
    const toWorld = (sx, sy) => ({ x: (sx - cx0) / pxPerM, y: (cy0 - sy) / pxPerM });

    const sol = solveSandboxState(sb, { isDynamic: !!opts.isDynamic });
    const bodiesMap = new Map((sb.bodies || []).map(b => [b.id, b]));
    const pulleysMap = new Map((sb.pulleys || []).map(p => [p.id, p]));
    const textCol = dark ? '#e2e8f0' : '#0f172a';
    const subCol = dark ? '#94a3b8' : '#64748b';

    // Сетка (1 м)
    if (showGrid) {
        const minX = Math.floor((-cx0) / pxPerM) - 1;
        const maxX = Math.ceil((w - cx0) / pxPerM) + 1;
        const minY = Math.floor((cy0 - h) / pxPerM) - 1;
        const maxY = Math.ceil(cy0 / pxPerM) + 1;
        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.085)' : 'rgba(15,23,42,0.055)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let gx = minX; gx <= maxX; gx++) {
            const x = Math.round(toSX(gx)) + 0.5;
            ctx.moveTo(x, 0); ctx.lineTo(x, h);
        }
        for (let gy = minY; gy <= maxY; gy++) {
            const y = Math.round(toSY(gy)) + 0.5;
            ctx.moveTo(0, y); ctx.lineTo(w, y);
        }
        ctx.stroke();
    }

    const handles = [];

    // 1. Опоры, стенки и наклонные плоскости
    for (const s of (sb.surfaces || [])) {
        const isSel = selected && selected.kind === 'surface' && selected.id === s.id;
        if (s.kind === 'ramp') {
            const bx = toSX(s.x), by = toSY(s.y);
            const rx = toSX(s.x + s.width), py = toSY(s.y + s.height);
            const peakSX = s.flip ? rx : bx;
            const footSX = s.flip ? bx : rx;

            ctx.fillStyle = isSel ? 'rgba(59,130,246,0.16)' : (dark ? 'rgba(99,102,241,0.14)' : 'rgba(99,102,241,0.08)');
            ctx.strokeStyle = isSel ? '#2563eb' : (dark ? '#94a3b8' : '#334155');
            ctx.lineWidth = isSel ? 2.8 : 2.1;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(rx, by);
            ctx.lineTo(peakSX, py);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Угол α на основании
            const alphaDeg = Math.atan2(s.height, s.width) * 180 / Math.PI;
            ctx.font = '700 11px "Inter", sans-serif';
            ctx.fillStyle = '#d97706';
            ctx.textAlign = s.flip ? 'left' : 'right';
            ctx.textBaseline = 'bottom';
            ctx.fillText(`α=${fmt(alphaDeg, 0)}°  μ=${fmt(s.mu ?? 0)}`, footSX + (s.flip ? 14 : -14), by - 5);

            if (isEditor && isSel) {
                handles.push({ id: `rampPeak_${s.id}`, kind: 'rampPeak', surfaceId: s.id, x: peakSX, y: py, r: 14 });
                handles.push({ id: `rampFoot_${s.id}`, kind: 'rampFoot', surfaceId: s.id, x: footSX, y: by, r: 14 });
            }
        } else {
            const x1 = toSX(s.x1), y1 = toSY(s.y1), x2 = toSX(s.x2), y2 = toSY(s.y2);
            const isHoriz = Math.abs(y2 - y1) < 10;
            const hatchDir = (s.kind === 'wall' && isHoriz && s.y1 > 0.5) ? -1 : 1;
            drawHatch(ctx, x1, y1, x2, y2, dark, hatchDir, isSel);
            if (s.kind === 'floor' && (s.mu || 0) > 0) {
                ctx.font = '600 10.5px "Inter", sans-serif';
                ctx.fillStyle = subCol;
                ctx.textAlign = 'right';
                ctx.textBaseline = 'top';
                ctx.fillText(`μ=${fmt(s.mu)}`, Math.max(x1, x2) - 4, Math.max(y1, y2) + 10);
            }
            if (isEditor && isSel) {
                handles.push({ id: `surf1_${s.id}`, kind: 'surfEnd', surfaceId: s.id, end: 1, x: x1, y: y1, r: 14 });
                handles.push({ id: `surf2_${s.id}`, kind: 'surfEnd', surfaceId: s.id, end: 2, x: x2, y: y2, r: 14 });
            }
        }
    }

    // 2. Пружины (под грузами, чтобы не закрывать подписи)
    const dropHL = opts.dropPreview?.highlight || null;
    for (const sp of (sb.springs || [])) {
        const isSel = (selected && selected.kind === 'spring' && selected.id === sp.id) ||
            (dropHL && dropHL.kind === 'spring' && dropHL.id === sp.id);
        const pa = getEndpointWorld(sp.a, bodiesMap);
        const pb = getEndpointWorld(sp.b, bodiesMap);
        const x1 = toSX(pa.x), y1 = toSY(pa.y), x2 = toSX(pb.x), y2 = toSY(pb.y);
        drawCoil(ctx, x1, y1, x2, y2, 9, Math.max(7, Math.min(12, pxPerM * 0.18)), dark ? '#cbd5e1' : '#475569', isSel);
        if (isEditor && selected && selected.kind === 'spring' && selected.id === sp.id) {
            handles.push({ id: `spA_${sp.id}`, kind: 'springEnd', springId: sp.id, end: 'a', x: x1, y: y1, r: 15 });
            handles.push({ id: `spB_${sp.id}`, kind: 'springEnd', springId: sp.id, end: 'b', x: x2, y: y2, r: 15 });
        }
        // Точки крепления на опорах
        if (sp.a?.type === 'anchor') {
            ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(x1, y1, 4.2, 0, Math.PI * 2); ctx.fill();
        }
        if (sp.b?.type === 'anchor') {
            ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(x2, y2, 4.2, 0, Math.PI * 2); ctx.fill();
        }
        // Подпись k (снизу от горизонтальной/наклонной пружины или справа от вертикальной — без наложения на Fупр!)
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const isVertSpring = Math.abs(x2 - x1) < 14;
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const ny = Math.cos(ang) >= 0 ? Math.cos(ang) : -Math.cos(ang);
        const nx = Math.cos(ang) >= 0 ? -Math.sin(ang) : Math.sin(ang);
        ctx.font = '700 10.5px "Inter", sans-serif';
        ctx.fillStyle = isSel ? '#2563eb' : '#d97706';
        ctx.textAlign = isVertSpring ? 'left' : 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${sp.label || 'k'}=${fmt(sp.k, 0)}`, isVertSpring ? mx + 18 : mx + nx * 21, isVertSpring ? my : my + ny * 21);
    }

    // 3. Нити (строго по единой касательной геометрии computeRopeGeometry!)
    for (const rRes of sol.ropeResults) {
        const isSel = (selected && selected.kind === 'rope' && selected.id === rRes.id) ||
            (dropHL && dropHL.kind === 'rope' && dropHL.id === rRes.id);
        const pts = rRes.pts;
        if (pts.length < 2) continue;
        const wrapByIdx = new Map((rRes.wraps || []).map(wr => [wr.idx, wr]));
        if (isEditor && selected && selected.kind === 'rope' && selected.id === rRes.id) {
            handles.push({ id: `rpA_${rRes.id}`, kind: 'ropeEnd', ropeId: rRes.id, end: 'a', x: toSX(pts[0].x), y: toSY(pts[0].y), r: 15 });
            handles.push({ id: `rpB_${rRes.id}`, kind: 'ropeEnd', ropeId: rRes.id, end: 'b', x: toSX(pts[pts.length - 1].x), y: toSY(pts[pts.length - 1].y), r: 15 });
            // Оранжевая ручка «+» на КАЖДОМ прямом участке нити — потяните на любой блок, чтобы перекинуть нить через 1, 2, 3+ блоков!
            for (let segIdx = 0; segIdx < pts.length - 1; segIdx++) {
                const prevWr = wrapByIdx.get(segIdx);
                const nextWr = wrapByIdx.get(segIdx + 1);
                const pStart = prevWr ? prevWr.tOut : pts[segIdx];
                const pEnd = nextWr ? nextWr.tIn : pts[segIdx + 1];
                const s1x = toSX(pStart.x), s1y = toSY(pStart.y);
                const s2x = toSX(pEnd.x), s2y = toSY(pEnd.y);
                if (Math.hypot(s2x - s1x, s2y - s1y) >= 34) {
                    handles.push({
                        id: `rpMid_${rRes.id}_${segIdx}`,
                        kind: 'ropeMid',
                        ropeId: rRes.id,
                        segIdx,
                        x: (s1x + s2x) * 0.5,
                        y: (s1y + s2y) * 0.5,
                        r: 14,
                    });
                }
            }
        }
        ctx.save();
        ctx.strokeStyle = isSel ? '#2563eb' : (dark ? '#e2e8f0' : '#1e293b');
        ctx.lineWidth = isSel ? 3.2 : 2.1;
        if (!rRes.taut) ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(toSX(pts[0].x), toSY(pts[0].y));
        for (let i = 1; i < pts.length; i++) {
            const wr = wrapByIdx.get(i);
            if (wr) {
                const scx = toSX(wr.cx), scy = toSY(wr.cy);
                const sr = Math.max(12, wr.r * pxPerM);
                ctx.lineTo(toSX(wr.tIn.x), toSY(wr.tIn.y));
                ctx.arc(scx, scy, sr, -wr.tIn.ang, -wr.tOut.ang, wr.anticlockwiseScreen);
            } else {
                ctx.lineTo(toSX(pts[i].x), toSY(pts[i].y));
            }
        }
        ctx.stroke();
        // Точки крепления нити к потолку/стенке (anchor)
        const rpObj = (sb.ropes || []).find(r => r.id === rRes.id);
        if (rpObj?.a?.type === 'anchor') {
            ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
            ctx.beginPath(); ctx.arc(toSX(pts[0].x), toSY(pts[0].y), 4.2, 0, Math.PI * 2); ctx.fill();
        }
        if (rpObj?.b?.type === 'anchor') {
            ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
            ctx.beginPath(); ctx.arc(toSX(pts[pts.length - 1].x), toSY(pts[pts.length - 1].y), 4.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }

    // 4. Неподвижные и подвижные блоки (с обоймой/крюком к грузу для подвижного блока!)
    const pickRope = opts.pickPulleyForRope ? (sb.ropes || []).find(r => r.id === opts.pickPulleyForRope) : null;
    (sb.pulleys || []).forEach((p, pIdx) => {
        const isSel = selected && selected.kind === 'pulley' && selected.id === p.id;
        const isMovable = !!p.movableBodyId;
        const canPick = pickRope && !(pickRope.viaPulleys || []).includes(p.id);
        const px = toSX(p.x), py = toSY(p.y);
        const pr = Math.max(12, (p.r || 0.36) * pxPerM);
        ctx.save();

        // Обойма / подвес подвижного блока к его грузу
        if (isMovable) {
            const mb = bodiesMap.get(p.movableBodyId);
            if (mb) {
                const mbTopY = toSY(mb.y + (mb.h || 0.8) * 0.5);
                ctx.strokeStyle = isSel ? '#2563eb' : '#d97706';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(toSX(mb.x), mbTopY);
                ctx.stroke();
            }
        }

        // Подсветка доступного блока в режиме «+ Через блок»
        if (canPick) {
            ctx.strokeStyle = 'rgba(37, 99, 235, 0.78)';
            ctx.lineWidth = 2.6;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.arc(px, py, pr + 7, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        ctx.fillStyle = isMovable ? (dark ? '#422006' : '#fef3c7') : (dark ? '#334155' : '#e2e8f0');
        ctx.strokeStyle = isSel ? '#2563eb' : (isMovable ? '#d97706' : (dark ? '#94a3b8' : '#334155'));
        ctx.lineWidth = isSel ? 3 : 2.2;
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = isMovable ? 'rgba(217,119,6,0.45)' : (dark ? 'rgba(148,163,184,0.5)' : 'rgba(51,65,85,0.35)');
        ctx.lineWidth = 1.4;
        for (let k = 0; k < 4; k++) {
            const a = k * Math.PI / 2;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * (pr - 3), py + Math.sin(a) * (pr - 3)); ctx.stroke();
        }
        ctx.fillStyle = isMovable ? '#d97706' : textCol;
        ctx.beginPath(); ctx.arc(px, py, 3.8, 0, Math.PI * 2); ctx.fill();

        // Номер блока при наличии нескольких блоков (чтобы в списке нити было ясно, где Б1 / Б2 / Б3!)
        if (isEditor && (sb.pulleys.length > 1 || canPick)) {
            ctx.font = '800 9.5px "Inter", sans-serif';
            ctx.fillStyle = canPick ? '#2563eb' : (isMovable ? '#b45309' : subCol);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(`Б${pIdx + 1}`, px, py - pr - 3);
        }
        ctx.restore();
    });

    // 5. Грузы / тела
    for (const st of sol.bodyResults) {
        const b = st.body;
        const isSel = selected && selected.kind === 'body' && selected.id === b.id;
        const sx = toSX(b.x), sy = toSY(b.y);
        const bw = (b.w || 1.2) * pxPerM;
        const bh = (b.h || 0.78) * pxPerM;
        const canvasRot = st.contact ? Math.atan2(-st.contact.seg.t.y, st.contact.seg.t.x) : 0;
        const col = b.color || '#4f46e5';

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(canvasRot);
        ctx.fillStyle = dark ? '#1e293b' : '#eef2ff';
        ctx.strokeStyle = isSel ? '#2563eb' : col;
        ctx.lineWidth = isSel ? 3.2 : 2.3;
        ctx.beginPath();
        if (b.shape === 'ball') {
            ctx.arc(0, 0, Math.min(bw, bh) * 0.52, 0, Math.PI * 2);
        } else if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 6);
        } else {
            ctx.rect(-bw / 2, -bh / 2, bw, bh);
        }
        ctx.fill();
        ctx.stroke();

        // Подпись массы (внутри груза)
        ctx.font = '800 11.5px "Inter", sans-serif';
        ctx.fillStyle = dark ? '#e2e8f0' : col;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${b.label || 'm'}=${fmt(b.m, 1)}`, 0, 0);
        ctx.restore();
    }

    // 6. Векторы сил и ускорений (фиксированный предсказуемый масштаб!)
    const fScale = Math.max(1.4, Math.min(3.2, pxPerM * 0.048));
    const clampV = (mag) => mag > 0.05 ? Math.max(24, Math.min(82, mag * fScale)) : 0;

    for (const st of sol.bodyResults) {
        const b = st.body;
        const sx = toSX(b.x), sy = toSY(b.y);
        if (showForces) {
            // mg (вниз)
            const mgLen = clampV(st.m * sol.g);
            drawVec(ctx, sx, sy + 14, sx, sy + 14 + mgLen, '#dc2626', `${b.label}g`, { lw: 2.5, lblDx: -16, lblDy: -2 });

            // Проекции mg·sinα и mg·cosα на наклонных плоскостях
            if (showProj && st.contact && st.contact.seg.alphaDeg > 4) {
                const { t, n } = st.contact.seg;
                const aRad = st.contact.seg.alphaDeg * Math.PI / 180;
                const downSign = t.y < 0 ? 1 : -1;
                const ps = mgLen * Math.sin(aRad);
                const pc = mgLen * Math.cos(aRad);
                drawVec(ctx, sx, sy, sx + t.x * downSign * ps, sy - t.y * downSign * ps, 'rgba(220,38,38,0.72)', 'mg·sinα', { lw: 1.5, dashed: true, fontSize: 9.5, lblDy: 10 });
                drawVec(ctx, sx, sy, sx - n.x * pc, sy + n.y * pc, 'rgba(220,38,38,0.72)', 'mg·cosα', { lw: 1.5, dashed: true, fontSize: 9.5, lblDx: -16 });
            }

            // N (нормальная реакция опоры)
            if (st.contact && st.N > 0.05) {
                const nLen = clampV(st.N);
                const { n } = st.contact.seg;
                drawVec(ctx, sx + n.x * 12, sy - n.y * 12, sx + n.x * (12 + nLen), sy - n.y * (12 + nLen), '#0284c7', 'N', { lw: 2.6 });
            }

            // Fтр (вдоль контакта с поверхностью)
            if (st.contact && Math.abs(st.Ftr) > 0.05) {
                const frLen = clampV(Math.abs(st.Ftr));
                const { t, n } = st.contact.seg;
                const dir = Math.sign(st.Ftr);
                const cx = sx - n.x * ((b.h || 0.78) * pxPerM * 0.48);
                const cy = sy + n.y * ((b.h || 0.78) * pxPerM * 0.48);
                drawVec(ctx, cx, cy, cx + t.x * dir * frLen, cy - t.y * dir * frLen, '#d97706', 'Fтр', { lw: 2.4, lblDy: 11 });
            }

            // Натяжения нитей T
            for (const rv of st.ropeVecs) {
                const rLen = Math.min(62, clampV(rv.mag));
                const ux = rv.fx / rv.mag, uy = rv.fy / rv.mag;
                const isVert = Math.abs(ux) < 0.25;
                drawVec(ctx, sx + ux * 16, sy - uy * 16, sx + ux * (16 + rLen), sy - uy * (16 + rLen), '#059669', rv.label, {
                    lw: 2.5,
                    lblDist: 8,
                    lblDx: isVert ? 15 : 0,
                    lblDy: isVert ? 6 : -12,
                });
            }

            // Силы упругости пружин Fупр
            for (const sv of st.springVecs) {
                if (sv.mag < 0.05) continue;
                const sLen = Math.min(42, clampV(sv.mag));
                const ux = sv.fx / sv.mag, uy = sv.fy / sv.mag;
                const isVert = Math.abs(ux) < 0.25;
                drawVec(ctx, sx + ux * 16, sy - uy * 16, sx + ux * (16 + sLen), sy - uy * (16 + sLen), '#ea580c', 'Fупр', {
                    lw: 2.4,
                    fontSize: 10.5,
                    lblDist: 4,
                    lblDx: isVert ? -22 : -ux * 6,
                    lblDy: isVert ? 0 : -15,
                });
            }

            // Внешние силы F (+ интерактивная ручка!)
            for (const ev of st.extVecs) {
                if (ev.mag < 0.05) continue;
                const eLen = clampV(ev.mag);
                const ux = ev.fx / ev.mag, uy = ev.fy / ev.mag;
                const tx = sx + ux * (14 + eLen), ty = sy - uy * (14 + eLen);
                const isFSel = selected && selected.kind === 'force' && selected.id === ev.id;
                drawVec(ctx, sx + ux * 14, sy - uy * 14, tx, ty, isFSel ? '#2563eb' : ev.color, `${ev.label}=${fmt(ev.mag, 0)} Н`, {
                    lw: isFSel ? 3.2 : 2.8, align: ux >= 0 ? 'left' : 'right', lblDx: ux >= 0 ? 4 : -4, lblDy: -4,
                });
                if (isEditor) {
                    handles.push({ id: `forceTip_${ev.id}`, kind: 'forceTip', forceId: ev.id, bodyX: sx, bodyY: sy, x: tx, y: ty, r: 15, fScale });
                }
            }
        }

        // Вектор ускорения a
        if (showAccel && st.aMag > 0.05) {
            const aux = st.ax / st.aMag, auy = st.ay / st.aMag;
            const offX = st.contact ? st.contact.seg.n.x * 38 : 34;
            const offY = st.contact ? -st.contact.seg.n.y * 38 : 0;
            const aLen = Math.max(24, Math.min(54, st.aMag * 9));
            drawVec(ctx, sx + offX, sy + offY, sx + offX + aux * aLen, sy + offY - auy * aLen, '#7c3aed', `a=${fmt(st.aMag, 1)}`, {
                lw: 2.3, fontSize: 10.5, align: aux >= 0 ? 'left' : 'right', lblDx: aux >= 0 ? 4 : -4, lblDy: -3,
            });
        }
    }

    // Отрисовка незавершённой связи (живая «резинка» при проведении нити через блоки или пружины!)
    if (isEditor && pendingLink && pendingLink.pts?.length) {
        ctx.save();
        const isSp = pendingLink.kind === 'spring';
        ctx.strokeStyle = isSp ? '#ea580c' : '#2563eb';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([6, 4]);
        const pLast = pendingLink.pts[pendingLink.pts.length - 1];
        const endSX = pendingLink.cursor ? pendingLink.cursor.sx : toSX(pLast.x);
        const endSY = pendingLink.cursor ? pendingLink.cursor.sy : toSY(pLast.y);
        if (isSp) {
            drawCoil(ctx, toSX(pendingLink.pts[0].x), toSY(pendingLink.pts[0].y), endSX, endSY, 9, 9, '#ea580c', true);
        } else {
            ctx.beginPath();
            ctx.moveTo(toSX(pendingLink.pts[0].x), toSY(pendingLink.pts[0].y));
            for (let i = 1; i < pendingLink.pts.length; i++) {
                ctx.lineTo(toSX(pendingLink.pts[i].x), toSY(pendingLink.pts[i].y));
            }
            ctx.lineTo(endSX, endSY);
            ctx.stroke();
        }
        // Плавающая подсказка у курсора
        if (pendingLink.badge && pendingLink.cursor) {
            ctx.setLineDash([]);
            ctx.font = '700 12px "Inter", sans-serif';
            const tw = ctx.measureText(pendingLink.badge).width;
            const bw = tw + 20, bh = 26;
            const bx = Math.max(8, Math.min(w - bw - 8, pendingLink.cursor.sx - bw / 2));
            const by = Math.max(8, pendingLink.cursor.sy - 40);
            ctx.fillStyle = '#2563eb';
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, bw, bh, 8);
            else ctx.rect(bx, by, bw, bh);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(pendingLink.badge, bx + bw / 2, by + bh / 2);
        }
        ctx.restore();
    }

    // Отрисовка интерактивных ручек
    if (isEditor) {
        for (const hObj of handles) {
            ctx.save();
            ctx.fillStyle = hObj.kind === 'ropeMid' ? '#eff6ff' : (dark ? '#1e293b' : '#ffffff');
            ctx.strokeStyle = hObj.kind === 'forceTip' ? '#059669' : (hObj.kind === 'ropeMid' ? '#d97706' : '#2563eb');
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(hObj.x, hObj.y, hObj.kind === 'ropeMid' ? 7.5 : 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            if (hObj.kind === 'ropeMid') {
                ctx.fillStyle = '#d97706';
                ctx.font = '800 10px "Inter", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('+', hObj.x, hObj.y + 0.5);
            }
            ctx.restore();
        }
    }

    // Отрисовка вертикальной направляющей линии при магнитном выравнивании подвесного груза!
    if (isEditor && opts.verticalGuide) {
        const vg = opts.verticalGuide;
        const gx = Math.round(toSX(vg.x)) + 0.5;
        ctx.save();
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(gx, toSY(vg.topY));
        ctx.lineTo(gx, toSY(vg.botY) + 28);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 10.5px "Inter", sans-serif';
        ctx.fillStyle = '#2563eb';
        ctx.textAlign = 'left';
        ctx.fillText('90° вертикально', gx + 7, (toSY(vg.topY) + toSY(vg.botY)) * 0.5);
        ctx.restore();
    }

    // Отрисовка живого магнитного превью при перетаскивании детали из палитры!
    const dp = opts.dropPreview;
    if (isEditor && dp) {
        ctx.save();
        if (dp.ghostBody) {
            const gb = dp.ghostBody;
            const gsx = toSX(gb.x), gsy = toSY(gb.y);
            ctx.save();
            ctx.translate(gsx, gsy);
            ctx.rotate(gb.canvasRot || 0);
            ctx.fillStyle = 'rgba(79, 70, 229, 0.22)';
            ctx.strokeStyle = '#4f46e5';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([5, 3]);
            ctx.beginPath();
            const gbw = (gb.w || 1.2) * pxPerM, gbh = (gb.h || 0.78) * pxPerM;
            if (gb.shape === 'ball') ctx.arc(0, 0, Math.min(gbw, gbh) * 0.52, 0, Math.PI * 2);
            else if (typeof ctx.roundRect === 'function') ctx.roundRect(-gbw / 2, -gbh / 2, gbw, gbh, 6);
            else ctx.rect(-gbw / 2, -gbh / 2, gbw, gbh);
            ctx.fill(); ctx.stroke();
            ctx.restore();
        }
        if (dp.ghostRamp) {
            const gr = dp.ghostRamp;
            const bx = toSX(gr.x), by = toSY(gr.y), rx = toSX(gr.x + gr.width), py = toSY(gr.y + gr.height);
            ctx.fillStyle = 'rgba(79, 70, 229, 0.18)';
            ctx.strokeStyle = '#4f46e5';
            ctx.lineWidth = 2.2;
            ctx.setLineDash([5, 3]);
            ctx.beginPath();
            ctx.moveTo(bx, by); ctx.lineTo(rx, by); ctx.lineTo(gr.flip ? rx : bx, py); ctx.closePath();
            ctx.fill(); ctx.stroke();
        }
        if (dp.ghostLine) {
            const gl = dp.ghostLine;
            ctx.strokeStyle = gl.color || '#2563eb';
            ctx.lineWidth = 2.8;
            ctx.setLineDash([6, 4]);
            if (gl.isSpring) {
                drawCoil(ctx, toSX(gl.pts[0].x), toSY(gl.pts[0].y), toSX(gl.pts[1].x), toSY(gl.pts[1].y), 9, 9, '#2563eb', true);
            } else {
                ctx.beginPath();
                ctx.moveTo(toSX(gl.pts[0].x), toSY(gl.pts[0].y));
                for (let i = 1; i < gl.pts.length; i++) ctx.lineTo(toSX(gl.pts[i].x), toSY(gl.pts[i].y));
                ctx.stroke();
            }
        }
        if (dp.ghostPulley) {
            const gp = dp.ghostPulley;
            ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
            ctx.strokeStyle = '#2563eb';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.arc(toSX(gp.x), toSY(gp.y), Math.max(13, 0.36 * pxPerM), 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
        }
        if (dp.ghostForce) {
            const gf = dp.ghostForce;
            drawVec(ctx, toSX(gf.x), toSY(gf.y), toSX(gf.x) + 52, toSY(gf.y) - 14, '#059669', 'F', { lw: 3 });
        }
        if (dp.badge && dp.cursor) {
            ctx.setLineDash([]);
            ctx.font = '700 12px "Inter", sans-serif';
            const padX = 10, bh = 26;
            const tw = ctx.measureText(dp.badge).width;
            const bw = tw + padX * 2;
            const bx = Math.max(8, Math.min(w - bw - 8, dp.cursor.sx - bw / 2));
            const by = Math.max(8, dp.cursor.sy - 42);
            ctx.fillStyle = dp.isReplace ? '#2563eb' : (dp.isError ? '#64748b' : '#0f172a');
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, bw, bh, 8);
            else ctx.rect(bx, by, bw, bh);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(dp.badge, bx + bw / 2, by + bh / 2);
        }
        ctx.restore();
    }

    return { sol, handles, cam, toSX, toSY, toWorld, pxPerM };
}

// ============================================================================
// 6. ХИТ-ТЕСТ ЭЛЕМЕНТОВ КОНСТРУКТОРА (ДЛЯ КЛИКА, ВЫДЕЛЕНИЯ И СОЕДИНЕНИЯ)
// ============================================================================
function distToSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-6) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTestSandbox(sb, sx, sy, geom) {
    if (!geom) return null;
    const { toSX, toSY, pxPerM, handles } = geom;

    // 1. Ручки (высший приоритет)
    for (const h of (handles || [])) {
        if (Math.hypot(sx - h.x, sy - h.y) <= (h.r || 14)) return { kind: 'handle', handle: h };
    }

    // 2. Блоки (pulleys)
    for (const p of (sb.pulleys || [])) {
        const pr = Math.max(15, (p.r || 0.36) * pxPerM + 4);
        if (Math.hypot(sx - toSX(p.x), sy - toSY(p.y)) <= pr) return { kind: 'pulley', id: p.id, item: p };
    }

    // 3. Грузы (bodies)
    const segs = getSupportSegments(sb.surfaces || []);
    for (let i = (sb.bodies || []).length - 1; i >= 0; i--) {
        const b = sb.bodies[i];
        const bx = toSX(b.x), by = toSY(b.y);
        const bw = (b.w || 1.2) * pxPerM, bh = (b.h || 0.78) * pxPerM;
        const contact = findBodySurfaceContact(b, segs, 0.26);
        const rot = contact ? Math.atan2(-contact.seg.t.y, contact.seg.t.x) : 0;
        const dx = sx - bx, dy = sy - by;
        const lx = dx * Math.cos(-rot) - dy * Math.sin(-rot);
        const ly = dx * Math.sin(-rot) + dy * Math.cos(-rot);
        if (Math.abs(lx) <= bw / 2 + 6 && Math.abs(ly) <= bh / 2 + 6) {
            return { kind: 'body', id: b.id, item: b };
        }
    }

    // 4. Пружины
    const bodiesMap = new Map((sb.bodies || []).map(b => [b.id, b]));
    const pulleysMap = new Map((sb.pulleys || []).map(p => [p.id, p]));
    // 3.5 Внешние силы F (можно кликнуть по всей стрелке, не только по кончику!)
    const fScale = Math.max(1.4, Math.min(3.2, pxPerM * 0.048));
    for (const f of (sb.forces || [])) {
        const b = bodiesMap.get(f.bodyId);
        if (!b || (f.mag || 0) < 0.05) continue;
        const rad = (Number(f.angleDeg) || 0) * Math.PI / 180;
        const ux = Math.cos(rad), uy = Math.sin(rad);
        const eLen = Math.max(24, Math.min(82, f.mag * fScale));
        const bx = toSX(b.x), by = toSY(b.y);
        if (distToSeg(sx, sy, bx + ux * 14, by - uy * 14, bx + ux * (14 + eLen), by - uy * (14 + eLen)) <= 12) {
            return { kind: 'force', id: f.id, item: f };
        }
    }
    for (const sp of (sb.springs || [])) {
        const pa = getEndpointWorld(sp.a, bodiesMap), pb = getEndpointWorld(sp.b, bodiesMap);
        if (distToSeg(sx, sy, toSX(pa.x), toSY(pa.y), toSX(pb.x), toSY(pb.y)) <= 13) {
            return { kind: 'spring', id: sp.id, item: sp };
        }
    }

    // 5. Нити (хит-тест строго по реальным касательным участкам computeRopeGeometry!)
    for (const rp of (sb.ropes || [])) {
        const geomR = computeRopeGeometry(rp, bodiesMap, pulleysMap);
        const pts = geomR.pts;
        const wrapByIdx = new Map((geomR.wraps || []).map(wr => [wr.idx, wr]));
        for (let i = 0; i < pts.length - 1; i++) {
            const pStart = wrapByIdx.get(i)?.tOut || pts[i];
            const pEnd = wrapByIdx.get(i + 1)?.tIn || pts[i + 1];
            if (distToSeg(sx, sy, toSX(pStart.x), toSY(pStart.y), toSX(pEnd.x), toSY(pEnd.y)) <= 12) {
                return { kind: 'rope', id: rp.id, item: rp };
            }
        }
    }

    // 6. Опоры и наклонные плоскости
    for (let i = (sb.surfaces || []).length - 1; i >= 0; i--) {
        const s = sb.surfaces[i];
        if (s.kind === 'ramp') {
            const bx = toSX(s.x), by = toSY(s.y), rx = toSX(s.x + s.width), py = toSY(s.y + s.height);
            const peakX = s.flip ? rx : bx;
            // Point-in-triangle check
            const area = (ax, ay, cx, cy, ex, ey) => (ax - ex) * (cy - ey) - (cx - ex) * (ay - ey);
            const d1 = area(sx, sy, bx, by, rx, by);
            const d2 = area(sx, sy, rx, by, peakX, py);
            const d3 = area(sx, sy, peakX, py, bx, by);
            const hasNeg = (d1 < 0) || (d2 < 0) || (d3 < 0);
            const hasPos = (d1 > 0) || (d2 > 0) || (d3 > 0);
            if (!(hasNeg && hasPos)) return { kind: 'surface', id: s.id, item: s };
        } else {
            if (distToSeg(sx, sy, toSX(s.x1), toSY(s.y1), toSX(s.x2), toSY(s.y2)) <= 12) {
                return { kind: 'surface', id: s.id, item: s };
            }
        }
    }

    return null;
}

export function nextBodyColor(sb) {
    return BODY_COLORS[(sb.bodies?.length || 0) % BODY_COLORS.length];
}

// ============================================================================
// 7. УМНЫЙ DRAG-AND-DROP + DROP-TO-REPLACE (ПЕРЕТАЩИЛ ПОВЕРХ = ЗАМЕНИЛ!)
// ============================================================================
const SUB_D = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
const subIdx = (n) => String(n).split('').map(c => SUB_D[Number(c)] ?? c).join('');

export function replaceRopeWithSpring(sb, ropeId) {
    const idx = (sb.ropes || []).findIndex(r => r.id === ropeId);
    if (idx < 0) return null;
    const rp = sb.ropes[idx];
    const bm = new Map((sb.bodies || []).map(b => [b.id, b]));
    const pa = getEndpointWorld(rp.a, bm), pb = getEndpointWorld(rp.b, bm);
    const dist = Math.max(0.5, Math.hypot(pb.x - pa.x, pb.y - pa.y));
    sb.ropes.splice(idx, 1);
    const spId = `sp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const sp = {
        id: spId,
        a: JSON.parse(JSON.stringify(rp.a)),
        b: JSON.parse(JSON.stringify(rp.b)),
        k: 80,
        restLen: Number(Math.max(0.3, dist - 0.15).toFixed(3)),
        label: `k${subIdx((sb.springs?.length || 0) + 1)}`,
    };
    sb.springs.push(sp);
    return { kind: 'spring', id: spId };
}

export function replaceSpringWithRope(sb, springId) {
    const idx = (sb.springs || []).findIndex(s => s.id === springId);
    if (idx < 0) return null;
    const sp = sb.springs[idx];
    sb.springs.splice(idx, 1);
    const rpId = `rp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const rp = {
        id: rpId,
        a: JSON.parse(JSON.stringify(sp.a)),
        b: JSON.parse(JSON.stringify(sp.b)),
        viaPulleys: [],
        label: `T${subIdx((sb.ropes?.length || 0) + 1)}`,
    };
    sb.ropes.push(rp);
    return { kind: 'rope', id: rpId };
}

function findNearestAnchorPoint(sb, wx, wy, excludeBodyId = null) {
    let best = null;
    let bestD = 3.4;
    // 1. Другие грузы
    for (const b of (sb.bodies || [])) {
        if (b.id === excludeBodyId) continue;
        const d = Math.hypot(b.x - wx, b.y - wy);
        if (d < bestD) { bestD = d; best = { ep: { type: 'body', id: b.id }, x: b.x, y: b.y, label: b.label || 'm', dist: d }; }
    }
    // 2. Точки на стенках / опорах
    for (const s of (sb.surfaces || [])) {
        if (s.kind === 'ramp') {
            const footX = s.flip ? s.x : (s.x + s.width);
            const footY = s.y;
            const d = Math.hypot(footX - wx, footY - wy);
            if (d < bestD * 0.9) { bestD = d; best = { ep: { type: 'anchor', x: footX, y: footY + 0.35 }, x: footX, y: footY + 0.35, label: 'склон', dist: d }; }
        } else {
            const dx = s.x2 - s.x1, dy = s.y2 - s.y1, l2 = dx * dx + dy * dy;
            if (l2 < 1e-4) continue;
            const t = Math.max(0, Math.min(1, ((wx - s.x1) * dx + (wy - s.y1) * dy) / l2));
            const px = s.x1 + t * dx, py = s.y1 + t * dy;
            const d = Math.hypot(px - wx, py - wy);
            if (d < bestD * 0.85) { bestD = d; best = { ep: { type: 'anchor', x: Number(px.toFixed(2)), y: Number(py.toFixed(2)) }, x: px, y: py, label: 'опора', dist: d }; }
        }
    }
    return best;
}

function findBestLinkPair(sb, wx, wy, allowPulley = false) {
    const bodies = sb.bodies || [];
    if (bodies.length === 0) return null;
    const sortedBodies = [...bodies].sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy));
    const b1 = sortedBodies[0];
    if (Math.hypot(b1.x - wx, b1.y - wy) > 3.6) return null;

    // Ищем второго кандидата: второй груз или ближайшая стенка/опора
    let cand2 = null;
    if (sortedBodies.length >= 2 && Math.hypot(sortedBodies[1].x - wx, sortedBodies[1].y - wy) < 4.5) {
        const b2 = sortedBodies[1];
        cand2 = { ep: { type: 'body', id: b2.id }, x: b2.x, y: b2.y, label: b2.label || 'm' };
    } else {
        const anc = findNearestAnchorPoint(sb, wx, wy, b1.id);
        if (anc) cand2 = anc;
    }
    if (!cand2) return null;

    let viaPulleys = [];
    if (allowPulley && (sb.pulleys || []).length) {
        // Если рядом (или между телами сверху) есть блок — автоматически проводим нить через него!
        let bestP = null, bestScore = 3.2;
        const mx = (b1.x + cand2.x) / 2, my = (b1.y + cand2.y) / 2;
        for (const p of sb.pulleys) {
            const sc = Math.min(Math.hypot(p.x - wx, p.y - wy), Math.hypot(p.x - mx, p.y - my) * 0.9);
            if (sc < bestScore) { bestScore = sc; bestP = p; }
        }
        if (bestP) viaPulleys = [bestP.id];
    }
    return {
        a: { ep: { type: 'body', id: b1.id }, x: b1.x, y: b1.y, label: b1.label || 'm' },
        b: cand2,
        viaPulleys,
    };
}

export function resolveSandboxDrop(sb, partKind, wx, wy, sx, sy, geom) {
    const hit = hitTestSandbox(sb, sx, sy, geom);
    const segs = getSupportSegments(sb.surfaces || []);
    const cursor = { sx, sy };

    // 1. ПРУЖИНА
    if (partKind === 'spring') {
        if (hit?.kind === 'rope') {
            return {
                action: 'replace_rope', ropeId: hit.id, isReplace: true,
                highlight: { kind: 'rope', id: hit.id },
                badge: '🔄 Заменить нить на пружину', cursor,
            };
        }
        if (hit?.kind === 'body') {
            return {
                action: 'start_spring',
                a: { type: 'body', id: hit.id },
                pt: { x: hit.item.x, y: hit.item.y },
                isReplace: true,
                highlight: { kind: 'body', id: hit.id },
                badge: `〰 Начать пружину от ${hit.item.label} → выберите 2-ю точку`, cursor,
            };
        }
        const pair = findBestLinkPair(sb, wx, wy, false);
        if (pair) {
            return {
                action: 'connect_spring', pair,
                ghostLine: { isSpring: true, pts: [{ x: pair.a.x, y: pair.a.y }, { x: pair.b.x, y: pair.b.y }] },
                badge: `〰 Соединить пружиной (${pair.a.label} — ${pair.b.label})`, cursor,
            };
        }
        return {
            action: 'start_spring',
            a: snapEndpointTarget(sb, wx, wy),
            pt: { x: wx, y: wy },
            badge: '〰 Начать пружину отсюда → кликните груз или стенку', cursor,
        };
    }

    // 2. НИТЬ
    if (partKind === 'rope') {
        if (hit?.kind === 'spring') {
            return {
                action: 'replace_spring', springId: hit.id, isReplace: true,
                highlight: { kind: 'spring', id: hit.id },
                badge: '🔄 Заменить пружину на нить', cursor,
            };
        }
        // Сброс нити ПРЯМО НА БЛОК -> автоматически перекидывает нить через этот блок!
        if (hit?.kind === 'pulley') {
            const p = hit.item;
            const bodies = sb.bodies || [];
            const leftCands = bodies.filter(b => b.x < p.x - 0.1).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
            const rightCands = bodies.filter(b => b.x >= p.x - 0.1).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
            const bA = leftCands[0] || bodies[0] || null;
            const bB = (rightCands[0] && rightCands[0] !== bA) ? rightCands[0] : (bodies.find(b => b !== bA) || null);
            if (bA && bB) {
                const pair = {
                    a: { ep: { type: 'body', id: bA.id }, x: bA.x, y: bA.y, label: bA.label || 'm' },
                    b: { ep: { type: 'body', id: bB.id }, x: bB.x, y: bB.y, label: bB.label || 'm' },
                    viaPulleys: [p.id],
                };
                return {
                    action: 'connect_rope', pair, isReplace: true,
                    ghostLine: { isSpring: false, pts: [{ x: bA.x, y: bA.y }, { x: p.x, y: p.y }, { x: bB.x, y: bB.y }] },
                    badge: `⚙️ Перекинуть нить через блок (${pair.a.label} — ${pair.b.label})`, cursor,
                };
            }
            // Если грузов < 2 — начинаем вести нить прямо от этого блока
            const pr = p.r || 0.36;
            const epA = bA ? { type: 'body', id: bA.id } : { type: 'anchor', x: Number((p.x - pr).toFixed(2)), y: Number((p.y - 1.6).toFixed(2)) };
            const ptA = bA ? { x: bA.x, y: bA.y } : { x: p.x - pr, y: p.y - 1.6 };
            return {
                action: 'start_rope',
                a: epA,
                viaPulleys: [p.id],
                pts: [ptA, { x: p.x, y: p.y }],
                isReplace: true,
                badge: '⚙️ Нить через блок → кликните второй груз', cursor,
            };
        }
        // Сброс нити на груз -> интерактивная «резинка»: клик по блоку → клик по второму грузу!
        if (hit?.kind === 'body') {
            return {
                action: 'start_rope',
                a: { type: 'body', id: hit.id },
                viaPulleys: [],
                pts: [{ x: hit.item.x, y: hit.item.y }],
                isReplace: true,
                highlight: { kind: 'body', id: hit.id },
                badge: `━ Начать нить от ${hit.item.label} → кликните блок или 2-й груз`, cursor,
            };
        }
        const pair = findBestLinkPair(sb, wx, wy, true);
        if (pair) {
            const pObj = pair.viaPulleys.length ? (sb.pulleys || []).find(p => p.id === pair.viaPulleys[0]) : null;
            const pts = pObj
                ? [{ x: pair.a.x, y: pair.a.y }, { x: pObj.x, y: pObj.y }, { x: pair.b.x, y: pair.b.y }]
                : [{ x: pair.a.x, y: pair.a.y }, { x: pair.b.x, y: pair.b.y }];
            return {
                action: 'connect_rope', pair,
                ghostLine: { isSpring: false, pts },
                badge: `━ Связать нитью (${pair.a.label} — ${pair.b.label}${pObj ? ' через блок' : ''})`, cursor,
            };
        }
        const epStart = snapEndpointTarget(sb, wx, wy);
        return {
            action: 'start_rope',
            a: epStart,
            viaPulleys: [],
            pts: [{ x: epStart.x ?? wx, y: epStart.y ?? wy }],
            badge: '━ Начать нить отсюда → кликните блок или груз', cursor,
        };
    }

    // 3. БЛОК (неподвижный, подвижный на груз или вставка в нужный участок нити!)
    if (partKind === 'pulley') {
        if (hit?.kind === 'body') {
            const b = hit.item;
            return {
                action: 'attach_movable_pulley', bodyId: b.id, x: b.x, y: b.y + 1.0, isReplace: true,
                highlight: { kind: 'body', id: b.id },
                ghostPulley: { x: b.x, y: b.y + 1.0 },
                badge: `⚙️ Подвижный блок на ${b.label}`, cursor,
            };
        }
        let px = wx, py = wy, snapped = false;
        for (const s of (sb.surfaces || [])) {
            if (s.kind === 'ramp') {
                const peakX = s.flip ? s.x + s.width : s.x;
                const peakY = s.y + s.height;
                if (Math.hypot(wx - peakX, wy - peakY) < 1.1) {
                    px = peakX + (s.flip ? 0.34 : -0.34);
                    py = peakY + 0.34;
                    snapped = true;
                    break;
                }
            } else if (s.kind === 'floor') {
                const rEdge = Math.max(s.x1, s.x2);
                const lEdge = Math.min(s.x1, s.x2);
                if (Math.hypot(wx - rEdge, wy - s.y1) < 1.0) {
                    px = rEdge + 0.30;
                    py = s.y1 + 0.04;
                    snapped = true;
                    break;
                }
                if (Math.hypot(wx - lEdge, wy - s.y1) < 1.0) {
                    px = lEdge - 0.30;
                    py = s.y1 + 0.04;
                    snapped = true;
                    break;
                }
            }
        }
        if (hit?.kind === 'rope') {
            const segIdx = findClosestRopeSegment(sb, hit.item, wx, wy);
            return {
                action: 'insert_pulley_in_rope', ropeId: hit.id, segIdx, x: px, y: py, isReplace: true,
                highlight: { kind: 'rope', id: hit.id },
                ghostPulley: { x: px, y: py },
                badge: '⚙️ Вставить блок в этот участок нити', cursor,
            };
        }
        return {
            action: 'place_pulley', x: px, y: py,
            ghostPulley: { x: px, y: py },
            badge: snapped ? '⚙️ Поставить блок на край' : '⚙️ Поставить блок (или на груз — подвижный)', cursor,
        };
    }

    // 4. ГРУЗ (БРУСОК ИЛИ ШАР)
    if (partKind === 'body' || partKind === 'ball') {
        if (hit?.kind === 'body') {
            const wantShape = partKind === 'ball' ? 'ball' : 'block';
            return {
                action: 'replace_body', bodyId: hit.id, shape: wantShape, isReplace: true,
                highlight: { kind: 'body', id: hit.id },
                badge: `🔄 Заменить ${hit.item.label} на ${wantShape === 'ball' ? 'шар' : 'брусок'}`, cursor,
            };
        }
        const probe = { x: wx, y: wy, w: 1.2, h: 0.78 };
        const contact = findBodySurfaceContact(probe, segs, 0.85);
        let bx = wx, by = wy, canvasRot = 0, vertSnap = null;
        if (contact) {
            const clampedProj = Math.max(0.45, Math.min(contact.seg.len - 0.45, contact.proj));
            bx = contact.seg.p1.x + contact.seg.t.x * clampedProj + contact.seg.n.x * contact.halfH;
            by = contact.seg.p1.y + contact.seg.t.y * clampedProj + contact.seg.n.y * contact.halfH;
            canvasRot = Math.atan2(-contact.seg.t.y, contact.seg.t.x);
        } else {
            vertSnap = snapBodyVerticalPlumb(sb, probe, 0.65);
            if (vertSnap) bx = probe.x;
        }
        return {
            action: 'place_body', x: bx, y: by, shape: partKind === 'ball' ? 'ball' : 'block',
            ghostBody: { x: bx, y: by, w: 1.2, h: 0.78, canvasRot, shape: partKind === 'ball' ? 'ball' : 'block' },
            ghostLine: vertSnap ? { isSpring: false, pts: [{ x: vertSnap.x, y: vertSnap.topY }, { x: vertSnap.x, y: by }], color: '#2563eb' } : null,
            badge: contact
                ? (contact.seg.kind === 'ramp' ? '📦 Поставить на склон' : '📦 Поставить на опору')
                : (vertSnap ? '⬇ Подвесить строго вертикально' : '📦 Поставить груз'),
            cursor,
        };
    }

    // 5. СИЛА F
    if (partKind === 'force') {
        let target = hit?.kind === 'body' ? hit.item : null;
        if (!target) {
            let bestD = 1.4;
            for (const b of (sb.bodies || [])) {
                const d = Math.hypot(b.x - wx, b.y - wy);
                if (d < bestD) { bestD = d; target = b; }
            }
        }
        if (target) {
            return {
                action: 'attach_force', bodyId: target.id, isReplace: true,
                ghostForce: { x: target.x, y: target.y },
                badge: `↗ Приложить силу F к ${target.label}`, cursor,
            };
        }
        return { action: 'noop', isError: true, badge: 'Наведите на любой груз', cursor };
    }

    // 6. СКЛОН
    if (partKind === 'ramp') {
        if (hit?.kind === 'surface' && hit.item?.kind === 'ramp') {
            return {
                action: 'flip_ramp', surfaceId: hit.id, isReplace: true,
                highlight: { kind: 'surface', id: hit.id },
                badge: '🔄 Развернуть склон', cursor,
            };
        }
        let ry = wy - 1.2;
        for (const s of (sb.surfaces || [])) {
            if (s.kind === 'floor' && Math.abs(wy - s.y1) < 2.2) { ry = s.y1; break; }
        }
        const gr = { x: Number((wx - 2.3).toFixed(2)), y: Number(ry.toFixed(2)), width: 4.6, height: 2.65, flip: true };
        return {
            action: 'place_ramp', ramp: gr, ghostRamp: gr,
            badge: '◢ Поставить наклонную плоскость', cursor,
        };
    }

    // 7. ПОЛ ИЛИ СТЕНКА
    if (partKind === 'floor') {
        return {
            action: 'place_floor', x1: wx - 2.6, y1: wy, x2: wx + 2.6, y2: wy,
            ghostLine: { isSpring: false, pts: [{ x: wx - 2.6, y: wy }, { x: wx + 2.6, y: wy }], color: '#475569' },
            badge: '▬ Поставить стол / пол', cursor,
        };
    }
    return {
        action: 'place_wall', x1: wx, y1: wy - 1.6, x2: wx, y2: wy + 1.6,
        ghostLine: { isSpring: false, pts: [{ x: wx, y: wy - 1.6 }, { x: wx, y: wy + 1.6 }], color: '#475569' },
        badge: '┃ Поставить стенку / упор', cursor,
    };
}

export function applySandboxDrop(sb, plan) {
    if (!plan || plan.action === 'noop') return null;
    if (plan.action === 'replace_rope') return replaceRopeWithSpring(sb, plan.ropeId);
    if (plan.action === 'replace_spring') return replaceSpringWithRope(sb, plan.springId);
    if (plan.action === 'replace_body') {
        const b = sb.bodies.find(x => x.id === plan.bodyId);
        if (b) { b.shape = plan.shape; return { kind: 'body', id: b.id }; }
        return null;
    }
    if (plan.action === 'flip_ramp') {
        const s = sb.surfaces.find(x => x.id === plan.surfaceId);
        if (s) { s.flip = !s.flip; snapAllBodiesToSurfaces(sb, 0.85); return { kind: 'surface', id: s.id }; }
        return null;
    }
    if (plan.action === 'attach_movable_pulley') {
        const b = sb.bodies.find(x => x.id === plan.bodyId);
        if (!b) return null;
        const pid = `p_${Date.now()}`;
        sb.pulleys.push({ id: pid, x: Number(b.x.toFixed(2)), y: Number((b.y + 1.0).toFixed(2)), r: 0.36, movableBodyId: b.id, offsetY: 1.0 });
        return { kind: 'pulley', id: pid };
    }
    if (plan.action === 'insert_pulley_in_rope') {
        const pid = `p_${Date.now()}`;
        sb.pulleys.push({ id: pid, x: Number(plan.x.toFixed(2)), y: Number(plan.y.toFixed(2)), r: 0.36 });
        const rp = sb.ropes.find(r => r.id === plan.ropeId);
        if (rp) {
            rp.viaPulleys = rp.viaPulleys || [];
            if (!rp.viaPulleys.includes(pid)) {
                const idx = Number.isInteger(plan.segIdx) ? Math.max(0, Math.min(rp.viaPulleys.length, plan.segIdx)) : rp.viaPulleys.length;
                rp.viaPulleys.splice(idx, 0, pid);
            }
        }
        return { kind: 'pulley', id: pid };
    }
    if (plan.action === 'place_pulley') {
        const pid = `p_${Date.now()}`;
        sb.pulleys.push({ id: pid, x: Number(plan.x.toFixed(2)), y: Number(plan.y.toFixed(2)), r: 0.36 });
        return { kind: 'pulley', id: pid };
    }
    if (plan.action === 'place_body') {
        const bid = `b_${Date.now()}`;
        sb.bodies.push({
            id: bid, label: `m${subIdx(sb.bodies.length + 1)}`,
            x: Number(plan.x.toFixed(2)), y: Number(plan.y.toFixed(2)),
            m: 2, w: 1.2, h: 0.78, shape: plan.shape || 'block',
            color: nextBodyColor(sb), vx: 0, vy: 0,
        });
        return { kind: 'body', id: bid };
    }
    if (plan.action === 'connect_spring') {
        const spid = `sp_${Date.now()}`;
        const d = Math.max(0.5, Math.hypot(plan.pair.b.x - plan.pair.a.x, plan.pair.b.y - plan.pair.a.y));
        sb.springs.push({
            id: spid, a: plan.pair.a.ep, b: plan.pair.b.ep,
            k: 80, restLen: Number(Math.max(0.3, d - 0.15).toFixed(2)),
            label: `k${subIdx(sb.springs.length + 1)}`,
        });
        return { kind: 'spring', id: spid };
    }
    if (plan.action === 'place_spring') {
        const spid = `sp_${Date.now()}`;
        sb.springs.push({
            id: spid,
            a: { type: 'anchor', x: Number((plan.wx - 1.1).toFixed(2)), y: Number(plan.wy.toFixed(2)) },
            b: { type: 'anchor', x: Number((plan.wx + 1.1).toFixed(2)), y: Number(plan.wy.toFixed(2)) },
            k: 80, restLen: 2.0, label: `k${subIdx(sb.springs.length + 1)}`,
        });
        return { kind: 'spring', id: spid };
    }
    if (plan.action === 'connect_rope') {
        const rpid = `rp_${Date.now()}`;
        sb.ropes.push({
            id: rpid, a: plan.pair.a.ep, b: plan.pair.b.ep,
            viaPulleys: [...(plan.pair.viaPulleys || [])],
            label: `T${subIdx(sb.ropes.length + 1)}`,
        });
        return { kind: 'rope', id: rpid };
    }
    if (plan.action === 'place_rope') {
        const rpid = `rp_${Date.now()}`;
        sb.ropes.push({
            id: rpid,
            a: { type: 'anchor', x: Number((plan.wx - 1.1).toFixed(2)), y: Number(plan.wy.toFixed(2)) },
            b: { type: 'anchor', x: Number((plan.wx + 1.1).toFixed(2)), y: Number(plan.wy.toFixed(2)) },
            viaPulleys: [], label: `T${subIdx(sb.ropes.length + 1)}`,
        });
        return { kind: 'rope', id: rpid };
    }
    if (plan.action === 'attach_force') {
        const fid = `f_${Date.now()}`;
        sb.forces.push({
            id: fid, bodyId: plan.bodyId, mag: 20, angleDeg: 0,
            label: `F${subIdx(sb.forces.length + 1)}`, color: '#059669',
        });
        return { kind: 'force', id: fid };
    }
    if (plan.action === 'place_ramp') {
        const sid = `r_${Date.now()}`;
        sb.surfaces.push({ id: sid, kind: 'ramp', ...plan.ramp, mu: 0.15 });
        return { kind: 'surface', id: sid };
    }
    if (plan.action === 'place_floor') {
        const sid = `s_${Date.now()}`;
        sb.surfaces.push({ id: sid, kind: 'floor', x1: Number(plan.x1.toFixed(2)), y1: Number(plan.y1.toFixed(2)), x2: Number(plan.x2.toFixed(2)), y2: Number(plan.y2.toFixed(2)), mu: 0.2 });
        return { kind: 'surface', id: sid };
    }
    if (plan.action === 'place_wall') {
        const sid = `w_${Date.now()}`;
        sb.surfaces.push({ id: sid, kind: 'wall', x1: Number(plan.x1.toFixed(2)), y1: Number(plan.y1.toFixed(2)), x2: Number(plan.x2.toFixed(2)), y2: Number(plan.y2.toFixed(2)) });
        return { kind: 'surface', id: sid };
    }
    return null;
}

export function findClosestRopeSegment(sb, rp, wx, wy) {
    if (!sb || !rp) return 0;
    const bm = new Map((sb.bodies || []).map(b => [b.id, b]));
    const pm = new Map((sb.pulleys || []).map(p => [p.id, p]));
    const pts = getRopePolyline(rp, bm, pm);
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
        const d = distToSeg(wx, wy, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        if (d < bestD) { bestD = d; bestIdx = i; }
    }
    return bestIdx;
}

export function snapEndpointTarget(sb, wx, wy) {
    // 1. Прилипание к грузу
    for (const b of (sb.bodies || [])) {
        if (Math.hypot(b.x - wx, b.y - wy) < 0.95) return { type: 'body', id: b.id };
    }
    // 2. Прилипание к стенке / потолку / опоре
    for (const s of (sb.surfaces || [])) {
        if (s.kind === 'ramp') {
            const fx = s.flip ? s.x : (s.x + s.width), fy = s.y;
            if (Math.hypot(wx - fx, wy - fy) < 0.75) return { type: 'anchor', x: Number(fx.toFixed(2)), y: Number((fy + 0.35).toFixed(2)) };
        } else {
            const dx = s.x2 - s.x1, dy = s.y2 - s.y1, l2 = dx * dx + dy * dy;
            if (l2 < 1e-4) continue;
            const t = Math.max(0, Math.min(1, ((wx - s.x1) * dx + (wy - s.y1) * dy) / l2));
            const px = s.x1 + t * dx, py = s.y1 + t * dy;
            if (Math.hypot(wx - px, wy - py) < 0.65) return { type: 'anchor', x: Number(px.toFixed(2)), y: Number(py.toFixed(2)) };
        }
    }
    return { type: 'anchor', x: Number(wx.toFixed(2)), y: Number(wy.toFixed(2)) };
}
