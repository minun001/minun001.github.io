(function () {
  "use strict";

  const diagram = document.querySelector("[data-tgca-approach]");
  if (!diagram || typeof window.matchMedia !== "function") return;

  const play = diagram.querySelector("[data-tgca-play]");
  const scene = diagram.querySelector("[data-tgca-scene]");
  const reveal = diagram.querySelector("[data-tgca-reveal]");
  if (!play || !scene || !reveal || typeof window.requestAnimationFrame !== "function" || typeof window.cancelAnimationFrame !== "function") return;

  const near = Number(reveal.getAttribute("data-near-y"));
  const far = Number(reveal.getAttribute("data-far-y"));
  if (!Number.isFinite(near) || !Number.isFinite(far) || near <= far || far < 0) return;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = null;
  let hasPlayed = false;

  function stop() {
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    reveal.setAttribute("y", "0");
    diagram.removeAttribute("data-tgca-playing");
  }

  function start() {
    if (motion.matches || document.hidden) return;
    stop();
    hasPlayed = true;
    diagram.setAttribute("data-tgca-playing", "");
    reveal.setAttribute("y", String(near));
    let started;
    function draw(now) {
      if (started === undefined) started = now;
      const progress = (now - started) / 1050;
      if (progress >= 1) {
        stop();
        return;
      }
      // The forecast goes into the distance; move the clip edge toward the horizon.
      const eased = progress * (2 - progress);
      reveal.setAttribute("y", (near + (far - near) * eased).toFixed(2));
      frame = window.requestAnimationFrame(draw);
    }
    frame = window.requestAnimationFrame(draw);
  }

  function syncMotionPreference() {
    play.hidden = motion.matches;
    if (motion.matches) stop();
  }

  scene.addEventListener("editorial-motion-enter", () => { if (!hasPlayed) start(); }, { once: true });
  play.addEventListener("click", start);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  window.addEventListener("pagehide", stop);
  if (typeof motion.addEventListener === "function") motion.addEventListener("change", syncMotionPreference);
  else motion.addListener?.(syncMotionPreference);
  syncMotionPreference();
})();
