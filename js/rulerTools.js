// --- START OF FILE js/rulerTools.js ---
// Геометрия чертёжных инструментов (линейка, транспортир, угольники 45° и 30°/60°):
// размеры, ручки, пивот с примагничиванием к вершинам и умная магнитная стыковка инструментов между собой.
//
// Локальные координаты угольника: прямой угол в точке (0, 0),
// длинный катет идёт по +X, второй катет — по -Y (вверх по экрану).
// Поэтому гипотенуза соединяет P = (A, 0) и Q = (0, -B),
// где A — длинный катет, B — второй катет (для 45–45–90 A = B).

import { PAGE_PX_PER_MM } from './pages.js?v=1.4.19';

// 1 мм в мировых координатах доски (как у листов из pages.js).
export const MM = PAGE_PX_PER_MM;
export const CM = MM * 10;

export const TRIANGLE45 = 'triangle45';
export const TRIANGLE30 = 'triangle30';

// Размер = длинный катет в сантиметрах. Значения совпадают с линейкой.
export const TRIANGLE_SIZES_CM = [5, 8, 10, 12, 15, 20, 25, 30];
export const DEFAULT_TRIANGLE_SIZE = 10 * CM;
export const MIN_TRIANGLE_SIZE = 3 * CM;
export const MAX_TRIANGLE_SIZE = 40 * CM;

export function isTriangleRuler(ruler) {
    return !!ruler && (ruler.type === TRIANGLE45 || ruler.type === TRIANGLE30);
}

export function clampSize(size) {
    const s = Number(size);
    if (!Number.isFinite(s) || s <= 0) return DEFAULT_TRIANGLE_SIZE;
    return Math.max(MIN_TRIANGLE_SIZE, Math.min(MAX_TRIANGLE_SIZE, s));
}

// Начальный размер: берём самый крупный «круглый» размер из списка,
// который ещё помещается на экране (на телефоне это 5 см, на ноутбуке 10 см).
export function pickDefaultSize(maxSize) {
    const limit = Number.isFinite(maxSize) && maxSize > 0 ? maxSize : Infinity;
    let best = TRIANGLE_SIZES_CM[0] * CM;
    for (const cm of TRIANGLE_SIZES_CM) {
        if (cm * CM <= limit) best = cm * CM;
    }
    return clampSize(best);
}

// Углы при вершинах: atP — у конца длинного катета, atQ — у конца короткого.
export function getTriangleAngles(ruler) {
    return (ruler && ruler.type === TRIANGLE30)
        ? { atP: 30, atQ: 60 }
        : { atP: 45, atQ: 45 };
}

export function getTriangleGeometry(ruler) {
    const A = clampSize(ruler && ruler.size);
    const B = (ruler && ruler.type === TRIANGLE30) ? A / Math.sqrt(3) : A;
    const H = Math.hypot(A, B);
    // Центр вписанной окружности — по нему удобно ставить подписи углов.
    const k = (A * B) / (A + B + H);
    return {
        A,
        B,
        H,
        O: { x: 0, y: 0 },
        P: { x: A, y: 0 },
        Q: { x: 0, y: -B },
        M: { x: A / 2, y: -B / 2 },          // середина гипотенузы
        normal: { x: B / H, y: -A / H },     // наружу от гипотенузы
        tangent: { x: -A / H, y: -B / H },   // от P к Q
        incenter: { x: k, y: -k },
    };
}

// Попадание в корпус (локальные координаты).
export function isPointInTriangle(localX, localY, geom) {
    if (localX < 0 || localY > 0) return false;
    return (localX / geom.A) + (-localY / geom.B) <= 1;
}

