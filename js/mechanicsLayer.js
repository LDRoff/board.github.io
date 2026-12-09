// --- START OF FILE js/mechanicsLayer.js ---
// Визуальный Drag-and-Drop Конструктор Механики (v5) для ОГЭ, ЕГЭ и уроков физики:
// - Левая палитра деталей с понятными SVG-картинками: бери и тащи прямо на схему (БЕЗ режимов!)
// - Живое магнитное прилипание + Drop-to-Replace (пружина на нить = замена, нить на пружину = замена,
//   блок на нить = провести нить через блок, шар на брусок = замена формы, сила на груз = приложить F)
// - Перетаскивание концов пружин/нитей на любые тела и опоры + перетаскивание в 🗑 Корзину
// - Компактная строка быстрой настройки выбранного элемента внизу схемы + живая симуляция ▶ Пуск / ↺ Сброс
// - Вкладки Баллистика, Рычаг и Окружность рядом.
// Чистый JSON-слой type: 'mechanics' — готов к P2P-синхронизации.

import { cloneLayersForAction } from './utils.js?v=1.4.19';
import {
    fmt,
    MECHANICS_SCENES,
    MECHANICS_SCENE_PRESETS,
    SANDBOX_PRESETS,
    createDefaultSceneData,
    createDefaultSandbox,
    cloneSandbox,
    solveInclinedPlane,
    solveMechanics,
    computeProjectileFitScale,
    drawMechanicsScene,
} from './mechanicsScenes.js?v=1.4.39';
import {
    computeSandboxFitCamera,
    hitTestSandbox,
    snapBodyToSurface,
    snapAllBodiesToSurfaces,
    snapBodyVerticalPlumb,
    syncMovablePulleys,
    findClosestRopeSegment,
    findBodySurfaceContact,
    getSupportSegments,
    getEndpointWorld,
    prepareSandboxForSimulation,
    stepSandboxPhysics,
    simulateSandboxTrajectory,
    applyTrajectoryFrame,
    resolveSandboxDrop,
    applySandboxDrop,
    replaceRopeWithSpring,
    replaceSpringWithRope,
    snapEndpointTarget,
} from './mechanicsSandbox.js?v=1.4.39';

export { solveInclinedPlane, solveMechanics, drawMechanicsScene, MECHANICS_SCENES, SANDBOX_PRESETS };
export const MECHANICS_PRESETS = MECHANICS_SCENE_PRESETS.incline;

function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Наглядные SVG-иконки деталей для левой Drag-and-Drop палитры
const DOCK_PARTS = [
    {
        kind: 'body', label: 'Брусок', tip: 'Тащите на склон, стол или поверх груза',
        svg: `<svg viewBox="0 0 40 28"><rect x="6" y="5" width="28" height="18" rx="4" fill="#eef2ff" stroke="#4f46e5" stroke-width="2.2"/><text x="20" y="17" text-anchor="middle" font-size="10" font-weight="800" fill="#4f46e5">m</text></svg>`,
    },
    {
        kind: 'ball', label: 'Шар', tip: 'Тащите на схему или поверх бруска (заменит форму)',
        svg: `<svg viewBox="0 0 40 28"><circle cx="20" cy="14" r="10" fill="#f3e8ff" stroke="#7c3aed" stroke-width="2.2"/><text x="20" y="17" text-anchor="middle" font-size="9.5" font-weight="800" fill="#7c3aed">m</text></svg>`,
    },
    {
        kind: 'ramp', label: 'Склон', tip: 'Наклонная плоскость (поверх склона = развернуть)',
        svg: `<svg viewBox="0 0 40 28"><polygon points="5,23 35,23 35,6" fill="#e0e7ff" stroke="#334155" stroke-width="2" stroke-linejoin="round"/><text x="24" y="20" font-size="8.5" font-weight="800" fill="#d97706">α</text></svg>`,
    },
    {
        kind: 'floor', label: 'Стол / пол', tip: 'Горизонтальная опора с трением μ',
        svg: `<svg viewBox="0 0 40 28"><line x1="4" y1="13" x2="36" y2="13" stroke="#334155" stroke-width="2.4"/><path d="M8 13l-3 6M14 13l-3 6M20 13l-3 6M26 13l-3 6M32 13l-3 6" stroke="#64748b" stroke-width="1.4"/></svg>`,
    },
    {
        kind: 'wall', label: 'Стенка', tip: 'Вертикальная стена / потолок для крепления пружин',
        svg: `<svg viewBox="0 0 40 28"><line x1="20" y1="3" x2="20" y2="25" stroke="#334155" stroke-width="2.4"/><path d="M20 6l-5 3M20 12l-5 3M20 18l-5 3M20 23l-5 3" stroke="#64748b" stroke-width="1.4"/></svg>`,
    },
    {
        kind: 'pulley', label: 'Блок', tip: 'Тащите на край, на нить (вставка) или прямо на груз (подвижный блок!)',
        svg: `<svg viewBox="0 0 40 28"><circle cx="20" cy="14" r="9.5" fill="#e2e8f0" stroke="#334155" stroke-width="2.2"/><circle cx="20" cy="14" r="2.6" fill="#0f172a"/><line x1="20" y1="5" x2="20" y2="23" stroke="#64748b" stroke-width="1.2"/><line x1="11" y1="14" x2="29" y2="14" stroke="#64748b" stroke-width="1.2"/></svg>`,
    },
    {
        kind: 'spring', label: 'Пружина', tip: 'Тащите между грузами или поверх нити (заменит нить!)',
        svg: `<svg viewBox="0 0 40 28"><polyline points="3,14 8,14 11,7 15,21 19,7 23,21 27,7 31,21 33,14 37,14" fill="none" stroke="#ea580c" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/></svg>`,
    },
    {
        kind: 'rope', label: 'Нить', tip: 'Тащите между грузами или поверх пружины (заменит пружину!)',
        svg: `<svg viewBox="0 0 40 28"><line x1="5" y1="14" x2="35" y2="14" stroke="#1e293b" stroke-width="2.3"/><circle cx="5" cy="14" r="2.8" fill="#2563eb"/><circle cx="35" cy="14" r="2.8" fill="#2563eb"/></svg>`,
    },
    {
        kind: 'force', label: 'Сила F', tip: 'Тащите прямо на любой груз, чтобы приложить силу',
        svg: `<svg viewBox="0 0 40 28"><line x1="6" y1="20" x2="31" y2="9" stroke="#059669" stroke-width="2.6" stroke-linecap="round"/><polygon points="35,7 26,7 29,14" fill="#059669"/><text x="15" y="11" font-size="9.5" font-weight="800" fill="#059669">F</text></svg>`,
    },
];

// ============================================================================
// 1. СЛОЙ НА ДОСКЕ, ИНТЕРАКТИВНЫЙ ГРАФИК НА ДОСКЕ, 60FPS-СИМУЛЯЦИЯ И ЭКСПОРТ
// ============================================================================
const BOARD_GRAPH_HEIGHT = 174;

const BODY_METRICS = [
    { key: 'v',   label: 'Скорость v(t)',        short: 'v(t)',      unit: 'м/с',  color: '#2563eb' },
    { key: 'y',   label: 'Высота y(t)',          short: 'y(t)',      unit: 'м',    color: '#059669' },
    { key: 'x',   label: 'Координата x(t)',      short: 'x(t)',      unit: 'м',    color: '#0891b2' },
    { key: 'a',   label: 'Ускорение a(t)',       short: 'a(t)',      unit: 'м/с²', color: '#7c3aed' },
    { key: 's',   label: 'Пройденный путь s(t)', short: 's(t)',      unit: 'м',    color: '#4f46e5' },
    { key: 'N',   label: 'Реакция опоры N(t)',   short: 'N(t)',      unit: 'Н',    color: '#0284c7' },
    { key: 'Ftr', label: 'Сила трения Fтр(t)',   short: 'Fтр(t)',    unit: 'Н',    color: '#d97706' },
    { key: 'Ek',  label: 'Кинетическая Eк(t)',   short: 'Eк(t)',     unit: 'Дж',   color: '#2563eb' },
    { key: 'Ep',  label: 'Потенциальная Eп(t)',  short: 'Eп(t)',     unit: 'Дж',   color: '#059669' },
];
const ROPE_METRICS = [
    { key: 'T', label: 'Натяжение нити T(t)', short: 'T(t)', unit: 'Н', color: '#059669' },
];
const SPRING_METRICS = [
    { key: 'Fsp',  label: 'Сила упругости Fупр(t)', short: 'Fупр(t)', unit: 'Н',  color: '#ea580c' },
    { key: 'dxCm', label: 'Удлинение Δx(t)',        short: 'Δx(t)',   unit: 'см', color: '#d97706' },
    { key: 'Ep',   label: 'Энергия пружины Eп(t)',  short: 'Eп(t)',   unit: 'Дж', color: '#059669' },
];
const SYS_METRICS = [
    { key: 'energies', label: 'Энергии Eк, Eп, E(t)', short: 'Eк,Eп,E', unit: 'Дж', color: '#dc2626' },
];
const PROJ_METRICS = [
    { key: 'y',        label: 'Высота y(t)',          short: 'y(t)',    unit: 'м',   color: '#059669' },
    { key: 'x',        label: 'Дальность x(t)',       short: 'x(t)',    unit: 'м',   color: '#0891b2' },
    { key: 'v',        label: 'Скорость v(t)',        short: 'v(t)',    unit: 'м/с', color: '#2563eb' },
    { key: 'vy',       label: 'Проекция vᵧ(t)',       short: 'vᵧ(t)',   unit: 'м/с', color: '#7c3aed' },
    { key: 'energies', label: 'Энергии Eк, Eп, E(t)', short: 'Eк,Eп,E', unit: 'Дж',  color: '#dc2626' },
];
const CIRC_METRICS = [
    { key: 'y', label: 'Высота y(t)',      short: 'y(t)',   unit: 'м',   color: '#059669' },
    { key: 'v', label: 'Скорость v(t)',    short: 'v(t)',   unit: 'м/с', color: '#2563eb' },
    { key: 'T', label: 'Натяжение / N(t)', short: 'T/N(t)', unit: 'Н',   color: '#d97706' },
];

export function getBoardMechanicsGraphOptions(data) {
    const scene = data?.scene || (data?.sandbox ? 'sandbox' : 'incline');
    const canGraph = scene !== 'lever';
    const duration = Math.max(2, Math.min(15, Number(data?.graphDuration) || 5));
    if (!canGraph) return { canGraph: false, objects: [], metrics: [], targetKey: 'sys', metricKey: 'v', duration };

    if (scene === 'sandbox') {
        const sb = data.sandbox || createDefaultSandbox();
        const objects = [];
        for (const b of (sb.bodies || [])) objects.push({ key: `body:${b.id}`, label: `Груз ${b.label || 'm'}`, short: b.label || 'm' });
        for (const r of (sb.ropes || [])) objects.push({ key: `rope:${r.id}`, label: `Нить ${r.label || 'T'}`, short: r.label || 'T' });
        for (const s of (sb.springs || [])) objects.push({ key: `spring:${s.id}`, label: `Пружина ${s.label || 'k'}`, short: s.label || 'k' });
        objects.push({ key: 'sys', label: 'Система (энергии)', short: 'Энергии' });

        let targetKey = data.graphTargetKey;
        if (!objects.some(o => o.key === targetKey)) targetKey = objects[0]?.key || 'sys';
        const metrics = targetKey.startsWith('body:') ? BODY_METRICS
            : targetKey.startsWith('rope:') ? ROPE_METRICS
            : targetKey.startsWith('spring:') ? SPRING_METRICS
            : SYS_METRICS;
        let metricKey = data.graphMetricKey;
        if (!metrics.some(m => m.key === metricKey)) metricKey = metrics[0].key;
        return { canGraph: true, scene, objects, metrics, targetKey, metricKey, duration };
    }

    const metrics = scene === 'projectile' ? PROJ_METRICS : CIRC_METRICS;
    let metricKey = data.graphMetricKey;
    if (!metrics.some(m => m.key === metricKey)) metricKey = metrics[0].key;
    return { canGraph: true, scene, objects: [], metrics, targetKey: 'scene', metricKey, duration };
}

function buildSpecializedTrajectoryForData(data) {
    const g = Number(data.g) === 9.8 ? 9.8 : 10;
    const m = Math.max(0.1, Number(data.m) || 1);
    const scene = data?.scene || 'incline';
    if (scene === 'projectile') {
        const sol = solveMechanics(data);
        const dur = Math.max(0.2, sol.tFlight || 2);
        const steps = 200;
        const rad = (Number(data.angle) || 0) * Math.PI / 180;
        const v0 = Number(data.v0) || 20;
        const vx0 = v0 * Math.cos(rad);
        const vy0 = v0 * Math.sin(rad);
        const h0 = Math.max(0, Number(data.h0) || 0);
        const frames = [];
        for (let k = 0; k <= steps; k++) {
            const t = (k / steps) * dur;
            const x = vx0 * t;
            const y = Math.max(0, h0 + vy0 * t - 0.5 * g * t * t);
            const vy = vy0 - g * t;
            const v = Math.hypot(vx0, vy);
            const Ek = 0.5 * m * v * v;
            const Ep = m * g * y;
            frames.push({ t, metrics: { x, y, v, vy, Ek, Ep, Etot: Ek + Ep } });
        }
        return { scene: 'projectile', duration: dur, frames };
    }
    if (scene === 'circular') {
        const L = Math.max(0.4, Number(data.L) || 2);
        const R = Math.max(0.4, Number(data.R) || 2);
        const Tper = data.circMode === 'pendulum'
            ? 2 * Math.PI * Math.sqrt(L / g)
            : (data.circMode === 'conical'
                ? 2 * Math.PI * Math.sqrt((L * Math.cos((Number(data.alpha) || 30) * Math.PI / 180)) / g)
                : (2 * Math.PI * R) / Math.max(1, Number(data.v) || 5));
        const dur = Math.max(1.5, Math.min(12, Tper * 2));
        const steps = 200;
        const frames = [];
        const aMax = (Number(data.alpha) || 30) * Math.PI / 180;
        const omega = (2 * Math.PI) / Math.max(0.2, Tper);
        for (let k = 0; k <= steps; k++) {
            const t = (k / steps) * dur;
            let y = 0, v = 0, Tval = 0;
            if (data.circMode === 'pendulum') {
                const theta = aMax * Math.cos(omega * t);
                y = L * (1 - Math.cos(theta));
                const v2 = Math.max(0, 2 * g * L * (Math.cos(theta) - Math.cos(aMax)));
                v = Math.sqrt(v2);
                Tval = m * (g * Math.cos(theta) + v2 / L);
            } else if (data.circMode === 'conical') {
                y = L * (1 - Math.cos(aMax));
                const rC = L * Math.sin(aMax);
                v = Math.sqrt(Math.max(0, rC * g * Math.tan(aMax)));
                Tval = m * g / Math.max(0.1, Math.cos(aMax));
            } else {
                const phi = omega * t;
                y = R * (1 - Math.cos(phi));
                v = Math.max(1, Number(data.v) || 5);
                Tval = Math.max(0, m * (v * v / R + g * Math.cos(phi)));
            }
            frames.push({ t, metrics: { y, v, T: Tval } });
        }
        return { scene: 'circular', duration: dur, frames };
    }
    return null;
}

function extractSeriesForGraph(traj, scene, targetKey, metricKey) {
    if (!traj || !traj.frames?.length) return { series: [], unit: '', title: '' };
    if (scene === 'sandbox') {
        if (targetKey === 'sys') {
            return {
                unit: 'Дж',
                title: 'Система • Энергии Eк, Eп, E(t)',
                series: [
                    { label: 'Eк', color: '#2563eb', vals: traj.frames.map(f => f.metrics.sys.Ek) },
                    { label: 'Eп', color: '#059669', vals: traj.frames.map(f => f.metrics.sys.Ep) },
                    { label: 'Eполн', color: '#dc2626', vals: traj.frames.map(f => f.metrics.sys.Etot) },
                ],
            };
        }
        const [kind, id] = String(targetKey || '').split(':');
        const mList = kind === 'body' ? BODY_METRICS : (kind === 'rope' ? ROPE_METRICS : SPRING_METRICS);
        const meta = mList.find(m => m.key === metricKey) || mList[0];
        const objLabel = kind === 'body'
            ? (traj.bodies?.find(b => b.id === id)?.label || 'm')
            : (kind === 'rope' ? (traj.ropes?.find(r => r.id === id)?.label || 'T') : (traj.springs?.find(s => s.id === id)?.label || 'k'));
        const vals = traj.frames.map(f => (f.metrics[kind]?.[id]?.[meta.key]) ?? 0);
        return {
            unit: meta.unit,
            title: `${objLabel} • ${meta.label}`,
            series: [{ label: meta.label.split(' ')[0], color: meta.color, vals }],
        };
    }
    if (scene === 'projectile' && metricKey === 'energies') {
        return {
            unit: 'Дж',
            title: 'Баллистика • Энергии Eк, Eп, E(t)',
            series: [
                { label: 'Eк', color: '#2563eb', vals: traj.frames.map(f => f.metrics.Ek) },
                { label: 'Eп', color: '#059669', vals: traj.frames.map(f => f.metrics.Ep) },
                { label: 'Eполн', color: '#dc2626', vals: traj.frames.map(f => f.metrics.Etot) },
            ],
        };
    }
    const mList = scene === 'projectile' ? PROJ_METRICS : CIRC_METRICS;
    const meta = mList.find(m => m.key === metricKey) || mList[0];
    return {
        unit: meta.unit,
        title: meta.label,
        series: [{ label: meta.label.split(' ')[0], color: meta.color, vals: traj.frames.map(f => f.metrics[meta.key] ?? 0) }],
    };
}

