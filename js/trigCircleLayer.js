// --- START OF FILE js/trigCircleLayer.js ---
// Интерактивный «Тригонометрический круг» для уроков математики и ЕГЭ №13:
// табличные углы (рад/град), оси sin/cos/tg/ctg, отмеченные корни ●/○ с проекциями,
// вспомогательные прямые sin x = a / cos x = a, дуга отбора корней на отрезке [A; B]
// и автоматический расчёт корней на дуге с выводом на доску.

import { cloneLayersForAction, createTextImage } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

export const STANDARD_ANGLES = [
    { deg: 0,   num: 0,  den: 1, radLabel: '0',     degLabel: '0°',   cosLbl: '1',     sinLbl: '0' },
    { deg: 30,  num: 1,  den: 6, radLabel: 'π/6',   degLabel: '30°',  cosLbl: '√3/2',  sinLbl: '1/2' },
    { deg: 45,  num: 1,  den: 4, radLabel: 'π/4',   degLabel: '45°',  cosLbl: '√2/2',  sinLbl: '√2/2' },
    { deg: 60,  num: 1,  den: 3, radLabel: 'π/3',   degLabel: '60°',  cosLbl: '1/2',   sinLbl: '√3/2' },
    { deg: 90,  num: 1,  den: 2, radLabel: 'π/2',   degLabel: '90°',  cosLbl: '0',     sinLbl: '1' },
    { deg: 120, num: 2,  den: 3, radLabel: '2π/3',  degLabel: '120°', cosLbl: '−1/2',  sinLbl: '√3/2' },
    { deg: 135, num: 3,  den: 4, radLabel: '3π/4',  degLabel: '135°', cosLbl: '−√2/2', sinLbl: '√2/2' },
    { deg: 150, num: 5,  den: 6, radLabel: '5π/6',  degLabel: '150°', cosLbl: '−√3/2', sinLbl: '1/2' },
    { deg: 180, num: 1,  den: 1, radLabel: 'π',     degLabel: '180°', cosLbl: '−1',    sinLbl: '0' },
    { deg: 210, num: 7,  den: 6, radLabel: '7π/6',  degLabel: '210°', cosLbl: '−√3/2', sinLbl: '−1/2' },
    { deg: 225, num: 5,  den: 4, radLabel: '5π/4',  degLabel: '225°', cosLbl: '−√2/2', sinLbl: '−√2/2' },
    { deg: 240, num: 4,  den: 3, radLabel: '4π/3',  degLabel: '240°', cosLbl: '−1/2',  sinLbl: '−√3/2' },
    { deg: 270, num: 3,  den: 2, radLabel: '3π/2',  degLabel: '270°', cosLbl: '0',     sinLbl: '−1' },
    { deg: 300, num: 5,  den: 3, radLabel: '5π/3',  degLabel: '300°', cosLbl: '1/2',   sinLbl: '−√3/2' },
    { deg: 315, num: 7,  den: 4, radLabel: '7π/4',  degLabel: '315°', cosLbl: '√2/2',  sinLbl: '−√2/2' },
    { deg: 330, num: 11, den: 6, radLabel: '11π/6', degLabel: '330°', cosLbl: '√3/2',  sinLbl: '−1/2' },
];

export const ARC_PRESETS = [
    { label: '[π; 5π/2]',     start: 'π',      end: '5π/2' },
    { label: '[−2π; −π/2]',   start: '-2π',    end: '-π/2' },
    { label: '[3π/2; 3π]',    start: '3π/2',   end: '3π' },
    { label: '[−7π/2; −2π]',  start: '-7π/2',  end: '-2π' },
    { label: '[0; 2π]',       start: '0',      end: '2π' },
];

export const TRIG_PRESETS = [
    {
        id: 'rad-table',
        name: 'Табличные углы (радианы)',
        angleLabels: 'rad',
        showProjections: true,
        showTanCot: false,
        arcEnabled: false,
        arcStart: 'π',
        arcEnd: '5π/2',
        guideLine: null,
        points: [],
    },
    {
        id: 'deg-table',
        name: 'Табличные углы (градусы)',
        angleLabels: 'deg',
        showProjections: true,
        showTanCot: false,
        arcEnabled: false,
        arcStart: '0',
        arcEnd: '2π',
        guideLine: null,
        points: [],
    },
    {
        id: 'sin-half',
        name: 'Уравнение sin x = 1/2',
        angleLabels: 'rad',
        showProjections: true,
        showTanCot: false,
        arcEnabled: false,
        arcStart: '0',
        arcEnd: '2π',
        guideLine: { axis: 'sin', value: 0.5, label: '1/2' },
        points: [
            { rad: Math.PI / 6,     label: 'π/6',  filled: true },
            { rad: 5 * Math.PI / 6, label: '5π/6', filled: true },
        ],
    },
    {
        id: 'ege-arc',
        name: 'ЕГЭ №13: отбор на [π; 5π/2]',
        angleLabels: 'axes',
        showProjections: true,
        showTanCot: false,
        arcEnabled: true,
        arcStart: 'π',
        arcEnd: '5π/2',
        guideLine: { axis: 'sin', value: 0.5, label: '1/2' },
        points: [
            { rad: Math.PI / 6,     label: 'π/6',  filled: true },
            { rad: 5 * Math.PI / 6, label: '5π/6', filled: true },
        ],
    },
    {
        id: 'empty',
        name: 'Пустой единичный круг',
        angleLabels: 'axes',
        showProjections: false,
        showTanCot: false,
        arcEnabled: false,
        arcStart: '0',
        arcEnd: '2π',
        guideLine: null,
        points: [],
    },
];

function gcd(a, b) {
    let x = Math.abs(Math.round(a)), y = Math.abs(Math.round(b));
    while (y) { const t = x % y; x = y; y = t; }
    return x || 1;
}

