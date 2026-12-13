import { UI_ICONS } from './icons.js';

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Responsive modals (2-column centered dialog on PC, bottom sheet on mobile)
 * with smooth opacity/transform transitions, scroll lock, photo crossfade, and XSS-safe output.
 */
export function createModalController() {
  const overlay = document.getElementById('sheetOverlay');
  const titleEl = document.getElementById('sheetTitle');
  const bodyEl = document.getElementById('sheetBody');
  const closeBtn = document.getElementById('sheetCloseBtn');
  let lastFocusedEl = null;

  const close = () => {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus({ preventScroll: true });
      lastFocusedEl = null;
    }
  };

  const open = (title, htmlContent) => {
    if (!overlay.classList.contains('is-open')) {
      lastFocusedEl = document.activeElement;
    }
    titleEl.textContent = title;
    bodyEl.innerHTML = htmlContent;
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('is-open')) close();
  });

  const openProductDetails = (product, initialSlideIdx = 0, onInquiryClick) => {
    let selectedIdx = Math.max(0, Math.min((product.slides?.length || 1) - 1, initialSlideIdx));
    const slides = product.slides || [];
    const currentSlide = slides[selectedIdx] || slides[0];

    const thumbsHtml = slides
      .map(
        (sl, i) => `
        <button class="detail-thumb-btn${i === selectedIdx ? ' is-active' : ''}" type="button" data-thumb-idx="${i}" title="${escapeHtml(sl.variant)}">
          <img src="${sl.src}" alt="${escapeHtml(sl.variant)}" decoding="async">
        </button>`
      )
      .join('');

    const swatchesHtml = (product.swatches || [])
      .map(
        (sw) => `
        <button type="button" data-swatch-slide="${sw.slideIndex}" style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:#fff;border:1px solid var(--border-soft);font-size:11px;font-weight:700;color:var(--cap-espresso);">
          <span style="width:12px;height:12px;border-radius:50%;background:${sw.hex};border:1px solid rgba(45,26,14,0.2);"></span>
          <span>${escapeHtml(sw.name)}</span>
        </button>`
      )
      .join('');

    open(
      product.title,
      `
      <div class="detail-grid">
        <div>
          <div class="detail-main-photo">
            <img id="detailMainImg" src="${currentSlide.src}" alt="${escapeHtml(product.title)} — ${escapeHtml(currentSlide.variant)}" decoding="async">
          </div>
          ${slides.length > 1 ? `<div class="detail-thumbs">${thumbsHtml}</div>` : ''}
        </div>
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
            <span class="craft-badge">${escapeHtml(product.badge)} • Код ${escapeHtml(product.code)}</span>
          </div>
          <div class="price-stack" style="margin-bottom:10px;">
            <span class="price-kicker">${escapeHtml(product.priceLabel)}</span>
            <span class="card-price" style="font-size:26px;">${escapeHtml(product.priceValue)}</span>
          </div>
          <p id="detailVariantText" style="margin:0 0 10px;font-size:12px;font-weight:700;color:var(--mint-deep);">
            Избран вариант: ${escapeHtml(currentSlide.variant)}
          </p>
          <p style="margin:0 0 10px;font-size:13px;color:var(--cap-espresso);line-height:1.54;">
            ${escapeHtml(product.description)}
          </p>
          <div class="detail-specs-box">
            <strong>Характеристики:</strong> ${escapeHtml(product.specs)}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px;">${swatchesHtml}</div>
          <button class="inquiry-submit" id="detailToInquiryBtn" type="button" style="width:100%;">
            ${UI_ICONS.envelope}
            <span>Изпрати запитване за този модел</span>
          </button>
        </div>
      </div>
      `
    );

    const mainImg = bodyEl.querySelector('#detailMainImg');
    const variantText = bodyEl.querySelector('#detailVariantText');
    const thumbBtns = bodyEl.querySelectorAll('[data-thumb-idx]');
    let swapTimer = 0;

    const selectSlide = (idx) => {
      const target = slides[idx];
      if (!target || idx === selectedIdx) return;
      selectedIdx = idx;
      clearTimeout(swapTimer);
      mainImg.classList.add('is-fading');
      swapTimer = window.setTimeout(() => {
        mainImg.src = target.src;
        mainImg.alt = `${product.title} — ${target.variant}`;
        mainImg.classList.remove('is-fading');
      }, 110);
      variantText.textContent = `Избран вариант: ${target.variant}`;
      thumbBtns.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.thumbIdx) === idx));
    };

    thumbBtns.forEach((btn) => btn.addEventListener('click', () => selectSlide(Number(btn.dataset.thumbIdx))));
    bodyEl.querySelectorAll('[data-swatch-slide]').forEach((btn) => {
      btn.addEventListener('click', () => selectSlide(Number(btn.dataset.swatchSlide)));
    });

    bodyEl.querySelector('#detailToInquiryBtn')?.addEventListener('click', () => {
      onInquiryClick(product, slides[selectedIdx]?.variant || '');
    });
  };

  const openInquiryForm = (product = null, variant = '') => {
    const prefill = product
      ? `${product.title} (${product.code})${variant ? ` — ${variant}` : ''}`
      : 'Запитване за колекция Мента & Капучино (Издание №18)';

    open(
      'Запитване по каталога',
      `
      <p style="margin:0 0 12px;font-size:13px;color:var(--cap-muted);">
        Дигитален каталог без онлайн количка. Остави контакт и ще потвърдим наличност или срок за ръчна изработка.
      </p>
      <form class="inquiry-form" id="catalogInquiryForm">
        <label>
          Избран модел / колекция
          <input type="text" name="model" value="${escapeHtml(prefill)}" required>
        </label>
        <label>
          Твоето име
          <input type="text" name="name" placeholder="напр. Мария Иванова" required>
        </label>
        <label>
          Телефон или имейл
          <input type="text" name="contact" placeholder="+359 88 ... или email@domain.bg" required>
        </label>
        <label>
          Бележка (глазура, бройки, подаръчна опаковка)
          <textarea name="notes" rows="3" placeholder="Желая информация за наличност..."></textarea>
        </label>
        <button class="inquiry-submit" type="submit">${UI_ICONS.envelope}<span>Изпрати запитване</span></button>
      </form>
      `
    );

    const form = bodyEl.querySelector('#catalogInquiryForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const safeName = escapeHtml(form.elements.name.value.trim() || 'приятелю');
      const safeModel = escapeHtml(form.elements.model.value.trim() || prefill);
      open(
        'Запитването е изпратено',
        `
        <div style="text-align:center;padding:12px 8px 6px;">
          <div style="display:flex;justify-content:center;margin-bottom:10px;">${UI_ICONS.leafCheck}</div>
          <p style="margin:0 0 8px;font-size:15px;font-weight:700;color:var(--mint-deep);">
            Благодарим ти, ${safeName}!
          </p>
          <p style="margin:0 0 18px;font-size:13px;color:var(--cap-muted);">
            Получихме твоето запитване за <strong>${safeModel}</strong>. Екипът на ателие VINCID HOME ще се свърже с теб скоро.
          </p>
          <button class="btn-mint" id="closeAfterInquiry" type="button" style="padding:10px 22px;font-size:12px;">
            Обратно към каталога
          </button>
        </div>
        `
      );
      bodyEl.querySelector('#closeAfterInquiry')?.addEventListener('click', close);
    });
  };

  const openFavoritesSheet = (savedProducts, onOpenInquiry) => {
    if (!savedProducts.length) {
      open(
        'Любими модели',
        `<p style="margin:4px 0 8px;font-size:13px;color:var(--cap-muted);">Все още нямаш запазени модели. Натисни сърцето върху някоя керамична творба, за да я добавиш в личния си списък.</p>`
      );
      return;
    }

    const listHtml = savedProducts
      .map(
        (p) => `
        <div style="display:flex;align-items:center;gap:12px;padding:10px;border-radius:15px;background:#fff;border:1px solid var(--border-soft);margin-bottom:9px;">
          <img src="${p.slides[0].src}" alt="${escapeHtml(p.title)}" style="width:60px;height:60px;border-radius:11px;object-fit:cover;flex-shrink:0;" decoding="async">
          <div style="flex:1;min-width:0;">
            <div style="font-size:13px;font-weight:700;color:var(--cap-espresso);">${escapeHtml(p.title)}</div>
            <div style="font-size:12px;font-weight:700;color:var(--cap-primary);margin-top:2px;">${escapeHtml(p.priceLabel)}: ${escapeHtml(p.priceValue)}</div>
          </div>
          <button class="btn-mint" data-fav-inq="${escapeHtml(p.id)}" type="button" style="padding:8px 12px;">Запитване</button>
        </div>`
      )
      .join('');

    open('Любими модели', listHtml);
    savedProducts.forEach((p) => {
      bodyEl.querySelector(`[data-fav-inq="${p.id}"]`)?.addEventListener('click', () => {
        onOpenInquiry(p, p.slides[0]?.variant || '');
      });
    });
  };

  const openStudioMenu = (onSelectSection) => {
    open(
      'VINCID HOME • Брошура №18',
      `
      <p style="margin:0 0 14px;font-size:13px;color:var(--cap-muted);">
        Авторско керамично ателие за уютна домашна керамика в палитра от пастелна мента и топло капучино.
      </p>
      <div style="display:grid;gap:8px;margin-bottom:16px;">
        <button class="btn-outline" data-jump="heroCover" type="button" style="padding:11px 14px;text-align:left;font-size:12.5px;">Стр. 01–04 • Корица &amp; Колекция Мента и Капучино</button>
        <button class="btn-outline" data-jump="catalogFeatured" type="button" style="padding:11px 14px;text-align:left;font-size:12.5px;">Стр. 05–12 • Избрано от каталога</button>
        <button class="btn-outline" data-jump="seasonalSpreadSection" type="button" style="padding:11px 14px;text-align:left;font-size:12.5px;">Стр. 13–20 • Занаят &amp; Сезонни акценти</button>
        <button class="btn-outline" data-jump="studioNoteSection" type="button" style="padding:11px 14px;text-align:left;font-size:12.5px;">Стр. 21–28 • Ателие &amp; Индивидуално запитване</button>
      </div>
      <div style="font-size:12px;color:var(--cap-muted);background:var(--mint-tint);padding:12px 14px;border-radius:14px;border:1px solid var(--border-mint);">
        <strong>Ателие VINCID HOME</strong><br>
        София • Ръчно изработена каменина (1240°C)<br>
        Сезонна брошура • Издание №18 (14.12 – 20.12)
      </div>
      `
    );

    bodyEl.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        close();
        onSelectSection(btn.dataset.jump);
      });
    });
  };

  return { openProductDetails, openInquiryForm, openFavoritesSheet, openStudioMenu, close };
}