// Экранные ручки инструмента. scaleFactor = 1 / zoom, как у линейки:
// размеры ручек не зависят от масштаба доски.
export function getTriangleHandles(ruler, scaleFactor) {
    const g = getTriangleGeometry(ruler);
    const sf = scaleFactor;
    const n = g.normal;
    const t = g.tangent;
    return {
        // Изменение размера — от середины гипотенузы наружу.
        resize: {
            x: g.M.x + n.x * 20 * sf,
            y: g.M.y + n.y * 20 * sf,
        },
        // Кнопки — над гипотенузой, как у транспортира над дугой.
        delete: {
            x: g.M.x + n.x * 48 * sf - t.x * 22 * sf,
            y: g.M.y + n.y * 48 * sf - t.y * 22 * sf,
        },
        settings: {
            x: g.M.x + n.x * 48 * sf + t.x * 22 * sf,
            y: g.M.y + n.y * 48 * sf + t.y * 22 * sf,
        },
        // Поворот — за концы катетов, как у линейки за торцы.
        rotateP: { x: g.P.x + 10 * sf, y: g.P.y },
        rotateQ: { x: g.Q.x, y: g.Q.y - 10 * sf },
    };
}

// Подписи углов внутри корпуса: 90°, 45°/45° или 90°, 30°/60°.
export function getTriangleAngleLabels(ruler) {
    const g = getTriangleGeometry(ruler);
    const angles = getTriangleAngles(ruler);
    const inset = (v) => ({
        x: v.x + (g.incenter.x - v.x) * 0.30,
        y: v.y + (g.incenter.y - v.y) * 0.30,
    });
    return [
        { text: '90°', x: inset(g.O).x, y: inset(g.O).y },
        { text: `${angles.atP}°`, x: inset(g.P).x, y: inset(g.P).y },
        { text: `${angles.atQ}°`, x: inset(g.Q).x, y: inset(g.Q).y },
    ];
}

export function getTriangleOutline(ruler) {
    const g = getTriangleGeometry(ruler);
    return [g.O, g.P, g.Q];
}

export function getTriangleEdgesLocal(ruler) {
    const g = getTriangleGeometry(ruler);
    return [
        { ax: g.O.x, ay: g.O.y, bx: g.P.x, by: g.P.y },
        { ax: g.O.x, ay: g.O.y, bx: g.Q.x, by: g.Q.y },
        { ax: g.P.x, ay: g.P.y, bx: g.Q.x, by: g.Q.y },
    ];
}

export function closestPointOnSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lenSq : 0;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return { x: ax + dx * t, y: ay + dy * t, t };
}

// --- Фабрики чертёжных инструментов ---

export function createRuler(x, y, length = 600) {
    return {
        id: `ruler_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        x,
        y,
        angle: 0,
        length: Math.max(120, Number(length) || 600),
        width: 60,
        pivotOffset: 0,
        pivotOffsetY: 0,
        snapEnabled: false,
        snapAngle: 15,
        color: null,
    };
}

export function createProtractor(x, y, radius = 200) {
    return {
        id: `protractor_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'protractor',
        x,
        y,
        angle: 0,
        radius: Math.max(100, Number(radius) || 200),
        pivotOffset: 0,
        pivotOffsetY: 0,
        snapEnabled: false,
        snapAngle: 15,
        color: null,
    };
}

