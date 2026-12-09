// --- START OF FILE js/opticsLayer.js ---
// Интерактивный конструктор по физике (v2): Оптика — тонкие линзы (собирающая и рассеивающая),
// 3 главных луча со стрелками направления и пунктирными продолжениями, предмет AB или точка S,
// оптическая скамья с линейкой, фиксированная камера без дёрганья (зум колесом + панорамирование + Вместить),
// плавное перетаскивание B, A и F без пересчёта масштаба.
// Чистый JSON-слой type: 'optics' — готов к P2P-синхронизации.

import { cloneLayersForAction } from './utils.js?v=1.4.19';

function fmt(v, digits = 2) {
    if (!Number.isFinite(v)) return '∞';
    return Number(v.toFixed(digits)).toString();
}

function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ============================================================================
// 1. ФИЗИЧЕСКИЙ РАСЧЁТ (ФОРМУЛА ТОНКОЙ ЛИНЗЫ)
// ============================================================================
export function solveThinLens(data) {
    const lensType = data.lensType === 'diverging' ? 'diverging' : 'converging';
    const F = Math.max(2, Math.min(40, Number(data.F) || 10));
    const d = Math.max(1, Math.min(80, Number(data.d) || 25));
    const h = Math.max(1, Math.min(20, Number(data.h) || 5));

    const Fs = lensType === 'converging' ? F : -F;
    const D = 100 / Fs; // Оптическая сила в диоптриях (F в см)

    if (Math.abs(d - Fs) < 0.08) {
        return {
            lensType, F, Fs, d, h, D,
            isInfinity: true,
            fs: Infinity,
            fAbs: Infinity,
            gamma: Infinity,
            H: Infinity,
            Hs: Infinity,
            isReal: false,
            isUpright: true,
            natureText: 'Изображение на бесконечности (d = F, лучи идут параллельно)',
            formulaText: `1/${fmt(F)} = 1/${fmt(d)} + 1/∞`,
        };
    }

    const fs = (d * Fs) / (d - Fs);
    const fAbs = Math.abs(fs);
    const gamma = fAbs / d;
    const Hs = -(fs / d) * h;
    const H = Math.abs(Hs);
    const isReal = fs > 0;
    const isUpright = Hs > 0;

    const kindWord = isReal ? 'Действительное' : 'Мнимое';
    const orientWord = isUpright ? 'прямое' : 'перевёрнутое';
    const sizeWord = Math.abs(gamma - 1) < 0.03 ? 'равное' : (gamma > 1 ? 'увеличенное' : 'уменьшенное');

    const signF = Fs > 0 ? '' : '−';
    const signf = fs > 0 ? '+' : '−';

    return {
        lensType, F, Fs, d, h, D,
        isInfinity: false,
        fs, fAbs, gamma, H, Hs, isReal, isUpright,
        natureText: `${kindWord}, ${sizeWord}, ${orientWord}`,
        formulaText: `${signF}1/${fmt(F)} = 1/${fmt(d)} ${signf} 1/${fmt(fAbs)}`,
    };
}

export const OPTICS_PRESETS = [
    { id: 'gt2f',  name: 'd > 2F',       desc: 'Действ., уменьш.',   lensType: 'converging', F: 10, d: 28, h: 6, objectMode: 'arrow' },
    { id: 'eq2f',  name: 'd = 2F',       desc: 'Действ., равное',    lensType: 'converging', F: 10, d: 20, h: 5, objectMode: 'arrow' },
    { id: 'f_2f',  name: 'F < d < 2F',   desc: 'Действ., увелич.',   lensType: 'converging', F: 10, d: 15, h: 4, objectMode: 'arrow' },
    { id: 'ltf',   name: 'd < F (лупа)', desc: 'Мнимое, увелич.',    lensType: 'converging', F: 12, d: 7,  h: 4, objectMode: 'arrow' },
    { id: 'eqf',   name: 'd = F',        desc: 'На бесконечности',   lensType: 'converging', F: 10, d: 10, h: 5, objectMode: 'arrow' },
    { id: 'div',   name: 'Рассеивающая', desc: 'Всегда мнимое, ум.', lensType: 'diverging',  F: 10, d: 18, h: 6, objectMode: 'arrow' },
];

export function computeOpticsFitCamera(data, w, h) {
    const sol = solveThinLens(data);
    const maxHorizCm = Math.max(
        sol.F * 2.4,
        sol.d * 1.25,
        (!sol.isInfinity && sol.fAbs < sol.F * 4.5) ? sol.fAbs * 1.2 : sol.F * 2.5,
        18
    );
    const maxVertCm = Math.max(
        sol.h * 1.6,
        (!sol.isInfinity && sol.H < sol.h * 3.2) ? sol.H * 1.3 : sol.h * 1.8,
        7
    );
    const scaleX = (w * 0.43) / maxHorizCm;
    const scaleY = (h * 0.36) / maxVertCm;
    const pxPerCm = Math.max(4.5, Math.min(20, Math.min(scaleX, scaleY)));
    return { pxPerCm, panX: 0, panY: 0 };
}

