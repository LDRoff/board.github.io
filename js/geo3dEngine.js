// --- START OF FILE js/geo3dEngine.js ---
// 3D-движок стереометрии: 15 фигур (многогранники + тела вращения),
// корректная 3D-проекция, видимые/невидимые рёбра, секущие плоскости,
// перетаскивание опорных точек прямо по рёбрам, режим разреза и подписи размеров.

export const SECTION_COLORS = [
    { id: 'blue',   name: 'Синий',      stroke: '#2563eb', fill: 'rgba(59, 130, 246, 0.25)', point: '#1d4ed8' },
    { id: 'red',    name: 'Красный',    stroke: '#dc2626', fill: 'rgba(239, 68, 68, 0.24)',  point: '#b91c1c' },
    { id: 'green',  name: 'Зелёный',    stroke: '#16a34a', fill: 'rgba(34, 197, 94, 0.24)',  point: '#15803d' },
    { id: 'purple', name: 'Фиолетовый', stroke: '#7c3aed', fill: 'rgba(139, 92, 246, 0.24)', point: '#6d28d9' },
    { id: 'amber',  name: 'Оранжевый',  stroke: '#d97706', fill: 'rgba(245, 158, 11, 0.26)', point: '#b45309' },
];

export const GEO3D_SHAPES = [
    // Многогранники
    { id: 'cube',         name: 'Куб',                    short: 'Куб',           group: 'poly',   dims: ['a'] },
    { id: 'box',          name: 'Параллелепипед',         short: 'Параллелеп.',   group: 'poly',   dims: ['a', 'b', 'h'] },
    { id: 'prism3',       name: 'Треуг. призма',          short: 'Призма 3',      group: 'poly',   dims: ['a', 'h'] },
    { id: 'prism5',       name: 'Пятиуг. призма',         short: 'Призма 5',      group: 'poly',   dims: ['a', 'h'] },
    { id: 'prism6',       name: 'Шестиуг. призма',        short: 'Призма 6',      group: 'poly',   dims: ['a', 'h'] },
    { id: 'tetrahedron',  name: 'Тетраэдр',               short: 'Тетраэдр',      group: 'poly',   dims: ['a', 'h'] },
    { id: 'pyramid4',     name: '4-уг. пирамида',         short: 'Пирамида 4',    group: 'poly',   dims: ['a', 'h'] },
    { id: 'pyramid6',     name: '6-уг. пирамида',         short: 'Пирамида 6',    group: 'poly',   dims: ['a', 'h'] },
    { id: 'frustum3',     name: 'Усеч. 3-уг. пирамида',   short: 'Усеч. 3',       group: 'poly',   dims: ['a', 'b', 'h'] },
    { id: 'frustum4',     name: 'Усеч. 4-уг. пирамида',   short: 'Усеч. 4',       group: 'poly',   dims: ['a', 'b', 'h'] },
    { id: 'octahedron',   name: 'Октаэдр',                short: 'Октаэдр',       group: 'poly',   dims: ['a', 'h'] },
    // Тела вращения
    { id: 'cylinder',     name: 'Цилиндр',                short: 'Цилиндр',       group: 'curved', dims: ['r', 'h'] },
    { id: 'cone',         name: 'Конус',                  short: 'Конус',         group: 'curved', dims: ['r', 'h'] },
    { id: 'frustum_cone', name: 'Усеч. конус',            short: 'Усеч. конус',   group: 'curved', dims: ['r', 'r2', 'h'] },
    { id: 'sphere',       name: 'Шар (сфера)',            short: 'Шар',           group: 'curved', dims: ['r'] },
];

const POINT_LABELS = ['P', 'Q', 'R', 'K', 'M', 'N', 'L', 'T', 'E', 'F', 'G', 'H'];
const BASE_LABELS  = ['A', 'B', 'C', 'D', 'E', 'F'];
const TOP_LABELS   = ['A₁', 'B₁', 'C₁', 'D₁', 'E₁', 'F₁'];

// --- Векторная математика ---
export function vSub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
export function vAdd(a, b) { return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }; }
export function vScale(a, s) { return { x: a.x * s, y: a.y * s, z: a.z * s }; }
export function vDot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
export function vCross(a, b) {
    return {
        x: a.y * b.z - a.z * b.y,
        y: a.z * b.x - a.x * b.z,
        z: a.x * b.y - a.y * b.x,
    };
}
export function vLen(a) { return Math.hypot(a.x, a.y, a.z); }
export function vNorm(a) {
    const l = vLen(a);
    return l > 1e-9 ? { x: a.x / l, y: a.y / l, z: a.z / l } : { x: 0, y: 0, z: 1 };
}
export function vDist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }
export function vLerp(a, b, t) {
    return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: a.z + (b.z - a.z) * t,
    };
}

function buildMesh(vertices, rawFaces, opts = {}) {
    if (!opts.isCurved && opts.vertexOffsets && typeof opts.vertexOffsets === 'object') {
        vertices.forEach((v, idx) => {
            const off = opts.vertexOffsets[idx] || opts.vertexOffsets[String(idx)];
            if (!off) return;
            const dx = Number(off.dx) || 0;
            const dy = Number(off.dy) || 0;
            const dz = Number(off.dz) || 0;
            v.x += dx;
            v.y += dy;
            v.z += dz;
        });
    }

    const center = { x: 0, y: 0, z: 0 };
    vertices.forEach(v => { center.x += v.x; center.y += v.y; center.z += v.z; });
    const n = Math.max(1, vertices.length);
    center.x /= n; center.y /= n; center.z /= n;

    const faces = rawFaces.map(indices => {
        const idx = [...indices];
        const v0 = vertices[idx[0]];
        const v1 = vertices[idx[1]];
        const v2 = vertices[idx[2]];
        let normal = vNorm(vCross(vSub(v1, v0), vSub(v2, v0)));
        const fc = idx.reduce((acc, i) => vAdd(acc, vertices[i]), { x: 0, y: 0, z: 0 });
        const faceCenter = vScale(fc, 1 / idx.length);
        if (vDot(normal, vSub(faceCenter, center)) < 0) {
            idx.reverse();
            normal = vScale(normal, -1);
        }
        return { indices: idx, normal, center: faceCenter };
    });

    const edgeMap = new Map();
    const edges = [];
    faces.forEach((face, fi) => {
        const len = face.indices.length;
        for (let i = 0; i < len; i++) {
            const a = face.indices[i];
            const b = face.indices[(i + 1) % len];
            const lo = Math.min(a, b);
            const hi = Math.max(a, b);
            const key = `${lo}_${hi}`;
            if (!edgeMap.has(key)) {
                const la = vertices[lo].label || '';
                const lb = vertices[hi].label || '';
                const edge = {
                    index: edges.length,
                    a: lo,
                    b: hi,
                    label: (la && lb) ? `${la}${lb}` : `e${edges.length + 1}`,
                    faces: [fi],
                };
                edgeMap.set(key, edge);
                edges.push(edge);
            } else {
                edgeMap.get(key).faces.push(fi);
            }
        }
    });

    const auxSegments = opts.auxSegments || [];
    const dimLabels = opts.dimLabels || [];

    // Динамический пересчёт высоты фигуры после смещения любых вершин (vertexOffsets):
    // основание высоты O ВСЕГДА остаётся строгой ортогональной проекцией вершины/верхнего
    // основания на плоскость нижнего основания (высота никогда не наклоняется!).
    if (!opts.isCurved) {
        const computePlaneFromIndices = (idxList) => {
            if (!idxList || idxList.length < 3) return null;
            const pts = idxList.map(i => vertices[i]).filter(Boolean);
            if (pts.length < 3) return null;
            const centroid = { x: 0, y: 0, z: 0 };
            pts.forEach(p => { centroid.x += p.x; centroid.y += p.y; centroid.z += p.z; });
            centroid.x /= pts.length; centroid.y /= pts.length; centroid.z /= pts.length;
            // Нормаль методом Ньюэлла (устойчива для многоугольников с любым числом сторон)
            let nx = 0, ny = 0, nz = 0;
            for (let i = 0; i < pts.length; i++) {
                const a = pts[i], b = pts[(i + 1) % pts.length];
                nx += (a.y - b.y) * (a.z + b.z);
                ny += (a.z - b.z) * (a.x + b.x);
                nz += (a.x - b.x) * (a.y + b.y);
            }
            const nl = Math.hypot(nx, ny, nz);
            if (nl < 1e-7) return null;
            return { point: centroid, normal: { x: nx / nl, y: ny / nl, z: nz / nl } };
        };

        auxSegments.forEach(seg => {
            if (seg.kind !== 'height') return;
            const baseIndices = seg.heightEqIndices
                || (seg.heightBaseFaceIdx !== undefined && faces[seg.heightBaseFaceIdx] ? faces[seg.heightBaseFaceIdx].indices : null);
            const plane = computePlaneFromIndices(baseIndices);
            if (!plane) return;

            let topPt = seg.p2;
            if (seg.heightApexIdx !== undefined && vertices[seg.heightApexIdx]) {
                topPt = vertices[seg.heightApexIdx];
            } else if (seg.heightTopFaceIdx !== undefined && faces[seg.heightTopFaceIdx]) {
                topPt = faces[seg.heightTopFaceIdx].center;
            }
            if (!topPt) return;

            const signedDist = vDot(vSub(topPt, plane.point), plane.normal);
            const footPt = vSub(topPt, vScale(plane.normal, signedDist));

            // Если O совпала с одной из вершин основания (например, S точно над C),
            // не лепим букву O поверх буквы C, но оставляем значок прямого угла.
            const nearVertex = vertices.find(v => v.label && vLen(vSub(v, footPt)) < 0.05);
            seg.p1 = footPt;
            seg.p2 = topPt;
            seg.baseNormal = plane.normal;
            seg.basePoint = plane.point;
            seg.footCoincidesVertex = !!nearVertex;

            if (seg.linkedDimLabel) {
                seg.linkedDimLabel.p1 = footPt;
                seg.linkedDimLabel.p2 = topPt;
            }
        });
    }

    return {
        vertices,
        edges,
        faces,
        auxSegments,
        dimLabels,
        isCurved: !!opts.isCurved,
        curvedMeta: opts.curvedMeta || null,
        center,
    };
}