function drawGraphPlotCanvas(gctx, traj, seriesInfo, curTime, x0, y0, gw, gh, opts = {}) {
    const dark = !!opts.dark;
    const padL = opts.padL ?? 46;
    const padR = opts.padR ?? 14;
    const padT = opts.padT ?? 12;
    const padB = opts.padB ?? 22;
    const plotW = Math.max(50, gw - padL - padR);
    const plotH = Math.max(36, gh - padT - padB);
    const { series, unit } = seriesInfo;
    if (!traj?.frames?.length || !series?.length) {
        return { padL, padR, padT, padB, plotW, plotH, readout: 't = 0 с' };
    }

    let minV = Infinity, maxV = -Infinity;
    for (const s of series) {
        for (const v of s.vals) {
            if (Number.isFinite(v)) { minV = Math.min(minV, v); maxV = Math.max(maxV, v); }
        }
    }
    if (!Number.isFinite(minV)) { minV = 0; maxV = 1; }
    if (minV > 0 && minV < maxV * 0.28) minV = 0;
    if (Math.abs(maxV - minV) < 1e-3) { minV -= 1; maxV += 1; }
    else {
        const pad = (maxV - minV) * 0.1;
        minV = minV >= 0 ? Math.max(0, minV - pad * 0.4) : minV - pad;
        maxV += pad;
    }

    const dur = Math.max(0.1, traj.duration);
    const toGX = (t) => x0 + padL + (t / dur) * plotW;
    const toGY = (v) => y0 + padT + plotH - ((v - minV) / (maxV - minV)) * plotH;

    gctx.save();
    gctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.55)' : 'rgba(248, 250, 252, 0.92)';
    gctx.fillRect(x0 + padL, y0 + padT, plotW, plotH);

    const gridCol = dark ? 'rgba(148,163,184,0.15)' : 'rgba(15,23,42,0.08)';
    const lblCol = dark ? '#94a3b8' : '#64748b';
    gctx.strokeStyle = gridCol;
    gctx.lineWidth = 1;
    gctx.font = '600 10px "Inter", sans-serif';

    for (let i = 0; i <= 3; i++) {
        const frac = i / 3;
        const y = Math.round(y0 + padT + plotH * (1 - frac)) + 0.5;
        const val = minV + (maxV - minV) * frac;
        gctx.beginPath(); gctx.moveTo(x0 + padL, y); gctx.lineTo(x0 + padL + plotW, y); gctx.stroke();
        gctx.fillStyle = lblCol;
        gctx.textAlign = 'right';
        gctx.textBaseline = 'middle';
        gctx.fillText(fmt(val, Math.abs(maxV - minV) >= 20 ? 0 : 1), x0 + padL - 6, y);
    }

    if (minV < 0 && maxV > 0) {
        const y0Line = Math.round(toGY(0)) + 0.5;
        gctx.strokeStyle = dark ? 'rgba(148,163,184,0.35)' : 'rgba(15,23,42,0.25)';
        gctx.beginPath(); gctx.moveTo(x0 + padL, y0Line); gctx.lineTo(x0 + padL + plotW, y0Line); gctx.stroke();
        gctx.strokeStyle = gridCol;
    }

    const tTicks = dur <= 3.5 ? 6 : 5;
    for (let i = 0; i <= tTicks; i++) {
        const tVal = (dur * i) / tTicks;
        const x = Math.round(toGX(tVal)) + 0.5;
        gctx.beginPath(); gctx.moveTo(x, y0 + padT); gctx.lineTo(x, y0 + padT + plotH); gctx.stroke();
        gctx.fillStyle = lblCol;
        gctx.textAlign = 'center';
        gctx.textBaseline = 'top';
        gctx.fillText(`${fmt(tVal, 1)}с`, x, y0 + padT + plotH + 4);
    }

    gctx.fillStyle = lblCol;
    gctx.textAlign = 'left';
    gctx.textBaseline = 'top';
    gctx.fillText(unit, x0 + padL + 4, y0 + padT + 2);

    for (let si = 0; si < series.length; si++) {
        const s = series[si];
        gctx.save();
        gctx.strokeStyle = s.color;
        gctx.lineWidth = series.length === 1 ? 2.4 : 2.0;
        gctx.lineJoin = 'round';
        gctx.beginPath();
        for (let i = 0; i < traj.frames.length; i++) {
            const gx = toGX(traj.frames[i].t);
            const gy = toGY(s.vals[i]);
            if (i === 0) gctx.moveTo(gx, gy);
            else gctx.lineTo(gx, gy);
        }
        gctx.stroke();

        if (series.length === 1) {
            gctx.lineTo(toGX(traj.frames[traj.frames.length - 1].t), y0 + padT + plotH);
            gctx.lineTo(toGX(traj.frames[0].t), y0 + padT + plotH);
            gctx.closePath();
            gctx.fillStyle = dark ? 'rgba(99, 102, 241, 0.14)' : 'rgba(37, 99, 235, 0.09)';
            gctx.fill();
        }
        gctx.restore();
    }

    if (series.length > 1) {
        let lx = x0 + padL + plotW - 6;
        gctx.font = '700 10.5px "Inter", sans-serif';
        gctx.textBaseline = 'top';
        for (let si = series.length - 1; si >= 0; si--) {
            const s = series[si];
            const tw = gctx.measureText(s.label).width;
            lx -= tw;
            gctx.fillStyle = s.color;
            gctx.textAlign = 'left';
            gctx.fillText(s.label, lx, y0 + padT + 3);
            lx -= 14;
        }
    }

    const curT = Math.max(0, Math.min(dur, curTime));
    const curFrac = curT / dur;
    const fIdx = Math.min(traj.frames.length - 1, Math.max(0, Math.round(curFrac * (traj.frames.length - 1))));
    const cx = toGX(curT);

    gctx.strokeStyle = '#ef4444';
    gctx.lineWidth = 1.9;
    gctx.beginPath();
    gctx.moveTo(cx, y0 + padT);
    gctx.lineTo(cx, y0 + padT + plotH);
    gctx.stroke();

    gctx.fillStyle = '#ef4444';
    gctx.beginPath();
    gctx.moveTo(cx - 5.5, y0 + padT - 1);
    gctx.lineTo(cx + 5.5, y0 + padT - 1);
    gctx.lineTo(cx, y0 + padT + 6.5);
    gctx.closePath();
    gctx.fill();

    const readoutParts = [`t = ${fmt(curT, 2)} с`];
    for (const s of series) {
        const val = s.vals[fIdx] ?? 0;
        const cy = toGY(val);
        gctx.fillStyle = '#ffffff';
        gctx.strokeStyle = s.color;
        gctx.lineWidth = 2.4;
        gctx.beginPath();
        gctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        gctx.fill();
        gctx.stroke();
        readoutParts.push(`${s.label} = ${fmt(val, 2)} ${unit}`);
    }

    if (curT < 0.01 && !opts.isRunning && opts.hintText) {
        gctx.fillStyle = dark ? 'rgba(148,163,184,0.75)' : 'rgba(71,85,105,0.78)';
        gctx.font = '600 10.5px "Inter", sans-serif';
        gctx.textAlign = 'center';
        gctx.textBaseline = 'bottom';
        gctx.fillText(opts.hintText, x0 + padL + plotW * 0.5, y0 + padT + plotH - 4);
    }

    gctx.restore();
    return { padL, padR, padT, padB, plotW, plotH, readout: readoutParts.join('  •  ') };
}

const boardSimMap = new WeakMap();
const boardTrajMap = new WeakMap();
const activeBoardSimLayers = new Set();
let boardSimRaf = null;
let boardSimCanvasState = null;

function getBoardMechanicsTrajectory(layer) {
    if (!layer || layer.type !== 'mechanics' || layer.scene === 'lever') return null;
    const opts = getBoardMechanicsGraphOptions(layer);
    const scene = layer.scene || (layer.sandbox ? 'sandbox' : 'incline');
    const cached = boardTrajMap.get(layer);
    if (cached && cached.duration === opts.duration && cached.scene === scene && cached.g === layer.g) {
        return cached.traj;
    }
    let traj = null;
    if (scene === 'sandbox') {
        const sb = cloneSandbox(layer.sandbox || createDefaultSandbox());
        sb.g = Number(layer.g) === 9.8 ? 9.8 : 10;
        traj = simulateSandboxTrajectory(sb, { duration: opts.duration, fps: 50 });
    } else {
        traj = buildSpecializedTrajectoryForData(layer);
    }
    if (traj) boardTrajMap.set(layer, { traj, duration: opts.duration, scene, g: layer.g });
    return traj;
}

export function getBoardMechanicsGraphLayout(layer) {
    if (!layer || layer.type !== 'mechanics' || !layer.showGraph || layer.scene === 'lever') return null;
    const w = layer.width || 640;
    const h = layer.height || 560;
    const graphH = Math.max(120, Math.min(Math.round(h * 0.48), Number(layer.graphHeight) || BOARD_GRAPH_HEIGHT));
    const sceneH = Math.max(160, h - graphH);
    const headerH = 26;
    const padL = 46, padR = 14, padT = 10, padB = 22;
    const plotX = padL;
    const plotY = sceneH + headerH + padT;
    const plotW = Math.max(50, w - padL - padR);
    const plotH = Math.max(36, graphH - headerH - padT - padB);
    return {
        w, h, sceneH, graphH, headerH, padL, padR, padT, padB,
        plotX, plotY, plotW, plotH,
        hitLocalX: 6,
        hitLocalY: sceneH + headerH,
        hitLocalW: w - 12,
        hitLocalH: graphH - headerH - 2,
    };
}

export function hitTestBoardMechanicsGraph(layers, worldPos) {
    if (!Array.isArray(layers) || !worldPos) return null;
    for (let i = layers.length - 1; i >= 0; i--) {
        const layer = layers[i];
        if (!layer || layer.type !== 'mechanics' || !layer.showGraph || layer.scene === 'lever') continue;
        const lay = getBoardMechanicsGraphLayout(layer);
        if (!lay) continue;
        // Учитываем возможный поворот слоя вокруг его центра
        let lx = worldPos.x - (layer.x || 0);
        let ly = worldPos.y - (layer.y || 0);
        if (layer.rotation) {
            const cx = lay.w * 0.5, cy = lay.h * 0.5;
            const dx = lx - cx, dy = ly - cy;
            const c = Math.cos(-layer.rotation), s = Math.sin(-layer.rotation);
            lx = dx * c - dy * s + cx;
            ly = dx * s + dy * c + cy;
        }
        if (
            lx >= lay.hitLocalX && lx <= lay.hitLocalX + lay.hitLocalW &&
            ly >= lay.hitLocalY && ly <= lay.hitLocalY + lay.hitLocalH
        ) {
            return { layer, layout: lay, localX: lx, localY: ly };
        }
    }
    return null;
}

export function scrubBoardMechanicsGraph(canvasState, layer, worldPos) {
    if (!canvasState || !layer || layer.type !== 'mechanics' || !layer.showGraph) return;
    const lay = getBoardMechanicsGraphLayout(layer);
    const traj = getBoardMechanicsTrajectory(layer);
    if (!lay || !traj || !traj.frames?.length) return;

    let lx = worldPos.x - (layer.x || 0);
    if (layer.rotation) {
        const ly = worldPos.y - (layer.y || 0);
        const cx = lay.w * 0.5, cy = lay.h * 0.5;
        const dx = lx - cx, dy = ly - cy;
        const c = Math.cos(-layer.rotation), s = Math.sin(-layer.rotation);
        lx = dx * c - dy * s + cx;
    }

    const frac = Math.max(0, Math.min(1, (lx - lay.plotX) / Math.max(10, lay.plotW)));
    const t = frac * traj.duration;
    const idx = Math.min(traj.frames.length - 1, Math.max(0, Math.round(frac * (traj.frames.length - 1))));
    const scene = layer.scene || (layer.sandbox ? 'sandbox' : 'incline');

    let sim = boardSimMap.get(layer);
    if (!sim) {
        sim = {
            running: false,
            started: true,
            animTime: t,
            tFrac: frac,
            speed: 1,
            lastTs: performance.now(),
            liveSandbox: scene === 'sandbox' ? cloneSandbox(layer.sandbox || createDefaultSandbox()) : null,
        };
        if (sim.liveSandbox) {
            sim.liveSandbox.g = Number(layer.g) === 9.8 ? 9.8 : 10;
            prepareSandboxForSimulation(sim.liveSandbox);
        }
        boardSimMap.set(layer, sim);
    } else {
        sim.running = false;
        sim.started = true;
        sim.animTime = t;
        sim.tFrac = frac;
        activeBoardSimLayers.delete(layer);
    }

    if (scene === 'sandbox' && sim.liveSandbox) {
        applyTrajectoryFrame(sim.liveSandbox, traj.frames[idx]);
    }

    const wasActive = !!layer._liveSimActive;
    layer._liveSimActive = true;
    if (!wasActive && canvasState.tileManager) {
        canvasState.tileManager.invalidateLayer(layer, canvasState);
    }
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
}

export function toggleBoardMechanicsGraph(canvasState, layer) {
    if (!canvasState || !layer || layer.type !== 'mechanics' || layer.scene === 'lever') return;
    const before = cloneLayersForAction([layer]);
    const nextShow = !layer.showGraph;
    const gH = Number(layer.graphHeight) || BOARD_GRAPH_HEIGHT;
    layer.showGraph = nextShow;
    layer.graphHeight = gH;
    if (nextShow) {
        const opts = getBoardMechanicsGraphOptions(layer);
        layer.graphTargetKey = opts.targetKey;
        layer.graphMetricKey = opts.metricKey;
        layer.graphDuration = opts.duration;
        layer.height = Math.round((layer.height || 400) + gH);
    } else {
        layer.height = Math.max(300, Math.round((layer.height || 560) - gH));
    }
    boardTrajMap.delete(layer);
    if (canvasState.layerBBoxCache) canvasState.layerBBoxCache.delete(layer.id);
    if (canvasState.tileManager) canvasState.tileManager.clear();
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([layer]) });
    }
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
}

export function setBoardMechanicsGraphOption(canvasState, layer, patch = {}) {
    if (!canvasState || !layer || layer.type !== 'mechanics') return;
    if (patch.graphTargetKey !== undefined) layer.graphTargetKey = patch.graphTargetKey;
    if (patch.graphMetricKey !== undefined) layer.graphMetricKey = patch.graphMetricKey;
    if (patch.graphDuration !== undefined) {
        layer.graphDuration = Math.max(2, Math.min(15, Number(patch.graphDuration) || 5));
        boardTrajMap.delete(layer);
    }
    const opts = getBoardMechanicsGraphOptions(layer);
    layer.graphTargetKey = opts.targetKey;
    layer.graphMetricKey = opts.metricKey;
    layer.graphDuration = opts.duration;
    if (canvasState.tileManager && !layer._liveSimActive) {
        canvasState.tileManager.invalidateLayer(layer, canvasState);
    }
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
}

export function getBoardMechanicsSimState(layer) {
    if (!layer || layer.type !== 'mechanics') return { canAnimate: false, running: false, paused: false, speed: 1, showGraph: false, animTime: 0 };
    const canAnimate = layer.scene !== 'lever';
    const sim = boardSimMap.get(layer);
    return {
        canAnimate,
        running: !!sim?.running,
        paused: !!(sim && !sim.running && sim.started),
        speed: sim?.speed || 1,
        showGraph: !!layer.showGraph,
        animTime: sim?.started ? (sim.animTime || 0) : 0,
    };
}

function runBoardSimTick(now) {
    boardSimRaf = null;
    const cs = boardSimCanvasState;
    if (!cs) { activeBoardSimLayers.clear(); return; }

    let anyRunning = false;
    for (const layer of Array.from(activeBoardSimLayers)) {
        if (!cs.layers || !cs.layers.includes(layer)) {
            boardSimMap.delete(layer);
            activeBoardSimLayers.delete(layer);
            continue;
        }
        const sim = boardSimMap.get(layer);
        if (!sim || !sim.running) {
            activeBoardSimLayers.delete(layer);
            continue;
        }
        const rawDt = Math.min(0.033, Math.max(0.004, (now - sim.lastTs) / 1000));
        sim.lastTs = now;
        const dt = rawDt * (sim.speed || 1);
        sim.animTime += dt;
        const scene = layer.scene || (layer.sandbox ? 'sandbox' : 'incline');

        if (layer.showGraph) {
            const traj = getBoardMechanicsTrajectory(layer);
            if (traj && traj.frames?.length) {
                if (sim.animTime >= traj.duration) {
                    sim.animTime = traj.duration;
                    sim.tFrac = 1;
                    if (scene === 'sandbox' && sim.liveSandbox) {
                        applyTrajectoryFrame(sim.liveSandbox, traj.frames[traj.frames.length - 1]);
                    }
                    sim.running = false;
                    activeBoardSimLayers.delete(layer);
                    if (cs.updateFloatingToolbar) cs.updateFloatingToolbar();
                    if (cs.redraw) cs.redraw();
                    continue;
                }
                const frac = traj.duration > 0 ? sim.animTime / traj.duration : 0;
                sim.tFrac = frac;
                const idx = Math.min(traj.frames.length - 1, Math.max(0, Math.round(frac * (traj.frames.length - 1))));
                if (scene === 'sandbox' && sim.liveSandbox) {
                    applyTrajectoryFrame(sim.liveSandbox, traj.frames[idx]);
                }
                anyRunning = true;
                continue;
            }
        }

        if (scene === 'sandbox' && sim.liveSandbox) {
            stepSandboxPhysics(sim.liveSandbox, dt);
        }
        anyRunning = true;
    }

    if (anyRunning) {
        if (cs.redraw) cs.redraw();
        boardSimRaf = requestAnimationFrame(runBoardSimTick);
    }
}

