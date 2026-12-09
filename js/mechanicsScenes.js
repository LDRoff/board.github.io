// --- START OF FILE js/mechanicsScenes.js ---
// Физические солверы, пресеты и векторные рендереры всех 6 сцен Механики (ОГЭ / ЕГЭ):
// 1. incline    — Наклонная плоскость / горизонталь (интерактивный угол α и вектор тяги F)
// 2. pulley     — Связанные тела и блоки (Атвуд, стол+блок, склон+блок)
// 3. projectile — Баллистика / бросок под углом к горизонту (интерактивный v₀, парабола, Hmax, L, t)
// 4. spring     — Пружина, закон Гука и колебания (вертикальная/горизонтальная, Δx, T, Eₚ)
// 5. lever      — Рычаг и правило моментов (перетаскиваемые грузы, наклон, равновесие, N₀)
// 6. circular   — Окружность и маятники (мёртвая петля, конический и математический маятник)

import {
    SANDBOX_PRESETS,
    createDefaultSandbox,
    cloneSandbox,
    solveSandboxState,
    drawSandboxScene,
} from './mechanicsSandbox.js?v=1.4.39';

export function fmt(v, d = 2) {
    if (!Number.isFinite(v)) return '0';
    return Number(v.toFixed(d)).toString();
}

export const MECHANICS_SCENES = [
    { id: 'sandbox',    short: 'Конструктор', title: 'Свободный конструктор механики (любые связки)', canAnimate: true },
    { id: 'projectile', short: 'Баллистика',  title: 'Бросок под углом к горизонту',                 canAnimate: true },
    { id: 'lever',      short: 'Рычаг',       title: 'Рычаг и правило моментов',                     canAnimate: false },
    { id: 'circular',   short: 'Окружность',  title: 'Окружность и маятники',                        canAnimate: true },
];

export const MECHANICS_SCENE_PRESETS = {
    incline: [
        { id: 'slide', name: 'Скольжение вниз', alpha: 30, m: 2, mu: 0.2, F: 0,  beta: 0 },
        { id: 'rest',  name: 'Покой (трение)',  alpha: 25, m: 2, mu: 0.6, F: 0,  beta: 0 },
        { id: 'pull',  name: 'Тянут вверх F',   alpha: 30, m: 2, mu: 0.2, F: 20, beta: 0 },
        { id: 'horiz', name: 'Горизонталь + F', alpha: 0,  m: 3, mu: 0.25, F: 18, beta: 30 },
    ],
    pulley: [
        { id: 'atwood',  name: 'Машина Атвуда',     pulleyMode: 'atwood',  m1: 2, m2: 3, mu: 0,    alpha: 30 },
        { id: 'table',   name: 'Стол + груз',       pulleyMode: 'table',   m1: 4, m2: 2, mu: 0.25, alpha: 0 },
        { id: 'table0',  name: 'Покой на столе',    pulleyMode: 'table',   m1: 4, m2: 1, mu: 0.4,  alpha: 0 },
        { id: 'slope_p', name: 'Наклонная + блок',  pulleyMode: 'incline', m1: 3, m2: 3, mu: 0.15, alpha: 30 },
    ],
    projectile: [
        { id: 'deg45', name: '45° (макс. дальность)', v0: 20, angle: 45, h0: 0,  tFrac: 0.28 },
        { id: 'deg60', name: '60° с земли',           v0: 25, angle: 60, h0: 0,  tFrac: 0.5 },
        { id: 'horiz', name: 'Горизонтальный (h₀)',   v0: 15, angle: 0,  h0: 20, tFrac: 0.5 },
        { id: 'cliff', name: 'Со скалы под углом',    v0: 18, angle: 30, h0: 15, tFrac: 0.45 },
    ],
    spring: [
        { id: 'vert_eq', name: 'Вертикальный подвес',   springMode: 'vertical',   k: 100, m: 2,   mu: 0,   F: 0 },
        { id: 'vert_st', name: 'Жёсткая пружина',       springMode: 'vertical',   k: 250, m: 2.5, mu: 0,   F: 0 },
        { id: 'hor_f',   name: 'Горизонтальная + тяга', springMode: 'horizontal', k: 80,  m: 2,   mu: 0.2, F: 20 },
    ],
    lever: [
        { id: 'eq2',   name: 'Равновесие (2 груза)', armMax: 6, loads: [{ id: 1, pos: -4, F: 3 }, { id: 2, pos: 2, F: 6 }] },
        { id: 'eq3',   name: '3 груза в равновесии', armMax: 6, loads: [{ id: 1, pos: -5, F: 2 }, { id: 2, pos: -2, F: 4 }, { id: 3, pos: 3, F: 6 }] },
        { id: 'unbal', name: 'Перевес вправо',       armMax: 6, loads: [{ id: 1, pos: -3, F: 4 }, { id: 2, pos: 4, F: 5 }] },
        { id: 'up_f',  name: 'Сила вверх (динамометр)', armMax: 6, loads: [{ id: 1, pos: 3, F: 8 }, { id: 2, pos: 6, F: -4 }] },
    ],
    circular: [
        { id: 'loop_top', name: 'Мёртвая петля (верх)', circMode: 'loop',     pointPos: 'top',    m: 1, R: 2, v: 6, L: 2, alpha: 30 },
        { id: 'loop_bot', name: 'Нижняя точка дуги',    circMode: 'loop',     pointPos: 'bottom', m: 1, R: 2, v: 6, L: 2, alpha: 30 },
        { id: 'conical',  name: 'Конический маятник',   circMode: 'conical',  pointPos: 'bottom', m: 1, R: 2, v: 5, L: 2, alpha: 35 },
        { id: 'pend',     name: 'Математический',       circMode: 'pendulum', pointPos: 'bottom', m: 1, R: 2, v: 5, L: 2.5, alpha: 30 },
    ],
};

export function createDefaultSceneData(scene = 'sandbox') {
    const base = {
        scene,
        g: 10,
        showAxes: true,
        showForces: true,
        showAccel: true,
        showGrid: true,
        showProjections: scene !== 'sandbox',
        showSummary: true,
        transparentBg: true,
        // sandbox (свободный конструктор)
        sandbox: createDefaultSandbox('ramp_spring_pulley'),
        // incline
        alpha: 30, m: 2, mu: 0.2, F: 0, beta: 0,
        // pulley
        pulleyMode: 'atwood', m1: 2, m2: 3,
        // projectile
        v0: 20, angle: 45, h0: 0, tFrac: 0.28,
        // spring
        springMode: 'vertical', k: 100,
        // lever
        armMax: 6,
        loads: [{ id: 1, pos: -4, F: 3 }, { id: 2, pos: 2, F: 6 }],
        // circular
        circMode: 'loop', pointPos: 'top', R: 2, v: 6, L: 2,
    };
    const preset = MECHANICS_SCENE_PRESETS[scene]?.[0];
    if (preset) {
        Object.assign(base, preset);
        if (preset.loads) base.loads = preset.loads.map(l => ({ ...l }));
    }
    return base;
}

export { SANDBOX_PRESETS, createDefaultSandbox, cloneSandbox };

// ============================================================================
// ОБЩИЕ ПРИМИТИВЫ ОТРИСОВКИ
// ============================================================================
function drawVector(ctx, x1, y1, x2, y2, color, label, opts = {}) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 3) return;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const lw = opts.lw || 2.6;
    const head = opts.head || Math.min(11, Math.max(7.5, lw * 3.4));

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    if (opts.dashed) ctx.setLineDash([5, 4]);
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
        const dist = opts.lblDist ?? 14;
        const lx = x2 + Math.cos(ang) * dist + (opts.lblDx || 0);
        const ly = y2 + Math.sin(ang) * dist + (opts.lblDy || 0);
        ctx.font = `800 ${opts.fontSize || 12.5}px "Inter", sans-serif`;
        ctx.textAlign = opts.align || 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, lx, ly);
    }
    ctx.restore();
}

function drawHandle(ctx, x, y, color, dark, active = false, r = 6.5) {
    ctx.save();
    ctx.fillStyle = active ? color : (dark ? '#1e293b' : '#ffffff');
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, active ? r + 1.5 : r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

function drawHatchLine(ctx, x1, y1, x2, y2, dark, dir = 1) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const len = Math.hypot(x2 - x1, y2 - y1);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const nx = -uy * dir, ny = ux * dir;
    ctx.save();
    ctx.strokeStyle = dark ? '#94a3b8' : '#334155';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = dark ? 'rgba(148,163,184,0.5)' : 'rgba(51,65,85,0.42)';
    ctx.beginPath();
    for (let s = 6; s < len - 2; s += 11) {
        const px = x1 + ux * s, py = y1 + uy * s;
        ctx.moveTo(px, py);
        ctx.lineTo(px + (nx - ux * 0.5) * 9, py + (ny - uy * 0.5) * 9);
    }
    ctx.stroke();
    ctx.restore();
}

function drawSpringCoil(ctx, x1, y1, x2, y2, coils, amp, color) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 12) return;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const lead = Math.min(18, len * 0.14);
    const body = len - lead * 2;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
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

function drawBottomBar(ctx, w, h, text, dark) {
    const barH = 34;
    ctx.fillStyle = dark ? 'rgba(30,41,59,0.88)' : 'rgba(241,245,249,0.93)';
    ctx.fillRect(0, h - barH, w, barH);
    ctx.font = '700 11.6px "Inter", sans-serif';
    ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h - barH / 2, w - 20);
}

