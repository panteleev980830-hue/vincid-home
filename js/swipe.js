/**
 * Pointer-captured zero-arrow swipe for card photo slides (with flick & rubber-band physics)
 * and smooth momentum drag-to-scroll for horizontal rails on PC.
 */

export function initCardMediaSwipe(cardEl, slideCount, onSlideChange) {
  const mediaEl = cardEl.querySelector('.card-media');
  const trackEl = cardEl.querySelector('.slides-track');
  if (!mediaEl || !trackEl || slideCount <= 1) return () => {};

  let currentIndex = 0;
  let activePointerId = null;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let deltaX = 0;
  let isHorizontalSwipe = false;

  const goToSlide = (nextIdx) => {
    const clamped = Math.max(0, Math.min(slideCount - 1, nextIdx));
    currentIndex = clamped;
    trackEl.style.transition = 'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)';
    trackEl.style.transform = `translate3d(-${currentIndex * 100}%, 0, 0)`;
    onSlideChange(currentIndex);
  };

  const onPointerDown = (e) => {
    if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    activePointerId = e.pointerId;
    isHorizontalSwipe = false;
    startX = e.clientX;
    startY = e.clientY;
    startTime = performance.now();
    deltaX = 0;
    trackEl.style.transition = 'none';
  };

  const onPointerMove = (e) => {
    if (activePointerId !== e.pointerId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!isHorizontalSwipe && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) {
      isHorizontalSwipe = true;
      try {
        mediaEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic pointers
      }
    }

    if (isHorizontalSwipe) {
      e.stopPropagation();
      const isEdgePull =
        (currentIndex === 0 && dx > 0) || (currentIndex === slideCount - 1 && dx < 0);
      deltaX = isEdgePull ? dx * 0.32 : dx;
      const width = mediaEl.clientWidth || 160;
      const percentOffset = (deltaX / width) * 100;
      trackEl.style.transform = `translate3d(${-currentIndex * 100 + percentOffset}%, 0, 0)`;
    }
  };

  const finishSwipe = (e) => {
    if (activePointerId !== e.pointerId) return;
    activePointerId = null;

    if (mediaEl.hasPointerCapture?.(e.pointerId)) {
      try {
        mediaEl.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    }

    if (isHorizontalSwipe) {
      e.stopPropagation();
      const elapsed = Math.max(16, performance.now() - startTime);
      const velocity = deltaX / elapsed;
      const threshold = (mediaEl.clientWidth || 160) * 0.2;
      const quickFlick = Math.abs(velocity) > 0.35 && Math.abs(deltaX) > 18;

      if ((deltaX < -threshold || (quickFlick && deltaX < 0)) && currentIndex < slideCount - 1) {
        goToSlide(currentIndex + 1);
      } else if ((deltaX > threshold || (quickFlick && deltaX > 0)) && currentIndex > 0) {
        goToSlide(currentIndex - 1);
      } else {
        goToSlide(currentIndex);
      }
    } else {
      trackEl.style.transition = 'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)';
    }

    deltaX = 0;
    isHorizontalSwipe = false;
  };

  mediaEl.addEventListener('pointerdown', onPointerDown);
  mediaEl.addEventListener('pointermove', onPointerMove);
  mediaEl.addEventListener('pointerup', finishSwipe);
  mediaEl.addEventListener('pointercancel', finishSwipe);

  // Stop touch horizontal scroll leakage from photo swipe into outer rail
  let touchStartX = 0;
  let touchStartY = 0;
  mediaEl.addEventListener('touchstart', (e) => {
    if (e.target.closest('button')) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  mediaEl.addEventListener('touchmove', (e) => {
    const dx = Math.abs(e.touches[0].clientX - touchStartX);
    const dy = Math.abs(e.touches[0].clientY - touchStartY);
    if (dx > 7 && dx > dy) {
      e.stopPropagation();
    }
  }, { passive: true });

  return goToSlide;
}

export function initHorizontalDragScroll(railEl) {
  if (!railEl) return;
  let isDown = false;
  let dragged = false;
  let startX = 0;
  let lastX = 0;
  let lastTime = 0;
  let velocity = 0;
  let startScrollLeft = 0;
  let rafId = 0;

  const stopInertia = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const runInertia = () => {
    if (Math.abs(velocity) < 0.25) {
      railEl.style.scrollSnapType = '';
      rafId = 0;
      return;
    }
    railEl.scrollLeft -= velocity;
    velocity *= 0.92;
    rafId = requestAnimationFrame(runInertia);
  };

  railEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.target.closest('.card-media') || e.target.closest('button')) return;
    stopInertia();
    isDown = true;
    dragged = false;
    startX = lastX = e.clientX;
    lastTime = performance.now();
    velocity = 0;
    startScrollLeft = railEl.scrollLeft;
    railEl.style.scrollSnapType = 'none';
    railEl.style.cursor = 'grabbing';
  });

  window.addEventListener('pointermove', (e) => {
    if (!isDown) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 6) dragged = true;
    const now = performance.now();
    const dt = Math.max(8, now - lastTime);
    velocity = ((e.clientX - lastX) / dt) * 16;
    lastX = e.clientX;
    lastTime = now;
    railEl.scrollLeft = startScrollLeft - dx;
  });

  window.addEventListener('pointerup', () => {
    if (!isDown) return;
    isDown = false;
    railEl.style.cursor = 'grab';
    if (dragged && Math.abs(velocity) > 0.4) {
      rafId = requestAnimationFrame(runInertia);
    } else {
      railEl.style.scrollSnapType = '';
    }
  });

  railEl.addEventListener('click', (e) => {
    if (dragged) {
      e.preventDefault();
      e.stopPropagation();
      dragged = false;
    }
  }, true);
}
