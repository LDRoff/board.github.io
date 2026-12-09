// --- START OF FILE js/chemReactionLayer.js ---
// Интерактивный Уравниватель химических реакций + Электронный баланс ОВР (ОГЭ №20 / ЕГЭ №29).
// Чистый JSON-слой type: 'chemReaction' — готов к WebRTC P2P-синхронизации.

import { cloneLayersForAction } from './utils.js?v=1.4.19';
import {
    CHEM_REACTION_PRESETS,
    solveChemicalReaction,
    formatOxState,
} from './chemReactionEngine.js?v=1.4.41';

export { CHEM_REACTION_PRESETS, solveChemicalReaction };

function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const QUICK_CHIPS = ['→', '+', 'KMnO4', 'K2Cr2O7', 'H2SO4', 'HNO3', 'HCl', 'KOH', 'H2O', 'H2O2', 'FeSO4', 'KI'];

// ============================================================================
// 1. ВЕКТОРНЫЙ РЕНДЕРЕР КАРТОЧКИ РЕАКЦИИ И ЭЛЕКТРОННОГО БАЛАНСА (CANVAS 2D)
// ============================================================================
function measureSpeciesRun(ctx, sp, hideCoeffs, mainPx, subPx) {
    let w = 0;
    if (hideCoeffs) {
        if (sp.coeff > 1) w += mainPx * 0.95 + 4;
    } else if (sp.coeff > 1) {
        ctx.font = `800 ${mainPx}px "Inter", sans-serif`;
        w += ctx.measureText(String(sp.coeff)).width + 2;
    }
    for (const tk of sp.tokens) {
        if (tk.type === 'sub') {
            ctx.font = `700 ${subPx}px "Inter", sans-serif`;
            w += ctx.measureText(tk.text).width;
        } else {
            ctx.font = `700 ${mainPx}px "Inter", sans-serif`;
            w += ctx.measureText(tk.type === 'el' ? tk.el : tk.text).width;
        }
    }
    return w;
}

