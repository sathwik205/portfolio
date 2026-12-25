/* APP
 * Starts the stage, and looks after the header, dialogs, motion setting and sound.
 */
(async () => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;

  // ---- Motion setting: follows the system, can be changed in the header
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  let choice = null;
  try {
    choice = localStorage.getItem("motion");
  } catch {}
  const isStill = () => (choice ? choice === "still" : system.matches);
  let stage = null;
  const motionButtons = document.querySelectorAll("[data-motion]");
  function applyMotion() {
    const still = isStill();
    root.classList.toggle("still", still);
    for (const b of motionButtons) {
      b.textContent = still ? "Play motion" : "Pause motion";
      b.setAttribute("aria-pressed", String(still));
    }
    if (stage) stage.still = still;
  }
  for (const b of motionButtons)
    b.addEventListener("click", () => {
      choice = isStill() ? "moving" : "still";
      try {
        localStorage.setItem("motion", choice);
      } catch {}
      applyMotion();
    });
  system.addEventListener("change", applyMotion);
  applyMotion();

  // ---- Dialog and messages
  const facts = $("#facts");
  $("#facts-open").addEventListener("click", () => facts.showModal());
  facts.querySelector(".close").addEventListener("click", () => facts.close());
  facts.addEventListener("click", (e) => e.target === facts && facts.close());
  let hush;
  window.toast = (text) => {
    $("#toast").textContent = text;
    $("#toast").classList.add("show");
    clearTimeout(hush);
    hush = setTimeout(() => $("#toast").classList.remove("show"), 2600);
  };

  // ---- Header colour follows the ground beneath it; headings stretch into place
  const bar = $("#top-bar");
  const grounds = [...document.querySelectorAll("[data-ground]")];
  const themeColor = $('meta[name="theme-color"]');
  let current = "";
  function header() {
    let ground = grounds[0].dataset.ground;
    for (const g of grounds) if (g.getBoundingClientRect().top < 40) ground = g.dataset.ground;
    if (ground === current) return;
    current = ground;
    bar.dataset.on = ground;
    if (stage) themeColor.content = stage.PALETTE[ground];
  }
  addEventListener("scroll", header, { passive: true });
  header();

  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          e.target.classList.add("seen");
          seen.unobserve(e.target);
        }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  document
    .querySelectorAll("section h2, .statement, .metrics")
    .forEach((el) => seen.observe(el));

  // ---- Start drawing once the typeface is in, because the hero line hugs the letters
  try {
    await Promise.race([
      document.fonts.load("800 100px 'Anek Latin'"),
      new Promise((r) => setTimeout(r, 1800)),
    ]);
    stage = window.startStage();
  } catch (error) {
    console.warn("Drawing is unavailable:", error);
  }
  if (!stage) {
    root.classList.add("no-gl");
    return;
  }
  root.classList.add("gl");
  applyMotion();
  window.makeScenes(stage);
  stage.run();
  current = "";
  header();
  window.STAGE = stage;
})();
