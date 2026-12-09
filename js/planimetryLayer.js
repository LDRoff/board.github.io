// --- START OF FILE js/planimetryLayer.js ---
// Интерактивный конструктор 2D-планиметрии (ОГЭ / ЕГЭ):
// - Стабильная фиксированная камера с зумом колёсиком и панорамированием (НИКОГДА не прыгает при перетаскивании!)
// - Рамка выделения, Shift-выбор, Ctrl+A — перетаскивание и удаление (Del) сразу нескольких линий/фигур
// - Точное ЧИСЛОВОЕ задание размеров: при создании фигур, прямо в процессе рисования (длина/радиус + Enter) и при правке любого отрезка/окружности
// - Умные магнитные привязки (вершины, середины, сетка, Shift — 0°/45°/90°)
// - Живые построения (высота 90°, медиана, биссектриса, ср. линия, опис./впис. окр.) + чистый список удаления + Ctrl+Z / Ctrl+Y + Ластик.

import { cloneLayersForAction } from './utils.js?v=1.4.19';

const UNIT_PX = 40; // 1 ед. = 40 логич. px = 2 клетки
const DEFAULT_VIEW_W = 560;
const DEFAULT_VIEW_H = 380;

const PRESET_COLORS = ['#1e293b', '#4f46e5', '#0284c7', '#059669', '#d97706', '#dc2626', '#7c3aed'];
const POINT_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function dist(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
}

function getPt(data, id) {
    return (data.points || []).find(p => p.id === id) || null;
}

function nextPointLabel(points, preferred = null) {
    const used = new Set((points || []).map(p => p.label));
    if (preferred && !used.has(preferred)) return preferred;
    for (const ch of POINT_LETTERS) {
        if (!used.has(ch)) return ch;
    }
    let idx = 1;
    while (used.has(`P${idx}`)) idx++;
    return `P${idx}`;
}

