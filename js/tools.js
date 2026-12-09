import { snapToGrid } from './utils.js?v=1.4.19';
import * as hitTest from './hitTest.js?v=1.4.19';

export function handleBrush(state, pos, e) {
    const pressure = e.pressure > 0 ? e.pressure : 0.5;
    state.layers[state.layers.length - 1].points.push({ ...pos, pressure });
}

export function handleShapeDrawing(ctx, state, pos, event) {
    const { zoom, panX, panY } = state;
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(panX, panY);
    ctx.scale(zoom, zoom);
    const isDarkMode = document.body.classList.contains('dark-theme');
    ctx.strokeStyle = isDarkMode ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = 1.5 / zoom;
    ctx.setLineDash([5 / zoom, 5 / zoom]);

    const shouldSnap = (state.snappingMode === 'manual' && event.altKey) || (state.snappingMode === 'auto' && !event.altKey);

    if (state.currentAction === 'drawingCurve' && state.tempLayer) {
        const nodes = state.tempLayer.nodes;

        // 1. Отрисовка уже созданных сегментов кривой
        ctx.setLineDash([]);
        ctx.strokeStyle = state.tempLayer.color;
        ctx.lineWidth = state.tempLayer.lineWidth;
        if (nodes.length > 1) {
            ctx.beginPath();
            ctx.moveTo(nodes[0].p.x, nodes[0].p.y);
            for (let i = 1; i < nodes.length; i++) {
                const prevNode = nodes[i - 1];
                const currNode = nodes[i];
                ctx.bezierCurveTo(prevNode.h1.x, prevNode.h1.y, currNode.h2.x, currNode.h2.y, currNode.p.x, currNode.p.y);
            }
            ctx.stroke();
        }

        // 2. Отрисовка маркеров для текущего (последнего) узла
        const currentNode = nodes[nodes.length - 1];
        ctx.strokeStyle = '#888';
        ctx.lineWidth = 1 / zoom;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(currentNode.h2.x, currentNode.h2.y);
        ctx.lineTo(currentNode.p.x, currentNode.p.y);
        ctx.lineTo(currentNode.h1.x, currentNode.h1.y);
        ctx.stroke();

        // Рисуем кружки-маркеры
        ctx.fillStyle = '#007AFF';
        ctx.beginPath(); ctx.arc(currentNode.h1.x, currentNode.h1.y, 4 / zoom, 0, 2 * Math.PI); ctx.fill();
        ctx.beginPath(); ctx.arc(currentNode.h2.x, currentNode.h2.y, 4 / zoom, 0, 2 * Math.PI); ctx.fill();

        // 3. Если мы не перетаскиваем маркер, рисуем предпросмотр следующего сегмента
        if (!state.isDrawing) {
            const lastNode = nodes[nodes.length - 1];
            // Предсказываем положение второго маркера для плавности
            const previewH2 = { x: 2 * lastNode.p.x - lastNode.h1.x, y: 2 * lastNode.p.y - lastNode.h1.y };

            ctx.strokeStyle = isDarkMode ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)';
            ctx.lineWidth = 1.5 / zoom;
            ctx.setLineDash([5 / zoom, 5 / zoom]);

            ctx.beginPath();
            ctx.moveTo(lastNode.p.x, lastNode.p.y);
            ctx.bezierCurveTo(lastNode.h1.x, lastNode.h1.y, previewH2.x, previewH2.y, pos.x, pos.y);
            ctx.stroke();
        }

        ctx.restore();
        return;
    }

    if (state.currentAction && state.currentAction.startsWith('drawing')) {
        let previewPos = pos;
        if (shouldSnap) {
            const SNAP_THRESHOLD = 10 / state.zoom;
            const snappedX = snapToGrid(pos.x);
            const snappedY = snapToGrid(pos.y);
            const finalX = (Math.abs(snappedX - pos.x) < SNAP_THRESHOLD) ? snappedX : pos.x;
            const finalY = (Math.abs(snappedY - pos.y) < SNAP_THRESHOLD) ? snappedY : pos.y;
            previewPos = { x: finalX, y: finalY };
        }

        if (state.tempLayer) {
            if (state.currentAction === 'drawingParallelogramSlant') { const tempLayer = state.tempLayer; const slant = previewPos.x - (tempLayer.x + tempLayer.width / 2); ctx.beginPath(); ctx.moveTo(tempLayer.x, tempLayer.y + tempLayer.height); ctx.lineTo(tempLayer.x + tempLayer.width, tempLayer.y + tempLayer.height); ctx.lineTo(tempLayer.x + tempLayer.width + slant, tempLayer.y); ctx.lineTo(tempLayer.x + slant, tempLayer.y); ctx.closePath(); if (state.activeFillColor && state.activeFillColor !== 'transparent') { ctx.fillStyle = state.activeFillColor; ctx.fill(); } ctx.stroke(); }
            else if (state.currentAction === 'drawingTriangleApex') { const tempLayer = state.tempLayer; ctx.beginPath(); ctx.moveTo(tempLayer.p1.x, tempLayer.p1.y); ctx.lineTo(tempLayer.p2.x, tempLayer.p2.y); ctx.lineTo(previewPos.x, previewPos.y); ctx.closePath(); if (state.activeFillColor && state.activeFillColor !== 'transparent') { ctx.fillStyle = state.activeFillColor; ctx.fill(); } ctx.stroke(); }
            else if (state.currentAction === 'drawingParallelepipedDepth') {
                const tempLayer = state.tempLayer;
                const depth = { x: previewPos.x - (tempLayer.x + tempLayer.width), y: previewPos.y - tempLayer.y };
                const p = [{ x: tempLayer.x, y: tempLayer.y }, { x: tempLayer.x + tempLayer.width, y: tempLayer.y }, { x: tempLayer.x + tempLayer.width, y: tempLayer.y + tempLayer.height }, { x: tempLayer.x, y: tempLayer.y + tempLayer.height }, { x: tempLayer.x + depth.x, y: tempLayer.y + depth.y }, { x: tempLayer.x + tempLayer.width + depth.x, y: tempLayer.y + depth.y }, { x: tempLayer.x + tempLayer.width + depth.x, y: tempLayer.y + tempLayer.height + depth.y }, { x: tempLayer.x + depth.x, y: tempLayer.y + tempLayer.height + depth.y }];
                const hiddenLineDash = [tempLayer.lineWidth * 2, tempLayer.lineWidth * 2];
                ctx.save();
                ctx.setLineDash([]);
                ctx.beginPath();
                ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[1].x, p[1].y); ctx.lineTo(p[2].x, p[2].y); ctx.lineTo(p[3].x, p[3].y); ctx.closePath();
                ctx.moveTo(p[1].x, p[1].y); ctx.lineTo(p[5].x, p[5].y); ctx.lineTo(p[6].x, p[6].y); ctx.lineTo(p[2].x, p[2].y);
                ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[4].x, p[4].y); ctx.lineTo(p[5].x, p[5].y);
                ctx.stroke();
                ctx.setLineDash(hiddenLineDash);
                ctx.beginPath();
                ctx.moveTo(p[3].x, p[3].y); ctx.lineTo(p[7].x, p[7].y); ctx.lineTo(p[4].x, p[4].y);
                ctx.moveTo(p[6].x, p[6].y); ctx.lineTo(p[7].x, p[7].y);
                ctx.stroke();
                ctx.restore();
            }
            else if (state.currentAction === 'drawingPyramidApex' || state.currentAction === 'drawingTruncatedPyramidApex') { const { base } = state.tempLayer; const p = [base.p1, base.p2, base.p3, base.p4]; ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[1].x, p[1].y); ctx.lineTo(p[2].x, p[2].y); ctx.lineTo(p[3].x, p[3].y); ctx.closePath(); ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(previewPos.x, previewPos.y); ctx.moveTo(p[1].x, p[1].y); ctx.lineTo(previewPos.x, previewPos.y); ctx.moveTo(p[2].x, p[2].y); ctx.lineTo(previewPos.x, previewPos.y); ctx.moveTo(p[3].x, p[3].y); ctx.lineTo(previewPos.x, previewPos.y); ctx.stroke(); }
            else if (state.currentAction === 'drawingTruncatedPyramidTop') {
                const { base, apex } = state.tempLayer;
                const totalHeight = Math.abs(apex.y - base.p1.y);
                const cutHeight = Math.abs(previewPos.y - base.p1.y);
                const ratio = Math.max(0.05, Math.min(0.95, cutHeight / totalHeight));

                const interpolate = (p1, p2) => ({ x: p1.x + (p2.x - p1.x) * ratio, y: p1.y + (p2.y - p1.y) * ratio });
                const t = [interpolate(base.p1, apex), interpolate(base.p2, apex), interpolate(base.p3, apex), interpolate(base.p4, apex)];
                const b = [base.p1, base.p2, base.p3, base.p4];

                ctx.save();
                ctx.setLineDash([5 / state.zoom, 5 / state.zoom]);
                ctx.beginPath();
                ctx.moveTo(b[3].x, b[3].y); ctx.lineTo(b[0].x, b[0].y);
                ctx.moveTo(b[3].x, b[3].y); ctx.lineTo(b[2].x, b[2].y);
                ctx.moveTo(b[3].x, b[3].y); ctx.lineTo(t[3].x, t[3].y);
                ctx.stroke();

                ctx.setLineDash([]);
                ctx.beginPath();
                ctx.moveTo(b[0].x, b[0].y); ctx.lineTo(b[1].x, b[1].y);
                ctx.moveTo(b[1].x, b[1].y); ctx.lineTo(b[2].x, b[2].y);
                ctx.moveTo(t[0].x, t[0].y); ctx.lineTo(t[1].x, t[1].y);
                ctx.moveTo(t[1].x, t[1].y); ctx.lineTo(t[2].x, t[2].y);
                ctx.moveTo(t[2].x, t[2].y); ctx.lineTo(t[3].x, t[3].y);
                ctx.moveTo(t[3].x, t[3].y); ctx.lineTo(t[0].x, t[0].y);
                ctx.moveTo(b[0].x, b[0].y); ctx.lineTo(t[0].x, t[0].y);
                ctx.moveTo(b[1].x, b[1].y); ctx.lineTo(t[1].x, t[1].y);
                ctx.moveTo(b[2].x, b[2].y); ctx.lineTo(t[2].x, t[2].y);
                ctx.stroke();
                ctx.restore();
            }
            else if (state.currentAction === 'drawingTrapezoidP3') { const { p1, p2 } = state.tempLayer; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(previewPos.x, previewPos.y); ctx.stroke(); }
            else if (state.currentAction === 'drawingTrapezoidP4') { const { p1, p2, p3 } = state.tempLayer; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(previewPos.x, previewPos.y); ctx.closePath(); if (state.activeFillColor && state.activeFillColor !== 'transparent') { ctx.fillStyle = state.activeFillColor; ctx.fill(); } ctx.stroke(); }
            else if (state.currentAction === 'drawingFrustum') { const { cx, baseY, rx1, ry1 } = state.tempLayer; const rx2 = Math.abs(previewPos.x - cx); const ry2 = rx2 * 0.3; ctx.beginPath(); ctx.moveTo(cx - rx1, baseY); ctx.lineTo(cx - rx2, previewPos.y); ctx.moveTo(cx + rx1, baseY); ctx.lineTo(cx + rx2, previewPos.y); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx, baseY, rx1, ry1, 0, 0, 2 * Math.PI); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx, previewPos.y, rx2, ry2, 0, 0, 2 * Math.PI); ctx.stroke(); }
            else if (state.currentAction === 'drawingTruncatedSphere') {
                const { cx, cy, rx, ry } = state.tempLayer;
                const cutY = Math.max(cy - ry, Math.min(cy + ry, previewPos.y));
                const h = Math.abs(cutY - cy);

                const ratioY = h / ry;
                const cutRx = rx * Math.sqrt(1 - ratioY * ratioY);
                const cutRy = cutRx * 0.3;

                const angle = Math.asin((cutY - cy) / ry);

                ctx.beginPath();
                ctx.ellipse(cx, cy, rx, ry, 0, angle, Math.PI - angle);
                ctx.stroke();

                ctx.beginPath();
                ctx.ellipse(cx, cutY, cutRx, cutRy, 0, 0, 2 * Math.PI);
                ctx.stroke();
            }
        }
    }
    else if (state.isDrawing) {
        let start = { ...state.startPos };
        let end = pos;

        if (shouldSnap) {
            const SNAP_THRESHOLD = 10 / state.zoom;

            const snappedStartX = snapToGrid(state.startPos.x);
            const snappedStartY = snapToGrid(state.startPos.y);
            start.x = (Math.abs(snappedStartX - state.startPos.x) < SNAP_THRESHOLD) ? snappedStartX : state.startPos.x;
            start.y = (Math.abs(snappedStartY - state.startPos.y) < SNAP_THRESHOLD) ? snappedStartY : state.startPos.y;

            const snappedEndX = snapToGrid(pos.x);
            const snappedEndY = snapToGrid(pos.y);
            end.x = (Math.abs(snappedEndX - pos.x) < SNAP_THRESHOLD) ? snappedEndX : pos.x;
            end.y = (Math.abs(snappedEndY - pos.y) < SNAP_THRESHOLD) ? snappedEndY : pos.y;
        }

        if ((state.activeTool === 'line' || state.activeTool === 'arrow') && event.shiftKey) {
            const dx = end.x - start.x;
            const dy = end.y - start.y;
            const len = Math.hypot(dx, dy);
            if (len > 0) {
                const snapAngle = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
                end.x = start.x + len * Math.cos(snapAngle);
                end.y = start.y + len * Math.sin(snapAngle);
            }
        }

        if (state.activeTool === 'rect') {
            ctx.beginPath();
            ctx.rect(start.x, start.y, end.x - start.x, end.y - start.y);
            if (state.activeFillColor && state.activeFillColor !== 'transparent') {
                ctx.fillStyle = state.activeFillColor;
                ctx.fill();
            }
            ctx.stroke();
        }
        else if (['text', 'parallelogram', 'cone', 'parallelepiped', 'frustum'].includes(state.activeTool)) {
            // Note: drawingParallelogramSlant handles true parallelogram, this is just a rect preview
            ctx.beginPath();
            if (state.activeTool === 'parallelogram') {
                ctx.rect(start.x, start.y, end.x - start.x, end.y - start.y);
                if (state.activeFillColor && state.activeFillColor !== 'transparent') {
                    ctx.fillStyle = state.activeFillColor;
                    ctx.fill();
                }
                ctx.stroke();
            } else {
                ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
            }
        }
        else if (state.activeTool === 'pyramid' || state.activeTool === 'truncated-pyramid') {
            const width = Math.abs(end.x - start.x);
            const height = Math.abs(end.y - start.y);
            const x = Math.min(start.x, end.x);
            const y = Math.min(start.y, end.y);

            // Draw perspective base matching pointerHandlers logic
            ctx.beginPath();
            ctx.moveTo(x, y + height);
            ctx.lineTo(x + width, y + height);
            ctx.lineTo(x + width + width * 0.3, y + height - height * 0.3);
            ctx.lineTo(x + width * 0.3, y + height - height * 0.3);
            ctx.closePath();
            ctx.stroke();
        }
        else if (state.activeTool === 'rhombus') {
            const x = Math.min(end.x, start.x);
            const y = Math.min(end.y, start.y);
            const width = Math.abs(end.x - start.x);
            const height = Math.abs(end.y - start.y);
            const p1 = { x: x + width / 2, y: y };
            const p2 = { x: x + width, y: y + height / 2 };
            const p3 = { x: x + width / 2, y: y + height };
            const p4 = { x: x, y: y + height / 2 };
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.lineTo(p3.x, p3.y);
            ctx.lineTo(p4.x, p4.y);
            ctx.closePath();
            if (state.activeFillColor && state.activeFillColor !== 'transparent') {
                ctx.fillStyle = state.activeFillColor;
                ctx.fill();
            }
            ctx.stroke();
        }
        else if (['triangle', 'trapezoid'].includes(state.activeTool)) {
            // Note: complex multi-step tools might draw lines during initial phases
            ctx.beginPath();
            ctx.moveTo(start.x, start.y);
            ctx.lineTo(end.x, end.y);
            ctx.stroke(); // Initial phase is just a line, fill comes later in specific handlers
        }
        else if (state.activeTool === 'line' || state.activeTool === 'arrow') {
            ctx.beginPath();
            ctx.moveTo(start.x, start.y);
            ctx.lineTo(end.x, end.y);
            ctx.stroke();
            if (state.activeTool === 'arrow') {
                const len = Math.hypot(end.x - start.x, end.y - start.y);
                if (len > 4) {
                    const angle = Math.atan2(end.y - start.y, end.x - start.x);
                    const lw = Math.max(1, Number(state.activeLineWidth) || 2);
                    const barbLength = Math.min(len * 0.48, 8 + lw * 3.2);
                    const barbAngle = 28 * Math.PI / 180;
                    ctx.save();
                    ctx.setLineDash([]);
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                    ctx.beginPath();
                    ctx.moveTo(end.x - barbLength * Math.cos(angle - barbAngle), end.y - barbLength * Math.sin(angle - barbAngle));
                    ctx.lineTo(end.x, end.y);
                    ctx.lineTo(end.x - barbLength * Math.cos(angle + barbAngle), end.y - barbLength * Math.sin(angle + barbAngle));
                    ctx.stroke();
                    ctx.restore();
                }
            }
        }
        else if (state.activeTool === 'ellipse' || state.activeTool === 'sphere' || state.activeTool === 'truncated-sphere') {
            const rx = Math.abs(end.x - start.x) / 2;
            const ry = event.shiftKey ? rx : Math.abs(end.y - start.y) / 2;
            const cx = start.x + (end.x - start.x) / 2;
            const cy = start.y + (end.y - start.y) / 2;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
            if (state.activeTool === 'ellipse' && state.activeFillColor && state.activeFillColor !== 'transparent') {
                ctx.fillStyle = state.activeFillColor;
                ctx.fill();
            }
            ctx.stroke();
        }
    }

    ctx.restore();
}