// ============================================================================
// 1. НАКЛОННАЯ ПЛОСКОСТЬ (INCLINE) — СТАБИЛЬНЫЙ МАСШТАБ + ИНТЕРАКТИВНЫЕ РУЧКИ
// ============================================================================
export function solveInclinedPlane(data) {
    const alpha = Math.max(0, Math.min(60, Number(data.alpha) || 0));
    const m = Math.max(0.1, Math.min(200, Number(data.m) || 2));
    const mu = Math.max(0, Math.min(1.5, Number(data.mu) || 0));
    const F = Math.max(0, Math.min(500, Number(data.F) || 0));
    const beta = Math.max(0, Math.min(60, Number(data.beta) || 0));
    const g = Number(data.g) === 9.8 ? 9.8 : 10;

    const aRad = alpha * Math.PI / 180;
    const bRad = beta * Math.PI / 180;
    const mg = m * g;
    const mgSin = mg * Math.sin(aRad);
    const mgCos = mg * Math.cos(aRad);
    const Fcos = F * Math.cos(bRad);
    const Fsin = F * Math.sin(bRad);

    const N = Math.max(0, mgCos - Fsin);
    const FtrMax = mu * N;

    if (alpha < 0.01) {
        const drive = Fcos;
        if (drive <= FtrMax + 1e-6) {
            return {
                scene: 'incline', alpha, m, mu, F, beta, g, mg, mgSin: 0, mgCos: mg, N, FtrMax,
                Ftr: drive, FtrDir: drive > 1e-4 ? -1 : 0, a: 0, motionDir: 'rest', isRest: true,
                statusText: drive > 1e-4 ? 'Покой (трение покоя уравновешивает тягу)' : 'Покой (a = 0)',
                oxFormula: `Ox: F·cosβ − Fтр = 0`,
                oyFormula: beta > 0 ? `Oy: N + F·sinβ − mg = 0` : `Oy: N − mg = 0`,
                lines: [
                    `Oy: ${beta > 0 ? 'N + F·sinβ − mg = 0' : 'N − mg = 0'}`,
                    `Ox: F·cosβ − Fтр = 0`,
                    `mg = ${fmt(mg, 1)} Н • N = ${fmt(N)} Н • Fтр = ${fmt(drive)} Н`,
                ],
                boardSummary: `α = 0° • m = ${fmt(m, 1)} кг • μ = ${fmt(mu)} • N = ${fmt(N)} Н • Fтр = ${fmt(drive)} Н • Покой`,
                exportLines: [
                    `Дано: α = 0°,  m = ${fmt(m, 1)} кг,  μ = ${fmt(mu)}${F > 0 ? `,  F = ${fmt(F, 1)} Н (β = ${fmt(beta, 0)}°)` : ''}`,
                    `${beta > 0 ? 'Oy: N + F·sinβ − mg = 0' : 'Oy: N − mg = 0'}  ⇒  N = ${fmt(N)} Н`,
                    `Ox: F·cosβ − Fтр = 0  ⇒  Fтр = ${fmt(drive)} Н,  a = 0 (покой)`,
                ],
            };
        }
        const a = (drive - FtrMax) / m;
        return {
            scene: 'incline', alpha, m, mu, F, beta, g, mg, mgSin: 0, mgCos: mg, N, FtrMax,
            Ftr: FtrMax, FtrDir: -1, a, motionDir: 'right', isRest: false,
            statusText: `Движется вправо с ускорением a = ${fmt(a)} м/с²`,
            oxFormula: `Ox: F·cosβ − μN = ma`,
            oyFormula: beta > 0 ? `Oy: N + F·sinβ − mg = 0` : `Oy: N − mg = 0`,
            lines: [
                `Oy: ${beta > 0 ? 'N + F·sinβ − mg = 0' : 'N − mg = 0'}`,
                `Ox: F·cosβ − μN = ma`,
                `mg = ${fmt(mg, 1)} Н • N = ${fmt(N)} Н • Fтр = ${fmt(FtrMax)} Н`,
            ],
            boardSummary: `α = 0° • m = ${fmt(m, 1)} кг • μ = ${fmt(mu)} • N = ${fmt(N)} Н • a = ${fmt(a)} м/с²`,
            exportLines: [
                `Дано: α = 0°,  m = ${fmt(m, 1)} кг,  μ = ${fmt(mu)},  F = ${fmt(F, 1)} Н (β = ${fmt(beta, 0)}°)`,
                `${beta > 0 ? 'Oy: N + F·sinβ − mg = 0' : 'Oy: N − mg = 0'}  ⇒  N = ${fmt(N)} Н`,
                `Ox: F·cosβ − μN = ma  ⇒  Fтр = ${fmt(FtrMax)} Н,  a = ${fmt(a)} м/с²`,
            ],
        };
    }

    const driveDown = mgSin - Fcos;
    const oyFormula = F > 0 && beta > 0 ? `Oy: N + F·sinβ − mg·cosα = 0` : `Oy: N − mg·cosα = 0`;
    if (Math.abs(driveDown) <= FtrMax + 1e-6) {
        const Ftr = Math.abs(driveDown);
        const oxFormula = F > 0 ? `Ox: mg·sinα − F·cosβ ± Fтр = 0` : `Ox: mg·sinα − Fтр = 0`;
        return {
            scene: 'incline', alpha, m, mu, F, beta, g, mg, mgSin, mgCos, N, FtrMax,
            Ftr, FtrDir: driveDown > 1e-4 ? -1 : (driveDown < -1e-4 ? 1 : 0),
            a: 0, motionDir: 'rest', isRest: true,
            statusText: 'Покой (брусок удерживается силой трения покоя, a = 0)',
            oxFormula, oyFormula,
            lines: [oyFormula, oxFormula, `mg = ${fmt(mg, 1)} Н • N = ${fmt(N)} Н • Fтр = ${fmt(Ftr)} Н`],
            boardSummary: `α = ${fmt(alpha, 0)}° • m = ${fmt(m, 1)} кг • μ = ${fmt(mu)} • N = ${fmt(N, 1)} Н • Fтр = ${fmt(Ftr, 1)} Н • Покой`,
            exportLines: [
                `Дано: α = ${fmt(alpha, 0)}°,  m = ${fmt(m, 1)} кг,  μ = ${fmt(mu)}${F > 0 ? `,  F = ${fmt(F, 1)} Н` : ''}`,
                `${oyFormula}  ⇒  N = ${fmt(N)} Н`,
                `${oxFormula}  ⇒  Fтр = ${fmt(Ftr)} Н,  a = 0 (покой)`,
            ],
        };
    }

    const movingDown = driveDown > 0;
    const a = (Math.abs(driveDown) - FtrMax) / m;
    const oxFormula = movingDown
        ? (F > 0 ? `Ox: mg·sinα − F·cosβ − μN = ma` : `Ox: mg·sinα − μN = ma`)
        : `Ox: F·cosβ − mg·sinα − μN = ma`;
    return {
        scene: 'incline', alpha, m, mu, F, beta, g, mg, mgSin, mgCos, N, FtrMax,
        Ftr: FtrMax, FtrDir: movingDown ? -1 : 1, a, motionDir: movingDown ? 'down' : 'up', isRest: false,
        statusText: movingDown
            ? `Скользит вниз по плоскости: a = ${fmt(a)} м/с²`
            : `Движется вверх по плоскости: a = ${fmt(a)} м/с²`,
        oxFormula, oyFormula,
        lines: [oyFormula, oxFormula, `mg = ${fmt(mg, 1)} Н • N = ${fmt(N)} Н • Fтр = ${fmt(FtrMax)} Н`],
        boardSummary: `α = ${fmt(alpha, 0)}° • m = ${fmt(m, 1)} кг • μ = ${fmt(mu)} • N = ${fmt(N, 1)} Н • Fтр = ${fmt(FtrMax, 1)} Н • a = ${fmt(a)} м/с²`,
        exportLines: [
            `Дано: α = ${fmt(alpha, 0)}°,  m = ${fmt(m, 1)} кг,  μ = ${fmt(mu)}${F > 0 ? `,  F = ${fmt(F, 1)} Н` : ''}`,
            `${oyFormula}  ⇒  N = ${fmt(N)} Н`,
            `${oxFormula}  ⇒  Fтр = ${fmt(FtrMax)} Н,  a = ${fmt(a)} м/с²`,
        ],
    };
}