function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.floor(Math.random() * 9999)}`;
}

function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtNum(v) {
    if (!Number.isFinite(v)) return '0';
    return Number(v.toFixed(2)).toString();
}

function selKey(kind, id) {
    return `${kind}:${id}`;
}

function parseSelKey(k) {
    const idx = k.indexOf(':');
    return { kind: k.slice(0, idx), id: k.slice(idx + 1) };
}

// ============================================================================
// 1. ДИНАМИЧЕСКИЙ ПЕРЕСЧЁТ ПРОИЗВОДНЫХ ТОЧЕК И ОКРУЖНОСТЕЙ
// ============================================================================
export function recomputePlanimetry(data) {
    if (!data || !Array.isArray(data.points)) return data;
    const pts = data.points;
    const byId = new Map(pts.map(p => [p.id, p]));

    for (let pass = 0; pass < 2; pass++) {
        for (const p of pts) {
            if (!p.derived) continue;
            const d = p.derived;
            if (d.kind === 'altitudeFoot') {
                const P = byId.get(d.from), A = byId.get(d.a), B = byId.get(d.b);
                if (P && A && B) {
                    const abx = B.x - A.x, aby = B.y - A.y;
                    const len2 = abx * abx + aby * aby;
                    if (len2 > 1e-6) {
                        const t = ((P.x - A.x) * abx + (P.y - A.y) * aby) / len2;
                        p.x = A.x + t * abx;
                        p.y = A.y + t * aby;
                        p._projT = t;
                    }
                }
            } else if (d.kind === 'midpoint') {
                const A = byId.get(d.a), B = byId.get(d.b);
                if (A && B) { p.x = (A.x + B.x) / 2; p.y = (A.y + B.y) / 2; }
            } else if (d.kind === 'bisectorFoot') {
                const P = byId.get(d.from), A = byId.get(d.a), B = byId.get(d.b);
                if (P && A && B) {
                    const da = dist(P, A), db = dist(P, B);
                    if (da + db > 1e-6) {
                        p.x = (db * A.x + da * B.x) / (da + db);
                        p.y = (db * A.y + da * B.y) / (da + db);
                    }
                }
            } else if (d.kind === 'circumcenter') {
                const A = byId.get(d.a), B = byId.get(d.b), C = byId.get(d.c);
                if (A && B && C) {
                    const D = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
                    if (Math.abs(D) > 1e-4) {
                        const a2 = A.x * A.x + A.y * A.y, b2 = B.x * B.x + B.y * B.y, c2 = C.x * C.x + C.y * C.y;
                        p.x = (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / D;
                        p.y = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / D;
                    }
                }
            } else if (d.kind === 'incenter') {
                const A = byId.get(d.a), B = byId.get(d.b), C = byId.get(d.c);
                if (A && B && C) {
                    const a = dist(B, C), b = dist(A, C), c = dist(A, B), per = a + b + c;
                    if (per > 1e-4) {
                        p.x = (a * A.x + b * B.x + c * C.x) / per;
                        p.y = (a * A.y + b * B.y + c * C.y) / per;
                    }
                }
            }
        }
    }

    for (const circ of (data.circles || [])) {
        const O = byId.get(circ.center);
        if (!O) continue;
        if (circ.mode === 'passThrough' && circ.throughId) {
            const T = byId.get(circ.throughId);
            if (T) circ.r = Math.max(4, dist(O, T));
        } else if (circ.mode === 'incircle' && circ.tri) {
            const A = byId.get(circ.tri[0]), B = byId.get(circ.tri[1]), C = byId.get(circ.tri[2]);
            if (A && B && C) {
                const a = dist(B, C), b = dist(A, C), c = dist(A, B);
                const s = (a + b + c) / 2;
                const area = Math.abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y)) / 2;
                if (s > 1e-4) circ.r = Math.max(4, area / s);
            }
        }
    }
    return data;
}

// ============================================================================
// 2. ПАРАМЕТРИЧЕСКИЕ ФИГУРЫ С ТОЧНЫМИ ЧИСЛОВЫМИ РАЗМЕРАМИ!
// ============================================================================
export const PLANIMETRY_PRESETS = [
    {
        id: 'triangle', name: 'Треугольник',
        params: [
            { key: 'ac', label: 'Осн. AC', def: 8, min: 1, max: 20, step: 0.5 },
            { key: 'ab', label: 'Сторона AB', def: 6, min: 1, max: 20, step: 0.5 },
            { key: 'bc', label: 'Сторона BC', def: 7, min: 1, max: 20, step: 0.5 },
        ],
        svg: '<svg viewBox="0 0 64 42"><polygon points="8,36 56,36 28,6" fill="rgba(99,102,241,0.12)" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    },
    {
        id: 'right_tri', name: 'Прямоугольный △',
        params: [
            { key: 'a', label: 'Катет AC', def: 5, min: 1, max: 18, step: 0.5 },
            { key: 'b', label: 'Катет BC', def: 7, min: 1, max: 18, step: 0.5 },
        ],
        svg: '<svg viewBox="0 0 64 42"><polygon points="10,36 56,36 10,6" fill="rgba(99,102,241,0.12)" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><polyline points="10,28 18,28 18,36" fill="none" stroke="#4f46e5" stroke-width="2"/></svg>',
    },
    {
        id: 'isosceles', name: 'Равнобедренный',
        params: [
            { key: 'base', label: 'Основание AC', def: 6, min: 1, max: 20, step: 0.5 },
            { key: 'side', label: 'Боковая AB=BC', def: 6, min: 1, max: 20, step: 0.5 },
        ],
        svg: '<svg viewBox="0 0 64 42"><polygon points="10,36 54,36 32,6" fill="rgba(99,102,241,0.12)" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><line x1="17" y1="19" x2="23" y2="23" stroke="#4f46e5" stroke-width="2"/><line x1="47" y1="19" x2="41" y2="23" stroke="#4f46e5" stroke-width="2"/></svg>',
    },
    {
        id: 'trapezoid', name: 'Трапеция',
        params: [
            { key: 'a', label: 'Нижн. AD', def: 9, min: 2, max: 20, step: 0.5 },
            { key: 'b', label: 'Верхн. BC', def: 4, min: 1, max: 18, step: 0.5 },
            { key: 'h', label: 'Высота h', def: 4.5, min: 1, max: 14, step: 0.5 },
        ],
        svg: '<svg viewBox="0 0 64 42"><polygon points="8,36 56,36 46,8 18,8" fill="rgba(99,102,241,0.12)" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><line x1="18" y1="8" x2="18" y2="36" stroke="#4f46e5" stroke-width="1.6" stroke-dasharray="3 2"/></svg>',
    },
    {
        id: 'parallelogram', name: 'Параллелограмм',
        params: [
            { key: 'a', label: 'Осн. AD', def: 7, min: 1, max: 20, step: 0.5 },
            { key: 'b', label: 'Бок. AB', def: 5, min: 1, max: 16, step: 0.5 },
            { key: 'deg', label: 'Угол ∠A (°)', def: 65, min: 20, max: 160, step: 5 },
        ],
        svg: '<svg viewBox="0 0 64 42"><polygon points="8,36 46,36 56,8 18,8" fill="rgba(99,102,241,0.12)" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    },
    {
        id: 'rhombus', name: 'Ромб',
        params: [
            { key: 'd1', label: 'Диагональ AC', def: 8, min: 2, max: 20, step: 0.5 },
            { key: 'd2', label: 'Диагональ BD', def: 6, min: 2, max: 16, step: 0.5 },
        ],
        svg: '<svg viewBox="0 0 64 42"><polygon points="32,4 56,21 32,38 8,21" fill="rgba(99,102,241,0.12)" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><line x1="32" y1="4" x2="32" y2="38" stroke="#4f46e5" stroke-width="1.5" stroke-dasharray="3 2"/><line x1="8" y1="21" x2="56" y2="21" stroke="#4f46e5" stroke-width="1.5" stroke-dasharray="3 2"/></svg>',
    },
    {
        id: 'rectangle', name: 'Прямоугольник',
        params: [
            { key: 'a', label: 'Ширина AD', def: 7, min: 1, max: 20, step: 0.5 },
            { key: 'b', label: 'Высота AB', def: 4.5, min: 1, max: 14, step: 0.5 },
        ],
        svg: '<svg viewBox="0 0 64 42"><rect x="10" y="8" width="44" height="28" fill="rgba(99,102,241,0.12)" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    },
    {
        id: 'circle_angles', name: 'Окружность',
        params: [
            { key: 'r', label: 'Радиус R', def: 3.2, min: 1, max: 10, step: 0.5 },
            { key: 'deg', label: 'Центр. угол (°)', def: 80, min: 20, max: 170, step: 5 },
        ],
        svg: '<svg viewBox="0 0 64 42"><circle cx="32" cy="21" r="16" fill="rgba(99,102,241,0.08)" stroke="currentColor" stroke-width="2"/><polyline points="44,12 32,21 44,30" fill="none" stroke="#4f46e5" stroke-width="1.8"/></svg>',
    },
    {
        id: 'circle_tangent', name: 'Касательная',
        params: [
            { key: 'r', label: 'Радиус r', def: 2.8, min: 1, max: 9, step: 0.5 },
            { key: 'tlen', label: 'Касательная AK', def: 4.5, min: 1, max: 14, step: 0.5 },
        ],
        svg: '<svg viewBox="0 0 64 42"><circle cx="24" cy="19" r="14" fill="rgba(99,102,241,0.08)" stroke="currentColor" stroke-width="2"/><line x1="24" y1="19" x2="24" y2="33" stroke="#4f46e5" stroke-width="1.8"/><line x1="10" y1="33" x2="56" y2="33" stroke="#d97706" stroke-width="2"/></svg>',
    },
    {
        id: 'blank', name: 'Пустой лист',
        params: [],
        svg: '<svg viewBox="0 0 64 42"><rect x="10" y="6" width="44" height="30" rx="4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="4 3"/><line x1="32" y1="15" x2="32" y2="27" stroke="#4f46e5" stroke-width="2"/><line x1="26" y1="21" x2="38" y2="21" stroke="#4f46e5" stroke-width="2"/></svg>',
    },
];

export function buildPlanimetryPreset(presetId = 'triangle', customParams = null) {
    const meta = PLANIMETRY_PRESETS.find(p => p.id === presetId) || PLANIMETRY_PRESETS[0];
    const prm = {};
    (meta.params || []).forEach(p => {
        const raw = customParams && customParams[p.key] !== undefined ? Number(customParams[p.key]) : p.def;
        prm[p.key] = Number.isFinite(raw) ? Math.max(p.min, Math.min(p.max, raw)) : p.def;
    });

    const base = {
        presetId,
        presetParams: prm,
        viewW: DEFAULT_VIEW_W,
        viewH: DEFAULT_VIEW_H,
        showGrid: false,
        showLengths: true,
        showAngles: false,
        showLabels: true,
        transparentBg: true,
        points: [],
        segments: [],
        circles: [],
        angles: [],
        constructions: [],
    };

    const cx = 280, cy = 200;

    if (presetId === 'triangle') {
        const ac = prm.ac * UNIT_PX;
        let ab = prm.ab * UNIT_PX;
        let bc = prm.bc * UNIT_PX;
        // Гарантируем неравенство треугольника
        if (ab + bc <= ac + 4) bc = Math.max(20, ac - ab + 30);
        if (ab + ac <= bc + 4) bc = Math.max(20, ab + ac - 30);
        if (bc + ac <= ab + 4) ab = Math.max(20, bc + ac - 30);
        const cosA = Math.max(-0.98, Math.min(0.98, (ab * ab + ac * ac - bc * bc) / (2 * ab * ac)));
        const sinA = Math.sqrt(Math.max(0.01, 1 - cosA * cosA));
        const h = ab * sinA;
        const ax = cx - ac / 2, ay = cy + h * 0.42;
        const bx = ax + ab * cosA, by = ay - h;
        base.points = [
            { id: 'A', label: 'A', x: ax, y: ay, color: '#1e293b' },
            { id: 'B', label: 'B', x: bx, y: by, color: '#1e293b' },
            { id: 'C', label: 'C', x: ax + ac, y: ay, color: '#1e293b' },
        ];
        base.segments = [
            { id: 's_ab', p1: 'A', p2: 'B', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
            { id: 's_bc', p1: 'B', p2: 'C', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
            { id: 's_ac', p1: 'A', p2: 'C', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
        ];
    } else if (presetId === 'right_tri') {
        const a = prm.a * UNIT_PX, b = prm.b * UNIT_PX;
        const x0 = cx - b / 2, y0 = cy + a / 2;
        base.points = [
            { id: 'C', label: 'C', x: x0, y: y0, color: '#1e293b' },
            { id: 'A', label: 'A', x: x0, y: y0 - a, color: '#1e293b' },
            { id: 'B', label: 'B', x: x0 + b, y: y0, color: '#1e293b' },
        ];
        base.segments = [
            { id: 's_ca', p1: 'C', p2: 'A', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
            { id: 's_cb', p1: 'C', p2: 'B', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
            { id: 's_ab', p1: 'A', p2: 'B', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
        ];
        base.angles = [
            { id: 'a_c', p1: 'A', vertex: 'C', p2: 'B', arcs: 1, rightAngle: true, color: '#4f46e5', label: '' },
        ];
    } else if (presetId === 'isosceles') {
        const w = prm.base * UNIT_PX;
        const side = Math.max(w * 0.55 + 16, prm.side * UNIT_PX);
        const h = Math.sqrt(Math.max(100, side * side - (w / 2) * (w / 2)));
        const y0 = cy + h * 0.44;
        base.points = [
            { id: 'A', label: 'A', x: cx - w / 2, y: y0, color: '#1e293b' },
            { id: 'B', label: 'B', x: cx, y: y0 - h, color: '#1e293b' },
            { id: 'C', label: 'C', x: cx + w / 2, y: y0, color: '#1e293b' },
        ];
        base.segments = [
            { id: 's_ab', p1: 'A', p2: 'B', style: 'solid', color: '#1e293b', ticks: 1, label: '' },
            { id: 's_bc', p1: 'B', p2: 'C', style: 'solid', color: '#1e293b', ticks: 1, label: '' },
            { id: 's_ac', p1: 'A', p2: 'C', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
        ];
        base.angles = [
            { id: 'a_a', p1: 'B', vertex: 'A', p2: 'C', arcs: 1, rightAngle: false, color: '#d97706', label: '' },
            { id: 'a_c', p1: 'B', vertex: 'C', p2: 'A', arcs: 1, rightAngle: false, color: '#d97706', label: '' },
        ];
    } else if (presetId === 'trapezoid') {
        const a = prm.a * UNIT_PX, b = prm.b * UNIT_PX, h = prm.h * UNIT_PX;
        const yBot = cy + h / 2, yTop = cy - h / 2;
        base.points = [
            { id: 'A', label: 'A', x: cx - a / 2, y: yBot, color: '#1e293b' },
            { id: 'B', label: 'B', x: cx - b / 2, y: yTop, color: '#1e293b' },
            { id: 'C', label: 'C', x: cx + b / 2, y: yTop, color: '#1e293b' },
            { id: 'D', label: 'D', x: cx + a / 2, y: yBot, color: '#1e293b' },
        ];
        base.segments = [
            { id: 's_ab', p1: 'A', p2: 'B', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
            { id: 's_bc', p1: 'B', p2: 'C', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
            { id: 's_cd', p1: 'C', p2: 'D', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
            { id: 's_ad', p1: 'A', p2: 'D', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
        ];
        addConstructionToData(base, 'altitude', 'B', 'A', 'D');
    } else if (presetId === 'parallelogram') {
        const a = prm.a * UNIT_PX, b = prm.b * UNIT_PX;
        const rad = prm.deg * Math.PI / 180;
        const dx = b * Math.cos(rad), dy = b * Math.sin(rad);
        const x0 = cx - (a + dx) / 2, y0 = cy + dy / 2;
        base.points = [
            { id: 'A', label: 'A', x: x0, y: y0, color: '#1e293b' },
            { id: 'B', label: 'B', x: x0 + dx, y: y0 - dy, color: '#1e293b' },
            { id: 'C', label: 'C', x: x0 + dx + a, y: y0 - dy, color: '#1e293b' },
            { id: 'D', label: 'D', x: x0 + a, y: y0, color: '#1e293b' },
        ];
        base.segments = [
            { id: 's_ab', p1: 'A', p2: 'B', style: 'solid', color: '#1e293b', ticks: 1, label: '' },
            { id: 's_cd', p1: 'C', p2: 'D', style: 'solid', color: '#1e293b', ticks: 1, label: '' },
            { id: 's_bc', p1: 'B', p2: 'C', style: 'solid', color: '#1e293b', ticks: 2, label: '' },
            { id: 's_ad', p1: 'A', p2: 'D', style: 'solid', color: '#1e293b', ticks: 2, label: '' },
        ];
        base.angles = [
            { id: 'a_a', p1: 'B', vertex: 'A', p2: 'D', arcs: 1, rightAngle: false, color: '#d97706', label: '' },
            { id: 'a_c', p1: 'B', vertex: 'C', p2: 'D', arcs: 1, rightAngle: false, color: '#d97706', label: '' },
        ];
    } else if (presetId === 'rhombus') {
        const d1 = prm.d1 * UNIT_PX / 2, d2 = prm.d2 * UNIT_PX / 2;
        base.points = [
            { id: 'A', label: 'A', x: cx - d1, y: cy, color: '#1e293b' },
            { id: 'B', label: 'B', x: cx, y: cy - d2, color: '#1e293b' },
            { id: 'C', label: 'C', x: cx + d1, y: cy, color: '#1e293b' },
            { id: 'D', label: 'D', x: cx, y: cy + d2, color: '#1e293b' },
            { id: 'O', label: 'O', x: cx, y: cy, color: '#4f46e5', derived: { kind: 'midpoint', a: 'A', b: 'C' } },
        ];
        base.segments = [
            { id: 's_ab', p1: 'A', p2: 'B', style: 'solid', color: '#1e293b', ticks: 1, label: '' },
            { id: 's_bc', p1: 'B', p2: 'C', style: 'solid', color: '#1e293b', ticks: 1, label: '' },
            { id: 's_cd', p1: 'C', p2: 'D', style: 'solid', color: '#1e293b', ticks: 1, label: '' },
            { id: 's_da', p1: 'D', p2: 'A', style: 'solid', color: '#1e293b', ticks: 1, label: '' },
            { id: 's_ac', p1: 'A', p2: 'C', style: 'dashed', color: '#4f46e5', ticks: 0, label: '' },
            { id: 's_bd', p1: 'B', p2: 'D', style: 'dashed', color: '#4f46e5', ticks: 0, label: '' },
        ];
        base.angles = [
            { id: 'a_o', p1: 'B', vertex: 'O', p2: 'C', arcs: 1, rightAngle: true, color: '#4f46e5', label: '' },
        ];
    } else if (presetId === 'rectangle') {
        const a = prm.a * UNIT_PX, b = prm.b * UNIT_PX;
        base.points = [
            { id: 'A', label: 'A', x: cx - a / 2, y: cy + b / 2, color: '#1e293b' },
            { id: 'B', label: 'B', x: cx - a / 2, y: cy - b / 2, color: '#1e293b' },
            { id: 'C', label: 'C', x: cx + a / 2, y: cy - b / 2, color: '#1e293b' },
            { id: 'D', label: 'D', x: cx + a / 2, y: cy + b / 2, color: '#1e293b' },
        ];
        base.segments = [
            { id: 's_ab', p1: 'A', p2: 'B', style: 'solid', color: '#1e293b', ticks: 1, label: '' },
            { id: 's_cd', p1: 'C', p2: 'D', style: 'solid', color: '#1e293b', ticks: 1, label: '' },
            { id: 's_bc', p1: 'B', p2: 'C', style: 'solid', color: '#1e293b', ticks: 2, label: '' },
            { id: 's_ad', p1: 'A', p2: 'D', style: 'solid', color: '#1e293b', ticks: 2, label: '' },
        ];
        base.angles = [
            { id: 'a_a', p1: 'B', vertex: 'A', p2: 'D', arcs: 1, rightAngle: true, color: '#4f46e5', label: '' },
        ];
    } else if (presetId === 'circle_angles') {
        const R = prm.r * UNIT_PX;
        const halfRad = (prm.deg * Math.PI / 180) / 2;
        base.points = [
            { id: 'O', label: 'O', x: cx, y: cy, color: '#4f46e5' },
            { id: 'A', label: 'A', x: cx + R * Math.cos(-halfRad), y: cy + R * Math.sin(-halfRad), color: '#1e293b' },
            { id: 'B', label: 'B', x: cx + R * Math.cos(halfRad), y: cy + R * Math.sin(halfRad), color: '#1e293b' },
            { id: 'C', label: 'C', x: cx + R * Math.cos(2.75), y: cy + R * Math.sin(2.75), color: '#059669' },
        ];
        base.circles = [
            { id: 'c_1', center: 'O', r: R, mode: 'passThrough', throughId: 'A', style: 'solid', color: '#1e293b' },
        ];
        base.segments = [
            { id: 's_oa', p1: 'O', p2: 'A', style: 'solid', color: '#4f46e5', ticks: 1, label: '' },
            { id: 's_ob', p1: 'O', p2: 'B', style: 'solid', color: '#4f46e5', ticks: 1, label: '' },
            { id: 's_ca', p1: 'C', p2: 'A', style: 'solid', color: '#059669', ticks: 0, label: '' },
            { id: 's_cb', p1: 'C', p2: 'B', style: 'solid', color: '#059669', ticks: 0, label: '' },
        ];
        base.angles = [
            { id: 'a_o', p1: 'A', vertex: 'O', p2: 'B', arcs: 2, rightAngle: false, color: '#4f46e5', label: `${Math.round(prm.deg)}°` },
            { id: 'a_c', p1: 'A', vertex: 'C', p2: 'B', arcs: 1, rightAngle: false, color: '#059669', label: `${Math.round(prm.deg / 2)}°` },
        ];
    } else if (presetId === 'circle_tangent') {
        const R = prm.r * UNIT_PX, tlen = prm.tlen * UNIT_PX;
        const ox = cx - tlen * 0.25, oy = cy - 12;
        base.points = [
            { id: 'O', label: 'O', x: ox, y: oy, color: '#4f46e5' },
            { id: 'A', label: 'A', x: ox, y: oy + R, color: '#1e293b' },
            { id: 'K', label: 'K', x: ox + tlen, y: oy + R, color: '#d97706' },
            { id: 'B', label: 'B', x: ox + R * Math.cos(-0.45), y: oy + R * Math.sin(-0.45), color: '#1e293b' },
        ];
        base.circles = [
            { id: 'c_1', center: 'O', r: R, mode: 'passThrough', throughId: 'A', style: 'solid', color: '#1e293b' },
        ];
        base.segments = [
            { id: 's_oa', p1: 'O', p2: 'A', style: 'solid', color: '#4f46e5', ticks: 0, label: '' },
            { id: 's_ak', p1: 'A', p2: 'K', style: 'solid', color: '#d97706', ticks: 0, label: '' },
            { id: 's_ab', p1: 'A', p2: 'B', style: 'solid', color: '#1e293b', ticks: 0, label: '' },
            { id: 's_ok', p1: 'O', p2: 'K', style: 'dashed', color: '#64748b', ticks: 0, label: '' },
        ];
        base.angles = [
            { id: 'a_a', p1: 'O', vertex: 'A', p2: 'K', arcs: 1, rightAngle: true, color: '#d97706', label: '' },
        ];
    }

    return recomputePlanimetry(base);
}

// ============================================================================
// 3. УПРАВЛЯЕМЫЕ ПОСТРОЕНИЯ (С ЧИСТЫМ УДАЛЕНИЕМ)
// ============================================================================
function findSegmentBetween(data, id1, id2) {
    return (data.segments || []).find(s =>
        (s.p1 === id1 && s.p2 === id2) || (s.p1 === id2 && s.p2 === id1)
    ) || null;
}

export function addConstructionToData(data, kind, fromId, baseA, baseB, triIds = null) {
    if (!data.constructions) data.constructions = [];
    const grpId = uid('grp');
    const P = getPt(data, fromId), A = getPt(data, baseA), B = getPt(data, baseB);

    if (kind === 'altitude' && P && A && B) {
        const lbl = nextPointLabel(data.points, 'H');
        const hp = { id: uid('p'), label: lbl, x: 0, y: 0, color: '#4f46e5', groupId: grpId, derived: { kind: 'altitudeFoot', from: P.id, a: A.id, b: B.id } };
        data.points.push(hp);
        data.segments.push({ id: uid('s'), p1: P.id, p2: hp.id, style: 'dashed', color: '#4f46e5', ticks: 0, label: '', groupId: grpId });
        data.angles.push({ id: uid('a'), p1: P.id, vertex: hp.id, p2: B.id, arcs: 1, rightAngle: true, color: '#4f46e5', label: '', groupId: grpId });
        data.constructions.push({ id: grpId, kind, label: `Высота ${P.label}${lbl} ⊥ ${A.label}${B.label}` });
        return recomputePlanimetry(data);
    }
    if (kind === 'median' && P && A && B) {
        const lbl = nextPointLabel(data.points, 'M');
        const mp = { id: uid('p'), label: lbl, x: 0, y: 0, color: '#059669', groupId: grpId, derived: { kind: 'midpoint', a: A.id, b: B.id } };
        data.points.push(mp);
        data.segments.push({ id: uid('s'), p1: P.id, p2: mp.id, style: 'solid', color: '#059669', ticks: 0, label: '', groupId: grpId });
        const baseSeg = findSegmentBetween(data, A.id, B.id);
        if (baseSeg) baseSeg.halfTicks = { midId: mp.id, ticks: 2, groupId: grpId };
        data.constructions.push({ id: grpId, kind, label: `Медиана ${P.label}${lbl} к ${A.label}${B.label}` });
        return recomputePlanimetry(data);
    }
    if (kind === 'bisector' && P && A && B) {
        const lbl = nextPointLabel(data.points, 'L');
        const lp = { id: uid('p'), label: lbl, x: 0, y: 0, color: '#d97706', groupId: grpId, derived: { kind: 'bisectorFoot', from: P.id, a: A.id, b: B.id } };
        data.points.push(lp);
        data.segments.push({ id: uid('s'), p1: P.id, p2: lp.id, style: 'solid', color: '#d97706', ticks: 0, label: '', groupId: grpId });
        data.angles.push({ id: uid('a'), p1: A.id, vertex: P.id, p2: lp.id, arcs: 1, rightAngle: false, color: '#d97706', label: '', groupId: grpId });
        data.angles.push({ id: uid('a'), p1: lp.id, vertex: P.id, p2: B.id, arcs: 1, rightAngle: false, color: '#d97706', label: '', groupId: grpId });
        data.constructions.push({ id: grpId, kind, label: `Биссектриса ${P.label}${lbl}` });
        return recomputePlanimetry(data);
    }
    if (kind === 'midline' && P && A && B) {
        const l1 = nextPointLabel(data.points, 'M');
        const p1 = { id: uid('p'), label: l1, x: 0, y: 0, color: '#059669', groupId: grpId, derived: { kind: 'midpoint', a: P.id, b: A.id } };
        data.points.push(p1);
        const l2 = nextPointLabel(data.points, 'N');
        const p2 = { id: uid('p'), label: l2, x: 0, y: 0, color: '#059669', groupId: grpId, derived: { kind: 'midpoint', a: P.id, b: B.id } };
        data.points.push(p2);
        data.segments.push({ id: uid('s'), p1: p1.id, p2: p2.id, style: 'solid', color: '#059669', ticks: 0, label: '', groupId: grpId });
        data.constructions.push({ id: grpId, kind, label: `Ср. линия ${l1}${l2} ∥ ${A.label}${B.label}` });
        return recomputePlanimetry(data);
    }
    if (kind === 'circumcircle' && triIds && triIds.length === 3) {
        const [t0, t1, t2] = triIds;
        const lbl = nextPointLabel(data.points, 'O');
        const op = { id: uid('p'), label: lbl, x: 0, y: 0, color: '#0284c7', groupId: grpId, derived: { kind: 'circumcenter', a: t0, b: t1, c: t2 } };
        data.points.push(op);
        data.circles.push({ id: uid('c'), center: op.id, r: 80, mode: 'passThrough', throughId: t0, style: 'dashed', color: '#0284c7', groupId: grpId });
        data.constructions.push({ id: grpId, kind, label: `Описанная окр. (${lbl})` });
        return recomputePlanimetry(data);
    }
    if (kind === 'incircle' && triIds && triIds.length === 3) {
        const [t0, t1, t2] = triIds;
        const lbl = nextPointLabel(data.points, 'I');
        const ip = { id: uid('p'), label: lbl, x: 0, y: 0, color: '#7c3aed', groupId: grpId, derived: { kind: 'incenter', a: t0, b: t1, c: t2 } };
        data.points.push(ip);
        data.circles.push({ id: uid('c'), center: ip.id, r: 40, mode: 'incircle', tri: [t0, t1, t2], style: 'dashed', color: '#7c3aed', groupId: grpId });
        data.constructions.push({ id: grpId, kind, label: `Вписанная окр. (${lbl})` });
        return recomputePlanimetry(data);
    }
    return data;
}

export function removeConstructionById(data, groupId) {
    if (!data || !groupId) return;
    const removedPtIds = new Set((data.points || []).filter(p => p.groupId === groupId).map(p => p.id));
    data.points = (data.points || []).filter(p => p.groupId !== groupId);
    data.segments = (data.segments || []).filter(s => s.groupId !== groupId && !removedPtIds.has(s.p1) && !removedPtIds.has(s.p2));
    data.segments.forEach(s => {
        if (s.halfTicks && (s.halfTicks.groupId === groupId || removedPtIds.has(s.halfTicks.midId))) delete s.halfTicks;
    });
    data.angles = (data.angles || []).filter(a => a.groupId !== groupId && !removedPtIds.has(a.p1) && !removedPtIds.has(a.vertex) && !removedPtIds.has(a.p2));
    data.circles = (data.circles || []).filter(c => c.groupId !== groupId && !removedPtIds.has(c.center));
    data.constructions = (data.constructions || []).filter(g => g.id !== groupId);
}

// Точное числовое изменение длины уже существующего отрезка!
export function setSegmentExactLength(data, segId, newLengthUnits) {
    const s = (data.segments || []).find(x => x.id === segId);
    if (!s || !Number.isFinite(newLengthUnits) || newLengthUnits <= 0.05) return false;
    const A = getPt(data, s.p1), B = getPt(data, s.p2);
    if (!A || !B) return false;
    const targetPx = newLengthUnits * UNIT_PX;
    let anchor = A, mover = B;
    if (B.derived && !A.derived) { anchor = B; mover = A; }
    if (mover.derived) return false;
    const dx = mover.x - anchor.x, dy = mover.y - anchor.y;
    const cur = Math.hypot(dx, dy);
    const ux = cur > 1e-4 ? dx / cur : 1;
    const uy = cur > 1e-4 ? dy / cur : 0;
    mover.x = anchor.x + ux * targetPx;
    mover.y = anchor.y + uy * targetPx;
    recomputePlanimetry(data);
    return true;
}

// Точное числовое изменение радиуса уже существующей окружности!
export function setCircleExactRadius(data, circId, newRadiusUnits) {
    const c = (data.circles || []).find(x => x.id === circId);
    if (!c || !Number.isFinite(newRadiusUnits) || newRadiusUnits <= 0.05) return false;
    const O = getPt(data, c.center);
    if (!O) return false;
    const targetPx = newRadiusUnits * UNIT_PX;
    if (c.mode === 'passThrough' && c.throughId) {
        const T = getPt(data, c.throughId);
        if (T && !T.derived) {
            const dx = T.x - O.x, dy = T.y - O.y;
            const cur = Math.hypot(dx, dy);
            const ux = cur > 1e-4 ? dx / cur : 1;
            const uy = cur > 1e-4 ? dy / cur : 0;
            T.x = O.x + ux * targetPx;
            T.y = O.y + uy * targetPx;
            c.r = targetPx;
            recomputePlanimetry(data);
            return true;
        }
    }
    c.mode = 'fixed';
    c.r = targetPx;
    return true;
}

// ============================================================================
// 4. МЕТРИКИ ФИГУРЫ (P, S, УГЛЫ, R, r)
// ============================================================================
export function computeAngleDeg(p1, v, p2) {
    if (!p1 || !v || !p2) return null;
    const ux = p1.x - v.x, uy = p1.y - v.y;
    const vx = p2.x - v.x, vy = p2.y - v.y;
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
    if (lu < 1e-4 || lv < 1e-4) return null;
    const cos = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv)));
    return Math.acos(cos) * 180 / Math.PI;
}

export function computePlanimetryMetrics(data) {
    const lines = [];
    const byId = new Map((data.points || []).map(p => [p.id, p]));
    const basePts = (data.points || []).filter(p => !p.derived);

    if (basePts.length === 3) {
        const [A, B, C] = basePts;
        const a = dist(B, C) / UNIT_PX, b = dist(A, C) / UNIT_PX, c = dist(A, B) / UNIT_PX;
        const per = a + b + c;
        const area = Math.abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y)) / (2 * UNIT_PX * UNIT_PX);
        if (area > 0.05) {
            const angA = computeAngleDeg(B, A, C), angB = computeAngleDeg(A, B, C), angC = computeAngleDeg(A, C, B);
            const rIn = (2 * area) / per, rOut = (a * b * c) / (4 * area);
            lines.push(`△${A.label}${B.label}${C.label}: ${A.label}${B.label} = ${fmtNum(c)},  ${B.label}${C.label} = ${fmtNum(a)},  ${A.label}${C.label} = ${fmtNum(b)}`);
            lines.push(`P = ${fmtNum(per)},  S = ${area.toFixed(2)},  R = ${rOut.toFixed(2)},  r = ${rIn.toFixed(2)}`);
            lines.push(`∠${A.label} = ${Math.round(angA)}°,  ∠${B.label} = ${Math.round(angB)}°,  ∠${C.label} = ${Math.round(angC)}°`);
        }
    } else if (basePts.length === 4) {
        const [A, B, C, D] = basePts;
        const ab = dist(A, B) / UNIT_PX, bc = dist(B, C) / UNIT_PX, cd = dist(C, D) / UNIT_PX, da = dist(D, A) / UNIT_PX;
        const area = Math.abs(
            (A.x * B.y - B.x * A.y) + (B.x * C.y - C.x * B.y) +
            (C.x * D.y - D.x * C.y) + (D.x * A.y - A.x * D.y)
        ) / (2 * UNIT_PX * UNIT_PX);
        lines.push(`${A.label}${B.label}${C.label}${D.label}: P = ${fmtNum(ab + bc + cd + da)},  S = ${area.toFixed(2)}`);
        lines.push(`${A.label}${B.label} = ${fmtNum(ab)},  ${B.label}${C.label} = ${fmtNum(bc)},  ${C.label}${D.label} = ${fmtNum(cd)},  ${A.label}${D.label} = ${fmtNum(da)}`);
    } else if ((data.segments || []).length > 0) {
        const segTxt = (data.segments || []).slice(0, 6).map(s => {
            const p1 = byId.get(s.p1), p2 = byId.get(s.p2);
            return (p1 && p2) ? `${p1.label}${p2.label} = ${fmtNum(dist(p1, p2) / UNIT_PX)}` : null;
        }).filter(Boolean);
        if (segTxt.length) lines.push(segTxt.join(',  '));
    }
    return lines;
}

// ============================================================================
// 5. РЕНДЕР СЦЕНЫ (С ФИКСИРОВАННОЙ КАМЕРОЙ В РЕДАКТОРЕ И AUTO-FIT НА ДОСКЕ!)
// ============================================================================
function getBoardAutoFitBounds(data) {
    const pts = data.points || [];
    const byId = new Map(pts.map(p => [p.id, p]));
    if (pts.length === 0) return { minX: 0, minY: 0, bw: DEFAULT_VIEW_W, bh: DEFAULT_VIEW_H };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
        minX = Math.min(minX, p.x - 28); maxX = Math.max(maxX, p.x + 28);
        minY = Math.min(minY, p.y - 28); maxY = Math.max(maxY, p.y + 28);
    }
    for (const c of (data.circles || [])) {
        const O = byId.get(c.center);
        if (!O || !c.r) continue;
        minX = Math.min(minX, O.x - c.r - 16); maxX = Math.max(maxX, O.x + c.r + 16);
        minY = Math.min(minY, O.y - c.r - 16); maxY = Math.max(maxY, O.y + c.r + 16);
    }
    if (!Number.isFinite(minX)) return { minX: 0, minY: 0, bw: DEFAULT_VIEW_W, bh: DEFAULT_VIEW_H };
    if (maxX - minX < 180) { const mx = (minX + maxX) / 2; minX = mx - 90; maxX = mx + 90; }
    if (maxY - minY < 140) { const my = (minY + maxY) / 2; minY = my - 70; maxY = my + 70; }
    return { minX, minY, bw: maxX - minX, bh: maxY - minY };
}

function adaptColorForTheme(hex, dark) {
    if (!dark) return hex;
    if (hex === '#1e293b' || hex === '#0f172a' || hex === '#000000') return '#e2e8f0';
    if (hex === '#4f46e5') return '#818cf8';
    if (hex === '#059669') return '#34d399';
    if (hex === '#d97706') return '#fbbf24';
    return hex;
}

function drawTickMarksOnSegment(ctx, x1, y1, x2, y2, ticks, col, scale) {
    const count = Math.max(0, Math.min(3, ticks || 0));
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    if (count === 0 || len < 16) return;
    const tx = dx / len, ty = dy / len, nx = -ty, ny = tx;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const tickHalf = 6.5 * Math.max(0.75, Math.min(1.25, scale));
    const spacing = 5.5 * Math.max(0.75, Math.min(1.25, scale));
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.1 * Math.max(0.75, Math.min(1.25, scale));
    ctx.lineCap = 'round';
    for (let k = 0; k < count; k++) {
        const offset = (k - (count - 1) / 2) * spacing;
        const cx = mx + tx * offset, cy = my + ty * offset;
        ctx.beginPath();
        ctx.moveTo(cx - nx * tickHalf, cy - ny * tickHalf);
        ctx.lineTo(cx + nx * tickHalf, cy + ny * tickHalf);
        ctx.stroke();
    }
    ctx.restore();
}

export function drawPlanimetryScene(ctx, data, w, h, opts = {}) {
    const dark = opts.theme === 'dark';
    const selectedSet = opts.selectedSet || new Set();
    const hover = opts.hover || null;
    const isEditor = !!opts.isEditor;

    recomputePlanimetry(data);

    // В редакторе используем ФИКСИРОВАННУЮ камеру (cam) — перетаскивание 1:1 без скачков!
    // На доске — умный Auto-Fit, чтобы описанная окружность никогда не обрезалась.
    let scale, offX, offY;
    if (isEditor && opts.camera) {
        scale = opts.camera.zoom;
        offX = opts.camera.panX;
        offY = opts.camera.panY;
    } else {
        const b = getBoardAutoFitBounds(data);
        scale = Math.min(w / b.bw, h / b.bh);
        offX = (w - b.bw * scale) / 2 - b.minX * scale;
        offY = (h - b.bh * scale) / 2 - b.minY * scale;
    }

    const toX = (lx) => offX + lx * scale;
    const toY = (ly) => offY + ly * scale;
    const uiScale = Math.max(0.75, Math.min(1.25, scale));

    ctx.save();

    if (isEditor || !data.transparentBg) {
        ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(0.5, 0.5, w - 1, h - 1, isEditor ? 0 : 12);
        else ctx.rect(0.5, 0.5, w - 1, h - 1);
        ctx.fill();
        if (!isEditor) {
            ctx.strokeStyle = dark ? 'rgba(148,163,184,0.25)' : 'rgba(15,23,42,0.12)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
        }
    }

    // Бесконечная тетрадная клетка (1 ед. = 2 клетки по 20px) в редакторе
    if (isEditor || data.showGrid) {
        const minLx = (0 - offX) / scale;
        const maxLx = (w - offX) / scale;
        const minLy = (0 - offY) / scale;
        const maxLy = (h - offY) / scale;
        const minor = 20;
        const major = UNIT_PX;

        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.09)' : 'rgba(15,23,42,0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let gx = Math.floor(minLx / minor) * minor; gx <= maxLx; gx += minor) {
            const sx = Math.round(toX(gx)) + 0.5;
            ctx.moveTo(sx, 0); ctx.lineTo(sx, h);
        }
        for (let gy = Math.floor(minLy / minor) * minor; gy <= maxLy; gy += minor) {
            const sy = Math.round(toY(gy)) + 0.5;
            ctx.moveTo(0, sy); ctx.lineTo(w, sy);
        }
        ctx.stroke();

        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.1)';
        ctx.beginPath();
        for (let gx = Math.floor(minLx / major) * major; gx <= maxLx; gx += major) {
            const sx = Math.round(toX(gx)) + 0.5;
            ctx.moveTo(sx, 0); ctx.lineTo(sx, h);
        }
        for (let gy = Math.floor(minLy / major) * major; gy <= maxLy; gy += major) {
            const sy = Math.round(toY(gy)) + 0.5;
            ctx.moveTo(0, sy); ctx.lineTo(w, sy);
        }
        ctx.stroke();
    }

    const byId = new Map((data.points || []).map(p => [p.id, p]));

    // 1. Окружности
    for (const circ of (data.circles || [])) {
        const O = byId.get(circ.center);
        if (!O || !circ.r || circ.r <= 1) continue;
        const isSel = selectedSet.has(selKey('circle', circ.id));
        const isHov = hover && hover.kind === 'circle' && hover.id === circ.id;
        const col = adaptColorForTheme(circ.color || '#1e293b', dark);

        ctx.save();
        ctx.beginPath();
        ctx.arc(toX(O.x), toY(O.y), circ.r * scale, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? 'rgba(99,102,241,0.1)' : (dark ? 'rgba(99,102,241,0.06)' : 'rgba(99,102,241,0.035)');
        ctx.fill();
        ctx.strokeStyle = isSel ? '#4f46e5' : (isHov ? '#6366f1' : col);
        ctx.lineWidth = (isSel ? 3.4 : (isHov ? 2.7 : 2)) * uiScale;
        if (circ.style === 'dashed') ctx.setLineDash([7 * uiScale, 5 * uiScale]);
        ctx.stroke();
        ctx.restore();
    }

    // 2. Дуги углов и 90°
    for (const ang of (data.angles || [])) {
        const P1 = byId.get(ang.p1), V = byId.get(ang.vertex), P2 = byId.get(ang.p2);
        if (!P1 || !V || !P2) continue;

        const a1 = Math.atan2(P1.y - V.y, P1.x - V.x);
        const a2 = Math.atan2(P2.y - V.y, P2.x - V.x);
        let diff = a2 - a1;
        while (diff <= -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        const startA = diff >= 0 ? a1 : a2;
        const sweep = Math.abs(diff);
        if (sweep < 0.02) continue;

        const isSel = selectedSet.has(selKey('angle', ang.id));
        const isHov = hover && hover.kind === 'angle' && hover.id === ang.id;
        const col = adaptColorForTheme(ang.color || '#d97706', dark);
        const vx = toX(V.x), vy = toY(V.y);
        const maxR = Math.min(dist(V, P1), dist(V, P2)) * 0.42 * scale;

        ctx.save();
        if (ang.rightAngle) {
            const sq = Math.max(8, Math.min(16 * uiScale, maxR));
            const u1x = Math.cos(a1), u1y = Math.sin(a1), u2x = Math.cos(a2), u2y = Math.sin(a2);
            const c1x = vx + u1x * sq, c1y = vy + u1y * sq;
            const c2x = vx + u2x * sq, c2y = vy + u2y * sq;
            const c3x = vx + (u1x + u2x) * sq, c3y = vy + (u1y + u2y) * sq;

            ctx.fillStyle = isSel ? 'rgba(99,102,241,0.26)' : 'rgba(99,102,241,0.12)';
            ctx.beginPath();
            ctx.moveTo(vx, vy); ctx.lineTo(c1x, c1y); ctx.lineTo(c3x, c3y); ctx.lineTo(c2x, c2y);
            ctx.closePath(); ctx.fill();

            ctx.strokeStyle = isSel || isHov ? '#4f46e5' : col;
            ctx.lineWidth = (isSel ? 2.6 : 1.8) * uiScale;
            ctx.beginPath();
            ctx.moveTo(c1x, c1y); ctx.lineTo(c3x, c3y); ctx.lineTo(c2x, c2y);
            ctx.stroke();
        } else {
            const baseR = Math.max(12, Math.min(24 * uiScale, maxR));
            const arcsCount = Math.max(1, Math.min(3, ang.arcs || 1));
            ctx.beginPath();
            ctx.moveTo(vx, vy);
            ctx.arc(vx, vy, baseR + (arcsCount - 1) * 4.5 * uiScale, startA, startA + sweep);
            ctx.closePath();
            ctx.fillStyle = isSel ? 'rgba(99,102,241,0.26)' : 'rgba(245, 158, 11, 0.13)';
            ctx.fill();

            ctx.strokeStyle = isSel || isHov ? '#4f46e5' : col;
            ctx.lineWidth = (isSel ? 2.6 : 1.8) * uiScale;
            for (let k = 0; k < arcsCount; k++) {
                ctx.beginPath();
                ctx.arc(vx, vy, baseR + k * 4.5 * uiScale, startA, startA + sweep);
                ctx.stroke();
            }

            const deg = Math.round(sweep * 180 / Math.PI);
            const lbl = ang.label || (data.showAngles ? `${deg}°` : '');
            if (lbl) {
                const midA = startA + sweep / 2;
                const lr = baseR + (arcsCount - 1) * 4.5 * uiScale + 13 * uiScale;
                ctx.font = `700 ${Math.max(10, Math.round(12.5 * uiScale))}px "Inter", sans-serif`;
                ctx.fillStyle = col;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(lbl, vx + Math.cos(midA) * lr, vy + Math.sin(midA) * lr);
            }
        }
        ctx.restore();
    }

    // 2.5 Пунктирное продолжение основания при тупоугольной высоте
    for (const p of (data.points || [])) {
        if (p.derived?.kind === 'altitudeFoot' && (p._projT < 0 || p._projT > 1)) {
            const A = byId.get(p.derived.a), B = byId.get(p.derived.b);
            if (A && B) {
                const near = p._projT < 0 ? A : B;
                ctx.save();
                ctx.strokeStyle = dark ? 'rgba(148,163,184,0.45)' : 'rgba(100,116,139,0.55)';
                ctx.lineWidth = 1.4 * uiScale;
                ctx.setLineDash([4 * uiScale, 4 * uiScale]);
                ctx.beginPath();
                ctx.moveTo(toX(near.x), toY(near.y));
                ctx.lineTo(toX(p.x), toY(p.y));
                ctx.stroke();
                ctx.restore();
            }
        }
    }

    // 3. Отрезки, штрихи и подписи
    for (const seg of (data.segments || [])) {
        const P1 = byId.get(seg.p1), P2 = byId.get(seg.p2);
        if (!P1 || !P2) continue;
        const isSel = selectedSet.has(selKey('segment', seg.id));
        const isHov = hover && hover.kind === 'segment' && hover.id === seg.id;
        const col = adaptColorForTheme(seg.color || '#1e293b', dark);
        const x1 = toX(P1.x), y1 = toY(P1.y), x2 = toX(P2.x), y2 = toY(P2.y);

        ctx.save();
        if (isSel) {
            ctx.strokeStyle = 'rgba(99, 102, 241, 0.28)';
            ctx.lineWidth = 9 * uiScale;
            ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        ctx.strokeStyle = isSel ? '#4f46e5' : (isHov ? '#6366f1' : col);
        ctx.lineWidth = (isSel ? 3.2 : (isHov ? 2.8 : 2.2)) * uiScale;
        ctx.lineCap = 'round';
        if (seg.style === 'dashed') ctx.setLineDash([7 * uiScale, 5 * uiScale]);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.setLineDash([]);

        if (seg.halfTicks && seg.halfTicks.ticks > 0) {
            const M = byId.get(seg.halfTicks.midId);
            if (M) {
                const mx = toX(M.x), my = toY(M.y);
                const tCol = isSel ? '#4f46e5' : '#059669';
                drawTickMarksOnSegment(ctx, x1, y1, mx, my, seg.halfTicks.ticks, tCol, uiScale);
                drawTickMarksOnSegment(ctx, mx, my, x2, y2, seg.halfTicks.ticks, tCol, uiScale);
            }
        } else if (seg.ticks > 0) {
            drawTickMarksOnSegment(ctx, x1, y1, x2, y2, seg.ticks, isSel ? '#4f46e5' : col, uiScale);
        }

        const autoLen = fmtNum(dist(P1, P2) / UNIT_PX);
        const segLabel = seg.label || (data.showLengths ? autoLen : '');
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
        if (segLabel && len > 14) {
            const nx = -dy / len, ny = dx / len;
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
            const offset = 13 * uiScale;
            ctx.font = `700 ${Math.max(10, Math.round(12.5 * uiScale))}px "Inter", sans-serif`;
            const tw = ctx.measureText(segLabel).width;
            const lx = mx + nx * offset, ly = my + ny * offset;
            ctx.fillStyle = dark ? 'rgba(15,23,42,0.84)' : 'rgba(255,255,255,0.88)';
            ctx.fillRect(lx - tw / 2 - 3, ly - 8 * uiScale, tw + 6, 16 * uiScale);
            ctx.fillStyle = isSel ? '#4f46e5' : col;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(segLabel, lx, ly);
        }
        ctx.restore();
    }

    // 4. Вершины и умные подписи
    const pts = data.points || [];
    let meanX = 280, meanY = 200;
    if (pts.length > 0) {
        meanX = pts.reduce((s, p) => s + p.x, 0) / pts.length;
        meanY = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    }

    for (const p of pts) {
        const px = toX(p.x), py = toY(p.y);
        const isSel = selectedSet.has(selKey('point', p.id));
        const isHov = hover && hover.kind === 'point' && hover.id === p.id;
        const col = adaptColorForTheme(p.color || '#1e293b', dark);
        const r = (isSel || isHov ? 6 : (isEditor ? 4.8 : 3.6)) * uiScale;

        ctx.save();
        if (isSel) {
            ctx.beginPath(); ctx.arc(px, py, r + 4, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(99,102,241,0.22)'; ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#4f46e5' : (p.derived ? '#ffffff' : col);
        ctx.fill();
        ctx.strokeStyle = isSel ? '#312e81' : col;
        ctx.lineWidth = (p.derived ? 2.2 : 1.5) * uiScale;
        ctx.stroke();

        if (data.showLabels !== false && p.label) {
            let vx = p.x - meanX, vy = p.y - meanY;
            const vl = Math.hypot(vx, vy);
            if (vl < 1) { vx = 0; vy = -1; } else { vx /= vl; vy /= vl; }
            const distLbl = 16 * uiScale;
            ctx.font = `800 ${Math.max(11, Math.round(13.5 * uiScale))}px "Inter", sans-serif`;
            ctx.fillStyle = isSel ? '#4f46e5' : col;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(p.label, px + vx * distLbl, py + vy * distLbl);
        }
        ctx.restore();
    }

    ctx.restore();
    return { scale, offX, offY };
}

export function drawPlanimetryLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    ctx.save();
    ctx.translate(layer.x, layer.y);
    drawPlanimetryScene(ctx, layer, layer.width || DEFAULT_VIEW_W, layer.height || DEFAULT_VIEW_H, { theme, isEditor: false });
    ctx.restore();
}

export function createPlanimetryLayer(data, opts = {}) {
    const clean = recomputePlanimetry(JSON.parse(JSON.stringify(data || buildPlanimetryPreset('triangle'))));
    const b = getBoardAutoFitBounds(clean);
    const aspect = Math.max(0.45, Math.min(1.6, b.bh / Math.max(1, b.bw)));
    const width = opts.width || 480;
    const height = opts.height || Math.round(width * aspect);
    const cx = opts.x ?? 420;
    const cy = opts.y ?? 300;
    return {
        id: `plan_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'planimetry',
        x: Math.round(cx - width / 2),
        y: Math.round(cy - height / 2),
        width,
        height,
        rotation: 0,
        pivot: { x: 0, y: 0 },
        ...clean,
    };
}

