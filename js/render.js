import { CATEGORY_MEDALLIONS, UI_ICONS } from './icons.js';
import { initCardMediaSwipe } from './swipe.js';

export function renderGlazePalette(container, swatches) {
  if (!container) return;
  container.innerHTML = swatches
    .map(
      (sw) => `
      <span class="palette-chip">
        <span class="palette-dot" style="background:${sw.hex};"></span>
        <span>${sw.name}</span>
      </span>`
    )
    .join('');
}

export function renderCategoryPills(container, pills, activeId, onSelect) {
  container.innerHTML = '';
  pills.forEach((pill) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `category-pill${pill.id === activeId ? ' is-active' : ''}`;
    btn.dataset.category = pill.id;
    const iconHtml = pill.icon && UI_ICONS[pill.icon] ? UI_ICONS[pill.icon] : '';
    btn.innerHTML = `<span>${pill.label}</span>${iconHtml}`;
    btn.addEventListener('click', () => onSelect(pill.id));
    container.appendChild(btn);
  });
}

export function renderCircularCategories(container, items, activeId, onSelect) {
  container.innerHTML = '';
  items.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `circular-item${item.id === activeId ? ' is-active' : ''}`;
    btn.innerHTML = `
      <span class="circular-medallion">${CATEGORY_MEDALLIONS[item.icon] || CATEGORY_MEDALLIONS.cup}</span>
      <span class="circular-label">${item.title}</span>
      <span class="circular-count">${item.countLabel || ''}</span>
    `;
    btn.addEventListener('click', () => onSelect(item.id));
    container.appendChild(btn);
  });
}

export function renderFeaturedProducts(container, products, state, handlers) {
  container.innerHTML = '';

  if (!products.length) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 24px 8px; font-size: 13.5px; color: var(--cap-muted);">
        Няма намерени модели за това търсене. Опитай друга ключова дума.
      </div>`;
    return;
  }

  products.forEach((product, cardIdx) => {
    const card = document.createElement('article');
    card.className = 'product-card';
    card.dataset.productId = product.id;

    const isSaved = state.favorites.has(product.id);
    const slidesHtml = product.slides
      .map((slide, idx) => {
        const loadMode = cardIdx < 3 && idx === 0 ? 'eager' : 'lazy';
        return `
          <div class="slide-item" data-slide-index="${idx}">
            <img src="${slide.src}" alt="${product.title} — ${slide.variant}" loading="${loadMode}" decoding="async">
          </div>`;
      })
      .join('');

    const dotsHtml = product.slides
      .map(
        (_, idx) =>
          `<button class="swipe-dot${idx === 0 ? ' is-active' : ''}" type="button" data-dot-index="${idx}" aria-label="Вариант ${idx + 1}"></button>`
      )
      .join('');

    const swatchesHtml = product.swatches
      .map(
        (sw, idx) =>
          `<button class="swatch-btn${idx === 0 ? ' is-active' : ''}" type="button" style="background:${sw.hex};" data-slide-target="${sw.slideIndex}" data-swatch-name="${sw.name}" title="${sw.name}" aria-label="Цвят ${sw.name}"></button>`
      )
      .join('');

    card.innerHTML = `
      <div class="card-media">
        <div class="slides-track">${slidesHtml}</div>
        <span class="swipe-tag">${UI_ICONS.swipeMini}<span>${product.swipeTag}</span></span>
        <button class="card-fav-btn${isSaved ? ' is-saved' : ''}" type="button" aria-pressed="${isSaved}" aria-label="Запази в любими">
          ${isSaved ? UI_ICONS.heartFilled : UI_ICONS.heartOutline}
        </button>
        <div class="swipe-dots" aria-label="Индикатор на варианти">${dotsHtml}</div>
      </div>
      <div class="card-body">
        <div class="swatch-row">
          ${swatchesHtml}
          <span class="swatch-caption">${product.slides[0]?.variant || ''}</span>
        </div>
        <h3 class="card-title">${product.title}</h3>
        <div class="price-row">
          <div class="price-stack">
            <span class="price-kicker">${product.priceLabel}</span>
            <span class="card-price">${product.priceValue}</span>
          </div>
          <span class="craft-badge">${product.badge}</span>
        </div>
        <div class="card-actions">
          <button class="btn-outline" data-action="details" type="button">Виж детайли</button>
          <button class="btn-mint" data-action="inquiry" type="button">Запитване</button>
        </div>
      </div>
    `;

    let activeSlideIdx = 0;
    const dotEls = card.querySelectorAll('.swipe-dot');
    const swatchEls = card.querySelectorAll('.swatch-btn');
    const captionEl = card.querySelector('.swatch-caption');
    const favBtn = card.querySelector('.card-fav-btn');

    const syncIndicators = (slideIdx) => {
      activeSlideIdx = slideIdx;
      dotEls.forEach((d, i) => d.classList.toggle('is-active', i === slideIdx));
      swatchEls.forEach((s) => {
        s.classList.toggle('is-active', Number(s.dataset.slideTarget) === slideIdx);
      });
      if (captionEl) {
        captionEl.textContent = product.slides[slideIdx]?.variant || '';
      }
    };

    const goToSlide = initCardMediaSwipe(card, product.slides.length, syncIndicators);

    dotEls.forEach((dot) => {
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        goToSlide(Number(dot.dataset.dotIndex));
      });
    });

    swatchEls.forEach((sw) => {
      sw.addEventListener('click', (e) => {
        e.stopPropagation();
        goToSlide(Number(sw.dataset.slideTarget));
      });
    });

    favBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onToggleFavorite(product.id, favBtn);
    });

    card.querySelector('[data-action="details"]').addEventListener('click', () => {
      handlers.onOpenDetails(product, activeSlideIdx);
    });

    card.querySelector('[data-action="inquiry"]').addEventListener('click', () => {
      const variantName = product.slides[activeSlideIdx]?.variant || '';
      handlers.onOpenInquiry(product, variantName);
    });

    container.appendChild(card);
  });
}

export function renderSeasonalSpread(container, items, handlers) {
  container.innerHTML = '';
  items.forEach((item) => {
    const card = document.createElement('article');
    card.className = 'mini-card';
    card.innerHTML = `
      <div class="mini-card-media">
        <img src="${item.slides[0].src}" alt="${item.title}" loading="lazy" decoding="async">
      </div>
      <div class="mini-card-body">
        <span class="craft-badge" style="align-self:flex-start;">${item.badge}</span>
        <h3 class="card-title" style="min-height:auto;">${item.title}</h3>
        <div class="price-stack" style="margin-top:2px;">
          <span class="price-kicker">${item.priceLabel}</span>
          <span class="card-price">${item.priceValue}</span>
        </div>
        <div class="card-actions" style="padding-top:8px;">
          <button class="btn-outline" data-action="details" type="button">Виж детайли</button>
          <button class="btn-mint" data-action="inquiry" type="button">Запитване</button>
        </div>
      </div>
    `;
    card.querySelector('[data-action="details"]').addEventListener('click', () => {
      handlers.onOpenDetails(item, 0);
    });
    card.querySelector('[data-action="inquiry"]').addEventListener('click', () => {
      handlers.onOpenInquiry(item, item.slides[0]?.variant || '');
    });
    container.appendChild(card);
  });
}