export function buildSolidGeometry(shape = 'cube', dims = {}, useNumericDims = false, vertexOffsets = null) {
    const createMesh = (v, f, o = {}) => buildMesh(v, f, { ...o, vertexOffsets });
    const a = Math.max(0.5, Number(dims.a) || 4);
    const b = Math.max(0.5, Number(dims.b) || 3);
    const h = Math.max(0.5, Number(dims.h) || 4);
    const r = Math.max(0.4, Number(dims.r) || 2);
    const r2 = Math.max(0.2, Math.min(r * 0.95, Number(dims.r2) || (r * 0.55)));
    const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

    // Нормируем визуальный размер, если числовой режим выключен
    const va = useNumericDims ? a : 2;
    const vb = useNumericDims ? b : (shape === 'box' ? 1.5 : 1.1);
    const vh = useNumericDims ? h : 2.2;
    const vr = useNumericDims ? r : 1.15;
    const vr2 = useNumericDims ? r2 : 0.65;

    if (shape === 'cube' || shape === 'box') {
        const sx = va / 2;
        const sy = (shape === 'cube' ? va : vb) / 2;
        const sz = (shape === 'cube' ? va : vh) / 2;
        const vertices = [
            { label: 'A',  x: -sx, y: -sy, z: -sz },
            { label: 'B',  x:  sx, y: -sy, z: -sz },
            { label: 'C',  x:  sx, y:  sy, z: -sz },
            { label: 'D',  x: -sx, y:  sy, z: -sz },
            { label: 'A₁', x: -sx, y: -sy, z:  sz },
            { label: 'B₁', x:  sx, y: -sy, z:  sz },
            { label: 'C₁', x:  sx, y:  sy, z:  sz },
            { label: 'D₁', x: -sx, y:  sy, z:  sz },
        ];
        const faces = [
            [0, 3, 2, 1], [4, 5, 6, 7],
            [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7],
        ];
        const auxSegments = [
            { kind: 'diagonal', p1: vertices[0], p2: vertices[2] },
            { kind: 'diagonal', p1: vertices[1], p2: vertices[3] },
            { kind: 'diagonal', p1: vertices[0], p2: vertices[6] },
        ];
        const dimLabels = shape === 'cube'
            ? [{ p1: vertices[0], p2: vertices[1], text: fmt(a) }]
            : [
                { p1: vertices[0], p2: vertices[1], text: fmt(a) },
                { p1: vertices[1], p2: vertices[2], text: fmt(b) },
                { p1: vertices[1], p2: vertices[5], text: fmt(h) },
              ];
        return createMesh(vertices, faces, { auxSegments, dimLabels });
    }

    if (shape === 'prism3' || shape === 'prism5' || shape === 'prism6') {
        const sides = shape === 'prism3' ? 3 : (shape === 'prism5' ? 5 : 6);
        const rad = va / (2 * Math.sin(Math.PI / sides));
        const sz = vh / 2;
        const vertices = [];
        const startAngle = sides === 3 ? -Math.PI / 2 - Math.PI / 3 : -Math.PI / 2;
        for (let i = 0; i < sides; i++) {
            const ang = startAngle + (2 * Math.PI * i) / sides;
            vertices.push({ label: BASE_LABELS[i], x: rad * Math.cos(ang), y: rad * Math.sin(ang), z: -sz });
        }
        for (let i = 0; i < sides; i++) {
            const ang = startAngle + (2 * Math.PI * i) / sides;
            vertices.push({ label: TOP_LABELS[i], x: rad * Math.cos(ang), y: rad * Math.sin(ang), z: sz });
        }
        const bottom = [];
        const top = [];
        for (let i = 0; i < sides; i++) { bottom.push(i); top.push(sides + i); }
        const faces = [bottom.reverse(), top];
        for (let i = 0; i < sides; i++) {
            const next = (i + 1) % sides;
            faces.push([i, next, sides + next, sides + i]);
        }
        const auxSegments = [
            { kind: 'height', p1: { x: 0, y: 0, z: -sz }, p2: { x: 0, y: 0, z: sz }, footLabel: 'O', topLabel: 'O₁', heightBaseFaceIdx: 0, heightTopFaceIdx: 1 },
        ];
        if (sides >= 5) auxSegments.push({ kind: 'diagonal', p1: vertices[0], p2: vertices[Math.floor(sides / 2)] });
        const dimLabels = [
            { p1: vertices[0], p2: vertices[1], text: fmt(a) },
            { p1: vertices[1], p2: vertices[sides + 1], text: fmt(h) },
        ];
        return createMesh(vertices, faces, { auxSegments, dimLabels });
    }

    if (shape === 'tetrahedron' || shape === 'pyramid4' || shape === 'pyramid6') {
        const sides = shape === 'tetrahedron' ? 3 : (shape === 'pyramid4' ? 4 : 6);
        const rad = va / (2 * Math.sin(Math.PI / sides));
        const sz = vh / 2;
        const vertices = [];
        const startAngle = sides === 4 ? -Math.PI * 0.75 : (sides === 3 ? -Math.PI / 2 - Math.PI / 3 : -Math.PI / 6);
        for (let i = 0; i < sides; i++) {
            const ang = startAngle + (2 * Math.PI * i) / sides;
            vertices.push({ label: BASE_LABELS[i], x: rad * Math.cos(ang), y: rad * Math.sin(ang), z: -sz });
        }
        const apexIdx = vertices.length;
        vertices.push({ label: 'S', x: 0, y: 0, z: sz });
        const bottom = [];
        for (let i = sides - 1; i >= 0; i--) bottom.push(i);
        const faces = [bottom];
        for (let i = 0; i < sides; i++) faces.push([i, (i + 1) % sides, apexIdx]);

        const hDimLabel = { p1: { x: 0, y: 0, z: -sz }, p2: vertices[apexIdx], text: `h=${fmt(h)}` };
        const auxSegments = [
            { kind: 'height', p1: { x: 0, y: 0, z: -sz }, p2: vertices[apexIdx], footLabel: 'O', heightBaseFaceIdx: 0, heightApexIdx: apexIdx, linkedDimLabel: hDimLabel },
        ];
        if (sides === 4) {
            auxSegments.push({ kind: 'diagonal', p1: vertices[0], p2: vertices[2] });
            auxSegments.push({ kind: 'diagonal', p1: vertices[1], p2: vertices[3] });
        }
        const dimLabels = [
            { p1: vertices[0], p2: vertices[1], text: fmt(a) },
            hDimLabel,
        ];
        return createMesh(vertices, faces, { auxSegments, dimLabels });
    }

    if (shape === 'frustum3' || shape === 'frustum4') {
        const sides = shape === 'frustum3' ? 3 : 4;
        const rBot = va / (2 * Math.sin(Math.PI / sides));
        const topSide = Math.min(va * 0.9, vb);
        const rTop = topSide / (2 * Math.sin(Math.PI / sides));
        const sz = vh / 2;
        const vertices = [];
        const startAngle = sides === 4 ? -Math.PI * 0.75 : -Math.PI / 2 - Math.PI / 3;
        for (let i = 0; i < sides; i++) {
            const ang = startAngle + (2 * Math.PI * i) / sides;
            vertices.push({ label: BASE_LABELS[i], x: rBot * Math.cos(ang), y: rBot * Math.sin(ang), z: -sz });
        }
        for (let i = 0; i < sides; i++) {
            const ang = startAngle + (2 * Math.PI * i) / sides;
            vertices.push({ label: TOP_LABELS[i], x: rTop * Math.cos(ang), y: rTop * Math.sin(ang), z: sz });
        }
        const bottom = [];
        const top = [];
        for (let i = 0; i < sides; i++) { bottom.push(i); top.push(sides + i); }
        const faces = [bottom.reverse(), top];
        for (let i = 0; i < sides; i++) {
            const next = (i + 1) % sides;
            faces.push([i, next, sides + next, sides + i]);
        }
        const auxSegments = [
            { kind: 'height', p1: { x: 0, y: 0, z: -sz }, p2: { x: 0, y: 0, z: sz }, footLabel: 'O', topLabel: 'O₁', heightBaseFaceIdx: 0, heightTopFaceIdx: 1 },
        ];
        const dimLabels = [
            { p1: vertices[0], p2: vertices[1], text: fmt(a) },
            { p1: vertices[sides], p2: vertices[sides + 1], text: fmt(topSide) },
        ];
        return createMesh(vertices, faces, { auxSegments, dimLabels });
    }

    if (shape === 'octahedron') {
        const rad = va / Math.SQRT2;
        const sz = vh / 2;
        const vertices = [
            { label: 'A',  x: -rad, y:  0,   z:  0 },
            { label: 'B',  x:  0,   y: -rad, z:  0 },
            { label: 'C',  x:  rad, y:  0,   z:  0 },
            { label: 'D',  x:  0,   y:  rad, z:  0 },
            { label: 'S',  x:  0,   y:  0,   z:  sz },
            { label: 'S₁', x:  0,   y:  0,   z: -sz },
        ];
        const faces = [
            [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4],
            [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5],
        ];
        const auxSegments = [
            { kind: 'height', p1: vertices[5], p2: vertices[4], heightEqIndices: [0, 1, 2, 3], heightApexIdx: 4, footLabel: 'O' },
            { kind: 'diagonal', p1: vertices[0], p2: vertices[2] },
            { kind: 'diagonal', p1: vertices[1], p2: vertices[3] },
        ];
        const dimLabels = [{ p1: vertices[0], p2: vertices[1], text: fmt(a) }];
        return createMesh(vertices, faces, { auxSegments, dimLabels });
    }

    // --- Тела вращения (аппроксимация 28 сегментов для точных сечений + гладкая отрисовка) ---
    const SEG = 28;
    if (shape === 'cylinder') {
        const sz = vh / 2;
        const vertices = [];
        for (let i = 0; i < SEG; i++) {
            const ang = (2 * Math.PI * i) / SEG;
            vertices.push({ label: '', x: vr * Math.cos(ang), y: vr * Math.sin(ang), z: -sz });
        }
        for (let i = 0; i < SEG; i++) {
            const ang = (2 * Math.PI * i) / SEG;
            vertices.push({ label: '', x: vr * Math.cos(ang), y: vr * Math.sin(ang), z: sz });
        }
        const bot = [], top = [];
        for (let i = 0; i < SEG; i++) { bot.push(i); top.push(SEG + i); }
        const faces = [bot.reverse(), top];
        for (let i = 0; i < SEG; i++) {
            const next = (i + 1) % SEG;
            faces.push([i, next, SEG + next, SEG + i]);
        }
        const auxSegments = [
            { kind: 'height', p1: { x: 0, y: 0, z: -sz }, p2: { x: 0, y: 0, z: sz }, footLabel: 'O', topLabel: 'O₁' },
        ];
        const dimLabels = [
            { p1: { x: 0, y: 0, z: -sz }, p2: { x: vr, y: 0, z: -sz }, text: `R=${fmt(r)}` },
            { p1: { x: vr, y: 0, z: -sz }, p2: { x: vr, y: 0, z: sz }, text: `h=${fmt(h)}` },
        ];
        return createMesh(vertices, faces, {
            auxSegments, dimLabels, isCurved: true,
            curvedMeta: { kind: 'cylinder', r: vr, rTop: vr, zBot: -sz, zTop: sz, seg: SEG },
        });
    }

    if (shape === 'cone') {
        const sz = vh / 2;
        const vertices = [];
        for (let i = 0; i < SEG; i++) {
            const ang = (2 * Math.PI * i) / SEG;
            vertices.push({ label: '', x: vr * Math.cos(ang), y: vr * Math.sin(ang), z: -sz });
        }
        const apexIdx = vertices.length;
        vertices.push({ label: 'S', x: 0, y: 0, z: sz });
        const bot = [];
        for (let i = SEG - 1; i >= 0; i--) bot.push(i);
        const faces = [bot];
        for (let i = 0; i < SEG; i++) faces.push([i, (i + 1) % SEG, apexIdx]);

        const auxSegments = [
            { kind: 'height', p1: { x: 0, y: 0, z: -sz }, p2: vertices[apexIdx], footLabel: 'O' },
        ];
        const dimLabels = [
            { p1: { x: 0, y: 0, z: -sz }, p2: { x: vr, y: 0, z: -sz }, text: `R=${fmt(r)}` },
            { p1: { x: 0, y: 0, z: -sz }, p2: vertices[apexIdx], text: `h=${fmt(h)}` },
        ];
        return createMesh(vertices, faces, {
            auxSegments, dimLabels, isCurved: true,
            curvedMeta: { kind: 'cone', r: vr, rTop: 0, zBot: -sz, zTop: sz, apex: vertices[apexIdx], seg: SEG },
        });
    }

    if (shape === 'frustum_cone') {
        const sz = vh / 2;
        const vertices = [];
        for (let i = 0; i < SEG; i++) {
            const ang = (2 * Math.PI * i) / SEG;
            vertices.push({ label: '', x: vr * Math.cos(ang), y: vr * Math.sin(ang), z: -sz });
        }
        for (let i = 0; i < SEG; i++) {
            const ang = (2 * Math.PI * i) / SEG;
            vertices.push({ label: '', x: vr2 * Math.cos(ang), y: vr2 * Math.sin(ang), z: sz });
        }
        const bot = [], top = [];
        for (let i = 0; i < SEG; i++) { bot.push(i); top.push(SEG + i); }
        const faces = [bot.reverse(), top];
        for (let i = 0; i < SEG; i++) {
            const next = (i + 1) % SEG;
            faces.push([i, next, SEG + next, SEG + i]);
        }
        const auxSegments = [
            { kind: 'height', p1: { x: 0, y: 0, z: -sz }, p2: { x: 0, y: 0, z: sz }, footLabel: 'O', topLabel: 'O₁' },
        ];
        const dimLabels = [
            { p1: { x: 0, y: 0, z: -sz }, p2: { x: vr, y: 0, z: -sz }, text: `R=${fmt(r)}` },
            { p1: { x: 0, y: 0, z: sz }, p2: { x: vr2, y: 0, z: sz }, text: `r=${fmt(r2)}` },
        ];
        return createMesh(vertices, faces, {
            auxSegments, dimLabels, isCurved: true,
            curvedMeta: { kind: 'frustum_cone', r: vr, rTop: vr2, zBot: -sz, zTop: sz, seg: SEG },
        });
    }

    // Шар (сфера) — UV-сетка для точных круговых сечений + гладкий контур
    const RINGS = 10;
    const SLICES = 20;
    const vertices = [{ label: '', x: 0, y: 0, z: vr }]; // северный полюс 0
    for (let ring = 1; ring < RINGS; ring++) {
        const phi = (Math.PI * ring) / RINGS;
        const z = vr * Math.cos(phi);
        const rr = vr * Math.sin(phi);
        for (let s = 0; s < SLICES; s++) {
            const th = (2 * Math.PI * s) / SLICES;
            vertices.push({ label: '', x: rr * Math.cos(th), y: rr * Math.sin(th), z });
        }
    }
    const southIdx = vertices.length;
    vertices.push({ label: '', x: 0, y: 0, z: -vr });

    const faces = [];
    for (let s = 0; s < SLICES; s++) {
        const next = (s + 1) % SLICES;
        faces.push([0, 1 + s, 1 + next]);
    }
    for (let ring = 0; ring < RINGS - 2; ring++) {
        const rowA = 1 + ring * SLICES;
        const rowB = 1 + (ring + 1) * SLICES;
        for (let s = 0; s < SLICES; s++) {
            const next = (s + 1) % SLICES;
            faces.push([rowA + s, rowB + s, rowB + next, rowA + next]);
        }
    }
    const lastRow = 1 + (RINGS - 2) * SLICES;
    for (let s = 0; s < SLICES; s++) {
        const next = (s + 1) % SLICES;
        faces.push([lastRow + s, southIdx, lastRow + next]);
    }

    const auxSegments = [
        { kind: 'height', p1: { x: 0, y: 0, z: 0 }, p2: { x: vr, y: 0, z: 0 }, footLabel: 'O' },
    ];
    const dimLabels = [
        { p1: { x: 0, y: 0, z: 0 }, p2: { x: vr, y: 0, z: 0 }, text: `R=${fmt(r)}` },
    ];
    return createMesh(vertices, faces, {
        auxSegments, dimLabels, isCurved: true,
        curvedMeta: { kind: 'sphere', r: vr },
    });
}