function drawEquationLine(ctx, sol, cx, baselineY, maxW, opts = {}) {
    const dark = !!opts.dark;
    const hideCoeffs = !!opts.hideCoeffs;
    const showOx = !!opts.showOxStates && !hideCoeffs;
    const changedSet = new Set(sol.balance?.changedElements || []);

    // Автоподбор кегля, чтобы даже длинное уравнение ЕГЭ помещалось идеально чётко!
    let mainPx = 22;
    let subPx = 14;
    let gapPx = 11;
    let totalW = 0;

    for (let px = 22; px >= 12.5; px -= 1) {
        mainPx = px;
        subPx = Math.max(9.5, Math.round(px * 0.64));
        gapPx = Math.max(6, Math.round(px * 0.48));
        ctx.font = `700 ${mainPx}px "Inter", sans-serif`;
        const plusW = ctx.measureText('+').width + gapPx * 2;
        const arrowW = ctx.measureText('→').width + gapPx * 2.4;
        let w = 0;
        sol.left.forEach((sp, i) => {
            if (i > 0) w += plusW;
            w += measureSpeciesRun(ctx, sp, hideCoeffs, mainPx, subPx);
        });
        w += arrowW;
        sol.right.forEach((sp, i) => {
            if (i > 0) w += plusW;
            w += measureSpeciesRun(ctx, sp, hideCoeffs, mainPx, subPx);
        });
        totalW = w;
        if (totalW <= maxW) break;
    }

    let x = cx - totalW / 2;
    const textCol = dark ? '#f1f5f9' : '#0f172a';
    const coeffCol = dark ? '#60a5fa' : '#2563eb';
    const opCol = dark ? '#94a3b8' : '#64748b';
    const oxPx = Math.max(9.5, Math.round(mainPx * 0.52));

    const drawSide = (arr) => {
        arr.forEach((sp, idx) => {
            if (idx > 0) {
                ctx.font = `700 ${mainPx}px "Inter", sans-serif`;
                ctx.fillStyle = opCol;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'alphabetic';
                x += gapPx;
                ctx.fillText('+', x, baselineY);
                x += ctx.measureText('+').width + gapPx;
            }
            // Коэффициент или пустая клеточка-задание
            if (hideCoeffs) {
                if (sp.coeff > 1) {
                    const bw = mainPx * 0.88;
                    const bh = mainPx * 0.92;
                    ctx.save();
                    ctx.strokeStyle = dark ? '#60a5fa' : '#3b82f6';
                    ctx.fillStyle = dark ? 'rgba(59,130,246,0.12)' : 'rgba(59,130,246,0.08)';
                    ctx.lineWidth = 1.4;
                    ctx.setLineDash([3, 2]);
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, baselineY - bh * 0.82, bw, bh, 4);
                    else ctx.rect(x, baselineY - bh * 0.82, bw, bh);
                    ctx.fill();
                    ctx.stroke();
                    ctx.restore();
                    x += mainPx * 0.95 + 4;
                }
            } else if (sp.coeff > 1) {
                ctx.font = `800 ${mainPx}px "Inter", sans-serif`;
                ctx.fillStyle = coeffCol;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'alphabetic';
                ctx.fillText(String(sp.coeff), x, baselineY);
                x += ctx.measureText(String(sp.coeff)).width + 2;
            }

            // Формула с нижними индексами и степенями окисления прямо над элементами
            for (const tk of sp.tokens) {
                if (tk.type === 'sub') {
                    ctx.font = `700 ${subPx}px "Inter", sans-serif`;
                    ctx.fillStyle = textCol;
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'alphabetic';
                    ctx.fillText(tk.text, x, baselineY + mainPx * 0.24);
                    x += ctx.measureText(tk.text).width;
                } else if (tk.type === 'el') {
                    ctx.font = `700 ${mainPx}px "Inter", sans-serif`;
                    const elW = ctx.measureText(tk.el).width;
                    const isChanged = changedSet.has(tk.el);
                    ctx.fillStyle = (showOx && isChanged) ? (dark ? '#fde68a' : '#b45309') : textCol;
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'alphabetic';
                    ctx.fillText(tk.el, x, baselineY);

                    if (showOx && sp.ox && tk.el in sp.ox) {
                        // В ОВР показываем С.О. у всех изменяющихся элементов ярко, у остальных — аккуратно и неброско
                        if (!sol.balance?.isRedox || isChanged) {
                            const oxTxt = formatOxState(sp.ox[tk.el]);
                            ctx.save();
                            ctx.font = `800 ${oxPx}px "Inter", sans-serif`;
                            ctx.fillStyle = isChanged ? (dark ? '#fb923c' : '#dc2626') : (dark ? '#94a3b8' : '#64748b');
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'bottom';
                            ctx.fillText(oxTxt, x + elW * 0.5, baselineY - mainPx * 0.86);
                            ctx.restore();
                        }
                    }
                    x += elW;
                } else {
                    ctx.font = `700 ${mainPx}px "Inter", sans-serif`;
                    ctx.fillStyle = textCol;
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'alphabetic';
                    ctx.fillText(tk.text, x, baselineY);
                    x += ctx.measureText(tk.text).width;
                }
            }
        });
    };

    drawSide(sol.left);
    ctx.font = `800 ${mainPx}px "Inter", sans-serif`;
    ctx.fillStyle = coeffCol;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    x += gapPx * 1.2;
    ctx.fillText('→', x, baselineY);
    x += ctx.measureText('→').width + gapPx * 1.2;
    drawSide(sol.right);
}

export function computeChemReactionCardHeight(data) {
    const sol = solveChemicalReaction(data.rawEquation || CHEM_REACTION_PRESETS[0].eq);
    const hideCoeffs = !!data.hideCoeffs;
    const showBal = data.showBalance !== false && !hideCoeffs && sol.ok && sol.balance?.isRedox;
    const showMass = !!data.showMolarMass;
    let h = 114;
    if (showBal) {
        const rows = Math.max(2, sol.balance.halfReactions.length);
        h += 24 + rows * 28 + 52;
    }
    if (showMass && sol.ok) h += 28;
    return h;
}

