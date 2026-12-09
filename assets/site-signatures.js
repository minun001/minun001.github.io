(function () {
  function initializeSignatures() {
    var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var signatures = new Map();
    var yearPulses = new Map();
    var bookmark = document.querySelector('[data-publication-bookmark]');
    var yearNav = document.querySelector('[data-news-year-nav]');
    var yearTrack = yearNav && yearNav.querySelector('[data-news-year-track]');
    var yearLinks = Array.from(document.querySelectorAll('.news-jump a[href^="#"]'));
    var bookmarkTimer = null;
    var pickedYear = null;
    var pendingYear = null;
    var suspended = false;
    document.querySelectorAll('[data-page-signature]').forEach(function (button) {
      signatures.set(button, {
        enabled: button.hasAttribute('data-signature-autoplay'),
        visible: false,
        label: button.getAttribute('data-signature-label') || 'animation'
      });
    });
    var arrival = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.target !== pendingYear || !entry.isIntersecting) return;
        arrival.disconnect();
        pendingYear = null;
        pulseYear(entry.target);
      });
    }, { rootMargin: '-90px 0px -10% 0px', threshold: .5 }) : null;
    var visibility = signatures.size && typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var state = signatures.get(entry.target);
        if (!state) return;
        state.visible = entry.isIntersecting && entry.intersectionRatio >= .5;
        updatePlayback(entry.target, state);
      });
    }, { threshold: .5 }) : null;

    function canAnimate() {
      return !motion.matches && !document.hidden && !suspended;
    }

    function updatePlayback(button, state) {
      button.classList.toggle('is-playing', state.enabled && state.visible && canAnimate());
    }

    function updateControl(button, state) {
      var action = (state.enabled ? 'Pause ' : 'Play ') + state.label;
      button.classList.toggle('is-enabled', state.enabled);
      button.setAttribute('aria-label', action);
      button.setAttribute('title', action);
    }

    function syncPlayback() {
      signatures.forEach(function (state, button) {
        if (!visibility && canAnimate()) {
          var rect = button.getBoundingClientRect();
          var width = Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0);
          var height = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
          state.visible = width > 0 && height > 0 && width * height >= rect.width * rect.height / 2;
        }
        updatePlayback(button, state);
      });
    }

    function cancelArrival() {
      if (arrival) arrival.disconnect();
      pendingYear = null;
    }

    function stopYearPulses() {
      cancelArrival();
      yearPulses.forEach(function (timer, target) {
        window.clearTimeout(timer);
        target.classList.remove('is-year-pulsing');
        target.removeAttribute('aria-busy');
      });
      yearPulses.clear();
    }

    function stopBookmark() {
      if (!bookmark) return;
      if (bookmarkTimer !== null) window.clearTimeout(bookmarkTimer);
      bookmarkTimer = null;
      bookmark.classList.remove('is-bookmark-playing');
    }

    function playBookmark() {
      if (!canAnimate() || bookmarkTimer !== null) return;
      bookmark.classList.add('is-bookmark-playing');
      bookmarkTimer = window.setTimeout(stopBookmark, 1050);
    }

    function updateYearTrack() {
      var available = yearLinks.filter(function (link) { return !link.hidden; });
      yearNav.style.setProperty('--news-year-visible', available.length || 1);
      yearTrack.hidden = available.length === 0;
      return available;
    }

    function resetYearTrack() {
      if (!yearTrack) return;
      updateYearTrack();
      if (pickedYear) pickedYear.removeAttribute('data-news-year-picked');
      pickedYear = null;
      yearTrack.classList.remove('is-year-drawing');
      yearTrack.style.setProperty('--news-year-progress', 0);
    }

    function drawYearTrack(link) {
      if (!yearTrack) return;
      var available = updateYearTrack();
      var index = available.indexOf(link);
      if (index < 0) return;
      if (pickedYear) pickedYear.removeAttribute('data-news-year-picked');
      pickedYear = link;
      link.setAttribute('data-news-year-picked', '');
      yearTrack.classList.remove('is-year-drawing');
      // The rail ends at the last visible dot, halfway through the last link.
      yearTrack.style.setProperty('--news-year-progress', (index + .5) / (available.length - .5));
      if (!canAnimate()) return;
      // Commit the reset so clicking the same year can replay the line.
      void yearTrack.offsetWidth;
      yearTrack.classList.add('is-year-drawing');
    }

    function stopTransientEffects() {
      stopBookmark();
      stopYearPulses();
      if (yearTrack) yearTrack.classList.remove('is-year-drawing');
    }

    function pulseYear(target) {
      if (!canAnimate() || yearPulses.has(target)) return;
      target.classList.add('is-year-pulsing');
      target.setAttribute('aria-busy', 'true');
      yearPulses.set(target, window.setTimeout(function () {
        target.classList.remove('is-year-pulsing');
        target.removeAttribute('aria-busy');
        yearPulses.delete(target);
      }, 1400));
    }

    function syncMotion() {
      stopTransientEffects();
      signatures.forEach(function (_, button) { button.hidden = motion.matches; });
      if (bookmark) bookmark.hidden = motion.matches;
      syncPlayback();
    }

    signatures.forEach(function (state, button) {
      updateControl(button, state);
      button.addEventListener('click', function () {
        if (!canAnimate()) return;
        state.enabled = !state.enabled;
        updateControl(button, state);
        updatePlayback(button, state);
      });
      if (visibility) visibility.observe(button);
    });
    if (!visibility && signatures.size) {
      window.addEventListener('scroll', syncPlayback, { passive: true });
      window.addEventListener('resize', syncPlayback);
    }
    if (bookmark) {
      bookmark.addEventListener('mouseenter', playBookmark);
      bookmark.addEventListener('focus', playBookmark);
      bookmark.addEventListener('click', playBookmark);
    }
    yearLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        cancelArrival();
        if (link.hidden || link.getAttribute('aria-disabled') === 'true') return;
        var year = document.getElementById(link.getAttribute('href').slice(1));
        if (!year || year.hidden) return;
        var target = year.querySelector('[data-news-item]:not([hidden])');
        if (!target) return;
        drawYearTrack(link);
        if (!canAnimate()) return;
        // Wait until the destination is visible; a long year jump must not play offscreen.
        if (arrival) {
          pendingYear = target;
          arrival.observe(target);
        } else {
          pulseYear(target);
        }
      });
    });
    document.querySelectorAll('[data-news-filter]').forEach(function (button) {
      button.addEventListener('click', function () {
        stopYearPulses();
        resetYearTrack();
      });
    });
    if (typeof motion.addEventListener === 'function') motion.addEventListener('change', syncMotion);
    else if (typeof motion.addListener === 'function') motion.addListener(syncMotion);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopTransientEffects();
      syncPlayback();
    });
    window.addEventListener('pagehide', function () {
      suspended = true;
      stopTransientEffects();
      syncPlayback();
    });
    window.addEventListener('pageshow', function () {
      suspended = false;
      syncPlayback();
    });
    resetYearTrack();
    syncMotion();
  }
  document.addEventListener('DOMContentLoaded', initializeSignatures);
})();