function drawInclineScene(ctx, data, sol, w, h, opts) {
    const { dark, isEditor, animTime = 0, activeHandle } = opts;
    const showAxes = data.showAxes !== false;
    const showProj = data.showProjections !== false;
    const textCol = dark ? '#e2e8f0' : '#0f172a';
    const rampStroke = dark ? '#94a3b8' : '#334155';
    const rampFill = dark ? 'rgba(99, 102, 241, 0.14)' : 'rgba(99, 102, 241, 0.08)';
    const blockFill = dark ? '#312e81' : '#e0e7ff';
    const blockStroke = dark ? '#818cf8' : '#4338ca';

    const bottomPad = (!isEditor && data.showSummary !== false) ? 48 : 26;
    const groundY = h - bottomPad;
    const aRad = sol.alpha * Math.PI / 180;

    // ФИКСИРОВАННАЯ опорная геометрия — основание клина не прыгает при изменении α!
    const rightX = Math.round(w * 0.85);
    const maxHyp = Math.min(w * 0.68, (groundY - 56) / Math.sin(Math.max(aRad, 0.45)));
    const fixedBase = Math.round(w * 0.64);
    const maxRise = groundY - 62;
    let leftX = rightX - fixedBase;
    let topY = groundY;

    if (sol.alpha > 0.01) {
        const rise = Math.min(maxRise, fixedBase * Math.tan(aRad));
        const base = rise / Math.tan(aRad);
        leftX = Math.round(rightX - Math.min(fixedBase, base));
        topY = Math.round(groundY - rise);
    }

    drawHatchLine(ctx, Math.max(24, leftX - 24), groundY, Math.min(w - 20, rightX + 24), groundY, dark, 1);

    if (sol.alpha > 0.01) {
        ctx.fillStyle = rampFill;
        ctx.strokeStyle = rampStroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(leftX, groundY);
        ctx.lineTo(rightX, groundY);
        ctx.lineTo(leftX, topY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const arcR = Math.min(48, Math.max(26, (rightX - leftX) * 0.14));
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rightX, groundY, arcR, Math.PI, Math.PI + aRad, false);
        ctx.stroke();
        ctx.font = '700 12px "Inter", sans-serif';
        ctx.fillStyle = '#d97706';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`α = ${fmt(sol.alpha, 0)}°`, rightX - arcR - 6, groundY - 4);
    }

    const slopeUx = Math.cos(aRad);
    const slopeUy = Math.sin(aRad);
    const normUx = Math.sin(aRad);
    const normUy = -Math.cos(aRad);

    // Смещение бруска при активной анимации ▶ (иначе строго по центру)
    const slopeLen = sol.alpha > 0.01 ? Math.hypot(rightX - leftX, groundY - topY) : (rightX - leftX);
    let slideFrac = sol.alpha > 0.01 ? 0.5 : 0.44;
    if (animTime > 0 && !sol.isRest && sol.a > 0.01) {
        const sign = (sol.motionDir === 'down' || sol.motionDir === 'right') ? 1 : -1;
        const cycle = (animTime % 2.4) / 2.4;
        const shift = 0.24 * cycle * cycle * sign;
        slideFrac = Math.max(0.22, Math.min(0.78, slideFrac + shift));
    }

    const midSlopeX = sol.alpha > 0.01 ? (leftX + (rightX - leftX) * slideFrac) : (leftX + (rightX - leftX) * slideFrac);
    const midSlopeY = sol.alpha > 0.01 ? (topY + (groundY - topY) * slideFrac) : groundY;
    const blkW = 74, blkH = 44;
    const cmX = midSlopeX + normUx * (blkH / 2);
    const cmY = midSlopeY + normUy * (blkH / 2);

    ctx.save();
    ctx.translate(cmX, cmY);
    ctx.rotate(aRad);
    ctx.fillStyle = blockFill;
    ctx.strokeStyle = blockStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(-blkW / 2, -blkH / 2, blkW, blkH, 6);
    else ctx.rect(-blkW / 2, -blkH / 2, blkW, blkH);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 11.5px "Inter", sans-serif';
    ctx.fillStyle = blockStroke;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const massOffX = sol.alpha < 0.01 ? -blkW * 0.24 : blkW * 0.25;
    ctx.fillText(`${fmt(sol.m, 1)} кг`, massOffX, -blkH * 0.22);
    ctx.restore();

    if (showAxes) {
        const axX = Math.max(46, leftX - 24);
        const axY = Math.max(66, (sol.alpha > 0.01 ? topY : groundY - 70) - 10);
        const axLen = 54;
        const axCol = dark ? '#64748b' : '#94a3b8';
        drawVector(ctx, axX, axY, axX + slopeUx * axLen, axY + slopeUy * axLen, axCol, 'x', { lw: 1.7, fontSize: 12, lblDx: 4, lblDy: -10 });
        drawVector(ctx, axX, axY, axX + normUx * axLen, axY + normUy * axLen, axCol, 'y', { lw: 1.7, fontSize: 12 });
    }

    // СТАБИЛЬНЫЙ масштаб векторов (привязан к mg, а НЕ к max(mg, F, N) — ползунок F больше НЕ дёргает mg и N!)
    const mgPx = Math.min(108, Math.max(76, h * 0.25));
    const pxPerN = mgPx / Math.max(sol.mg, 1);
    const vecPx = (val) => val > 1e-3 ? Math.max(24, Math.min(138, val * pxPerN)) : 0;

    // mg
    drawVector(ctx, cmX, cmY, cmX, cmY + mgPx, '#dc2626', 'mg', { lw: 3, lblDx: 14, lblDy: -4 });

    // Проекции
    if (showProj && sol.alpha > 2) {
        const projX = mgPx * Math.sin(aRad);
        const projY = mgPx * Math.cos(aRad);
        const pxEndX = cmX + slopeUx * projX;
        const pxEndY = cmY + slopeUy * projX;
        const pyEndX = cmX - normUx * projY;
        const pyEndY = cmY - normUy * projY;

        ctx.save();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.42)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cmX, cmY + mgPx); ctx.lineTo(pxEndX, pxEndY);
        ctx.moveTo(cmX, cmY + mgPx); ctx.lineTo(pyEndX, pyEndY);
        ctx.stroke();
        ctx.restore();

        drawVector(ctx, cmX, cmY, pxEndX, pxEndY, 'rgba(220, 38, 38, 0.8)', 'mg·sinα', { lw: 1.8, dashed: true, fontSize: 10.5, lblDx: 18, lblDy: 8 });
        drawVector(ctx, cmX, cmY, pyEndX, pyEndY, 'rgba(220, 38, 38, 0.8)', 'mg·cosα', { lw: 1.8, dashed: true, fontSize: 10.5, lblDx: -24, lblDy: 6 });
    }

    // N
    if (sol.N > 0.01) {
        const nPx = vecPx(sol.N);
        drawVector(ctx, cmX, cmY, cmX + normUx * nPx, cmY + normUy * nPx, '#0284c7', 'N', { lw: 3 });
    }

    // Fтр
    if (sol.Ftr > 0.01 && sol.FtrDir !== 0) {
        const frPx = vecPx(sol.Ftr);
        drawVector(ctx, midSlopeX, midSlopeY, midSlopeX + slopeUx * sol.FtrDir * frPx, midSlopeY + slopeUy * sol.FtrDir * frPx, '#d97706', 'Fтр', { lw: 2.8, lblDy: -11 });
    }

    // Внешняя тяга F (+ интерактивный наконечник!)
    const bRad = sol.beta * Math.PI / 180;
    const fxDir = sol.alpha < 0.01 ? Math.cos(bRad) : (-slopeUx * Math.cos(bRad) + normUx * Math.sin(bRad));
    const fyDir = sol.alpha < 0.01 ? -Math.sin(bRad) : (-slopeUy * Math.cos(bRad) + normUy * Math.sin(bRad));
    const fPx = sol.F > 0.01 ? vecPx(sol.F) : 0;
    const fTipX = cmX + fxDir * (fPx || 36);
    const fTipY = cmY + fyDir * (fPx || 36);
    if (sol.F > 0.01) {
        drawVector(ctx, cmX, cmY, fTipX, fTipY, '#059669', `F = ${fmt(sol.F, 0)} Н`, {
            lw: 3, fontSize: 12,
            align: fxDir >= 0 ? 'left' : 'right',
            lblDist: 10, lblDx: fxDir >= 0 ? 4 : -4, lblDy: -4,
        });
    }

    // Ускорение a
    if (!sol.isRest && sol.a > 0.01) {
        const dirSign = (sol.motionDir === 'down' || sol.motionDir === 'right') ? 1 : -1;
        const ax0 = cmX + normUx * 46;
        const ay0 = cmY + normUy * 46;
        drawVector(ctx, ax0, ay0, ax0 + slopeUx * dirSign * 54, ay0 + slopeUy * dirSign * 54, '#7c3aed', `a = ${fmt(sol.a)} м/с²`, {
            lw: 2.6, fontSize: 12, lblDist: 10, lblDx: dirSign > 0 ? 4 : -4, lblDy: -4, align: dirSign > 0 ? 'left' : 'right',
        });
    } else {
        ctx.font = '700 12px "Inter", sans-serif';
        ctx.fillStyle = '#059669';
        ctx.textAlign = 'center';
        ctx.fillText('Покой (a = 0)', cmX + normUx * 62, cmY + normUy * 62);
    }

    // Точка ЦМ
    ctx.beginPath();
    ctx.arc(cmX, cmY, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = textCol;
    ctx.fill();

    const handles = [];
    if (isEditor) {
        // Ручка угла α на верхней левой вершине клина
        drawHandle(ctx, leftX, topY, '#f59e0b', dark, activeHandle === 'rampAngle');
        handles.push({ id: 'rampAngle', x: leftX, y: topY, r: 16, rightX, groundY });
        // Ручка вектора тяги F (если F=0 — пунктирный кружок, чтобы потянуть и создать F!)
        if (sol.F > 0.01) {
            drawHandle(ctx, fTipX, fTipY, '#059669', dark, activeHandle === 'forceTip');
        } else {
            ctx.save();
            ctx.setLineDash([3, 3]);
            drawHandle(ctx, fTipX, fTipY, '#059669', dark, activeHandle === 'forceTip', 6);
            ctx.restore();
        }
        handles.push({ id: 'forceTip', x: fTipX, y: fTipY, r: 16, cmX, cmY, pxPerN, slopeUx, slopeUy, normUx, normUy, alpha: sol.alpha });
    }
    return { handles };
}

// ============================================================================
// 2. СВЯЗАННЫЕ ТЕЛА И БЛОКИ (PULLEY)
// ============================================================================
export function solvePulley(data) {
    const mode = ['atwood', 'table', 'incline'].includes(data.pulleyMode) ? data.pulleyMode : 'atwood';
    const m1 = Math.max(0.2, Math.min(100, Number(data.m1) || 2));
    const m2 = Math.max(0.2, Math.min(100, Number(data.m2) || 3));
    const mu = Math.max(0, Math.min(1.2, Number(data.mu) || 0));
    const alpha = Math.max(10, Math.min(60, Number(data.alpha) || 30));
    const g = Number(data.g) === 9.8 ? 9.8 : 10;

    if (mode === 'atwood') {
        const diff = m2 - m1;
        const a = Math.abs(diff) * g / (m1 + m2);
        const T = (2 * m1 * m2 * g) / (m1 + m2);
        const dir = Math.abs(diff) < 1e-4 ? 0 : (diff > 0 ? 1 : -1); // +1: m2 вниз, m1 вверх
        const statusText = dir === 0
            ? 'Равновесие (m₁ = m₂, a = 0)'
            : (dir > 0 ? `Груз m₂ опускается, m₁ поднимается: a = ${fmt(a)} м/с²` : `Груз m₁ опускается, m₂ поднимается: a = ${fmt(a)} м/с²`);
        return {
            scene: 'pulley', mode, m1, m2, mu: 0, alpha: 0, g, a, T, N: 0, Ftr: 0, dir, isRest: dir === 0,
            statusText,
            lines: [
                `m₁a = ${dir >= 0 ? 'T − m₁g' : 'm₁g − T'}`,
                `m₂a = ${dir >= 0 ? 'm₂g − T' : 'T − m₂g'}`,
                `a = ${fmt(a)} м/с² • T = ${fmt(T)} Н`,
            ],
            boardSummary: `Атвуд • m₁ = ${fmt(m1, 1)} кг • m₂ = ${fmt(m2, 1)} кг • a = ${fmt(a)} м/с² • T = ${fmt(T)} Н`,
            exportLines: [
                `Машина Атвуда: m₁ = ${fmt(m1, 1)} кг,  m₂ = ${fmt(m2, 1)} кг`,
                `a = |m₂ − m₁|·g / (m₁ + m₂) = ${fmt(a)} м/с²`,
                `T = 2·m₁·m₂·g / (m₁ + m₂) = ${fmt(T)} Н`,
            ],
        };
    }

    if (mode === 'table') {
        const N = m1 * g;
        const FtrMax = mu * N;
        const drive = m2 * g;
        if (drive <= FtrMax + 1e-6) {
            return {
                scene: 'pulley', mode, m1, m2, mu, alpha: 0, g, a: 0, T: drive, N, Ftr: drive, dir: 0, isRest: true,
                statusText: 'Система в покое (трение покоя удерживает m₁)',
                lines: [
                    `N = m₁g = ${fmt(N)} Н • Fтр,max = μN = ${fmt(FtrMax)} Н`,
                    `m₂g (${fmt(drive)} Н) ≤ Fтр,max ⇒ Покой`,
                    `T = m₂g = ${fmt(drive)} Н • Fтр = ${fmt(drive)} Н`,
                ],
                boardSummary: `Стол+блок • m₁=${fmt(m1,1)} кг, m₂=${fmt(m2,1)} кг, μ=${fmt(mu)} • Покой • T=${fmt(drive)} Н`,
                exportLines: [
                    `Стол + блок: m₁ = ${fmt(m1, 1)} кг,  m₂ = ${fmt(m2, 1)} кг,  μ = ${fmt(mu)}`,
                    `Fтр,max = μ·m₁g = ${fmt(FtrMax)} Н ≥ m₂g = ${fmt(drive)} Н`,
                    `Система в покое: a = 0,  T = Fтр = ${fmt(drive)} Н`,
                ],
            };
        }
        const a = (drive - FtrMax) / (m1 + m2);
        const T = m2 * (g - a);
        return {
            scene: 'pulley', mode, m1, m2, mu, alpha: 0, g, a, T, N, Ftr: FtrMax, dir: 1, isRest: false,
            statusText: `Движется вправо/вниз с ускорением a = ${fmt(a)} м/с²`,
            lines: [
                `m₁: T − μm₁g = m₁a  |  m₂: m₂g − T = m₂a`,
                `N = ${fmt(N)} Н • Fтр = ${fmt(FtrMax)} Н`,
                `a = ${fmt(a)} м/с² • T = ${fmt(T)} Н`,
            ],
            boardSummary: `Стол+блок • m₁=${fmt(m1,1)}, m₂=${fmt(m2,1)}, μ=${fmt(mu)} • a=${fmt(a)} м/с² • T=${fmt(T)} Н`,
            exportLines: [
                `Стол + блок: m₁ = ${fmt(m1, 1)} кг,  m₂ = ${fmt(m2, 1)} кг,  μ = ${fmt(mu)}`,
                `a = (m₂g − μm₁g) / (m₁ + m₂) = ${fmt(a)} м/с²`,
                `T = m₂(g − a) = ${fmt(T)} Н,  Fтр = ${fmt(FtrMax)} Н`,
            ],
        };
    }

    // incline + pulley
    const aRad = alpha * Math.PI / 180;
    const N = m1 * g * Math.cos(aRad);
    const FtrMax = mu * N;
    const drive = m2 * g - m1 * g * Math.sin(aRad); // >0 => m2 тянет вниз (m1 вверх по склону)
    if (Math.abs(drive) <= FtrMax + 1e-6) {
        const Ftr = Math.abs(drive);
        return {
            scene: 'pulley', mode, m1, m2, mu, alpha, g, a: 0, T: m2 * g, N, Ftr, dir: 0, isRest: true,
            statusText: 'Система в покое (трение покоя уравновешивает тягу)',
            lines: [
                `N = m₁g·cosα = ${fmt(N)} Н • Fтр = ${fmt(Ftr)} Н`,
                `|m₂g − m₁g·sinα| ≤ μN ⇒ a = 0`,
                `T = m₂g = ${fmt(m2 * g)} Н`,
            ],
            boardSummary: `Склон+блок (${fmt(alpha,0)}°) • m₁=${fmt(m1,1)}, m₂=${fmt(m2,1)} • Покой • T=${fmt(m2*g)} Н`,
            exportLines: [
                `Наклонная (${fmt(alpha, 0)}°) + блок: m₁ = ${fmt(m1, 1)} кг,  m₂ = ${fmt(m2, 1)} кг,  μ = ${fmt(mu)}`,
                `N = m₁g·cosα = ${fmt(N)} Н,  Fтр = ${fmt(Ftr)} Н`,
                `Система в покое: a = 0,  T = m₂g = ${fmt(m2 * g)} Н`,
            ],
        };
    }
    const dir = drive > 0 ? 1 : -1;
    const a = (Math.abs(drive) - FtrMax) / (m1 + m2);
    const T = dir > 0 ? m2 * (g - a) : m2 * (g + a);
    return {
        scene: 'pulley', mode, m1, m2, mu, alpha, g, a, T, N, Ftr: FtrMax, dir, isRest: false,
        statusText: dir > 0
            ? `m₂ опускается, m₁ едет ВВЕРХ: a = ${fmt(a)} м/с²`
            : `m₁ скользит ВНИЗ, m₂ поднимается: a = ${fmt(a)} м/с²`,
        lines: [
            `N = ${fmt(N)} Н • Fтр = ${fmt(FtrMax)} Н`,
            `a = ${fmt(a)} м/с² • T = ${fmt(T)} Н`,
        ],
        boardSummary: `Склон+блок (${fmt(alpha,0)}°) • m₁=${fmt(m1,1)}, m₂=${fmt(m2,1)} • a=${fmt(a)} м/с² • T=${fmt(T)} Н`,
        exportLines: [
            `Наклонная (${fmt(alpha, 0)}°) + блок: m₁ = ${fmt(m1, 1)} кг,  m₂ = ${fmt(m2, 1)} кг,  μ = ${fmt(mu)}`,
            `N = ${fmt(N)} Н,  Fтр = ${fmt(FtrMax)} Н`,
            `a = ${fmt(a)} м/с²,  T = ${fmt(T)} Н`,
        ],
    };
}