// Парсит угол вида "5pi/6", "-3π/2", "pi", "0", "135°", "45deg" -> радианы
export function parseAngleExpr(raw) {
    let s = String(raw ?? '').trim()
        .replace(/,/g, '.')
        .replace(/[−–—]/g, '-')
        .replace(/\s+/g, '');
    if (!s) return null;

    if (s.endsWith('°') || /deg$/i.test(s)) {
        const num = Number(s.replace(/°|deg$/gi, ''));
        return Number.isFinite(num) ? (num * Math.PI) / 180 : null;
    }

    const piM = /^(-?\d*(?:\.\d+)?)?(?:π|pi)(?:\/(\d+(?:\.\d+)?))?$/i.exec(s);
    if (piM) {
        const coefStr = piM[1];
        const coef = !coefStr ? 1 : coefStr === '-' ? -1 : Number(coefStr);
        const den = piM[2] ? Number(piM[2]) : 1;
        if (Number.isFinite(coef) && den !== 0) return (coef * Math.PI) / den;
    }

    // Дробь без pi (считаем как радианы)
    const frac = /^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(s);
    if (frac && Number(frac[2]) !== 0) return Number(frac[1]) / Number(frac[2]);

    const direct = Number(s);
    if (Number.isFinite(direct)) return direct;
    return null;
}

// Красивое форматирование угла в радианах (если кратен π/12 -> точная дробь с π)
export function formatPiAngle(rad) {
    if (!Number.isFinite(rad)) return '';
    if (Math.abs(rad) < 1e-9) return '0';

    const ratio = rad / Math.PI;
    // Проверим кратность 1/12 (покрывает все табличные углы: /1, /2, /3, /4, /6, /12)
    const twelfths = Math.round(ratio * 12);
    if (Math.abs(ratio - twelfths / 12) < 1e-6) {
        const g = gcd(twelfths, 12);
        const n = twelfths / g;
        const d = 12 / g;
        const sign = n < 0 ? '−' : '';
        const absN = Math.abs(n);
        if (d === 1) return absN === 1 ? `${sign}π` : `${sign}${absN}π`;
        return absN === 1 ? `${sign}π/${d}` : `${sign}${absN}π/${d}`;
    }
    return `${Number(rad.toFixed(2))} рад`;
}

function normalizeAngle2Pi(rad) {
    const twoPi = Math.PI * 2;
    let r = rad % twoPi;
    if (r < -1e-9) r += twoPi;
    if (Math.abs(r - twoPi) < 1e-9) r = 0;
    return r;
}

function findStandardAngle(rad) {
    const norm = normalizeAngle2Pi(rad);
    return STANDARD_ANGLES.find(a => Math.abs(norm - (a.deg * Math.PI) / 180) < 1e-3) || null;
}

// Автоматический отбор всех отмеченных корней на дуге [arcStart; arcEnd]
export function findRootsOnArc(layer) {
    if (!layer || !layer.arcEnabled) return [];
    const start = parseAngleExpr(layer.arcStart);
    const end = parseAngleExpr(layer.arcEnd);
    if (start === null || end === null) return [];
    const lo = Math.min(start, end);
    const hi = Math.max(start, end);
    const twoPi = Math.PI * 2;
    const eps = 1e-6;
    const found = [];

    for (const pt of (layer.points || [])) {
        if (pt.filled === false) continue; // выколотые (ОДЗ) не входят в корни
        const base = normalizeAngle2Pi(pt.rad);
        const kMin = Math.floor((lo - base) / twoPi) - 1;
        const kMax = Math.ceil((hi - base) / twoPi) + 1;
        for (let k = kMin; k <= kMax; k++) {
            const candidate = base + k * twoPi;
            if (candidate >= lo - eps && candidate <= hi + eps) {
                found.push({ rad: candidate, label: formatPiAngle(candidate), point: pt });
            }
        }
    }

    found.sort((a, b) => a.rad - b.rad);
    // Убираем возможные дубликаты
    const unique = [];
    for (const item of found) {
        if (!unique.some(u => Math.abs(u.rad - item.rad) < 1e-5)) unique.push(item);
    }
    return unique;
}