export function drawChemReactionCard(ctx, data, w, h, opts = {}) {
    const dark = opts.theme === 'dark';
    const isEditor = !!opts.isEditor;
    const sol = solveChemicalReaction(data.rawEquation || CHEM_REACTION_PRESETS[0].eq);
    const hideCoeffs = !!data.hideCoeffs;
    const showOx = data.showOxStates !== false;
    const showBal = data.showBalance !== false && !hideCoeffs && sol.ok && sol.balance?.isRedox;
    const showMass = !!data.showMolarMass && sol.ok;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    // Фон карточки
    if (isEditor || !data.transparentBg) {
        ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(1, 1, w - 2, h - 2, isEditor ? 12 : 14);
        else ctx.rect(1, 1, w - 2, h - 2);
        ctx.fill();
        ctx.strokeStyle = dark ? 'rgba(129, 140, 248, 0.34)' : 'rgba(79, 70, 229, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    // Шапка
    const headH = 30;
    ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.85)' : 'rgba(241, 245, 249, 0.9)';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(2, 2, w - 4, headH, [12, 12, 0, 0]);
    else ctx.rect(2, 2, w - 4, headH);
    ctx.fill();

    const badgeText = !sol.ok
        ? '⚠️ Проверьте формулы'
        : (hideCoeffs
            ? '📝 Задание: расставьте коэффициенты'
            : (sol.balance.isRedox ? `⚗️ ${sol.balance.reactionType}` : '⚗️ Уравнение реакции (не ОВР)'));

    ctx.font = '700 11.5px "Inter", sans-serif';
    ctx.fillStyle = !sol.ok ? '#ef4444' : (hideCoeffs ? '#d97706' : (dark ? '#c7d2fe' : '#4338ca'));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, 14, headH * 0.5 + 1);

    if (sol.ok && !hideCoeffs) {
        ctx.font = '700 11px "Inter", sans-serif';
        ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
        ctx.textAlign = 'right';
        ctx.fillText(`Σ коэфф. = ${sol.sumCoeffs}`, w - 14, headH * 0.5 + 1);
    }

    if (!sol.ok) {
        ctx.font = '600 13.5px "Inter", sans-serif';
        ctx.fillStyle = '#ef4444';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sol.error || 'Некорректное уравнение', w / 2, headH + (h - headH) / 2, w - 32);
        ctx.restore();
        return { sol };
    }

    // Главная строка уравнения со степенями окисления сверху
    const eqBaselineY = headH + (showOx && !hideCoeffs ? 48 : 38);
    drawEquationLine(ctx, sol, w / 2, eqBaselineY, w - 36, {
        dark,
        hideCoeffs,
        showOxStates: showOx,
    });

    // Блок электронного баланса (ОВР — школьный формат с вертикальной чертой |)
    let curY = eqBaselineY + 26;
    if (showBal) {
        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(16, curY); ctx.lineTo(w - 16, curY); ctx.stroke();
        curY += 16;

        ctx.font = '800 11px "Inter", sans-serif';
        ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('ЭЛЕКТРОННЫЙ БАЛАНС:', 18, curY);
        curY += 16;

        const barX = Math.min(w - 190, Math.max(w * 0.52, 260));
        const rows = sol.balance.halfReactions;
        const rowH = 26;
        const barTop = curY - 6;
        const barBot = curY + rows.length * rowH - 8;

        // Вертикальная черта баланса |
        ctx.strokeStyle = dark ? '#818cf8' : '#4f46e5';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(barX, barTop); ctx.lineTo(barX, barBot); ctx.stroke();

        rows.forEach((hr, idx) => {
            const ry = curY + idx * rowH + 6;
            const isRed = hr.role === 'reduction';
            ctx.font = '700 14.5px "Inter", sans-serif';
            ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(hr.text, barX - 12, ry);

            // Множитель справа от черты |
            ctx.font = '800 15px "Inter", sans-serif';
            ctx.fillStyle = dark ? '#60a5fa' : '#2563eb';
            ctx.textAlign = 'left';
            ctx.fillText(String(hr.multiplier), barX + 12, ry);

            // Процесс (восстановление / окисление)
            ctx.font = '600 12px "Inter", sans-serif';
            ctx.fillStyle = isRed ? (dark ? '#fb7185' : '#dc2626') : (dark ? '#34d399' : '#059669');
            ctx.fillText(`(${hr.roleLabel})`, barX + 42, ry);
        });

        curY = barBot + 18;

        // Плашки Окислитель / Восстановитель
        const pillY = curY;
        const halfW = (w - 44) / 2;
        const drawRolePill = (px, title, val, bg, border, col) => {
            ctx.fillStyle = bg;
            ctx.strokeStyle = border;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(px, pillY, halfW, 34, 8);
            else ctx.rect(px, pillY, halfW, 34);
            ctx.fill();
            ctx.stroke();

            ctx.font = '800 10px "Inter", sans-serif';
            ctx.fillStyle = col;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(title, px + 9, pillY + 4);

            ctx.font = '700 12px "Inter", sans-serif';
            ctx.fillStyle = dark ? '#f1f5f9' : '#0f172a';
            ctx.fillText(val || '—', px + 9, pillY + 17, halfW - 16);
        };

        drawRolePill(
            16, 'ОКИСЛИТЕЛЬ (принимает e⁻)', sol.balance.oxidizer,
            dark ? 'rgba(239,68,68,0.14)' : 'rgba(239,68,68,0.07)',
            dark ? 'rgba(248,113,113,0.35)' : 'rgba(239,68,68,0.25)',
            dark ? '#fca5a5' : '#dc2626'
        );
        drawRolePill(
            28 + halfW, 'ВОССТАНОВИТЕЛЬ (отдаёт e⁻)', sol.balance.reducer,
            dark ? 'rgba(16,185,129,0.14)' : 'rgba(16,185,129,0.07)',
            dark ? 'rgba(52,211,153,0.35)' : 'rgba(16,185,129,0.25)',
            dark ? '#6ee7b7' : '#059669'
        );
        curY += 44;
    }

    // Строка молярных масс M (по желанию)
    if (showMass) {
        const massParts = [...sol.left, ...sol.right].map(sp => `M(${sp.display})=${sp.molarMass}`);
        ctx.font = '600 11px "Inter", sans-serif';
        ctx.fillStyle = dark ? '#94a3b8' : '#475569';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${massParts.join('  •  ')} г/моль`, w / 2, Math.min(h - 14, curY + 8), w - 28);
    }

    ctx.restore();
    return { sol };
}

export function drawChemReactionLayer(ctx, layer) {
    if (!layer || layer.type !== 'chemReaction') return;
    const x = layer.x || 0;
    const y = layer.y || 0;
    const w = layer.width || 680;
    const h = layer.height || 235;
    const dark = document.body && document.body.classList.contains('dark-theme');
    ctx.save();
    ctx.translate(x, y);
    drawChemReactionCard(ctx, layer, w, h, { theme: dark ? 'dark' : 'light', isEditor: false });
    ctx.restore();
}

// ============================================================================
// 2. СОЗДАНИЕ СЛОЯ НА ДОСКЕ + БЫСТРЫЕ ПЕРЕКЛЮЧАТЕЛИ НА ПЛАВАЮЩЕЙ ПАНЕЛИ
// ============================================================================
function serializeReactionData(data) {
    return {
        rawEquation: String(data.rawEquation || CHEM_REACTION_PRESETS[0].eq),
        showOxStates: data.showOxStates !== false,
        showBalance: data.showBalance !== false,
        hideCoeffs: !!data.hideCoeffs,
        showMolarMass: !!data.showMolarMass,
        transparentBg: !!data.transparentBg,
    };
}

export function createChemReactionLayer(data, center = { x: 420, y: 260 }) {
    const ser = serializeReactionData(data);
    const w = 680;
    const h = computeChemReactionCardHeight(ser);
    return {
        id: `chemReaction_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'chemReaction',
        x: Math.round(center.x - w / 2),
        y: Math.round(center.y - h / 2),
        width: w,
        height: h,
        ...ser,
        rotation: 0,
        pivot: { x: 0, y: 0 },
    };
}

