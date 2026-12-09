// --- START OF FILE js/lessonTimer.js ---
// Плавающий таймер / секундомер урока: перетаскивается, сворачивается в мини-плашку,
// прогресс-бар, ручной ввод времени и многотактный мелодичный будильник на Web Audio.

let timerEl = null;
let intervalId = null;
let sharedAudioCtx = null;

export const ALARM_SOUNDS = [
    { id: 'chime',   name: 'Колокольчик',     repeats: 4, gapMs: 1350 },
    { id: 'school',  name: 'Школьный звонок', repeats: 3, gapMs: 1250 },
    { id: 'marimba', name: 'Маримба',         repeats: 4, gapMs: 1300 },
    { id: 'radar',   name: 'Бодрый сигнал',   repeats: 5, gapMs: 1050 },
];

const SOUND_STORAGE_KEY = 'lessonTimerAlarmSound_v1';

function getAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
        sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
}

// Проигрывает один музыкальный такт (удар/серию) выбранной мелодии
function playAlarmPhrase(soundId, activeNodes) {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.02;

    const playTone = (freq, startOffset, dur, { type = 'sine', peak = 0.2, overtone = 0 } = {}) => {
        const t0 = now + startOffset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);

        gain.gain.setValueAtTime(0.0008, t0);
        gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
        activeNodes.push(osc);

        if (overtone > 0) {
            const osc2 = ctx.createOscillator();
            const g2 = ctx.createGain();
            osc2.type = 'triangle';
            osc2.frequency.setValueAtTime(freq * overtone, t0);
            g2.gain.setValueAtTime(0.0005, t0);
            g2.gain.exponentialRampToValueAtTime(peak * 0.32, t0 + 0.014);
            g2.gain.exponentialRampToValueAtTime(0.0005, t0 + dur * 0.65);
            osc2.connect(g2);
            g2.connect(ctx.destination);
            osc2.start(t0);
            osc2.stop(t0 + dur * 0.7);
            activeNodes.push(osc2);
        }
    };

    if (soundId === 'school') {
        // Классический школьный звонок: быстрая переливчатая трель двух металлических гармоник
        for (let i = 0; i < 9; i++) {
            const off = i * 0.085;
            playTone(1046.5, off, 0.14, { type: 'triangle', peak: 0.18, overtone: 2.756 });
            playTone(1318.5, off + 0.035, 0.14, { type: 'sine', peak: 0.13 });
        }
    } else if (soundId === 'marimba') {
        // Тёплый восходящий мажорный перебор
        const seq = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
        seq.forEach((f, idx) => {
            playTone(f, idx * 0.13, 0.42, { type: 'sine', peak: 0.22, overtone: 2 });
        });
    } else if (soundId === 'radar') {
        // Энергичный тройной будильник «бип-бип-бип»
        [0, 0.16, 0.32].forEach((off, idx) => {
            const f = idx === 2 ? 1174.66 : 880;
            playTone(f, off, 0.13, { type: 'triangle', peak: 0.22 });
        });
    } else {
        // 'chime' — хрустальный многоударный колокольчик (D5 -> F#5 -> A5 -> D6)
        const notes = [
            { f: 587.33, t: 0.00, d: 0.72 },
            { f: 739.99, t: 0.16, d: 0.72 },
            { f: 880.00, t: 0.32, d: 0.80 },
            { f: 1174.66, t: 0.50, d: 0.95 },
        ];
        notes.forEach(n => playTone(n.f, n.t, n.d, { type: 'sine', peak: 0.2, overtone: 2 }));
    }
}

function formatSec(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

function makeDraggable(widget, handle) {
    let drag = null;
    handle.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        e.preventDefault();
        handle.setPointerCapture(e.pointerId);
        const rect = widget.getBoundingClientRect();
        drag = { sx: e.clientX, sy: e.clientY, left: rect.left, top: rect.top };
    });
    handle.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        const w = widget.offsetWidth;
        const h = widget.offsetHeight;
        const left = Math.max(8, Math.min(window.innerWidth - w - 8, drag.left + dx));
        const top = Math.max(8, Math.min(window.innerHeight - h - 8, drag.top + dy));
        widget.style.left = `${Math.round(left)}px`;
        widget.style.top = `${Math.round(top)}px`;
        widget.style.right = 'auto';
        widget.style.bottom = 'auto';
    });
    const end = () => { drag = null; };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
}

