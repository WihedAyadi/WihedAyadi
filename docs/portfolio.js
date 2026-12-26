(() => {
  "use strict";

  const header = document.querySelector(".masthead");
  const links = [...header.querySelectorAll("nav a")];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  let pendingFrame = false;
  let selected = 0;

  function syncNavigation() {
    const focusLine = window.innerHeight * .42;
    let current = 0;
    for (let i = 1; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top <= focusLine) current = i;
    }
    if (selected !== current) {
      links[selected].removeAttribute("aria-current");
      links[current].setAttribute("aria-current", "location");
      selected = current;
    }
    header.classList.toggle("scrolled", window.scrollY > 30);
    pendingFrame = false;
  }

  function scheduleNavigation() {
    if (pendingFrame) return;
    pendingFrame = true;
    requestAnimationFrame(syncNavigation);
  }
  syncNavigation();
  window.addEventListener("scroll", scheduleNavigation, {passive: true});
  window.addEventListener("resize", scheduleNavigation);
  window.addEventListener("pageshow", scheduleNavigation);

  const controls = document.querySelector(".motion");
  const toggleMotion = controls.querySelector("button");
  const forcedColors = matchMedia("(forced-colors: active)");
  let stopped = false;
  let cutting = false;
  const game = document.querySelector("#game");

  function updateMotion() {
    const inactive = stopped || motion.matches || forcedColors.matches;
    const backgroundPaused = inactive || game.open || cutting;
    document.body.classList.toggle("is-paused", stopped);
    toggleMotion.title = stopped ? "Resume motion" : "Pause motion";
    toggleMotion.setAttribute("aria-label", toggleMotion.title);
    controls.hidden = motion.matches || forcedColors.matches;
    window.heroAura?.setPaused(backgroundPaused);
    window.projectArt?.setPaused(backgroundPaused);
    if (inactive && cutting) window.swordCut?.finish();
  }
  toggleMotion.addEventListener("click", () => {
    stopped = !stopped;
    updateMotion();
    window.portfolioSound?.play("ring");
  });
  motion.addEventListener("change", updateMotion);
  forcedColors.addEventListener("change", updateMotion);
  updateMotion();

  if (customElements.get("orbit-puzzle") && game.showModal) {
    const buttons = document.querySelectorAll("[data-play]");
    let puzzle;
    buttons.forEach(button => {
      button.hidden = false;
      button.addEventListener("click", () => {
        if (!puzzle) {
          puzzle = document.createElement("orbit-puzzle");
          game.querySelector(".puzzle-slot").append(puzzle);
          puzzle.addEventListener("ringchange",event => window.portfolioSound?.play(event.detail));
        }
        game.showModal();
        game.scrollTop = 0;
        window.portfolioSound?.play("open");
        updateMotion();
      });
    });
    game.querySelector(".close").addEventListener("click", () => game.close());
    game.addEventListener("click", event => {
      if (event.target === game) game.close();
    });
    game.addEventListener("close", () => {
      window.portfolioSound?.play("close");
      updateMotion();
    });
  }

  function canAnimate() {
    return !stopped && !motion.matches && !forcedColors.matches;
  }

  // Ordinary anchor navigation remains available even if a drawing API fails.
  for (const link of document.querySelectorAll('a[href="#work"]:not(.skip)')) {
    link.addEventListener("click", event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey ||
          event.altKey || event.button || cutting || !canAnimate() || !window.swordCut ||
          scrollY > Math.min(100, innerHeight * .13)) return;
      if (!document.querySelector(".hero-art img").naturalWidth) return;
      event.preventDefault();
      cutting = true;
      updateMotion();
      const done = () => {
        cutting = false;
        updateMotion();
        syncNavigation();
      };
      try {
        window.swordCut.start(done);
      } catch {
        done();
        location.hash = "work";
      }
    });
  }
})();