export function addChemReactionToBoard(canvasState, data, center = null) {
    if (!canvasState) return null;
    const dpr = window.devicePixelRatio || 1;
    const vw = (canvasState.canvas?.width || window.innerWidth) / dpr;
    const vh = (canvasState.canvas?.height || window.innerHeight) / dpr;
    const c = center || {
        x: (vw / 2 - (canvasState.panX || 0)) / (canvasState.zoom || 1),
        y: (vh / 2 - (canvasState.panY || 0)) / (canvasState.zoom || 1),
    };
    const layer = createChemReactionLayer(data, c);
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

export function toggleChemReactionBoardProp(canvasState, layer, prop) {
    if (!canvasState || !layer || layer.type !== 'chemReaction') return;
    const before = cloneLayersForAction([layer]);
    layer[prop] = !layer[prop];
    layer.height = computeChemReactionCardHeight(layer);
    if (canvasState.layerBBoxCache) canvasState.layerBBoxCache.delete(layer.id);
    if (canvasState.tileManager) canvasState.tileManager.clear();
    if (canvasState.saveState) {
        canvasState.saveState({ type: 'update', before, after: cloneLayersForAction([layer]) });
    }
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
}

// ============================================================================
// 3. МОДАЛЬНЫЙ РЕДАКТОР УРАВНИВАТЕЛЯ РЕАКЦИЙ И ЭЛЕКТРОННОГО БАЛАНСА (ОВР)
// ============================================================================
let activeReactionOverlay = null;

export function openChemReactionEditor(canvasState, existingLayer = null, center = null) {
    if (activeReactionOverlay) activeReactionOverlay.remove();

    const data = existingLayer
        ? serializeReactionData(existingLayer)
        : {
            rawEquation: CHEM_REACTION_PRESETS[0].eq,
            showOxStates: true,
            showBalance: true,
            hideCoeffs: false,
            showMolarMass: false,
            transparentBg: false,
        };

    const overlay = document.createElement('div');
    overlay.className = 'lt-tpl-overlay';
    overlay.innerHTML = `
        <div class="lt-phys-modal lt-chem-react-modal">
            <div class="lt-tpl-head">
                <div class="lt-float-title" style="font-size:15.5px;">
                    <img src="icons_bord/icon-chem-balance.png" alt="Уравниватель" style="width:24px;height:24px;">
                    <span>Уравниватель реакций и электронный баланс (ОВР)</span>
                </div>
                <button type="button" class="lt-head-btn" data-act="close" title="Закрыть (Esc)">&times;</button>
            </div>

            <div class="lt-chem-react-body">
                <div class="lt-chem-input-row">
                    <input type="text" class="lt-chem-eq-input" data-el="eqInput" value="${esc(data.rawEquation)}" placeholder="Например: KMnO4 + KI + H2SO4 -> MnSO4 + I2 + K2SO4 + H2O" spellcheck="false" autocomplete="off">
                    <button type="button" class="lt-btn-sec" data-act="clear" title="Очистить">Очистить</button>
                </div>

                <div class="lt-chem-quick-strip">
                    <span class="lt-muted-hint" style="font-size:11px;font-weight:700;">Быстрый ввод:</span>
                    ${QUICK_CHIPS.map(ch => `<button type="button" class="lt-chip" data-ins="${esc(ch)}">${esc(ch.replace(/(\d)/g, d => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]))}</button>`).join('')}
                </div>

                <div class="lt-chem-presets-row">
                    <span class="lt-muted-hint" style="font-size:11px;font-weight:700;">Классика ОГЭ/ЕГЭ:</span>
                    <div class="lt-chem-presets-scroll">
                        ${CHEM_REACTION_PRESETS.map(p => `<button type="button" class="lt-chip lt-chem-preset-btn" data-preset="${p.id}" title="${esc(p.eq)}">${esc(p.name)}</button>`).join('')}
                    </div>
                </div>

                <div class="lt-chem-preview-wrap" data-el="previewWrap">
                    <canvas data-el="canvas" class="lt-chem-preview-canvas"></canvas>
                </div>

                <div class="lt-chem-opts-bar">
                    <label class="lt-plan-chk"><input type="checkbox" data-opt="showOxStates" ${data.showOxStates ? 'checked' : ''}> Степени окисления</label>
                    <label class="lt-plan-chk"><input type="checkbox" data-opt="showBalance" ${data.showBalance ? 'checked' : ''}> Электронный баланс (ОВР)</label>
                    <label class="lt-plan-chk"><input type="checkbox" data-opt="hideCoeffs" ${data.hideCoeffs ? 'checked' : ''}> Режим задания (скрыть коэффициенты)</label>
                    <label class="lt-plan-chk"><input type="checkbox" data-opt="showMolarMass" ${data.showMolarMass ? 'checked' : ''}> Молярные массы M</label>
                    <label class="lt-plan-chk"><input type="checkbox" data-opt="transparentBg" ${data.transparentBg ? 'checked' : ''}> Прозрачный фон</label>
                </div>
            </div>

            <div class="lt-graph-footer">
                <span class="lt-muted-hint" data-el="statusInfo"></span>
                <div style="display:flex;gap:8px;">
                    <button type="button" class="lt-btn-sec" data-act="close">Отмена</button>
                    <button type="button" class="lt-btn-primary" data-act="save">${existingLayer ? 'Сохранить изменения' : 'Добавить на доску'}</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    activeReactionOverlay = overlay;

    const eqInput = overlay.querySelector('[data-el="eqInput"]');
    const canvas = overlay.querySelector('[data-el="canvas"]');
    const ctx = canvas.getContext('2d');
    const statusInfo = overlay.querySelector('[data-el="statusInfo"]');
    const saveBtn = overlay.querySelector('[data-act="save"]');

    const renderPreview = () => {
        const w = 720;
        const h = Math.max(150, computeChemReactionCardHeight(data));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const dark = document.body && document.body.classList.contains('dark-theme');
        const { sol } = drawChemReactionCard(ctx, data, w, h, { theme: dark ? 'dark' : 'light', isEditor: true });
        if (sol.ok) {
            statusInfo.textContent = `${sol.balancedText}   •   Σ коэфф. = ${sol.sumCoeffs}`;
            statusInfo.style.color = '';
            saveBtn.disabled = false;
        } else {
            statusInfo.textContent = sol.error;
            statusInfo.style.color = '#dc2626';
            saveBtn.disabled = true;
        }
    };

    eqInput.addEventListener('input', () => {
        data.rawEquation = eqInput.value;
        renderPreview();
    });

    overlay.querySelector('[data-act="clear"]').addEventListener('click', () => {
        eqInput.value = '';
        data.rawEquation = '';
        eqInput.focus();
        renderPreview();
    });

    overlay.querySelectorAll('[data-ins]').forEach(btn => btn.addEventListener('click', () => {
        const tok = btn.dataset.ins;
        const start = eqInput.selectionStart ?? eqInput.value.length;
        const end = eqInput.selectionEnd ?? eqInput.value.length;
        const needsSpaceBefore = start > 0 && eqInput.value[start - 1] !== ' ';
        const insert = `${needsSpaceBefore ? ' ' : ''}${tok} `;
        eqInput.value = eqInput.value.slice(0, start) + insert + eqInput.value.slice(end);
        const pos = start + insert.length;
        eqInput.setSelectionRange(pos, pos);
        eqInput.focus();
        data.rawEquation = eqInput.value;
        renderPreview();
    }));

    overlay.querySelectorAll('[data-preset]').forEach(btn => btn.addEventListener('click', () => {
        const pr = CHEM_REACTION_PRESETS.find(p => p.id === btn.dataset.preset);
        if (!pr) return;
        eqInput.value = pr.eq;
        data.rawEquation = pr.eq;
        renderPreview();
    }));

    overlay.querySelectorAll('[data-opt]').forEach(chk => chk.addEventListener('change', () => {
        data[chk.dataset.opt] = chk.checked;
        renderPreview();
    }));

    const closeModal = () => {
        window.removeEventListener('keydown', onKey);
        overlay.remove();
        activeReactionOverlay = null;
    };
    const onKey = (e) => {
        if (e.key === 'Escape') closeModal();
        else if (e.key === 'Enter' && document.activeElement === eqInput && !saveBtn.disabled) {
            e.preventDefault();
            saveBtn.click();
        }
    };
    window.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
    overlay.querySelectorAll('[data-act="close"]').forEach(b => b.addEventListener('click', closeModal));

    saveBtn.addEventListener('click', () => {
        const saved = serializeReactionData(data);
        if (existingLayer) {
            const before = cloneLayersForAction([existingLayer]);
            Object.assign(existingLayer, saved);
            existingLayer.height = computeChemReactionCardHeight(existingLayer);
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
            addChemReactionToBoard(canvasState, saved, center);
        }
        closeModal();
    });

    renderPreview();
}