export function toggleBoardMechanicsSim(canvasState, layer) {
    if (!canvasState || !layer || layer.type !== 'mechanics' || layer.scene === 'lever') return;
    boardSimCanvasState = canvasState;
    let sim = boardSimMap.get(layer);
    const scene = layer.scene || (layer.sandbox ? 'sandbox' : 'incline');

    if (sim && sim.running) {
        sim.running = false;
        activeBoardSimLayers.delete(layer);
        if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
        if (canvasState.redraw) canvasState.redraw();
        return;
    }

    const traj = layer.showGraph ? getBoardMechanicsTrajectory(layer) : null;
    if (!sim) {
        sim = {
            running: true,
            started: true,
            animTime: 0,
            tFrac: 0,
            speed: 1,
            lastTs: performance.now(),
            liveSandbox: scene === 'sandbox' ? cloneSandbox(layer.sandbox || createDefaultSandbox()) : null,
        };
        if (sim.liveSandbox) {
            sim.liveSandbox.g = Number(layer.g) === 9.8 ? 9.8 : 10;
            prepareSandboxForSimulation(sim.liveSandbox);
        }
        boardSimMap.set(layer, sim);
        layer._liveSimActive = true;
        if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    } else {
        const wasActive = !!layer._liveSimActive;
        if (traj && sim.animTime >= traj.duration - 0.02) {
            sim.animTime = 0;
            sim.tFrac = 0;
            if (scene === 'sandbox' && sim.liveSandbox) {
                applyTrajectoryFrame(sim.liveSandbox, traj.frames[0]);
            }
        }
        sim.running = true;
        sim.started = true;
        sim.lastTs = performance.now();
        layer._liveSimActive = true;
        if (!wasActive && canvasState.tileManager) {
            canvasState.tileManager.invalidateLayer(layer, canvasState);
        }
    }

    activeBoardSimLayers.add(layer);
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (boardSimRaf === null) {
        boardSimRaf = requestAnimationFrame(runBoardSimTick);
    }
}

export function resetBoardMechanicsSim(canvasState, layer) {
    if (!canvasState || !layer || layer.type !== 'mechanics') return;
    boardSimMap.delete(layer);
    boardTrajMap.delete(layer);
    activeBoardSimLayers.delete(layer);
    layer._liveSimActive = false;
    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(layer, canvasState);
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
}

export function cycleBoardMechanicsSpeed(canvasState, layer) {
    if (!canvasState || !layer || layer.type !== 'mechanics') return;
    const order = [1, 0.5, 2];
    let sim = boardSimMap.get(layer);
    const cur = sim?.speed || 1;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    if (!sim) {
        const scene = layer.scene || (layer.sandbox ? 'sandbox' : 'incline');
        sim = {
            running: false,
            started: false,
            animTime: 0,
            tFrac: 0,
            speed: next,
            lastTs: performance.now(),
            liveSandbox: scene === 'sandbox' ? cloneSandbox(layer.sandbox || createDefaultSandbox()) : null,
        };
        if (sim.liveSandbox) {
            sim.liveSandbox.g = Number(layer.g) === 9.8 ? 9.8 : 10;
            prepareSandboxForSimulation(sim.liveSandbox);
        }
        boardSimMap.set(layer, sim);
    } else {
        sim.speed = next;
    }
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
}

export function drawMechanicsLayer(ctx, layer) {
    if (!layer || layer.type !== 'mechanics') return;
    const x = layer.x || 0;
    const y = layer.y || 0;
    const w = layer.width || 620;
    const h = layer.height || 390;
    const dark = document.body && document.body.classList.contains('dark-theme');
    const sim = boardSimMap.get(layer);
    const scene = layer.scene || (layer.sandbox ? 'sandbox' : 'incline');
    const graphLay = getBoardMechanicsGraphLayout(layer);
    const sceneH = graphLay ? graphLay.sceneH : h;

    let renderLayer = (sim && sim.started && sim.liveSandbox)
        ? { ...layer, sandbox: sim.liveSandbox }
        : layer;
    if (scene === 'projectile' && sim?.started && Number.isFinite(sim.tFrac)) {
        renderLayer = { ...renderLayer, tFrac: sim.tFrac };
    }

    ctx.save();
    ctx.translate(x, y);
    drawMechanicsScene(ctx, renderLayer, w, sceneH, {
        theme: dark ? 'dark' : 'light',
        isEditor: false,
        animTime: (scene === 'projectile' && sim?.started && Number.isFinite(sim.tFrac)) ? 0 : (sim?.started ? sim.animTime : 0),
        isDynamic: !!(sim && (sim.running || (sim.started && sim.animTime > 0.001))),
    });

    if (graphLay) {
        const traj = getBoardMechanicsTrajectory(layer);
        const gOpts = getBoardMechanicsGraphOptions(layer);
        const seriesInfo = extractSeriesForGraph(traj, scene, gOpts.targetKey, gOpts.metricKey);
        const curT = sim?.started
            ? sim.animTime
            : (scene === 'projectile' && traj ? (layer.tFrac ?? 0.28) * traj.duration : 0);

        const gy = graphLay.sceneH;
        const gh = graphLay.graphH;

        // Карточка встроенного интерактивного графика в нижней части виджета
        ctx.save();
        ctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.94)' : 'rgba(255, 255, 255, 0.96)';
        ctx.strokeStyle = dark ? 'rgba(129, 140, 248, 0.35)' : 'rgba(79, 70, 229, 0.24)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(0.5, gy + 2.5, w - 1, gh - 3, 12);
        else ctx.rect(0.5, gy + 2.5, w - 1, gh - 3);
        ctx.fill();
        ctx.stroke();

        // Шапка графика
        ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.85)' : 'rgba(241, 245, 249, 0.92)';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(1.5, gy + 3.5, w - 3, graphLay.headerH - 2, [10, 10, 0, 0]);
        else ctx.rect(1.5, gy + 3.5, w - 3, graphLay.headerH - 2);
        ctx.fill();

        const plotRes = drawGraphPlotCanvas(
            ctx,
            traj,
            seriesInfo,
            curT,
            0,
            gy + graphLay.headerH,
            w,
            gh - graphLay.headerH,
            {
                dark,
                padL: graphLay.padL,
                padR: graphLay.padR,
                padT: graphLay.padT,
                padB: graphLay.padB,
                isRunning: !!sim?.running,
                hintText: '← Потяните по графику на доске, чтобы перемотать время →',
            }
        );

        // Заголовок слева и текущее значение в шапке справа
        ctx.font = '700 11px "Inter", sans-serif';
        ctx.fillStyle = dark ? '#c7d2fe' : '#4338ca';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`📈 ${seriesInfo.title || 'График'}`, 10, gy + graphLay.headerH * 0.5 + 2);

        ctx.font = '700 10.5px "JetBrains Mono", Consolas, monospace';
        ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
        ctx.textAlign = 'right';
        ctx.fillText(plotRes.readout, w - 10, gy + graphLay.headerH * 0.5 + 2);
        ctx.restore();
    }

    ctx.restore();
}

function serializeMechanicsData(data) {
    return {
        scene: data.scene || 'sandbox',
        g: Number(data.g) === 9.8 ? 9.8 : 10,
        showAxes: data.showAxes !== false,
        showForces: data.showForces !== false,
        showAccel: data.showAccel !== false,
        showGrid: data.showGrid !== false,
        showProjections: !!data.showProjections,
        showSummary: data.showSummary !== false,
        transparentBg: data.transparentBg !== false,
        showGraph: !!data.showGraph && (data.scene || 'sandbox') !== 'lever',
        graphTargetKey: data.graphTargetKey || 'sys',
        graphMetricKey: data.graphMetricKey || 'v',
        graphDuration: Math.max(2, Math.min(15, Number(data.graphDuration) || 5)),
        graphHeight: Number(data.graphHeight) || BOARD_GRAPH_HEIGHT,
        sandbox: data.sandbox ? cloneSandbox(data.sandbox) : createDefaultSandbox('ramp_spring_pulley'),
        // legacy / specialized
        alpha: Number(data.alpha) || 0,
        m: Number(data.m) || 2,
        mu: Number(data.mu) || 0,
        F: Number(data.F) || 0,
        beta: Number(data.beta) || 0,
        pulleyMode: data.pulleyMode || 'atwood',
        m1: Number(data.m1) || 2,
        m2: Number(data.m2) || 3,
        v0: Number(data.v0) || 20,
        angle: Number(data.angle) ?? 45,
        h0: Number(data.h0) || 0,
        tFrac: Number(data.tFrac) ?? 0.28,
        springMode: data.springMode || 'vertical',
        k: Number(data.k) || 100,
        armMax: Number(data.armMax) || 6,
        loads: Array.isArray(data.loads) ? data.loads.map(l => ({ id: l.id, pos: Number(l.pos) || 0, F: Number(l.F) || 0 })) : [],
        circMode: data.circMode || 'loop',
        pointPos: data.pointPos || 'top',
        R: Number(data.R) || 2,
        v: Number(data.v) || 6,
        L: Number(data.L) || 2,
    };
}

