// --- START OF FILE js/intervalLineLayer.js ---
// Интерактивный инструмент «Метод интервалов» (числовая прямая):
// точки ●/○, чётная кратность (петелька), дуги, знаки +/-, верхняя и нижняя штриховка (системы),
// авто-расстановка знаков, авто-формирование ответа x ∈ ... и вывод ответа на доску.

import { cloneLayersForAction, createTextImage } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

export const INTERVAL_PRESETS = [
    {
        id: 'quad',
        name: 'Квадратное неравенство',
        axisLabel: 'x',
        showArcs: true,
        showBottomHatch: false,
        showAnswer: true,
        points: [
            { label: '-2', value: -2, filled: true, even: false },
            { label: '3',  value: 3,  filled: true, even: false },
        ],
        intervals: [
            { sign: '+', topHatch: true,  bottomHatch: false },
            { sign: '-', topHatch: false, bottomHatch: false },
            { sign: '+', topHatch: true,  bottomHatch: false },
        ],
    },
    {
        id: 'rational',
        name: 'Рациональное (с ОДЗ ○)',
        axisLabel: 'x',
        showArcs: true,
        showBottomHatch: false,
        showAnswer: true,
        points: [
            { label: '-3', value: -3, filled: true,  even: false },
            { label: '1',  value: 1,  filled: false, even: false },
            { label: '4',  value: 4,  filled: true,  even: false },
        ],
        intervals: [
            { sign: '-', topHatch: false, bottomHatch: false },
            { sign: '+', topHatch: true,  bottomHatch: false },
            { sign: '-', topHatch: false, bottomHatch: false },
            { sign: '+', topHatch: true,  bottomHatch: false },
        ],
    },
    {
        id: 'even',
        name: 'Кратная точка (петелька)',
        axisLabel: 'x',
        showArcs: true,
        showBottomHatch: false,
        showAnswer: true,
        points: [
            { label: '-2', value: -2, filled: true,  even: false },
            { label: '1',  value: 1,  filled: true,  even: true  },
            { label: '5',  value: 5,  filled: false, even: false },
        ],
        intervals: [
            { sign: '+', topHatch: false, bottomHatch: false },
            { sign: '-', topHatch: true,  bottomHatch: false },
            { sign: '-', topHatch: true,  bottomHatch: false },
            { sign: '+', topHatch: false, bottomHatch: false },
        ],
    },
    {
        id: 'system',
        name: 'Система (2 штриховки)',
        axisLabel: 'x',
        showArcs: false,
        showBottomHatch: true,
        showAnswer: true,
        points: [
            { label: '-1', value: -1, filled: false, even: false },
            { label: '2',  value: 2,  filled: true,  even: false },
            { label: '6',  value: 6,  filled: false, even: false },
        ],
        intervals: [
            { sign: '', topHatch: false, bottomHatch: true  },
            { sign: '', topHatch: true,  bottomHatch: true  },
            { sign: '', topHatch: true,  bottomHatch: true  },
            { sign: '', topHatch: true,  bottomHatch: false },
        ],
    },
    {
        id: 'empty',
        name: 'Пустая прямая',
        axisLabel: 'x',
        showArcs: true,
        showBottomHatch: false,
        showAnswer: false,
        points: [
            { label: '0', value: 0, filled: false, even: false },
        ],
        intervals: [
            { sign: '', topHatch: false, bottomHatch: false },
            { sign: '', topHatch: false, bottomHatch: false },
        ],
    },
];

