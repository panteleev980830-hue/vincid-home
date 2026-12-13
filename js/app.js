import { UI_ICONS } from './icons.js';
import {
  renderGlazePalette,
  renderCategoryPills,
  renderCircularCategories,
  renderFeaturedProducts,
  renderSeasonalSpread
} from './render.js';
import { initHorizontalDragScroll } from './swipe.js';
import { createModalController } from './modals.js';

const FAV_STORAGE_KEY = 'vincid_favorites_v1';

const CHAPTERS = [
  { id: 'heroCover', label: 'Стр. 01–04 от 28 • Авторски колекции' },
  { id: 'catalogFeatured', label: 'Стр. 05–12 от 28 • Избрано от каталога' },
  { id: 'seasonalSpreadSection', label: 'Стр. 13–20 от 28 • Занаят & Сезонни акценти' },
  { id: 'studioNoteSection', label: 'Стр. 21–28 от 28 • Ателие Vincid Home' }
];

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAV_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveFavorites(favSet) {
  try {
    localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify([...favSet]));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

const state = {
  catalog: null,
  activeCategory: 'all',
  searchQuery: '',
  favorites: loadFavorites()
};

const els = {
  paletteStrip: document.getElementById('glazePaletteStrip'),
  pills: document.getElementById('categoryPills'),
  circular: document.getElementById('circularCategories'),
  featuredRail: document.getElementById('featuredRail'),
  seasonalGrid: document.getElementById('seasonalSpreadGrid'),
  resetFilterBtn: document.getElementById('resetFilterBtn'),
  favBadge: document.getElementById('favCountBadge'),
  searchPanel: document.getElementById('searchBarPanel'),
  searchInput: document.getElementById('catalogSearchInput'),
  searchClear: document.getElementById('searchClearBtn'),
  viewToggleBtn: document.getElementById('viewModeToggleBtn'),
  viewToggleIcon: document.getElementById('viewToggleIcon'),
  viewToggleLabel: document.getElementById('viewToggleLabel'),
  headerReadingFill: document.getElementById('headerReadingFill'),
  desktopTrackerText: document.getElementById('desktopTrackerText'),
  dockTrackerText: document.getElementById('dockTrackerText'),
  dockProgressFill: document.getElementById('dockProgressFill'),
  bottomNavBtns: document.querySelectorAll('.bottom-nav-btn')
};

const modals = createModalController();

function updateFavoriteBadge() {
  const count = state.favorites.size;
  els.favBadge.textContent = String(count);
  els.favBadge.classList.toggle('is-visible', count > 0);
}

function setChapterLabel(label) {
  if (els.desktopTrackerText) els.desktopTrackerText.textContent = label;
  if (els.dockTrackerText) els.dockTrackerText.textContent = label;
}

function getFilteredProducts() {
  const all = state.catalog.featuredProducts;
  const query = state.searchQuery.trim().toLowerCase();
  return all.filter((item) => {
    const matchesCat =
      state.activeCategory === 'all' ||
      state.activeCategory === 'brochure' ||
      item.category === state.activeCategory;
    const matchesQuery =
      !query ||
      item.title.toLowerCase().includes(query) ||
      item.categoryName.toLowerCase().includes(query) ||
      item.specs.toLowerCase().includes(query);
    return matchesCat && matchesQuery;
  });
}

function handleToggleFavorite(id, btnEl) {
  const willSave = !state.favorites.has(id);
  if (willSave) state.favorites.add(id);
  else state.favorites.delete(id);

  saveFavorites(state.favorites);
  updateFavoriteBadge();

  if (btnEl) {
    btnEl.classList.toggle('is-saved', willSave);
    btnEl.setAttribute('aria-pressed', String(willSave));
    btnEl.innerHTML = willSave ? UI_ICONS.heartFilled : UI_ICONS.heartOutline;
    btnEl.classList.remove('is-popping');
    void btnEl.offsetWidth;
    btnEl.classList.add('is-popping');
  }
}

function renderAll() {
  const filtered = getFilteredProducts();
  const isFiltered = state.activeCategory !== 'all' && state.activeCategory !== 'brochure';

  renderCategoryPills(els.pills, state.catalog.categoryPills, state.activeCategory, handleCategorySelect);
  renderCircularCategories(els.circular, state.catalog.circularCategories, state.activeCategory, handleCategorySelect);
  els.resetFilterBtn.classList.toggle('is-visible', isFiltered || Boolean(state.searchQuery.trim()));

  renderFeaturedProducts(els.featuredRail, filtered, state, {
    onToggleFavorite: handleToggleFavorite,
    onOpenDetails: (product, slideIdx) => {
      modals.openProductDetails(product, slideIdx, (p, v) => modals.openInquiryForm(p, v));
    },
    onOpenInquiry: (product, variant) => {
      modals.openInquiryForm(product, variant);
    }
  });
}

function handleCategorySelect(catId) {
  state.activeCategory = catId;
  renderAll();
  if (catId === 'all') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    document.getElementById('catalogFeatured')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function toggleSearch(forceOpen = null) {
  const open = forceOpen !== null ? forceOpen : !els.searchPanel.classList.contains('is-open');
  els.searchPanel.classList.toggle('is-open', open);
  els.searchPanel.setAttribute('aria-hidden', String(!open));
  if (open) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => els.searchInput.focus(), 140);
  }
}

