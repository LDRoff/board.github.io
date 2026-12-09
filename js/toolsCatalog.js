// --- START OF FILE js/toolsCatalog.js ---
// Единый масштабируемый Каталог инструментов и виджетов доски:
// категории по предметам, быстрый поиск (клавиша «/» или Ctrl+K), звёздочки «Избранное» и выбор профиля предмета.

const STORAGE_FAVS_KEY = 'boardFavoriteTools';
const STORAGE_PROFILE_KEY = 'boardSubjectProfile';

export const SUBJECT_PROFILES = [
    { id: 'all',     name: 'Все предметы',    defaults: ['formula', 'plot', 'geo3d', 'code', 'ruler', 'protractor'] },
    { id: 'math',    name: 'Математика',      defaults: ['formula', 'plot', 'geo3d', 'ruler', 'protractor', 'triangle45'] },
    { id: 'cs',      name: 'Информатика',     defaults: ['code', 'formula', 'plot', 'sticker'] },
    { id: 'science', name: 'Физика и химия',  defaults: ['circuit', 'chemistry', 'formula', 'plot', 'ruler', 'protractor'] },
];

export const TOOL_CATEGORIES = [
    { id: 'favorites', name: 'Избранное' },
    { id: 'all',       name: 'Все' },
    { id: 'math',      name: 'Математика' },
    { id: 'cs',        name: 'Информатика' },
    { id: 'science',   name: 'Физика и химия' },
    { id: 'lesson',    name: 'Урок и файлы' },
];

// Реестр всех инструментов каталога (новые инструменты этапов 2–5 добавляются одной записью здесь)
const CATALOG_ITEMS = [];

export function registerCatalogTool(toolDef) {
    if (!toolDef || !toolDef.id) return;
    const idx = CATALOG_ITEMS.findIndex(t => t.id === toolDef.id);
    if (idx >= 0) CATALOG_ITEMS[idx] = toolDef;
    else CATALOG_ITEMS.push(toolDef);
}

export function getCatalogTools() {
    return CATALOG_ITEMS.slice();
}

export function launchCatalogToolById(toolId) {
    const tool = CATALOG_ITEMS.find(t => t.id === toolId);
    if (tool && typeof tool.action === 'function') {
        closeToolsCatalog();
        tool.action();
        return true;
    }
    return false;
}

function getSavedProfile() {
    try {
        const val = localStorage.getItem(STORAGE_PROFILE_KEY) || 'all';
        return SUBJECT_PROFILES.some(p => p.id === val) ? val : 'all';
    } catch (_) {
        return 'all';
    }
}

function getProfileDefaults(profileId) {
    const p = SUBJECT_PROFILES.find(x => x.id === profileId) || SUBJECT_PROFILES[0];
    return p.defaults.slice();
}