function drawPulleyWheel(ctx, px, py, r, dark, angle = 0) {
    ctx.save();
    ctx.fillStyle = dark ? '#334155' : '#e2e8f0';
    ctx.strokeStyle = dark ? '#94a3b8' : '#334155';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Спицы для видимого вращения при анимации
    ctx.strokeStyle = dark ? 'rgba(148,163,184,0.5)' : 'rgba(51,65,85,0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
        const a = angle + i * Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(a) * (r - 3), py + Math.sin(a) * (r - 3));
        ctx.stroke();
    }
    ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
    ctx.beginPath();
    ctx.arc(px, py, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawMassBox(ctx, cx, cy, bw, bh, label, colorFill, colorStroke, rot = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = colorFill;
    ctx.strokeStyle = colorStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 6);
    else ctx.rect(-bw / 2, -bh / 2, bw, bh);
    ctx.fill();
    ctx.stroke();
    ctx.font = '800 12px "Inter", sans-serif';
    ctx.fillStyle = colorStroke;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0);
    ctx.restore();
}

function drawPulleyScene(ctx, data, sol, w, h, opts) {
    const { dark, isEditor, animTime = 0 } = opts;
    const ropeCol = dark ? '#cbd5e1' : '#1e293b';
    const b1Fill = dark ? '#312e81' : '#e0e7ff';
    const b1Stroke = dark ? '#818cf8' : '#4338ca';
    const b2Fill = dark ? '#164e63' : '#cffafe';
    const b2Stroke = dark ? '#22d3ee' : '#0e7490';
    const bottomPad = (!isEditor && data.showSummary !== false) ? 46 : 20;

    // Плавный сдвиг при анимации ▶
    let shiftPx = 0;
    if (animTime > 0 && !sol.isRest && sol.dir !== 0) {
        const cycle = (animTime % 2.4) / 2.4;
        shiftPx = 42 * cycle * cycle * sol.dir;
    }

    if (sol.mode === 'atwood') {
        const px = Math.round(w * 0.5), py = 86, pr = 26;
        drawHatchLine(ctx, px - 70, 34, px + 70, 34, dark, -1);
        ctx.strokeStyle = ropeCol;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(px, 34); ctx.lineTo(px, py); ctx.stroke();

        const y1 = Math.min(h - bottomPad - 55, Math.max(py + 64, h * 0.52 - shiftPx));
        const y2 = Math.min(h - bottomPad - 55, Math.max(py + 64, h * 0.52 + shiftPx));
        const x1 = px - pr, x2 = px + pr;

        // Нить
        ctx.strokeStyle = ropeCol;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - 22); ctx.lineTo(x1, py);
        ctx.arc(px, py, pr, Math.PI, 0, false);
        ctx.lineTo(x2, y2 - 22);
        ctx.stroke();

        drawPulleyWheel(ctx, px, py, pr, dark, shiftPx / pr);
        drawMassBox(ctx, x1, y1, 56, 44, `${fmt(sol.m1, 1)} кг`, b1Fill, b1Stroke);
        drawMassBox(ctx, x2, y2, 56, 44, `${fmt(sol.m2, 1)} кг`, b2Fill, b2Stroke);

        // Векторы сил
        drawVector(ctx, x1, y1 - 22, x1, y1 - 76, '#059669', 'T', { lw: 2.8, lblDx: -14, lblDy: 4 });
        drawVector(ctx, x1, y1 + 22, x1, y1 + 76, '#dc2626', 'm₁g', { lw: 2.8, lblDx: -20, lblDy: -4 });
        drawVector(ctx, x2, y2 - 22, x2, y2 - 76, '#059669', 'T', { lw: 2.8, lblDx: 14, lblDy: 4 });
        drawVector(ctx, x2, y2 + 22, x2, y2 + 76, '#dc2626', 'm₂g', { lw: 2.8, lblDx: 22, lblDy: -4 });

        if (!sol.isRest && sol.dir !== 0) {
            drawVector(ctx, x1 - 46, y1 + 14 * sol.dir, x1 - 46, y1 - 28 * sol.dir, '#7c3aed', 'a', { lw: 2.5, lblDx: -12 });
            drawVector(ctx, x2 + 46, y2 - 14 * sol.dir, x2 + 46, y2 + 28 * sol.dir, '#7c3aed', `a = ${fmt(sol.a)}`, { lw: 2.5, align: 'left', lblDx: 8 });
        }
        return { handles: [] };
    }

    if (sol.mode === 'table') {
        const tableY = Math.round(h * 0.44);
        const edgeX = Math.round(w * 0.64);
        const leftX = Math.round(w * 0.14);
        const pr = 19;
        const px = edgeX + pr * 0.65, py = tableY - pr * 0.25;

        // Стол
        ctx.fillStyle = dark ? 'rgba(99,102,241,0.12)' : 'rgba(99,102,241,0.07)';
        ctx.strokeStyle = dark ? '#94a3b8' : '#334155';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.rect(leftX, tableY, edgeX - leftX, h - bottomPad - tableY);
        ctx.fill();
        ctx.stroke();

        const x1 = Math.min(edgeX - 65, Math.max(leftX + 55, (leftX + edgeX) * 0.48 + shiftPx));
        const y1 = tableY - 22;
        const x2 = px + pr;
        const y2 = Math.min(h - bottomPad - 46, Math.max(py + 60, tableY + 84 + shiftPx));

        // Нить
        ctx.strokeStyle = ropeCol;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x1 + 32, y1);
        ctx.lineTo(px, py - pr);
        ctx.arc(px, py, pr, -Math.PI / 2, 0, false);
        ctx.lineTo(x2, y2 - 22);
        ctx.stroke();

        drawPulleyWheel(ctx, px, py, pr, dark, shiftPx / pr);
        drawMassBox(ctx, x1, y1, 64, 44, `${fmt(sol.m1, 1)} кг`, b1Fill, b1Stroke);
        drawMassBox(ctx, x2, y2, 52, 44, `${fmt(sol.m2, 1)} кг`, b2Fill, b2Stroke);

        // Силы на m1
        drawVector(ctx, x1, y1, x1, y1 - 66, '#0284c7', 'N', { lw: 2.8 });
        drawVector(ctx, x1, y1, x1, y1 + 66, '#dc2626', 'm₁g', { lw: 2.8, lblDx: -20 });
        drawVector(ctx, x1 + 32, y1, x1 + 88, y1, '#059669', 'T', { lw: 2.8, lblDy: -12 });
        if (sol.Ftr > 0.01) {
            drawVector(ctx, x1, tableY, x1 - 56, tableY, '#d97706', 'Fтр', { lw: 2.6, lblDy: -12 });
        }
        // Силы на m2
        drawVector(ctx, x2, y2 - 22, x2, y2 - 70, '#059669', 'T', { lw: 2.8, lblDx: 14 });
        drawVector(ctx, x2, y2 + 22, x2, y2 + 72, '#dc2626', 'm₂g', { lw: 2.8, lblDx: 22 });

        if (!sol.isRest) {
            drawVector(ctx, x1 - 14, y1 - 46, x1 + 34, y1 - 46, '#7c3aed', 'a', { lw: 2.4, lblDy: -10 });
            drawVector(ctx, x2 + 44, y2 - 18, x2 + 44, y2 + 26, '#7c3aed', `a = ${fmt(sol.a)}`, { lw: 2.4, align: 'left', lblDx: 6 });
        }
        return { handles: [] };
    }

    // incline + pulley (клин поднимается слева-внизу к вершине с блоком справа-вверху!)
    const aRad = sol.alpha * Math.PI / 180;
    const groundY = h - bottomPad;
    const peakX = Math.round(w * 0.66);
    const maxRise = groundY - 82;
    const baseW = Math.round(w * 0.50);
    const rise = Math.min(maxRise, baseW * Math.tan(aRad));
    const leftX = Math.round(peakX - rise / Math.tan(aRad));
    const peakY = Math.round(groundY - rise);

    drawHatchLine(ctx, Math.max(20, leftX - 20), groundY, Math.min(w - 20, peakX + 95), groundY, dark, 1);

    ctx.fillStyle = dark ? 'rgba(99,102,241,0.14)' : 'rgba(99,102,241,0.08)';
    ctx.strokeStyle = dark ? '#94a3b8' : '#334155';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(leftX, groundY);
    ctx.lineTo(peakX, groundY);
    ctx.lineTo(peakX, peakY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const pr = 18;
    const px = peakX + pr * 0.6, py = peakY - pr * 0.55;
    const slopeUx = Math.cos(aRad), slopeUy = -Math.sin(aRad); // вверх-вправо по склону
    const normUx = -Math.sin(aRad), normUy = -Math.cos(aRad); // перпендикулярно вверх-влево

    const frac = Math.max(0.28, Math.min(0.72, 0.5 + shiftPx / 180));
    const onSlopeX = leftX + (peakX - leftX) * frac;
    const onSlopeY = groundY + (peakY - groundY) * frac;
    const cm1X = onSlopeX + normUx * 21;
    const cm1Y = onSlopeY + normUy * 21;

    const x2 = px + pr;
    const y2 = Math.min(groundY - 46, Math.max(py + 58, peakY + rise * 0.45 + shiftPx));

    // Нить
    ctx.strokeStyle = ropeCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cm1X + slopeUx * 28, cm1Y + slopeUy * 28);
    ctx.lineTo(px + normUx * pr, py + normUy * pr);
    ctx.moveTo(px + pr, py);
    ctx.lineTo(x2, y2 - 21);
    ctx.stroke();

    drawPulleyWheel(ctx, px, py, pr, dark, shiftPx / pr);
    drawMassBox(ctx, cm1X, cm1Y, 60, 40, `${fmt(sol.m1, 1)} кг`, b1Fill, b1Stroke, -aRad);
    drawMassBox(ctx, x2, y2, 50, 42, `${fmt(sol.m2, 1)} кг`, b2Fill, b2Stroke);

    // Векторы на m1
    drawVector(ctx, cm1X, cm1Y + 12, cm1X, cm1Y + 68, '#dc2626', 'm₁g', { lw: 2.6, lblDx: -18 });
    drawVector(ctx, cm1X, cm1Y - 10, cm1X + normUx * 62, cm1Y + normUy * 62, '#0284c7', 'N', { lw: 2.6 });
    drawVector(ctx, cm1X + slopeUx * 28, cm1Y + slopeUy * 28, cm1X + slopeUx * 78, cm1Y + slopeUy * 78, '#059669', 'T', { lw: 2.6, lblDy: -10 });
    if (sol.Ftr > 0.01 && sol.dir !== 0) {
        const fDir = -sol.dir;
        drawVector(ctx, onSlopeX, onSlopeY, onSlopeX + slopeUx * fDir * 48, onSlopeY + slopeUy * fDir * 48, '#d97706', 'Fтр', { lw: 2.4, lblDy: 12 });
    }
    // Векторы на m2
    drawVector(ctx, x2, y2 - 21, x2, y2 - 64, '#059669', 'T', { lw: 2.6, lblDx: 14 });
    drawVector(ctx, x2, y2 + 21, x2, y2 + 66, '#dc2626', 'm₂g', { lw: 2.6, lblDx: 22 });

    ctx.font = '700 12px "Inter", sans-serif';
    ctx.fillStyle = '#d97706';
    ctx.textAlign = 'left';
    ctx.fillText(`α = ${fmt(sol.alpha, 0)}°`, leftX + 34, groundY - 8);
    return { handles: [] };
}

