(function () {
  "use strict";

  const diagram = document.querySelector("[data-tgca-approach]");
  if (!diagram || typeof window.matchMedia !== "function") return;

  const play = diagram.querySelector("[data-tgca-play]");
  const reveal = diagram.querySelector("[data-tgca-reveal]");
  if (!play || !reveal || typeof reveal.animate !== "function") return;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let animation;

  function syncMotionPreference() {
    play.hidden = motion.matches;
    if (motion.matches) animation?.cancel();
  }

  play.addEventListener("click", () => {
    if (motion.matches) return;
    animation?.cancel();
    animation = reveal.animate(
      [{ strokeDashoffset: "1" }, { strokeDashoffset: "0" }],
      { duration: 650, easing: "ease-out" }
    );
  });
  syncMotionPreference();
  motion.addEventListener?.("change", syncMotionPreference);
})();
