(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", () => {
    const content = document.getElementById("main-content");
    if (!content || typeof window.matchMedia !== "function" || typeof window.IntersectionObserver !== "function") return;

    const pending = new Set(content.querySelectorAll("[data-editorial-motion], [data-motion-on-enter]"));
    if (!pending.size) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const active = new Map();
    const playingAttribute = "data-editorial-motion-active";
    let observing = false;

    function clearEffect(target) {
      window.clearTimeout(active.get(target));
      active.delete(target);
      target.removeAttribute(playingAttribute);
    }

    const observer = new window.IntersectionObserver((entries) => {
      if (!observing || document.hidden || motion.matches) return;

      for (const entry of entries) {
        const target = entry.target;
        const playback = target.hasAttribute("data-motion-on-enter");
        if (!entry.isIntersecting || (playback && entry.intersectionRatio < .6) || !pending.delete(target)) continue;

        observer.unobserve(target);
        if (target.hasAttribute("data-editorial-motion")) {
          target.setAttribute(playingAttribute, "");
          // Remove the trigger after the longest sequence, so a preference change cannot replay it.
          active.set(target, window.setTimeout(() => clearEffect(target), 700));
        }
        if (playback) target.dispatchEvent(new Event("editorial-motion-enter"));
      }
      if (!pending.size) {
        observer.disconnect();
        observing = false;
      }
    }, { rootMargin: "0px 0px -24px 0px", threshold: [.01, .6] });

    function pause() {
      observer.disconnect();
      observing = false;
      active.forEach((_, target) => clearEffect(target));
    }

    function sync() {
      if (document.hidden || motion.matches) {
        pause();
      } else if (!observing && pending.size) {
        observing = true;
        pending.forEach((target) => observer.observe(target));
      }
    }

    if (typeof motion.addEventListener === "function") motion.addEventListener("change", sync);
    else motion.addListener?.(sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", sync);
    sync();
  }, { once: true });
})();