// ============================================================================
// 3. БАЛЛИСТИКА / БРОСОК ПОД УГЛОМ (PROJECTILE) — ИНТЕРАКТИВНЫЙ v₀ И t
// ============================================================================
export function solveProjectile(data) {
    const v0 = Math.max(2, Math.min(80, Number(data.v0) || 20));
    const angle = Math.max(0, Math.min(89, Number(data.angle) ?? 45));
    const h0 = Math.max(0, Math.min(60, Number(data.h0) || 0));
    const tFrac = Math.max(0, Math.min(1, Number(data.tFrac) ?? 0.35));
    const g = Number(data.g) === 9.8 ? 9.8 : 10;

    const rad = angle * Math.PI / 180;
    const v0x = v0 * Math.cos(rad);
    const v0y = v0 * Math.sin(rad);
    const tUp = v0y / g;
    const tFlight = (v0y + Math.sqrt(v0y * v0y + 2 * g * h0)) / g;
    const Hmax = h0 + (v0y * v0y) / (2 * g);
    const L = v0x * tFlight;
    const xApex = v0x * tUp;

    const t = tFrac * tFlight;
    const xt = v0x * t;
    const yt = Math.max(0, h0 + v0y * t - 0.5 * g * t * t);
    const vx = v0x;
    const vy = v0y - g * t;
    const vt = Math.hypot(vx, vy);
    const vEnd = Math.hypot(v0x, v0y - g * tFlight);

    return {
        scene: 'projectile', v0, angle, h0, tFrac, g,
        v0x, v0y, tUp, tFlight, Hmax, L, xApex, t, xt, yt, vx, vy, vt, vEnd,
        isRest: false,
        statusText: `Дальность L = ${fmt(L)} м • Высота Hmax = ${fmt(Hmax)} м • tпол = ${fmt(tFlight)} с`,
        lines: [
            `v₀x = ${fmt(v0x)} м/с • v₀y = ${fmt(v0y)} м/с`,
            `Hmax = ${fmt(Hmax)} м • L = ${fmt(L)} м • tпол = ${fmt(tFlight)} с`,
            `При t = ${fmt(t)} с: v = ${fmt(vt)} м/с (vx=${fmt(vx)}, vy=${fmt(vy)})`,
        ],
        boardSummary: `v₀ = ${fmt(v0, 1)} м/с • α = ${fmt(angle, 0)}° • Hmax = ${fmt(Hmax)} м • L = ${fmt(L)} м • t = ${fmt(tFlight)} с`,
        exportLines: [
            `Бросок: v₀ = ${fmt(v0, 1)} м/с,  α = ${fmt(angle, 0)}°${h0 > 0 ? `,  h₀ = ${fmt(h0, 1)} м` : ''}`,
            `x(t) = ${fmt(v0x)}·t,   y(t) = ${h0 > 0 ? `${fmt(h0, 1)} + ` : ''}${fmt(v0y)}·t − ${fmt(g / 2, 1)}·t²`,
            `tпол = ${fmt(tFlight)} с,  Hmax = ${fmt(Hmax)} м,  L = ${fmt(L)} м,  vкон = ${fmt(vEnd)} м/с`,
        ],
    };
}

export function computeProjectileFitScale(sol, w, h) {
    const maxX = Math.max(sol.L * 1.15, 18);
    const maxY = Math.max(sol.Hmax * 1.25, 12);
    const sx = (w - 92) / maxX;
    const sy = (h - 92) / maxY;
    return Math.max(2, Math.min(24, Math.min(sx, sy)));
}

function drawProjectileScene(ctx, data, sol, w, h, opts) {
    const { dark, isEditor, animTime = 0, activeHandle, fixedScale } = opts;
    const textCol = dark ? '#e2e8f0' : '#0f172a';
    const subCol = dark ? '#94a3b8' : '#64748b';
    const bottomPad = (!isEditor && data.showSummary !== false) ? 54 : 38;
    const originX = 54;
    const originY = h - bottomPad;

    // ФИКСИРОВАННЫЙ масштаб в редакторе (пересчитывается только на пресете / Вместить!)
    const pxPerM = (isEditor && fixedScale) ? fixedScale : computeProjectileFitScale(sol, w, h - (bottomPad - 38));
    const toX = (m) => originX + m * pxPerM;
    const toY = (m) => originY - m * pxPerM;

    // Сетка
    const stepM = pxPerM < 4 ? 20 : (pxPerM < 9 ? 10 : 5);
    ctx.strokeStyle = dark ? 'rgba(148,163,184,0.1)' : 'rgba(15,23,42,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; toX(x) < w - 12; x += stepM) {
        const sx = Math.round(toX(x)) + 0.5;
        ctx.moveTo(sx, 14); ctx.lineTo(sx, originY);
    }
    for (let y = 0; toY(y) > 14; y += stepM) {
        const sy = Math.round(toY(y)) + 0.5;
        ctx.moveTo(originX, sy); ctx.lineTo(w - 14, sy);
    }
    ctx.stroke();

    // Оси x, y
    drawVector(ctx, originX, originY, w - 18, originY, dark ? '#94a3b8' : '#334155', 'x, м', { lw: 1.8, fontSize: 11.5, lblDx: -14, lblDy: -12 });
    drawVector(ctx, originX, originY, originX, 18, dark ? '#94a3b8' : '#334155', 'y, м', { lw: 1.8, fontSize: 11.5, lblDx: 18, lblDy: 6 });

    // Подписи делений
    ctx.font = '500 10px "Inter", sans-serif';
    ctx.fillStyle = subCol;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let x = stepM; toX(x) < w - 34; x += stepM) {
        ctx.fillText(`${x}`, toX(x), originY + 5);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let y = stepM; toY(y) > 28; y += stepM) {
        ctx.fillText(`${y}`, originX - 6, toY(y));
    }

    // Возвышение h₀
    if (sol.h0 > 0.05) {
        ctx.fillStyle = dark ? 'rgba(99,102,241,0.16)' : 'rgba(99,102,241,0.1)';
        ctx.strokeStyle = dark ? '#818cf8' : '#4f46e5';
        ctx.lineWidth = 1.8;
        ctx.fillRect(originX - 24, toY(sol.h0), 24, originY - toY(sol.h0));
        ctx.strokeRect(originX - 24, toY(sol.h0), 24, originY - toY(sol.h0));
    }

    // Траектория (парабола)
    ctx.save();
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
        const ti = (i / steps) * sol.tFlight;
        const px = toX(sol.v0x * ti);
        const py = toY(Math.max(0, sol.h0 + sol.v0y * ti - 0.5 * sol.g * ti * ti));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // Линия Hmax
    const apexX = toX(sol.xApex), apexY = toY(sol.Hmax);
    if (sol.angle > 2 && apexY > 18 && apexX < w - 20) {
        ctx.save();
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(apexX, apexY); ctx.lineTo(apexX, originY);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#d97706';
        ctx.beginPath(); ctx.arc(apexX, apexY, 4, 0, Math.PI * 2); ctx.fill();
        ctx.font = '700 11.5px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`Hmax = ${fmt(sol.Hmax)} м`, apexX, apexY - 11);
    }

    // Точка падения L
    const landX = toX(sol.L);
    if (landX < w - 10) {
        ctx.fillStyle = '#059669';
        ctx.beginPath(); ctx.arc(landX, originY, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.font = '700 11.5px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`L = ${fmt(sol.L)} м`, Math.min(w - 42, landX), originY - 8);
    }

    // Вектор начальной скорости v₀ (+ проекции)
    const startX = toX(0), startY = toY(sol.h0);
    const vScale = 2.6; // фиксированный px/(м/с)
    const v0EndX = startX + sol.v0x * vScale;
    const v0EndY = startY - sol.v0y * vScale;
    if (data.showProjections !== false && sol.angle > 3) {
        drawVector(ctx, startX, startY, v0EndX, startY, 'rgba(5, 150, 105, 0.72)', 'v₀x', { lw: 1.7, dashed: true, fontSize: 10.5, lblDx: 8, lblDy: -9 });
        drawVector(ctx, startX, startY, startX, v0EndY, 'rgba(5, 150, 105, 0.72)', 'v₀y', { lw: 1.7, dashed: true, fontSize: 10.5, lblDx: -18 });
    }
    drawVector(ctx, startX, startY, v0EndX, v0EndY, '#059669', `v₀ = ${fmt(sol.v0, 0)}`, { lw: 3, align: 'left', lblDist: 10, lblDx: 4, lblDy: -4 });

    // Положение тела в момент t (или живая анимация ▶)
    const activeT = animTime > 0 ? (animTime % Math.max(0.5, sol.tFlight)) : sol.t;
    const bxM = sol.v0x * activeT;
    const byM = Math.max(0, sol.h0 + sol.v0y * activeT - 0.5 * sol.g * activeT * activeT);
    const bvx = sol.v0x;
    const bvy = sol.v0y - sol.g * activeT;
    const bx = toX(bxM), by = toY(byM);

    // Вектор мгновенной скорости v(t)
    drawVector(ctx, bx, by, bx + bvx * vScale * 0.8, by - bvy * vScale * 0.8, '#7c3aed', `v(t)`, { lw: 2.5, fontSize: 11.5, lblDx: 2, lblDy: -13 });
    // Вектор ускорения g вниз
    drawVector(ctx, bx, by, bx, by + 34, '#dc2626', 'g', { lw: 2, fontSize: 11, lblDx: 12 });

    ctx.fillStyle = '#7c3aed';
    ctx.strokeStyle = dark ? '#0f172a' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    const handles = [];
    if (isEditor) {
        drawHandle(ctx, v0EndX, v0EndY, '#059669', dark, activeHandle === 'v0Tip');
        handles.push({ id: 'v0Tip', x: v0EndX, y: v0EndY, r: 16, startX, startY, vScale });
        if (animTime === 0) {
            drawHandle(ctx, bx, by, '#7c3aed', dark, activeHandle === 'ballT');
            handles.push({ id: 'ballT', x: bx, y: by, r: 16, originX, pxPerM, L: sol.L });
        }
    }
    return { handles };
}