export function openLessonTimer() {
    if (timerEl) {
        timerEl.classList.remove('minimized');
        const body = timerEl.querySelector('.lt-timer-body');
        if (body) body.style.display = '';
        return;
    }

    let mode = 'countdown'; // 'countdown' | 'stopwatch'
    let durationSec = 300;  // 5:00 по умолчанию
    let remainingSec = 300;
    let elapsedSec = 0;
    let running = false;
    let soundOn = true;
    let minimized = false;
    let doneFlag = false;
    let ringing = false;
    let selectedSoundId = localStorage.getItem(SOUND_STORAGE_KEY) || 'chime';
    if (!ALARM_SOUNDS.some(s => s.id === selectedSoundId)) selectedSoundId = 'chime';

    let alarmTimers = [];
    let activeOscs = [];

    function stopAlarm() {
        alarmTimers.forEach(id => clearTimeout(id));
        alarmTimers = [];
        activeOscs.forEach(osc => { try { osc.stop(); } catch (_) {} });
        activeOscs = [];
        ringing = false;
    }

    function startAlarmSequence(isPreview = false) {
        stopAlarm();
        const meta = ALARM_SOUNDS.find(s => s.id === selectedSoundId) || ALARM_SOUNDS[0];
        if (isPreview) {
            playAlarmPhrase(meta.id, activeOscs);
            return;
        }
        ringing = true;
        const totalRepeats = meta.repeats || 4;
        for (let i = 0; i < totalRepeats; i++) {
            const tid = setTimeout(() => {
                if (!ringing) return;
                playAlarmPhrase(meta.id, activeOscs);
            }, i * meta.gapMs);
            alarmTimers.push(tid);
        }
        const endTid = setTimeout(() => {
            ringing = false;
            sync();
        }, totalRepeats * meta.gapMs + 900);
        alarmTimers.push(endTid);
    }

    const widget = document.createElement('div');
    widget.className = 'lt-float-widget lt-timer-widget';
    widget.style.top = '72px';
    widget.style.right = '20px';

    const curSoundName = () => (ALARM_SOUNDS.find(s => s.id === selectedSoundId) || ALARM_SOUNDS[0]).name;

    widget.innerHTML = `
        <div class="lt-float-head">
            <div class="lt-float-title">
                <img src="icons_bord/icon-timer.png" alt="Таймер">
                <span data-el="headTitle">Таймер</span>
            </div>
            <div class="lt-float-actions">
                <button type="button" class="lt-head-btn" data-act="sound" title="Включить / выключить звук будильника">🔔</button>
                <button type="button" class="lt-head-btn" data-act="min" title="Свернуть / развернуть">−</button>
                <button type="button" class="lt-head-btn" data-act="close" title="Закрыть">&times;</button>
            </div>
        </div>
        <div class="lt-timer-body">
            <div class="lt-timer-tabs">
                <button type="button" class="lt-timer-tab active" data-mode="countdown">Таймер</button>
                <button type="button" class="lt-timer-tab" data-mode="stopwatch">Секундомер</button>
            </div>
            <div class="lt-timer-display" data-el="display" title="Нажмите, чтобы ввести своё время">05:00</div>
            <div class="lt-timer-custom" data-el="customBox" style="display:none;">
                <input type="number" class="lt-timer-num" data-el="inMin" min="0" max="180" value="5" aria-label="Минуты">
                <span>:</span>
                <input type="number" class="lt-timer-num" data-el="inSec" min="0" max="59" value="0" aria-label="Секунды">
                <button type="button" class="lt-mini-btn active" data-act="apply-custom">OK</button>
            </div>
            <div class="lt-timer-progress" data-el="progressWrap">
                <div class="lt-timer-progress-bar" data-el="progressBar"></div>
            </div>
            <button type="button" class="lt-alarm-stop-btn" data-act="stop-alarm" style="display:none;">
                🔔 Время вышло — Остановить
            </button>
            <div class="lt-timer-presets" data-el="presets">
                <button type="button" class="lt-chip" data-sec="30">30 с</button>
                <button type="button" class="lt-chip" data-min="1">1 м</button>
                <button type="button" class="lt-chip" data-min="3">3 м</button>
                <button type="button" class="lt-chip" data-min="5">5 м</button>
                <button type="button" class="lt-chip" data-min="10">10 м</button>
                <button type="button" class="lt-chip" data-add="60">+1 м</button>
            </div>
            <div class="lt-timer-sound-row" data-el="soundRow">
                <div class="lt-dd" id="ltAlarmSoundDd">
                    <button type="button" class="lt-dd-btn lt-sound-dd-btn" title="Мелодия будильника">
                        <span data-el="soundName">♪ ${curSoundName()}</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <div class="lt-dd-menu">
                        ${ALARM_SOUNDS.map(s => `
                            <button type="button" class="lt-dd-opt ${s.id === selectedSoundId ? 'is-selected' : ''}" data-sound="${s.id}">
                                <span>${s.name}</span>
                                <span class="lt-dd-sub">${s.repeats}×</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
                <button type="button" class="lt-mini-btn" data-act="test-sound" title="Прослушать мелодию">▶ Тест</button>
            </div>
            <div class="lt-timer-controls">
                <button type="button" class="lt-btn-primary" data-act="toggle">Старт</button>
                <button type="button" class="lt-btn-sec" data-act="reset">Сброс</button>
            </div>
        </div>
    `;

    document.body.appendChild(widget);
    timerEl = widget;

    const head = widget.querySelector('.lt-float-head');
    const headTitle = widget.querySelector('[data-el="headTitle"]');
    const body = widget.querySelector('.lt-timer-body');
    const display = widget.querySelector('[data-el="display"]');
    const customBox = widget.querySelector('[data-el="customBox"]');
    const inMin = widget.querySelector('[data-el="inMin"]');
    const inSec = widget.querySelector('[data-el="inSec"]');
    const progressWrap = widget.querySelector('[data-el="progressWrap"]');
    const progressBar = widget.querySelector('[data-el="progressBar"]');
    const stopAlarmBtn = widget.querySelector('[data-act="stop-alarm"]');
    const presetsEl = widget.querySelector('[data-el="presets"]');
    const soundRow = widget.querySelector('[data-el="soundRow"]');
    const soundDd = widget.querySelector('#ltAlarmSoundDd');
    const soundNameEl = widget.querySelector('[data-el="soundName"]');
    const toggleBtn = widget.querySelector('[data-act="toggle"]');
    const soundBtn = widget.querySelector('[data-act="sound"]');

    makeDraggable(widget, head);
    ['pointerdown', 'mousedown', 'wheel'].forEach(ev => {
        widget.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev !== 'wheel' });
    });

    function sync() {
        const val = mode === 'countdown' ? remainingSec : elapsedSec;
        const formatted = formatSec(val);
        display.textContent = formatted;
        display.classList.toggle('is-done', doneFlag);
        widget.classList.toggle('is-ringing', ringing || doneFlag);
        stopAlarmBtn.style.display = (ringing || doneFlag) ? 'flex' : 'none';
        stopAlarmBtn.textContent = ringing ? '🔔 Звенит — Остановить' : '✓ Время вышло (сбросить)';

        headTitle.textContent = minimized
            ? (doneFlag ? `🔔 ${formatted}` : formatted)
            : (mode === 'countdown' ? 'Таймер' : 'Секундомер');

        presetsEl.style.display = mode === 'countdown' ? 'flex' : 'none';
        progressWrap.style.display = mode === 'countdown' ? 'block' : 'none';
        soundRow.style.display = mode === 'countdown' ? 'flex' : 'none';

        if (mode === 'countdown') {
            const ratio = durationSec > 0 ? Math.max(0, Math.min(1, remainingSec / durationSec)) : 0;
            progressBar.style.width = `${(ratio * 100).toFixed(1)}%`;
            progressBar.classList.toggle('is-low', ratio <= 0.18 && !doneFlag);
            progressBar.classList.toggle('is-done', doneFlag);
        }

        toggleBtn.textContent = running ? 'Пауза' : 'Старт';
        toggleBtn.classList.toggle('is-pause', running);
        soundBtn.textContent = soundOn ? '🔔' : '🔕';
        soundBtn.style.opacity = soundOn ? '1' : '0.5';
        soundNameEl.textContent = `♪ ${curSoundName()}`;
    }

    function stopTick() {
        if (intervalId) {
            clearInterval(intervalId);
            intervalId = null;
        }
        running = false;
    }

    function startTick() {
        if (running) return;
        // Разблокируем Web Audio в момент клика пользователя
        if (soundOn) getAudioContext();
        stopAlarm();
        doneFlag = false;
        customBox.style.display = 'none';
        if (mode === 'countdown' && remainingSec <= 0) {
            remainingSec = durationSec;
        }
        running = true;
        let last = Date.now();
        intervalId = setInterval(() => {
            const now = Date.now();
            const dt = (now - last) / 1000;
            last = now;
            if (mode === 'countdown') {
                remainingSec = Math.max(0, remainingSec - dt);
                if (remainingSec <= 0) {
                    stopTick();
                    doneFlag = true;
                    if (soundOn) startAlarmSequence(false);
                }
            } else {
                elapsedSec += dt;
            }
            sync();
        }, 200);
        sync();
    }

    // Клик по цифрам открывает ручной ввод минут и секунд
    display.addEventListener('click', () => {
        if (mode !== 'countdown' || running) return;
        const show = customBox.style.display === 'none';
        customBox.style.display = show ? 'flex' : 'none';
        if (show) {
            inMin.value = Math.floor(remainingSec / 60);
            inSec.value = Math.floor(remainingSec % 60);
            inMin.focus();
            inMin.select();
        }
    });

    const applyCustomTime = () => {
        const m = Math.max(0, Math.min(180, parseInt(inMin.value, 10) || 0));
        const s = Math.max(0, Math.min(59, parseInt(inSec.value, 10) || 0));
        const total = m * 60 + s;
        if (total > 0) {
            stopAlarm();
            doneFlag = false;
            durationSec = total;
            remainingSec = total;
        }
        customBox.style.display = 'none';
        sync();
    };
    widget.querySelector('[data-act="apply-custom"]').addEventListener('click', applyCustomTime);
    [inMin, inSec].forEach(inp => {
        inp.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') applyCustomTime();
            if (e.key === 'Escape') customBox.style.display = 'none';
        });
    });

    // Дропдаун выбора мелодии
    soundDd.querySelector('.lt-dd-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        soundDd.classList.toggle('open');
    });
    soundDd.querySelectorAll('[data-sound]').forEach(opt => {
        opt.addEventListener('click', (e) => {
            e.stopPropagation();
            selectedSoundId = opt.dataset.sound;
            localStorage.setItem(SOUND_STORAGE_KEY, selectedSoundId);
            soundDd.querySelectorAll('[data-sound]').forEach(o => o.classList.toggle('is-selected', o === opt));
            soundDd.classList.remove('open');
            sync();
            if (soundOn) startAlarmSequence(true);
        });
    });
    widget.addEventListener('click', (e) => {
        if (!soundDd.contains(e.target)) soundDd.classList.remove('open');
    });

    widget.querySelector('[data-act="test-sound"]').addEventListener('click', () => {
        getAudioContext();
        startAlarmSequence(true);
    });

    stopAlarmBtn.addEventListener('click', () => {
        stopAlarm();
        doneFlag = false;
        if (mode === 'countdown' && remainingSec <= 0) remainingSec = durationSec;
        sync();
    });

    widget.querySelectorAll('.lt-timer-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
            stopTick();
            stopAlarm();
            doneFlag = false;
            customBox.style.display = 'none';
            mode = btn.dataset.mode;
            widget.querySelectorAll('.lt-timer-tab').forEach(b => b.classList.toggle('active', b === btn));
            sync();
        });
    });

    presetsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        stopAlarm();
        doneFlag = false;
        customBox.style.display = 'none';
        if (btn.dataset.sec) {
            stopTick();
            durationSec = Number(btn.dataset.sec);
            remainingSec = durationSec;
        } else if (btn.dataset.min) {
            stopTick();
            durationSec = Number(btn.dataset.min) * 60;
            remainingSec = durationSec;
        } else if (btn.dataset.add) {
            remainingSec += Number(btn.dataset.add);
            if (!running) durationSec = remainingSec;
            else durationSec = Math.max(durationSec, remainingSec);
        }
        sync();
    });

    toggleBtn.addEventListener('click', () => {
        if (running) { stopTick(); sync(); }
        else startTick();
    });

    widget.querySelector('[data-act="reset"]').addEventListener('click', () => {
        stopTick();
        stopAlarm();
        doneFlag = false;
        customBox.style.display = 'none';
        if (mode === 'countdown') remainingSec = durationSec;
        else elapsedSec = 0;
        sync();
    });

    soundBtn.addEventListener('click', () => {
        soundOn = !soundOn;
        if (!soundOn) stopAlarm();
        sync();
    });

    widget.querySelector('[data-act="min"]').addEventListener('click', () => {
        minimized = !minimized;
        widget.classList.toggle('minimized', minimized);
        body.style.display = minimized ? 'none' : '';
        sync();
    });

    widget.querySelector('[data-act="close"]').addEventListener('click', () => {
        stopTick();
        stopAlarm();
        widget.remove();
        timerEl = null;
    });

    sync();
}
// --- END OF FILE js/lessonTimer.js ---
