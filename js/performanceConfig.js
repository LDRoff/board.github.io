// --- START OF FILE js/performanceConfig.js ---
// Единый профиль качества рендера и настроек производительности для доски, тайлов, PDF и виджетов.

const STORAGE_KEYS = {
    quality: 'boardRenderQuality',       // 'high' | 'balanced' | 'low'
    lowPerf: 'boardLowPerfMode',         // 'true' | 'false'
    memorySaver: 'boardMemorySaver',     // 'true' | 'false'
};

const VALID_QUALITIES = new Set(['high', 'balanced', 'low']);

function safeGet(key, fallback) {
    try {
        if (typeof localStorage === 'undefined') return fallback;
        const val = localStorage.getItem(key);
        return val === null ? fallback : val;
    } catch (_) {
        return fallback;
    }
}

function safeSet(key, val) {
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(key, String(val));
        }
    } catch (_) {}
}

export function getPerformanceSettings() {
    const rawQuality = safeGet(STORAGE_KEYS.quality, 'high');
    const quality = VALID_QUALITIES.has(rawQuality) ? rawQuality : 'high';
    const lowPerfMode = safeGet(STORAGE_KEYS.lowPerf, 'false') === 'true';
    const memorySaver = safeGet(STORAGE_KEYS.memorySaver, 'false') === 'true';
    return { quality, lowPerfMode, memorySaver };
}

export function setPerformanceSettings({ quality, lowPerfMode, memorySaver } = {}) {
    if (quality && VALID_QUALITIES.has(quality)) {
        safeSet(STORAGE_KEYS.quality, quality);
    }
    if (typeof lowPerfMode === 'boolean') {
        safeSet(STORAGE_KEYS.lowPerf, lowPerfMode ? 'true' : 'false');
    }
    if (typeof memorySaver === 'boolean') {
        safeSet(STORAGE_KEYS.memorySaver, memorySaver ? 'true' : 'false');
    }
}

export function getRenderProfile() {
    const { quality, memorySaver } = getPerformanceSettings();
    const nativeDpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;

    if (quality === 'low') {
        return {
            quality: 'low',
            maxTileTexture: 1024,
            effectiveDpr: 1,
            pdfMaxDim: 1400,
            pdfOversample: 1.0,
            maxPdfCachePages: 1,
            maxTiles: memorySaver ? 24 : 36,
            maxTileBytes: (memorySaver ? 64 : 112) * 1024 * 1024,
            zoomDebounceMs: 420,
            zoomRefetchRatio: 0.3,
            smoothingQuality: 'low',
            vectorWidgets: false,
            widgetCacheDpr: 1,
        };
    }

    if (quality === 'balanced') {
        return {
            quality: 'balanced',
            maxTileTexture: 2048,
            effectiveDpr: Math.min(2, Math.max(1, nativeDpr)),
            pdfMaxDim: 2200,
            pdfOversample: Math.min(1.5, Math.max(1.25, nativeDpr)),
            maxPdfCachePages: memorySaver ? 1 : 3,
            maxTiles: memorySaver ? 40 : 64,
            maxTileBytes: (memorySaver ? 128 : 224) * 1024 * 1024,
            zoomDebounceMs: 260,
            zoomRefetchRatio: 0.2,
            smoothingQuality: 'high',
            vectorWidgets: true,
            widgetCacheDpr: Math.min(2, Math.max(1.5, nativeDpr)),
        };
    }

    // По умолчанию: Высокое качество (чёткий векторный рендер текста, 3D, кода и PDF при зуме)
    return {
        quality: 'high',
        maxTileTexture: 4096,
        effectiveDpr: Math.min(3, Math.max(1.5, nativeDpr)),
        pdfMaxDim: 3200,
        pdfOversample: Math.min(2.2, Math.max(1.75, nativeDpr)),
        maxPdfCachePages: memorySaver ? 2 : 4,
        maxTiles: memorySaver ? 44 : 80,
        maxTileBytes: (memorySaver ? 160 : 320) * 1024 * 1024,
        zoomDebounceMs: 160,
        zoomRefetchRatio: 0.12,
        smoothingQuality: 'high',
        vectorWidgets: true,
        widgetCacheDpr: Math.min(3, Math.max(2, nativeDpr)),
    };
}
// --- END OF FILE js/performanceConfig.js ---