// ============================================================================
// 4. ПРУЖИНА, ЗАКОН ГУКА И КОЛЕБАНИЯ (SPRING)
// ============================================================================
export function solveSpring(data) {
    const mode = data.springMode === 'horizontal' ? 'horizontal' : 'vertical';
    const k = Math.max(5, Math.min(2000, Number(data.k) || 100));
    const m = Math.max(0.1, Math.min(100, Number(data.m) || 2));
    const mu = Math.max(0, Math.min(1.2, Number(data.mu) || 0));
    const F = Math.max(0, Math.min(300, Number(data.F) || 0));
    const g = Number(data.g) === 9.8 ? 9.8 : 10;

    const mg = m * g;
    const omega = Math.sqrt(k / m);
    const T = (2 * Math.PI) / omega;
    const freq = 1 / T;

    let dx, Fupr, N = 0, Ftr = 0;
    if (mode === 'vertical') {
        Fupr = mg + F;
        dx = Fupr / k;
    } else {
        N = mg;
        Ftr = Math.min(F, mu * N);
        Fupr = Math.max(0, F - mu * N);
        dx = Fupr / k;
    }
    const Ep = 0.5 * k * dx * dx;

    return {
        scene: 'spring', mode, k, m, mu, F, g, mg, dx, dxCm: dx * 100, Fupr, N, Ftr, omega, T, freq, Ep,
        isRest: true,
        statusText: `Удлинение Δx = ${fmt(dx * 100, 1)} см • Период T = ${fmt(T)} с • Eₚ = ${fmt(Ep)} Дж`,
        lines: [
            `Fупр = k·Δx = ${fmt(Fupr)} Н  ⇒  Δx = ${fmt(dx, 3)} м (${fmt(dx * 100, 1)} см)`,
            `T = 2π√(m/k) = ${fmt(T)} с • ω₀ = ${fmt(omega)} рад/с`,
            `Eₚ = k·Δx²/2 = ${fmt(Ep)} Дж`,
        ],
        boardSummary: `Пружина • k = ${fmt(k, 0)} Н/м • m = ${fmt(m, 1)} кг • Δx = ${fmt(dx * 100, 1)} см • T = ${fmt(T)} с • Eₚ = ${fmt(Ep)} Дж`,
        exportLines: [
            `Пружина (${mode === 'vertical' ? 'вертикальный подвес' : 'горизонтальная'}): k = ${fmt(k, 0)} Н/м,  m = ${fmt(m, 1)} кг${F > 0 ? `,  F = ${fmt(F, 1)} Н` : ''}`,
            `Закон Гука: Δx = Fупр / k = ${fmt(dx, 3)} м (${fmt(dx * 100, 1)} см),  Eₚ = k·Δx²/2 = ${fmt(Ep)} Дж`,
            `Колебания: T = 2π√(m/k) = ${fmt(T)} с,  ν = ${fmt(freq)} Гц`,
        ],
    };
}

function drawSpringScene(ctx, data, sol, w, h, opts) {
    const { dark, isEditor, animTime = 0, activeHandle } = opts;
    const springCol = dark ? '#94a3b8' : '#334155';
    const bFill = dark ? '#312e81' : '#e0e7ff';
    const bStroke = dark ? '#818cf8' : '#4338ca';
    const bottomPad = (!isEditor && data.showSummary !== false) ? 46 : 20;

    // Анимация гармонических колебаний вокруг положения равновесия
    const osc = animTime > 0 ? Math.sin(sol.omega * animTime) * 26 : 0;

    if (sol.mode === 'vertical') {
        const cx = Math.round(w * 0.48);
        const ceilY = 38;
        drawHatchLine(ctx, cx - 80, ceilY, cx + 80, ceilY, dark, -1);

        const baseLen = Math.round((h - bottomPad - ceilY) * 0.34);
        const stretchPx = Math.min(110, sol.dxCm * 2.2);
        const eqY = ceilY + baseLen + stretchPx;
        const boxY = Math.min(h - bottomPad - 46, Math.max(ceilY + 75, eqY + osc));

        // Пунктир x₀ (недеформированная длина)
        const x0Y = ceilY + baseLen;
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.45)' : 'rgba(100,116,139,0.5)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(cx - 105, x0Y); ctx.lineTo(cx + 105, x0Y);
        ctx.stroke();
        ctx.restore();
        ctx.font = '600 11px "Inter", sans-serif';
        ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
        ctx.textAlign = 'right';
        ctx.fillText('x₀ (Δx = 0)', cx - 108, x0Y + 4);

        // Скоба Δx справа
        if (stretchPx > 6) {
            const bx = cx + 86;
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(bx, x0Y); ctx.lineTo(bx, eqY);
            ctx.moveTo(bx - 5, x0Y); ctx.lineTo(bx + 5, x0Y);
            ctx.moveTo(bx - 5, eqY); ctx.lineTo(bx + 5, eqY);
            ctx.stroke();
            ctx.font = '700 12px "Inter", sans-serif';
            ctx.fillStyle = '#d97706';
            ctx.textAlign = 'left';
            ctx.fillText(`Δx = ${fmt(sol.dxCm, 1)} см`, bx + 10, (x0Y + eqY) / 2 + 4);
        }

        drawSpringCoil(ctx, cx, ceilY, cx, boxY - 24, 10, 15, springCol);
        drawMassBox(ctx, cx, boxY, 68, 48, `${fmt(sol.m, 1)} кг`, bFill, bStroke);

        // Векторы сил
        drawVector(ctx, cx, boxY - 24, cx, boxY - 88, '#059669', 'Fупр', { lw: 2.8, lblDx: -28, lblDy: 6 });
        drawVector(ctx, cx, boxY + 24, cx, boxY + 84, '#dc2626', 'mg', { lw: 2.8, lblDx: -18 });
        if (sol.F > 0.01) {
            drawVector(ctx, cx + 18, boxY + 24, cx + 18, boxY + 74, '#7c3aed', `F = ${fmt(sol.F, 0)} Н`, { lw: 2.5, align: 'left', lblDx: 8 });
        }

        const handles = [];
        if (isEditor && animTime === 0) {
            drawHandle(ctx, cx, boxY + 24, '#7c3aed', dark, activeHandle === 'springPull');
            handles.push({ id: 'springPull', x: cx, y: boxY + 24, r: 16, x0Y, k: sol.k, mg: sol.mg, mode: 'vertical' });
        }
        return { handles };
    }

    // Horizontal spring
    const groundY = Math.round(h * 0.62);
    const wallX = 64;
    drawHatchLine(ctx, wallX, groundY - 90, wallX, groundY + 12, dark, -1);
    drawHatchLine(ctx, wallX, groundY, w - 34, groundY, dark, 1);

    const baseLen = Math.round(w * 0.28);
    const stretchPx = Math.min(130, sol.dxCm * 2.2);
    const eqX = wallX + baseLen + stretchPx;
    const boxX = Math.min(w - 86, Math.max(wallX + 86, eqX + osc));
    const boxY = groundY - 24;

    drawSpringCoil(ctx, wallX, boxY, boxX - 34, boxY, 10, 14, springCol);
    drawMassBox(ctx, boxX, boxY, 68, 48, `${fmt(sol.m, 1)} кг`, bFill, bStroke);

    drawVector(ctx, boxX, boxY, boxX, boxY - 64, '#0284c7', 'N', { lw: 2.6 });
    drawVector(ctx, boxX, boxY, boxX, boxY + 64, '#dc2626', 'mg', { lw: 2.6, lblDx: 16 });
    if (sol.Fupr > 0.01) drawVector(ctx, boxX - 34, boxY, boxX - 90, boxY, '#059669', 'Fупр', { lw: 2.6, lblDy: -14 });
    if (sol.F > 0.01) drawVector(ctx, boxX + 34, boxY, boxX + 94, boxY, '#7c3aed', `F = ${fmt(sol.F, 0)} Н`, { lw: 2.8, align: 'left', lblDx: 6 });
    if (sol.Ftr > 0.01) drawVector(ctx, boxX, groundY, boxX - 50, groundY, '#d97706', 'Fтр', { lw: 2.4, lblDy: 14 });

    return { handles: [] };
}

