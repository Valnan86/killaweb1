document.addEventListener('DOMContentLoaded', () => {
  const carousels = document.querySelectorAll('.carousel');

  carousels.forEach(carousel => {
    const track = carousel.querySelector('.carousel-track');
    const slides = Array.from(track.children);
    const prev = carousel.querySelector('.carousel-prev');
    const next = carousel.querySelector('.carousel-next');
    const dotsNav = carousel.querySelector('.carousel-dots');

    let currentIndex = 0;
    let intervalId = null;
    const slideCount = slides.length;

    function goTo(index) {
      currentIndex = (index + slideCount) % slideCount;
      const offset = -currentIndex * 100;
      track.style.transform = `translateX(${offset}%)`;
      updateDots();
    }

  function nextSlide() { goTo(currentIndex + 1); }
  function prevSlide() { goTo(currentIndex - 1); }

    function updateDots() {
      if (!dotsNav) return;
      const dots = Array.from(dotsNav.children);
      dots.forEach((d, i) => d.classList.toggle('active', i === currentIndex));
    }

    if (next) next.addEventListener('click', () => { nextSlide(); resetAutoplay(); });
    if (prev) prev.addEventListener('click', () => { prevSlide(); resetAutoplay(); });

    // --- touch / pointer drag support ---
    let isDragging = false;
    let startX = 0;
    let currentTranslate = 0; // percent
    let rafId = null;

    function setTranslate(percent) {
      track.style.transform = `translateX(${percent}%)`;
    }

    // track movement and time for velocity (inercia)
    let lastX = 0;
    let lastTime = 0;

    function onPointerDown(e) {
      isDragging = true;
      startX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
      lastX = startX;
      lastTime = Date.now();
      carousel.classList.add('is-dragging');
      stopAutoplay();
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      const x = e.clientX || (e.touches && e.touches[0].clientX) || 0;
      const dx = x - startX;
      const dxPercent = (dx / carousel.clientWidth) * 100;
      const offset = -currentIndex * 100 + dxPercent;
      // track last movement for velocity
      lastX = x;
      lastTime = Date.now();
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => setTranslate(offset));
    }

    function onPointerUp(e) {
      if (!isDragging) return;
      isDragging = false;
      carousel.classList.remove('is-dragging');
      const x = (e.clientX || (e.changedTouches && e.changedTouches[0].clientX) || lastX);
      const dx = x - startX;
      const dt = Math.max(1, Date.now() - lastTime); // ms
      const velocity = dx / dt; // px per ms
      // velocity threshold (px/ms) and dx threshold
      const velocityThreshold = 0.6; // fast swipe
      const dxThreshold = Math.max(30, carousel.clientWidth * 0.12); // px

      if (Math.abs(velocity) > velocityThreshold) {
        // swipe direction by velocity
        if (velocity < 0) nextSlide(); else prevSlide();
      } else if (dx < -dxThreshold) {
        nextSlide();
      } else if (dx > dxThreshold) {
        prevSlide();
      } else {
        goTo(currentIndex);
      }

      resetAutoplay();
    }

    // Pointer events: support desktop and touch
    track.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    // Also support touch as fallback
    track.addEventListener('touchstart', onPointerDown, { passive: true });
    window.addEventListener('touchmove', onPointerMove, { passive: true });
    window.addEventListener('touchend', onPointerUp, { passive: true });

    if (dotsNav) {
      slides.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.className = 'carousel-dot';
        if (i === 0) dot.classList.add('active');
        dot.addEventListener('click', () => { goTo(i); resetAutoplay(); });
        dotsNav.appendChild(dot);
      });
    }

    function startAutoplay() {
      if (carousel.dataset.autoplay === 'false') return;
      intervalId = setInterval(nextSlide, parseInt(carousel.dataset.interval) || 4000);
    }
    function stopAutoplay() { if (intervalId) { clearInterval(intervalId); intervalId = null; } }
    function resetAutoplay() { stopAutoplay(); startAutoplay(); }

    carousel.addEventListener('mouseenter', stopAutoplay);
    carousel.addEventListener('mouseleave', startAutoplay);

    goTo(0);
    startAutoplay();
  });
});