// --- Камера и 3D -> 2D проекция ---
export function worldToCamera(p, yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    const x1 = p.x * cy - p.y * sy;
    const y1 = p.x * sy + p.y * cy;
    const z1 = p.z;

    const x2 = x1;
    const z2 = z1 * cp - y1 * sp;
    const depth = z1 * sp + y1 * cp; // > 0 ближе к зрителю
    return { x: x2, y: z2, z: depth };
}

export function projectPoint(p, cam) {
    const c = worldToCamera(p, cam.yaw, cam.pitch);
    let persp = 1;
    if (cam.perspective) {
        const dist = cam.perspDist || 9.0;
        persp = dist / Math.max(1.5, dist - c.z);
    }
    return {
        sx: cam.cx + c.x * cam.scale * persp,
        sy: cam.cy - c.y * cam.scale * persp,
        depth: c.z,
        persp,
    };
}

export function formatEdgeRatio(t) {
    if (t <= 0.01 || t >= 0.99) return 'вершина';
    const presets = [
        [1 / 2, '1:1'], [1 / 3, '1:2'], [2 / 3, '2:1'],
        [1 / 4, '1:3'], [3 / 4, '3:1'], [1 / 5, '1:4'],
        [2 / 5, '2:3'], [3 / 5, '3:2'], [4 / 5, '4:1'],
    ];
    for (const [val, txt] of presets) {
        if (Math.abs(t - val) < 0.025) return txt;
    }
    return `${Math.round(t * 100)}%`;
}

export function resolveAnchorPoint(mesh, anchor) {
    if (!mesh || !anchor) return null;
    if (typeof anchor.edgeIndex === 'number' && mesh.edges[anchor.edgeIndex]) {
        const e = mesh.edges[anchor.edgeIndex];
        const t = Math.max(0, Math.min(1, Number(anchor.t) || 0));
        return vLerp(mesh.vertices[e.a], mesh.vertices[e.b], t);
    }
    return null;
}

const POLY_NAMES = {
    3: 'Треугольник', 4: 'Четырёхугольник', 5: 'Пятиугольник',
    6: 'Шестиугольник', 7: 'Семиугольник', 8: 'Восьмиугольник',
};