export function createMechanicsLayer(data, center = { x: 400, y: 300 }) {
    const serialized = serializeMechanicsData(data);
    const isSandbox = serialized.scene === 'sandbox';
    const w = isSandbox ? 640 : 580;
    const baseH = isSandbox ? 400 : 370;
    const h = serialized.showGraph ? (baseH + (serialized.graphHeight || BOARD_GRAPH_HEIGHT)) : baseH;
    return {
        id: `mechanics_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'mechanics',
        x: Math.round(center.x - w / 2),
        y: Math.round(center.y - h / 2),
        width: w,
        height: h,
        ...serialized,
        rotation: 0,
        pivot: { x: 0, y: 0 },
    };
}

export function addMechanicsToBoard(canvasState, data, center = null) {
    if (!canvasState) return null;
    const dpr = window.devicePixelRatio || 1;
    const vw = (canvasState.canvas?.width || window.innerWidth) / dpr;
    const vh = (canvasState.canvas?.height || window.innerHeight) / dpr;
    const c = center || {
        x: (vw / 2 - (canvasState.panX || 0)) / (canvasState.zoom || 1),
        y: (vh / 2 - (canvasState.panY || 0)) / (canvasState.zoom || 1),
    };
    const layer = createMechanicsLayer(data, c);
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

export async function exportMechanicsSummaryToBoard(canvasState, layer) {
    if (!canvasState || !layer) return;
    const sol = solveMechanics(layer);
    const lines = sol.exportLines || [sol.boardSummary || 'Механика'];
    try {
        const utils = await import('./utils.js?v=1.4.19');
        const dark = document.body && document.body.classList.contains('dark-theme');
        const maxLen = Math.max(...lines.map(l => l.length), 24);
        const textLayer = {
            id: `mech_info_${Date.now()}`,
            type: 'text',
            text: lines.join('\n'),
            content: lines.map(l => `<div>${esc(l)}</div>`).join(''),
            x: Math.round(layer.x + 12),
            y: Math.round(layer.y + (layer.height || 390) + 14),
            width: Math.min(760, Math.max(420, Math.round(maxLen * 9.8 + 32))),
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
        console.error('exportMechanicsSummaryToBoard error:', err);
    }
}

// ============================================================================
// 2. КОМПАКТНАЯ СТРОКА БЫСТРОЙ НАСТРОЙКИ ВЫБРАННОГО ЭЛЕМЕНТА (ВНИЗУ ХОЛСТА)
// ============================================================================
function buildQuickBarHtml(sb, selected, pickPulleyForRope = null) {
    if (!selected) return '';
    if (selected.kind === 'body') {
        const b = sb.bodies.find(x => x.id === selected.id);
        if (!b) return '';
        const onSurf = !!findBodySurfaceContact(b, getSupportSegments(sb.surfaces || []), 0.28);
        const hasMovPulley = (sb.pulleys || []).some(p => p.movableBodyId === b.id);
        const canVert = !onSurf && !hasMovPulley && ((sb.pulleys?.length || 0) > 0 || (sb.ropes?.length || 0) > 0 || (sb.springs?.length || 0) > 0);
        return `
            <span class="lt-qbar-tag">Груз ${esc(b.label)}</span>
            <label class="lt-qbar-f">Масса <input type="number" step="0.5" min="0.1" max="100" data-qin="body.m" value="${b.m}"> кг</label>
            <input type="range" min="0.5" max="20" step="0.5" data-qrng="body.m" value="${Math.min(20, b.m)}" style="width:86px;">
            ${canVert ? `<button type="button" class="lt-chip" data-qact="alignVert" title="Выровнять подвес строго вертикально (90°)">⬇ Вертикально</button>` : ''}
            <button type="button" class="lt-chip" data-qact="toggleShape">${b.shape === 'ball' ? '📦 В брусок' : '⚪ В шар'}</button>
            <button type="button" class="lt-chip" data-qact="addForce">↗ + Сила F</button>
            <button type="button" class="lt-qbar-del" data-qact="del" title="Удалить (Delete)">🗑</button>
        `;
    }
    if (selected.kind === 'surface') {
        const s = sb.surfaces.find(x => x.id === selected.id);
        if (!s) return '';
        if (s.kind === 'ramp') {
            const alpha = Math.round(Math.atan2(s.height, s.width) * 180 / Math.PI);
            return `
                <span class="lt-qbar-tag">Склон</span>
                <label class="lt-qbar-f">Угол α <input type="number" step="1" min="5" max="65" data-qin="ramp.alpha" value="${alpha}">°</label>
                <input type="range" min="5" max="65" step="1" data-qrng="ramp.alpha" value="${alpha}" style="width:86px;">
                <label class="lt-qbar-f">Трение μ <input type="number" step="0.05" min="0" max="1" data-qin="surface.mu" value="${s.mu ?? 0.15}"></label>
                <button type="button" class="lt-chip" data-qact="flipRamp">⇄ Развернуть</button>
                <button type="button" class="lt-qbar-del" data-qact="del" title="Удалить">🗑</button>
            `;
        }
        return `
            <span class="lt-qbar-tag">${s.kind === 'floor' ? 'Стол / Пол' : 'Стенка'}</span>
            ${s.kind === 'floor' ? `<label class="lt-qbar-f">Трение μ <input type="number" step="0.05" min="0" max="1" data-qin="surface.mu" value="${s.mu ?? 0.2}"></label>` : '<span class="lt-muted-hint" style="font-size:11.5px;">Тяните синие концы для длины</span>'}
            <button type="button" class="lt-qbar-del" data-qact="del" title="Удалить">🗑</button>
        `;
    }
    if (selected.kind === 'spring') {
        const sp = sb.springs.find(x => x.id === selected.id);
        if (!sp) return '';
        const bm = new Map(sb.bodies.map(b => [b.id, b]));
        const pa = getEndpointWorld(sp.a, bm), pb = getEndpointWorld(sp.b, bm);
        const curLen = Math.hypot(pb.x - pa.x, pb.y - pa.y);
        const stretchCm = Math.round((curLen - sp.restLen) * 100);
        return `
            <span class="lt-qbar-tag">Пружина ${esc(sp.label || 'k')}</span>
            <label class="lt-qbar-f">k <input type="number" step="10" min="5" max="1000" data-qin="spring.k" value="${sp.k}"> Н/м</label>
            <label class="lt-qbar-f">Δx <input type="number" step="1" min="-40" max="80" data-qin="spring.stretchCm" value="${stretchCm}"> см</label>
            <button type="button" class="lt-chip" data-qact="toRope">🔄 Заменить на нить</button>
            <button type="button" class="lt-qbar-del" data-qact="del" title="Удалить">🗑</button>
        `;
    }
    if (selected.kind === 'rope') {
        const rp = sb.ropes.find(x => x.id === selected.id);
        if (!rp) return '';
        const allPulleys = sb.pulleys || [];
        const via = rp.viaPulleys || [];
        const unusedCount = allPulleys.filter(p => !via.includes(p.id)).length;
        const isPicking = pickPulleyForRope === rp.id;
        const viaChips = via.map(pid => {
            const pIdx = allPulleys.findIndex(p => p.id === pid);
            if (pIdx < 0) return '';
            const pObj = allPulleys[pIdx];
            const tag = pObj.movableBodyId ? `Б${pIdx + 1}↕` : `Б${pIdx + 1}`;
            return `<button type="button" class="lt-chip lt-qbar-pchip" data-qrmpulley="${pid}" title="Снять нить с блока Б${pIdx + 1}">${tag} ×</button>`;
        }).join('');
        return `
            <span class="lt-qbar-tag">Нить ${esc(rp.label || 'T')}</span>
            ${viaChips}
            ${unusedCount > 0
                ? `<button type="button" class="lt-chip ${isPicking ? 'is-active' : ''}" data-qact="addPulley" title="Провести нить через ещё один блок (можно через несколько подряд!)">${isPicking ? '✓ Кликните блок…' : '⚙️ + Через блок'}</button>`
                : (allPulleys.length === 0 ? '<span class="lt-muted-hint" style="font-size:11.5px;">Добавьте блок и потяните «+» на него</span>' : '')}
            <button type="button" class="lt-chip" data-qact="toSpring">🔄 В пружину</button>
            <button type="button" class="lt-qbar-del" data-qact="del" title="Удалить">🗑</button>
        `;
    }
    if (selected.kind === 'pulley') {
        const pIdx = (sb.pulleys || []).findIndex(x => x.id === selected.id);
        const p = sb.pulleys?.[pIdx];
        if (!p) return '';
        const attachedBody = p.movableBodyId ? (sb.bodies || []).find(b => b.id === p.movableBodyId) : null;
        return `
            <span class="lt-qbar-tag">${attachedBody ? `Подвижный блок Б${pIdx + 1}` : `Блок Б${pIdx + 1}`}</span>
            ${attachedBody
                ? `<span class="lt-muted-hint" style="font-size:11.5px;">На грузе <b>${esc(attachedBody.label)}</b> (2T)</span>
                   <button type="button" class="lt-chip" data-qact="makeFixedPulley">📌 Сделать неподвижным</button>`
                : ((sb.bodies || []).length
                    ? `<button type="button" class="lt-chip" data-qact="makeMovablePulley" title="Прикрепить блок к ближайшему грузу снизу (подвижный блок / полиспаст)">🔗 Подвижный (к грузу)</button>`
                    : '<span class="lt-muted-hint" style="font-size:11.5px;">Перетащите блок в нужное место</span>')}
            <button type="button" class="lt-qbar-del" data-qact="del" title="Удалить">🗑</button>
        `;
    }
    if (selected.kind === 'force') {
        const f = sb.forces.find(x => x.id === selected.id);
        if (!f) return '';
        return `
            <span class="lt-qbar-tag">Сила ${esc(f.label || 'F')}</span>
            <label class="lt-qbar-f">F <input type="number" step="1" min="0" max="200" data-qin="force.mag" value="${Math.round(f.mag)}"> Н</label>
            <input type="range" min="0" max="100" step="1" data-qrng="force.mag" value="${Math.min(100, f.mag)}" style="width:86px;">
            <label class="lt-qbar-f">Угол <input type="number" step="5" min="-180" max="180" data-qin="force.angleDeg" value="${Math.round(f.angleDeg)}">°</label>
            <button type="button" class="lt-qbar-del" data-qact="del" title="Удалить">🗑</button>
        `;
    }
    return '';
}

function buildSpecializedControlsHtml(data) {
    const s = data.scene;
    if (s === 'projectile') {
        return `
            <div class="lt-plan-sec">
                <div class="lt-plan-sec-title">Параметры броска</div>
                <label class="lt-plan-prow"><span>Скорость v₀ (м/с)</span><input type="number" step="1" min="2" max="80" data-in="v0" value="${data.v0}"></label>
                <input type="range" min="5" max="50" step="1" data-rng="v0" value="${Math.min(50, data.v0)}">
                <label class="lt-plan-prow"><span>Угол α (°)</span><input type="number" step="1" min="0" max="89" data-in="angle" value="${data.angle}"></label>
                <input type="range" min="0" max="85" step="1" data-rng="angle" value="${data.angle}">
                <label class="lt-plan-prow"><span>Высота h₀ (м)</span><input type="number" step="1" min="0" max="60" data-in="h0" value="${data.h0}"></label>
                <input type="range" min="0" max="40" step="1" data-rng="h0" value="${Math.min(40, data.h0)}">
                <label class="lt-plan-prow"><span>Точка полёта (%)</span><input type="number" step="5" min="0" max="100" data-in="tPct" value="${Math.round((data.tFrac ?? 0.28) * 100)}"></label>
                <input type="range" min="0" max="100" step="1" data-rng="tPct" value="${Math.round((data.tFrac ?? 0.28) * 100)}">
            </div>
        `;
    }
    if (s === 'lever') {
        const loads = data.loads || [];
        return `
            <div class="lt-plan-sec">
                <div class="lt-plan-sec-title" style="display:flex;justify-content:space-between;align-items:center;">
                    <span>Грузы (F &lt; 0 — вверх)</span>
                    ${loads.length < 6 ? `<button type="button" class="lt-chip" data-lever="add" style="padding:2px 8px;font-size:11px;">+ Груз</button>` : ''}
                </div>
                <label class="lt-plan-prow"><span>Делений</span><input type="number" step="1" min="4" max="10" data-in="armMax" value="${data.armMax || 6}"></label>
                <div class="lt-phys-loads">
                    ${loads.map((l, idx) => `
                        <div class="lt-phys-load-row">
                            <span class="lt-phys-ltag">F${idx + 1}</span>
                            <label>l <input type="number" step="0.5" min="-${data.armMax || 6}" max="${data.armMax || 6}" data-lpos="${l.id}" value="${l.pos}"></label>
                            <label>F <input type="number" step="0.5" min="-40" max="40" data-lforce="${l.id}" value="${l.F}"></label>
                            ${loads.length > 1 ? `<button type="button" class="lt-phys-ldel" data-ldel="${l.id}">×</button>` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }
    return `
        <div class="lt-plan-sec">
            <div class="lt-plan-sec-title">Тип движения</div>
            <div class="lt-phys-seg3">
                <button type="button" class="lt-mini-btn ${data.circMode === 'loop' ? 'active' : ''}" data-set="circMode:loop">Петля</button>
                <button type="button" class="lt-mini-btn ${data.circMode === 'conical' ? 'active' : ''}" data-set="circMode:conical">Конич.</button>
                <button type="button" class="lt-mini-btn ${data.circMode === 'pendulum' ? 'active' : ''}" data-set="circMode:pendulum">Маятник</button>
            </div>
            ${data.circMode === 'loop' ? `
                <div class="lt-plan-construct-grid" style="margin-top:6px;">
                    <button type="button" class="lt-mini-btn ${data.pointPos === 'top' ? 'active' : ''}" data-set="pointPos:top">Верх</button>
                    <button type="button" class="lt-mini-btn ${data.pointPos === 'bottom' ? 'active' : ''}" data-set="pointPos:bottom">Низ</button>
                </div>
                <label class="lt-plan-prow"><span>Радиус R (м)</span><input type="number" step="0.5" min="0.5" max="20" data-in="R" value="${data.R}"></label>
                <input type="range" min="0.5" max="10" step="0.5" data-rng="R" value="${Math.min(10, data.R)}">
                <label class="lt-plan-prow"><span>Скорость v</span><input type="number" step="0.5" min="1" max="35" data-in="v" value="${data.v}"></label>
                <input type="range" min="1" max="20" step="0.5" data-rng="v" value="${Math.min(20, data.v)}">
                <label class="lt-plan-prow"><span>Масса m (кг)</span><input type="number" step="0.5" min="0.1" max="50" data-in="m" value="${data.m}"></label>
            ` : `
                <label class="lt-plan-prow"><span>Длина L (м)</span><input type="number" step="0.5" min="0.5" max="20" data-in="L" value="${data.L}"></label>
                <input type="range" min="0.5" max="10" step="0.5" data-rng="L" value="${Math.min(10, data.L)}">
                <label class="lt-plan-prow"><span>Угол α (°)</span><input type="number" step="1" min="5" max="70" data-in="alpha" value="${data.alpha}"></label>
                <input type="range" min="5" max="70" step="1" data-rng="alpha" value="${data.alpha}">
                <label class="lt-plan-prow"><span>Масса m (кг)</span><input type="number" step="0.5" min="0.1" max="50" data-in="m" value="${data.m}"></label>
            `}
        </div>
    `;
}

// ============================================================================
// 3. ГЛАВНОЕ ОКНО ВИЗУАЛЬНОГО DRAG-AND-DROP КОНСТРУКТОРА МЕХАНИКИ (v5)
// ============================================================================
let activeMechanicsOverlay = null;

export function openMechanicsEditor(canvasState, existingLayer = null, center = null) {
    if (activeMechanicsOverlay) activeMechanicsOverlay.remove();
    if (existingLayer) resetBoardMechanicsSim(canvasState, existingLayer);

    const initScene = existingLayer
        ? (MECHANICS_SCENES.some(s => s.id === existingLayer.scene) ? existingLayer.scene : 'sandbox')
        : 'sandbox';
    const data = existingLayer
        ? { ...createDefaultSceneData(initScene), ...serializeMechanicsData(existingLayer), scene: initScene }
        : createDefaultSceneData('sandbox');

    let sbSelected = null;
    let sbCamera = { pxPerM: 46, panX: 0, panY: 0 };
    let sbUndoStack = [];
    let simInitSnapshot = null;
    let dropPreview = null; // живое превью при перетаскивании из левой палитры
    let pendingLink = null; // живая «резинка» при проведении нити/пружины кликами
    let pickPulleyForRope = null; // id нити, для которой сейчас кликом выбираем дополнительные блоки
    let verticalGuide = null; // вертикальная направляющая при магнитном выравнивании подвеса

    // Интерактивные графики величин с перемоткой по времени (scrubbing!)
    let graphOpen = !!data.showGraph && data.scene !== 'lever';
    let graphDuration = Math.max(2, Math.min(15, Number(data.graphDuration) || 5));
    let graphTargetKey = data.graphTargetKey || 'sys'; // 'body:<id>' | 'rope:<id>' | 'spring:<id>' | 'sys'
    let graphMetricKey = data.graphMetricKey || 'v';
    let graphTraj = null;
    let graphDirty = true;
    let graphTime = 0;
    let graphPlotGeom = { padL: 48, padR: 16, padT: 14, padB: 24, w: 400, h: 120 };

    let lastRender = { sol: null, handles: [] };
    let activeDrag = null;
    let rafId = null;
    let animRunning = false;
    let animStartTs = 0;
    let animLastTs = 0;
    let animTime = 0;
    let animRaf = null;
    let projFixedScale = null;

    const pushUndo = () => {
        if (data.scene !== 'sandbox') return;
        sbUndoStack.push(cloneSandbox(data.sandbox));
        if (sbUndoStack.length > 35) sbUndoStack.shift();
    };

    const overlay = document.createElement('div');
    overlay.className = 'lt-tpl-overlay';
    overlay.innerHTML = `
        <div class="lt-phys-modal lt-phys-modal-wide">
            <div class="lt-tpl-head">
                <div class="lt-float-title" style="font-size:15.5px;">
                    <img src="icons_bord/icon-mechanics.png" alt="Механика" style="width:24px;height:24px;">
                    <span>Конструктор Механики</span>
                </div>
                <div class="lt-phys-tabs-inline" data-el="sceneTabs">
                    ${MECHANICS_SCENES.map(sc => `
                        <button type="button" class="lt-phys-tab-pill ${data.scene === sc.id ? 'active' : ''}" data-scene="${sc.id}">${sc.short}</button>
                    `).join('')}
                </div>
                <button type="button" class="lt-head-btn" data-act="close" title="Закрыть (Esc)">&times;</button>
            </div>

            <div class="lt-phys-workspace">
                <div class="lt-dnd-dock" data-el="partsDock">
                    <div class="lt-dnd-dock-title">Детали</div>
                    <div class="lt-dnd-grid">
                        ${DOCK_PARTS.map(p => `
                            <div class="lt-dnd-part" data-part="${p.kind}" title="${esc(p.tip)}">
                                <div class="lt-dnd-svg">${p.svg}</div>
                                <span>${p.label}</span>
                            </div>
                        `).join('')}
                    </div>
                    <button type="button" class="lt-dnd-trash" data-el="trashZone" title="Выделите элемент и нажмите (или перетащите сюда), чтобы удалить">
                        <span>🗑</span> <em data-el="trashLabel" style="font-style:normal;">Удалить</em>
                    </button>
                </div>

                <div class="lt-phys-left">
                    <div class="lt-lego-topbar" data-el="canvasBar"></div>
                    <div class="lt-phys-canvas-wrap" data-el="wrap">
                        <canvas data-el="canvas" class="lt-plan-canvas"></canvas>
                        <div class="lt-qbar" data-el="quickBar" style="display:none;"></div>
                    </div>
                    <div class="lt-phys-graph-dock" data-el="graphDock" style="display:${graphOpen ? 'flex' : 'none'};">
                        <div class="lt-phys-graph-head">
                            <span class="lt-phys-graph-title">📈 График</span>
                            <select class="lt-lego-select lt-graph-sel" data-el="graphObjSel" title="Объект на схеме"></select>
                            <select class="lt-lego-select lt-graph-sel" data-el="graphMetricSel" title="Величина по оси Y"></select>
                            <select class="lt-lego-select lt-graph-dur" data-el="graphDurSel" title="Интервал времени">
                                <option value="3" ${graphDuration === 3 ? 'selected' : ''}>3 с</option>
                                <option value="5" ${graphDuration === 5 ? 'selected' : ''}>5 с</option>
                                <option value="10" ${graphDuration === 10 ? 'selected' : ''}>10 с</option>
                            </select>
                            <span class="lt-phys-graph-readout" data-el="graphReadout">t = 0 с</span>
                            <button type="button" class="lt-chip lt-graph-pin-btn" data-el="graphToBoard" title="Вывести схему с этим интерактивным графиком прямо на доску">📌 На доску</button>
                            <button type="button" class="lt-phys-graph-close" data-el="graphClose" title="Скрыть график">&times;</button>
                        </div>
                        <div class="lt-phys-graph-wrap" data-el="graphWrap">
                            <canvas data-el="graphCanvas" class="lt-phys-graph-canvas"></canvas>
                        </div>
                    </div>
                </div>

                <div class="lt-phys-side lt-dnd-side">
                    <div data-el="specHost" style="display:none;flex-direction:column;gap:10px;"></div>
                    <div class="lt-plan-sec" data-el="resultBox"></div>
                    <div class="lt-plan-sec">
                        <div class="lt-plan-sec-title">Вид схемы</div>
                        <div class="lt-plan-construct-grid" style="margin-bottom:6px;">
                            <button type="button" class="lt-mini-btn ${data.g === 10 ? 'active' : ''}" data-setg="10">g = 10</button>
                            <button type="button" class="lt-mini-btn ${data.g === 9.8 ? 'active' : ''}" data-setg="9.8">g = 9.8</button>
                        </div>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showForces" ${data.showForces !== false ? 'checked' : ''}> Векторы сил</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showProjections" ${data.showProjections ? 'checked' : ''}> Проекции mg·sinα</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showAccel" ${data.showAccel !== false ? 'checked' : ''}> Ускорения a</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="showSummary" ${data.showSummary ? 'checked' : ''}> Подпись внизу</label>
                        <label class="lt-plan-chk"><input type="checkbox" data-opt="transparentBg" ${data.transparentBg ? 'checked' : ''}> Прозрачный фон</label>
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
    activeMechanicsOverlay = overlay;

    const partsDock = overlay.querySelector('[data-el="partsDock"]');
    const trashZone = overlay.querySelector('[data-el="trashZone"]');
    const wrap = overlay.querySelector('[data-el="wrap"]');
    const canvas = overlay.querySelector('[data-el="canvas"]');
    const ctx = canvas.getContext('2d');
    const canvasBar = overlay.querySelector('[data-el="canvasBar"]');
    const quickBar = overlay.querySelector('[data-el="quickBar"]');
    const graphDock = overlay.querySelector('[data-el="graphDock"]');
    const graphWrap = overlay.querySelector('[data-el="graphWrap"]');
    const graphCanvas = overlay.querySelector('[data-el="graphCanvas"]');
    const graphCtx = graphCanvas.getContext('2d');
    const graphObjSel = overlay.querySelector('[data-el="graphObjSel"]');
    const graphMetricSel = overlay.querySelector('[data-el="graphMetricSel"]');
    const graphDurSel = overlay.querySelector('[data-el="graphDurSel"]');
    const graphReadout = overlay.querySelector('[data-el="graphReadout"]');
    const graphCloseBtn = overlay.querySelector('[data-el="graphClose"]');
    const specHost = overlay.querySelector('[data-el="specHost"]');
    const resultBox = overlay.querySelector('[data-el="resultBox"]');
    const footerInfo = overlay.querySelector('[data-el="footerInfo"]');

    // =========================================================================
    // 3B. ИНТЕРАКТИВНЫЙ ГРАФИК ФИЗИЧЕСКИХ ВЕЛИЧИН + SCRUBBING ПО ВРЕМЕНИ
    // =========================================================================
    const BODY_METRICS = [
        { key: 'v',   label: 'Скорость v(t)',        unit: 'м/с',  color: '#2563eb' },
        { key: 'y',   label: 'Высота y(t)',          unit: 'м',    color: '#059669' },
        { key: 'x',   label: 'Координата x(t)',      unit: 'м',    color: '#0891b2' },
        { key: 'a',   label: 'Ускорение a(t)',       unit: 'м/с²', color: '#7c3aed' },
        { key: 's',   label: 'Пройденный путь s(t)', unit: 'м',    color: '#4f46e5' },
        { key: 'N',   label: 'Реакция опоры N(t)',   unit: 'Н',    color: '#0284c7' },
        { key: 'Ftr', label: 'Сила трения Fтр(t)',   unit: 'Н',    color: '#d97706' },
        { key: 'Ek',  label: 'Кинетическая Eк(t)',   unit: 'Дж',   color: '#2563eb' },
        { key: 'Ep',  label: 'Потенциальная Eп(t)',  unit: 'Дж',   color: '#059669' },
    ];
    const ROPE_METRICS = [
        { key: 'T', label: 'Натяжение нити T(t)', unit: 'Н', color: '#059669' },
    ];
    const SPRING_METRICS = [
        { key: 'Fsp',  label: 'Сила упругости Fупр(t)', unit: 'Н',  color: '#ea580c' },
        { key: 'dxCm', label: 'Удлинение Δx(t)',        unit: 'см', color: '#d97706' },
        { key: 'Ep',   label: 'Энергия пружины Eп(t)',  unit: 'Дж', color: '#059669' },
    ];
    const SYS_METRICS = [
        { key: 'energies', label: 'Энергии Eк, Eп, E(t)', unit: 'Дж', color: '#dc2626' },
    ];
    const PROJ_METRICS = [
        { key: 'y',        label: 'Высота y(t)',         unit: 'м',   color: '#059669' },
        { key: 'x',        label: 'Дальность x(t)',      unit: 'м',   color: '#0891b2' },
        { key: 'v',        label: 'Скорость v(t)',       unit: 'м/с', color: '#2563eb' },
        { key: 'vy',       label: 'Проекция vᵧ(t)',      unit: 'м/с', color: '#7c3aed' },
        { key: 'energies', label: 'Энергии Eк, Eп, E(t)', unit: 'Дж', color: '#dc2626' },
    ];
    const CIRC_METRICS = [
        { key: 'y', label: 'Высота y(t)',     unit: 'м',   color: '#059669' },
        { key: 'v', label: 'Скорость v(t)',   unit: 'м/с', color: '#2563eb' },
        { key: 'T', label: 'Натяжение / N(t)', unit: 'Н',  color: '#d97706' },
    ];

    const invalidateGraph = (resetScrub = true) => {
        graphDirty = true;
        if (resetScrub) {
            graphTime = 0;
            if (data.scene === 'sandbox') simInitSnapshot = null;
        }
    };

    const buildSpecializedTrajectory = () => {
        const g = Number(data.g) === 9.8 ? 9.8 : 10;
        const m = Math.max(0.1, Number(data.m) || 1);
        if (data.scene === 'projectile') {
            const sol = solveMechanics(data);
            const dur = Math.max(0.2, sol.tFlight || 2);
            const steps = 200;
            const rad = (Number(data.angle) || 0) * Math.PI / 180;
            const v0 = Number(data.v0) || 20;
            const vx0 = v0 * Math.cos(rad);
            const vy0 = v0 * Math.sin(rad);
            const h0 = Math.max(0, Number(data.h0) || 0);
            const frames = [];
            for (let k = 0; k <= steps; k++) {
                const t = (k / steps) * dur;
                const x = vx0 * t;
                const y = Math.max(0, h0 + vy0 * t - 0.5 * g * t * t);
                const vy = vy0 - g * t;
                const v = Math.hypot(vx0, vy);
                const Ek = 0.5 * m * v * v;
                const Ep = m * g * y;
                frames.push({ t, metrics: { x, y, v, vy, Ek, Ep, Etot: Ek + Ep } });
            }
            return { scene: 'projectile', duration: dur, frames };
        }
        if (data.scene === 'circular') {
            const L = Math.max(0.4, Number(data.L) || 2);
            const R = Math.max(0.4, Number(data.R) || 2);
            const Tper = data.circMode === 'pendulum'
                ? 2 * Math.PI * Math.sqrt(L / g)
                : (data.circMode === 'conical'
                    ? 2 * Math.PI * Math.sqrt((L * Math.cos((Number(data.alpha) || 30) * Math.PI / 180)) / g)
                    : (2 * Math.PI * R) / Math.max(1, Number(data.v) || 5));
            const dur = Math.max(1.5, Math.min(12, Tper * 2));
            const steps = 200;
            const frames = [];
            const aMax = (Number(data.alpha) || 30) * Math.PI / 180;
            const omega = (2 * Math.PI) / Math.max(0.2, Tper);
            for (let k = 0; k <= steps; k++) {
                const t = (k / steps) * dur;
                let y = 0, v = 0, Tval = 0;
                if (data.circMode === 'pendulum') {
                    const theta = aMax * Math.cos(omega * t);
                    y = L * (1 - Math.cos(theta));
                    const v2 = Math.max(0, 2 * g * L * (Math.cos(theta) - Math.cos(aMax)));
                    v = Math.sqrt(v2);
                    Tval = m * (g * Math.cos(theta) + v2 / L);
                } else if (data.circMode === 'conical') {
                    y = L * (1 - Math.cos(aMax));
                    const rC = L * Math.sin(aMax);
                    v = Math.sqrt(Math.max(0, rC * g * Math.tan(aMax)));
                    Tval = m * g / Math.max(0.1, Math.cos(aMax));
                } else {
                    const phi = omega * t;
                    y = R * (1 - Math.cos(phi));
                    v = Math.max(1, Number(data.v) || 5);
                    Tval = Math.max(0, m * (v * v / R + g * Math.cos(phi)));
                }
                frames.push({ t, metrics: { y, v, T: Tval } });
            }
            return { scene: 'circular', duration: dur, frames };
        }
        return null;
    };

    const syncGraphSelectors = () => {
        if (!graphOpen) return;
        const isSb = data.scene === 'sandbox';
        graphDurSel.style.display = isSb ? '' : 'none';
        if (isSb) {
            const sb = simInitSnapshot || data.sandbox;
            const opts = [];
            for (const b of (sb.bodies || [])) opts.push({ key: `body:${b.id}`, label: `Груз ${b.label || 'm'}` });
            for (const r of (sb.ropes || [])) opts.push({ key: `rope:${r.id}`, label: `Нить ${r.label || 'T'}` });
            for (const s of (sb.springs || [])) opts.push({ key: `spring:${s.id}`, label: `Пружина ${s.label || 'k'}` });
            opts.push({ key: 'sys', label: 'Система (энергии)' });
            if (!opts.some(o => o.key === graphTargetKey)) {
                graphTargetKey = opts[0]?.key || 'sys';
            }
            graphObjSel.style.display = '';
            graphObjSel.innerHTML = opts.map(o => `<option value="${esc(o.key)}" ${o.key === graphTargetKey ? 'selected' : ''}>${esc(o.label)}</option>`).join('');

            const mList = graphTargetKey.startsWith('body:') ? BODY_METRICS
                : graphTargetKey.startsWith('rope:') ? ROPE_METRICS
                : graphTargetKey.startsWith('spring:') ? SPRING_METRICS
                : SYS_METRICS;
            if (!mList.some(m => m.key === graphMetricKey)) graphMetricKey = mList[0].key;
            graphMetricSel.innerHTML = mList.map(m => `<option value="${m.key}" ${m.key === graphMetricKey ? 'selected' : ''}>${esc(m.label)}</option>`).join('');
        } else {
            graphObjSel.style.display = 'none';
            const mList = data.scene === 'projectile' ? PROJ_METRICS : CIRC_METRICS;
            if (!mList.some(m => m.key === graphMetricKey)) graphMetricKey = mList[0].key;
            graphMetricSel.innerHTML = mList.map(m => `<option value="${m.key}" ${m.key === graphMetricKey ? 'selected' : ''}>${esc(m.label)}</option>`).join('');
        }
    };

    const ensureGraphTrajectory = () => {
        if (!graphOpen) return null;
        if (!graphDirty && graphTraj) return graphTraj;
        if (data.scene === 'sandbox') {
            const baseSb = simInitSnapshot || data.sandbox;
            graphTraj = simulateSandboxTrajectory(baseSb, { duration: graphDuration, fps: 50 });
        } else {
            graphTraj = buildSpecializedTrajectory();
        }
        graphDirty = false;
        syncGraphSelectors();
        return graphTraj;
    };

    const extractGraphSeries = (traj) => {
        if (!traj || !traj.frames?.length) return { series: [], unit: '' };
        if (data.scene === 'sandbox') {
            if (graphTargetKey === 'sys') {
                return {
                    unit: 'Дж',
                    series: [
                        { label: 'Eк', color: '#2563eb', vals: traj.frames.map(f => f.metrics.sys.Ek) },
                        { label: 'Eп', color: '#059669', vals: traj.frames.map(f => f.metrics.sys.Ep) },
                        { label: 'Eполн', color: '#dc2626', vals: traj.frames.map(f => f.metrics.sys.Etot) },
                    ],
                };
            }
            const [kind, id] = graphTargetKey.split(':');
            const mList = kind === 'body' ? BODY_METRICS : (kind === 'rope' ? ROPE_METRICS : SPRING_METRICS);
            const meta = mList.find(m => m.key === graphMetricKey) || mList[0];
            const vals = traj.frames.map(f => (f.metrics[kind]?.[id]?.[meta.key]) ?? 0);
            return {
                unit: meta.unit,
                series: [{ label: meta.label.split(' ')[0], color: meta.color, vals }],
            };
        }
        if (data.scene === 'projectile' && graphMetricKey === 'energies') {
            return {
                unit: 'Дж',
                series: [
                    { label: 'Eк', color: '#2563eb', vals: traj.frames.map(f => f.metrics.Ek) },
                    { label: 'Eп', color: '#059669', vals: traj.frames.map(f => f.metrics.Ep) },
                    { label: 'Eполн', color: '#dc2626', vals: traj.frames.map(f => f.metrics.Etot) },
                ],
            };
        }
        const mList = data.scene === 'projectile' ? PROJ_METRICS : CIRC_METRICS;
        const meta = mList.find(m => m.key === graphMetricKey) || mList[0];
        return {
            unit: meta.unit,
            series: [{ label: meta.label.split(' ')[0], color: meta.color, vals: traj.frames.map(f => f.metrics[meta.key] ?? 0) }],
        };
    };

    const renderGraphNow = () => {
        if (!graphOpen) return;
        const traj = ensureGraphTrajectory();
        if (!traj || !traj.frames?.length) return;

        const r = graphWrap.getBoundingClientRect();
        const gw = Math.max(300, Math.floor(r.width));
        const gh = Math.max(110, Math.floor(r.height));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (graphCanvas.width !== Math.round(gw * dpr) || graphCanvas.height !== Math.round(gh * dpr)) {
            graphCanvas.width = Math.round(gw * dpr);
            graphCanvas.height = Math.round(gh * dpr);
            graphCanvas.style.width = `${gw}px`;
            graphCanvas.style.height = `${gh}px`;
        }

        const dark = document.body && document.body.classList.contains('dark-theme');
        const gctx = graphCtx;
        gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        gctx.clearRect(0, 0, gw, gh);

        const padL = 48, padR = 16, padT = 14, padB = 24;
        const plotW = Math.max(60, gw - padL - padR);
        const plotH = Math.max(40, gh - padT - padB);
        graphPlotGeom = { padL, padR, padT, padB, plotW, plotH, w: gw, h: gh };

        const { series, unit } = extractGraphSeries(traj);
        if (!series.length) return;

        let minV = Infinity, maxV = -Infinity;
        for (const s of series) {
            for (const v of s.vals) {
                if (Number.isFinite(v)) { minV = Math.min(minV, v); maxV = Math.max(maxV, v); }
            }
        }
        if (!Number.isFinite(minV)) { minV = 0; maxV = 1; }
        if (minV > 0 && minV < maxV * 0.28) minV = 0;
        if (Math.abs(maxV - minV) < 1e-3) { minV -= 1; maxV += 1; }
        else {
            const pad = (maxV - minV) * 0.1;
            minV = minV >= 0 ? Math.max(0, minV - pad * 0.4) : minV - pad;
            maxV += pad;
        }

        const dur = Math.max(0.1, traj.duration);
        const toGX = (t) => padL + (t / dur) * plotW;
        const toGY = (v) => padT + plotH - ((v - minV) / (maxV - minV)) * plotH;

        // Фон и сетка
        gctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.55)' : 'rgba(248, 250, 252, 0.9)';
        gctx.fillRect(padL, padT, plotW, plotH);

        const gridCol = dark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';
        const lblCol = dark ? '#94a3b8' : '#64748b';
        gctx.strokeStyle = gridCol;
        gctx.lineWidth = 1;
        gctx.font = '600 10px "Inter", sans-serif';

        // Горизонтальные линии (3 шага)
        for (let i = 0; i <= 3; i++) {
            const frac = i / 3;
            const y = Math.round(padT + plotH * (1 - frac)) + 0.5;
            const val = minV + (maxV - minV) * frac;
            gctx.beginPath(); gctx.moveTo(padL, y); gctx.lineTo(padL + plotW, y); gctx.stroke();
            gctx.fillStyle = lblCol;
            gctx.textAlign = 'right';
            gctx.textBaseline = 'middle';
            gctx.fillText(fmt(val, Math.abs(maxV - minV) >= 20 ? 0 : 1), padL - 6, y);
        }

        // Нулевая линия, если 0 внутри диапазона
        if (minV < 0 && maxV > 0) {
            const y0 = Math.round(toGY(0)) + 0.5;
            gctx.strokeStyle = dark ? 'rgba(148,163,184,0.35)' : 'rgba(15,23,42,0.25)';
            gctx.beginPath(); gctx.moveTo(padL, y0); gctx.lineTo(padL + plotW, y0); gctx.stroke();
            gctx.strokeStyle = gridCol;
        }

        // Вертикальные линии времени
        const tTicks = dur <= 3.5 ? 6 : 5;
        for (let i = 0; i <= tTicks; i++) {
            const tVal = (dur * i) / tTicks;
            const x = Math.round(toGX(tVal)) + 0.5;
            gctx.beginPath(); gctx.moveTo(x, padT); gctx.lineTo(x, padT + plotH); gctx.stroke();
            gctx.fillStyle = lblCol;
            gctx.textAlign = 'center';
            gctx.textBaseline = 'top';
            gctx.fillText(`${fmt(tVal, 1)}с`, x, padT + plotH + 5);
        }

        // Подпись единицы измерения оси Y
        gctx.fillStyle = lblCol;
        gctx.textAlign = 'left';
        gctx.textBaseline = 'top';
        gctx.fillText(unit, padL + 4, padT + 2);

        // Кривые
        for (let si = 0; si < series.length; si++) {
            const s = series[si];
            gctx.save();
            gctx.strokeStyle = s.color;
            gctx.lineWidth = series.length === 1 ? 2.4 : 2.0;
            gctx.lineJoin = 'round';
            gctx.beginPath();
            for (let i = 0; i < traj.frames.length; i++) {
                const gx = toGX(traj.frames[i].t);
                const gy = toGY(s.vals[i]);
                if (i === 0) gctx.moveTo(gx, gy);
                else gctx.lineTo(gx, gy);
            }
            gctx.stroke();

            // Мягкая заливка под одиночной кривой
            if (series.length === 1) {
                gctx.lineTo(toGX(traj.frames[traj.frames.length - 1].t), padT + plotH);
                gctx.lineTo(toGX(traj.frames[0].t), padT + plotH);
                gctx.closePath();
                gctx.fillStyle = dark ? 'rgba(99, 102, 241, 0.14)' : 'rgba(37, 99, 235, 0.09)';
                gctx.fill();
            }
            gctx.restore();
        }

        // Легенда для многокривых графиков (энергии)
        if (series.length > 1) {
            let lx = padL + plotW - 6;
            gctx.font = '700 10.5px "Inter", sans-serif';
            gctx.textBaseline = 'top';
            for (let si = series.length - 1; si >= 0; si--) {
                const s = series[si];
                const tw = gctx.measureText(s.label).width;
                lx -= tw;
                gctx.fillStyle = s.color;
                gctx.textAlign = 'left';
                gctx.fillText(s.label, lx, padT + 3);
                lx -= 14;
            }
        }

        // Интерактивный ползунок времени (playhead!)
        const curT = Math.max(0, Math.min(dur, graphTime));
        const curFrac = curT / dur;
        const fIdx = Math.min(traj.frames.length - 1, Math.max(0, Math.round(curFrac * (traj.frames.length - 1))));
        const cx = toGX(curT);

        gctx.save();
        gctx.strokeStyle = '#ef4444';
        gctx.lineWidth = 1.8;
        gctx.beginPath();
        gctx.moveTo(cx, padT);
        gctx.lineTo(cx, padT + plotH);
        gctx.stroke();

        // Треугольник-ручка сверху ползунка
        gctx.fillStyle = '#ef4444';
        gctx.beginPath();
        gctx.moveTo(cx - 5, padT - 1);
        gctx.lineTo(cx + 5, padT - 1);
        gctx.lineTo(cx, padT + 6);
        gctx.closePath();
        gctx.fill();

        const readoutParts = [`t = ${fmt(curT, 2)} с`];
        for (const s of series) {
            const val = s.vals[fIdx] ?? 0;
            const cy = toGY(val);
            gctx.fillStyle = '#ffffff';
            gctx.strokeStyle = s.color;
            gctx.lineWidth = 2.4;
            gctx.beginPath();
            gctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
            gctx.fill();
            gctx.stroke();
            readoutParts.push(`${s.label} = ${fmt(val, 2)} ${unit}`);
        }
        gctx.restore();

        // Подсказка внизу, если ещё на t=0
        if (curT < 0.01 && !animRunning) {
            gctx.fillStyle = dark ? 'rgba(148,163,184,0.75)' : 'rgba(71,85,105,0.75)';
            gctx.font = '600 10.5px "Inter", sans-serif';
            gctx.textAlign = 'center';
            gctx.textBaseline = 'bottom';
            gctx.fillText('← Потяните по графику, чтобы увидеть положение схемы в любой момент времени →', padL + plotW * 0.5, padT + plotH - 4);
        }

        graphReadout.textContent = readoutParts.join('  •  ');
    };

    const scrubGraphToTime = (tTarget) => {
        const traj = ensureGraphTrajectory();
        if (!traj || !traj.frames?.length) return;
        const t = Math.max(0, Math.min(traj.duration, tTarget));
        graphTime = t;
        animTime = t;
        const frac = traj.duration > 0 ? t / traj.duration : 0;
        const idx = Math.min(traj.frames.length - 1, Math.max(0, Math.round(frac * (traj.frames.length - 1))));

        if (data.scene === 'sandbox') {
            if (!simInitSnapshot) simInitSnapshot = cloneSandbox(data.sandbox);
            applyTrajectoryFrame(data.sandbox, traj.frames[idx]);
        } else if (data.scene === 'projectile') {
            animTime = 0;
            data.tFrac = Math.max(0, Math.min(1, frac));
            const tPct = Math.round(data.tFrac * 100);
            const niT = specHost.querySelector('[data-in="tPct"]');
            const riT = specHost.querySelector('[data-rng="tPct"]');
            if (niT) niT.value = tPct;
            if (riT) riT.value = tPct;
        }
        renderNow();
    };

    const setGraphOpen = (open) => {
        const canGraph = data.scene !== 'lever';
        graphOpen = !!open && canGraph;
        graphDock.style.display = graphOpen ? 'flex' : 'none';
        const tglBtn = canvasBar.querySelector('[data-togglegraph]');
        if (tglBtn) tglBtn.classList.toggle('is-active', graphOpen);
        if (graphOpen) {
            if (data.scene === 'sandbox' && sbSelected) {
                if (sbSelected.kind === 'body') graphTargetKey = `body:${sbSelected.id}`;
                else if (sbSelected.kind === 'rope') graphTargetKey = `rope:${sbSelected.id}`;
                else if (sbSelected.kind === 'spring') graphTargetKey = `spring:${sbSelected.id}`;
            }
            graphDirty = true;
            syncGraphSelectors();
        }
        requestAnimationFrame(() => {
            ensureCanvasSize();
            renderNow();
        });
    };

    graphObjSel.addEventListener('change', () => {
        graphTargetKey = graphObjSel.value;
        syncGraphSelectors();
        renderGraphNow();
    });
    graphMetricSel.addEventListener('change', () => {
        graphMetricKey = graphMetricSel.value;
        renderGraphNow();
    });
    graphDurSel.addEventListener('change', () => {
        graphDuration = Number(graphDurSel.value) || 5;
        graphDirty = true;
        graphTime = Math.min(graphTime, graphDuration);
        renderGraphNow();
    });
    graphCloseBtn.addEventListener('click', () => setGraphOpen(false));

    // Интерактивное перетаскивание ползунка на графике (scrubbing!)
    let graphScrubbing = false;
    const scrubFromPointer = (ev) => {
        const cr = graphCanvas.getBoundingClientRect();
        const sx = ev.clientX - cr.left;
        const traj = ensureGraphTrajectory();
        if (!traj) return;
        const frac = Math.max(0, Math.min(1, (sx - graphPlotGeom.padL) / Math.max(10, graphPlotGeom.plotW)));
        scrubGraphToTime(frac * traj.duration);
    };
    graphCanvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || !graphOpen) return;
        e.preventDefault();
        if (animRunning) stopAnim(false);
        graphScrubbing = true;
        graphCanvas.setPointerCapture?.(e.pointerId);
        scrubFromPointer(e);
    });
    graphCanvas.addEventListener('pointermove', (e) => {
        if (!graphScrubbing) return;
        scrubFromPointer(e);
    });
    const endGraphScrub = () => { graphScrubbing = false; };
    graphCanvas.addEventListener('pointerup', endGraphScrub);
    graphCanvas.addEventListener('pointercancel', endGraphScrub);

    let cssW = 560, cssH = 440;
    const ensureCanvasSize = () => {
        const r = wrap.getBoundingClientRect();
        const cw = Math.max(360, Math.floor(r.width - 16));
        const ch = Math.max(280, Math.floor(r.height - 16));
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

    const fitActiveCamera = () => {
        ensureCanvasSize();
        if (data.scene === 'sandbox') {
            sbCamera = computeSandboxFitCamera(data.sandbox, cssW, cssH);
        } else if (data.scene === 'projectile') {
            projFixedScale = computeProjectileFitScale(solveMechanics(data), cssW, cssH);
        }
    };

    const stopAnim = (restoreSnapshot = false) => {
        animRunning = false;
        if (animRaf !== null) { cancelAnimationFrame(animRaf); animRaf = null; }
        if (restoreSnapshot) {
            animTime = 0;
            graphTime = 0;
            if (simInitSnapshot && data.scene === 'sandbox') {
                data.sandbox = cloneSandbox(simInitSnapshot);
                simInitSnapshot = null;
            }
        }
        const btn = canvasBar.querySelector('[data-anim]');
        if (btn) { btn.textContent = '▶ Пуск'; btn.classList.remove('is-running'); }
    };

    const toggleAnim = () => {
        if (animRunning) { stopAnim(false); renderNow(); return; }
        if (data.scene === 'sandbox') {
            if (!simInitSnapshot) {
                simInitSnapshot = cloneSandbox(data.sandbox);
                prepareSandboxForSimulation(data.sandbox);
            } else if (graphOpen && graphTraj && graphTime >= graphTraj.duration - 0.02) {
                graphTime = 0;
                animTime = 0;
                data.sandbox = cloneSandbox(simInitSnapshot);
                prepareSandboxForSimulation(data.sandbox);
            }
        } else if (graphOpen && graphTraj && graphTime >= graphTraj.duration - 0.02) {
            graphTime = 0;
            animTime = 0;
        }
        animRunning = true;
        animStartTs = performance.now() - animTime * 1000;
        animLastTs = performance.now();
        const btn = canvasBar.querySelector('[data-anim]');
        if (btn) { btn.textContent = '⏸ Пауза'; btn.classList.add('is-running'); }
        const tick = (now) => {
            if (!animRunning) return;
            const dt = Math.min(0.033, Math.max(0.004, (now - animLastTs) / 1000));
            animLastTs = now;
            animTime += dt;
            if (graphOpen) {
                const traj = ensureGraphTrajectory();
                if (traj && traj.frames?.length) {
                    if (animTime >= traj.duration) {
                        animTime = traj.duration;
                        graphTime = traj.duration;
                        scrubGraphToTime(traj.duration);
                        stopAnim(false);
                        renderNow();
                        return;
                    }
                    graphTime = animTime;
                    const frac = traj.duration > 0 ? animTime / traj.duration : 0;
                    const idx = Math.min(traj.frames.length - 1, Math.max(0, Math.round(frac * (traj.frames.length - 1))));
                    if (data.scene === 'sandbox') applyTrajectoryFrame(data.sandbox, traj.frames[idx]);
                    else if (data.scene === 'projectile') data.tFrac = Math.max(0, Math.min(1, frac));
                    renderNow();
                    animRaf = requestAnimationFrame(tick);
                    return;
                }
            }
            if (data.scene === 'sandbox') stepSandboxPhysics(data.sandbox, dt);
            renderNow();
            animRaf = requestAnimationFrame(tick);
        };
        animRaf = requestAnimationFrame(tick);
    };

    const deleteItemByRef = (ref, opts = {}) => {
        if (data.scene !== 'sandbox' || !ref) return;
        stopAnim(true); invalidateGraph(); pickPulleyForRope = null;
        if (!opts.skipUndo) pushUndo();
        const sb = data.sandbox;
        const { kind, id } = ref;
        if (kind === 'body') {
            sb.bodies = sb.bodies.filter(b => b.id !== id);
            sb.pulleys.forEach(p => { if (p.movableBodyId === id) delete p.movableBodyId; });
            sb.springs = sb.springs.filter(sp => !(sp.a?.type === 'body' && sp.a.id === id) && !(sp.b?.type === 'body' && sp.b.id === id));
            sb.ropes = sb.ropes.filter(rp => !(rp.a?.type === 'body' && rp.a.id === id) && !(rp.b?.type === 'body' && rp.b.id === id));
            sb.forces = sb.forces.filter(f => f.bodyId !== id);
        } else if (kind === 'surface') {
            sb.surfaces = sb.surfaces.filter(s => s.id !== id);
        } else if (kind === 'pulley') {
            sb.pulleys = sb.pulleys.filter(p => p.id !== id);
            sb.ropes.forEach(rp => { rp.viaPulleys = (rp.viaPulleys || []).filter(pid => pid !== id); });
        } else if (kind === 'spring') {
            sb.springs = sb.springs.filter(sp => sp.id !== id);
        } else if (kind === 'rope') {
            sb.ropes = sb.ropes.filter(rp => rp.id !== id);
        } else if (kind === 'force') {
            sb.forces = sb.forces.filter(f => f.id !== id);
        }
        sbSelected = null;
        rebuildQuickBar();
        renderNow();
    };

    const renderNow = () => {
        rafId = null;
        const dpr = ensureCanvasSize();
        if (data.scene === 'projectile' && !projFixedScale) fitActiveCamera();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const dark = document.body && document.body.classList.contains('dark-theme');
        lastRender = drawMechanicsScene(ctx, data, cssW, cssH, {
            theme: dark ? 'dark' : 'light',
            isEditor: true,
            animTime,
            isDynamic: animRunning || (data.scene === 'sandbox' && graphTime > 0.001),
            activeHandle: activeDrag?.id || null,
            fixedScale: projFixedScale,
            camera: data.scene === 'sandbox' ? sbCamera : undefined,
            selected: sbSelected,
            dropPreview,
            pendingLink,
            pickPulleyForRope,
            verticalGuide,
        });

        const sol = lastRender.sol;
        const badgeClass = sol.detached ? 'is-warn' : (sol.isRest ? 'is-ok' : 'is-warn');
        resultBox.innerHTML = `
            <div class="lt-plan-sec-title">Ответ и расчёт${graphTime > 0.005 ? ` <span style="font-weight:700;color:#2563eb;">(t=${fmt(graphTime, 2)} с)</span>` : ''}</div>
            ${(sol.lines || []).map(l => `<div class="lt-plan-mline">${esc(l)}</div>`).join('')}
            <div class="lt-phys-badge ${badgeClass}">${esc(sol.statusText || '')}</div>
        `;
        footerInfo.textContent = sol.boardSummary || '';
        if (graphOpen) renderGraphNow();
    };

    const scheduleRedraw = () => {
        if (rafId !== null) return;
        rafId = requestAnimationFrame(renderNow);
    };

    const syncQuickBarValues = () => {
        if (data.scene !== 'sandbox' || !sbSelected) return;
        const sb = data.sandbox;
        if (sbSelected.kind === 'body') {
            const b = sb.bodies.find(x => x.id === sbSelected.id);
            if (b) {
                const ni = quickBar.querySelector('[data-qin="body.m"]');
                const ri = quickBar.querySelector('[data-qrng="body.m"]');
                if (ni && document.activeElement !== ni) ni.value = fmt(b.m, 1);
                if (ri) ri.value = Math.min(20, b.m);
            }
        } else if (sbSelected.kind === 'surface') {
            const s = sb.surfaces.find(x => x.id === sbSelected.id && x.kind === 'ramp');
            if (s) {
                const alpha = Math.round(Math.atan2(s.height, s.width) * 180 / Math.PI);
                const ni = quickBar.querySelector('[data-qin="ramp.alpha"]');
                const ri = quickBar.querySelector('[data-qrng="ramp.alpha"]');
                if (ni && document.activeElement !== ni) ni.value = alpha;
                if (ri) ri.value = alpha;
            }
        } else if (sbSelected.kind === 'force') {
            const f = sb.forces.find(x => x.id === sbSelected.id);
            if (f) {
                const ni = quickBar.querySelector('[data-qin="force.mag"]');
                const ri = quickBar.querySelector('[data-qrng="force.mag"]');
                const ai = quickBar.querySelector('[data-qin="force.angleDeg"]');
                if (ni && document.activeElement !== ni) ni.value = Math.round(f.mag);
                if (ri) ri.value = Math.min(100, f.mag);
                if (ai && document.activeElement !== ai) ai.value = Math.round(f.angleDeg);
            }
        }
    };

    const updateTrashButton = () => {
        const lblEl = trashZone.querySelector('[data-el="trashLabel"]');
        const active = data.scene === 'sandbox' && !!sbSelected;
        trashZone.classList.toggle('is-ready', active);
        if (lblEl) {
            if (!active) {
                lblEl.textContent = 'Удалить';
            } else {
                const sb = data.sandbox;
                let name = '';
                if (sbSelected.kind === 'body') name = sb.bodies.find(x => x.id === sbSelected.id)?.label || 'груз';
                else if (sbSelected.kind === 'spring') name = 'пружину';
                else if (sbSelected.kind === 'rope') name = 'нить';
                else if (sbSelected.kind === 'pulley') name = 'блок';
                else if (sbSelected.kind === 'force') name = 'силу F';
                else if (sbSelected.kind === 'surface') name = 'опору';
                lblEl.textContent = name ? `Удалить ${name}` : 'Удалить';
            }
        }
    };

    trashZone.addEventListener('click', () => {
        if (data.scene === 'sandbox' && sbSelected) {
            deleteItemByRef(sbSelected);
        }
    });

    const rebuildQuickBar = () => {
        updateTrashButton();
        if (data.scene !== 'sandbox' || !sbSelected) {
            quickBar.style.display = 'none';
            quickBar.innerHTML = '';
            return;
        }
        const html = buildQuickBarHtml(data.sandbox, sbSelected, pickPulleyForRope);
        if (!html) { quickBar.style.display = 'none'; return; }
        quickBar.style.display = 'flex';
        quickBar.innerHTML = html;

        const sb = data.sandbox;
        const applyField = (field, raw) => {
            invalidateGraph();
            const v = parseFloat(String(raw).replace(',', '.'));
            if (!Number.isFinite(v)) return;
            if (field === 'body.m') {
                const b = sb.bodies.find(x => x.id === sbSelected.id);
                if (b && v >= 0.1) b.m = v;
            } else if (field === 'ramp.alpha') {
                const s = sb.surfaces.find(x => x.id === sbSelected.id && x.kind === 'ramp');
                if (s && v >= 5 && v <= 65) {
                    s.height = Number((s.width * Math.tan(v * Math.PI / 180)).toFixed(3));
                    snapAllBodiesToSurfaces(sb, 0.75);
                }
            } else if (field === 'surface.mu') {
                const s = sb.surfaces.find(x => x.id === sbSelected.id);
                if (s && v >= 0) s.mu = v;
            } else if (field === 'spring.k') {
                const sp = sb.springs.find(x => x.id === sbSelected.id);
                if (sp && v >= 5) sp.k = v;
            } else if (field === 'spring.stretchCm') {
                const sp = sb.springs.find(x => x.id === sbSelected.id);
                if (sp) {
                    const bm = new Map(sb.bodies.map(b => [b.id, b]));
                    const pa = getEndpointWorld(sp.a, bm), pb = getEndpointWorld(sp.b, bm);
                    const curLen = Math.hypot(pb.x - pa.x, pb.y - pa.y);
                    sp.restLen = Number(Math.max(0.2, curLen - v / 100).toFixed(3));
                }
            } else if (field === 'force.mag') {
                const f = sb.forces.find(x => x.id === sbSelected.id);
                if (f && v >= 0) f.mag = v;
            } else if (field === 'force.angleDeg') {
                const f = sb.forces.find(x => x.id === sbSelected.id);
                if (f) f.angleDeg = v;
            }
            syncQuickBarValues();
            scheduleRedraw();
        };

        quickBar.querySelectorAll('[data-qin]').forEach(inp => inp.addEventListener('input', () => applyField(inp.dataset.qin, inp.value)));
        quickBar.querySelectorAll('[data-qrng]').forEach(rng => rng.addEventListener('input', () => applyField(rng.dataset.qrng, rng.value)));
        quickBar.querySelectorAll('[data-qrmpulley]').forEach(btn => btn.addEventListener('click', () => {
            const rp = sb.ropes.find(x => x.id === sbSelected.id);
            if (!rp) return;
            pushUndo(); invalidateGraph();
            rp.viaPulleys = (rp.viaPulleys || []).filter(pid => pid !== btn.dataset.qrmpulley);
            rebuildQuickBar(); renderNow();
        }));
        quickBar.querySelectorAll('[data-qact]').forEach(btn => btn.addEventListener('click', () => {
            const act = btn.dataset.qact;
            if (act === 'del') { deleteItemByRef(sbSelected); return; }
            if (act === 'addPulley') {
                const rp = sb.ropes.find(x => x.id === sbSelected.id);
                if (!rp) return;
                const via = rp.viaPulleys || [];
                const unused = (sb.pulleys || []).filter(p => !via.includes(p.id));
                if (unused.length === 1) {
                    pushUndo(); invalidateGraph();
                    const p = unused[0];
                    const segIdx = findClosestRopeSegment(sb, rp, p.x, p.y);
                    rp.viaPulleys = [...via];
                    rp.viaPulleys.splice(segIdx, 0, p.id);
                    pickPulleyForRope = null;
                } else if (unused.length > 1) {
                    pickPulleyForRope = pickPulleyForRope === rp.id ? null : rp.id;
                    canvas.style.cursor = pickPulleyForRope ? 'crosshair' : 'default';
                }
                rebuildQuickBar(); renderNow();
                return;
            }
            pushUndo(); invalidateGraph(); pickPulleyForRope = null;
            if (act === 'toggleShape') {
                const b = sb.bodies.find(x => x.id === sbSelected.id);
                if (b) b.shape = b.shape === 'ball' ? 'block' : 'ball';
            } else if (act === 'alignVert') {
                const b = sb.bodies.find(x => x.id === sbSelected.id);
                if (b) snapBodyVerticalPlumb(sb, b, 6.0);
            } else if (act === 'addForce') {
                const fid = `f_${Date.now()}`;
                sb.forces.push({ id: fid, bodyId: sbSelected.id, mag: 20, angleDeg: 0, label: 'F', color: '#059669' });
                sbSelected = { kind: 'force', id: fid };
            } else if (act === 'flipRamp') {
                const s = sb.surfaces.find(x => x.id === sbSelected.id && x.kind === 'ramp');
                if (s) { s.flip = !s.flip; snapAllBodiesToSurfaces(sb, 0.9); }
            } else if (act === 'toRope') {
                sbSelected = replaceSpringWithRope(sb, sbSelected.id);
            } else if (act === 'toSpring') {
                sbSelected = replaceRopeWithSpring(sb, sbSelected.id);
            } else if (act === 'makeMovablePulley') {
                const p = sb.pulleys.find(x => x.id === sbSelected.id);
                if (p && sb.bodies?.length) {
                    const nearestB = [...sb.bodies].sort((a, b) => Math.hypot(a.x - p.x, a.y - (p.y - 1)) - Math.hypot(b.x - p.x, b.y - (p.y - 1)))[0];
                    if (nearestB) {
                        p.movableBodyId = nearestB.id;
                        p.offsetY = 1.0;
                        syncMovablePulleys(sb);
                    }
                }
            } else if (act === 'makeFixedPulley') {
                const p = sb.pulleys.find(x => x.id === sbSelected.id);
                if (p) delete p.movableBodyId;
            }
            rebuildQuickBar();
            renderNow();
        }));
    };

    const rebuildChrome = () => {
        overlay.querySelectorAll('[data-scene]').forEach(b => b.classList.toggle('active', b.dataset.scene === data.scene));
        const isSb = data.scene === 'sandbox';
        partsDock.style.display = isSb ? 'flex' : 'none';
        specHost.style.display = isSb ? 'none' : 'flex';

        if (isSb) {
            canvasBar.innerHTML = `
                <div class="lt-lego-bases">
                    <select class="lt-lego-select" data-sbpreset="1" style="max-width:175px;" title="Выбрать готовую задачу ОГЭ/ЕГЭ">
                        <option value="">Готовые задачи…</option>
                        ${SANDBOX_PRESETS.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
                    </select>
                    <span class="lt-dnd-hint">Тащите детали слева • Поверх = <b>замена</b></span>
                </div>
                <div class="lt-lego-actions">
                    <button type="button" class="lt-lego-play" data-anim="1">▶ Пуск</button>
                    <button type="button" class="lt-chip ${graphOpen ? 'is-active' : ''}" data-togglegraph="1" title="Открыть графики величин и перемотку по времени">📈 Графики</button>
                    <button type="button" class="lt-chip" data-simreset="1" title="Сбросить в t=0">↺</button>
                    <button type="button" class="lt-chip" data-sbundo="1" title="Отменить (Ctrl+Z)">↶</button>
                    <button type="button" class="lt-chip" data-fit="1" title="Вместить схему">⊞</button>
                </div>
            `;
            canvasBar.querySelector('[data-sbpreset]')?.addEventListener('change', (e) => {
                const id = e.target.value;
                e.target.value = '';
                if (!id) return;
                stopAnim(false); invalidateGraph(); pickPulleyForRope = null; pushUndo();
                data.sandbox = createDefaultSandbox(id);
                sbSelected = null;
                fitActiveCamera();
                rebuildQuickBar();
                renderNow();
            });
            canvasBar.querySelector('[data-anim]')?.addEventListener('click', toggleAnim);
            canvasBar.querySelector('[data-togglegraph]')?.addEventListener('click', () => setGraphOpen(!graphOpen));
            canvasBar.querySelector('[data-simreset]')?.addEventListener('click', () => { stopAnim(true); renderNow(); });
            canvasBar.querySelector('[data-sbundo]')?.addEventListener('click', () => {
                if (!sbUndoStack.length) return;
                stopAnim(false); invalidateGraph(); pickPulleyForRope = null;
                data.sandbox = sbUndoStack.pop();
                sbSelected = null;
                rebuildQuickBar();
                renderNow();
            });
            canvasBar.querySelector('[data-fit]')?.addEventListener('click', () => { fitActiveCamera(); renderNow(); });
            rebuildQuickBar();
        } else {
            quickBar.style.display = 'none';
            if (data.scene === 'lever' && graphOpen) setGraphOpen(false);
            const presets = MECHANICS_SCENE_PRESETS[data.scene] || [];
            const scMeta = MECHANICS_SCENES.find(x => x.id === data.scene) || MECHANICS_SCENES[0];
            canvasBar.innerHTML = `
                <div class="lt-lego-bases">
                    ${presets.map(p => `<button type="button" class="lt-chip" data-mpreset="${p.id}">${p.name}</button>`).join('')}
                </div>
                <div class="lt-lego-actions">
                    ${data.scene === 'projectile' ? `<button type="button" class="lt-chip" data-fit="1">⊞</button>` : ''}
                    ${scMeta.canAnimate ? `<button type="button" class="lt-chip ${graphOpen ? 'is-active' : ''}" data-togglegraph="1" title="Графики и перемотка по времени">📈 Графики</button>` : ''}
                    ${scMeta.canAnimate ? `<button type="button" class="lt-lego-play" data-anim="1">▶ Пуск</button>` : ''}
                </div>
            `;
            canvasBar.querySelectorAll('[data-mpreset]').forEach(b => b.addEventListener('click', () => {
                stopAnim(true); invalidateGraph();
                const pr = presets.find(p => p.id === b.dataset.mpreset);
                if (!pr) return;
                Object.assign(data, pr);
                if (pr.loads) data.loads = pr.loads.map(l => ({ ...l }));
                if (data.scene === 'projectile') fitActiveCamera();
                rebuildSpecControls();
                renderNow();
            }));
            canvasBar.querySelector('[data-fit]')?.addEventListener('click', () => { fitActiveCamera(); renderNow(); });
            canvasBar.querySelector('[data-togglegraph]')?.addEventListener('click', () => setGraphOpen(!graphOpen));
            canvasBar.querySelector('[data-anim]')?.addEventListener('click', toggleAnim);
            rebuildSpecControls();
        }
    };

    const rebuildSpecControls = () => {
        specHost.innerHTML = buildSpecializedControlsHtml(data);
        specHost.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
            stopAnim(true); invalidateGraph();
            const [k, v] = b.dataset.set.split(':');
            data[k] = v;
            rebuildSpecControls();
            renderNow();
        }));
        const syncSpec = () => {
            ['v0', 'angle', 'h0', 'armMax', 'R', 'v', 'L', 'alpha', 'm'].forEach(k => {
                const ni = specHost.querySelector(`[data-in="${k}"]`);
                const ri = specHost.querySelector(`[data-rng="${k}"]`);
                if (ni && document.activeElement !== ni) ni.value = fmt(data[k], 1);
                if (ri) ri.value = data[k];
            });
            const tPct = Math.round((data.tFrac ?? 0.28) * 100);
            const niT = specHost.querySelector('[data-in="tPct"]');
            const riT = specHost.querySelector('[data-rng="tPct"]');
            if (niT && document.activeElement !== niT) niT.value = tPct;
            if (riT) riT.value = tPct;
        };
        specHost.querySelectorAll('[data-in]').forEach(inp => inp.addEventListener('input', () => {
            const k = inp.dataset.in, v = parseFloat(String(inp.value).replace(',', '.'));
            if (!Number.isFinite(v)) return;
            if (k === 'tPct') {
                data.tFrac = Math.max(0, Math.min(1, v / 100));
                if (graphOpen && graphTraj) graphTime = data.tFrac * graphTraj.duration;
            } else {
                data[k] = Math.max(0, v);
                invalidateGraph(false);
            }
            syncSpec(); scheduleRedraw();
        }));
        specHost.querySelectorAll('[data-rng]').forEach(rng => rng.addEventListener('input', () => {
            const k = rng.dataset.rng, v = parseFloat(rng.value);
            if (k === 'tPct') {
                data.tFrac = Math.max(0, Math.min(1, v / 100));
                if (graphOpen && graphTraj) graphTime = data.tFrac * graphTraj.duration;
            } else {
                data[k] = v;
                invalidateGraph(false);
            }
            syncSpec(); scheduleRedraw();
        }));
        specHost.querySelector('[data-lever="add"]')?.addEventListener('click', () => {
            const nextId = Math.max(0, ...(data.loads || []).map(l => l.id || 0)) + 1;
            const used = new Set((data.loads || []).map(l => l.pos));
            let p = -1;
            for (const c of [-2, 2, -4, 4, -1, 1, 3, -3]) { if (!used.has(c)) { p = c; break; } }
            data.loads.push({ id: nextId, pos: p, F: 4 });
            rebuildSpecControls(); renderNow();
        });
        specHost.querySelectorAll('[data-ldel]').forEach(b => b.addEventListener('click', () => {
            data.loads = data.loads.filter(l => l.id !== Number(b.dataset.ldel));
            rebuildSpecControls(); renderNow();
        }));
        specHost.querySelectorAll('[data-lpos]').forEach(inp => inp.addEventListener('input', () => {
            const item = data.loads.find(l => l.id === Number(inp.dataset.lpos));
            const v = parseFloat(String(inp.value).replace(',', '.'));
            if (item && Number.isFinite(v)) { item.pos = Math.max(-(data.armMax || 6), Math.min(data.armMax || 6, v)); scheduleRedraw(); }
        }));
        specHost.querySelectorAll('[data-lforce]').forEach(inp => inp.addEventListener('input', () => {
            const item = data.loads.find(l => l.id === Number(inp.dataset.lforce));
            const v = parseFloat(String(inp.value).replace(',', '.'));
            if (item && Number.isFinite(v)) { item.F = Math.max(-50, Math.min(50, v)); scheduleRedraw(); }
        }));
    };

    // =========================================================================
    // 4. DRAG-AND-DROP ИЗ ЛЕВОЙ ПАЛИТРЫ ДЕТАЛЕЙ (С ЖИВЫМ ПРЕВЬЮ И ЗАМЕНОЙ!)
    // =========================================================================
    let dockGhostEl = null;
    const clearDockGhost = () => {
        if (dockGhostEl) { dockGhostEl.remove(); dockGhostEl = null; }
        dropPreview = null;
    };

    partsDock.querySelectorAll('[data-part]').forEach(card => {
        card.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 || data.scene !== 'sandbox') return;
            e.preventDefault();
            const partKind = card.dataset.part;
            const partMeta = DOCK_PARTS.find(p => p.kind === partKind);
            const startX = e.clientX, startY = e.clientY;
            let moved = false;

            dockGhostEl = document.createElement('div');
            dockGhostEl.className = 'lt-dnd-ghost';
            dockGhostEl.innerHTML = `${partMeta.svg}<span>${partMeta.label}</span>`;
            dockGhostEl.style.left = `${e.clientX}px`;
            dockGhostEl.style.top = `${e.clientY}px`;
            document.body.appendChild(dockGhostEl);

            const onMove = (ev) => {
                if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 6) moved = true;
                const cr = canvas.getBoundingClientRect();
                const inCanvas = ev.clientX >= cr.left && ev.clientX <= cr.right && ev.clientY >= cr.top && ev.clientY <= cr.bottom;
                if (inCanvas && lastRender?.toWorld) {
                    if (dockGhostEl) dockGhostEl.style.opacity = '0';
                    const sx = ev.clientX - cr.left, sy = ev.clientY - cr.top;
                    const wp = lastRender.toWorld(sx, sy);
                    dropPreview = resolveSandboxDrop(data.sandbox, partKind, wp.x, wp.y, sx, sy, lastRender);
                    scheduleRedraw();
                } else {
                    if (dockGhostEl) {
                        dockGhostEl.style.opacity = '1';
                        dockGhostEl.style.left = `${ev.clientX}px`;
                        dockGhostEl.style.top = `${ev.clientY}px`;
                    }
                    if (dropPreview) { dropPreview = null; scheduleRedraw(); }
                }
            };

            const onUp = (ev) => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                const plan = dropPreview;
                clearDockGhost();

                if (!moved && lastRender?.toWorld) {
                    // Простой клик по Нити или Пружине -> запускаем понятное проведение кликами (1-й груз → блок → 2-й груз)!
                    if (partKind === 'rope' || partKind === 'spring') {
                        pendingLink = {
                            kind: partKind,
                            a: null,
                            viaPulleys: [],
                            pts: [],
                            cursor: null,
                            badge: partKind === 'rope' ? 'Кликните по 1-му грузу или блоку (Esc — отмена)' : 'Кликните по 1-му грузу или стенке (Esc — отмена)',
                        };
                        canvas.style.cursor = 'crosshair';
                        renderNow();
                        return;
                    }
                    const sx = cssW * 0.5, sy = cssH * 0.48;
                    const wp = lastRender.toWorld(sx, sy);
                    const clickPlan = resolveSandboxDrop(data.sandbox, partKind, wp.x, wp.y, sx, sy, lastRender);
                    if (clickPlan && clickPlan.action !== 'noop') {
                        stopAnim(true); invalidateGraph(); pickPulleyForRope = null; pushUndo();
                        sbSelected = applySandboxDrop(data.sandbox, clickPlan);
                        rebuildQuickBar(); renderNow();
                    }
                    return;
                }

                if (plan && (plan.action === 'start_rope' || plan.action === 'start_spring')) {
                    const cr = canvas.getBoundingClientRect();
                    pendingLink = {
                        kind: plan.action === 'start_rope' ? 'rope' : 'spring',
                        a: plan.a,
                        viaPulleys: [...(plan.viaPulleys || [])],
                        pts: plan.pts ? [...plan.pts] : [plan.pt],
                        cursor: { sx: ev.clientX - cr.left, sy: ev.clientY - cr.top },
                        badge: plan.action === 'start_rope' ? 'Кликните по блоку (можно несколько) или 2-му грузу' : 'Кликните по 2-му грузу или стенке (Esc — отмена)',
                    };
                    canvas.style.cursor = 'crosshair';
                    renderNow();
                    return;
                }

                if (plan && plan.action !== 'noop') {
                    stopAnim(true); invalidateGraph(); pickPulleyForRope = null; pushUndo();
                    sbSelected = applySandboxDrop(data.sandbox, plan);
                    rebuildQuickBar();
                }
                renderNow();
            };

            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
        });
    });

    // =========================================================================
    // 5. ПЕРЕТАСКИВАНИЕ ДЕТАЛЕЙ, РУЧЕК, КОНЦОВ ПРУЖИН/НИТЕЙ И СБРОС В 🗑 КОРЗИНУ
    // =========================================================================
    const isOverTrash = (clientX, clientY) => {
        const tr = trashZone.getBoundingClientRect();
        return clientX >= tr.left - 8 && clientX <= tr.right + 8 && clientY >= tr.top - 8 && clientY <= tr.bottom + 8;
    };

    canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.button !== 1) return;
        const cr = canvas.getBoundingClientRect();
        const sx = e.clientX - cr.left, sy = e.clientY - cr.top;

        if (data.scene === 'sandbox') {
            const sb = data.sandbox;
            if (!lastRender?.toWorld) return;
            const wPos = lastRender.toWorld(sx, sy);
            if (e.button === 1) {
                activeDrag = { kind: 'pan', sx, sy, panX: sbCamera.panX, panY: sbCamera.panY };
                canvas.setPointerCapture?.(e.pointerId);
                return;
            }
            // Режим добавления дополнительных блоков на выбранную нить («⚙️ + Через блок»)
            if (pickPulleyForRope) {
                const hitP = hitTestSandbox(sb, sx, sy, lastRender);
                const rp = sb.ropes.find(r => r.id === pickPulleyForRope);
                if (rp && hitP?.kind === 'pulley' && !(rp.viaPulleys || []).includes(hitP.id)) {
                    stopAnim(true); invalidateGraph(); pushUndo();
                    const segIdx = findClosestRopeSegment(sb, rp, hitP.item.x, hitP.item.y);
                    rp.viaPulleys = rp.viaPulleys || [];
                    rp.viaPulleys.splice(segIdx, 0, hitP.id);
                    const remaining = (sb.pulleys || []).filter(p => !rp.viaPulleys.includes(p.id));
                    if (remaining.length === 0) {
                        pickPulleyForRope = null;
                        canvas.style.cursor = 'default';
                    }
                    sbSelected = { kind: 'rope', id: rp.id };
                    rebuildQuickBar(); renderNow();
                    return;
                }
                pickPulleyForRope = null;
                canvas.style.cursor = 'default';
                rebuildQuickBar();
            }
            // Интерактивное проведение нити / пружины кликами (груз → блок 1 → блок 2 → ... → груз)
            if (pendingLink) {
                const hitL = hitTestSandbox(sb, sx, sy, lastRender);
                const SUB_D = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
                const subI = (n) => String(n).split('').map(c => SUB_D[Number(c)] ?? c).join('');
                if (!pendingLink.a) {
                    // 1-й клик
                    if (pendingLink.kind === 'rope' && hitL?.kind === 'pulley') {
                        pendingLink.viaPulleys.push(hitL.id);
                        pendingLink.pts.push({ x: hitL.item.x, y: hitL.item.y });
                        pendingLink.badge = 'Кликните по 1-му грузу или потолку (Esc — отмена)';
                    } else if (hitL?.kind === 'body') {
                        pendingLink.a = { type: 'body', id: hitL.id };
                        pendingLink.pts.unshift({ x: hitL.item.x, y: hitL.item.y });
                        pendingLink.badge = pendingLink.kind === 'rope' ? 'Кликните по блоку (можно несколько) или 2-му грузу' : 'Кликните по 2-му грузу или стенке';
                    } else {
                        const ep = snapEndpointTarget(sb, wPos.x, wPos.y);
                        pendingLink.a = ep;
                        pendingLink.pts.unshift({ x: ep.x ?? wPos.x, y: ep.y ?? wPos.y });
                        pendingLink.badge = pendingLink.kind === 'rope' ? 'Кликните по блоку (можно несколько) или грузу' : 'Кликните по грузу или стенке';
                    }
                    renderNow();
                    return;
                }
                // Промежуточный клик по блоку для нити -> огибаем блок и ведём дальше (можно через 2, 3, 4+ блока!)
                if (pendingLink.kind === 'rope' && hitL?.kind === 'pulley') {
                    if (!pendingLink.viaPulleys.includes(hitL.id)) {
                        pendingLink.viaPulleys.push(hitL.id);
                        pendingLink.pts.push({ x: hitL.item.x, y: hitL.item.y });
                    }
                    pendingLink.badge = `⚙️ Через ${pendingLink.viaPulleys.length} блок(а)! Кликните ещё блок или 2-й груз`;
                    renderNow();
                    return;
                }
                // Финальный клик: второй груз или опора!
                const epB = hitL?.kind === 'body'
                    ? { type: 'body', id: hitL.id }
                    : snapEndpointTarget(sb, wPos.x, wPos.y);
                if (pendingLink.a.type === 'body' && epB.type === 'body' && pendingLink.a.id === epB.id) return;
                stopAnim(true); invalidateGraph(); pushUndo();
                if (pendingLink.kind === 'rope') {
                    const rpid = `rp_${Date.now()}`;
                    sb.ropes.push({
                        id: rpid, a: pendingLink.a, b: epB,
                        viaPulleys: [...pendingLink.viaPulleys],
                        label: `T${subI(sb.ropes.length + 1)}`,
                    });
                    sbSelected = { kind: 'rope', id: rpid };
                } else {
                    const bm = new Map(sb.bodies.map(b => [b.id, b]));
                    const pa = getEndpointWorld(pendingLink.a, bm), pb = getEndpointWorld(epB, bm);
                    const dist = Math.max(0.5, Math.hypot(pb.x - pa.x, pb.y - pa.y));
                    const spid = `sp_${Date.now()}`;
                    sb.springs.push({
                        id: spid, a: pendingLink.a, b: epB, k: 80,
                        restLen: Number(Math.max(0.3, dist - 0.15).toFixed(2)),
                        label: `k${subI(sb.springs.length + 1)}`,
                    });
                    sbSelected = { kind: 'spring', id: spid };
                }
                pendingLink = null;
                canvas.style.cursor = 'default';
                rebuildQuickBar();
                renderNow();
                return;
            }
            const hit = hitTestSandbox(sb, sx, sy, lastRender);
            if (!hit) {
                sbSelected = null;
                rebuildQuickBar();
                activeDrag = { kind: 'pan', sx, sy, panX: sbCamera.panX, panY: sbCamera.panY };
                canvas.setPointerCapture?.(e.pointerId);
                canvas.style.cursor = 'grabbing';
                renderNow();
                return;
            }
            stopAnim(false);
            if (hit.kind === 'handle') {
                pushUndo(); invalidateGraph();
                const h = hit.handle;
                if (h.kind === 'forceTip') sbSelected = { kind: 'force', id: h.forceId };
                activeDrag = { kind: 'sbHandle', handle: h };
                canvas.setPointerCapture?.(e.pointerId);
                canvas.style.cursor = 'grabbing';
                rebuildQuickBar(); renderNow();
                return;
            }

            sbSelected = { kind: hit.kind, id: hit.id };
            rebuildQuickBar();
            if (hit.kind === 'body' || hit.kind === 'pulley' || hit.kind === 'surface') {
                pushUndo(); invalidateGraph();
                activeDrag = {
                    kind: 'sbMove',
                    targetKind: hit.kind,
                    id: hit.id,
                    startW: wPos,
                    orig: JSON.parse(JSON.stringify(hit.item)),
                };
                canvas.setPointerCapture?.(e.pointerId);
                canvas.style.cursor = 'grabbing';
            }
            renderNow();
            return;
        }

        const found = (lastRender.handles || []).find(h => Math.hypot(sx - h.x, sy - h.y) <= (h.r || 16));
        if (!found) return;
        stopAnim(false);
        activeDrag = { kind: 'sceneHandle', ...found };
        canvas.setPointerCapture?.(e.pointerId);
        canvas.style.cursor = 'grabbing';
        renderNow();
    });

    canvas.addEventListener('pointermove', (e) => {
        const cr = canvas.getBoundingClientRect();
        const sx = e.clientX - cr.left, sy = e.clientY - cr.top;

        if (data.scene === 'sandbox') {
            if (pendingLink) {
                const hitHover = hitTestSandbox(data.sandbox, sx, sy, lastRender);
                pendingLink.cursor = { sx, sy };
                if (pendingLink.kind === 'rope' && hitHover?.kind === 'pulley') {
                    pendingLink.badge = '⚙️ Кликните, чтобы провести через этот блок';
                } else if (hitHover?.kind === 'body') {
                    pendingLink.badge = `${pendingLink.kind === 'rope' ? '━' : '〰'} Прикрепить к ${hitHover.item.label}`;
                } else if (!pendingLink.a) {
                    pendingLink.badge = pendingLink.kind === 'rope' ? 'Кликните по 1-му грузу или блоку' : 'Кликните по 1-му грузу или стенке';
                } else {
                    pendingLink.badge = pendingLink.kind === 'rope' ? 'Кликните по блоку или 2-му грузу (Esc — отмена)' : 'Кликните по 2-му грузу или стенке (Esc — отмена)';
                }
                scheduleRedraw();
                return;
            }
            if (!activeDrag) {
                const hit = hitTestSandbox(data.sandbox, sx, sy, lastRender);
                canvas.style.cursor = hit ? 'grab' : 'move';
                return;
            }
            const sb = data.sandbox;
            if (activeDrag.kind === 'pan') {
                sbCamera.panX = activeDrag.panX + (sx - activeDrag.sx);
                sbCamera.panY = activeDrag.panY + (sy - activeDrag.sy);
                scheduleRedraw();
                return;
            }
            const wPos = lastRender.toWorld(sx, sy);
            if (activeDrag.kind === 'sbMove') {
                trashZone.classList.toggle('is-hot', isOverTrash(e.clientX, e.clientY));
                const dx = wPos.x - activeDrag.startW.x;
                const dy = wPos.y - activeDrag.startW.y;
                if (activeDrag.targetKind === 'body') {
                    const b = sb.bodies.find(x => x.id === activeDrag.id);
                    if (b) {
                        b.x = activeDrag.orig.x + dx;
                        b.y = activeDrag.orig.y + dy;
                        verticalGuide = null;
                        if (!e.altKey) {
                            const onSurf = snapBodyToSurface(b, sb.surfaces, 0.58);
                            if (!onSurf) {
                                verticalGuide = snapBodyVerticalPlumb(sb, b, 0.65);
                            }
                        }
                        syncMovablePulleys(sb);
                    }
                } else if (activeDrag.targetKind === 'pulley') {
                    const p = sb.pulleys.find(x => x.id === activeDrag.id);
                    if (p) {
                        p.x = activeDrag.orig.x + dx;
                        p.y = activeDrag.orig.y + dy;
                        if (p.movableBodyId) {
                            const mb = sb.bodies.find(b => b.id === p.movableBodyId);
                            if (mb) { mb.x = p.x; mb.y = p.y - (p.offsetY ?? 1.0); }
                        }
                    }
                } else if (activeDrag.targetKind === 'surface') {
                    const s = sb.surfaces.find(x => x.id === activeDrag.id);
                    if (s) {
                        if (s.kind === 'ramp') { s.x = activeDrag.orig.x + dx; s.y = activeDrag.orig.y + dy; }
                        else { s.x1 = activeDrag.orig.x1 + dx; s.y1 = activeDrag.orig.y1 + dy; s.x2 = activeDrag.orig.x2 + dx; s.y2 = activeDrag.orig.y2 + dy; }
                    }
                }
                invalidateGraph(false);
                scheduleRedraw();
                return;
            }
            if (activeDrag.kind === 'sbHandle') {
                const h = activeDrag.handle;
                if (h.kind === 'rampPeak') {
                    const s = sb.surfaces.find(x => x.id === h.surfaceId);
                    if (s) { s.height = Math.max(0.4, Math.min(7.5, Number((wPos.y - s.y).toFixed(2)))); snapAllBodiesToSurfaces(sb, 0.75); }
                } else if (h.kind === 'rampFoot') {
                    const s = sb.surfaces.find(x => x.id === h.surfaceId);
                    if (s) {
                        if (s.flip) {
                            const rightEdge = s.x + s.width;
                            const newX = Math.min(rightEdge - 1.5, wPos.x);
                            s.width = Number((rightEdge - newX).toFixed(2));
                            s.x = Number(newX.toFixed(2));
                        } else {
                            s.width = Math.max(1.5, Math.min(12, Number((wPos.x - s.x).toFixed(2))));
                        }
                        snapAllBodiesToSurfaces(sb, 0.75);
                    }
                } else if (h.kind === 'surfEnd') {
                    const s = sb.surfaces.find(x => x.id === h.surfaceId);
                    if (s) {
                        if (h.end === 1) { s.x1 = Number(wPos.x.toFixed(2)); s.y1 = s.kind === 'floor' ? s.y2 : Number(wPos.y.toFixed(2)); }
                        else { s.x2 = Number(wPos.x.toFixed(2)); s.y2 = s.kind === 'floor' ? s.y1 : Number(wPos.y.toFixed(2)); }
                    }
                } else if (h.kind === 'springEnd') {
                    const sp = sb.springs.find(x => x.id === h.springId);
                    if (sp) sp[h.end] = snapEndpointTarget(sb, wPos.x, wPos.y);
                } else if (h.kind === 'ropeEnd') {
                    const rp = sb.ropes.find(x => x.id === h.ropeId);
                    if (rp) rp[h.end] = snapEndpointTarget(sb, wPos.x, wPos.y);
                } else if (h.kind === 'ropeMid') {
                    // Тянем «+» на любом участке нити к блоку -> вставляем этот блок в нужный участок (поддержка 2, 3+ блоков!)
                    const rp = sb.ropes.find(x => x.id === h.ropeId);
                    const bm = new Map(sb.bodies.map(b => [b.id, b]));
                    const pm = new Map((sb.pulleys || []).map(p => [p.id, p]));
                    if (rp) {
                        const via = rp.viaPulleys || [];
                        const segIdx = Number.isInteger(h.segIdx) ? h.segIdx : 0;
                        const prevPt = segIdx === 0 ? getEndpointWorld(rp.a, bm) : (pm.get(via[segIdx - 1]) || getEndpointWorld(rp.a, bm));
                        const nextPt = segIdx >= via.length ? getEndpointWorld(rp.b, bm) : (pm.get(via[segIdx]) || getEndpointWorld(rp.b, bm));
                        let nearP = null, bestD = 1.05;
                        for (const p of (sb.pulleys || [])) {
                            if (via.includes(p.id)) continue;
                            const d = Math.hypot(p.x - wPos.x, p.y - wPos.y);
                            if (d < bestD) { bestD = d; nearP = p; }
                        }
                        activeDrag.hookPulleyId = nearP ? nearP.id : null;
                        dropPreview = {
                            ghostLine: { isSpring: false, pts: [{ x: prevPt.x, y: prevPt.y }, nearP ? { x: nearP.x, y: nearP.y } : wPos, { x: nextPt.x, y: nextPt.y }] },
                            isReplace: !!nearP,
                            badge: nearP ? '⚙️ Отпустите, чтобы провести через этот блок' : 'Потяните на любой свободный блок',
                            cursor: { sx, sy },
                        };
                    }
                } else if (h.kind === 'forceTip') {
                    const f = sb.forces.find(x => x.id === h.forceId);
                    if (f) {
                        const vx = sx - h.bodyX, vy = h.bodyY - sy;
                        const pxLen = Math.max(0, Math.hypot(vx, vy) - 14);
                        f.mag = Math.max(1, Math.min(200, Math.round(pxLen / Math.max(h.fScale, 0.8))));
                        f.angleDeg = Math.round((Math.atan2(vy, vx) * 180 / Math.PI) / 5) * 5;
                    }
                }
                invalidateGraph(false);
                syncQuickBarValues();
                scheduleRedraw();
                return;
            }
            return;
        }

        if (!activeDrag) {
            const found = (lastRender.handles || []).find(h => Math.hypot(sx - h.x, sy - h.y) <= (h.r || 16));
            canvas.style.cursor = found ? 'grab' : 'default';
            return;
        }
        const h = activeDrag;
        if (h.id === 'v0Tip') {
            const dx = Math.max(2, sx - h.startX), dy = Math.max(0, h.startY - sy);
            data.v0 = Math.max(4, Math.min(60, Math.round(Math.hypot(dx, dy) / h.vScale)));
            data.angle = Math.max(0, Math.min(85, Math.round((Math.atan2(dy, dx) * 180) / Math.PI)));
        } else if (h.id === 'ballT') {
            data.tFrac = Math.max(0, Math.min(1, h.L > 0.1 ? ((sx - h.originX) / h.pxPerM) / h.L : 0.5));
        } else if (h.id?.startsWith('load_')) {
            const proj = ((sx - h.pivotX) * h.cosT + (sy - h.pivotY) * h.sinT) / h.pxPerUnit;
            const snapped = Math.max(-h.armMax, Math.min(h.armMax, Math.round(proj * 2) / 2));
            const item = (data.loads || []).find(l => l.id === h.loadId);
            if (item && Math.abs(snapped) >= 0.5) item.pos = snapped;
        } else if (h.id === 'pendBob') {
            data.alpha = Math.max(5, Math.min(70, Math.round(Math.atan2(Math.abs(sx - h.topX), Math.max(10, sy - h.topY)) * 180 / Math.PI)));
        }
        scheduleRedraw();
    });

    const endDrag = (e) => {
        if (!activeDrag) return;
        const wasMove = activeDrag.kind === 'sbMove';
        const ref = wasMove ? { kind: activeDrag.targetKind, id: activeDrag.id } : null;
        if (activeDrag.kind === 'sbHandle' && activeDrag.handle?.kind === 'ropeMid' && activeDrag.hookPulleyId) {
            const rp = data.sandbox.ropes.find(x => x.id === activeDrag.handle.ropeId);
            if (rp) {
                rp.viaPulleys = rp.viaPulleys || [];
                if (!rp.viaPulleys.includes(activeDrag.hookPulleyId)) {
                    const idx = Number.isInteger(activeDrag.handle.segIdx)
                        ? Math.max(0, Math.min(rp.viaPulleys.length, activeDrag.handle.segIdx))
                        : rp.viaPulleys.length;
                    rp.viaPulleys.splice(idx, 0, activeDrag.hookPulleyId);
                }
                invalidateGraph();
                rebuildQuickBar();
            }
        }
        activeDrag = null;
        dropPreview = null;
        verticalGuide = null;
        trashZone.classList.remove('is-hot');
        canvas.style.cursor = 'default';
        if (wasMove && e && isOverTrash(e.clientX, e.clientY)) {
            deleteItemByRef(ref, { skipUndo: true });
            return;
        }
        scheduleRedraw();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('wheel', (e) => {
        if (data.scene !== 'sandbox') return;
        e.preventDefault();
        sbCamera.pxPerM = Math.max(20, Math.min(110, sbCamera.pxPerM * (e.deltaY < 0 ? 1.12 : 0.89)));
        scheduleRedraw();
    }, { passive: false });

    overlay.querySelectorAll('[data-scene]').forEach(btn => btn.addEventListener('click', () => {
        const nextScene = btn.dataset.scene;
        if (nextScene === data.scene) return;
        stopAnim(true); invalidateGraph(); pickPulleyForRope = null;
        data.scene = nextScene;
        sbSelected = null;
        projFixedScale = null;
        if (nextScene !== 'sandbox') {
            const firstPreset = MECHANICS_SCENE_PRESETS[nextScene]?.[0];
            if (firstPreset) {
                Object.assign(data, firstPreset);
                if (firstPreset.loads) data.loads = firstPreset.loads.map(l => ({ ...l }));
            }
        }
        rebuildChrome();
        fitActiveCamera();
        renderNow();
    }));

    overlay.querySelectorAll('[data-setg]').forEach(btn => btn.addEventListener('click', () => {
        stopAnim(true); invalidateGraph();
        data.g = Number(btn.dataset.setg) === 9.8 ? 9.8 : 10;
        if (data.sandbox) data.sandbox.g = data.g;
        overlay.querySelectorAll('[data-setg]').forEach(b => b.classList.toggle('active', Number(b.dataset.setg) === data.g));
        renderNow();
    }));

    overlay.querySelectorAll('[data-opt]').forEach(chk => chk.addEventListener('change', () => {
        data[chk.dataset.opt] = chk.checked;
        renderNow();
    }));

    const onResize = () => scheduleRedraw();
    const onKey = (e) => {
        if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
        if (e.key === 'Escape') {
            if (pendingLink) { pendingLink = null; canvas.style.cursor = 'default'; renderNow(); return; }
            if (pickPulleyForRope) { pickPulleyForRope = null; canvas.style.cursor = 'default'; rebuildQuickBar(); renderNow(); return; }
            closeModal();
        }
        else if ((e.key === 'Delete' || e.key === 'Backspace') && data.scene === 'sandbox' && sbSelected) {
            e.preventDefault();
            deleteItemByRef(sbSelected);
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && data.scene === 'sandbox') {
            e.preventDefault();
            if (sbUndoStack.length) {
                stopAnim(false); invalidateGraph(); pickPulleyForRope = null;
                data.sandbox = sbUndoStack.pop();
                sbSelected = null;
                rebuildQuickBar(); renderNow();
            }
        }
    };
    const closeModal = () => {
        stopAnim(false);
        clearDockGhost();
        if (rafId !== null) cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', onResize);
        overlay.remove();
        activeMechanicsOverlay = null;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
    overlay.querySelectorAll('[data-act="close"]').forEach(b => b.addEventListener('click', closeModal));
    const saveToBoard = (forceShowGraph = false) => {
        // Всегда сохраняем на доску чистое начальное состояние t=0 (даже если перематывали график!)
        stopAnim(true);
        data.showGraph = (forceShowGraph || graphOpen) && data.scene !== 'lever';
        data.graphTargetKey = graphTargetKey;
        data.graphMetricKey = graphMetricKey;
        data.graphDuration = graphDuration;
        const saved = serializeMechanicsData(data);
        if (existingLayer) {
            const before = cloneLayersForAction([existingLayer]);
            const hadGraph = !!existingLayer.showGraph;
            const gH = Number(existingLayer.graphHeight) || BOARD_GRAPH_HEIGHT;
            Object.assign(existingLayer, saved);
            if (!hadGraph && saved.showGraph) {
                existingLayer.height = Math.round((existingLayer.height || 400) + gH);
            } else if (hadGraph && !saved.showGraph) {
                existingLayer.height = Math.max(300, Math.round((existingLayer.height || 560) - gH));
            }
            boardTrajMap.delete(existingLayer);
            if (canvasState.layerBBoxCache) canvasState.layerBBoxCache.delete(existingLayer.id);
            if (canvasState.tileManager) canvasState.tileManager.clear();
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
            addMechanicsToBoard(canvasState, saved, vc);
        }
        closeModal();
    };
    overlay.querySelector('[data-act="save"]').addEventListener('click', () => saveToBoard(false));
    overlay.querySelector('[data-el="graphToBoard"]')?.addEventListener('click', () => saveToBoard(true));

    rebuildChrome();
    if (graphOpen) syncGraphSelectors();
    requestAnimationFrame(() => {
        fitActiveCamera();
        renderNow();
    });
}