export function getFavoriteToolIds() {
    try {
        const raw = localStorage.getItem(STORAGE_FAVS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (_) {}
    return getProfileDefaults(getSavedProfile());
}

function saveFavoriteToolIds(ids) {
    try {
        localStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify(ids));
    } catch (_) {}
}

export function toggleFavoriteTool(toolId) {
    const favs = new Set(getFavoriteToolIds());
    if (favs.has(toolId)) favs.delete(toolId);
    else favs.add(toolId);
    const arr = Array.from(favs);
    saveFavoriteToolIds(arr);
    return arr;
}

export function setSubjectProfile(profileId, resetFavsToProfile = true) {
    try {
        localStorage.setItem(STORAGE_PROFILE_KEY, profileId);
    } catch (_) {}
    if (resetFavsToProfile) {
        saveFavoriteToolIds(getProfileDefaults(profileId));
    }
}

const SVG = {
    search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    starEmpty: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    starFilled: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
};

let activeOverlay = null;

export function closeToolsCatalog() {
    if (activeOverlay) {
        activeOverlay._cleanup && activeOverlay._cleanup();
        activeOverlay.remove();
        activeOverlay = null;
    }
}

export function isToolsCatalogOpen() {
    return !!activeOverlay;
}

export function openToolsCatalog(opts = {}) {
    if (activeOverlay) {
        closeToolsCatalog();
        return;
    }

    let profileId = getSavedProfile();
    let favIds = new Set(getFavoriteToolIds());
    let activeCat = opts.initialTab || (favIds.size > 0 ? 'favorites' : 'all');
    let searchQuery = '';
    let focusedIdx = 0;

    const overlay = document.createElement('div');
    overlay.className = 'tools-catalog-overlay';

    const panel = document.createElement('div');
    panel.className = 'tools-catalog-panel';
    const curProfile = SUBJECT_PROFILES.find(p => p.id === profileId) || SUBJECT_PROFILES[0];
    panel.innerHTML = `
        <div class="tc-header">
            <div class="tc-header-top">
                <div class="tc-search-wrap">
                    <span class="tc-search-icon">${SVG.search}</span>
                    <input type="text" class="tc-search-input" placeholder="Поиск инструмента: формула, таблица, шторка, таймер..." autocomplete="off">
                    <span class="tc-kbd-hint">/ · Ctrl+K</span>
                </div>
                <div class="tc-profile-dd" id="tcProfileDd">
                    <button type="button" class="tc-profile-trigger" title="Профиль предмета (настраивает Избранное)">
                        <span class="tc-profile-label">${curProfile.name}</span>
                        <span class="tc-profile-chevron">${SVG.chevron}</span>
                    </button>
                    <div class="tc-profile-menu"></div>
                </div>
                <button type="button" class="tc-close-btn" title="Закрыть (Esc)">${SVG.close}</button>
            </div>
            <div class="tc-tabs"></div>
        </div>
        <div class="tc-body">
            <div class="tc-grid"></div>
        </div>
        <div class="tc-footer">
            <span>Нажмите ★ на карточке, чтобы закрепить в «Избранном»</span>
            <span>Enter — открыть · Esc — закрыть</span>
        </div>
    `;

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    activeOverlay = overlay;

    const searchInput = panel.querySelector('.tc-search-input');
    const profileDd = panel.querySelector('#tcProfileDd');
    const profileTrigger = profileDd.querySelector('.tc-profile-trigger');
    const profileLabel = profileDd.querySelector('.tc-profile-label');
    const profileMenu = profileDd.querySelector('.tc-profile-menu');
    const tabsEl = panel.querySelector('.tc-tabs');
    const gridEl = panel.querySelector('.tc-grid');

    function renderProfileMenu() {
        profileMenu.innerHTML = '';
        SUBJECT_PROFILES.forEach((p) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `tc-profile-opt ${p.id === profileId ? 'active' : ''}`;
            btn.innerHTML = `<span>${p.name}</span>${p.id === profileId ? SVG.check : ''}`;
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                profileId = p.id;
                profileLabel.textContent = p.name;
                profileDd.classList.remove('open');
                setSubjectProfile(profileId, true);
                favIds = new Set(getFavoriteToolIds());
                activeCat = 'favorites';
                searchQuery = '';
                searchInput.value = '';
                focusedIdx = 0;
                renderProfileMenu();
                renderTabs();
                renderGrid();
            });
            profileMenu.appendChild(btn);
        });
    }

    profileTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        profileDd.classList.toggle('open');
    });
    panel.addEventListener('click', (e) => {
        if (!profileDd.contains(e.target)) profileDd.classList.remove('open');
    });
    renderProfileMenu();

    function getFilteredTools() {
        const q = searchQuery.trim().toLowerCase();
        if (q) {
            return CATALOG_ITEMS.filter(t => {
                const hay = [t.name, t.desc, ...(t.keywords || [])].join(' ').toLowerCase();
                return hay.includes(q);
            });
        }
        if (activeCat === 'favorites') {
            return CATALOG_ITEMS.filter(t => favIds.has(t.id));
        }
        if (activeCat === 'all') {
            return CATALOG_ITEMS.slice();
        }
        return CATALOG_ITEMS.filter(t => t.category === activeCat || (Array.isArray(t.categories) && t.categories.includes(activeCat)));
    }

    function renderTabs() {
        tabsEl.innerHTML = '';
        TOOL_CATEGORIES.forEach((cat) => {
            let count = 0;
            if (cat.id === 'favorites') count = CATALOG_ITEMS.filter(t => favIds.has(t.id)).length;
            else if (cat.id === 'all') count = CATALOG_ITEMS.length;
            else count = CATALOG_ITEMS.filter(t => t.category === cat.id || (Array.isArray(t.categories) && t.categories.includes(cat.id))).length;

            // Скрываем пустые предметные вкладки (пока для них ещё не добавлены инструменты)
            if (cat.id !== 'favorites' && cat.id !== 'all' && count === 0) return;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `tc-tab ${activeCat === cat.id && !searchQuery.trim() ? 'active' : ''}`;
            btn.innerHTML = `${cat.name} <span class="tc-tab-count">${count}</span>`;
            btn.addEventListener('click', () => {
                activeCat = cat.id;
                searchQuery = '';
                searchInput.value = '';
                focusedIdx = 0;
                renderTabs();
                renderGrid();
            });
            tabsEl.appendChild(btn);
        });
    }

    function launchTool(tool) {
        if (!tool || typeof tool.action !== 'function') return;
        closeToolsCatalog();
        tool.action();
    }

    function renderGrid() {
        const list = getFilteredTools();
        if (focusedIdx >= list.length) focusedIdx = Math.max(0, list.length - 1);
        gridEl.innerHTML = '';

        if (list.length === 0) {
            gridEl.innerHTML = `<div class="tc-empty" style="grid-column:1/-1;">${
                searchQuery.trim()
                    ? 'Ничего не найдено по этому запросу.'
                    : 'В «Избранном» пока пусто — откройте вкладку «Все» и отметьте нужные инструменты звёздочкой ★.'
            }</div>`;
            return;
        }

        list.forEach((tool, idx) => {
            const isFav = favIds.has(tool.id);
            const card = document.createElement('div');
            card.className = `tc-card ${idx === focusedIdx ? 'focused' : ''}`;
            card.setAttribute('role', 'button');
            card.tabIndex = 0;
            card.innerHTML = `
                <div class="tc-card-icon">
                    <img src="${tool.icon}" alt="${tool.name}">
                </div>
                <div class="tc-card-text">
                    <div class="tc-card-title-row">
                        <span class="tc-card-title">${tool.name}</span>
                        ${tool.shortcut ? `<span class="tc-card-kbd">${tool.shortcut}</span>` : ''}
                    </div>
                    <div class="tc-card-desc">${tool.desc || ''}</div>
                </div>
                <button type="button" class="tc-star-btn ${isFav ? 'is-fav' : ''}" title="${isFav ? 'Убрать из избранного' : 'Закрепить в избранном'}">
                    ${isFav ? SVG.starFilled : SVG.starEmpty}
                </button>
            `;

            card.addEventListener('click', (e) => {
                if (e.target.closest('.tc-star-btn')) {
                    e.stopPropagation();
                    favIds = new Set(toggleFavoriteTool(tool.id));
                    renderTabs();
                    renderGrid();
                    return;
                }
                launchTool(tool);
            });

            gridEl.appendChild(card);
        });
    }

    searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value;
        focusedIdx = 0;
        renderTabs();
        renderGrid();
    });

    const onKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            if (profileDd.classList.contains('open')) {
                profileDd.classList.remove('open');
                return;
            }
            closeToolsCatalog();
            return;
        }
        const list = getFilteredTools();
        if (!list.length) return;

        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
            e.preventDefault();
            focusedIdx = (focusedIdx + 1) % list.length;
            renderGrid();
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
            e.preventDefault();
            focusedIdx = (focusedIdx - 1 + list.length) % list.length;
            renderGrid();
        } else if (e.key === 'Enter' && !profileDd.contains(document.activeElement)) {
            e.preventDefault();
            launchTool(list[focusedIdx] || list[0]);
        }
    };

    panel.querySelector('.tc-close-btn').addEventListener('click', closeToolsCatalog);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeToolsCatalog();
    });
    document.addEventListener('keydown', onKeyDown);

    overlay._cleanup = () => {
        document.removeEventListener('keydown', onKeyDown);
    };

    renderTabs();
    renderGrid();
    setTimeout(() => searchInput.focus(), 20);
}
// --- END OF FILE js/toolsCatalog.js ---