export function computeSection(mesh, sectionDef) {
    if (!mesh || !sectionDef || sectionDef.visible === false) {
        return { valid: false, reason: 'hidden' };
    }

    let normal = null;
    let d = 0;
    let anchorWorldPts = [];

    // Максимальный радиус фигуры для нормализованного смещения [-1..1]
    let maxR = 1;
    mesh.vertices.forEach(v => { maxR = Math.max(maxR, vLen(v)); });

    if (sectionDef.mode === 'plane' || mesh.isCurved) {
        // Интуитивные углы: rot (поворот 0..360), tilt (наклон от горизонтали 0..90), shift (-1..1)
        const tiltDeg = Number.isFinite(Number(sectionDef.tilt)) ? Number(sectionDef.tilt) : 0;
        const rotDeg = Number.isFinite(Number(sectionDef.rot)) ? Number(sectionDef.rot) : 0;
        const tilt = (tiltDeg * Math.PI) / 180;
        const rot = (rotDeg * Math.PI) / 180;
        normal = vNorm({
            x: Math.sin(tilt) * Math.cos(rot),
            y: Math.sin(tilt) * Math.sin(rot),
            z: Math.cos(tilt),
        });
        const shift = Number.isFinite(Number(sectionDef.shift)) ? Number(sectionDef.shift) : 0;
        d = shift * maxR * 0.92;
    } else {
        const anchors = sectionDef.points || [];
        anchorWorldPts = anchors.map(a => resolveAnchorPoint(mesh, a)).filter(Boolean);
        if (anchorWorldPts.length < 3) {
            return { valid: false, reason: 'need-points', anchorWorldPts };
        }
        const cross = vCross(vSub(anchorWorldPts[1], anchorWorldPts[0]), vSub(anchorWorldPts[2], anchorWorldPts[0]));
        if (vLen(cross) < 1e-5) {
            return { valid: false, reason: 'collinear', anchorWorldPts };
        }
        normal = vNorm(cross);
        d = vDot(normal, anchorWorldPts[0]);
    }

    const EPS = 1e-4 * maxR;
    const rawHits = [];

    mesh.edges.forEach((edge) => {
        const va = mesh.vertices[edge.a];
        const vb = mesh.vertices[edge.b];
        const da = vDot(normal, va) - d;
        const db = vDot(normal, vb) - d;

        if (Math.abs(da) <= EPS && Math.abs(db) <= EPS) {
            rawHits.push({ pos: { ...va }, isVertex: true, vertexLabel: va.label, edgeLabel: edge.label, t: 0 });
            rawHits.push({ pos: { ...vb }, isVertex: true, vertexLabel: vb.label, edgeLabel: edge.label, t: 1 });
        } else if (Math.abs(da) <= EPS) {
            rawHits.push({ pos: { ...va }, isVertex: true, vertexLabel: va.label, edgeLabel: edge.label, t: 0 });
        } else if (Math.abs(db) <= EPS) {
            rawHits.push({ pos: { ...vb }, isVertex: true, vertexLabel: vb.label, edgeLabel: edge.label, t: 1 });
        } else if (da * db < 0) {
            const t = da / (da - db);
            rawHits.push({ pos: vLerp(va, vb, t), isVertex: false, vertexLabel: null, edgeLabel: edge.label, edgeIndex: edge.index, t });
        }
    });

    const unique = [];
    const dupEps = 1e-3 * maxR;
    for (const hit of rawHits) {
        const existing = unique.find(u => vDist(u.pos, hit.pos) < dupEps);
        if (!existing) {
            unique.push(hit);
        } else if (!existing.isVertex && hit.isVertex) {
            existing.isVertex = true;
            existing.vertexLabel = hit.vertexLabel;
            existing.t = hit.t;
        }
    }

    if (unique.length < 3) {
        return { valid: false, reason: 'no-intersection', normal, d, anchorWorldPts };
    }

    const centroid = vScale(unique.reduce((acc, u) => vAdd(acc, u.pos), { x: 0, y: 0, z: 0 }), 1 / unique.length);
    const refAxis = Math.abs(normal.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
    const uAxis = vNorm(vCross(refAxis, normal));
    const vAxis = vCross(normal, uAxis);

    unique.sort((a, b) => {
        const da = vSub(a.pos, centroid);
        const db = vSub(b.pos, centroid);
        return Math.atan2(vDot(da, vAxis), vDot(da, uAxis)) - Math.atan2(vDot(db, vAxis), vDot(db, uAxis));
    });

    let labelCursor = 0;
    let perimeter = 0;
    let area = 0;
    const points = unique.map((u, idx) => {
        const next = unique[(idx + 1) % unique.length];
        perimeter += vDist(u.pos, next.pos);
        area += 0.5 * vLen(vCross(vSub(u.pos, centroid), vSub(next.pos, centroid)));
        const label = (u.isVertex && u.vertexLabel)
            ? u.vertexLabel
            : POINT_LABELS[labelCursor++ % POINT_LABELS.length];
        return {
            ...u,
            label,
            ratioText: u.isVertex ? 'вершина' : formatEdgeRatio(u.t),
        };
    });

    const colorObj = SECTION_COLORS.find(c => c.id === sectionDef.color) || SECTION_COLORS[0];
    let typeName = POLY_NAMES[points.length] || `${points.length}-угольник`;
    if (mesh.isCurved) {
        if (mesh.curvedMeta?.kind === 'sphere') typeName = 'Круг';
        else if (points.length > 8) typeName = Math.abs(normal.z) > 0.99 ? 'Круг' : 'Эллипс / срез';
    }

    return {
        valid: true,
        normal,
        d,
        centroid,
        points,
        perimeter,
        area,
        typeName,
        color: colorObj,
        anchorWorldPts,
        isCurvedSection: mesh.isCurved && points.length > 8,
    };
}

export function getPresetSection(shape, presetId) {
    const shapeMeta = GEO3D_SHAPES.find(s => s.id === shape);
    const isCurved = shapeMeta?.group === 'curved';

    if (presetId === 'horizontal') {
        return { mode: 'plane', tilt: 0, rot: 0, shift: 0, color: 'blue', visible: true, name: 'Горизонтальное' };
    }
    if (presetId === 'vertical') {
        return { mode: 'plane', tilt: 90, rot: 0, shift: 0, color: 'red', visible: true, name: 'Осевое / вертик.' };
    }
    if (presetId === 'diagonal') {
        return { mode: 'plane', tilt: 45, rot: 35, shift: 0, color: 'purple', visible: true, name: 'Наклонное 45°' };
    }
    if (isCurved) {
        return { mode: 'plane', tilt: 28, rot: 25, shift: 0.1, color: 'blue', visible: true, name: 'Наклонное сечение' };
    }

    const mesh = buildSolidGeometry(shape);
    const findEdge = (la, lb) => {
        const idx = mesh.edges.findIndex(e => {
            const a = mesh.vertices[e.a].label;
            const b = mesh.vertices[e.b].label;
            return (a === la && b === lb) || (a === lb && b === la);
        });
        return idx >= 0 ? idx : 0;
    };

    if (presetId === 'hexagon' && (shape === 'cube' || shape === 'box')) {
        return {
            mode: 'points',
            points: [
                { edgeIndex: findEdge('A', 'B'), t: 0.5 },
                { edgeIndex: findEdge('B', 'C'), t: 0.5 },
                { edgeIndex: findEdge('C', 'C₁'), t: 0.5 },
            ],
            color: 'blue',
            visible: true,
            name: 'Правильный 6-угольник',
        };
    }
    if (presetId === 'corner' && (shape === 'cube' || shape === 'box')) {
        return {
            mode: 'points',
            points: [
                { edgeIndex: findEdge('A', 'B'), t: 0.5 },
                { edgeIndex: findEdge('A', 'D'), t: 0.5 },
                { edgeIndex: findEdge('A', 'A₁'), t: 0.5 },
            ],
            color: 'green',
            visible: true,
            name: 'Угловой треугольник',
        };
    }

    const e0 = 0;
    const e1 = Math.min(1, mesh.edges.length - 1);
    const e2 = Math.min(mesh.edges.length - 1, Math.floor(mesh.edges.length / 2));
    return {
        mode: 'points',
        points: [
            { edgeIndex: e0, t: 0.5 },
            { edgeIndex: e1, t: 0.5 },
            { edgeIndex: e2, t: 0.5 },
        ],
        color: 'blue',
        visible: true,
        name: 'По 3 точкам',
    };
}

// Вспомогательная отрисовка окружности в 3D (для тел вращения)
function drawCircle3d(ctx, cam, z, radius, seg, strokeStyle, hiddenStyle, lineW, showHidden) {
    const pts = [];
    for (let i = 0; i <= seg; i++) {
        const ang = (2 * Math.PI * i) / seg;
        pts.push(projectPoint({ x: radius * Math.cos(ang), y: radius * Math.sin(ang), z }, cam));
    }
    for (let i = 0; i < seg; i++) {
        const p1 = pts[i], p2 = pts[i + 1];
        const avgDepth = (p1.depth + p2.depth) / 2;
        const isFront = avgDepth >= -0.02;
        if (!isFront && !showHidden) continue;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.strokeStyle = isFront ? strokeStyle : hiddenStyle;
        ctx.lineWidth = isFront ? lineW : Math.max(1.1, lineW * 0.78);
        if (!isFront) ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.restore();
    }
}

// 3D-отсечение выпуклого полигона (массива точек {x,y,z}) полупространством (dot(n,p) - d) * sign <= 0
function clipPolygonByPlane(poly, normal, d, sign) {
    if (!poly || poly.length < 3) return [];
    const out = [];
    const eps = 1e-5;
    const evalDist = (p) => (vDot(normal, p) - d) * sign;
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const da = evalDist(a);
        const db = evalDist(b);
        const aIn = da <= eps;
        const bIn = db <= eps;
        if (aIn && bIn) {
            out.push(b);
        } else if (aIn && !bIn) {
            const t = da / (da - db);
            out.push(vLerp(a, b, t));
        } else if (!aIn && bIn) {
            const t = da / (da - db);
            out.push(vLerp(a, b, t));
            out.push(b);
        }
    }
    return out;
}

function clipPolygonByCuts(poly, cuts, skipSecIdx = -1) {
    let cur = poly;
    for (const c of cuts) {
        if (c.secIdx === skipSecIdx) continue;
        cur = clipPolygonByPlane(cur, c.normal, c.d, c.sign);
        if (cur.length < 3) return [];
    }
    return cur;
}