// ============================================================================
// 5. РЫЧАГ И ПРАВИЛО МОМЕНТОВ (LEVER) — ПЕРЕТАСКИВАЕМЫЕ ГРУЗЫ + НАКЛОН БАЛКИ
// ============================================================================
export function solveLever(data) {
    const armMax = Math.max(4, Math.min(10, Math.round(Number(data.armMax) || 6)));
    const loads = Array.isArray(data.loads) && data.loads.length
        ? data.loads.map((l, idx) => ({
            id: l.id ?? (idx + 1),
            pos: Math.max(-armMax, Math.min(armMax, Number(l.pos) || 0)),
            F: Math.max(-50, Math.min(50, Number(l.F) || 0)),
        }))
        : [{ id: 1, pos: -4, F: 3 }, { id: 2, pos: 2, F: 6 }];

    let Mccw = 0; // против часовой (вращают влево)
    let Mcw = 0;  // по часовой (вращают вправо)
    let sumF = 0;
    const ccwTerms = [], cwTerms = [];

    for (const l of loads) {
        sumF += l.F;
        // pos > 0, F > 0 (вниз справа) => CW (+); pos < 0, F > 0 (вниз слева) => CCW (-)
        const torqueCW = l.pos * l.F;
        if (torqueCW > 1e-6) {
            Mcw += torqueCW;
            cwTerms.push(`${fmt(Math.abs(l.F), 1)}·${fmt(Math.abs(l.pos), 1)}`);
        } else if (torqueCW < -1e-6) {
            Mccw += Math.abs(torqueCW);
            ccwTerms.push(`${fmt(Math.abs(l.F), 1)}·${fmt(Math.abs(l.pos), 1)}`);
        }
    }

    const Mnet = Mcw - Mccw;
    const isBalanced = Math.abs(Mnet) < 0.05;
    const tiltRad = isBalanced ? 0 : Math.max(-0.22, Math.min(0.22, Mnet / 38));

    return {
        scene: 'lever', armMax, loads, Mccw, Mcw, Mnet, N0: sumF, isBalanced, tiltRad,
        isRest: isBalanced,
        statusText: isBalanced
            ? `Равновесие! ∑Mлев = ∑Mправ = ${fmt(Mccw)} Н·ед`
            : (Mnet > 0 ? `Перевес по часовой (вправо): ΔM = ${fmt(Mnet)} Н·ед` : `Перевес против часовой (влево): ΔM = ${fmt(-Mnet)} Н·ед`),
        lines: [
            `M↺ = ${ccwTerms.length ? ccwTerms.join(' + ') : '0'} = ${fmt(Mccw)} Н·ед`,
            `M↻ = ${cwTerms.length ? cwTerms.join(' + ') : '0'} = ${fmt(Mcw)} Н·ед`,
            `Реакция опоры N₀ = ${fmt(sumF)} Н`,
        ],
        boardSummary: `Рычаг • M↺ = ${fmt(Mccw)} • M↻ = ${fmt(Mcw)} • N₀ = ${fmt(sumF)} Н • ${isBalanced ? 'Равновесие' : 'Нет равновесия'}`,
        exportLines: [
            `Правило моментов: M↺ = M↻`,
            `M↺ = ${ccwTerms.join(' + ') || '0'} = ${fmt(Mccw)} Н·ед,   M↻ = ${cwTerms.join(' + ') || '0'} = ${fmt(Mcw)} Н·ед`,
            `Итог: ${isBalanced ? 'рычаг в равновесии' : `перевес ${Mnet > 0 ? 'вправо' : 'влево'} на ΔM = ${fmt(Math.abs(Mnet))} Н·ед`},  реакция опоры N₀ = ${fmt(sumF)} Н`,
        ],
    };
}

function drawLeverScene(ctx, data, sol, w, h, opts) {
    const { dark, isEditor, activeHandle } = opts;
    const textCol = dark ? '#e2e8f0' : '#0f172a';
    const subCol = dark ? '#94a3b8' : '#64748b';
    const bottomPad = (!isEditor && data.showSummary !== false) ? 46 : 24;

    const pivotX = Math.round(w * 0.5);
    const pivotY = Math.round((h - bottomPad) * 0.50);
    const halfBar = Math.round(Math.min(w * 0.42, 270));
    const pxPerUnit = halfBar / sol.armMax;

    // Треугольная опора O
    const triH = 54, triW = 46;
    drawHatchLine(ctx, pivotX - 64, pivotY + triH, pivotX + 64, pivotY + triH, dark, 1);
    ctx.fillStyle = dark ? '#334155' : '#e2e8f0';
    ctx.strokeStyle = dark ? '#94a3b8' : '#334155';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX - triW / 2, pivotY + triH);
    ctx.lineTo(pivotX + triW / 2, pivotY + triH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Вектор реакции опоры N₀
    if (Math.abs(sol.N0) > 0.1) {
        drawVector(ctx, pivotX, pivotY, pivotX, pivotY - 58, '#0284c7', `N₀ = ${fmt(sol.N0, 1)} Н`, { lw: 2.6, lblDy: -10 });
    }

    // Повёрнутая балка рычага
    const cosT = Math.cos(sol.tiltRad), sinT = Math.sin(sol.tiltRad);
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(sol.tiltRad);
    ctx.fillStyle = sol.isBalanced ? (dark ? '#1e3a8a' : '#dbeafe') : (dark ? '#334155' : '#f1f5f9');
    ctx.strokeStyle = sol.isBalanced ? '#2563eb' : (dark ? '#94a3b8' : '#334155');
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(-halfBar - 14, -7, (halfBar + 14) * 2, 14, 5);
    else ctx.rect(-halfBar - 14, -7, (halfBar + 14) * 2, 14);
    ctx.fill();
    ctx.stroke();

    // Деления 1..armMax
    ctx.font = '700 10.5px "Inter", sans-serif';
    ctx.fillStyle = subCol;
    ctx.textAlign = 'center';
    for (let i = -sol.armMax; i <= sol.armMax; i++) {
        const tx = i * pxPerUnit;
        ctx.beginPath();
        ctx.moveTo(tx, -7); ctx.lineTo(tx, 7);
        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.45)' : 'rgba(51,65,85,0.4)';
        ctx.lineWidth = i === 0 ? 2 : 1.2;
        ctx.stroke();
        if (i !== 0) ctx.fillText(`${Math.abs(i)}`, tx, -13);
    }
    ctx.restore();

    // Ось O
    ctx.fillStyle = textCol;
    ctx.beginPath(); ctx.arc(pivotX, pivotY, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = '800 12px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('O', pivotX, pivotY + 22);

    // Грузы / силы на рычаге (вертикально вниз или вверх!)
    const colors = ['#dc2626', '#7c3aed', '#059669', '#d97706', '#0284c7', '#db2777'];
    const handles = [];
    sol.loads.forEach((l, idx) => {
        const col = colors[idx % colors.length];
        const dist = l.pos * pxPerUnit;
        const ax = pivotX + dist * cosT;
        const ay = pivotY + dist * sinT;
        const dirY = l.F >= 0 ? 1 : -1;
        const vecLen = Math.max(38, Math.min(92, Math.abs(l.F) * 7.5 + 22));

        // Подвешенный грузик (если сила вниз) или стрелка динамометра (если вверх)
        if (l.F > 0) {
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(ax, ay + 6); ctx.lineTo(ax, ay + 24); ctx.stroke();
            drawMassBox(ctx, ax, ay + 38, 44, 28, `${fmt(l.F, 1)} Н`, dark ? '#1e293b' : '#ffffff', col);
            drawVector(ctx, ax, ay + 52, ax, ay + 52 + vecLen * 0.55, col, `F${idx + 1}`, { lw: 2.5, lblDy: 10 });
        } else if (l.F < 0) {
            drawVector(ctx, ax, ay - 6, ax, ay - 6 - vecLen, col, `F${idx + 1} = ${fmt(-l.F, 1)} Н`, { lw: 2.8, lblDy: -10 });
        }

        if (isEditor) {
            const hId = `load_${l.id}`;
            drawHandle(ctx, ax, ay, col, dark, activeHandle === hId, 6.5);
            handles.push({ id: hId, loadId: l.id, x: ax, y: ay, r: 16, pivotX, pivotY, pxPerUnit, cosT, sinT, armMax: sol.armMax });
        }
    });

    return { handles };
}

// ============================================================================
// 6. ОКРУЖНОСТЬ И МАЯТНИКИ (CIRCULAR)
// ============================================================================
export function solveCircular(data) {
    const mode = ['loop', 'conical', 'pendulum'].includes(data.circMode) ? data.circMode : 'loop';
    const pointPos = data.pointPos === 'bottom' ? 'bottom' : 'top';
    const m = Math.max(0.1, Math.min(50, Number(data.m) || 1));
    const R = Math.max(0.5, Math.min(20, Number(data.R) || 2));
    const v = Math.max(0.5, Math.min(40, Number(data.v) || 6));
    const L = Math.max(0.5, Math.min(20, Number(data.L) || 2));
    const alpha = Math.max(5, Math.min(75, Number(data.alpha) || 30));
    const g = Number(data.g) === 9.8 ? 9.8 : 10;

    if (mode === 'loop') {
        const ac = (v * v) / R;
        const vmin = Math.sqrt(g * R);
        const mg = m * g;
        const N = pointPos === 'bottom' ? m * (g + ac) : m * (ac - g);
        const detached = pointPos === 'top' && N < -1e-4;
        return {
            scene: 'circular', mode, pointPos, m, R, v, g, mg, ac, vmin, N: Math.max(0, N), detached,
            isRest: !detached,
            statusText: detached
                ? `Отрыв в верхней точке! Нужно v ≥ vₘᵢₙ = ${fmt(vmin)} м/с`
                : `aц = ${fmt(ac)} м/с² • Реакция N = ${fmt(Math.max(0, N))} Н (vₘᵢₙ = ${fmt(vmin)} м/с)`,
            lines: [
                pointPos === 'bottom' ? `Нижняя точка: N − mg = mv²/R` : `Верхняя точка: N + mg = mv²/R`,
                `aц = v²/R = ${fmt(ac)} м/с² • vₘᵢₙ = √(gR) = ${fmt(vmin)} м/с`,
                `N = ${fmt(Math.max(0, N))} Н • mg = ${fmt(mg)} Н`,
            ],
            boardSummary: `Окружность (${pointPos === 'top' ? 'верх' : 'низ'}) • R=${fmt(R)} м • v=${fmt(v)} м/с • aц=${fmt(ac)} м/с² • N=${fmt(Math.max(0,N))} Н`,
            exportLines: [
                `Движение по вертикальной окружности (${pointPos === 'top' ? 'верхняя точка' : 'нижняя точка'}): m = ${fmt(m, 1)} кг,  R = ${fmt(R)} м,  v = ${fmt(v)} м/с`,
                `${pointPos === 'bottom' ? 'N − mg = mv²/R' : 'N + mg = mv²/R'},   aц = v²/R = ${fmt(ac)} м/с²`,
                `N = ${fmt(Math.max(0, N))} Н,  критическая скорость vₘᵢₙ = √(gR) = ${fmt(vmin)} м/с`,
            ],
        };
    }

    if (mode === 'conical') {
        const aRad = alpha * Math.PI / 180;
        const radius = L * Math.sin(aRad);
        const T = (m * g) / Math.cos(aRad);
        const ac = g * Math.tan(aRad);
        const speed = Math.sqrt(radius * ac);
        const period = 2 * Math.PI * Math.sqrt((L * Math.cos(aRad)) / g);
        return {
            scene: 'circular', mode, m, L, alpha, g, R: radius, T, ac, v: speed, period, isRest: true,
            statusText: `v = ${fmt(speed)} м/с • Tнити = ${fmt(T)} Н • Период T = ${fmt(period)} с`,
            lines: [
                `Oy: T·cosα = mg  |  Ox: T·sinα = m·aц`,
                `R = L·sinα = ${fmt(radius)} м • aц = g·tgα = ${fmt(ac)} м/с²`,
                `Tнити = ${fmt(T)} Н • v = ${fmt(speed)} м/с • Tпер = ${fmt(period)} с`,
            ],
            boardSummary: `Конический маятник • L=${fmt(L)} м • α=${fmt(alpha,0)}° • v=${fmt(speed)} м/с • Tнити=${fmt(T)} Н`,
            exportLines: [
                `Конический маятник: L = ${fmt(L)} м,  α = ${fmt(alpha, 0)}°,  m = ${fmt(m, 1)} кг`,
                `R = L·sinα = ${fmt(radius)} м,  Tнити = mg/cosα = ${fmt(T)} Н`,
                `aц = g·tgα = ${fmt(ac)} м/с²,  v = ${fmt(speed)} м/с,  Tпер = ${fmt(period)} с`,
            ],
        };
    }

    // pendulum (математический маятник)
    const aRad = alpha * Math.PI / 180;
    const period = 2 * Math.PI * Math.sqrt(L / g);
    const freq = 1 / period;
    const Frest = m * g * Math.sin(aRad);
    const T = m * g * Math.cos(aRad);
    return {
        scene: 'circular', mode, m, L, alpha, g, period, freq, Frest, T, isRest: true,
        statusText: `Период T = ${fmt(period)} с • ν = ${fmt(freq)} Гц • Fвозвр = ${fmt(Frest)} Н`,
        lines: [
            `T = 2π√(L/g) = ${fmt(period)} с • ν = ${fmt(freq)} Гц`,
            `Fвозвр = mg·sinα = ${fmt(Frest)} Н`,
            `Tнити(в точке α) = mg·cosα = ${fmt(T)} Н`,
        ],
        boardSummary: `Математический маятник • L=${fmt(L)} м • α=${fmt(alpha,0)}° • T=${fmt(period)} с • ν=${fmt(freq)} Гц`,
        exportLines: [
            `Математический маятник: L = ${fmt(L)} м,  α = ${fmt(alpha, 0)}°,  m = ${fmt(m, 1)} кг`,
            `T = 2π√(L/g) = ${fmt(period)} с,  ν = 1/T = ${fmt(freq)} Гц`,
            `Fвозвр = mg·sinα = ${fmt(Frest)} Н,  Tнити = mg·cosα = ${fmt(T)} Н`,
        ],
    };
}