export function createTrigCircleLayer(opts = {}) {
    const preset = TRIG_PRESETS.find(p => p.id === opts.presetId) || TRIG_PRESETS[0];
    const size = opts.width || 440;
    return {
        id: `trig_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'trigCircle',
        x: Math.round((opts.x || 0) - size / 2),
        y: Math.round((opts.y || 0) - size / 2),
        width: size,
        height: opts.height || size,
        rotation: 0,
        angleLabels: opts.angleLabels ?? preset.angleLabels ?? 'rad', // 'rad' | 'deg' | 'axes' | 'none'
        showProjections: opts.showProjections !== undefined ? !!opts.showProjections : preset.showProjections,
        showTanCot: opts.showTanCot !== undefined ? !!opts.showTanCot : preset.showTanCot,
        arcEnabled: opts.arcEnabled !== undefined ? !!opts.arcEnabled : preset.arcEnabled,
        arcStart: opts.arcStart ?? preset.arcStart ?? 'π',
        arcEnd: opts.arcEnd ?? preset.arcEnd ?? '5π/2',
        guideLine: opts.guideLine !== undefined ? opts.guideLine : (preset.guideLine ? { ...preset.guideLine } : null),
        transparentBg: !!opts.transparentBg,
        points: (opts.points || preset.points || []).map(p => ({ ...p })),
    };
}

export function addTrigCircleToBoard(canvasState, layer) {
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

function angleDiff(a, b) {
    return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function drawPillText(ctx, text, x, y, {
    font,
    color,
    bg,
    border = null,
    padX = 4,
    padY = 2,
    radius = 5,
}) {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width;
    const m = /([0-9.]+)px/.exec(font);
    const fs = m ? parseFloat(m[1]) : 11;
    const boxW = tw + padX * 2;
    const boxH = fs + padY * 2;

    if (bg) {
        drawRoundedRect(ctx, x - boxW / 2, y - boxH / 2, boxW, boxH, radius);
        ctx.fillStyle = bg;
        ctx.fill();
        if (border) {
            ctx.strokeStyle = border;
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
}

// Вычисляет позицию подписи снаружи окружности с учётом ширины текста, чтобы подписи не наезжали на круг
function computeOuterLabelPos(ctx, text, font, cx, cy, R, rad, gap) {
    ctx.font = font;
    const tw = ctx.measureText(text).width;
    const m = /([0-9.]+)px/.exec(font);
    const th = m ? parseFloat(m[1]) : 11;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const rx = R + gap + (tw / 2) * Math.abs(c);
    const ry = R + gap + (th / 2 + 2) * Math.abs(s);
    return { x: cx + rx * c, y: cy - ry * s };
}

// Чистая векторная отрисовка тригонометрической окружности
export function drawTrigCircleLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    const dark = theme === 'dark';
    const x = layer.x;
    const y = layer.y;
    const w = Math.max(180, layer.width || 440);
    const h = Math.max(180, layer.height || 440);
    const minSide = Math.min(w, h);
    const scale = Math.max(0.45, Math.min(1.6, minSide / 440));
    const cardBg = dark ? 'rgba(30, 41, 59, 0.94)' : 'rgba(255, 255, 255, 0.96)';

    const rootsOnArc = findRootsOnArc(layer);
    const hasFooter = layer.arcEnabled || (layer.points && layer.points.length > 0);
    const footerH = hasFooter ? Math.max(22, 30 * scale) : 0;

    const cx = x + w / 2;
    const cy = y + (h - footerH) / 2;
    const R = Math.max(46, Math.min(w, h - footerH) * 0.325);

    // Заранее собираем углы отмеченных точек и границ дуги, чтобы не было дублирования и каши в подписях
    const userPoints = Array.isArray(layer.points) ? layer.points : [];
    const arcBounds = [];
    if (layer.arcEnabled) {
        const a0 = parseAngleExpr(layer.arcStart);
        const a1 = parseAngleExpr(layer.arcEnd);
        if (a0 !== null && a1 !== null && Math.abs(a1 - a0) > 1e-6) {
            const lo = Math.min(a0, a1);
            const hi = Math.max(a0, a1);
            arcBounds.push({ ang: lo, lbl: formatPiAngle(lo), t: 0 });
            arcBounds.push({ ang: hi, lbl: formatPiAngle(hi), t: 1 });
        }
    }

    const isOccupiedByPoint = (rad) => userPoints.some(p => angleDiff(p.rad, rad) < 0.19);
    const isOccupiedByArcBound = (rad) => arcBounds.some(b => angleDiff(b.ang, rad) < 0.19);

    ctx.save();

    // Фон карточки
    if (!layer.transparentBg) {
        const rad = Math.min(16, 16 * scale);
        drawRoundedRect(ctx, x, y, w, h, rad);
        ctx.fillStyle = cardBg;
        ctx.fill();
        ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.3)' : 'rgba(15, 23, 42, 0.14)';
        ctx.lineWidth = 1.2 * scale;
        ctx.stroke();
    }

    // 1) Выделенная дуга отбора корней [A; B] (с мягким сектором и спиралью при > 2π)
    let spiralGrow = 0;
    if (layer.arcEnabled && arcBounds.length === 2) {
        const lo = arcBounds[0].ang;
        const hi = arcBounds[1].ang;
        const span = hi - lo;

        if (span < Math.PI * 2 - 1e-4) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, R, -lo, -hi, true);
            ctx.closePath();
            ctx.fillStyle = dark ? 'rgba(99, 102, 241, 0.14)' : 'rgba(99, 102, 241, 0.09)';
            ctx.fill();
            ctx.restore();
        }

        const steps = Math.max(36, Math.ceil((span / (Math.PI * 2)) * 90));
        spiralGrow = span > Math.PI * 1.95 ? 7 * scale : 0;
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const ang = lo + span * t;
            const rr = R + (spiralGrow ? (t - 0.3) * spiralGrow : 0);
            const px = cx + rr * Math.cos(ang);
            const py = cy - rr * Math.sin(ang);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = dark ? '#818cf8' : '#4f46e5';
        ctx.lineWidth = Math.max(3, 5.2 * scale);
        ctx.lineCap = 'round';
        ctx.stroke();

        // Маркеры граничных точек отрезка (подписи рисуем после осей/сетки, чтобы ничего не перекрывало)
        arcBounds.forEach((b) => {
            const rr = R + (spiralGrow ? (b.t - 0.3) * spiralGrow : 0);
            const bx = cx + rr * Math.cos(b.ang);
            const by = cy - rr * Math.sin(b.ang);
            ctx.beginPath();
            ctx.arc(bx, by, Math.max(3.5, 5 * scale), 0, Math.PI * 2);
            ctx.fillStyle = dark ? '#38bdf8' : '#0284c7';
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.4 * scale;
            ctx.stroke();
        });
        ctx.restore();
    }

    // 2) Лучи табличных углов (тонкая вспомогательная сетка)
    if (layer.angleLabels === 'rad' || layer.angleLabels === 'deg') {
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)';
        ctx.lineWidth = Math.max(0.7, 1 * scale);
        for (const a of STANDARD_ANGLES) {
            if (a.deg % 90 === 0) continue;
            const rad = (a.deg * Math.PI) / 180;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + R * Math.cos(rad), cy - R * Math.sin(rad));
            ctx.stroke();
        }
        ctx.restore();
    }

    // 3) Оси cos x и sin x со стрелками
    const axisLen = R * 1.3;
    const axisColor = dark ? '#94a3b8' : '#334155';
    ctx.save();
    ctx.strokeStyle = axisColor;
    ctx.fillStyle = axisColor;
    ctx.lineWidth = Math.max(1.2, 1.8 * scale);

    ctx.beginPath();
    ctx.moveTo(cx - axisLen, cy);
    ctx.lineTo(cx + axisLen, cy);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy + axisLen);
    ctx.lineTo(cx, cy - axisLen);
    ctx.stroke();

    const arr = Math.max(5, 8 * scale);
    ctx.beginPath();
    ctx.moveTo(cx + axisLen + 2 * scale, cy);
    ctx.lineTo(cx + axisLen - arr, cy - arr * 0.45);
    ctx.lineTo(cx + axisLen - arr, cy + arr * 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, cy - axisLen - 2 * scale);
    ctx.lineTo(cx - arr * 0.45, cy - axisLen + arr);
    ctx.lineTo(cx + arr * 0.45, cy - axisLen + arr);
    ctx.closePath();
    ctx.fill();

    ctx.font = `italic 700 ${Math.max(10, Math.round(13.5 * scale))}px Inter, Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('cos', cx + axisLen + 5 * scale, cy + 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('sin', cx + 18 * scale, cy - axisLen + 5 * scale);

    // Опциональные касательные оси tg (x = 1) и ctg (y = 1)
    if (layer.showTanCot) {
        ctx.strokeStyle = dark ? 'rgba(245, 158, 11, 0.55)' : 'rgba(217, 119, 6, 0.55)';
        ctx.setLineDash([4 * scale, 4 * scale]);
        ctx.lineWidth = Math.max(1, 1.3 * scale);
        ctx.beginPath();
        ctx.moveTo(cx + R, cy - axisLen * 0.92);
        ctx.lineTo(cx + R, cy + axisLen * 0.92);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - axisLen * 0.92, cy - R);
        ctx.lineTo(cx + axisLen * 0.92, cy - R);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = dark ? '#fbbf24' : '#b45309';
        ctx.font = `italic 700 ${Math.max(9.5, Math.round(11.5 * scale))}px Inter, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('tg', cx + R + 4 * scale, cy - axisLen * 0.86);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText('ctg', cx + axisLen * 0.9, cy - R - 4 * scale);
    }
    ctx.restore();

    // 4) Сама единичная окружность
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = dark ? '#cbd5e1' : '#1e293b';
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    ctx.stroke();

    // 5) Вспомогательная прямая уравнения (sin x = a или cos x = a)
    const guide = (layer.guideLine && Number.isFinite(layer.guideLine.value)) ? layer.guideLine : null;
    if (guide) {
        ctx.save();
        ctx.strokeStyle = dark ? '#f472b6' : '#db2777';
        ctx.lineWidth = Math.max(1.2, 1.8 * scale);
        ctx.setLineDash([6 * scale, 4 * scale]);
        ctx.beginPath();
        const gFont = `700 ${Math.max(9.5, Math.round(11 * scale))}px Inter, sans-serif`;
        if (guide.axis === 'sin') {
            const ly = cy - guide.value * R;
            ctx.moveTo(cx - R * 1.12, ly);
            ctx.lineTo(cx + R * 1.12, ly);
            ctx.stroke();
            ctx.setLineDash([]);
            // Подпись аккуратной плашкой правее оси sin и выше линии (или ниже, если линия близко к верху)
            const labelY = guide.value > 0.72 ? ly + 13 * scale : ly - 13 * scale;
            drawPillText(ctx, `sin = ${guide.label ?? guide.value}`, cx + 36 * scale, labelY, {
                font: gFont,
                color: dark ? '#f9a8d4' : '#be185d',
                bg: dark ? 'rgba(30, 41, 59, 0.92)' : 'rgba(255, 255, 255, 0.94)',
                border: dark ? 'rgba(244, 114, 182, 0.35)' : 'rgba(219, 39, 119, 0.25)',
                padX: 5 * scale,
                padY: 2 * scale,
                radius: 6 * scale,
            });
        } else {
            const lx = cx + guide.value * R;
            ctx.moveTo(lx, cy - R * 1.12);
            ctx.lineTo(lx, cy + R * 1.12);
            ctx.stroke();
            ctx.setLineDash([]);
            const labelX = guide.value > 0.55 ? lx - 36 * scale : lx + 36 * scale;
            drawPillText(ctx, `cos = ${guide.label ?? guide.value}`, labelX, cy - 16 * scale, {
                font: gFont,
                color: dark ? '#f9a8d4' : '#be185d',
                bg: dark ? 'rgba(30, 41, 59, 0.92)' : 'rgba(255, 255, 255, 0.94)',
                border: dark ? 'rgba(244, 114, 182, 0.35)' : 'rgba(219, 39, 119, 0.25)',
                padX: 5 * scale,
                padY: 2 * scale,
                radius: 6 * scale,
            });
        }
        ctx.restore();
    }

    // 6) Подписи табличных углов (пропускаем углы, где уже есть отмеченные пользователем точки или границы дуги!)
    if (layer.angleLabels !== 'none') {
        const list = layer.angleLabels === 'axes'
            ? STANDARD_ANGLES.filter(a => a.deg % 90 === 0)
            : STANDARD_ANGLES;
        const lblFs = Math.max(8.5, Math.round((layer.angleLabels === 'axes' ? 11.5 : 10.5) * scale));
        const lblFont = `600 ${lblFs}px Inter, Roboto, sans-serif`;

        for (const a of list) {
            const rad = (a.deg * Math.PI) / 180;
            const px = cx + R * Math.cos(rad);
            const py = cy - R * Math.sin(rad);

            // Маленькая засечка на окружности
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.8, 2.4 * scale), 0, Math.PI * 2);
            ctx.fillStyle = dark ? '#64748b' : '#94a3b8';
            ctx.fill();

            // Если в этом месте уже стоит пользовательская точка или граница дуги — не накладываем серую подпись!
            if (isOccupiedByPoint(rad) || isOccupiedByArcBound(rad)) continue;

            const txt = layer.angleLabels === 'deg' ? a.degLabel : a.radLabel;
            const pos = computeOuterLabelPos(ctx, txt, lblFont, cx, cy, R, rad, 11 * scale);
            let lx = pos.x;
            let ly = pos.y;
            if (a.deg === 0) ly += 11 * scale;
            if (a.deg === 90) lx -= 14 * scale;
            if (a.deg === 180) ly += 11 * scale;
            if (a.deg === 270) lx += 16 * scale;

            ctx.font = lblFont;
            ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(txt, lx, ly);
        }
    }

    // 6b) Подписи границ дуги (если не совпадают с отмеченной точкой)
    if (layer.arcEnabled && arcBounds.length === 2) {
        const bFont = `700 ${Math.max(9.5, Math.round(11.5 * scale))}px Inter, Roboto, sans-serif`;
        arcBounds.forEach((b) => {
            if (isOccupiedByPoint(b.ang)) return;
            const rr = R + (spiralGrow ? (b.t - 0.3) * spiralGrow : 0);
            const pos = computeOuterLabelPos(ctx, b.lbl, bFont, cx, cy, rr, b.ang, 12 * scale);
            drawPillText(ctx, b.lbl, pos.x, pos.y, {
                font: bFont,
                color: dark ? '#7dd3fc' : '#0369a1',
                bg: dark ? 'rgba(14, 165, 233, 0.18)' : 'rgba(224, 242, 254, 0.94)',
                border: dark ? 'rgba(56, 189, 248, 0.4)' : 'rgba(2, 132, 199, 0.3)',
                padX: 5 * scale,
                padY: 2 * scale,
                radius: 6 * scale,
            });
        });
    }

    // 7) Отмеченные точки (корни и выколотые ОДЗ) + дедуплицированные проекции на оси
    const dotR = Math.max(4, 6 * scale);
    const drawnCosVals = [];
    const drawnSinVals = [];

    // Сначала линии проекций и радиусы (чтобы точки и подписи всегда были сверху и ничего не перечёркивало текст)
    for (const pt of userPoints) {
        const rad = Number(pt.rad) || 0;
        const px = cx + R * Math.cos(rad);
        const py = cy - R * Math.sin(rad);

        if (layer.showProjections) {
            ctx.save();
            ctx.strokeStyle = dark ? 'rgba(167, 139, 250, 0.5)' : 'rgba(99, 102, 241, 0.42)';
            ctx.lineWidth = Math.max(1, 1.3 * scale);
            ctx.setLineDash([4 * scale, 3 * scale]);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px, cy);
            ctx.moveTo(px, py);
            ctx.lineTo(cx, py);
            ctx.stroke();
            ctx.restore();
        }

        // Радиус-вектор
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(px, py);
        ctx.strokeStyle = pt.filled === false
            ? (dark ? 'rgba(248, 113, 113, 0.55)' : 'rgba(220, 38, 38, 0.45)')
            : (dark ? 'rgba(167, 139, 250, 0.7)' : 'rgba(99, 102, 241, 0.65)');
        ctx.lineWidth = Math.max(1.2, 1.8 * scale);
        ctx.stroke();
    }

    // Затем аккуратные дедуплицированные подписи проекций на осях cos и sin
    if (layer.showProjections) {
        const projFont = `600 ${Math.max(8.5, Math.round(10 * scale))}px Inter, sans-serif`;
        const pillBg = dark ? 'rgba(30, 41, 59, 0.92)' : 'rgba(255, 255, 255, 0.94)';
        const projColor = dark ? '#c4b5fd' : '#4338ca';

        for (const pt of userPoints) {
            const rad = Number(pt.rad) || 0;
            const cVal = Math.cos(rad);
            const sVal = Math.sin(rad);
            if (Math.abs(sVal) <= 0.05 || Math.abs(cVal) <= 0.05) continue;

            const px = cx + R * cVal;
            const py = cy - R * sVal;
            const std = findStandardAngle(rad);

            // Проекция на ось cos (пропускаем если уже рисовали эту координату или есть guideLine на ней)
            const cosCoveredByGuide = guide && guide.axis === 'cos' && Math.abs(guide.value - cVal) < 0.03;
            if (!cosCoveredByGuide && !drawnCosVals.some(v => Math.abs(v - cVal) < 0.04)) {
                drawnCosVals.push(cVal);
                const cosTxt = std ? std.cosLbl : Number(cVal.toFixed(2)).toString();
                const ty = py < cy ? cy + 12 * scale : cy - 12 * scale;
                drawPillText(ctx, cosTxt, px, ty, {
                    font: projFont,
                    color: projColor,
                    bg: pillBg,
                    padX: 3.5 * scale,
                    padY: 1.5 * scale,
                    radius: 4 * scale,
                });
            }

            // Проекция на ось sin (пропускаем если уже рисовали эту высоту или есть guideLine на ней!)
            const sinCoveredByGuide = guide && guide.axis === 'sin' && Math.abs(guide.value - sVal) < 0.03;
            if (!sinCoveredByGuide && !drawnSinVals.some(v => Math.abs(v - sVal) < 0.04)) {
                drawnSinVals.push(sVal);
                const sinTxt = std ? std.sinLbl : Number(sVal.toFixed(2)).toString();
                const tx = px > cx ? cx - 18 * scale : cx + 18 * scale;
                drawPillText(ctx, sinTxt, tx, py, {
                    font: projFont,
                    color: projColor,
                    bg: pillBg,
                    padX: 3.5 * scale,
                    padY: 1.5 * scale,
                    radius: 4 * scale,
                });
            }
        }
    }

    // И наконец сами точки ● / ○ и их чёткие неперекрывающиеся подписи
    const ptFont = `700 ${Math.max(9.5, Math.round(12 * scale))}px Inter, Roboto, sans-serif`;
    for (const pt of userPoints) {
        const rad = Number(pt.rad) || 0;
        const px = cx + R * Math.cos(rad);
        const py = cy - R * Math.sin(rad);

        ctx.beginPath();
        ctx.arc(px, py, dotR, 0, Math.PI * 2);
        if (pt.filled === false) {
            ctx.fillStyle = dark ? '#1e293b' : '#ffffff';
            ctx.fill();
            ctx.strokeStyle = dark ? '#fb7185' : '#dc2626';
            ctx.lineWidth = Math.max(1.8, 2.5 * scale);
            ctx.stroke();
        } else {
            ctx.fillStyle = dark ? '#a78bfa' : '#4f46e5';
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(1.4, 2 * scale);
            ctx.stroke();
        }

        const matchedArc = layer.arcEnabled
            ? rootsOnArc.filter(r => r.point === pt).map(r => r.label).join(', ')
            : '';
        const ptLabel = matchedArc || pt.label || formatPiAngle(rad);
        if (ptLabel) {
            const pos = computeOuterLabelPos(ctx, ptLabel, ptFont, cx, cy, R, rad, 13 * scale);
            drawPillText(ctx, ptLabel, pos.x, pos.y, {
                font: ptFont,
                color: pt.filled === false
                    ? (dark ? '#fda4af' : '#dc2626')
                    : (dark ? '#e0e7ff' : '#312e81'),
                bg: pt.filled === false
                    ? (dark ? 'rgba(220, 38, 38, 0.2)' : 'rgba(254, 226, 226, 0.92)')
                    : (dark ? 'rgba(79, 70, 229, 0.26)' : 'rgba(238, 242, 255, 0.94)'),
                border: pt.filled === false
                    ? (dark ? 'rgba(251, 113, 133, 0.4)' : 'rgba(220, 38, 38, 0.25)')
                    : (dark ? 'rgba(167, 139, 250, 0.4)' : 'rgba(79, 70, 229, 0.25)'),
                padX: 5 * scale,
                padY: 2 * scale,
                radius: 6 * scale,
            });
        }
    }

    // 8) Подпись внизу (отобранные корни на дуге или отмеченные точки)
    if (hasFooter) {
        let footText = '';
        if (layer.arcEnabled) {
            const listStr = rootsOnArc.length ? rootsOnArc.map(r => r.label).join('; ') : '∅';
            footText = `Корни на [${layer.arcStart}; ${layer.arcEnd}]: ${listStr}`;
        } else if (layer.points && layer.points.length) {
            const listStr = layer.points.map(p => `${p.filled === false ? '≠' : ''}${p.label || formatPiAngle(p.rad)}`).join('; ');
            footText = `Точки: ${listStr}`;
        }
        if (footText) {
            let fs = Math.max(9.5, Math.round(13 * scale));
            ctx.font = `600 ${fs}px Inter, Roboto, sans-serif`;
            while (fs > 8 && ctx.measureText(footText).width > w - 24 * scale) {
                fs -= 0.5;
                ctx.font = `600 ${fs}px Inter, Roboto, sans-serif`;
            }
            ctx.fillStyle = dark ? '#c4b5fd' : '#4338ca';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(footText, cx, y + h - footerH / 2 - 2 * scale);
        }
    }

    ctx.restore();
}

// Экспорт корней/точек на доску отдельным текстовым слоем
export async function exportTrigRootsToBoard(canvasState, layer) {
    if (!canvasState || !layer) return;
    let text = '';
    if (layer.arcEnabled) {
        const roots = findRootsOnArc(layer);
        text = `Корни на [${layer.arcStart}; ${layer.arcEnd}]: ${roots.length ? roots.map(r => r.label).join('; ') : '∅'}`;
    } else if (layer.points && layer.points.length) {
        text = `Точки: ${layer.points.map(p => p.label || formatPiAngle(p.rad)).join('; ')}`;
    } else {
        text = 'sin²x + cos²x = 1';
    }

    const isDark = document.body.classList.contains('dark-theme');
    const textLayer = {
        type: 'text',
        id: `trigans_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        x: Math.round(layer.x + 10),
        y: Math.round(layer.y + (layer.height || 440) + 12),
        width: Math.max(240, text.length * 13 + 34),
        height: 46,
        content: `<div>${text.replace(/</g, '&lt;')}</div>`,
        color: isDark ? '#c4b5fd' : '#3730a3',
        fontSize: 21,
        fontFamily: "'Roboto', sans-serif",
        align: 'left',
        fontWeight: 'bold',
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

// --- Живой инлайн-редактор тригонометрического круга ---
let activeTrigSession = null;

export function finishInlineTrigEditing(commit = true) {
    if (activeTrigSession) activeTrigSession.finish(commit);
}

export function startInlineTrigEditing(canvasState, layer) {
    if (!canvasState || !layer) return;
    if (activeTrigSession && activeTrigSession.layer.id === layer.id) return;
    if (activeTrigSession) activeTrigSession.finish(true);

    if (!Array.isArray(layer.points)) layer.points = [];
    const before = cloneLayersForAction([layer]);
    canvasState.isEditingWidget = true;
    canvasState.selectedLayers = [layer];
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();

    const panel = document.createElement('div');
    panel.className = 'lt-math-editor lt-trig-editor';

    const syncBoard = () => {
        if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
        if (canvasState.redraw) canvasState.redraw();
    };

    const hasAngle = (deg) => {
        const rad = (deg * Math.PI) / 180;
        return layer.points.some(p => Math.abs(normalizeAngle2Pi(p.rad) - normalizeAngle2Pi(rad)) < 1e-3);
    };

    const toggleStandardAngle = (a) => {
        const rad = (a.deg * Math.PI) / 180;
        const idx = layer.points.findIndex(p => Math.abs(normalizeAngle2Pi(p.rad) - normalizeAngle2Pi(rad)) < 1e-3);
        if (idx >= 0) {
            layer.points.splice(idx, 1);
        } else {
            layer.points.push({ rad, label: a.radLabel, filled: true });
        }
    };

    const applyEquationQuick = (axis, value, label) => {
        layer.guideLine = { axis, value, label };
        const pts = [];
        if (axis === 'sin') {
            const a1 = Math.asin(value);
            const a2 = Math.PI - a1;
            pts.push({ rad: normalizeAngle2Pi(a1), label: formatPiAngle(normalizeAngle2Pi(a1)), filled: true });
            if (Math.abs(normalizeAngle2Pi(a1) - normalizeAngle2Pi(a2)) > 1e-4) {
                pts.push({ rad: normalizeAngle2Pi(a2), label: formatPiAngle(normalizeAngle2Pi(a2)), filled: true });
            }
        } else {
            const a1 = Math.acos(value);
            const a2 = -a1;
            pts.push({ rad: normalizeAngle2Pi(a1), label: formatPiAngle(normalizeAngle2Pi(a1)), filled: true });
            if (Math.abs(normalizeAngle2Pi(a1) - normalizeAngle2Pi(a2)) > 1e-4) {
                pts.push({ rad: normalizeAngle2Pi(a2), label: formatPiAngle(normalizeAngle2Pi(a2)), filled: true });
            }
        }
        layer.points = pts;
        layer.showProjections = true;
    };

    const render = () => {
        const roots = findRootsOnArc(layer);
        const modeLabels = { rad: 'Радианы', deg: 'Градусы', axes: 'Только оси', none: 'Скрыть углы' };

        panel.innerHTML = `
            <div class="lt-inline-bar">
                <div class="lt-dd" id="ltTrigPresetDd">
                    <button type="button" class="lt-dd-btn">
                        <span>Шаблон</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu">
                        ${TRIG_PRESETS.map(p => `<button type="button" class="lt-dd-opt" data-preset="${p.id}">${p.name}</button>`).join('')}
                    </div>
                </div>

                <div class="lt-dd" id="ltTrigModeDd">
                    <button type="button" class="lt-dd-btn">
                        <span>${modeLabels[layer.angleLabels] || 'Радианы'}</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu">
                        ${Object.entries(modeLabels).map(([id, name]) => `
                            <button type="button" class="lt-dd-opt ${layer.angleLabels === id ? 'is-selected' : ''}" data-amode="${id}">${name}</button>
                        `).join('')}
                    </div>
                </div>

                <button type="button" class="lt-mini-btn ${layer.showProjections ? 'active' : ''}" data-act="proj">Проекции</button>
                <button type="button" class="lt-mini-btn ${layer.showTanCot ? 'active' : ''}" data-act="tancot">tg/ctg</button>
                <button type="button" class="lt-mini-btn ${layer.transparentBg ? 'active' : ''}" data-act="bg">Без фона</button>

                <div style="flex:1"></div>
                <button type="button" class="lt-done-btn" data-act="done" title="Готово (Esc)">✓ Готово</button>
            </div>

            <div class="lt-math-body">
                <div class="lt-math-section">
                    <div class="lt-math-sec-head">
                        <span>Быстрые уравнения (прямая + корни)</span>
                        ${layer.guideLine ? `<button type="button" class="lt-mini-btn" data-act="clear-guide">Убрать прямую</button>` : ''}
                    </div>
                    <div class="lt-trig-eq-row">
                        <button type="button" class="lt-chip" data-eq="sin:0.5:1/2">sin = 1/2</button>
                        <button type="button" class="lt-chip" data-eq="sin:0.70710678:√2/2">sin = √2/2</button>
                        <button type="button" class="lt-chip" data-eq="sin:0.8660254:√3/2">sin = √3/2</button>
                        <button type="button" class="lt-chip" data-eq="sin:-0.5:−1/2">sin = −1/2</button>
                        <button type="button" class="lt-chip" data-eq="cos:0.5:1/2">cos = 1/2</button>
                        <button type="button" class="lt-chip" data-eq="cos:-0.5:−1/2">cos = −1/2</button>
                    </div>
                </div>

                <div class="lt-math-section">
                    <div class="lt-math-sec-head">
                        <span>Отметить точки на окружности</span>
                        <div class="lt-math-quick">
                            <input type="text" class="lt-tpl-input lt-compact-in" data-el="customAngIn" placeholder="-5π/6 или 120°">
                            <button type="button" class="lt-mini-btn active" data-act="add-ang-filled">+ ●</button>
                            <button type="button" class="lt-mini-btn" data-act="add-ang-hollow">+ ○</button>
                            ${layer.points.length ? `<button type="button" class="lt-mini-btn lt-btn-danger-soft" data-act="clear-pts">Сброс</button>` : ''}
                        </div>
                    </div>
                    <div class="lt-trig-angle-grid">
                        ${STANDARD_ANGLES.map((a, idx) => `
                            <button type="button" class="lt-trig-ang-btn ${hasAngle(a.deg) ? 'active' : ''}" data-std="${idx}" title="sin=${a.sinLbl}, cos=${a.cosLbl}">${a.radLabel}</button>
                        `).join('')}
                    </div>
                    ${layer.points.length ? `
                        <div class="lt-int-points-list">
                            ${layer.points.map((pt, idx) => `
                                <div class="lt-int-pt-chip" data-tpt="${idx}">
                                    <button type="button" class="lt-pt-dot ${pt.filled !== false ? 'is-filled' : 'is-hollow'}" data-tpt-act="toggle" title="Переключить ● / ○ (ОДЗ)"></button>
                                    <span class="lt-tpt-lbl">${pt.label || formatPiAngle(pt.rad)}</span>
                                    <button type="button" class="lt-pt-del" data-tpt-act="del">&times;</button>
                                </div>
                            `).join('')}
                        </div>
                    ` : ''}
                </div>

                <div class="lt-math-section">
                    <div class="lt-math-sec-head">
                        <label class="lt-arc-toggle">
                            <input type="checkbox" data-el="arcCheck" ${layer.arcEnabled ? 'checked' : ''}>
                            <span>Дуга отбора корней (отрезок [A; B])</span>
                        </label>
                    </div>
                    ${layer.arcEnabled ? `
                        <div class="lt-arc-controls">
                            <input type="text" class="lt-tpl-input lt-compact-in" data-el="arcStartIn" value="${String(layer.arcStart || '').replace(/"/g, '&quot;')}" placeholder="Начало (π)">
                            <span>до</span>
                            <input type="text" class="lt-tpl-input lt-compact-in" data-el="arcEndIn" value="${String(layer.arcEnd || '').replace(/"/g, '&quot;')}" placeholder="Конец (5π/2)">
                        </div>
                        <div class="lt-trig-eq-row">
                            ${ARC_PRESETS.map((ap, idx) => `<button type="button" class="lt-chip" data-arcp="${idx}">${ap.label}</button>`).join('')}
                        </div>
                    ` : ''}
                </div>

                <div class="lt-math-ansbar">
                    <span class="lt-math-ans-text">
                        ${layer.arcEnabled
                            ? `Корни на [${layer.arcStart}; ${layer.arcEnd}]: ${roots.length ? roots.map(r => r.label).join('; ') : '∅'}`
                            : (layer.points.length ? `Отмечено точек: ${layer.points.length}` : 'Кликните углы выше или выберите уравнение')}
                    </span>
                    <button type="button" class="lt-mini-btn active" data-act="export-roots">На доску</button>
                </div>
            </div>
        `;

        // Дропдауны
        const closeDds = () => panel.querySelectorAll('.lt-dd.open').forEach(d => d.classList.remove('open'));
        panel.querySelectorAll('.lt-dd').forEach(dd => {
            dd.querySelector('.lt-dd-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                const was = dd.classList.contains('open');
                closeDds();
                if (!was) dd.classList.add('open');
            });
        });

        panel.querySelectorAll('[data-preset]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const pr = TRIG_PRESETS.find(p => p.id === btn.dataset.preset);
                if (pr) {
                    layer.angleLabels = pr.angleLabels;
                    layer.showProjections = pr.showProjections;
                    layer.showTanCot = pr.showTanCot;
                    layer.arcEnabled = pr.arcEnabled;
                    layer.arcStart = pr.arcStart;
                    layer.arcEnd = pr.arcEnd;
                    layer.guideLine = pr.guideLine ? { ...pr.guideLine } : null;
                    layer.points = (pr.points || []).map(p => ({ ...p }));
                    syncBoard();
                    render();
                }
            });
        });

        panel.querySelectorAll('[data-amode]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                layer.angleLabels = btn.dataset.amode;
                syncBoard();
                render();
            });
        });

        panel.querySelectorAll('[data-std]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const a = STANDARD_ANGLES[Number(btn.dataset.std)];
                if (a) { toggleStandardAngle(a); syncBoard(); render(); }
            });
        });

        panel.querySelectorAll('[data-eq]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const [axis, valStr, lbl] = btn.dataset.eq.split(':');
                applyEquationQuick(axis, Number(valStr), lbl);
                syncBoard();
                render();
            });
        });

        panel.querySelectorAll('[data-tpt-act]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const idx = Number(btn.closest('[data-tpt]').dataset.tpt);
                const act = btn.dataset.tptAct;
                if (!layer.points[idx]) return;
                if (act === 'toggle') layer.points[idx].filled = layer.points[idx].filled === false;
                else if (act === 'del') layer.points.splice(idx, 1);
                syncBoard();
                render();
            });
        });

        const customAngIn = panel.querySelector('[data-el="customAngIn"]');
        const addCustomAng = (filled) => {
            const raw = customAngIn.value.trim();
            const rad = parseAngleExpr(raw);
            if (rad === null) return;
            layer.points.push({ rad, label: formatPiAngle(rad), filled });
            syncBoard();
            render();
        };
        customAngIn.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') { e.preventDefault(); addCustomAng(true); }
            if (e.key === 'Escape') { e.preventDefault(); finish(true); }
        });

        const arcCheck = panel.querySelector('[data-el="arcCheck"]');
        arcCheck.addEventListener('change', () => {
            layer.arcEnabled = arcCheck.checked;
            syncBoard();
            render();
        });

        const arcStartIn = panel.querySelector('[data-el="arcStartIn"]');
        const arcEndIn = panel.querySelector('[data-el="arcEndIn"]');
        if (arcStartIn && arcEndIn) {
            const onArcInput = () => {
                layer.arcStart = arcStartIn.value.trim();
                layer.arcEnd = arcEndIn.value.trim();
                syncBoard();
                const r = findRootsOnArc(layer);
                const ans = panel.querySelector('.lt-math-ans-text');
                if (ans) ans.textContent = `Корни на [${layer.arcStart}; ${layer.arcEnd}]: ${r.length ? r.map(x => x.label).join('; ') : '∅'}`;
            };
            arcStartIn.addEventListener('input', onArcInput);
            arcEndIn.addEventListener('input', onArcInput);
            [arcStartIn, arcEndIn].forEach(el => el.addEventListener('keydown', e => e.stopPropagation()));
        }

        panel.querySelectorAll('[data-arcp]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const ap = ARC_PRESETS[Number(btn.dataset.arcp)];
                if (ap) {
                    layer.arcStart = ap.start;
                    layer.arcEnd = ap.end;
                    syncBoard();
                    render();
                }
            });
        });

        panel.querySelectorAll('[data-act]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const act = btn.dataset.act;
                if (act === 'proj') { layer.showProjections = !layer.showProjections; syncBoard(); render(); }
                else if (act === 'tancot') { layer.showTanCot = !layer.showTanCot; syncBoard(); render(); }
                else if (act === 'bg') { layer.transparentBg = !layer.transparentBg; syncBoard(); render(); }
                else if (act === 'clear-guide') { layer.guideLine = null; syncBoard(); render(); }
                else if (act === 'clear-pts') { layer.points = []; layer.guideLine = null; syncBoard(); render(); }
                else if (act === 'add-ang-filled') addCustomAng(true);
                else if (act === 'add-ang-hollow') addCustomAng(false);
                else if (act === 'export-roots') exportTrigRootsToBoard(canvasState, layer);
                else if (act === 'done') finish(true);
            });
        });
    };

    const position = () => {
        const zoom = canvasState.zoom || 1;
        const rect = canvasState.canvas ? canvasState.canvas.getBoundingClientRect() : { left: 0, top: 0 };
        const panelW = Math.min(420, window.innerWidth - 24);
        const layerRight = rect.left + (layer.x + (layer.width || 440)) * zoom + (canvasState.panX || 0) + 14;
        const layerLeft = rect.left + layer.x * zoom + (canvasState.panX || 0) - panelW - 14;
        const chosenLeft = layerRight + panelW + 12 < window.innerWidth
            ? layerRight
            : (layerLeft > 12 ? layerLeft : Math.max(12, window.innerWidth - panelW - 12));
        const rawTop = rect.top + layer.y * zoom + (canvasState.panY || 0);
        panel.style.width = `${panelW}px`;
        panel.style.left = `${Math.round(chosenLeft)}px`;
        panel.style.top = `${Math.round(Math.max(12, Math.min(window.innerHeight - 440, rawTop)))}px`;
    };

    ['pointerdown', 'mousedown', 'wheel'].forEach(ev => {
        panel.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev !== 'wheel' });
    });
    panel.addEventListener('click', (e) => {
        if (!e.target.closest('.lt-dd')) {
            panel.querySelectorAll('.lt-dd.open').forEach(d => d.classList.remove('open'));
        }
    });

    document.body.appendChild(panel);
    position();
    render();

    const onOutside = (e) => {
        if (!panel.contains(e.target)) finish(true);
    };
    const onEsc = (e) => {
        if (e.key === 'Escape') finish(true);
    };
    setTimeout(() => {
        if (activeTrigSession && activeTrigSession.el === panel) {
            window.addEventListener('pointerdown', onOutside, true);
            window.addEventListener('keydown', onEsc, true);
        }
    }, 30);

    function finish(commit) {
        if (!activeTrigSession || activeTrigSession.el !== panel) return;
        window.removeEventListener('pointerdown', onOutside, true);
        window.removeEventListener('keydown', onEsc, true);
        panel.remove();
        activeTrigSession = null;

        canvasState.isEditingWidget = false;
        if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
        if (commit && canvasState.saveState) {
            const after = cloneLayersForAction([layer]);
            if (JSON.stringify(before) !== JSON.stringify(after)) {
                canvasState.saveState({ type: 'update', before, after });
            }
        }
        if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
        if (canvasState.redraw) canvasState.redraw();
        if (canvasState.saveViewState) canvasState.saveViewState();
    }

    activeTrigSession = { layer, el: panel, finish };
}

export function openNewTrigCircle(canvasState, opts = {}) {
    const layer = createTrigCircleLayer(opts);
    addTrigCircleToBoard(canvasState, layer);
    startInlineTrigEditing(canvasState, layer);
    return layer;
}
// --- END OF FILE js/trigCircleLayer.js ---