// --- Отрисовка 3D-сцены ---
export function renderGeo3dScene(ctx, width, height, config, opts = {}) {
    const theme = opts.theme || 'light';
    const dark = theme === 'dark';
    const useNum = !!config.useNumericDims;
    const mesh = buildSolidGeometry(config.shape || 'cube', config.dims || {}, useNum, config.vertexOffsets || null);

    const yaw = Number.isFinite(config.yaw) ? config.yaw : -0.62;
    const pitch = Number.isFinite(config.pitch) ? config.pitch : 0.42;
    const zoom = Number.isFinite(config.camZoom) ? config.camZoom : 1;

    let computedMaxR = 1;
    mesh.vertices.forEach(v => { computedMaxR = Math.max(computedMaxR, vLen(v)); });
    const maxR = (Number.isFinite(opts.fixedMaxR) && opts.fixedMaxR > 0.2) ? opts.fixedMaxR : computedMaxR;
    const baseScale = (Math.min(width, height) * 0.34 / maxR) * zoom;
    const cam = {
        cx: width / 2,
        cy: height / 2 + (opts.topOffset || 0),
        scale: baseScale,
        yaw,
        pitch,
        perspective: config.perspective !== false,
        perspDist: maxR * 4.5,
    };

    const projVerts = mesh.vertices.map(v => projectPoint(v, cam));
    const faceFront = mesh.faces.map(f => worldToCamera(f.normal, yaw, pitch).z > 0.01);

    const sections = (config.sections || []).map((sec, idx) => ({
        def: sec,
        idx,
        result: computeSection(mesh, sec),
    }));

    // Собираем все активные плоскости отсечения:
    // каждое сечение может иметь собственный sec.cutMode ('none' | 'above' | 'below').
    // Для обратной совместимости со старыми слоями: если ни у одного сечения cutMode не задан, используем config.cutMode для первого валидного.
    const hasPerSectionCut = sections.some(s => s.def && (s.def.cutMode === 'above' || s.def.cutMode === 'below'));
    const legacyCutMode = (!hasPerSectionCut && config.cutMode && config.cutMode !== 'none') ? config.cutMode : 'none';
    const activeCuts = [];
    sections.forEach((s) => {
        if (!s.result || !s.result.valid || s.def.visible === false) return;
        let cm = s.def.cutMode || 'none';
        if (cm === 'none' && legacyCutMode !== 'none' && activeCuts.length === 0) {
            cm = legacyCutMode;
        }
        if (cm === 'above' || cm === 'below') {
            activeCuts.push({
                secIdx: s.idx,
                normal: s.result.normal,
                d: s.result.d,
                sign: cm === 'below' ? -1 : 1,
            });
        }
    });
    const isCutAway = (p) => activeCuts.some(c => (vDot(c.normal, p) - c.d) * c.sign > 1e-4);

    // --- 1. Оси координат ---
    if (config.showAxes) {
        const axisLen = maxR * 1.25;
        const origin = projectPoint({ x: 0, y: 0, z: 0 }, cam);
        const axes = [
            { to: { x: axisLen, y: 0, z: 0 }, label: 'X', color: '#ef4444' },
            { to: { x: 0, y: axisLen, z: 0 }, label: 'Y', color: '#22c55e' },
            { to: { x: 0, y: 0, z: axisLen }, label: 'Z', color: '#3b82f6' },
        ];
        ctx.save();
        ctx.lineWidth = 1.3;
        ctx.font = '600 12px Inter, Roboto, sans-serif';
        axes.forEach(ax => {
            const p = projectPoint(ax.to, cam);
            ctx.strokeStyle = ax.color;
            ctx.globalAlpha = 0.65;
            ctx.beginPath();
            ctx.moveTo(origin.sx, origin.sy);
            ctx.lineTo(p.sx, p.sy);
            ctx.stroke();
            ctx.globalAlpha = 0.92;
            ctx.fillStyle = ax.color;
            ctx.fillText(ax.label, p.sx + 5, p.sy - 3);
        });
        ctx.restore();
    }

    // --- 2. Заливка граней ---
    const renderMode = config.renderMode || 'glass';
    const edgeStroke = dark ? '#e2e8f0' : '#0f172a';
    const hiddenStroke = dark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(71, 85, 105, 0.42)';
    const ghostStroke = dark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.22)';
    const lineW = Number(config.lineWidth) || 2;

    if (renderMode !== 'wireframe') {
        if (mesh.isCurved && mesh.curvedMeta?.kind === 'sphere') {
            const o = projectPoint({ x: 0, y: 0, z: 0 }, cam);
            const screenR = mesh.curvedMeta.r * cam.scale * o.persp;
            ctx.save();
            const g = ctx.createRadialGradient(
                o.sx - screenR * 0.3, o.sy - screenR * 0.3, screenR * 0.08,
                o.sx, o.sy, screenR
            );
            if (renderMode === 'solid') {
                g.addColorStop(0, dark ? '#93c5fd' : '#eff6ff');
                g.addColorStop(0.55, dark ? '#3b82f6' : '#93c5fd');
                g.addColorStop(1, dark ? '#1e3a8a' : '#3b82f6');
            } else {
                g.addColorStop(0, dark ? 'rgba(147,197,253,0.22)' : 'rgba(59,130,246,0.18)');
                g.addColorStop(1, dark ? 'rgba(30,58,138,0.12)' : 'rgba(59,130,246,0.06)');
            }
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(o.sx, o.sy, screenR, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else {
            const lightDir = vNorm({ x: 0.45, y: -0.55, z: 0.7 });
            const sortedFaces = mesh.faces.map((f, fi) => ({
                f, fi, depth: worldToCamera(f.center, yaw, pitch).z
            })).sort((a, b) => a.depth - b.depth);

            sortedFaces.forEach(({ f, fi }) => {
                const front = faceFront[fi];
                if (renderMode === 'solid' && !front) return;

                const facePoly = f.indices.map(vi => mesh.vertices[vi]);
                const drawPolyFill = (poly3d, alphaScale) => {
                    if (!poly3d || poly3d.length < 3) return;
                    ctx.save();
                    ctx.beginPath();
                    poly3d.forEach((pt, k) => {
                        const pv = projectPoint(pt, cam);
                        if (k === 0) ctx.moveTo(pv.sx, pv.sy);
                        else ctx.lineTo(pv.sx, pv.sy);
                    });
                    ctx.closePath();

                    if (renderMode === 'glass') {
                        const baseAlpha = front ? 0.13 : 0.05;
                        ctx.fillStyle = dark
                            ? `rgba(147, 197, 253, ${baseAlpha * alphaScale})`
                            : `rgba(59, 130, 246, ${baseAlpha * alphaScale})`;
                        ctx.fill();
                    } else {
                        const lit = Math.max(0.28, Math.min(1, 0.46 + 0.54 * vDot(f.normal, lightDir)));
                        const r = dark ? Math.round(52 + lit * 55) : Math.round(190 + lit * 56);
                        const g = dark ? Math.round(74 + lit * 75) : Math.round(215 + lit * 36);
                        const b = dark ? Math.round(115 + lit * 95) : Math.round(244 + lit * 11);
                        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.88 * alphaScale})`;
                        ctx.fill();
                    }
                    ctx.restore();
                };

                if (activeCuts.length === 0) {
                    drawPolyFill(facePoly, 1);
                } else {
                    // Лёгкий «призрак» всей грани + точная обрезанная по всем плоскостям отсечения оставшаяся часть!
                    drawPolyFill(facePoly, 0.08);
                    const keptPoly = clipPolygonByCuts(facePoly, activeCuts);
                    if (keptPoly.length >= 3) {
                        drawPolyFill(keptPoly, 1);
                    }
                }
            });
        }
    }

    // --- 3. Вспомогательные отрезки (высота, диагонали) ---
    if (config.showHeight || config.showDiagonals) {
        ctx.save();
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        mesh.auxSegments.forEach(seg => {
            if (seg.kind === 'height' && !config.showHeight) return;
            if (seg.kind === 'diagonal' && !config.showDiagonals) return;
            const p1 = projectPoint(seg.p1, cam);
            const p2 = projectPoint(seg.p2, cam);
            ctx.strokeStyle = seg.kind === 'height'
                ? (dark ? 'rgba(251, 191, 36, 0.85)' : 'rgba(217, 119, 6, 0.85)')
                : (dark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(100, 116, 139, 0.55)');
            ctx.beginPath();
            ctx.moveTo(p1.sx, p1.sy);
            ctx.lineTo(p2.sx, p2.sy);
            ctx.stroke();

            // Значок прямого угла ┐ в основании высоты O (наглядно показывает перпендикуляр к плоскости)
            if (seg.kind === 'height') {
                const upVec = vSub(seg.p2, seg.p1);
                const hLen = vLen(upVec);
                if (hLen > 0.15) {
                    const uUp = vScale(upVec, 1 / hLen);
                    // Направление вдоль плоскости основания (к центру основания или ортогонально uUp)
                    let baseDir = seg.basePoint ? vSub(seg.basePoint, seg.p1) : { x: 1, y: 0, z: 0 };
                    baseDir = vSub(baseDir, vScale(uUp, vDot(baseDir, uUp)));
                    if (vLen(baseDir) < 1e-4) {
                        const ref = Math.abs(uUp.x) < 0.8 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
                        baseDir = vCross(uUp, ref);
                    }
                    const uBase = vNorm(baseDir);
                    const sq = Math.min(0.24, hLen * 0.16);
                    const c1 = projectPoint(vAdd(seg.p1, vScale(uUp, sq)), cam);
                    const c2 = projectPoint(vAdd(vAdd(seg.p1, vScale(uUp, sq)), vScale(uBase, sq)), cam);
                    const c3 = projectPoint(vAdd(seg.p1, vScale(uBase, sq)), cam);
                    ctx.setLineDash([]);
                    ctx.beginPath();
                    ctx.moveTo(c1.sx, c1.sy);
                    ctx.lineTo(c2.sx, c2.sy);
                    ctx.lineTo(c3.sx, c3.sy);
                    ctx.stroke();
                    ctx.setLineDash([4, 4]);
                }
            }

            if (config.showVertexLabels !== false) {
                ctx.setLineDash([]);
                ctx.fillStyle = dark ? '#fbbf24' : '#b45309';
                ctx.font = '600 12px Inter, Roboto, sans-serif';
                if (seg.footLabel && !seg.footCoincidesVertex) {
                    ctx.beginPath(); ctx.arc(p1.sx, p1.sy, 2.8, 0, Math.PI * 2); ctx.fill();
                    ctx.fillText(seg.footLabel, p1.sx + 6, p1.sy + 12);
                }
                if (seg.topLabel) {
                    ctx.beginPath(); ctx.arc(p2.sx, p2.sy, 2.8, 0, Math.PI * 2); ctx.fill();
                    ctx.fillText(seg.topLabel, p2.sx + 6, p2.sy - 6);
                }
                ctx.setLineDash([4, 4]);
            }
        });
        ctx.restore();
    }

    // --- 4. Контуры и рёбра ---
    if (mesh.isCurved) {
        const cm = mesh.curvedMeta;
        const showHidden = config.showHiddenEdges !== false;
        if (cm.kind === 'sphere') {
            const o = projectPoint({ x: 0, y: 0, z: 0 }, cam);
            const screenR = cm.r * cam.scale * o.persp;
            ctx.save();
            ctx.strokeStyle = edgeStroke;
            ctx.lineWidth = lineW;
            ctx.beginPath();
            ctx.arc(o.sx, o.sy, screenR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            // Экватор
            drawCircle3d(ctx, cam, 0, cm.r, 40, hiddenStroke, hiddenStroke, 1.2, true);
        } else {
            // Нижнее основание
            drawCircle3d(ctx, cam, cm.zBot, cm.r, 40, edgeStroke, hiddenStroke, lineW, showHidden);
            // Верхнее основание
            if (cm.rTop > 0) {
                drawCircle3d(ctx, cam, cm.zTop, cm.rTop, 40, edgeStroke, hiddenStroke, lineW, showHidden);
            }
            // Две крайние образующие силуэта (перпендикулярно направлению взгляда в XY)
            const tangAng1 = -yaw;
            const tangAng2 = -yaw + Math.PI;
            [tangAng1, tangAng2].forEach(ang => {
                const pBot = projectPoint({ x: cm.r * Math.cos(ang), y: cm.r * Math.sin(ang), z: cm.zBot }, cam);
                const pTop = cm.rTop > 0
                    ? projectPoint({ x: cm.rTop * Math.cos(ang), y: cm.rTop * Math.sin(ang), z: cm.zTop }, cam)
                    : projectPoint(cm.apex, cam);
                ctx.save();
                ctx.strokeStyle = edgeStroke;
                ctx.lineWidth = lineW;
                ctx.beginPath();
                ctx.moveTo(pBot.sx, pBot.sy);
                ctx.lineTo(pTop.sx, pTop.sy);
                ctx.stroke();
                ctx.restore();
            });
        }
    } else {
        const drawEdgeSegment = (pa, pb, visible, isGhost) => {
            const p1 = projectPoint(pa, cam);
            const p2 = projectPoint(pb, cam);
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(p1.sx, p1.sy);
            ctx.lineTo(p2.sx, p2.sy);
            if (isGhost) {
                ctx.strokeStyle = ghostStroke;
                ctx.lineWidth = Math.max(1, lineW * 0.65);
                ctx.setLineDash([3, 4]);
            } else if (visible || config.showHiddenEdges === false) {
                ctx.strokeStyle = edgeStroke;
                ctx.lineWidth = lineW;
            } else {
                ctx.strokeStyle = hiddenStroke;
                ctx.lineWidth = Math.max(1.2, lineW * 0.78);
                ctx.setLineDash([6, 5]);
            }
            ctx.stroke();
            ctx.restore();
        };

        mesh.edges.forEach((edge, ei) => {
            const visible = edge.faces.some(fi => faceFront[fi]);
            if (!visible && config.showHiddenEdges === false) return;
            const va = mesh.vertices[edge.a];
            const vb = mesh.vertices[edge.b];

            if (activeCuts.length === 0) {
                drawEdgeSegment(va, vb, visible, false);
            } else {
                // Разбиваем ребро всеми точками пересечения со всеми активными плоскостями отсечения
                const splits = [0, 1];
                for (const c of activeCuts) {
                    const da = (vDot(c.normal, va) - c.d) * c.sign;
                    const db = (vDot(c.normal, vb) - c.d) * c.sign;
                    if ((da > 1e-5 && db < -1e-5) || (da < -1e-5 && db > 1e-5)) {
                        const t = da / (da - db);
                        if (t > 1e-4 && t < 1 - 1e-4) splits.push(t);
                    }
                }
                splits.sort((a, b) => a - b);
                for (let si = 0; si < splits.length - 1; si++) {
                    const t0 = splits[si];
                    const t1 = splits[si + 1];
                    if (t1 - t0 < 1e-4) continue;
                    const pStart = vLerp(va, vb, t0);
                    const pEnd = vLerp(va, vb, t1);
                    const pMid = vLerp(va, vb, (t0 + t1) / 2);
                    drawEdgeSegment(pStart, pEnd, visible, isCutAway(pMid));
                }
            }

            if (opts.hoverEdgeIndex === ei) {
                const p1 = projectPoint(va, cam);
                const p2 = projectPoint(vb, cam);
                ctx.save();
                ctx.strokeStyle = '#3b82f6';
                ctx.lineWidth = lineW + 2.5;
                ctx.globalAlpha = 0.5;
                ctx.beginPath();
                ctx.moveTo(p1.sx, p1.sy);
                ctx.lineTo(p2.sx, p2.sy);
                ctx.stroke();
                ctx.restore();
            }
        });
    }

    // --- 5. Секущие плоскости ---
    const anchorHandles = [];
    sections.forEach(({ def, idx: secIdx, result }) => {
        const colorObj = SECTION_COLORS.find(c => c.id === def.color) || SECTION_COLORS[0];

        if (result.valid) {
            const { points, color, isCurvedSection } = result;
            const rawPoly = points.map(pt => pt.pos);
            // Если другие плоскости включили отсечение — обрезаем по ним и полигон этого сечения!
            const clippedPoly = activeCuts.length > 0 ? clipPolygonByCuts(rawPoly, activeCuts, secIdx) : rawPoly;
            const drawPoly = clippedPoly.length >= 3 ? clippedPoly : [];

            if (activeCuts.length > 0 && clippedPoly.length < rawPoly.length) {
                // Лёгкий контур отсечённой части сечения
                const projRaw = rawPoly.map(pos => projectPoint(pos, cam));
                ctx.save();
                ctx.beginPath();
                projRaw.forEach((p, k) => (k === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
                ctx.closePath();
                ctx.strokeStyle = color.stroke;
                ctx.globalAlpha = 0.22;
                ctx.lineWidth = 1.2;
                ctx.setLineDash([4, 4]);
                ctx.stroke();
                ctx.restore();
            }

            if (drawPoly.length >= 3) {
                const projSec = drawPoly.map(pos => projectPoint(pos, cam));
                ctx.save();
                ctx.beginPath();
                projSec.forEach((p, k) => (k === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
                ctx.closePath();
                ctx.fillStyle = color.fill;
                ctx.fill();
                ctx.strokeStyle = color.stroke;
                ctx.lineWidth = Math.max(2.2, lineW + 0.4);
                ctx.lineJoin = 'round';
                ctx.stroke();
                ctx.restore();
            }

            // Для многогранников показываем точки пересечения и их подписи (приглушая отсечённые другими плоскостями)
            if (!isCurvedSection) {
                ctx.save();
                points.forEach((pt) => {
                    const cutByOther = activeCuts.some(c => c.secIdx !== secIdx && (vDot(c.normal, pt.pos) - c.d) * c.sign > 1e-4);
                    const p = projectPoint(pt.pos, cam);
                    ctx.globalAlpha = cutByOther ? 0.25 : 1;
                    ctx.fillStyle = color.point;
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(p.sx, p.sy, 4.5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    if (config.showSectionLabels !== false && (!pt.isVertex || config.showVertexLabels === false)) {
                        ctx.font = `700 ${config.labelSize || 13}px Inter, Roboto, sans-serif`;
                        const dx = p.sx - cam.cx;
                        const dy = p.sy - cam.cy;
                        const dl = Math.hypot(dx, dy) || 1;
                        const lx = p.sx + (dx / dl) * 14;
                        const ly = p.sy + (dy / dl) * 14;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.strokeStyle = dark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.92)';
                        ctx.lineWidth = 3.5;
                        ctx.strokeText(pt.label, lx, ly);
                        ctx.fillStyle = color.stroke;
                        ctx.fillText(pt.label, lx, ly);
                    }
                });
                ctx.restore();
            }
        }

        // Интерактивные ручки-маркеры опорных точек 1, 2, 3 (работают и при 1–2 поставленных точках!)
        if (opts.interactiveHandles && def.visible !== false && secIdx === opts.activeSectionIdx && def.mode !== 'plane' && !mesh.isCurved) {
            const pts = def.points || [];
            // Если поставлено ровно 2 точки, рисуем пунктирную направляющую между ними
            if (pts.length === 2) {
                const w0 = resolveAnchorPoint(mesh, pts[0]);
                const w1 = resolveAnchorPoint(mesh, pts[1]);
                if (w0 && w1) {
                    const p0 = projectPoint(w0, cam);
                    const p1 = projectPoint(w1, cam);
                    ctx.save();
                    ctx.strokeStyle = colorObj.stroke;
                    ctx.lineWidth = 2;
                    ctx.setLineDash([5, 4]);
                    ctx.beginPath();
                    ctx.moveTo(p0.sx, p0.sy);
                    ctx.lineTo(p1.sx, p1.sy);
                    ctx.stroke();
                    ctx.restore();
                }
            }

            // На активном ребре при перетаскивании опорной точки показываем магнитные метки (вершины, 1/3, 1/2, 2/3)
            const dragAnchor = (opts.draggingAnchorIndex >= 0 && pts[opts.draggingAnchorIndex]) ? pts[opts.draggingAnchorIndex] : null;
            if (dragAnchor && mesh.edges[dragAnchor.edgeIndex]) {
                const edge = mesh.edges[dragAnchor.edgeIndex];
                const va = mesh.vertices[edge.a];
                const vb = mesh.vertices[edge.b];
                ctx.save();
                [0, 1 / 3, 0.5, 2 / 3, 1].forEach(st => {
                    const sp = projectPoint(vLerp(va, vb, st), cam);
                    const isMid = st === 0.5;
                    const isEnd = st === 0 || st === 1;
                    const isMatched = Math.abs((dragAnchor.t ?? 0.5) - st) < 0.005;
                    ctx.beginPath();
                    ctx.arc(sp.sx, sp.sy, isMatched ? 11 : (isMid || isEnd ? 4.5 : 3.4), 0, Math.PI * 2);
                    ctx.fillStyle = isMatched ? 'rgba(6, 182, 212, 0.24)' : 'rgba(6, 182, 212, 0.45)';
                    ctx.fill();
                    if (!isMatched) {
                        ctx.strokeStyle = '#ffffff';
                        ctx.lineWidth = 1.2;
                        ctx.stroke();
                    }
                });
                ctx.restore();
            }

            pts.forEach((anchor, ai) => {
                const pos = resolveAnchorPoint(mesh, anchor);
                if (!pos) return;
                const p = projectPoint(pos, cam);
                anchorHandles.push({ anchorIndex: ai, sx: p.sx, sy: p.sy });
                const isDraggingThis = opts.draggingAnchorIndex === ai;
                ctx.save();
                ctx.fillStyle = isDraggingThis ? '#ffffff' : colorObj.stroke;
                ctx.strokeStyle = isDraggingThis ? colorObj.stroke : '#ffffff';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(p.sx, p.sy, isDraggingThis ? 9 : 7.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                ctx.font = '700 10px Inter, Roboto, sans-serif';
                ctx.fillStyle = isDraggingThis ? colorObj.stroke : '#ffffff';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(ai + 1), p.sx, p.sy + 0.5);

                // При перетаскивании точки показываем плашку: к какому ребру и к какой магнитной доле/вершине она притянулась!
                if (isDraggingThis && mesh.edges[anchor.edgeIndex]) {
                    const edge = mesh.edges[anchor.edgeIndex];
                    const t = Number(anchor.t ?? 0.5);
                    const vA = mesh.vertices[edge.a]?.label || '';
                    const vB = mesh.vertices[edge.b]?.label || '';
                    let snapped = false;
                    let txt = `${edge.label} · ${formatEdgeRatio(t)}`;
                    if (Math.abs(t) < 0.005 && vA) {
                        txt = `🧲 вершина ${vA}`;
                        snapped = true;
                    } else if (Math.abs(t - 1) < 0.005 && vB) {
                        txt = `🧲 вершина ${vB}`;
                        snapped = true;
                    } else if (Math.abs(t - 0.5) < 0.005) {
                        txt = `🧲 ${edge.label} · 1/2 (середина)`;
                        snapped = true;
                    } else if (Math.abs(t - 1 / 3) < 0.005 || Math.abs(t - 2 / 3) < 0.005) {
                        txt = `🧲 ${edge.label} · ${formatEdgeRatio(t)}`;
                        snapped = true;
                    }

                    ctx.font = '700 11px Inter, Roboto, sans-serif';
                    const tw = ctx.measureText(txt).width + 14;
                    const bx = p.sx - tw / 2;
                    const by = p.sy - 32;
                    ctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.94)' : 'rgba(255, 255, 255, 0.96)';
                    ctx.strokeStyle = snapped ? '#06b6d4' : colorObj.stroke;
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, tw, 21, 6);
                    else ctx.rect(bx, by, tw, 21);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = snapped ? (dark ? '#22d3ee' : '#0891b2') : (dark ? '#93c5fd' : colorObj.stroke);
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(txt, p.sx, by + 11);
                }
                ctx.restore();
            });
        }
    });

    // --- 5b. Превью точки на ребре при наведении в режиме постановки точек ---
    if (opts.hoverPick && !mesh.isCurved) {
        const hp = opts.hoverPick;
        const edge = mesh.edges[hp.edgeIndex];
        if (edge) {
            const va = mesh.vertices[edge.a];
            const vb = mesh.vertices[edge.b];
            ctx.save();
            [0, 1 / 3, 0.5, 2 / 3, 1].forEach(st => {
                const sp = projectPoint(vLerp(va, vb, st), cam);
                const isMid = st === 0.5;
                const isEnd = st === 0 || st === 1;
                ctx.beginPath();
                ctx.arc(sp.sx, sp.sy, isMid || isEnd ? 4.2 : 3.2, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(6, 182, 212, 0.45)';
                ctx.fill();
            });
            ctx.restore();
        }

        const wPos = resolveAnchorPoint(mesh, hp);
        if (wPos) {
            const sp = projectPoint(wPos, cam);
            const t = Number(hp.t ?? 0.5);
            const vA = edge ? (mesh.vertices[edge.a]?.label || '') : '';
            const vB = edge ? (mesh.vertices[edge.b]?.label || '') : '';
            let snapped = false;
            let txt = hp.edgeLabel ? `${hp.edgeLabel} · ${formatEdgeRatio(t)}` : '';
            if (Math.abs(t) < 0.005 && vA) { txt = `🧲 вершина ${vA}`; snapped = true; }
            else if (Math.abs(t - 1) < 0.005 && vB) { txt = `🧲 вершина ${vB}`; snapped = true; }
            else if (Math.abs(t - 0.5) < 0.005 && hp.edgeLabel) { txt = `🧲 ${hp.edgeLabel} · 1/2 (середина)`; snapped = true; }
            else if ((Math.abs(t - 1 / 3) < 0.005 || Math.abs(t - 2 / 3) < 0.005) && hp.edgeLabel) { txt = `🧲 ${hp.edgeLabel} · ${formatEdgeRatio(t)}`; snapped = true; }

            ctx.save();
            ctx.fillStyle = snapped ? 'rgba(6, 182, 212, 0.28)' : 'rgba(59, 130, 246, 0.25)';
            ctx.beginPath();
            ctx.arc(sp.sx, sp.sy, 11, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = snapped ? '#06b6d4' : '#3b82f6';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sp.sx, sp.sy, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (txt) {
                ctx.font = '700 11px Inter, Roboto, sans-serif';
                const tw = ctx.measureText(txt).width + 14;
                const bx = sp.sx - tw / 2;
                const by = sp.sy - 30;
                ctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.94)' : 'rgba(255, 255, 255, 0.96)';
                ctx.strokeStyle = snapped ? '#06b6d4' : '#3b82f6';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, tw, 21, 6);
                else ctx.rect(bx, by, tw, 21);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = snapped ? (dark ? '#22d3ee' : '#0891b2') : (dark ? '#93c5fd' : '#1d4ed8');
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(txt, sp.sx, by + 11);
            }
            ctx.restore();
        }
    }

    // --- 6. Подписи числовых размеров на рёбрах (если включены числовые размеры) ---
    if (useNum && config.showDimLabels !== false && mesh.dimLabels.length > 0) {
        ctx.save();
        ctx.font = '600 11px Inter, Roboto, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        mesh.dimLabels.forEach(dl => {
            const mid = projectPoint(vLerp(dl.p1, dl.p2, 0.5), cam);
            const dx = mid.sx - cam.cx;
            const dy = mid.sy - cam.cy;
            const len = Math.hypot(dx, dy) || 1;
            const lx = mid.sx + (dx / len) * 14;
            const ly = mid.sy + (dy / len) * 14;
            const tw = ctx.measureText(dl.text).width + 10;
            ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.88)' : 'rgba(255, 255, 255, 0.9)';
            ctx.strokeStyle = dark ? 'rgba(148,163,184,0.35)' : 'rgba(148,163,184,0.45)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(lx - tw / 2, ly - 9, tw, 18, 5);
            else ctx.rect(lx - tw / 2, ly - 9, tw, 18);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
            ctx.fillText(dl.text, lx, ly + 0.5);
        });
        ctx.restore();
    }

    // --- 7. Вершины и их названия ---
    const vertexHandles = [];
    const gizmoHandles = [];
    const vertexEditMode = !!opts.vertexEditMode && !mesh.isCurved;
    const selVertIdx = Number.isInteger(opts.selectedVertexIdx) ? opts.selectedVertexIdx : -1;
    const hoverVertIdx = Number.isInteger(opts.hoverVertexIdx) ? opts.hoverVertexIdx : -1;
    const activeAxis = opts.activeGizmoAxis || null;
    const hoverAxis = opts.hoverGizmoAxis || null;

    if (config.showVertexLabels !== false || vertexEditMode) {
        const fontSize = Number(config.labelSize) || 13;
        ctx.save();
        ctx.font = `600 ${fontSize}px Inter, Roboto, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        mesh.vertices.forEach((v, idx) => {
            if (!v.label && !vertexEditMode) return;
            const p = projVerts[idx];
            const cutOut = isCutAway(v);

            if (vertexEditMode) {
                vertexHandles.push({ vertexIndex: idx, sx: p.sx, sy: p.sy, depth: p.depth, label: v.label || `V${idx + 1}` });
                const isSel = idx === selVertIdx;
                const isHov = idx === hoverVertIdx;
                const hasOffset = !!(config.vertexOffsets && (config.vertexOffsets[idx] || config.vertexOffsets[String(idx)]));

                if (isSel || isHov) {
                    ctx.beginPath();
                    ctx.arc(p.sx, p.sy, isSel ? 12 : 9.5, 0, Math.PI * 2);
                    ctx.fillStyle = isSel ? 'rgba(99, 102, 241, 0.25)' : 'rgba(99, 102, 241, 0.16)';
                    ctx.fill();
                }

                ctx.beginPath();
                ctx.arc(p.sx, p.sy, isSel ? 6.5 : (isHov ? 5.5 : 4.8), 0, Math.PI * 2);
                ctx.fillStyle = isSel ? '#4f46e5' : (hasOffset ? '#f59e0b' : (dark ? '#e0e7ff' : '#6366f1'));
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = isSel ? 2.2 : 1.6;
                ctx.stroke();
            } else {
                ctx.fillStyle = cutOut
                    ? (dark ? 'rgba(148,163,184,0.28)' : 'rgba(100,116,139,0.28)')
                    : (dark ? '#f8fafc' : '#1e293b');
                ctx.beginPath();
                ctx.arc(p.sx, p.sy, 3.2, 0, Math.PI * 2);
                ctx.fill();
            }

            if (v.label && config.showVertexLabels !== false) {
                const dx = p.sx - cam.cx;
                const dy = p.sy - cam.cy;
                const dl = Math.hypot(dx, dy) || 1;
                const offsetR = vertexEditMode ? (fontSize + 9) : (fontSize + 4);
                const lx = p.sx + (dx / dl) * offsetR;
                const ly = p.sy + (dy / dl) * offsetR;

                ctx.strokeStyle = dark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.92)';
                ctx.lineWidth = 3.5;
                ctx.strokeText(v.label, lx, ly);
                ctx.fillStyle = (vertexEditMode && idx === selVertIdx)
                    ? (dark ? '#a5b4fc' : '#4338ca')
                    : (cutOut
                        ? (dark ? 'rgba(148,163,184,0.28)' : 'rgba(100,116,139,0.28)')
                        : (dark ? '#f8fafc' : '#1e293b'));
                ctx.fillText(v.label, lx, ly);
            }
        });
        ctx.restore();
    }

    // --- 8. 3D-гизмо перемещения выбранной вершины строго по осям X / Y / Z ---
    if (vertexEditMode && selVertIdx >= 0 && mesh.vertices[selVertIdx]) {
        const vPos = mesh.vertices[selVertIdx];
        const origin = projectPoint(vPos, cam);
        const gizmoWorldLen = Math.max(0.65, maxR * 0.44);
        const axisDefs = [
            { axis: 'x', dir: { x: 1, y: 0, z: 0 }, color: '#ef4444', label: 'X' },
            { axis: 'y', dir: { x: 0, y: 1, z: 0 }, color: '#10b981', label: 'Y' },
            { axis: 'z', dir: { x: 0, y: 0, z: 1 }, color: '#3b82f6', label: 'Z' },
        ];

        // Сначала пунктирная направляющая линия вдоль активной оси перетаскивания
        if (activeAxis) {
            const ad = axisDefs.find(a => a.axis === activeAxis);
            if (ad) {
                const farA = projectPoint(vAdd(vPos, vScale(ad.dir, -maxR * 2.2)), cam);
                const farB = projectPoint(vAdd(vPos, vScale(ad.dir,  maxR * 2.2)), cam);
                ctx.save();
                ctx.strokeStyle = ad.color;
                ctx.globalAlpha = 0.42;
                ctx.lineWidth = 1.4;
                ctx.setLineDash([6, 4]);
                ctx.beginPath();
                ctx.moveTo(farA.sx, farA.sy);
                ctx.lineTo(farB.sx, farB.sy);
                ctx.stroke();
                ctx.restore();
            }
        }

        // Сортируем оси по глубине, чтобы ближняя ось рисовалась поверх
        const preparedAxes = axisDefs.map(ad => {
            const unitTip = projectPoint(vAdd(vPos, ad.dir), cam);
            const tip = projectPoint(vAdd(vPos, vScale(ad.dir, gizmoWorldLen)), cam);
            const vx = tip.sx - origin.sx;
            const vy = tip.sy - origin.sy;
            const screenLen = Math.hypot(vx, vy);
            const ux = screenLen > 1e-3 ? vx / screenLen : 0;
            const uy = screenLen > 1e-3 ? vy / screenLen : 0;
            const pxPerUnit = Math.hypot(unitTip.sx - origin.sx, unitTip.sy - origin.sy);
            return { ...ad, tip, vx, vy, screenLen, ux, uy, pxPerUnit };
        }).sort((a, b) => a.tip.depth - b.tip.depth);

        ctx.save();
        preparedAxes.forEach(a => {
            const isAct = activeAxis === a.axis;
            const isHov = !activeAxis && hoverAxis === a.axis;
            const dimmed = activeAxis && !isAct;

            gizmoHandles.push({
                axis: a.axis,
                x1: origin.sx,
                y1: origin.sy,
                x2: a.tip.sx,
                y2: a.tip.sy,
                ux: a.ux,
                uy: a.uy,
                pxPerUnit: a.pxPerUnit,
                screenLen: a.screenLen,
            });

            if (a.screenLen < 4) return;

            ctx.save();
            ctx.globalAlpha = dimmed ? 0.25 : 1;
            ctx.strokeStyle = a.color;
            ctx.fillStyle = a.color;
            ctx.lineWidth = isAct ? 4 : (isHov ? 3.4 : 2.6);
            ctx.lineCap = 'round';

            // Стержень оси
            ctx.beginPath();
            ctx.moveTo(origin.sx, origin.sy);
            ctx.lineTo(a.tip.sx, a.tip.sy);
            ctx.stroke();

            // Наконечник-стрелка
            const headLen = isAct || isHov ? 11 : 9;
            const headW = isAct || isHov ? 5.5 : 4.5;
            const bx = a.tip.sx - a.ux * headLen;
            const by = a.tip.sy - a.uy * headLen;
            const px = -a.uy * headW;
            const py = a.ux * headW;
            ctx.beginPath();
            ctx.moveTo(a.tip.sx + a.ux * 2, a.tip.sy + a.uy * 2);
            ctx.lineTo(bx + px, by + py);
            ctx.lineTo(bx - px, by - py);
            ctx.closePath();
            ctx.fill();

            // Круглый бейдж с буквой оси (X / Y / Z)
            const badgeX = a.tip.sx + a.ux * 14;
            const badgeY = a.tip.sy + a.uy * 14;
            ctx.beginPath();
            ctx.arc(badgeX, badgeY, isAct || isHov ? 10 : 8.5, 0, Math.PI * 2);
            ctx.fillStyle = a.color;
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            ctx.font = '700 10px Inter, Roboto, sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(a.label, badgeX, badgeY + 0.5);
            ctx.restore();
        });

        // Визуальная магнитная направляющая при примагничивании к вершине / середине / центру
        const snapGuide = opts.snapGuide || null;
        if (snapGuide && snapGuide.targetPos) {
            const tp = projectPoint(snapGuide.targetPos, cam);
            ctx.save();
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 1.8;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(origin.sx, origin.sy);
            ctx.lineTo(tp.sx, tp.sy);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.beginPath();
            ctx.arc(tp.sx, tp.sy, 8.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(6, 182, 212, 0.2)';
            ctx.fill();
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
        }

        // Проверяем: стоит ли выбранная вершина строго НАД/ПОД другой вершиной (совпадение X и Y)
        let alignedOverVertex = null;
        for (let vi = 0; vi < mesh.vertices.length; vi++) {
            if (vi === selVertIdx) continue;
            const ov = mesh.vertices[vi];
            if (Math.hypot(ov.x - vPos.x, ov.y - vPos.y) < 0.025 && Math.abs(ov.z - vPos.z) > 0.05) {
                alignedOverVertex = ov;
                break;
            }
        }
        if (alignedOverVertex) {
            const ovp = projectPoint(alignedOverVertex, cam);
            ctx.save();
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(origin.sx, origin.sy);
            ctx.lineTo(ovp.sx, ovp.sy);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(ovp.sx, ovp.sy, 7.5, 0, Math.PI * 2);
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.restore();
        }

        // Плашка текущего смещения (и подсказки примагничивания) при перетаскивании оси
        if (activeAxis) {
            const off = (config.vertexOffsets && (config.vertexOffsets[selVertIdx] || config.vertexOffsets[String(selVertIdx)])) || {};
            const key = activeAxis === 'x' ? 'dx' : (activeAxis === 'y' ? 'dy' : 'dz');
            const val = Number(off[key]) || 0;
            const sign = val >= 0 ? '+' : '';
            let txt = `Δ${activeAxis.toUpperCase()} = ${sign}${val.toFixed(2)}`;
            if (alignedOverVertex && alignedOverVertex.label) {
                txt = `🧲 над ${alignedOverVertex.label} (${txt})`;
            } else if (snapGuide && snapGuide.label) {
                txt = `🧲 ${activeAxis.toUpperCase()} = ${snapGuide.label}`;
            }
            const ad = axisDefs.find(a => a.axis === activeAxis);
            ctx.font = '700 11px Inter, Roboto, sans-serif';
            const tw = ctx.measureText(txt).width + 14;
            const bx = origin.sx - tw / 2;
            const by = origin.sy - 32;
            ctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.94)' : 'rgba(255, 255, 255, 0.96)';
            ctx.strokeStyle = (snapGuide || alignedOverVertex) ? '#06b6d4' : (ad ? ad.color : '#6366f1');
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, tw, 21, 6);
            else ctx.rect(bx, by, tw, 21);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = (snapGuide || alignedOverVertex) ? (dark ? '#22d3ee' : '#0891b2') : (ad ? ad.color : '#4f46e5');
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(txt, origin.sx, by + 11);
        }
        ctx.restore();
    }

    return { mesh, cam, maxR, projVerts, sections, anchorHandles, vertexHandles, gizmoHandles };
}

// Вычисляет магнитное выравнивание вершины вдоль выбранной оси (к другим вершинам, центру O, исходной позиции и серединам рёбер)
export function computeVertexAxisSnap(baseMesh, currentMesh, vertexIdx, axis, candidateCoord, threshold = 0.22) {
    if (!currentMesh || !currentMesh.vertices || !currentMesh.vertices[vertexIdx]) return null;
    const candidates = [];

    // 1) Все остальные вершины фигуры (высший приоритет — для постановки «точка над точкой» и выравнивания граней!)
    currentMesh.vertices.forEach((v, idx) => {
        if (idx === vertexIdx) return;
        candidates.push({
            val: v[axis],
            label: v.label || `V${idx + 1}`,
            targetPos: { x: v.x, y: v.y, z: v.z },
            priority: 0,
        });
    });

    // 2) Центр O (0, 0, 0)
    candidates.push({
        val: 0,
        label: 'O (центр)',
        targetPos: { x: 0, y: 0, z: 0 },
        priority: 1,
    });

    // 3) Исходное положение самой вершины
    if (baseMesh && baseMesh.vertices && baseMesh.vertices[vertexIdx]) {
        const bv = baseMesh.vertices[vertexIdx];
        candidates.push({
            val: bv[axis],
            label: 'исх.',
            targetPos: { x: bv.x, y: bv.y, z: bv.z },
            priority: 2,
        });
    }

    // 4) Середины рёбер, не прилегающих к перемещаемой вершине
    (currentMesh.edges || []).forEach(e => {
        if (e.a === vertexIdx || e.b === vertexIdx) return;
        const va = currentMesh.vertices[e.a];
        const vb = currentMesh.vertices[e.b];
        if (!va || !vb) return;
        const mid = vLerp(va, vb, 0.5);
        candidates.push({
            val: mid[axis],
            label: `сер. ${e.label}`,
            targetPos: mid,
            priority: 3,
        });
    });

    let best = null;
    let bestScore = Infinity;
    const curV = currentMesh.vertices[vertexIdx];
    const otherAxes = ['x', 'y', 'z'].filter(a => a !== axis);

    for (const c of candidates) {
        const d = Math.abs(candidateCoord - c.val);
        if (d > threshold) continue;
        // При равном расстоянии предпочитаем вершину, с которой уже совпадает хотя бы одна из других осей (эффект «над точкой»!)
        const otherDist = Math.hypot(
            curV[otherAxes[0]] - c.targetPos[otherAxes[0]],
            curV[otherAxes[1]] - c.targetPos[otherAxes[1]]
        );
        const bonus = otherDist < 0.05 ? -threshold * 0.35 : 0;
        const score = d + c.priority * (threshold * 0.12) + bonus;
        if (score < bestScore) {
            bestScore = score;
            best = { snappedVal: c.val, label: c.label, targetPos: c.targetPos, axis };
        }
    }
    return best;
}

export function pickEdgePoint3d(screenX, screenY, mesh, cam, snapThreshold = 22, enableSnap = true) {
    if (!mesh || !cam || mesh.isCurved) return null;
    const projVerts = mesh.vertices.map(v => projectPoint(v, cam));

    let best = null;
    let bestDist = snapThreshold;

    mesh.edges.forEach((edge, ei) => {
        const p1 = projVerts[edge.a];
        const p2 = projVerts[edge.b];
        const dx = p2.sx - p1.sx;
        const dy = p2.sy - p1.sy;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 1) return;

        let t = ((screenX - p1.sx) * dx + (screenY - p1.sy) * dy) / lenSq;
        t = Math.max(0, Math.min(1, t));
        const px = p1.sx + t * dx;
        const py = p1.sy + t * dy;
        const dist = Math.hypot(screenX - px, screenY - py);
        const depth = p1.depth + (p2.depth - p1.depth) * t;

        if (dist < bestDist - 2 || (Math.abs(dist - bestDist) <= 2 && best && depth > best.depth)) {
            if (enableSnap) {
                const snaps = [0, 1 / 3, 0.5, 2 / 3, 1];
                for (const s of snaps) {
                    if (Math.abs(t - s) < 0.065) { t = s; break; }
                }
            }
            bestDist = dist;
            best = { edgeIndex: ei, t, depth, edgeLabel: edge.label };
        }
    });

    return best;
}
// --- END OF FILE js/geo3dEngine.js ---