/* 60fps rAF-throttled GPU scaleX reading bar */
let scrollRaf = 0;
function updateScrollScale() {
  scrollRaf = 0;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
  const scale = (0.16 + ratio * 0.84).toFixed(4);
  const transformVal = `scaleX(${scale})`;
  if (els.headerReadingFill) els.headerReadingFill.style.transform = transformVal;
  if (els.dockProgressFill) els.dockProgressFill.style.transform = transformVal;
}

function onWindowScroll() {
  if (!scrollRaf) {
    scrollRaf = requestAnimationFrame(updateScrollScale);
  }
}

function initChapterObserver() {
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const chapter = CHAPTERS.find((c) => c.id === visible.target.id);
      if (chapter) setChapterLabel(chapter.label);
    },
    { rootMargin: '-18% 0px -48% 0px', threshold: [0.1, 0.35, 0.65] }
  );

  CHAPTERS.forEach(({ id }) => {
    const el = document.getElementById(id);
    if (el) observer.observe(el);
  });
}

function setBottomNavActive(key) {
  els.bottomNavBtns.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.nav === key));
}

function wireEvents() {
  document.getElementById('heroCtaBtn')?.addEventListener('click', () => {
    document.getElementById('catalogFeatured')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  els.viewToggleBtn?.addEventListener('click', () => {
    const isMobile = document.body.classList.toggle('is-mobile-preview');
    els.viewToggleBtn.setAttribute('aria-pressed', String(isMobile));
    els.viewToggleIcon.innerHTML = isMobile ? UI_ICONS.desktopIcon : UI_ICONS.phoneIcon;
    els.viewToggleLabel.textContent = isMobile ? 'Пълен изглед' : 'Мобилна брошура';
    onWindowScroll();
  });

  document.getElementById('headerSearchBtn')?.addEventListener('click', () => toggleSearch());
  document.getElementById('headerFavBtn')?.addEventListener('click', () => {
    const saved = state.catalog.featuredProducts.filter((p) => state.favorites.has(p.id));
    modals.openFavoritesSheet(saved, (p, v) => modals.openInquiryForm(p, v));
  });
  document.getElementById('headerMenuBtn')?.addEventListener('click', () => {
    modals.openStudioMenu((id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }));
  });
  document.getElementById('studioInquiryBtn')?.addEventListener('click', () => modals.openInquiryForm());

  els.resetFilterBtn.addEventListener('click', () => {
    state.activeCategory = 'all';
    state.searchQuery = '';
    els.searchInput.value = '';
    renderAll();
  });

  els.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderAll();
  });

  els.searchClear.addEventListener('click', () => {
    state.searchQuery = '';
    els.searchInput.value = '';
    renderAll();
    toggleSearch(false);
  });

  els.bottomNavBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.nav;
      setBottomNavActive(target);
      if (target === 'catalog') {
        document.getElementById('catalogFeatured')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (target === 'search') {
        toggleSearch(true);
      } else if (target === 'inquiry') {
        modals.openInquiryForm();
      } else if (target === 'about') {
        modals.openStudioMenu((id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }));
      }
    });
  });

  window.addEventListener('scroll', onWindowScroll, { passive: true });
  window.addEventListener('resize', onWindowScroll, { passive: true });
}

async function init() {
  try {
    const res = await fetch('./data/catalog.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.catalog = await res.json();

    renderGlazePalette(els.paletteStrip, state.catalog.glazePalette || []);
    updateFavoriteBadge();
    renderAll();
    renderSeasonalSpread(els.seasonalGrid, state.catalog.seasonalSpread, {
      onOpenDetails: (product, slideIdx) => {
        modals.openProductDetails(product, slideIdx, (p, v) => modals.openInquiryForm(p, v));
      },
      onOpenInquiry: (product, variant) => modals.openInquiryForm(product, variant)
    });

    initHorizontalDragScroll(els.pills);
    initHorizontalDragScroll(els.featuredRail);
    wireEvents();
    initChapterObserver();
    updateScrollScale();
  } catch (err) {
    els.featuredRail.innerHTML = `<p style="padding:14px;color:var(--cap-primary);font-size:13px;">Стартирай локалния сървър (start-catalog.bat), за да заредиш каталога.</p>`;
    console.error('Catalog init error:', err);
  }
}

init();