// ============================================================================
// 2. ВЕКТОРНАЯ ОТРИСОВКА ОПТИЧЕСКОЙ СХЕМЫ НА CANVAS (ФИКСИРОВАННАЯ КАМЕРА!)
// ============================================================================
function drawArrowHead(ctx, x1, y1, x2, y2, size, color) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - size * Math.cos(ang - 0.36), y2 - size * Math.sin(ang - 0.36));
    ctx.lineTo(x2 - size * Math.cos(ang + 0.36), y2 - size * Math.sin(ang + 0.36));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawRayWithMidArrow(ctx, x1, y1, x2, y2, color, dashed = false, arrowPos = 0.55) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = dashed ? 1.5 : 2.1;
    if (dashed) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!dashed && Math.hypot(x2 - x1, y2 - y1) > 26) {
        const mx = x1 + (x2 - x1) * arrowPos;
        const my = y1 + (y2 - y1) * arrowPos;
        drawArrowHead(ctx, x1, y1, mx, my, 8.5, color);
    }
    ctx.restore();
}

export function drawOpticsScene(ctx, data, w, h, opts = {}) {
    const dark = opts.theme === 'dark';
    const isEditor = !!opts.isEditor;
    const sol = solveThinLens(data);
    const showRay3 = data.showRay3 !== false;
    const showFormula = data.showFormula !== false;
    const showRuler = data.showRuler !== false;
    const isPointMode = data.objectMode === 'point';

    // Камера: в редакторе ВСЕГДА фиксирована из opts.camera — ZERO JITTER!
    const cam = opts.camera || computeOpticsFitCamera(data, w, h);
    const pxPerCm = cam.pxPerCm;
    const pyPerCm = cam.pxPerCm; // Истинный 1:1 масштаб — углы лучей оптически верны!

    const lensX = Math.round(w * 0.5 + (cam.panX || 0));
    const axisY = Math.round(h * (showFormula && !isEditor ? 0.46 : 0.52) + (cam.panY || 0));
    const lensHalfH = Math.round(Math.min(Math.max(h * 0.36, 95), Math.max(sol.h * pyPerCm * 1.45, 130)));

    const toX = (cm) => lensX + cm * pxPerCm;
    const toY = (cm) => axisY - cm * pyPerCm;

    const textCol = dark ? '#e2e8f0' : '#0f172a';
    const subCol = dark ? '#94a3b8' : '#64748b';
    const axisCol = dark ? 'rgba(148,163,184,0.58)' : 'rgba(15,23,42,0.45)';
    const lensCol = dark ? '#818cf8' : '#4f46e5';

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    // Фон
    if (isEditor || !data.transparentBg) {
        ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(0.5, 0.5, w - 1, h - 1, isEditor ? 0 : 14);
        else ctx.rect(0.5, 0.5, w - 1, h - 1);
        ctx.fill();
        if (!isEditor) {
            ctx.strokeStyle = dark ? 'rgba(148,163,184,0.25)' : 'rgba(15,23,42,0.14)';
            ctx.lineWidth = 1.25;
            ctx.stroke();
        }
    }

    // Сетка с постоянным шагом в см (привязана к фиксированной камере!)
    if (isEditor) {
        const stepCm = pxPerCm < 7 ? 5 : 2;
        const minCmX = Math.floor((-lensX) / (pxPerCm * stepCm)) * stepCm;
        const maxCmX = Math.ceil((w - lensX) / (pxPerCm * stepCm)) * stepCm;
        const minCmY = Math.floor((axisY - h) / (pyPerCm * stepCm)) * stepCm;
        const maxCmY = Math.ceil(axisY / (pyPerCm * stepCm)) * stepCm;

        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.09)' : 'rgba(15,23,42,0.055)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let cm = minCmX; cm <= maxCmX; cm += stepCm) {
            const x = Math.round(toX(cm)) + 0.5;
            if (x > 0 && x < w) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
        }
        for (let cm = minCmY; cm <= maxCmY; cm += stepCm) {
            const y = Math.round(toY(cm)) + 0.5;
            if (y > 0 && y < h) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
        }
        ctx.stroke();
    }

    // Главная оптическая ось
    ctx.strokeStyle = axisCol;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 4, 2, 4]);
    ctx.beginPath();
    ctx.moveTo(10, axisY);
    ctx.lineTo(w - 10, axisY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Оптическая линейка (см) вдоль оси
    if (showRuler) {
        const tickStep = pxPerCm < 6.5 ? 10 : 5;
        const minTick = Math.floor((-lensX + 20) / (pxPerCm * tickStep)) * tickStep;
        const maxTick = Math.ceil((w - lensX - 20) / (pxPerCm * tickStep)) * tickStep;
        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.35)' : 'rgba(15,23,42,0.22)';
        ctx.fillStyle = subCol;
        ctx.font = '500 10px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (let cm = minTick; cm <= maxTick; cm += tickStep) {
            if (cm === 0) continue;
            const x = toX(cm);
            if (x < 18 || x > w - 18) continue;
            ctx.beginPath();
            ctx.moveTo(x, axisY - 3.5);
            ctx.lineTo(x, axisY + 3.5);
            ctx.stroke();
            // Не накладываем на F и 2F
            if (Math.abs(Math.abs(cm) - sol.F) > 1.2 && Math.abs(Math.abs(cm) - 2 * sol.F) > 1.2) {
                ctx.fillText(`${Math.abs(cm)}`, x, axisY + 6);
            }
        }
    }

    // Тонкая линза (ГОСТ)
    const lensTopY = Math.max(16, axisY - lensHalfH);
    const lensBotY = Math.min(h - (showFormula && !isEditor ? 46 : 16), axisY + lensHalfH);
    ctx.strokeStyle = lensCol;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lensX, lensTopY);
    ctx.lineTo(lensX, lensBotY);
    ctx.stroke();

    const drawLensEnd = (yTip, dirY) => {
        const s = 11;
        ctx.beginPath();
        if (sol.lensType === 'converging') {
            ctx.moveTo(lensX - s * 0.65, yTip - dirY * s);
            ctx.lineTo(lensX, yTip);
            ctx.lineTo(lensX + s * 0.65, yTip - dirY * s);
        } else {
            ctx.moveTo(lensX - s * 0.65, yTip + dirY * s);
            ctx.lineTo(lensX, yTip);
            ctx.lineTo(lensX + s * 0.65, yTip + dirY * s);
        }
        ctx.stroke();
    };
    drawLensEnd(lensTopY, -1);
    drawLensEnd(lensBotY, 1);

    // Оптический центр O и фокусы F, 2F
    const drawAxisMark = (cm, lbl, highlight = false) => {
        const x = toX(cm);
        if (x < 12 || x > w - 12) return;
        ctx.fillStyle = highlight ? lensCol : textCol;
        ctx.beginPath();
        ctx.arc(x, axisY, highlight ? 4.4 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 12px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(lbl, x, axisY + 9);
    };
    drawAxisMark(0, 'O', true);
    drawAxisMark(-sol.F, 'F', true);
    drawAxisMark(sol.F, 'F', true);
    drawAxisMark(-2 * sol.F, '2F', false);
    drawAxisMark(2 * sol.F, '2F', false);

    // Координаты предмета AB / точки S и изображения A'B' / S'
    const objX = toX(-sol.d);
    const objTopY = toY(sol.h);
    const imgX = sol.isInfinity ? null : toX(sol.fs);
    const imgTopY = sol.isInfinity ? null : toY(sol.Hs);

    const rightEdgeX = w + 10;
    const leftEdgeX = -10;
    const extendRayToEdge = (x0, y0, x1, y1, targetX) => {
        const dx = x1 - x0;
        if (Math.abs(dx) < 1e-4) return { x: x1, y: y1 };
        const t = (targetX - x0) / dx;
        return { x: targetX, y: y0 + (y1 - y0) * t };
    };

    // ЛУЧ 1 (красный): параллельно оси → через фокус F
    const ray1Col = '#ef4444';
    drawRayWithMidArrow(ctx, objX, objTopY, lensX, objTopY, ray1Col, false, 0.55);
    if (sol.lensType === 'converging') {
        const fRightX = toX(sol.F);
        const end1 = extendRayToEdge(lensX, objTopY, fRightX, axisY, rightEdgeX);
        drawRayWithMidArrow(ctx, lensX, objTopY, end1.x, end1.y, ray1Col, false, 0.35);
        if (!sol.isInfinity && !sol.isReal) {
            drawRayWithMidArrow(ctx, lensX, objTopY, imgX, imgTopY, ray1Col, true);
        }
    } else {
        const fLeftX = toX(-sol.F);
        const end1 = extendRayToEdge(fLeftX, axisY, lensX, objTopY, rightEdgeX);
        drawRayWithMidArrow(ctx, lensX, objTopY, end1.x, end1.y, ray1Col, false, 0.42);
        drawRayWithMidArrow(ctx, lensX, objTopY, fLeftX, axisY, ray1Col, true);
    }

    // ЛУЧ 2 (синий): через оптический центр O без преломления
    const ray2Col = '#2563eb';
    const end2 = extendRayToEdge(objX, objTopY, lensX, axisY, rightEdgeX);
    drawRayWithMidArrow(ctx, objX, objTopY, lensX, axisY, ray2Col, false, 0.52);
    drawRayWithMidArrow(ctx, lensX, axisY, end2.x, end2.y, ray2Col, false, 0.38);
    if (!sol.isInfinity && !sol.isReal && sol.lensType === 'converging') {
        drawRayWithMidArrow(ctx, objX, objTopY, imgX, imgTopY, ray2Col, true);
    }

    // ЛУЧ 3 (зелёный): через фокус → параллельно главной оптической оси
    if (showRay3 && !sol.isInfinity) {
        const ray3Col = '#059669';
        if (sol.lensType === 'converging') {
            if (Math.abs(sol.d - sol.F) > 0.5) {
                const fLeftX = toX(-sol.F);
                const tLens = (lensX - objX) / (fLeftX - objX);
                const yAtLens = objTopY + (axisY - objTopY) * tLens;
                if (yAtLens > -h && yAtLens < h * 2) {
                    drawRayWithMidArrow(ctx, objX, objTopY, lensX, yAtLens, ray3Col, false, 0.52);
                    drawRayWithMidArrow(ctx, lensX, yAtLens, rightEdgeX, yAtLens, ray3Col, false, 0.35);
                    if (!sol.isReal) {
                        drawRayWithMidArrow(ctx, lensX, yAtLens, imgX, imgTopY, ray3Col, true);
                    }
                }
            }
        } else {
            const fRightX = toX(sol.F);
            const tLens = (lensX - objX) / (fRightX - objX);
            const yAtLens = objTopY + (axisY - objTopY) * tLens;
            drawRayWithMidArrow(ctx, objX, objTopY, lensX, yAtLens, ray3Col, false, 0.52);
            drawRayWithMidArrow(ctx, lensX, yAtLens, fRightX, axisY, ray3Col, true);
            drawRayWithMidArrow(ctx, lensX, yAtLens, rightEdgeX, yAtLens, ray3Col, false, 0.42);
            drawRayWithMidArrow(ctx, lensX, yAtLens, imgX, imgTopY, ray3Col, true);
        }
    }

    // Предмет AB (или точечный источник S)
    const objCol = dark ? '#f8fafc' : '#0f172a';
    if (isPointMode) {
        // Пунктирный перпендикуляр к оси
        ctx.save();
        ctx.strokeStyle = subCol;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(objX, axisY);
        ctx.lineTo(objX, objTopY);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = objCol;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(objX, objTopY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '800 13px "Inter", sans-serif';
        ctx.fillStyle = objCol;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('S', objX, objTopY - 10);
    } else {
        ctx.strokeStyle = objCol;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(objX, axisY);
        ctx.lineTo(objX, objTopY);
        ctx.stroke();
        drawArrowHead(ctx, objX, axisY, objX, objTopY, 10.5, objCol);
        ctx.font = '800 13px "Inter", sans-serif';
        ctx.fillStyle = objCol;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('A', objX, axisY + 9);
        ctx.textBaseline = 'bottom';
        ctx.fillText('B', objX, objTopY - 9);
    }

    // Изображение A'B' (или S')
    if (!sol.isInfinity && imgX !== null && imgTopY !== null && imgX > leftEdgeX - 200 && imgX < rightEdgeX + 200) {
        const imgCol = sol.isReal ? '#7c3aed' : '#d97706';
        if (isPointMode) {
            ctx.save();
            ctx.strokeStyle = imgCol;
            ctx.lineWidth = 1.2;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(imgX, axisY);
            ctx.lineTo(imgX, imgTopY);
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = imgCol;
            ctx.beginPath();
            ctx.arc(imgX, imgTopY, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = '800 13px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = sol.isUpright ? 'bottom' : 'top';
            ctx.fillText("S'", imgX, imgTopY + (sol.isUpright ? -10 : 10));
        } else {
            ctx.save();
            ctx.strokeStyle = imgCol;
            ctx.lineWidth = 3;
            if (!sol.isReal) ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(imgX, axisY);
            ctx.lineTo(imgX, imgTopY);
            ctx.stroke();
            ctx.setLineDash([]);
            drawArrowHead(ctx, imgX, axisY, imgX, imgTopY, 10, imgCol);
            ctx.font = '800 13px "Inter", sans-serif';
            ctx.fillStyle = imgCol;
            ctx.textAlign = 'center';
            ctx.textBaseline = sol.isUpright ? 'top' : 'bottom';
            ctx.fillText("A'", imgX, axisY + (sol.isUpright ? 9 : -9));
            ctx.textBaseline = sol.isUpright ? 'bottom' : 'top';
            ctx.fillText("B'", imgX, imgTopY + (sol.isUpright ? -9 : 9));
            ctx.restore();
        }
    }

    // Интерактивные ручки перетаскивания в редакторе (B / S, A, F)
    if (isEditor) {
        const drawHandle = (hx, hy, strokeCol, active = false) => {
            ctx.save();
            ctx.fillStyle = active ? strokeCol : (dark ? '#1e293b' : '#ffffff');
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(hx, hy, active ? 8 : 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        };
        drawHandle(objX, objTopY, '#4f46e5', opts.activeHandle === 'object');
        drawHandle(objX, axisY, '#64748b', opts.activeHandle === 'base');
        drawHandle(toX(-sol.F), axisY, '#0ea5e9', opts.activeHandle === 'focusL');
        drawHandle(toX(sol.F), axisY, '#0ea5e9', opts.activeHandle === 'focusR');
    }

    // Компактная информационная строка на доске
    if (!isEditor && showFormula) {
        const barH = 34;
        ctx.fillStyle = dark ? 'rgba(30,41,59,0.88)' : 'rgba(241,245,249,0.92)';
        ctx.fillRect(0, h - barH, w, barH);
        ctx.font = '700 11.8px "Inter", sans-serif';
        ctx.fillStyle = textCol;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const line = sol.isInfinity
            ? `F = ${fmt(sol.Fs)} см  •  d = ${fmt(sol.d)} см  •  Изображение на ∞`
            : `F = ${fmt(sol.Fs)} см  •  d = ${fmt(sol.d)} см  •  f = ${fmt(sol.fAbs)} см  •  Γ = ${fmt(sol.gamma)}  •  ${sol.natureText}`;
        ctx.fillText(line, w / 2, h - barH / 2, w - 20);
    }

    ctx.restore();

    return {
        lensX, axisY, pxPerCm, pyPerCm,
        objX, objTopY,
        fLeftX: toX(-sol.F),
        fRightX: toX(sol.F),
        sol,
    };
}

export function drawOpticsLayer(ctx, layer) {
    if (!layer || layer.type !== 'optics') return;
    const x = layer.x || 0;
    const y = layer.y || 0;
    const w = layer.width || 600;
    const h = layer.height || 340;
    const dark = document.body && document.body.classList.contains('dark-theme');
    ctx.save();
    ctx.translate(x, y);
    drawOpticsScene(ctx, layer, w, h, { theme: dark ? 'dark' : 'light', isEditor: false });
    ctx.restore();
}

export function createOpticsLayer(data, center = { x: 400, y: 300 }) {
    const w = 620, h = 360;
    return {
        id: `optics_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'optics',
        x: Math.round(center.x - w / 2),
        y: Math.round(center.y - h / 2),
        width: w,
        height: h,
        lensType: data.lensType || 'converging',
        objectMode: data.objectMode || 'arrow',
        F: Number(data.F) || 10,
        d: Number(data.d) || 25,
        h: Number(data.h) || 5,
        showRay3: data.showRay3 !== false,
        showRuler: data.showRuler !== false,
        showFormula: data.showFormula !== false,
        transparentBg: data.transparentBg !== false,
        rotation: 0,
        pivot: { x: 0, y: 0 },
    };
}

export function addOpticsToBoard(canvasState, data, center = null) {
    if (!canvasState) return null;
    const dpr = window.devicePixelRatio || 1;
    const vw = (canvasState.canvas?.width || window.innerWidth) / dpr;
    const vh = (canvasState.canvas?.height || window.innerHeight) / dpr;
    const c = center || {
        x: (vw / 2 - (canvasState.panX || 0)) / (canvasState.zoom || 1),
        y: (vh / 2 - (canvasState.panY || 0)) / (canvasState.zoom || 1),
    };
    const layer = createOpticsLayer(data, c);
    canvasState.layers.push(layer);
    if (canvasState.spatialGrid) {
        const sc = Math.floor(layer.x / 500), ec = Math.floor((layer.x + layer.width) / 500);
        const sr = Math.floor(layer.y / 500), er = Math.floor((layer.y + layer.height) / 500);
        for (let r = sr; r <= er; r++) {
            for (let col = sc; col <= ec; col++) {
                const key = `${col}_${r}`;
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

export async function exportOpticsSummaryToBoard(canvasState, layer) {
    if (!canvasState || !layer) return;
    const sol = solveThinLens(layer);
    const lines = [
        `${sol.lensType === 'converging' ? 'Собирающая' : 'Рассеивающая'} линза: F = ${fmt(sol.Fs)} см,  D = ${fmt(sol.D)} дптр`,
        `Формула тонкой линзы: ${sol.formulaText}`,
        sol.isInfinity
            ? sol.natureText
            : `f = ${fmt(sol.fAbs)} см,  Γ = ${fmt(sol.gamma)},  H = ${fmt(sol.H)} см (${sol.natureText})`,
    ];
    try {
        const utils = await import('./utils.js?v=1.4.19');
        const dark = document.body && document.body.classList.contains('dark-theme');
        const maxLen = Math.max(...lines.map(l => l.length), 20);
        const textLayer = {
            id: `opt_info_${Date.now()}`,
            type: 'text',
            text: lines.join('\n'),
            content: lines.map(l => `<div>${esc(l)}</div>`).join(''),
            x: Math.round(layer.x + 12),
            y: Math.round(layer.y + (layer.height || 340) + 14),
            width: Math.min(660, Math.max(360, Math.round(maxLen * 10.5 + 32))),
            height: lines.length * 28 + 18,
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
        console.error('exportOpticsSummaryToBoard error:', err);
    }
}

// ============================================================================
// 3. ИНТЕРАКТИВНЫЙ РЕДАКТОР ОПТИКИ v2 (НЕПОДВИЖНАЯ КАМЕРА + ZERO JITTER)
// ============================================================================
let activeOpticsOverlay = null;

export function openOpticsEditor(canvasState, existingLayer = null, center = null) {
    if (activeOpticsOverlay) activeOpticsOverlay.remove();

    const data = existingLayer
        ? {
            lensType: existingLayer.lensType || 'converging',
            objectMode: existingLayer.objectMode || 'arrow',
            F: Number(existingLayer.F) || 10,
            d: Number(existingLayer.d) || 25,
            h: Number(existingLayer.h) || 5,
            showRay3: existingLayer.showRay3 !== false,
            showRuler: existingLayer.showRuler !== false,
            showFormula: existingLayer.showFormula !== false,
            transparentBg: existingLayer.transparentBg !== false,
        }
        : { lensType: 'converging', objectMode: 'arrow', F: 10, d: 25, h: 5, showRay3: true, showRuler: true, showFormula: true, transparentBg: true };

    const camera = { pxPerCm: 10, panX: 0, panY: 0 };
    let lastGeom = null;
    let dragMode = null; // 'object' | 'base' | 'focusL' | 'focusR' | 'pan'
    let panStart = null;
    let rafId = null;

    const overlay = document.createElement('div');
    overlay.className = 'lt-tpl-overlay';
    overlay.innerHTML = `
        <div class="lt-phys-modal">
            <div class="lt-tpl-head">
                <div class="lt-float-title" style="font-size:15.5px;">
                    <img src="icons_bord/icon-optics.png" alt="Оптика" style="width:24px;height:24px;">
                    <span>Оптика: тонкие линзы и 3 луча (ОГЭ / ЕГЭ)</span>
                </div>
                <button type="button" class="lt-head-btn" data-act="close" title="Закрыть (Esc)">&times;</button>
            </div>

            <div class="lt-phys-presets">
                ${OPTICS_PRESETS.map(p => `
                    <button type="button" class="lt-chip" data-opreset="${p.id}" title="${p.desc}">${p.name}</button>
                `).join('')}
                <button type="button" class="lt-chip" data-cam="fit" style="margin-left:auto;" title="Подобрать удобный масштаб">⊞ Вместить</button>
            </div>

            <div class="lt-phys-workspace">
                <div class="lt-phys-left">
                    <div class="lt-plan-guide"><span>Тяните <b>B</b> (высота + расстояние), <b>A</b> (только расстояние) или фокус <b>F</b> • Колесо — зум, фон — панорама</span></div>
                    <div class="lt-phys-canvas-wrap" data-el="wrap">
                        <canvas data-el="canvas" class="lt-plan-canvas"></canvas>
                    </div>
                </div>

                <div class="lt-phys-side">
                    <div class="lt-plan-sec">
                        <div class="lt-plan-sec-title">Линза и предмет</div>
                        <div class="lt-plan-construct-grid">
                            <button type="button" class="lt-mini-btn ${data.lensType === 'converging' ? 'active' : ''}" data-lens="converging">Собирающая (+F)</button>
                            <button type="button" class="lt-mini-btn ${data.lensType === 'diverging' ? 'active' : ''}" data-lens="diverging">Рассеивающая (−F)</button>
                            <button type="button" class="lt-mini-btn ${data.objectMode === 'arrow' ? 'active' : ''}" data-omode="arrow">Предмет AB</button>
                            <button type="button" class="lt-mini-btn ${data.objectMode === 'point' ? 'active' : ''}" data-omode="point">Точка S</button>
                        </div>
                    </div>

                    <div class="lt-plan-sec">
                        <div class="lt-plan-sec-title">Параметры (см)</div>
                        <label class="lt-plan-prow">
                            <span>Фокус |F| (см)</span>
                            <input type="number" step="0.5" min="2" max="40" data-in="F" value="${data.F}">
                        </label>
                        <input type="range" min="3" max="30" step="0.5" data-rng="F" value="${data.F}">

                        <label class="lt-plan-prow">
                            <span>До предмета d (см)</span>
                            <input type="number" step="0.5" min="1" max="80" data-in="d" value="${data.d}">
                        </label>
                        <input type="range" min="2" max="55" step="0.5" data-rng="d" value="${data.d}">

                        <label class="lt-plan-prow">
                            <span>Высота h (см)</span>
                            <input type="number" step="0.5" min="1" max="15" data-in="h" value="${data.h}">
                        </label>
                        <input type="range" min="1" max="12" step="0.5" data-rng="h" value="${data.h}">
                    </div>

                    <div class="lt-plan-sec" data-el="resultBox"></div>

                    <div class="lt-plan-sec">
                        <div class="lt-plan-sec-title">Отображение</div>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showRay3" ${data.showRay3 ? 'checked' : ''}> Показывать 3-й луч (зелёный)</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showRuler" ${data.showRuler ? 'checked' : ''}> Линейка (см) на оси</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showFormula" ${data.showFormula ? 'checked' : ''}> Подпись данных внизу схемы</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="transparentBg" ${data.transparentBg ? 'checked' : ''}> Прозрачный фон на доске</label>
                    </div>
                </div>
            </div>

            <div class="lt-graph-footer">
                <span class="lt-muted-hint" data-el="footerInfo"></span>
                <div style="display:flex;gap:8px;">
                    <button type="button" class="lt-btn-sec" data-act="close">Отмена</button>
                    <button type="button" class="lt-btn-primary" data-act="save">${existingLayer ? 'Сохранить изменения' : 'Добавить на доску'}</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    activeOpticsOverlay = overlay;

    const wrap = overlay.querySelector('[data-el="wrap"]');
    const canvas = overlay.querySelector('[data-el="canvas"]');
    const ctx = canvas.getContext('2d');
    const resultBox = overlay.querySelector('[data-el="resultBox"]');
    const footerInfo = overlay.querySelector('[data-el="footerInfo"]');

    let cssW = 500, cssH = 360;
    const ensureCanvasSize = () => {
        const r = wrap.getBoundingClientRect();
        const cw = Math.max(380, Math.floor(r.width - 16));
        const ch = Math.max(260, Math.floor(r.height - 16));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const tw = Math.round(cw * dpr);
        const th = Math.round(ch * dpr);
        if (canvas.width !== tw || canvas.height !== th) {
            canvas.width = tw;
            canvas.height = th;
            canvas.style.width = `${cw}px`;
            canvas.style.height = `${ch}px`;
        }
        cssW = cw;
        cssH = ch;
        return dpr;
    };

    const fitCamera = () => {
        ensureCanvasSize();
        const fitted = computeOpticsFitCamera(data, cssW, cssH);
        camera.pxPerCm = fitted.pxPerCm;
        camera.panX = 0;
        camera.panY = 0;
    };

    const syncInputs = () => {
        ['F', 'd', 'h'].forEach(k => {
            const ni = overlay.querySelector(`[data-in="${k}"]`);
            const ri = overlay.querySelector(`[data-rng="${k}"]`);
            if (ni && document.activeElement !== ni) ni.value = fmt(data[k], 1);
            if (ri) ri.value = data[k];
        });
        overlay.querySelectorAll('[data-lens]').forEach(b => b.classList.toggle('active', b.dataset.lens === data.lensType));
        overlay.querySelectorAll('[data-omode]').forEach(b => b.classList.toggle('active', b.dataset.omode === data.objectMode));
    };

    const renderNow = () => {
        rafId = null;
        const dpr = ensureCanvasSize();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const dark = document.body && document.body.classList.contains('dark-theme');
        lastGeom = drawOpticsScene(ctx, data, cssW, cssH, {
            theme: dark ? 'dark' : 'light',
            isEditor: true,
            camera,
            activeHandle: dragMode,
        });

        const sol = lastGeom.sol;
        resultBox.innerHTML = `
            <div class="lt-plan-sec-title">Расчёт (формула тонкой линзы)</div>
            <div class="lt-plan-mline">${sol.formulaText}</div>
            <div class="lt-plan-mline">D = ${fmt(sol.D)} дптр</div>
            ${sol.isInfinity ? `
                <div class="lt-phys-badge is-warn">Изображение на ∞</div>
            ` : `
                <div class="lt-plan-mline">f = ${fmt(sol.fAbs)} см • Γ = ${fmt(sol.gamma)} • H = ${fmt(sol.H)} см</div>
                <div class="lt-phys-badge ${sol.isReal ? 'is-ok' : 'is-warn'}">${sol.natureText}</div>
            `}
        `;
        footerInfo.textContent = `${sol.lensType === 'converging' ? 'Собирающая' : 'Рассеивающая'} • F = ${fmt(sol.Fs)} см • d = ${fmt(sol.d)} см • ${sol.natureText}`;
    };

    const scheduleRedraw = () => {
        if (rafId !== null) return;
        rafId = requestAnimationFrame(renderNow);
    };

    const hitHandle = (sx, sy) => {
        if (!lastGeom) return null;
        if (Math.hypot(sx - lastGeom.objX, sy - lastGeom.objTopY) <= 16) return 'object';
        if (Math.hypot(sx - lastGeom.objX, sy - lastGeom.axisY) <= 15) return 'base';
        if (Math.hypot(sx - lastGeom.fLeftX, sy - lastGeom.axisY) <= 15) return 'focusL';
        if (Math.hypot(sx - lastGeom.fRightX, sy - lastGeom.axisY) <= 15) return 'focusR';
        return null;
    };

    canvas.addEventListener('pointerdown', (e) => {
        if (!lastGeom || e.button !== 0) return;
        const cr = canvas.getBoundingClientRect();
        const sx = e.clientX - cr.left, sy = e.clientY - cr.top;
        const h = hitHandle(sx, sy);
        if (h) {
            dragMode = h;
        } else {
            dragMode = 'pan';
            panStart = { x: sx, y: sy, panX: camera.panX, panY: camera.panY };
        }
        canvas.setPointerCapture?.(e.pointerId);
        canvas.style.cursor = 'grabbing';
        renderNow();
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!lastGeom) return;
        const cr = canvas.getBoundingClientRect();
        const sx = e.clientX - cr.left, sy = e.clientY - cr.top;
        const step = e.altKey ? 0.1 : 0.5;
        const snap = (v) => Math.round(v / step) * step;

        if (dragMode === 'object') {
            data.d = Math.max(2, Math.min(60, snap((lastGeom.lensX - sx) / camera.pxPerCm)));
            data.h = Math.max(1, Math.min(14, snap((lastGeom.axisY - sy) / camera.pxPerCm)));
            syncInputs();
            scheduleRedraw();
        } else if (dragMode === 'base') {
            data.d = Math.max(2, Math.min(60, snap((lastGeom.lensX - sx) / camera.pxPerCm)));
            syncInputs();
            scheduleRedraw();
        } else if (dragMode === 'focusL' || dragMode === 'focusR') {
            data.F = Math.max(3, Math.min(35, snap(Math.abs(sx - lastGeom.lensX) / camera.pxPerCm)));
            syncInputs();
            scheduleRedraw();
        } else if (dragMode === 'pan' && panStart) {
            camera.panX = panStart.panX + (sx - panStart.x);
            camera.panY = panStart.panY + (sy - panStart.y);
            scheduleRedraw();
        } else {
            const h = hitHandle(sx, sy);
            canvas.style.cursor = h ? 'grab' : 'move';
        }
    });

    const endDrag = () => {
        if (!dragMode) return;
        dragMode = null;
        panStart = null;
        canvas.style.cursor = 'default';
        scheduleRedraw();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        camera.pxPerCm = Math.max(4, Math.min(26, camera.pxPerCm * factor));
        scheduleRedraw();
    }, { passive: false });

    overlay.querySelector('[data-cam="fit"]')?.addEventListener('click', () => {
        fitCamera();
        renderNow();
    });

    overlay.querySelectorAll('[data-lens]').forEach(b => b.addEventListener('click', () => {
        data.lensType = b.dataset.lens;
        syncInputs();
        renderNow();
    }));

    overlay.querySelectorAll('[data-omode]').forEach(b => b.addEventListener('click', () => {
        data.objectMode = b.dataset.omode;
        syncInputs();
        renderNow();
    }));

    overlay.querySelectorAll('[data-opreset]').forEach(b => b.addEventListener('click', () => {
        const pr = OPTICS_PRESETS.find(p => p.id === b.dataset.opreset);
        if (!pr) return;
        data.lensType = pr.lensType;
        data.objectMode = pr.objectMode || 'arrow';
        data.F = pr.F; data.d = pr.d; data.h = pr.h;
        fitCamera();
        syncInputs();
        renderNow();
    }));

    ['F', 'd', 'h'].forEach(k => {
        overlay.querySelector(`[data-in="${k}"]`)?.addEventListener('input', (e) => {
            const v = parseFloat(String(e.target.value).replace(',', '.'));
            if (Number.isFinite(v) && v > 0) { data[k] = v; syncInputs(); scheduleRedraw(); }
        });
        overlay.querySelector(`[data-rng="${k}"]`)?.addEventListener('input', (e) => {
            data[k] = parseFloat(e.target.value);
            syncInputs();
            scheduleRedraw();
        });
    });

    overlay.querySelectorAll('[data-opt]').forEach(chk => chk.addEventListener('change', () => {
        data[chk.dataset.opt] = chk.checked;
        renderNow();
    }));

    const onResize = () => scheduleRedraw();
    const closeModal = () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', onResize);
        overlay.remove();
        activeOpticsOverlay = null;
    };
    const onKey = (e) => { if (e.key === 'Escape') closeModal(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
    overlay.querySelectorAll('[data-act="close"]').forEach(b => b.addEventListener('click', closeModal));
    overlay.querySelector('[data-act="save"]').addEventListener('click', () => {
        if (existingLayer) {
            const before = cloneLayersForAction([existingLayer]);
            Object.assign(existingLayer, data);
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
                    x: (vw / 2 - (canvasState.panX || 0)) / (canvasState.zoom || 1),
                    y: (vh / 2 - (canvasState.panY || 0)) / (canvasState.zoom || 1),
                };
            })();
            addOpticsToBoard(canvasState, data, vc);
        }
        closeModal();
    });

    requestAnimationFrame(() => {
        fitCamera();
        renderNow();
    });
}