export function addPlanimetryToBoard(canvasState, data, opts = {}) {
    if (!canvasState) return null;
    const layer = createPlanimetryLayer(data, opts);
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

export async function exportPlanimetryInfoToBoard(canvasState, layer) {
    if (!canvasState || !layer) return;
    const lines = computePlanimetryMetrics(layer);
    if (lines.length === 0) return;
    const text = lines.join('\n');
    try {
        const utils = await import('./utils.js?v=1.4.19');
        const dark = document.body && document.body.classList.contains('dark-theme');
        const maxLen = Math.max(...lines.map(l => l.length), 16);
        const textLayer = {
            id: `plan_info_${Date.now()}`,
            type: 'text',
            text,
            content: lines.map(l => `<div>${esc(l)}</div>`).join(''),
            x: Math.round(layer.x + 12),
            y: Math.round(layer.y + (layer.height || 340) + 18),
            width: Math.min(620, Math.max(320, Math.round(maxLen * 11 + 32))),
            height: Math.max(52, lines.length * 28 + 18),
            fontSize: 18,
            fontFamily: "'Roboto', sans-serif",
            align: 'left',
            fontWeight: 'normal',
            fontStyle: 'normal',
            textDecoration: 'none',
            color: dark ? '#e2e8f0' : '#0f172a',
            backgroundColor: 'transparent',
            rotation: 0,
            pivot: { x: 0, y: 0 },
        };
        if (typeof utils.createTextImage === 'function') {
            const img = await utils.createTextImage(textLayer);
            if (img) textLayer.cachedImage = img;
        }
        canvasState.layers.push(textLayer);
        if (canvasState.spatialGrid) {
            const sc = Math.floor(textLayer.x / 500), ec = Math.floor((textLayer.x + textLayer.width) / 500);
            const sr = Math.floor(textLayer.y / 500), er = Math.floor((textLayer.y + textLayer.height) / 500);
            for (let r = sr; r <= er; r++) {
                for (let c = sc; c <= ec; c++) {
                    const key = `${c}_${r}`;
                    if (!canvasState.spatialGrid.has(key)) canvasState.spatialGrid.set(key, []);
                    canvasState.spatialGrid.get(key).push(textLayer);
                }
            }
        }
        if (canvasState.tileManager) canvasState.tileManager.clear();
        if (canvasState.saveState) {
            canvasState.saveState({ type: 'creation', before: [], after: cloneLayersForAction([textLayer]) });
        }
        canvasState.selectedLayers = [textLayer];
        if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
        if (canvasState.redraw) canvasState.redraw();
        if (canvasState.saveViewState) canvasState.saveViewState();
    } catch (err) {
        console.error('exportPlanimetryInfoToBoard error:', err);
    }
}

// ============================================================================
// 6. ПОЛНОЦЕННЫЙ CAD-КОНСТРУКТОР 2D-ПЛАНИМЕТРИИ
// ============================================================================
let activePlanimetryOverlay = null;

export function openPlanimetryEditor(canvasState, existingLayer = null, center = null) {
    if (activePlanimetryOverlay) activePlanimetryOverlay.remove();

    let data = existingLayer
        ? recomputePlanimetry(JSON.parse(JSON.stringify({
            presetId: existingLayer.presetId || 'triangle',
            presetParams: existingLayer.presetParams || null,
            viewW: existingLayer.viewW || DEFAULT_VIEW_W,
            viewH: existingLayer.viewH || DEFAULT_VIEW_H,
            showGrid: !!existingLayer.showGrid,
            showLengths: existingLayer.showLengths !== false,
            showAngles: !!existingLayer.showAngles,
            showLabels: existingLayer.showLabels !== false,
            transparentBg: existingLayer.transparentBg !== false,
            points: existingLayer.points || [],
            segments: existingLayer.segments || [],
            circles: existingLayer.circles || [],
            angles: existingLayer.angles || [],
            constructions: existingLayer.constructions || [],
        })))
        : buildPlanimetryPreset('triangle');

    // Стабильная камера редактора (НИКОГДА не прыгает при перетаскивании!)
    const camera = { zoom: 1, panX: 60, panY: 50 };
    let gridSnapEnabled = true;

    // Стек Undo / Redo
    const undoStack = [];
    const redoStack = [];
    const pushUndo = () => {
        undoStack.push(JSON.stringify(data));
        if (undoStack.length > 50) undoStack.shift();
        redoStack.length = 0;
        syncUndoBtns();
    };
    const doUndo = () => {
        if (!undoStack.length) return;
        redoStack.push(JSON.stringify(data));
        data = recomputePlanimetry(JSON.parse(undoStack.pop()));
        selectedSet.clear();
        pendingIds = [];
        syncUndoBtns();
        renderSide();
        renderQuickBar();
        redraw();
    };
    const doRedo = () => {
        if (!redoStack.length) return;
        undoStack.push(JSON.stringify(data));
        data = recomputePlanimetry(JSON.parse(redoStack.pop()));
        selectedSet.clear();
        pendingIds = [];
        syncUndoBtns();
        renderSide();
        renderQuickBar();
        redraw();
    };

    let activeTab = 'figures'; // 'figures' | 'constructions' | 'list'
    let activeTool = 'select'; // 'select' | 'point' | 'segment' | 'circle' | 'angle' | 'erase'
    const selectedSet = new Set(); // Set<"kind:id">
    let hover = null;
    let snapTarget = null; // { x, y, kind: 'point'|'midpoint'|'grid', pointId? }
    let pendingIds = [];
    let pointerLogical = null;

    // Состояние перетаскивания, рамки выделения, панорамирования и ластика
    let interactionMode = null; // 'dragSelection' | 'marquee' | 'pan' | 'eraseSwipe'
    let dragStartLogical = null;
    let dragOrigPoints = null; // Map<id, {x, y}>
    let dragSnapshotTaken = false;
    let marqueeRect = null; // { x1, y1, x2, y2 } в логических координатах
    let panStartClient = null;
    let panStartCam = null;

    // Выбор вершины / стороны для построений
    let chosenVertexId = null;
    let chosenBaseKey = null;

    const overlay = document.createElement('div');
    overlay.className = 'lt-tpl-overlay';
    overlay.innerHTML = `
        <div class="lt-plan-modal">
            <div class="lt-tpl-head">
                <div class="lt-float-title" style="font-size:15.5px;">
                    <img src="icons_bord/icon-planimetry.png" alt="Планиметрия 2D" style="width:24px;height:24px;">
                    <span>Конструктор 2D-планиметрии</span>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                    <button type="button" class="lt-mini-btn" data-act="undo" disabled title="Отменить (Ctrl+Z)">↶</button>
                    <button type="button" class="lt-mini-btn" data-act="redo" disabled title="Повторить (Ctrl+Y)">↷</button>
                    <span class="lt-plan-vsep"></span>
                    <button type="button" class="lt-mini-btn" data-act="zoom-out" title="Отдалить">−</button>
                    <span class="lt-plan-zoomlbl" data-el="zoomLbl">100%</span>
                    <button type="button" class="lt-mini-btn" data-act="zoom-in" title="Приблизить">+</button>
                    <button type="button" class="lt-mini-btn" data-act="fit" title="Вместить весь чертёж в окно">⊞ Вместить</button>
                    <button type="button" class="lt-head-btn" data-act="close" title="Закрыть (Esc)">&times;</button>
                </div>
            </div>

            <div class="lt-plan-workspace">
                <div class="lt-plan-left">
                    <div class="lt-plan-tools">
                        <button type="button" class="lt-plan-tbtn active" data-ptool="select" title="Выделять, тянуть вершины, стороны или обводить рамкой несколько линий">↖ Выбрать</button>
                        <button type="button" class="lt-plan-tbtn" data-ptool="point" title="Поставить новую точку">+ Точка</button>
                        <button type="button" class="lt-plan-tbtn" data-ptool="segment" title="Провести отрезок (можно ввести точную длину числом!)">╱ Отрезок</button>
                        <button type="button" class="lt-plan-tbtn" data-ptool="circle" title="Построить окружность (можно ввести точный радиус числом!)">◯ Окружность</button>
                        <button type="button" class="lt-plan-tbtn" data-ptool="angle" title="Отметить угол или прямой угол 90° (3 точки)">∠ Угол / 90°</button>
                        <button type="button" class="lt-plan-tbtn is-danger" data-ptool="erase" title="Ластик: кликайте или проведите мышкой по лишним линиям">🗑 Ластик</button>
                        <label class="lt-plan-snapchk" title="Привязывать к клеткам сетки (удерживайте Alt для свободного движения)">
                            <input type="checkbox" data-act="grid-snap" checked> Привязка к сетке
                        </label>
                    </div>

                    <div class="lt-plan-guide" data-el="guide"></div>

                    <div class="lt-plan-canvas-wrap" data-el="canvasWrap">
                        <canvas data-el="canvas" class="lt-plan-canvas"></canvas>
                        <div class="lt-plan-numhud" data-el="numHud" style="display:none;">
                            <span data-el="numHudLbl">Длина:</span>
                            <input type="number" step="0.5" min="0.5" max="40" data-el="numHudInput" placeholder="5">
                            <button type="button" class="lt-btn-primary" data-el="numHudApply">Построить ↵</button>
                        </div>
                    </div>

                    <div class="lt-plan-quickbar" data-el="quickbar"></div>
                </div>

                <div class="lt-plan-side">
                    <div class="lt-plan-steps">
                        <button type="button" class="lt-plan-stepbtn active" data-tab="figures"><span>1</span> Фигура</button>
                        <button type="button" class="lt-plan-stepbtn" data-tab="constructions"><span>2</span> Линии</button>
                        <button type="button" class="lt-plan-stepbtn" data-tab="list"><span>3</span> Штрихи</button>
                    </div>
                    <div class="lt-plan-sidebody" data-el="sideBody"></div>
                </div>
            </div>

            <div class="lt-graph-footer">
                <span class="lt-muted-hint" data-el="summary"></span>
                <div style="display:flex;gap:8px;">
                    <button type="button" class="lt-btn-sec" data-act="close">Отмена</button>
                    <button type="button" class="lt-btn-primary" data-act="save">${existingLayer ? 'Сохранить изменения' : 'Добавить на доску'}</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    activePlanimetryOverlay = overlay;

    const canvas = overlay.querySelector('[data-el="canvas"]');
    const ctx = canvas.getContext('2d');
    const wrap = overlay.querySelector('[data-el="canvasWrap"]');
    const guideEl = overlay.querySelector('[data-el="guide"]');
    const quickbarEl = overlay.querySelector('[data-el="quickbar"]');
    const sideBodyEl = overlay.querySelector('[data-el="sideBody"]');
    const summaryEl = overlay.querySelector('[data-el="summary"]');
    const zoomLbl = overlay.querySelector('[data-el="zoomLbl"]');
    const undoBtn = overlay.querySelector('[data-act="undo"]');
    const redoBtn = overlay.querySelector('[data-act="redo"]');
    const numHud = overlay.querySelector('[data-el="numHud"]');
    const numHudLbl = overlay.querySelector('[data-el="numHudLbl"]');
    const numHudInput = overlay.querySelector('[data-el="numHudInput"]');
    const numHudApply = overlay.querySelector('[data-el="numHudApply"]');

    const syncUndoBtns = () => {
        undoBtn.disabled = undoStack.length === 0;
        redoBtn.disabled = redoStack.length === 0;
    };

    const fitCameraToScene = () => {
        const r = wrap.getBoundingClientRect();
        const cw = Math.max(360, Math.floor(r.width - 16));
        const ch = Math.max(260, Math.floor(r.height - 16));
        const b = getBoardAutoFitBounds(data);
        const pad = 42;
        const z = Math.max(0.55, Math.min(1.5, Math.min((cw - pad * 2) / b.bw, (ch - pad * 2) / b.bh)));
        camera.zoom = z;
        camera.panX = (cw - b.bw * z) / 2 - b.minX * z;
        camera.panY = (ch - b.bh * z) / 2 - b.minY * z;
        zoomLbl.textContent = `${Math.round(camera.zoom * 100)}%`;
        redraw();
    };

    const clientToLogical = (e) => {
        const cr = canvas.getBoundingClientRect();
        return {
            x: (e.clientX - cr.left - camera.panX) / camera.zoom,
            y: (e.clientY - cr.top - camera.panY) / camera.zoom,
        };
    };

    // Умная магнитная привязка: 1) вершины, 2) середины сторон, 3) сетка 20px (0.5 ед.)
    const computeSnap = (raw, optsSnap = {}) => {
        const excludePtIds = optsSnap.excludePtIds || new Set();
        const noSnap = !!optsSnap.noSnap;
        const tol = 12 / camera.zoom;

        if (!optsSnap.gridOnly) {
            for (const p of data.points) {
                if (excludePtIds.has(p.id)) continue;
                if (Math.hypot(p.x - raw.x, p.y - raw.y) <= tol) {
                    return { x: p.x, y: p.y, kind: 'point', pointId: p.id };
                }
            }
            for (const s of data.segments) {
                if (excludePtIds.has(s.p1) || excludePtIds.has(s.p2)) continue;
                const A = getPt(data, s.p1), B = getPt(data, s.p2);
                if (!A || !B) continue;
                const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
                if (Math.hypot(mx - raw.x, my - raw.y) <= tol * 0.85) {
                    return { x: mx, y: my, kind: 'midpoint' };
                }
            }
        }

        if (!noSnap && gridSnapEnabled) {
            const step = 20; // 0.5 единицы (1 клетка)
            return { x: Math.round(raw.x / step) * step, y: Math.round(raw.y / step) * step, kind: 'grid' };
        }
        return { x: raw.x, y: raw.y, kind: 'free' };
    };

    // Shift-выравнивание по 0°/45°/90° от опорной точки
    const applyShiftAngleLock = (origin, pt, shiftKey) => {
        if (!shiftKey || !origin) return pt;
        const dx = pt.x - origin.x, dy = pt.y - origin.y;
        const len = Math.hypot(dx, dy);
        if (len < 2) return pt;
        const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        return { x: origin.x + Math.cos(ang) * len, y: origin.y + Math.sin(ang) * len, kind: 'angle' };
    };

    const hitTestEditor = (lx, ly) => {
        const tolPt = 13 / camera.zoom;
        const tolSeg = 9 / camera.zoom;
        for (let i = data.points.length - 1; i >= 0; i--) {
            const p = data.points[i];
            if (Math.hypot(p.x - lx, p.y - ly) <= tolPt) return { kind: 'point', id: p.id };
        }
        for (let i = data.angles.length - 1; i >= 0; i--) {
            const a = data.angles[i];
            const V = getPt(data, a.vertex), P1 = getPt(data, a.p1), P2 = getPt(data, a.p2);
            if (!V || !P1 || !P2) continue;
            const d = Math.hypot(lx - V.x, ly - V.y);
            if (d > 8 / camera.zoom && d < 36 / camera.zoom) {
                const a1 = Math.atan2(P1.y - V.y, P1.x - V.x);
                const a2 = Math.atan2(P2.y - V.y, P2.x - V.x);
                const am = Math.atan2(ly - V.y, lx - V.x);
                const norm = (x) => ((x % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
                let diff = a2 - a1;
                while (diff <= -Math.PI) diff += Math.PI * 2;
                while (diff > Math.PI) diff -= Math.PI * 2;
                const startA = diff >= 0 ? a1 : a2;
                if (norm(am - startA) <= Math.abs(diff) + 0.16) return { kind: 'angle', id: a.id };
            }
        }
        for (let i = data.segments.length - 1; i >= 0; i--) {
            const s = data.segments[i];
            const A = getPt(data, s.p1), B = getPt(data, s.p2);
            if (!A || !B) continue;
            const abx = B.x - A.x, aby = B.y - A.y, l2 = abx * abx + aby * aby;
            if (l2 < 1) continue;
            const t = Math.max(0, Math.min(1, ((lx - A.x) * abx + (ly - A.y) * aby) / l2));
            if (Math.hypot(lx - (A.x + t * abx), ly - (A.y + t * aby)) <= tolSeg) return { kind: 'segment', id: s.id };
        }
        for (let i = data.circles.length - 1; i >= 0; i--) {
            const c = data.circles[i];
            const O = getPt(data, c.center);
            if (!O) continue;
            if (Math.abs(Math.hypot(lx - O.x, ly - O.y) - c.r) <= tolSeg) return { kind: 'circle', id: c.id };
        }
        return null;
    };

    const deleteKeys = (keysToDelete) => {
        const list = Array.from(keysToDelete);
        if (list.length === 0) return;
        pushUndo();
        const delPts = new Set();
        const delSegs = new Set();
        const delAngs = new Set();
        const delCircs = new Set();
        const delGroups = new Set();

        for (const k of list) {
            const { kind, id } = parseSelKey(k);
            if (kind === 'point') {
                const p = getPt(data, id);
                if (p?.groupId) delGroups.add(p.groupId);
                else delPts.add(id);
            } else if (kind === 'segment') {
                const s = data.segments.find(x => x.id === id);
                if (s?.groupId) delGroups.add(s.groupId);
                else delSegs.add(id);
            } else if (kind === 'angle') {
                delAngs.add(id);
            } else if (kind === 'circle') {
                const c = data.circles.find(x => x.id === id);
                if (c?.groupId) delGroups.add(c.groupId);
                else delCircs.add(id);
            }
        }

        delGroups.forEach(gid => removeConstructionById(data, gid));
        data.points = data.points.filter(p => !delPts.has(p.id));
        data.segments = data.segments.filter(s => !delSegs.has(s.id) && !delPts.has(s.p1) && !delPts.has(s.p2));
        data.angles = data.angles.filter(a => !delAngs.has(a.id) && !delPts.has(a.p1) && !delPts.has(a.vertex) && !delPts.has(a.p2));
        data.circles = data.circles.filter(c => !delCircs.has(c.id) && !delPts.has(c.center) && !delPts.has(c.throughId));

        list.forEach(k => selectedSet.delete(k));
        recomputePlanimetry(data);
        renderSide();
        renderQuickBar();
        redraw();
    };

    // Точное построение отрезка или окружности по введённому числу в HUD!
    const applyNumericDraw = () => {
        const val = parseFloat(String(numHudInput.value).replace(',', '.'));
        if (!Number.isFinite(val) || val <= 0.05 || pendingIds.length !== 1) return;
        const p0 = getPt(data, pendingIds[0]);
        if (!p0) return;

        let dirX = 1, dirY = 0;
        if (pointerLogical) {
            const dx = pointerLogical.x - p0.x, dy = pointerLogical.y - p0.y;
            const d = Math.hypot(dx, dy);
            if (d > 4) { dirX = dx / d; dirY = dy / d; }
        }
        const pxLen = val * UNIT_PX;

        if (activeTool === 'segment') {
            const np = { id: uid('p'), label: nextPointLabel(data.points), x: p0.x + dirX * pxLen, y: p0.y + dirY * pxLen, color: '#1e293b' };
            data.points.push(np);
            const seg = { id: uid('s'), p1: p0.id, p2: np.id, style: 'solid', color: '#1e293b', ticks: 0, label: '' };
            data.segments.push(seg);
            selectedSet.clear();
            selectedSet.add(selKey('segment', seg.id));
            pendingIds = [];
        } else if (activeTool === 'circle') {
            const circ = { id: uid('c'), center: p0.id, r: pxLen, mode: 'fixed', style: 'solid', color: '#4f46e5' };
            data.circles.push(circ);
            selectedSet.clear();
            selectedSet.add(selKey('circle', circ.id));
            pendingIds = [];
        }
        updateNumHud();
        updateGuide();
        renderSide();
        renderQuickBar();
        redraw();
    };

    const updateNumHud = () => {
        if ((activeTool === 'segment' || activeTool === 'circle') && pendingIds.length === 1) {
            numHud.style.display = 'flex';
            numHudLbl.textContent = activeTool === 'segment' ? 'Точная длина:' : 'Точный радиус R:';
            if (pointerLogical) {
                const p0 = getPt(data, pendingIds[0]);
                if (p0 && document.activeElement !== numHudInput) {
                    numHudInput.value = fmtNum(Math.max(0.5, dist(p0, pointerLogical) / UNIT_PX));
                }
            }
        } else {
            numHud.style.display = 'none';
        }
    };

    numHudApply.addEventListener('click', applyNumericDraw);
    numHudInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); applyNumericDraw(); }
        if (e.key === 'Escape') { pendingIds = []; updateNumHud(); updateGuide(); redraw(); }
    });

    const setActiveTool = (tool) => {
        activeTool = tool;
        pendingIds = [];
        overlay.querySelectorAll('[data-ptool]').forEach(b => b.classList.toggle('active', b.dataset.ptool === tool));
        canvas.style.cursor = tool === 'select' ? 'default' : 'crosshair';
        updateNumHud();
        updateGuide();
        redraw();
    };

    const setActiveTab = (tab) => {
        activeTab = tab;
        overlay.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
        renderSide();
    };

    const updateGuide = () => {
        if (activeTool === 'select') {
            guideEl.innerHTML = '<span>Тяните вершину/сторону или <b>обведите рамкой</b> несколько линий • <b>Del</b> — удалить • Колёсико — масштаб</span>';
        } else if (activeTool === 'point') {
            guideEl.innerHTML = '<span><b>+ Точка:</b> кликните на сетку, чтобы поставить вершину</span>';
        } else if (activeTool === 'segment') {
            guideEl.innerHTML = pendingIds.length === 0
                ? '<span><b>╱ Отрезок (1/2):</b> кликните начало отрезка (Shift — ровные 0°/45°/90°)</span>'
                : '<span><b>╱ Отрезок (2/2):</b> кликните конец или введите точную длину в поле ниже + Enter</span><button type="button" class="lt-mini-btn" data-cancel-p>Отмена</button>';
        } else if (activeTool === 'circle') {
            guideEl.innerHTML = pendingIds.length === 0
                ? '<span><b>◯ Окружность (1/2):</b> кликните центр окружности</span>'
                : '<span><b>◯ Окружность (2/2):</b> кликните точку радиуса или введите точный радиус R + Enter</span><button type="button" class="lt-mini-btn" data-cancel-p>Отмена</button>';
        } else if (activeTool === 'angle') {
            const msg = [
                '<b>∠ Угол (1/3):</b> кликните точку на первой стороне угла',
                '<b>∠ Угол (2/3):</b> кликните по ВЕРШИНЕ угла',
                '<b>∠ Угол (3/3):</b> кликните точку на второй стороне угла',
            ][Math.min(2, pendingIds.length)];
            guideEl.innerHTML = `<span>${msg}</span>${pendingIds.length ? '<button type="button" class="lt-mini-btn" data-cancel-p>Отмена</button>' : ''}`;
        } else if (activeTool === 'erase') {
            guideEl.innerHTML = '<span><b>🗑 Ластик:</b> кликайте или проведите зажатой мышкой по лишним линиям, углам или точкам</span>';
        }
        guideEl.querySelector('[data-cancel-p]')?.addEventListener('click', () => {
            pendingIds = [];
            updateNumHud();
            updateGuide();
            redraw();
        });
    };

    // Нижняя быстрая панель выделенного элемента ИЛИ группы элементов!
    const renderQuickBar = () => {
        if (selectedSet.size === 0) {
            quickbarEl.innerHTML = `<span class="lt-muted-hint">Выделите элемент кликом или обведите рамкой несколько линий, чтобы переместить, задать длину/штрихи или удалить (Del)</span>`;
            return;
        }

        // Групповое выделение (>1 элемента)
        if (selectedSet.size > 1) {
            const selSegs = Array.from(selectedSet).map(parseSelKey).filter(x => x.kind === 'segment').map(x => data.segments.find(s => s.id === x.id)).filter(Boolean);
            quickbarEl.innerHTML = `
                <b>Выбрано элементов: ${selectedSet.size}</b>
                <span class="lt-muted-hint">Тяните любой элемент, чтобы перенести группу целиком</span>
                ${selSegs.length ? `
                    <div class="lt-btn-group">
                        <button type="button" class="lt-mini-btn" data-grp-ticks="0">Снять штрихи</button>
                        <button type="button" class="lt-mini-btn" data-grp-ticks="1">|</button>
                        <button type="button" class="lt-mini-btn" data-grp-ticks="2">||</button>
                    </div>
                ` : ''}
                <button type="button" class="lt-mini-btn is-danger" data-qdel>Удалить выбранное (${selectedSet.size})</button>
            `;
            quickbarEl.querySelectorAll('[data-grp-ticks]').forEach(b => b.addEventListener('click', () => {
                pushUndo();
                const t = Number(b.dataset.grpTicks);
                selSegs.forEach(s => { delete s.halfTicks; s.ticks = t; });
                renderSide();
                redraw();
            }));
            quickbarEl.querySelector('[data-qdel]').addEventListener('click', () => deleteKeys(selectedSet));
            return;
        }

        // Одиночный выбранный элемент — с точным числовым вводом длины / радиуса!
        const single = parseSelKey(Array.from(selectedSet)[0]);
        const colorDots = (cur) => PRESET_COLORS.map(c =>
            `<button type="button" class="lt-plan-cdot ${cur === c ? 'active' : ''}" data-qcol="${c}" style="background:${c};"></button>`
        ).join('');

        if (single.kind === 'segment') {
            const s = data.segments.find(x => x.id === single.id);
            if (!s) { selectedSet.clear(); renderQuickBar(); return; }
            const A = getPt(data, s.p1), B = getPt(data, s.p2);
            const curLen = (A && B) ? fmtNum(dist(A, B) / UNIT_PX) : '';
            const curTicks = s.halfTicks ? s.halfTicks.ticks : (s.ticks || 0);
            const canResize = A && B && (!A.derived || !B.derived);

            quickbarEl.innerHTML = `
                <b>${esc(A?.label)}${esc(B?.label)}</b>
                ${canResize ? `<label class="lt-plan-qnum">Длина: <input type="number" step="0.5" min="0.5" max="40" data-qlen value="${curLen}"></label>` : ''}
                <input type="text" class="lt-tpl-input lt-plan-qinput" data-qprop="label" value="${esc(s.label)}" placeholder="Подпись">
                <div class="lt-btn-group">
                    <button type="button" class="lt-mini-btn ${curTicks === 0 ? 'active' : ''}" data-qticks="0">Нет</button>
                    <button type="button" class="lt-mini-btn ${curTicks === 1 ? 'active' : ''}" data-qticks="1">|</button>
                    <button type="button" class="lt-mini-btn ${curTicks === 2 ? 'active' : ''}" data-qticks="2">||</button>
                    <button type="button" class="lt-mini-btn ${curTicks === 3 ? 'active' : ''}" data-qticks="3">|||</button>
                </div>
                <button type="button" class="lt-mini-btn ${s.style === 'dashed' ? 'active' : ''}" data-qdash>Пунктир</button>
                <div class="lt-plan-cdots">${colorDots(s.color)}</div>
                <button type="button" class="lt-mini-btn is-danger" data-qdel>Удалить</button>
            `;
            quickbarEl.querySelector('[data-qlen]')?.addEventListener('change', (e) => {
                const v = parseFloat(String(e.target.value).replace(',', '.'));
                if (Number.isFinite(v) && v > 0.1) {
                    pushUndo();
                    setSegmentExactLength(data, s.id, v);
                    renderSide();
                    redraw();
                }
            });
            quickbarEl.querySelector('[data-qprop="label"]').addEventListener('input', (e) => { s.label = e.target.value; renderSide(); redraw(); });
            quickbarEl.querySelectorAll('[data-qticks]').forEach(b => b.addEventListener('click', () => {
                pushUndo();
                const val = Number(b.dataset.qticks);
                delete s.halfTicks;
                s.ticks = val;
                renderQuickBar(); renderSide(); redraw();
            }));
            quickbarEl.querySelector('[data-qdash]').addEventListener('click', () => { pushUndo(); s.style = s.style === 'dashed' ? 'solid' : 'dashed'; renderQuickBar(); redraw(); });
            quickbarEl.querySelectorAll('[data-qcol]').forEach(b => b.addEventListener('click', () => { pushUndo(); s.color = b.dataset.qcol; renderQuickBar(); redraw(); }));
            quickbarEl.querySelector('[data-qdel]').addEventListener('click', () => deleteKeys(selectedSet));
        } else if (single.kind === 'circle') {
            const c = data.circles.find(x => x.id === single.id);
            if (!c) { selectedSet.clear(); renderQuickBar(); return; }
            quickbarEl.innerHTML = `
                <b>Окружность</b>
                <label class="lt-plan-qnum">Радиус R: <input type="number" step="0.5" min="0.5" max="25" data-qrad value="${fmtNum(c.r / UNIT_PX)}"></label>
                <button type="button" class="lt-mini-btn ${c.style === 'dashed' ? 'active' : ''}" data-qdash>Пунктир</button>
                <div class="lt-plan-cdots">${colorDots(c.color)}</div>
                <button type="button" class="lt-mini-btn is-danger" data-qdel>Удалить</button>
            `;
            quickbarEl.querySelector('[data-qrad]').addEventListener('change', (e) => {
                const v = parseFloat(String(e.target.value).replace(',', '.'));
                if (Number.isFinite(v) && v > 0.1) {
                    pushUndo();
                    setCircleExactRadius(data, c.id, v);
                    renderSide();
                    redraw();
                }
            });
            quickbarEl.querySelector('[data-qdash]').addEventListener('click', () => { pushUndo(); c.style = c.style === 'dashed' ? 'solid' : 'dashed'; renderQuickBar(); redraw(); });
            quickbarEl.querySelectorAll('[data-qcol]').forEach(b => b.addEventListener('click', () => { pushUndo(); c.color = b.dataset.qcol; renderQuickBar(); redraw(); }));
            quickbarEl.querySelector('[data-qdel]').addEventListener('click', () => deleteKeys(selectedSet));
        } else if (single.kind === 'angle') {
            const a = data.angles.find(x => x.id === single.id);
            if (!a) { selectedSet.clear(); renderQuickBar(); return; }
            const V = getPt(data, a.vertex);
            const deg = computeAngleDeg(getPt(data, a.p1), V, getPt(data, a.p2));
            quickbarEl.innerHTML = `
                <b>∠${esc(V?.label)}${deg ? ` (${Math.round(deg)}°)` : ''}</b>
                <input type="text" class="lt-tpl-input lt-plan-qinput" data-qprop="label" value="${esc(a.label)}" placeholder="α, 60°">
                <div class="lt-btn-group">
                    <button type="button" class="lt-mini-btn ${!a.rightAngle && (a.arcs || 1) === 1 ? 'active' : ''}" data-qang="1">1</button>
                    <button type="button" class="lt-mini-btn ${!a.rightAngle && a.arcs === 2 ? 'active' : ''}" data-qang="2">2</button>
                    <button type="button" class="lt-mini-btn ${!a.rightAngle && a.arcs === 3 ? 'active' : ''}" data-qang="3">3</button>
                    <button type="button" class="lt-mini-btn ${a.rightAngle ? 'active' : ''}" data-qang="90">90°</button>
                </div>
                <div class="lt-plan-cdots">${colorDots(a.color)}</div>
                <button type="button" class="lt-mini-btn is-danger" data-qdel>Удалить</button>
            `;
            quickbarEl.querySelector('[data-qprop="label"]').addEventListener('input', (e) => { a.label = e.target.value; redraw(); });
            quickbarEl.querySelectorAll('[data-qang]').forEach(b => b.addEventListener('click', () => {
                pushUndo();
                if (b.dataset.qang === '90') a.rightAngle = true;
                else { a.rightAngle = false; a.arcs = Number(b.dataset.qang); }
                renderQuickBar(); renderSide(); redraw();
            }));
            quickbarEl.querySelectorAll('[data-qcol]').forEach(b => b.addEventListener('click', () => { pushUndo(); a.color = b.dataset.qcol; renderQuickBar(); redraw(); }));
            quickbarEl.querySelector('[data-qdel]').addEventListener('click', () => deleteKeys(selectedSet));
        } else if (single.kind === 'point') {
            const p = getPt(data, single.id);
            if (!p) { selectedSet.clear(); renderQuickBar(); return; }
            quickbarEl.innerHTML = `
                <b>Вершина ${esc(p.label)}</b>
                <input type="text" class="lt-tpl-input lt-plan-qinput" style="max-width:74px;" data-qprop="label" value="${esc(p.label)}" maxlength="4">
                <div class="lt-plan-cdots">${colorDots(p.color)}</div>
                <button type="button" class="lt-mini-btn is-danger" data-qdel>Удалить вершину</button>
            `;
            quickbarEl.querySelector('[data-qprop="label"]').addEventListener('input', (e) => { p.label = e.target.value.trim() || p.label; renderSide(); redraw(); });
            quickbarEl.querySelectorAll('[data-qcol]').forEach(b => b.addEventListener('click', () => { pushUndo(); p.color = b.dataset.qcol; renderQuickBar(); redraw(); }));
            quickbarEl.querySelector('[data-qdel]').addEventListener('click', () => deleteKeys(selectedSet));
        }
    };

    // Правая панель (1. Фигура + точные размеры | 2. Линии | 3. Штрихи и вид)
    const renderSide = () => {
        const basePts = (data.points || []).filter(p => !p.derived);

        if (activeTab === 'figures') {
            const curMeta = PLANIMETRY_PRESETS.find(p => p.id === data.presetId) || PLANIMETRY_PRESETS[0];
            const curParams = data.presetParams || {};
            sideBodyEl.innerHTML = `
                <div class="lt-plan-preset-grid">
                    ${PLANIMETRY_PRESETS.map(pr => `
                        <button type="button" class="lt-plan-pcard ${data.presetId === pr.id ? 'active' : ''}" data-preset="${pr.id}">
                            <div class="lt-plan-pcard-ico">${pr.svg}</div>
                            <div class="lt-plan-pcard-name">${pr.name}</div>
                        </button>
                    `).join('')}
                </div>

                ${curMeta.params && curMeta.params.length ? `
                    <div class="lt-plan-sec">
                        <div class="lt-plan-sec-title">Точные размеры (${curMeta.name})</div>
                        <div class="lt-plan-params">
                            ${curMeta.params.map(pm => `
                                <label class="lt-plan-prow">
                                    <span>${pm.label}</span>
                                    <input type="number" step="${pm.step}" min="${pm.min}" max="${pm.max}" data-prm="${pm.key}" value="${curParams[pm.key] ?? pm.def}">
                                </label>
                            `).join('')}
                        </div>
                        <button type="button" class="lt-mini-btn active" data-apply-params style="width:100%;padding:6px;">Применить размеры</button>
                    </div>
                ` : ''}

                <button type="button" class="lt-btn-primary lt-plan-nextbtn" data-goto="constructions">Далее: Высоты, медианы, окружности →</button>
            `;

            sideBodyEl.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
                pushUndo();
                data = buildPlanimetryPreset(b.dataset.preset);
                selectedSet.clear();
                pendingIds = [];
                chosenVertexId = null;
                chosenBaseKey = null;
                renderSide();
                renderQuickBar();
                fitCameraToScene();
            }));

            const rebuildFromParams = () => {
                const nextPrm = {};
                sideBodyEl.querySelectorAll('[data-prm]').forEach(inp => {
                    nextPrm[inp.dataset.prm] = parseFloat(String(inp.value).replace(',', '.'));
                });
                pushUndo();
                const prevShowLen = data.showLengths, prevShowAng = data.showAngles;
                data = buildPlanimetryPreset(curMeta.id, nextPrm);
                data.showLengths = prevShowLen;
                data.showAngles = prevShowAng;
                selectedSet.clear();
                renderSide();
                renderQuickBar();
                fitCameraToScene();
            };
            sideBodyEl.querySelector('[data-apply-params]')?.addEventListener('click', rebuildFromParams);
            sideBodyEl.querySelectorAll('[data-prm]').forEach(inp => inp.addEventListener('keydown', (e) => {
                e.stopPropagation();
                if (e.key === 'Enter') rebuildFromParams();
            }));
            sideBodyEl.querySelector('[data-goto]')?.addEventListener('click', () => setActiveTab('constructions'));
            return;
        }

        if (activeTab === 'constructions') {
            if (!chosenVertexId || !basePts.some(p => p.id === chosenVertexId)) {
                chosenVertexId = basePts[1]?.id || basePts[0]?.id || null;
            }
            const oppSegs = (data.segments || []).filter(s => !s.groupId && s.p1 !== chosenVertexId && s.p2 !== chosenVertexId);
            const fallbackPairs = [];
            if (oppSegs.length === 0 && basePts.length >= 3) {
                const others = basePts.filter(p => p.id !== chosenVertexId);
                if (others.length >= 2) fallbackPairs.push({ p1: others[0].id, p2: others[1].id });
            }
            const baseOptions = oppSegs.length > 0 ? oppSegs : fallbackPairs;
            if (!chosenBaseKey || !baseOptions.some(o => `${o.p1}|${o.p2}` === chosenBaseKey)) {
                chosenBaseKey = baseOptions[0] ? `${baseOptions[0].p1}|${baseOptions[0].p2}` : null;
            }
            const [curBaseA, curBaseB] = chosenBaseKey ? chosenBaseKey.split('|') : [null, null];
            const canBuildLines = !!(chosenVertexId && curBaseA && curBaseB);
            const canBuildTriCircles = basePts.length >= 3;
            const constrList = data.constructions || [];

            sideBodyEl.innerHTML = `
                <div class="lt-plan-sec">
                    <div class="lt-plan-sec-title">1. Из какой вершины строить</div>
                    ${basePts.length >= 3 ? `
                        <div class="lt-plan-pillrow">
                            ${basePts.map(p => `<button type="button" class="lt-mini-btn ${p.id === chosenVertexId ? 'active' : ''}" data-pick-v="${p.id}">${esc(p.label)}</button>`).join('')}
                        </div>
                        ${baseOptions.length > 1 ? `
                            <div class="lt-plan-sec-title" style="margin-top:4px;">На какую сторону</div>
                            <div class="lt-plan-pillrow">
                                ${baseOptions.map(o => {
                                    const k = `${o.p1}|${o.p2}`;
                                    const pA = getPt(data, o.p1), pB = getPt(data, o.p2);
                                    return `<button type="button" class="lt-mini-btn ${k === chosenBaseKey ? 'active' : ''}" data-pick-b="${k}">${esc(pA?.label)}${esc(pB?.label)}</button>`;
                                }).join('')}
                            </div>
                        ` : ''}
                    ` : `<div class="lt-muted-hint">Добавьте хотя бы 3 вершины на холст или выберите фигуру на Шаге 1.</div>`}
                </div>

                <div class="lt-plan-sec">
                    <div class="lt-plan-sec-title">2. Добавить построение</div>
                    <div class="lt-plan-construct-grid">
                        <button type="button" class="lt-mini-btn" data-build="altitude" ${!canBuildLines ? 'disabled' : ''}>+ Высота (90°)</button>
                        <button type="button" class="lt-mini-btn" data-build="median" ${!canBuildLines ? 'disabled' : ''}>+ Медиана</button>
                        <button type="button" class="lt-mini-btn" data-build="bisector" ${!canBuildLines ? 'disabled' : ''}>+ Биссектриса</button>
                        <button type="button" class="lt-mini-btn" data-build="midline" ${!canBuildLines ? 'disabled' : ''}>+ Ср. линия</button>
                        <button type="button" class="lt-mini-btn" data-build="circumcircle" ${!canBuildTriCircles ? 'disabled' : ''}>+ Описанная окр.</button>
                        <button type="button" class="lt-mini-btn" data-build="incircle" ${!canBuildTriCircles ? 'disabled' : ''}>+ Вписанная окр.</button>
                    </div>
                </div>

                <div class="lt-plan-sec">
                    <div class="lt-plan-sec-title">Добавленные построения (${constrList.length})</div>
                    ${constrList.length === 0
                        ? `<div class="lt-muted-hint">Пока ничего не добавлено</div>`
                        : `<div class="lt-plan-list">${constrList.map(g => `
                            <div class="lt-plan-listrow">
                                <span>${esc(g.label)}</span>
                                <button type="button" class="lt-plan-delx" data-del-grp="${g.id}" title="Удалить построение">×</button>
                            </div>
                        `).join('')}</div>`}
                </div>

                <button type="button" class="lt-btn-primary lt-plan-nextbtn" data-goto="list">Далее: Штрихи и подписи →</button>
            `;

            sideBodyEl.querySelectorAll('[data-pick-v]').forEach(b => b.addEventListener('click', () => { chosenVertexId = b.dataset.pickV; chosenBaseKey = null; renderSide(); }));
            sideBodyEl.querySelectorAll('[data-pick-b]').forEach(b => b.addEventListener('click', () => { chosenBaseKey = b.dataset.pickB; renderSide(); }));
            sideBodyEl.querySelectorAll('[data-build]').forEach(b => b.addEventListener('click', () => {
                pushUndo();
                const triIds = basePts.length >= 3 ? [basePts[0].id, basePts[1].id, basePts[2].id] : null;
                addConstructionToData(data, b.dataset.build, chosenVertexId, curBaseA, curBaseB, triIds);
                renderSide();
                if (b.dataset.build === 'circumcircle') fitCameraToScene();
                else redraw();
            }));
            sideBodyEl.querySelectorAll('[data-del-grp]').forEach(b => b.addEventListener('click', () => {
                pushUndo();
                removeConstructionById(data, b.dataset.delGrp);
                selectedSet.clear();
                renderSide();
                renderQuickBar();
                redraw();
            }));
            sideBodyEl.querySelector('[data-goto]')?.addEventListener('click', () => setActiveTab('list'));
            return;
        }

        // Вкладка 3: Штрихи, точные длины, углы и отображение
        const mLines = computePlanimetryMetrics(data);
        sideBodyEl.innerHTML = `
            <div class="lt-plan-sec">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                    <div class="lt-plan-sec-title">Стороны, длины и штрихи</div>
                    <button type="button" class="lt-mini-btn" data-clear-ticks style="font-size:10.5px;padding:2px 7px;">Снять все штрихи</button>
                </div>
                ${(data.segments || []).length === 0 ? `<div class="lt-muted-hint">Нет отрезков</div>` : `
                    <div class="lt-plan-seglist">
                        ${data.segments.map(s => {
                            const A = getPt(data, s.p1), B = getPt(data, s.p2);
                            const curT = s.halfTicks ? s.halfTicks.ticks : (s.ticks || 0);
                            const lenStr = (A && B) ? fmtNum(dist(A, B) / UNIT_PX) : '';
                            return `
                            <div class="lt-plan-segrow">
                                <span class="lt-plan-segname">${esc(A?.label)}${esc(B?.label)}</span>
                                <input type="text" class="lt-plan-segin" data-slabel="${s.id}" value="${esc(s.label)}" placeholder="${lenStr}">
                                <div class="lt-btn-group">
                                    <button type="button" class="lt-plan-tmini ${curT === 0 ? 'active' : ''}" data-st="${s.id}:0" title="Убрать штрихи">✕</button>
                                    <button type="button" class="lt-plan-tmini ${curT === 1 ? 'active' : ''}" data-st="${s.id}:1">|</button>
                                    <button type="button" class="lt-plan-tmini ${curT === 2 ? 'active' : ''}" data-st="${s.id}:2">||</button>
                                    <button type="button" class="lt-plan-tmini ${curT === 3 ? 'active' : ''}" data-st="${s.id}:3">|||</button>
                                </div>
                                <button type="button" class="lt-plan-delx" data-sdel="${s.id}" title="Удалить">×</button>
                            </div>`;
                        }).join('')}
                    </div>
                `}
            </div>

            <div class="lt-plan-sec">
                <div class="lt-plan-sec-title">Углы и 90° (${(data.angles || []).length})</div>
                ${(data.angles || []).length === 0
                    ? `<div class="lt-muted-hint">Нажмите «∠ Угол / 90°» сверху, чтобы отметить угол</div>`
                    : `<div class="lt-plan-seglist">
                        ${data.angles.map(a => {
                            const V = getPt(data, a.vertex);
                            return `
                            <div class="lt-plan-segrow">
                                <span class="lt-plan-segname">∠${esc(V?.label)}</span>
                                <input type="text" class="lt-plan-segin" data-alabel="${a.id}" value="${esc(a.label)}" placeholder="α">
                                <div class="lt-btn-group">
                                    <button type="button" class="lt-plan-tmini ${!a.rightAngle && (a.arcs || 1) === 1 ? 'active' : ''}" data-sa="${a.id}:1">1</button>
                                    <button type="button" class="lt-plan-tmini ${!a.rightAngle && a.arcs === 2 ? 'active' : ''}" data-sa="${a.id}:2">2</button>
                                    <button type="button" class="lt-plan-tmini ${a.rightAngle ? 'active' : ''}" data-sa="${a.id}:90">90°</button>
                                </div>
                                <button type="button" class="lt-plan-delx" data-adel="${a.id}" title="Удалить">×</button>
                            </div>`;
                        }).join('')}
                    </div>`}
            </div>

            <div class="lt-plan-sec">
                <div class="lt-plan-sec-title">Отображение на доске</div>
                <label class="lt-plan-chk"><input type="checkbox" data-opt="showLabels" ${data.showLabels !== false ? 'checked' : ''}> Подписи вершин (A, B, C)</label>
                <label class="lt-plan-chk"><input type="checkbox" data-opt="showLengths" ${data.showLengths ? 'checked' : ''}> Авто-длины сторон</label>
                <label class="lt-plan-chk"><input type="checkbox" data-opt="showAngles" ${data.showAngles ? 'checked' : ''}> Авто-градусы углов</label>
                <label class="lt-plan-chk"><input type="checkbox" data-opt="transparentBg" ${data.transparentBg !== false ? 'checked' : ''}> Прозрачный фон (прямо на клетки)</label>
            </div>

            ${mLines.length ? `
                <div class="lt-plan-sec">
                    <div class="lt-plan-sec-title">Расчёт фигуры</div>
                    ${mLines.map(l => `<div class="lt-plan-mline">${esc(l)}</div>`).join('')}
                </div>
            ` : ''}
        `;

        sideBodyEl.querySelector('[data-clear-ticks]')?.addEventListener('click', () => {
            pushUndo();
            data.segments.forEach(s => { s.ticks = 0; delete s.halfTicks; });
            renderSide(); renderQuickBar(); redraw();
        });
        sideBodyEl.querySelectorAll('[data-slabel]').forEach(inp => inp.addEventListener('input', () => {
            const s = data.segments.find(x => x.id === inp.dataset.slabel);
            if (s) { s.label = inp.value; redraw(); }
        }));
        sideBodyEl.querySelectorAll('[data-st]').forEach(btn => btn.addEventListener('click', () => {
            const [sid, tStr] = btn.dataset.st.split(':');
            const s = data.segments.find(x => x.id === sid);
            if (!s) return;
            pushUndo();
            delete s.halfTicks;
            s.ticks = Number(tStr);
            renderSide(); renderQuickBar(); redraw();
        }));
        sideBodyEl.querySelectorAll('[data-sdel]').forEach(btn => btn.addEventListener('click', () => deleteKeys([selKey('segment', btn.dataset.sdel)])));
        sideBodyEl.querySelectorAll('[data-alabel]').forEach(inp => inp.addEventListener('input', () => {
            const a = data.angles.find(x => x.id === inp.dataset.alabel);
            if (a) { a.label = inp.value; redraw(); }
        }));
        sideBodyEl.querySelectorAll('[data-sa]').forEach(btn => btn.addEventListener('click', () => {
            const [aid, mode] = btn.dataset.sa.split(':');
            const a = data.angles.find(x => x.id === aid);
            if (!a) return;
            pushUndo();
            if (mode === '90') a.rightAngle = true;
            else { a.rightAngle = false; a.arcs = Number(mode); }
            renderSide(); renderQuickBar(); redraw();
        }));
        sideBodyEl.querySelectorAll('[data-adel]').forEach(btn => btn.addEventListener('click', () => deleteKeys([selKey('angle', btn.dataset.adel)])));
        sideBodyEl.querySelectorAll('[data-opt]').forEach(chk => chk.addEventListener('change', () => { data[chk.dataset.opt] = chk.checked; redraw(); }));
    };

    const redraw = () => {
        recomputePlanimetry(data);
        const r = wrap.getBoundingClientRect();
        const cw = Math.max(360, Math.floor(r.width - 16));
        const ch = Math.max(260, Math.floor(r.height - 16));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
        canvas.style.width = `${cw}px`;
        canvas.style.height = `${ch}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const dark = document.body && document.body.classList.contains('dark-theme');
        drawPlanimetryScene(ctx, data, cw, ch, {
            theme: dark ? 'dark' : 'light',
            selectedSet,
            hover,
            isEditor: true,
            camera,
        });

        const toX = (lx) => camera.panX + lx * camera.zoom;
        const toY = (ly) => camera.panY + ly * camera.zoom;

        // Индикатор магнитной привязки (вершина / середина)
        if (snapTarget && (activeTool !== 'select' || interactionMode === 'dragSelection')) {
            ctx.save();
            const sx = toX(snapTarget.x), sy = toY(snapTarget.y);
            if (snapTarget.kind === 'point') {
                ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2);
                ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 2; ctx.stroke();
            } else if (snapTarget.kind === 'midpoint') {
                ctx.translate(sx, sy); ctx.rotate(Math.PI / 4);
                ctx.fillStyle = '#10b981'; ctx.fillRect(-4.5, -4.5, 9, 9);
            }
            ctx.restore();
        }

        // Рамка вокруг группового выделения (можно тянуть группу за любое место внутри!)
        const selBox = getSelectionBBox();
        if (selBox && interactionMode !== 'marquee') {
            const bx = toX(selBox.minX), by = toY(selBox.minY);
            const bw = toX(selBox.maxX) - bx, bh = toY(selBox.maxY) - by;
            ctx.save();
            ctx.fillStyle = 'rgba(99, 102, 241, 0.04)';
            ctx.strokeStyle = 'rgba(79, 70, 229, 0.55)';
            ctx.lineWidth = 1.4;
            ctx.setLineDash([6, 4]);
            ctx.fillRect(bx, by, bw, bh);
            ctx.strokeRect(bx, by, bw, bh);
            ctx.restore();
        }

        // Рамка множественного выделения (Marquee box!)
        if (interactionMode === 'marquee' && marqueeRect) {
            const x = Math.min(toX(marqueeRect.x1), toX(marqueeRect.x2));
            const y = Math.min(toY(marqueeRect.y1), toY(marqueeRect.y2));
            const mw = Math.abs(toX(marqueeRect.x2) - toX(marqueeRect.x1));
            const mh = Math.abs(toY(marqueeRect.y2) - toY(marqueeRect.y1));
            ctx.save();
            ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([5, 4]);
            ctx.fillRect(x, y, mw, mh);
            ctx.strokeRect(x, y, mw, mh);
            ctx.restore();
        }

        // Живое превью с измерением L / R прямо у курсора!
        if (pendingIds.length > 0 && pointerLogical) {
            ctx.save();
            pendingIds.forEach(pid => {
                const p = getPt(data, pid);
                if (!p) return;
                ctx.beginPath(); ctx.arc(toX(p.x), toY(p.y), 9, 0, Math.PI * 2);
                ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 2.2; ctx.setLineDash([4, 3]); ctx.stroke();
            });
            ctx.setLineDash([6, 4]);
            ctx.strokeStyle = '#4f46e5';
            ctx.lineWidth = 2;

            const targetPt = snapTarget || pointerLogical;
            if (activeTool === 'segment' && pendingIds.length === 1) {
                const p0 = getPt(data, pendingIds[0]);
                if (p0) {
                    const x1 = toX(p0.x), y1 = toY(p0.y), x2 = toX(targetPt.x), y2 = toY(targetPt.y);
                    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
                    const lenU = dist(p0, targetPt) / UNIT_PX;
                    const deg = Math.round(((Math.atan2(p0.y - targetPt.y, targetPt.x - p0.x) * 180 / Math.PI) + 360) % 360);
                    const pill = `L = ${fmtNum(lenU)}  •  ${deg}°`;
                    ctx.setLineDash([]);
                    ctx.font = '700 12px Inter, sans-serif';
                    const tw = ctx.measureText(pill).width + 14;
                    const bx = (x1 + x2) / 2 - tw / 2, by = (y1 + y2) / 2 - 26;
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, tw, 22, 8);
                    else ctx.rect(bx, by, tw, 22);
                    ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText(pill, bx + tw / 2, by + 11);
                }
            } else if (activeTool === 'circle' && pendingIds.length === 1) {
                const p0 = getPt(data, pendingIds[0]);
                if (p0) {
                    const radPx = dist(p0, targetPt) * camera.zoom;
                    ctx.beginPath(); ctx.arc(toX(p0.x), toY(p0.y), Math.max(4, radPx), 0, Math.PI * 2); ctx.stroke();
                    const pill = `R = ${fmtNum(dist(p0, targetPt) / UNIT_PX)}`;
                    ctx.setLineDash([]);
                    ctx.font = '700 12px Inter, sans-serif';
                    const tw = ctx.measureText(pill).width + 14;
                    const bx = toX(targetPt.x) + 10, by = toY(targetPt.y) - 24;
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, tw, 22, 8);
                    else ctx.rect(bx, by, tw, 22);
                    ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText(pill, bx + tw / 2, by + 11);
                }
            } else if (activeTool === 'angle') {
                const lastP = getPt(data, pendingIds[pendingIds.length - 1]);
                if (lastP) {
                    ctx.beginPath(); ctx.moveTo(toX(lastP.x), toY(lastP.y)); ctx.lineTo(toX(targetPt.x), toY(targetPt.y)); ctx.stroke();
                }
            }
            ctx.restore();
        }

        summaryEl.textContent = `Вершин: ${data.points.length} • Отрезков: ${data.segments.length} • Окружностей: ${data.circles.length} • Выбрано: ${selectedSet.size}`;
    };

    // Сбор всех базовых (перемещаемых) точек, входящих в текущее выделение
    const collectMovablePointIdsFromSelection = () => {
        const ids = new Set();
        for (const k of selectedSet) {
            const { kind, id } = parseSelKey(k);
            if (kind === 'point') {
                const p = getPt(data, id);
                if (p && !p.derived) ids.add(p.id);
            } else if (kind === 'segment') {
                const s = data.segments.find(x => x.id === id);
                if (s) {
                    const p1 = getPt(data, s.p1), p2 = getPt(data, s.p2);
                    if (p1 && !p1.derived) ids.add(p1.id);
                    if (p2 && !p2.derived) ids.add(p2.id);
                }
            } else if (kind === 'circle') {
                const c = data.circles.find(x => x.id === id);
                if (c) {
                    const o = getPt(data, c.center);
                    if (o && !o.derived) ids.add(o.id);
                    if (c.throughId) {
                        const t = getPt(data, c.throughId);
                        if (t && !t.derived) ids.add(t.id);
                    }
                }
            }
        }
        return ids;
    };

    // Границы группового выделения (чтобы группу можно было хватать и тянуть за любое место внутри рамки!)
    const getSelectionBBox = () => {
        if (selectedSet.size <= 1) return null;
        const ids = collectMovablePointIdsFromSelection();
        if (ids.size === 0) return null;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        ids.forEach(id => {
            const p = getPt(data, id);
            if (!p) return;
            minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
            minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
        });
        if (!Number.isFinite(minX)) return null;
        const pad = 12 / camera.zoom;
        return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
    };

    const ensurePointAt = (raw, shiftKey, altKey, originPt = null) => {
        let sn = computeSnap(raw, { noSnap: altKey });
        if (sn.kind === 'point' && sn.pointId) return getPt(data, sn.pointId);
        if (shiftKey && originPt) sn = applyShiftAngleLock(originPt, sn, true);
        const pt = { id: uid('p'), label: nextPointLabel(data.points), x: sn.x, y: sn.y, color: '#1e293b' };
        data.points.push(pt);
        return pt;
    };

    // Колёсико мыши = плавный зум относительно курсора!
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const cr = canvas.getBoundingClientRect();
        const sx = e.clientX - cr.left, sy = e.clientY - cr.top;
        const wx = (sx - camera.panX) / camera.zoom;
        const wy = (sy - camera.panY) / camera.zoom;
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        camera.zoom = Math.max(0.4, Math.min(2.6, camera.zoom * factor));
        camera.panX = sx - wx * camera.zoom;
        camera.panY = sy - wy * camera.zoom;
        zoomLbl.textContent = `${Math.round(camera.zoom * 100)}%`;
        redraw();
    }, { passive: false });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
        // Средняя или правая кнопка мыши = свободное панорамирование листа!
        if (e.button === 1 || e.button === 2) {
            interactionMode = 'pan';
            panStartClient = { x: e.clientX, y: e.clientY };
            panStartCam = { panX: camera.panX, panY: camera.panY };
            canvas.style.cursor = 'grabbing';
            canvas.setPointerCapture?.(e.pointerId);
            return;
        }
        if (e.button !== 0) return;

        const pos = clientToLogical(e);
        const hit = hitTestEditor(pos.x, pos.y);

        if (activeTool === 'select') {
            const selBox = getSelectionBBox();
            const insideGroupBox = !hit && !e.shiftKey && selBox && pos.x >= selBox.minX && pos.x <= selBox.maxX && pos.y >= selBox.minY && pos.y <= selBox.maxY;

            if (hit || insideGroupBox) {
                if (hit) {
                    const k = selKey(hit.kind, hit.id);
                    if (e.shiftKey) {
                        if (selectedSet.has(k)) selectedSet.delete(k);
                        else selectedSet.add(k);
                    } else if (!selectedSet.has(k)) {
                        selectedSet.clear();
                        selectedSet.add(k);
                    }
                }
                const movIds = collectMovablePointIdsFromSelection();
                if (movIds.size > 0) {
                    interactionMode = 'dragSelection';
                    dragStartLogical = { x: pos.x, y: pos.y };
                    dragOrigPoints = new Map();
                    movIds.forEach(id => {
                        const p = getPt(data, id);
                        if (p) dragOrigPoints.set(id, { x: p.x, y: p.y });
                    });
                    dragSnapshotTaken = false;
                    canvas.style.cursor = 'grabbing';
                    canvas.setPointerCapture?.(e.pointerId);
                }
                renderQuickBar();
                redraw();
            } else {
                // Тянем по пустому месту = РАМКА МНОЖЕСТВЕННОГО ВЫДЕЛЕНИЯ!
                if (!e.shiftKey) selectedSet.clear();
                interactionMode = 'marquee';
                marqueeRect = { x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y };
                canvas.setPointerCapture?.(e.pointerId);
                renderQuickBar();
                redraw();
            }
        } else if (activeTool === 'point') {
            pushUndo();
            const sn = computeSnap(pos, { noSnap: e.altKey });
            const pt = { id: uid('p'), label: nextPointLabel(data.points), x: sn.x, y: sn.y, color: '#1e293b' };
            data.points.push(pt);
            selectedSet.clear(); selectedSet.add(selKey('point', pt.id));
            renderSide(); renderQuickBar(); redraw();
        } else if (activeTool === 'segment') {
            if (pendingIds.length === 0) pushUndo();
            const originPt = pendingIds.length === 1 ? getPt(data, pendingIds[0]) : null;
            const pt = ensurePointAt(pos, e.shiftKey, e.altKey, originPt);
            pendingIds.push(pt.id);
            if (pendingIds.length === 2) {
                if (pendingIds[0] !== pendingIds[1] && !findSegmentBetween(data, pendingIds[0], pendingIds[1])) {
                    const seg = { id: uid('s'), p1: pendingIds[0], p2: pendingIds[1], style: 'solid', color: '#1e293b', ticks: 0, label: '' };
                    data.segments.push(seg);
                    selectedSet.clear(); selectedSet.add(selKey('segment', seg.id));
                }
                pendingIds = [];
                renderSide(); renderQuickBar();
            }
            updateNumHud(); updateGuide(); redraw();
        } else if (activeTool === 'circle') {
            if (pendingIds.length === 0) pushUndo();
            const originPt = pendingIds.length === 1 ? getPt(data, pendingIds[0]) : null;
            const pt = ensurePointAt(pos, e.shiftKey, e.altKey, originPt);
            pendingIds.push(pt.id);
            if (pendingIds.length === 2) {
                const O = getPt(data, pendingIds[0]), T = getPt(data, pendingIds[1]);
                if (O && T && O.id !== T.id) {
                    const circ = { id: uid('c'), center: O.id, r: Math.max(10, dist(O, T)), mode: 'passThrough', throughId: T.id, style: 'solid', color: '#4f46e5' };
                    data.circles.push(circ);
                    selectedSet.clear(); selectedSet.add(selKey('circle', circ.id));
                }
                pendingIds = [];
                renderSide(); renderQuickBar();
            }
            updateNumHud(); updateGuide(); redraw();
        } else if (activeTool === 'angle') {
            if (pendingIds.length === 0) pushUndo();
            const pt = ensurePointAt(pos, false, e.altKey);
            pendingIds.push(pt.id);
            if (pendingIds.length === 3) {
                const [id1, idV, id2] = pendingIds;
                if (id1 !== idV && id2 !== idV && id1 !== id2) {
                    const deg = computeAngleDeg(getPt(data, id1), getPt(data, idV), getPt(data, id2));
                    const isRight = deg !== null && Math.abs(deg - 90) < 4;
                    const ang = { id: uid('a'), p1: id1, vertex: idV, p2: id2, arcs: 1, rightAngle: isRight, color: isRight ? '#4f46e5' : '#d97706', label: '' };
                    data.angles.push(ang);
                    selectedSet.clear(); selectedSet.add(selKey('angle', ang.id));
                }
                pendingIds = [];
                renderSide(); renderQuickBar();
            }
            updateGuide(); redraw();
        } else if (activeTool === 'erase') {
            interactionMode = 'eraseSwipe';
            canvas.setPointerCapture?.(e.pointerId);
            if (hit) deleteKeys([selKey(hit.kind, hit.id)]);
        }
    });

    canvas.addEventListener('pointermove', (e) => {
        if (interactionMode === 'pan' && panStartClient) {
            camera.panX = panStartCam.panX + (e.clientX - panStartClient.x);
            camera.panY = panStartCam.panY + (e.clientY - panStartClient.y);
            redraw();
            return;
        }

        const pos = clientToLogical(e);
        pointerLogical = pos;

        if (interactionMode === 'dragSelection' && dragStartLogical && dragOrigPoints) {
            let dx = pos.x - dragStartLogical.x;
            let dy = pos.y - dragStartLogical.y;
            if (!dragSnapshotTaken && Math.hypot(dx, dy) > 2 / camera.zoom) {
                pushUndo();
                dragSnapshotTaken = true;
            }
            // Если тянем ровно 1 вершину — магнитно привязываем её к сетке/серединам; если группу — шаг сетки
            if (dragOrigPoints.size === 1) {
                const [pid, orig] = Array.from(dragOrigPoints.entries())[0];
                const sn = computeSnap({ x: orig.x + dx, y: orig.y + dy }, { excludePtIds: new Set([pid]), noSnap: e.altKey });
                snapTarget = sn;
                const p = getPt(data, pid);
                if (p) { p.x = sn.x; p.y = sn.y; }
            } else {
                snapTarget = null;
                if (!e.altKey && gridSnapEnabled) {
                    const step = 20;
                    dx = Math.round(dx / step) * step;
                    dy = Math.round(dy / step) * step;
                }
                dragOrigPoints.forEach((orig, pid) => {
                    const p = getPt(data, pid);
                    if (p) { p.x = orig.x + dx; p.y = orig.y + dy; }
                });
            }
            redraw();
            return;
        }

        if (interactionMode === 'marquee' && marqueeRect) {
            marqueeRect.x2 = pos.x;
            marqueeRect.y2 = pos.y;
            redraw();
            return;
        }

        if (interactionMode === 'eraseSwipe') {
            const hit = hitTestEditor(pos.x, pos.y);
            if (hit) deleteKeys([selKey(hit.kind, hit.id)]);
            return;
        }

        // Обычный hover + snap preview
        const originPt = pendingIds.length === 1 ? getPt(data, pendingIds[0]) : null;
        if (activeTool !== 'select' && activeTool !== 'erase') {
            let sn = computeSnap(pos, { noSnap: e.altKey });
            if (e.shiftKey && originPt && sn.kind !== 'point') sn = applyShiftAngleLock(originPt, sn, true);
            snapTarget = sn;
            updateNumHud();
            redraw();
            return;
        }

        snapTarget = null;
        const h = hitTestEditor(pos.x, pos.y);
        const selBox = getSelectionBBox();
        const overGroup = !h && selBox && pos.x >= selBox.minX && pos.x <= selBox.maxX && pos.y >= selBox.minY && pos.y <= selBox.maxY;
        canvas.style.cursor = h ? (h.kind === 'point' ? 'grab' : 'pointer') : (overGroup ? 'move' : 'default');
        if ((h?.id !== hover?.id) || (h?.kind !== hover?.kind)) {
            hover = h;
            redraw();
        }
    });

    const endPointer = () => {
        if (interactionMode === 'marquee' && marqueeRect) {
            const minX = Math.min(marqueeRect.x1, marqueeRect.x2);
            const maxX = Math.max(marqueeRect.x1, marqueeRect.x2);
            const minY = Math.min(marqueeRect.y1, marqueeRect.y2);
            const maxY = Math.max(marqueeRect.y1, marqueeRect.y2);
            if (maxX - minX > 4 / camera.zoom || maxY - minY > 4 / camera.zoom) {
                const inBox = (p) => p && p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY;
                data.points.forEach(p => { if (inBox(p)) selectedSet.add(selKey('point', p.id)); });
                data.segments.forEach(s => {
                    const A = getPt(data, s.p1), B = getPt(data, s.p2);
                    if (A && B && (inBox(A) || inBox(B) || inBox({ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }))) {
                        selectedSet.add(selKey('segment', s.id));
                    }
                });
                data.circles.forEach(c => {
                    const O = getPt(data, c.center);
                    if (O && inBox(O)) selectedSet.add(selKey('circle', c.id));
                });
                data.angles.forEach(a => {
                    const V = getPt(data, a.vertex);
                    if (V && inBox(V)) selectedSet.add(selKey('angle', a.id));
                });
            }
            marqueeRect = null;
            renderQuickBar();
        }
        if (interactionMode === 'dragSelection') {
            renderQuickBar();
            renderSide();
        }
        interactionMode = null;
        dragStartLogical = null;
        dragOrigPoints = null;
        snapTarget = null;
        panStartClient = null;
        canvas.style.cursor = activeTool === 'select' ? 'default' : 'crosshair';
        redraw();
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    // Кнопки тулбара и шапки
    overlay.querySelectorAll('[data-ptool]').forEach(btn => btn.addEventListener('click', () => setActiveTool(btn.dataset.ptool)));
    overlay.querySelectorAll('[data-tab]').forEach(btn => btn.addEventListener('click', () => setActiveTab(btn.dataset.tab)));
    overlay.querySelector('[data-act="grid-snap"]').addEventListener('change', (e) => { gridSnapEnabled = e.target.checked; });
    undoBtn.addEventListener('click', doUndo);
    redoBtn.addEventListener('click', doRedo);
    overlay.querySelector('[data-act="fit"]').addEventListener('click', fitCameraToScene);
    overlay.querySelector('[data-act="zoom-in"]').addEventListener('click', () => {
        camera.zoom = Math.min(2.6, camera.zoom * 1.18);
        zoomLbl.textContent = `${Math.round(camera.zoom * 100)}%`;
        redraw();
    });
    overlay.querySelector('[data-act="zoom-out"]').addEventListener('click', () => {
        camera.zoom = Math.max(0.4, camera.zoom / 1.18);
        zoomLbl.textContent = `${Math.round(camera.zoom * 100)}%`;
        redraw();
    });

    const closeModal = () => {
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', redraw);
        overlay.remove();
        activePlanimetryOverlay = null;
    };

    const onSave = () => {
        recomputePlanimetry(data);
        if (existingLayer) {
            const before = cloneLayersForAction([existingLayer]);
            Object.assign(existingLayer, JSON.parse(JSON.stringify(data)));
            if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(existingLayer, canvasState);
            if (canvasState.saveState) {
                canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([existingLayer]) });
            }
            canvasState.selectedLayers = [existingLayer];
            if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
            if (canvasState.redraw) canvasState.redraw();
            if (canvasState.saveViewState) canvasState.saveViewState();
        } else {
            const vc = center || (() => {
                const dpr = window.devicePixelRatio || 1;
                const vw = (canvasState.canvas?.width || window.innerWidth) / dpr;
                const vh = (canvasState.canvas?.height || window.innerHeight) / dpr;
                return {
                    x: Math.round((vw / 2 - canvasState.panX) / (canvasState.zoom || 1)),
                    y: Math.round((vh / 2 - canvasState.panY) / (canvasState.zoom || 1)),
                };
            })();
            addPlanimetryToBoard(canvasState, data, { x: vc.x, y: vc.y });
        }
        closeModal();
    };

    const onKey = (e) => {
        const tag = (e.target && e.target.tagName) || '';
        const typing = tag === 'INPUT' || tag === 'TEXTAREA';
        if (e.key === 'Escape') {
            if (pendingIds.length > 0) { pendingIds = []; updateNumHud(); updateGuide(); redraw(); }
            else if (selectedSet.size > 0) { selectedSet.clear(); renderQuickBar(); redraw(); }
            else closeModal();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) {
            e.preventDefault();
            if (e.shiftKey) doRedo();
            else doUndo();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing) {
            e.preventDefault();
            doRedo();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !typing) {
            e.preventDefault();
            selectedSet.clear();
            data.points.forEach(p => selectedSet.add(selKey('point', p.id)));
            data.segments.forEach(s => selectedSet.add(selKey('segment', s.id)));
            data.circles.forEach(c => selectedSet.add(selKey('circle', c.id)));
            data.angles.forEach(a => selectedSet.add(selKey('angle', a.id)));
            renderQuickBar();
            redraw();
        } else if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && selectedSet.size > 0) {
            e.preventDefault();
            deleteKeys(selectedSet);
        } else if (!typing && (activeTool === 'segment' || activeTool === 'circle') && pendingIds.length === 1 && /^[0-9.,]$/.test(e.key)) {
            // Начал печатать число прямо во время рисования -> фокус в поле длины/радиуса!
            numHudInput.focus();
            numHudInput.value = '';
        }
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', redraw);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
    overlay.querySelectorAll('[data-act="close"]').forEach(b => b.addEventListener('click', closeModal));
    overlay.querySelector('[data-act="save"]').addEventListener('click', onSave);

    updateGuide();
    renderSide();
    renderQuickBar();
    requestAnimationFrame(fitCameraToScene);
}
// --- END OF FILE js/planimetryLayer.js ---