// Новый угольник: x, y — центр области, куда ставим корпус.
export function createTriangleRuler(type, x, y, size = DEFAULT_TRIANGLE_SIZE) {
    const actualSize = clampSize(size);
    const g = getTriangleGeometry({ type, size: actualSize });
    return {
        id: `${type}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type,
        x: x - g.A / 2,
        y: y + g.B / 2,
        angle: 0,
        size: actualSize,
        pivotOffset: 0,
        pivotOffsetY: 0,
        snapEnabled: false,
        snapAngle: 15,
        color: null,
    };
}

// --- Ограничение и примагничивание пивота к ключевым точкам любого чертёжного инструмента ---
export function clampAndSnapPivot(ruler, rawX, rawY, zoom = 1, enableSnap = true) {
    const snapR = enableSnap ? (14 / Math.max(0.2, zoom)) : 0;
    let x = rawX;
    let y = rawY;
    let snapTargets = [];

    if (isTriangleRuler(ruler)) {
        const g = getTriangleGeometry(ruler);
        if (!isPointInTriangle(x, y, g)) {
            const edges = getTriangleEdgesLocal(ruler);
            let best = null;
            let bestD = Infinity;
            for (const ed of edges) {
                const cp = closestPointOnSegment(x, y, ed.ax, ed.ay, ed.bx, ed.by);
                const d = Math.hypot(x - cp.x, y - cp.y);
                if (d < bestD) { bestD = d; best = cp; }
            }
            if (best) { x = best.x; y = best.y; }
        }
        snapTargets = [
            g.O,
            g.P,
            g.Q,
            g.M,
            { x: g.A / 2, y: 0 },
            { x: 0, y: -g.B / 2 },
            g.incenter,
        ];
    } else if (ruler.type === 'protractor') {
        const radius = ruler.radius || 200;
        const baseH = 45;
        if (x < -radius) x = -radius;
        if (x > radius) x = radius;
        if (y < -radius) y = -radius;
        if (y > baseH) y = baseH;
        if (y < 0) {
            const dist = Math.hypot(x, y);
            if (dist > radius) {
                x = (x / dist) * radius;
                y = (y / dist) * radius;
            }
        }
        snapTargets = [
            { x: 0, y: 0 },
            { x: 0, y: baseH },
            { x: -radius, y: 0 },
            { x: radius, y: 0 },
            { x: -radius, y: baseH },
            { x: radius, y: baseH },
            { x: 0, y: -radius },
        ];
    } else {
        const halfL = (ruler.length || 600) / 2;
        const halfW = (ruler.width || 60) / 2;
        if (x < -halfL) x = -halfL;
        if (x > halfL) x = halfL;
        if (y < -halfW) y = -halfW;
        if (y > halfW) y = halfW;
        snapTargets = [
            { x: 0, y: 0 },
            { x: -halfL, y: -halfW },
            { x: halfL, y: -halfW },
            { x: -halfL, y: halfW },
            { x: halfL, y: halfW },
            { x: -halfL, y: 0 },
            { x: halfL, y: 0 },
            { x: 0, y: -halfW },
            { x: 0, y: halfW },
        ];
    }

    if (snapR > 0) {
        let bestT = null;
        let bestD = snapR;
        for (const t of snapTargets) {
            const d = Math.hypot(x - t.x, y - t.y);
            if (d <= bestD) {
                bestD = d;
                bestT = t;
            }
        }
        if (bestT) return { x: bestT.x, y: bestT.y, snapped: true };
    }

    return { x, y, snapped: false };
}

// --- Умная магнитная стыковка инструментов (линейка + угольники + транспортир) ---

function localToWorld(tool, lx, ly) {
    const c = Math.cos(tool.angle || 0);
    const s = Math.sin(tool.angle || 0);
    return {
        x: tool.x + lx * c - ly * s,
        y: tool.y + lx * s + ly * c,
    };
}

function rotateVec(vx, vy, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return { x: vx * c - vy * s, y: vx * s + vy * c };
}

function wrapAnglePi(rad) {
    let a = rad;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

// Возвращает рабочие грани (с внешними нормалями) и уголки инструмента в мировых координатах
export function getToolDockGeometry(tool) {
    if (!tool) return { edges: [], corners: [] };
    const localEdges = [];
    const localCorners = [];

    if (isTriangleRuler(tool)) {
        const g = getTriangleGeometry(tool);
        localEdges.push(
            { ax: g.O.x, ay: g.O.y, bx: g.P.x, by: g.P.y, nx: 0, ny: 1 },                // нижний катет
            { ax: g.O.x, ay: g.O.y, bx: g.Q.x, by: g.Q.y, nx: -1, ny: 0 },               // левый катет
            { ax: g.P.x, ay: g.P.y, bx: g.Q.x, by: g.Q.y, nx: g.normal.x, ny: g.normal.y } // гипотенуза
        );
        localCorners.push(
            { x: g.O.x, y: g.O.y, label: '90°' },
            { x: g.P.x, y: g.P.y, label: tool.type === TRIANGLE30 ? '30°' : '45°' },
            { x: g.Q.x, y: g.Q.y, label: tool.type === TRIANGLE30 ? '60°' : '45°' }
        );
    } else if (tool.type === 'protractor') {
        const R = tool.radius || 200;
        const baseH = 45;
        localEdges.push(
            { ax: -R, ay: baseH, bx: R, by: baseH, nx: 0, ny: 1 },     // нижний край базы
            { ax: -R, ay: 0, bx: R, by: 0, nx: 0, ny: -1 }             // линия 0°–180° (для выравнивания луча)
        );
        localCorners.push(
            { x: 0, y: 0, label: 'Центр' },
            { x: 0, y: baseH, label: 'Засечка' },
            { x: -R, y: baseH, label: 'Край' },
            { x: R, y: baseH, label: 'Край' },
            { x: -R, y: 0, label: '180°' },
            { x: R, y: 0, label: '0°' }
        );
    } else {
        const halfL = (tool.length || 600) / 2;
        const halfW = (tool.width || 60) / 2;
        localEdges.push(
            { ax: -halfL, ay: -halfW, bx: halfL, by: -halfW, nx: 0, ny: -1 }, // верхняя шкала
            { ax: -halfL, ay: halfW, bx: halfL, by: halfW, nx: 0, ny: 1 }     // нижняя грань
        );
        localCorners.push(
            { x: -halfL, y: -halfW, label: 'Угол' },
            { x: halfL, y: -halfW, label: 'Угол' },
            { x: -halfL, y: halfW, label: 'Угол' },
            { x: halfL, y: halfW, label: 'Угол' }
        );
    }

    const ang = tool.angle || 0;
    const edges = localEdges.map(e => {
        const a = localToWorld(tool, e.ax, e.ay);
        const b = localToWorld(tool, e.bx, e.by);
        const n = rotateVec(e.nx, e.ny, ang);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        return {
            a, b,
            localA: { x: e.ax, y: e.ay },
            localB: { x: e.bx, y: e.by },
            localNormal: { x: e.nx, y: e.ny },
            normal: n,
            dir: { x: dx / len, y: dy / len },
            len,
        };
    });

    const corners = localCorners.map(c => {
        const w = localToWorld(tool, c.x, c.y);
        return { x: w.x, y: w.y, localX: c.x, localY: c.y, label: c.label };
    });

    return { edges, corners };
}

// Вычисляет стыковку перетаскиваемого инструмента с остальными на доске:
// 1) Грань-к-грани (с автодоворотом в параллель, плотным прилеганием и скольжением + щелчком по уголкам!)
// 2) Уголок-к-уголку (для совмещения вершин углов или центра транспортира)
export function computeRulerDockSnap(rawTool, others, zoom = 1) {
    if (!rawTool || !Array.isArray(others) || others.length === 0) return null;
    const sf = 1 / Math.max(0.2, zoom);
    const edgeSnapDist = 18 * sf;
    const cornerSnapDist = 16 * sf;
    const cornerSlideSnap = 13 * sf;
    const maxAngleDiff = (13 * Math.PI) / 180; // ±13° для автоматического выравнивания граней

    const myGeom = getToolDockGeometry(rawTool);
    let bestEdgeSnap = null;
    let bestEdgeScore = Infinity;

    for (const other of others) {
        if (!other || other.id === rawTool.id) continue;
        const oGeom = getToolDockGeometry(other);

        // 1) Проверка стыка «грань к грани»
        for (const me of myGeom.edges) {
            const myN = me.normal;
            const myMidLocal = {
                x: (me.localA.x + me.localB.x) / 2,
                y: (me.localA.y + me.localB.y) / 2,
            };
            const myMidWorld = localToWorld(rawTool, myMidLocal.x, myMidLocal.y);

            for (const oe of oGeom.edges) {
                // Внешние нормали должны быть противоположны (myN ≈ -oe.normal), чтобы инструменты стыковались снаружи!
                const targetNx = -oe.normal.x;
                const targetNy = -oe.normal.y;
                const myAng = Math.atan2(myN.y, myN.x);
                const targetAng = Math.atan2(targetNy, targetNx);
                const dAng = wrapAnglePi(targetAng - myAng);

                if (Math.abs(dAng) > maxAngleDiff) continue;

                // Поворачиваем инструмент вокруг середины своей грани myMidWorld на dAng
                const newAngle = (rawTool.angle || 0) + dAng;
                const cNew = Math.cos(newAngle);
                const sNew = Math.sin(newAngle);
                const rotX = myMidWorld.x - (myMidLocal.x * cNew - myMidLocal.y * sNew);
                const rotY = myMidWorld.y - (myMidLocal.x * sNew + myMidLocal.y * cNew);
                const rotTool = { ...rawTool, x: rotX, y: rotY, angle: newAngle };

                const newA = localToWorld(rotTool, me.localA.x, me.localA.y);
                const newB = localToWorld(rotTool, me.localB.x, me.localB.y);

                // Перпендикулярное расстояние от грани к грани соседа
                const perpDist = (newA.x - oe.a.x) * oe.normal.x + (newA.y - oe.a.y) * oe.normal.y;
                if (Math.abs(perpDist) > edgeSnapDist) continue;

                // Проверяем перекрытие вдоль направления грани соседа oe.dir
                const projA = (newA.x - oe.a.x) * oe.dir.x + (newA.y - oe.a.y) * oe.dir.y;
                const projB = (newB.x - oe.a.x) * oe.dir.x + (newB.y - oe.a.y) * oe.dir.y;
                const myMin = Math.min(projA, projB);
                const myMax = Math.max(projA, projB);
                const overlapMin = Math.max(0, myMin);
                const overlapMax = Math.min(oe.len, myMax);
                if (overlapMax < overlapMin - 14 * sf) continue;

                // Прижимаем вплотную к грани соседа
                let shiftX = -perpDist * oe.normal.x;
                let shiftY = -perpDist * oe.normal.y;

                // Бонус: мягкий щелчок по концам граней во время скольжения вдоль рельсы!
                let slideDelta = 0;
                let snappedCornerPt = null;
                const myProjs = [projA, projB];
                const oProjs = [0, oe.len];
                let bestSlide = cornerSlideSnap;
                for (const mp of myProjs) {
                    for (const op of oProjs) {
                        const diff = op - mp;
                        if (Math.abs(diff) < bestSlide) {
                            bestSlide = Math.abs(diff);
                            slideDelta = diff;
                            snappedCornerPt = op === 0 ? oe.a : oe.b;
                        }
                    }
                }
                shiftX += slideDelta * oe.dir.x;
                shiftY += slideDelta * oe.dir.y;

                const score = Math.abs(perpDist) + Math.abs(dAng) * 30 * sf;
                if (score < bestEdgeScore) {
                    bestEdgeScore = score;
                    const finalX = rotX + shiftX;
                    const finalY = rotY + shiftY;
                    const finalTool = { ...rawTool, x: finalX, y: finalY, angle: newAngle };
                    const fa = localToWorld(finalTool, me.localA.x, me.localA.y);
                    const fb = localToWorld(finalTool, me.localB.x, me.localB.y);
                    const p1 = (fa.x - oe.a.x) * oe.dir.x + (fa.y - oe.a.y) * oe.dir.y;
                    const p2 = (fb.x - oe.a.x) * oe.dir.x + (fb.y - oe.a.y) * oe.dir.y;
                    const segStart = Math.max(0, Math.min(p1, p2));
                    const segEnd = Math.min(oe.len, Math.max(p1, p2));
                    const lineStart = segEnd > segStart + 2
                        ? { x: oe.a.x + oe.dir.x * segStart, y: oe.a.y + oe.dir.y * segStart }
                        : fa;
                    const lineEnd = segEnd > segStart + 2
                        ? { x: oe.a.x + oe.dir.x * segEnd, y: oe.a.y + oe.dir.y * segEnd }
                        : fb;

                    bestEdgeSnap = {
                        x: finalX,
                        y: finalY,
                        angle: newAngle,
                        kind: snappedCornerPt ? 'edge-corner' : 'edge',
                        feedback: {
                            kind: snappedCornerPt ? 'edge-corner' : 'edge',
                            line: { x1: lineStart.x, y1: lineStart.y, x2: lineEnd.x, y2: lineEnd.y },
                            point: snappedCornerPt,
                            label: snappedCornerPt ? 'Стык граней + угол' : 'Стык граней',
                        },
                    };
                }
            }
        }
    }

    if (bestEdgeSnap) return bestEdgeSnap;

    // 2) Проверка стыка «уголок к уголку» (если грани не почти параллельны)
    let bestCornerSnap = null;
    let bestCornerDist = cornerSnapDist;
    for (const other of others) {
        if (!other || other.id === rawTool.id) continue;
        const oGeom = getToolDockGeometry(other);
        for (const mc of myGeom.corners) {
            for (const oc of oGeom.corners) {
                const d = Math.hypot(mc.x - oc.x, mc.y - oc.y);
                if (d < bestCornerDist) {
                    bestCornerDist = d;
                    bestCornerSnap = {
                        x: rawTool.x + (oc.x - mc.x),
                        y: rawTool.y + (oc.y - mc.y),
                        angle: rawTool.angle || 0,
                        kind: 'corner',
                        feedback: {
                            kind: 'corner',
                            point: { x: oc.x, y: oc.y },
                            label: `${mc.label} → ${oc.label}`,
                        },
                    };
                }
            }
        }
    }

    return bestCornerSnap;
}

// Подмагничивание угла во время вращения инструмента (если грань выравнивается с гранью соседнего инструмента)
export function computeRulerRotateSnap(rawTool, others, zoom = 1) {
    if (!rawTool || !Array.isArray(others) || others.length === 0) return null;
    const sf = 1 / Math.max(0.2, zoom);
    const maxAngleDiff = (4.5 * Math.PI) / 180; // ±4.5°
    const proximityLimit = 36 * sf;

    const myGeom = getToolDockGeometry(rawTool);
    let best = null;
    let bestDiff = maxAngleDiff;

    for (const other of others) {
        if (!other || other.id === rawTool.id) continue;
        const oGeom = getToolDockGeometry(other);

        // Проверяем только если инструменты действительно близко друг к другу
        let near = false;
        for (const mc of myGeom.corners) {
            for (const oe of oGeom.edges) {
                const cp = closestPointOnSegment(mc.x, mc.y, oe.a.x, oe.a.y, oe.b.x, oe.b.y);
                if (Math.hypot(mc.x - cp.x, mc.y - cp.y) <= proximityLimit) { near = true; break; }
            }
            if (near) break;
        }
        if (!near) continue;

        for (const me of myGeom.edges) {
            const myAng = Math.atan2(me.normal.y, me.normal.x);
            for (const oe of oGeom.edges) {
                const oAng = Math.atan2(-oe.normal.y, -oe.normal.x);
                const dAng = wrapAnglePi(oAng - myAng);
                if (Math.abs(dAng) < bestDiff) {
                    bestDiff = Math.abs(dAng);
                    best = {
                        angle: (rawTool.angle || 0) + dAng,
                        feedback: {
                            kind: 'angle',
                            line: { x1: oe.a.x, y1: oe.a.y, x2: oe.b.x, y2: oe.b.y },
                            label: 'Параллельно грани',
                        },
                    };
                }
            }
        }
    }
    return best;
}
// --- END OF FILE js/rulerTools.js ---