function drawCircularScene(ctx, data, sol, w, h, opts) {
    const { dark, isEditor, animTime = 0, activeHandle } = opts;
    const textCol = dark ? '#e2e8f0' : '#0f172a';
    const subCol = dark ? '#94a3b8' : '#64748b';
    const bottomPad = (!isEditor && data.showSummary !== false) ? 46 : 22;

    if (sol.mode === 'loop') {
        const cx = Math.round(w * 0.5);
        const cy = Math.round((h - bottomPad) * 0.50);
        const rPx = Math.round(Math.min(w * 0.28, (h - bottomPad) * 0.36, 118));

        // Окружность траектории
        ctx.save();
        ctx.strokeStyle = dark ? '#64748b' : '#94a3b8';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 4]);
        ctx.beginPath(); ctx.arc(cx, cy, rPx, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        // Центр O и радиус R
        ctx.fillStyle = textCol;
        ctx.beginPath(); ctx.arc(cx, cy, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.font = '700 12px "Inter", sans-serif';
        ctx.fillText('O', cx - 14, cy + 4);

        const phi = animTime > 0
            ? (sol.pointPos === 'top' ? -Math.PI / 2 : Math.PI / 2) + animTime * 2.2
            : (sol.pointPos === 'top' ? -Math.PI / 2 : Math.PI / 2);
        const bx = cx + Math.cos(phi) * rPx;
        const by = cy + Math.sin(phi) * rPx;

        ctx.strokeStyle = dark ? '#818cf8' : '#4f46e5';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(bx, by); ctx.stroke();
        ctx.fillStyle = dark ? '#818cf8' : '#4f46e5';
        ctx.fillText(`R = ${fmt(sol.R)} м`, (cx + bx) / 2 + 24, (cy + by) / 2);

        // Тело
        ctx.fillStyle = sol.detached ? '#ef4444' : '#4f46e5';
        ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill();

        // Векторы в выбранной точке (или при анимации)
        const radInX = (cx - bx) / rPx, radInY = (cy - by) / rPx;
        const tanX = -radInY, tanY = radInX;
        drawVector(ctx, bx, by, bx + tanX * 64, by + tanY * 64, '#059669', `v = ${fmt(sol.v)} м/с`, { lw: 2.8, align: tanX >= 0 ? 'left' : 'right', lblDx: tanX >= 0 ? 6 : -6 });
        drawVector(ctx, bx, by, bx, by + 56, '#dc2626', 'mg', { lw: 2.8, lblDx: -18 });
        if (!sol.detached && sol.N > 0.05) {
            drawVector(ctx, bx, by, bx + radInX * 68, by + radInY * 68, '#0284c7', 'N', { lw: 2.8, lblDx: 18 });
        }
        drawVector(ctx, bx + tanX * 22, by + tanY * 22, bx + tanX * 22 + radInX * 44, by + tanY * 22 + radInY * 44, '#7c3aed', 'aц', { lw: 2.4, lblDx: 14 });
        return { handles: [] };
    }

    // Конический или математический маятник
    const topX = Math.round(w * 0.5), topY = 38;
    drawHatchLine(ctx, topX - 74, topY, topX + 74, topY, dark, -1);

    const lenPx = Math.round(Math.min((h - bottomPad - topY) * 0.68, 195));
    const baseRad = sol.alpha * Math.PI / 180;
    const curRad = (sol.mode === 'pendulum' && animTime > 0)
        ? baseRad * Math.cos((2 * Math.PI / Math.max(0.6, sol.period)) * animTime)
        : baseRad;

    // Вертикаль
    ctx.save();
    ctx.strokeStyle = subCol;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(topX, topY + lenPx + 18); ctx.stroke();
    ctx.restore();

    let bx, by;
    if (sol.mode === 'conical') {
        const rPx = lenPx * Math.sin(baseRad);
        const cy = topY + lenPx * Math.cos(baseRad);
        // Эллипс окружности вращения
        ctx.save();
        ctx.strokeStyle = dark ? '#818cf8' : '#6366f1';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.ellipse(topX, cy, rPx, rPx * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        const phi = animTime > 0 ? animTime * 2.6 : 0;
        bx = topX + rPx * Math.cos(phi);
        by = cy + rPx * 0.28 * Math.sin(phi);
        // Радиус R
        drawVector(ctx, bx, by, topX, cy, '#7c3aed', 'aц', { lw: 2.3, lblDy: -12 });
    } else {
        // Дуга качания
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.35)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(topX, topY, lenPx, Math.PI / 2 - baseRad, Math.PI / 2 + baseRad, false);
        ctx.stroke();
        ctx.restore();

        bx = topX + lenPx * Math.sin(curRad);
        by = topY + lenPx * Math.cos(curRad);
    }

    // Нить
    ctx.strokeStyle = textCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(bx, by); ctx.stroke();

    // Дуга угла α
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(topX, topY, 36, Math.PI / 2, Math.PI / 2 - Math.abs(curRad), true);
    ctx.stroke();
    ctx.font = '700 12px "Inter", sans-serif';
    ctx.fillStyle = '#d97706';
    ctx.fillText(`α = ${fmt(sol.alpha, 0)}°`, topX + 36, topY + 52);

    // Силы на шарике
    const ux = (topX - bx) / Math.max(1, Math.hypot(topX - bx, topY - by));
    const uy = (topY - by) / Math.max(1, Math.hypot(topX - bx, topY - by));
    drawVector(ctx, bx, by, bx, by + 64, '#dc2626', 'mg', { lw: 2.8, lblDx: 16 });
    drawVector(ctx, bx, by, bx + ux * 68, by + uy * 68, '#0284c7', 'T', { lw: 2.8, lblDx: -14 });
    if (sol.mode === 'pendulum' && data.showProjections !== false && Math.abs(curRad) > 0.05) {
        const tangX = -Math.cos(curRad) * Math.sign(curRad);
        const tangY = Math.sin(curRad) * Math.sign(curRad);
        drawVector(ctx, bx, by, bx + tangX * 48, by + tangY * 48, '#059669', 'mg·sinα', { lw: 2, dashed: true, fontSize: 11, lblDy: 14 });
    }

    ctx.fillStyle = '#4f46e5';
    ctx.strokeStyle = dark ? '#0f172a' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    const handles = [];
    if (isEditor && animTime === 0) {
        drawHandle(ctx, bx, by, '#4f46e5', dark, activeHandle === 'pendBob');
        handles.push({ id: 'pendBob', x: bx, y: by, r: 18, topX, topY });
    }
    return { handles };
}

// ============================================================================
// ЕДИНАЯ ТОЧКА ВХОДА ДЛЯ ВСЕХ 6 СЦЕН
// ============================================================================
export function solveMechanics(data) {
    const scene = data?.scene || (data?.sandbox ? 'sandbox' : 'incline');
    switch (scene) {
        case 'sandbox': {
            const sb = data.sandbox || createDefaultSandbox();
            sb.g = Number(data.g) === 9.8 ? 9.8 : 10;
            return solveSandboxState(sb);
        }
        case 'pulley':     return solvePulley(data);
        case 'projectile': return solveProjectile(data);
        case 'spring':     return solveSpring(data);
        case 'lever':      return solveLever(data);
        case 'circular':   return solveCircular(data);
        case 'incline':
        default:           return solveInclinedPlane(data);
    }
}

export function drawMechanicsScene(ctx, data, w, h, opts = {}) {
    const dark = opts.theme === 'dark';
    const isEditor = !!opts.isEditor;
    const scene = data?.scene || (data?.sandbox ? 'sandbox' : 'incline');

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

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

    if (scene === 'sandbox') {
        const sb = data.sandbox || createDefaultSandbox();
        sb.g = Number(data.g) === 9.8 ? 9.8 : 10;
        const sbRes = drawSandboxScene(ctx, sb, w, h, {
            ...opts,
            dark,
            isEditor,
            showForces: data.showForces !== false,
            showProjections: data.showProjections !== false,
            showAccel: data.showAccel !== false,
            showGrid: data.showGrid !== false,
            showSummary: data.showSummary !== false,
        });
        if (!isEditor && data.showSummary !== false && sbRes.sol?.boardSummary) {
            drawBottomBar(ctx, w, h, sbRes.sol.boardSummary, dark);
        }
        ctx.restore();
        return sbRes;
    }

    const sol = solveMechanics(data);
    const drawOpts = { ...opts, dark, isEditor };
    let res = { handles: [] };
    switch (sol.scene) {
        case 'pulley':     res = drawPulleyScene(ctx, data, sol, w, h, drawOpts); break;
        case 'projectile': res = drawProjectileScene(ctx, data, sol, w, h, drawOpts); break;
        case 'spring':     res = drawSpringScene(ctx, data, sol, w, h, drawOpts); break;
        case 'lever':      res = drawLeverScene(ctx, data, sol, w, h, drawOpts); break;
        case 'circular':   res = drawCircularScene(ctx, data, sol, w, h, drawOpts); break;
        case 'incline':
        default:           res = drawInclineScene(ctx, data, sol, w, h, drawOpts); break;
    }

    if (!isEditor && data.showSummary !== false && sol.boardSummary) {
        drawBottomBar(ctx, w, h, sol.boardSummary, dark);
    }

    ctx.restore();
    return { sol, handles: res.handles || [] };
}