// Безопасный разбор числовой подписи точки (-3/2, √2, pi/4, 2,5) для автосортировки на прямой
export function parsePointValue(label, fallback = 0) {
    let s = String(label ?? '').trim()
        .replace(/,/g, '.')
        .replace(/[−–—]/g, '-')
        .replace(/\s+/g, '');
    if (!s) return fallback;

    const direct = Number(s);
    if (Number.isFinite(direct)) return direct;

    // Простые дроби a/b
    const frac = /^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(s);
    if (frac && Number(frac[2]) !== 0) return Number(frac[1]) / Number(frac[2]);

    // Корни: √2, -√3, 2√5, √2/2
    const sqrtM = /^(-?\d*(?:\.\d+)?)?√(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/.exec(s);
    if (sqrtM) {
        const coefStr = sqrtM[1];
        const coef = !coefStr ? 1 : coefStr === '-' ? -1 : Number(coefStr);
        const rad = Math.sqrt(Number(sqrtM[2]));
        const den = sqrtM[3] ? Number(sqrtM[3]) : 1;
        if (Number.isFinite(coef) && Number.isFinite(rad) && den !== 0) return (coef * rad) / den;
    }

    // Числа с π: pi, -π, 3π/2
    const piM = /^(-?\d*(?:\.\d+)?)?(?:π|pi)(?:\/(\d+(?:\.\d+)?))?$/i.exec(s);
    if (piM) {
        const coefStr = piM[1];
        const coef = !coefStr ? 1 : coefStr === '-' ? -1 : Number(coefStr);
        const den = piM[2] ? Number(piM[2]) : 1;
        if (Number.isFinite(coef) && den !== 0) return (coef * Math.PI) / den;
    }

    return fallback;
}

function ensureIntervalsMatch(layer) {
    if (!Array.isArray(layer.points)) layer.points = [];
    const need = layer.points.length + 1;
    if (!Array.isArray(layer.intervals)) layer.intervals = [];
    while (layer.intervals.length < need) {
        layer.intervals.push({ sign: '', topHatch: false, bottomHatch: false });
    }
    if (layer.intervals.length > need) {
        layer.intervals = layer.intervals.slice(0, need);
    }
}

// Автоматическая расстановка знаков справа налево с учётом чётности кратности точек
export function autoFillIntervalSigns(layer, rightSign = '+') {
    ensureIntervalsMatch(layer);
    const n = layer.points.length;
    let cur = rightSign === '-' ? '-' : '+';
    layer.intervals[n].sign = cur;
    for (let i = n - 1; i >= 0; i--) {
        const pt = layer.points[i];
        if (!pt.even) cur = cur === '+' ? '-' : '+';
        layer.intervals[i].sign = cur;
    }
}

// Формирует строгую математическую запись ответа:
// x ∈ (−∞; −2] ∪ {1} ∪ [5; +∞) — поддерживает склейку через ●, пересечение систем и изолированные точки {a}!
export function formatIntervalAnswer(layer) {
    ensureIntervalsMatch(layer);
    const pts = layer.points;
    const ints = layer.intervals;
    const axis = (layer.axisLabel || 'x').trim() || 'x';
    const isSystem = !!layer.showBottomHatch;

    const isSelected = (idx) => {
        const iv = ints[idx];
        if (!iv) return false;
        return isSystem ? (!!iv.topHatch && !!iv.bottomHatch) : !!iv.topHatch;
    };

    const parts = [];
    let i = 0;
    while (i < ints.length) {
        if (!isSelected(i)) {
            // Проверяем изолированную закрашенную точку на границе справа от пустого интервала (классика ЕГЭ №15!)
            if (!isSystem && i < pts.length && pts[i].filled && !isSelected(i + 1)) {
                const isoLbl = String(pts[i].label).replace(/-/g, '−');
                parts.push(`{${isoLbl}}`);
            }
            i++;
            continue;
        }
        const startIdx = i;
        // Склеиваем смежные выбранные интервалы, если точка между ними закрашена
        while (i + 1 < ints.length && isSelected(i + 1) && pts[i] && pts[i].filled) {
            i++;
        }
        const endIdx = i;

        const leftLabel = startIdx === 0 ? '−∞' : String(pts[startIdx - 1].label).replace(/-/g, '−');
        const leftBracket = startIdx === 0 ? '(' : (pts[startIdx - 1].filled ? '[' : '(');

        const rightLabel = endIdx === pts.length ? '+∞' : String(pts[endIdx].label).replace(/-/g, '−');
        const rightBracket = endIdx === pts.length ? ')' : (pts[endIdx].filled ? ']' : ')');

        parts.push(`${leftBracket}${leftLabel}; ${rightLabel}${rightBracket}`);
        i++;
    }

    if (parts.length === 0) return `${axis} ∈ ∅`;
    return `${axis} ∈ ${parts.join(' ∪ ')}`;
}

export function createIntervalLineLayer(opts = {}) {
    const preset = INTERVAL_PRESETS.find(p => p.id === opts.presetId) || INTERVAL_PRESETS[0];
    const width = opts.width || 620;
    const height = opts.height || 210;
    const points = (opts.points || preset.points).map(p => ({ ...p }));
    const intervals = (opts.intervals || preset.intervals).map(iv => ({ ...iv }));
    return {
        id: `interval_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'intervalLine',
        x: Math.round((opts.x || 0) - width / 2),
        y: Math.round((opts.y || 0) - height / 2),
        width,
        height,
        rotation: 0,
        axisLabel: opts.axisLabel ?? preset.axisLabel ?? 'x',
        showArcs: opts.showArcs !== undefined ? !!opts.showArcs : preset.showArcs,
        showBottomHatch: opts.showBottomHatch !== undefined ? !!opts.showBottomHatch : preset.showBottomHatch,
        showAnswer: opts.showAnswer !== undefined ? !!opts.showAnswer : preset.showAnswer,
        showZeroTick: !!opts.showZeroTick,
        evenStyle: opts.evenStyle || 'loop', // 'loop' (петелька) | 'bang' (флажок !)
        transparentBg: !!opts.transparentBg,
        points,
        intervals,
    };
}

export function addIntervalLineToBoard(canvasState, layer) {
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

// Чистая векторная отрисовка метода интервалов прямо на холсте
export function drawIntervalLineLayer(ctx, layer, theme = 'light') {
    if (!layer) return;
    ensureIntervalsMatch(layer);

    const dark = theme === 'dark';
    const x = layer.x;
    const y = layer.y;
    const w = Math.max(180, layer.width || 620);
    const h = Math.max(95, layer.height || 210);
    const scale = Math.max(0.45, Math.min(1.6, Math.min(w / 620, h / 210)));

    const pts = layer.points;
    const ints = layer.intervals;
    const n = pts.length;

    ctx.save();

    // Фон карточки (если не включён прозрачный режим)
    if (!layer.transparentBg) {
        const rad = Math.min(14, 14 * scale);
        drawRoundedRect(ctx, x, y, w, h, rad);
        ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.94)' : 'rgba(255, 255, 255, 0.96)';
        ctx.fill();
        ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.3)' : 'rgba(15, 23, 42, 0.14)';
        ctx.lineWidth = 1.2 * scale;
        ctx.stroke();
    }

    const padX = Math.max(20, 34 * scale);
    const lineStartX = x + padX;
    const lineEndX = x + w - padX;
    const axisY = y + h * (layer.showAnswer ? 0.56 : 0.62);

    // Равномерное расположение точек вдоль оси (читабельно даже при сильном разбросе чисел вроде -100 и 0.1)
    const usableW = Math.max(40, lineEndX - lineStartX - 24 * scale);
    const segW = usableW / (n + 1);
    const ptXs = pts.map((_, idx) => lineStartX + segW * (idx + 1));

    const bounds = [lineStartX + 4 * scale, ...ptXs, lineEndX - 18 * scale];

    // 1) Штриховка интервалов
    const hatchH = Math.min(28 * scale, h * 0.17);
    const hatchStep = Math.max(6, 10 * scale);

    for (let i = 0; i <= n; i++) {
        const iv = ints[i];
        const x1 = bounds[i];
        const x2 = bounds[i + 1];
        if (x2 - x1 < 4) continue;

        // Верхняя штриховка (///)
        if (iv.topHatch) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(x1, axisY - hatchH, x2 - x1, hatchH);
            ctx.clip();

            ctx.fillStyle = dark ? 'rgba(129, 140, 248, 0.14)' : 'rgba(99, 102, 241, 0.1)';
            ctx.fillRect(x1, axisY - hatchH, x2 - x1, hatchH);

            ctx.strokeStyle = dark ? 'rgba(165, 180, 252, 0.68)' : 'rgba(99, 102, 241, 0.62)';
            ctx.lineWidth = Math.max(1, 1.5 * scale);
            ctx.beginPath();
            for (let hx = x1 - hatchH; hx < x2 + hatchH; hx += hatchStep) {
                ctx.moveTo(hx, axisY);
                ctx.lineTo(hx + hatchH * 0.72, axisY - hatchH);
            }
            ctx.stroke();
            ctx.restore();
        }

        // Нижняя штриховка (\\\) — для систем неравенств
        if (layer.showBottomHatch && iv.bottomHatch) {
            const bH = hatchH * 0.85;
            ctx.save();
            ctx.beginPath();
            ctx.rect(x1, axisY, x2 - x1, bH);
            ctx.clip();

            ctx.fillStyle = dark ? 'rgba(52, 211, 153, 0.13)' : 'rgba(16, 185, 129, 0.1)';
            ctx.fillRect(x1, axisY, x2 - x1, bH);

            ctx.strokeStyle = dark ? 'rgba(110, 231, 183, 0.72)' : 'rgba(5, 150, 105, 0.65)';
            ctx.lineWidth = Math.max(1, 1.5 * scale);
            ctx.beginPath();
            for (let hx = x1 - bH; hx < x2 + bH; hx += hatchStep) {
                ctx.moveTo(hx, axisY);
                ctx.lineTo(hx + bH * 0.72, axisY + bH);
            }
            ctx.stroke();
            ctx.restore();
        }
    }

    // 2) Дуги (классическая «волна» метода интервалов) + петельки для чётной кратности
    const arcH = Math.min(46 * scale, h * 0.28);
    if (layer.showArcs && n > 0) {
        ctx.save();
        ctx.strokeStyle = dark ? '#93c5fd' : '#4f46e5';
        ctx.lineWidth = Math.max(1.3, 2 * scale);

        for (let i = 0; i <= n; i++) {
            const x1 = bounds[i];
            const x2 = bounds[i + 1];
            const mid = (x1 + x2) / 2;
            const ctrlY = axisY - arcH * 1.48;
            ctx.beginPath();
            if (i === 0) {
                ctx.moveTo(x1, axisY - arcH * 0.75);
                ctx.quadraticCurveTo(mid, ctrlY * 0.96 + axisY * 0.04, x2, axisY);
            } else if (i === n) {
                ctx.moveTo(x1, axisY);
                ctx.quadraticCurveTo(mid, ctrlY * 0.96 + axisY * 0.04, x2, axisY - arcH * 0.75);
            } else {
                ctx.moveTo(x1, axisY);
                ctx.quadraticCurveTo(mid, ctrlY, x2, axisY);
            }
            ctx.stroke();
        }

        // Петельки или флажки «!» над точками чётной кратности
        for (let idx = 0; idx < n; idx++) {
            if (!pts[idx].even) continue;
            const px = ptXs[idx];
            if (layer.evenStyle === 'bang') {
                const badgeY = axisY - Math.max(18, 26 * scale);
                ctx.beginPath();
                ctx.arc(px, badgeY, Math.max(7, 9.5 * scale), 0, Math.PI * 2);
                ctx.fillStyle = dark ? 'rgba(245, 158, 11, 0.25)' : 'rgba(254, 243, 199, 0.96)';
                ctx.fill();
                ctx.strokeStyle = dark ? '#fbbf24' : '#d97706';
                ctx.lineWidth = Math.max(1.2, 1.7 * scale);
                ctx.stroke();
                ctx.font = `800 ${Math.max(10, Math.round(13 * scale))}px Inter, sans-serif`;
                ctx.fillStyle = dark ? '#fde68a' : '#b45309';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('!', px, badgeY + 0.5);
            } else {
                const loopR = Math.max(6, 10 * scale);
                ctx.beginPath();
                ctx.strokeStyle = dark ? '#fbbf24' : '#d97706';
                ctx.lineWidth = Math.max(1.4, 2 * scale);
                ctx.ellipse(px, axisY - loopR * 1.15, loopR * 0.65, loopR * 1.05, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        ctx.restore();
    } else if (n > 0) {
        // Даже если дуги выключены, флажок «!» над кратной точкой остаётся видимым
        for (let idx = 0; idx < n; idx++) {
            if (!pts[idx].even) continue;
            const px = ptXs[idx];
            const badgeY = axisY - Math.max(18, 24 * scale);
            ctx.save();
            ctx.beginPath();
            ctx.arc(px, badgeY, Math.max(7, 9 * scale), 0, Math.PI * 2);
            ctx.fillStyle = dark ? 'rgba(245, 158, 11, 0.25)' : 'rgba(254, 243, 199, 0.96)';
            ctx.fill();
            ctx.strokeStyle = dark ? '#fbbf24' : '#d97706';
            ctx.lineWidth = Math.max(1.2, 1.6 * scale);
            ctx.stroke();
            ctx.font = `800 ${Math.max(9.5, Math.round(12.5 * scale))}px Inter, sans-serif`;
            ctx.fillStyle = dark ? '#fde68a' : '#b45309';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', px, badgeY + 0.5);
            ctx.restore();
        }
    }

    // 3) Сама числовая ось со стрелкой и именем переменной
    const axisColor = dark ? '#e2e8f0' : '#0f172a';
    ctx.strokeStyle = axisColor;
    ctx.fillStyle = axisColor;
    ctx.lineWidth = Math.max(1.5, 2.3 * scale);
    ctx.beginPath();
    ctx.moveTo(lineStartX, axisY);
    ctx.lineTo(lineEndX, axisY);
    ctx.stroke();

    // В режиме «Система» выделяем итоговое пересечение ярким жирным отрезком прямо по оси
    if (layer.showBottomHatch) {
        ctx.save();
        ctx.strokeStyle = dark ? '#34d399' : '#059669';
        ctx.lineWidth = Math.max(3, 4.8 * scale);
        ctx.lineCap = 'round';
        for (let i = 0; i <= n; i++) {
            if (ints[i]?.topHatch && ints[i]?.bottomHatch) {
                ctx.beginPath();
                ctx.moveTo(bounds[i], axisY);
                ctx.lineTo(bounds[i + 1], axisY);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    // Опциональная штрих-засечка «0» (вертикальная чёрточка, чтобы не путать с корнями ●/○)
    if (layer.showZeroTick && !pts.some(p => Math.abs(Number(p.value)) < 1e-6)) {
        let zeroSlot = pts.findIndex(p => Number(p.value) > 0);
        if (zeroSlot === -1) zeroSlot = n;
        const zx = (bounds[zeroSlot] + bounds[zeroSlot + 1]) / 2;
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.7)' : 'rgba(100, 116, 139, 0.65)';
        ctx.lineWidth = Math.max(1.2, 1.6 * scale);
        ctx.beginPath();
        ctx.moveTo(zx, axisY - 6 * scale);
        ctx.lineTo(zx, axisY + 6 * scale);
        ctx.stroke();
        ctx.font = `600 ${Math.max(9, Math.round(12 * scale))}px Inter, Roboto, sans-serif`;
        ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('0', zx, axisY + 16 * scale);
        ctx.restore();
    }

    // Наконечник стрелки
    const arr = Math.max(6, 10 * scale);
    ctx.beginPath();
    ctx.moveTo(lineEndX + 2 * scale, axisY);
    ctx.lineTo(lineEndX - arr, axisY - arr * 0.5);
    ctx.lineTo(lineEndX - arr * 0.72, axisY);
    ctx.lineTo(lineEndX - arr, axisY + arr * 0.5);
    ctx.closePath();
    ctx.fill();

    // Подпись оси справа
    const axisName = (layer.axisLabel || 'x').trim() || 'x';
    ctx.font = `italic 700 ${Math.max(11, Math.round(17 * scale))}px Inter, Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(axisName, lineEndX + 6 * scale, axisY + 1);

    // 4) Знаки + / − внутри интервалов
    const signFont = Math.max(12, Math.round(20 * scale));
    ctx.font = `800 ${signFont}px Inter, Roboto, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= n; i++) {
        const sign = ints[i]?.sign;
        if (!sign) continue;
        const midX = (bounds[i] + bounds[i + 1]) / 2;
        const signY = axisY - (layer.showArcs ? arcH * 0.78 : Math.max(24 * scale, hatchH + 14 * scale));
        const isPlus = sign === '+';
        ctx.fillStyle = isPlus
            ? (dark ? '#34d399' : '#059669')
            : (dark ? '#fb7185' : '#e11d48');
        ctx.fillText(isPlus ? '+' : '−', midX, signY);
    }

    // 5) Точки на прямой (закрашенные ● и выколотые ○) + их подписи
    const dotR = Math.max(4, 6.2 * scale);
    const maxLabelW = Math.max(22, segW * 0.88);
    const baseLabelFont = Math.max(10, Math.round(15 * scale));
    const labelOffsetY = (layer.showBottomHatch ? Math.max(28 * scale, hatchH + 13 * scale) : 22 * scale);

    for (let idx = 0; idx < n; idx++) {
        const pt = pts[idx];
        const px = ptXs[idx];

        ctx.beginPath();
        ctx.arc(px, axisY, dotR, 0, Math.PI * 2);
        if (pt.filled) {
            ctx.fillStyle = dark ? '#818cf8' : '#4f46e5';
            ctx.fill();
            ctx.strokeStyle = dark ? '#e0e7ff' : '#312e81';
            ctx.lineWidth = Math.max(1.2, 1.8 * scale);
            ctx.stroke();
        } else {
            ctx.fillStyle = dark ? '#1e293b' : '#ffffff';
            ctx.fill();
            ctx.strokeStyle = dark ? '#f472b6' : '#dc2626';
            ctx.lineWidth = Math.max(1.6, 2.4 * scale);
            ctx.stroke();
        }

        // Подпись значения точки с автоподгоном шрифта
        const lbl = String(pt.label ?? '').replace(/-/g, '−');
        if (lbl) {
            let fs = baseLabelFont;
            ctx.font = `700 ${fs}px Inter, Roboto, sans-serif`;
            while (fs > 8 && ctx.measureText(lbl).width > maxLabelW) {
                fs -= 0.5;
                ctx.font = `700 ${fs}px Inter, Roboto, sans-serif`;
            }
            ctx.fillStyle = dark ? '#f1f5f9' : '#0f172a';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(lbl, px, axisY + labelOffsetY);
        }
    }

    // 6) Автоматическая строка ответа внизу карточки
    if (layer.showAnswer) {
        const ans = `Ответ: ${formatIntervalAnswer(layer)}`;
        let ansFs = Math.max(10, Math.round(14.5 * scale));
        ctx.font = `600 ${ansFs}px Inter, Roboto, sans-serif`;
        const maxAnsW = w - padX * 1.5;
        while (ansFs > 8.5 && ctx.measureText(ans).width > maxAnsW) {
            ansFs -= 0.5;
            ctx.font = `600 ${ansFs}px Inter, Roboto, sans-serif`;
        }
        ctx.fillStyle = dark ? '#c4b5fd' : '#4338ca';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ans, x + w / 2, y + h - Math.max(14, 18 * scale));
    }

    ctx.restore();
}

// Экспорт ответа на доску отдельным текстовым слоем
export async function exportIntervalAnswerToBoard(canvasState, layer) {
    if (!canvasState || !layer) return;
    const text = formatIntervalAnswer(layer);
    const isDark = document.body.classList.contains('dark-theme');
    const textLayer = {
        type: 'text',
        id: `intans_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        x: Math.round(layer.x + 12),
        y: Math.round(layer.y + (layer.height || 200) + 14),
        width: Math.max(240, text.length * 14 + 32),
        height: 46,
        content: `<div>${text.replace(/</g, '&lt;')}</div>`,
        color: isDark ? '#c4b5fd' : '#3730a3',
        fontSize: 22,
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

// --- Живой редактор числовой прямой (прямо под объектом на доске) ---
let activeIntervalSession = null;

export function finishInlineIntervalEditing(commit = true) {
    if (activeIntervalSession) activeIntervalSession.finish(commit);
}

export function startInlineIntervalEditing(canvasState, layer) {
    if (!canvasState || !layer) return;
    if (activeIntervalSession && activeIntervalSession.layer.id === layer.id) return;
    if (activeIntervalSession) activeIntervalSession.finish(true);

    ensureIntervalsMatch(layer);
    const before = cloneLayersForAction([layer]);
    canvasState.isEditingWidget = true;
    canvasState.selectedLayers = [layer];
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();

    const panel = document.createElement('div');
    panel.className = 'lt-math-editor';

    const syncBoard = () => {
        if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
        if (canvasState.redraw) canvasState.redraw();
    };

    const render = () => {
        ensureIntervalsMatch(layer);
        const pts = layer.points;
        const ints = layer.intervals;

        panel.innerHTML = `
            <div class="lt-inline-bar">
                <div class="lt-dd" id="ltIntPresetDd">
                    <button type="button" class="lt-dd-btn">
                        <span>Шаблон</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu">
                        ${INTERVAL_PRESETS.map(p => `<button type="button" class="lt-dd-opt" data-preset="${p.id}">${p.name}</button>`).join('')}
                    </div>
                </div>

                <label class="lt-inline-field" title="Имя переменной на оси">
                    <span>Ось:</span>
                    <input type="text" class="lt-mini-input" data-el="axisInput" value="${String(layer.axisLabel || 'x').replace(/"/g, '&quot;')}" maxlength="4">
                </label>

                <button type="button" class="lt-mini-btn ${layer.showArcs ? 'active' : ''}" data-act="toggle-arcs" title="Показать дуги (волну)">Дуги</button>
                <button type="button" class="lt-mini-btn ${layer.showBottomHatch ? 'active' : ''}" data-act="toggle-system" title="Нижняя штриховка для системы неравенств">Система</button>
                <button type="button" class="lt-mini-btn ${layer.showZeroTick ? 'active' : ''}" data-act="toggle-zero" title="Показать штрих-засечку начала отсчёта 0 (если 0 не является корнем)">Метка 0</button>
                <button type="button" class="lt-mini-btn ${layer.evenStyle === 'bang' ? 'active' : ''}" data-act="toggle-even-style" title="Стиль кратной точки: петелька или флажок !">${layer.evenStyle === 'bang' ? 'Кратн.: !' : 'Кратн.: петля'}</button>
                <button type="button" class="lt-mini-btn ${layer.showAnswer ? 'active' : ''}" data-act="toggle-ans" title="Показывать строку ответа под прямой">Ответ</button>
                <button type="button" class="lt-mini-btn ${layer.transparentBg ? 'active' : ''}" data-act="toggle-bg" title="Убрать фон карточки">Без фона</button>

                <div style="flex:1"></div>
                <button type="button" class="lt-done-btn" data-act="done" title="Готово (Esc)">✓ Готово</button>
            </div>

            <div class="lt-math-body">
                <div class="lt-math-section">
                    <div class="lt-math-sec-head">
                        <span>Точки на прямой (${pts.length})</span>
                        <div class="lt-math-quick">
                            <input type="text" class="lt-tpl-input lt-compact-in" data-el="newPtIn" placeholder="Напр.: -3, 1/2, √2">
                            <button type="button" class="lt-mini-btn active" data-act="add-pt-filled" title="Добавить закрашенную точку ●">+ ●</button>
                            <button type="button" class="lt-mini-btn" data-act="add-pt-hollow" title="Добавить выколотую точку ○">+ ○</button>
                        </div>
                    </div>
                    <div class="lt-int-points-list">
                        ${pts.map((pt, idx) => `
                            <div class="lt-int-pt-chip" data-pt="${idx}">
                                <button type="button" class="lt-pt-dot ${pt.filled ? 'is-filled' : 'is-hollow'}" data-pt-act="toggle-fill" title="${pt.filled ? 'Закрашенная ● (нажмите для ○)' : 'Выколотая ○ (нажмите для ●)'}"></button>
                                <input type="text" class="lt-pt-lbl" data-pt-lbl="${idx}" value="${String(pt.label).replace(/"/g, '&quot;')}">
                                <button type="button" class="lt-pt-mini ${pt.even ? 'active' : ''}" data-pt-act="toggle-even" title="Чётная кратность (петелька, знак не меняется)">×2</button>
                                <button type="button" class="lt-pt-del" data-pt-act="del" title="Удалить точку">&times;</button>
                            </div>
                        `).join('')}
                        ${pts.length === 0 ? '<span class="lt-muted-hint">Добавьте хотя бы одну точку</span>' : ''}
                    </div>
                </div>

                <div class="lt-math-section">
                    <div class="lt-math-sec-head">
                        <span>Интервалы: знаки и штриховка</span>
                        <div class="lt-math-quick">
                            <button type="button" class="lt-mini-btn" data-act="auto-plus" title="Автоматически расставить знаки начиная с + справа">Авто: +→</button>
                            <button type="button" class="lt-mini-btn" data-act="auto-minus" title="Автоматически расставить знаки начиная с − справа">Авто: −→</button>
                            <button type="button" class="lt-mini-btn" data-act="hatch-plus" title="Заштриховать все интервалы со знаком +">Штрих +</button>
                            <button type="button" class="lt-mini-btn" data-act="hatch-minus" title="Заштриховать все интервалы со знаком −">Штрих −</button>
                            <button type="button" class="lt-mini-btn" data-act="hatch-clear" title="Очистить штриховку">Сброс</button>
                        </div>
                    </div>
                    <div class="lt-int-strips">
                        ${ints.map((iv, idx) => {
                            const leftL = idx === 0 ? '−∞' : pts[idx - 1].label;
                            const rightL = idx === pts.length ? '+∞' : pts[idx].label;
                            return `
                            <div class="lt-int-card" data-iv="${idx}">
                                <div class="lt-int-range">(${leftL}; ${rightL})</div>
                                <div class="lt-int-btns">
                                    <button type="button" class="lt-sign-btn ${iv.sign === '+' ? 'is-plus' : iv.sign === '-' ? 'is-minus' : ''}" data-iv-act="sign" title="Переключить знак: + / − / пусто">${iv.sign === '+' ? '+' : iv.sign === '-' ? '−' : '·'}</button>
                                    <button type="button" class="lt-mini-btn ${iv.topHatch ? 'active' : ''}" data-iv-act="top" title="Верхняя штриховка ///">///</button>
                                    ${layer.showBottomHatch ? `<button type="button" class="lt-mini-btn ${iv.bottomHatch ? 'active is-green' : ''}" data-iv-act="bottom" title="Нижняя штриховка (система) \\\\\\">\\\\\\</button>` : ''}
                                </div>
                            </div>`;
                        }).join('')}
                    </div>
                </div>

                <div class="lt-math-ansbar">
                    <span class="lt-math-ans-text">${formatIntervalAnswer(layer)}</span>
                    <button type="button" class="lt-mini-btn active" data-act="export-ans" title="Вывести ответ отдельным текстом на доску">На доску</button>
                </div>
            </div>
        `;

        // Привязка пресетов
        const dd = panel.querySelector('#ltIntPresetDd');
        dd.querySelector('.lt-dd-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            dd.classList.toggle('open');
        });
        dd.querySelectorAll('[data-preset]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const pr = INTERVAL_PRESETS.find(p => p.id === btn.dataset.preset);
                if (pr) {
                    layer.axisLabel = pr.axisLabel;
                    layer.showArcs = pr.showArcs;
                    layer.showBottomHatch = pr.showBottomHatch;
                    layer.showAnswer = pr.showAnswer;
                    layer.points = pr.points.map(p => ({ ...p }));
                    layer.intervals = pr.intervals.map(iv => ({ ...iv }));
                    syncBoard();
                    render();
                }
            });
        });

        // Имя оси
        const axisIn = panel.querySelector('[data-el="axisInput"]');
        axisIn.addEventListener('input', () => {
            layer.axisLabel = axisIn.value.trim() || 'x';
            syncBoard();
            const ansEl = panel.querySelector('.lt-math-ans-text');
            if (ansEl) ansEl.textContent = formatIntervalAnswer(layer);
        });
        axisIn.addEventListener('keydown', (e) => e.stopPropagation());

        // Добавление новой точки
        const newPtIn = panel.querySelector('[data-el="newPtIn"]');
        const addPoint = (filled) => {
            const raw = newPtIn.value.trim();
            if (!raw || layer.points.length >= 10) return;
            const val = parsePointValue(raw, layer.points.length ? layer.points[layer.points.length - 1].value + 1 : 0);
            const pt = { label: raw, value: val, filled, even: false };
            // Вставляем с сохранением возрастания value
            let insertAt = layer.points.findIndex(p => p.value > val);
            if (insertAt === -1) insertAt = layer.points.length;
            layer.points.splice(insertAt, 0, pt);
            layer.intervals.splice(insertAt + 1, 0, { sign: '', topHatch: false, bottomHatch: false });
            syncBoard();
            render();
            panel.querySelector('[data-el="newPtIn"]')?.focus();
        };
        newPtIn.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') { e.preventDefault(); addPoint(true); }
            if (e.key === 'Escape') { e.preventDefault(); finish(true); }
        });

        // Общие действия
        panel.querySelectorAll('[data-act]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const act = btn.dataset.act;
                if (act === 'toggle-arcs') { layer.showArcs = !layer.showArcs; syncBoard(); render(); }
                else if (act === 'toggle-system') { layer.showBottomHatch = !layer.showBottomHatch; syncBoard(); render(); }
                else if (act === 'toggle-zero') { layer.showZeroTick = !layer.showZeroTick; syncBoard(); render(); }
                else if (act === 'toggle-even-style') { layer.evenStyle = layer.evenStyle === 'bang' ? 'loop' : 'bang'; syncBoard(); render(); }
                else if (act === 'toggle-ans') { layer.showAnswer = !layer.showAnswer; syncBoard(); render(); }
                else if (act === 'toggle-bg') { layer.transparentBg = !layer.transparentBg; syncBoard(); render(); }
                else if (act === 'add-pt-filled') addPoint(true);
                else if (act === 'add-pt-hollow') addPoint(false);
                else if (act === 'auto-plus') { autoFillIntervalSigns(layer, '+'); syncBoard(); render(); }
                else if (act === 'auto-minus') { autoFillIntervalSigns(layer, '-'); syncBoard(); render(); }
                else if (act === 'hatch-plus') {
                    layer.intervals.forEach(iv => { iv.topHatch = iv.sign === '+'; });
                    syncBoard(); render();
                } else if (act === 'hatch-minus') {
                    layer.intervals.forEach(iv => { iv.topHatch = iv.sign === '-'; });
                    syncBoard(); render();
                } else if (act === 'hatch-clear') {
                    layer.intervals.forEach(iv => { iv.topHatch = false; iv.bottomHatch = false; });
                    syncBoard(); render();
                } else if (act === 'export-ans') {
                    exportIntervalAnswerToBoard(canvasState, layer);
                } else if (act === 'done') {
                    finish(true);
                }
            });
        });

        // Точки: редактирование подписи, ●/○, ×2, удаление
        panel.querySelectorAll('[data-pt-lbl]').forEach(inp => {
            const idx = Number(inp.dataset.ptLbl);
            inp.addEventListener('input', () => {
                if (layer.points[idx]) {
                    layer.points[idx].label = inp.value;
                    layer.points[idx].value = parsePointValue(inp.value, layer.points[idx].value);
                    syncBoard();
                    const ansEl = panel.querySelector('.lt-math-ans-text');
                    if (ansEl) ansEl.textContent = formatIntervalAnswer(layer);
                }
            });
            inp.addEventListener('keydown', (e) => {
                e.stopPropagation();
                if (e.key === 'Escape') finish(true);
            });
        });

        panel.querySelectorAll('[data-pt-act]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const idx = Number(btn.closest('[data-pt]').dataset.pt);
                const act = btn.dataset.ptAct;
                if (!layer.points[idx]) return;
                if (act === 'toggle-fill') {
                    layer.points[idx].filled = !layer.points[idx].filled;
                } else if (act === 'toggle-even') {
                    layer.points[idx].even = !layer.points[idx].even;
                } else if (act === 'del') {
                    layer.points.splice(idx, 1);
                    layer.intervals.splice(idx + 1, 1);
                }
                syncBoard();
                render();
            });
        });

        // Интервалы: знак, верхняя/нижняя штриховка
        panel.querySelectorAll('[data-iv-act]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const idx = Number(btn.closest('[data-iv]').dataset.iv);
                const iv = layer.intervals[idx];
                if (!iv) return;
                const act = btn.dataset.ivAct;
                if (act === 'sign') {
                    iv.sign = iv.sign === '+' ? '-' : iv.sign === '-' ? '' : '+';
                } else if (act === 'top') {
                    iv.topHatch = !iv.topHatch;
                } else if (act === 'bottom') {
                    iv.bottomHatch = !iv.bottomHatch;
                }
                syncBoard();
                render();
            });
        });
    };

    const position = () => {
        const zoom = canvasState.zoom || 1;
        const rect = canvasState.canvas ? canvasState.canvas.getBoundingClientRect() : { left: 0, top: 0 };
        const panelW = Math.min(600, window.innerWidth - 24);
        const rawLeft = rect.left + (layer.x + (layer.width || 620) / 2) * zoom + (canvasState.panX || 0) - panelW / 2;
        const bottomOfLayer = rect.top + (layer.y + (layer.height || 210)) * zoom + (canvasState.panY || 0) + 12;
        const topAboveLayer = rect.top + layer.y * zoom + (canvasState.panY || 0) - 290;
        const chosenTop = bottomOfLayer + 270 < window.innerHeight ? bottomOfLayer : Math.max(12, topAboveLayer);
        panel.style.width = `${panelW}px`;
        panel.style.left = `${Math.round(Math.max(12, Math.min(window.innerWidth - panelW - 12, rawLeft)))}px`;
        panel.style.top = `${Math.round(Math.max(12, Math.min(window.innerHeight - 280, chosenTop)))}px`;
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
        if (activeIntervalSession && activeIntervalSession.el === panel) {
            window.addEventListener('pointerdown', onOutside, true);
            window.addEventListener('keydown', onEsc, true);
        }
    }, 30);

    function finish(commit) {
        if (!activeIntervalSession || activeIntervalSession.el !== panel) return;
        window.removeEventListener('pointerdown', onOutside, true);
        window.removeEventListener('keydown', onEsc, true);
        panel.remove();
        activeIntervalSession = null;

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

    activeIntervalSession = { layer, el: panel, finish };
}

export function openNewIntervalLine(canvasState, opts = {}) {
    const layer = createIntervalLineLayer(opts);
    addIntervalLineToBoard(canvasState, layer);
    startInlineIntervalEditing(canvasState, layer);
    return layer;
}
// --- END OF FILE js/intervalLineLayer.js ---
