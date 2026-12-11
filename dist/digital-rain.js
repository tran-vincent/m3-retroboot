// M3 code rain: falling glyph animation for themes that set
// `m3-code-rain: "1"` (used by M3 Digital Rain Live, dark mode).
// Dashboards only; pauses when the tab is hidden; off for reduced-motion.
// To undo: delete this dashboard resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/digital-rain.js?v=N.
// Depends on: Theme switch m3-code-rain.
// Turn off for one browser: Control Panels > Extensions Manager > "Digital Rain" (id "rain").
// Provides (window globals): window.__m3CodeRain.
// Saved settings (localStorage / Home Assistant user data): m3-extensions-off.
//
// Code map (in file order):
//   wanted — Checks whether the theme asks for code rain.
//   build — Creates the canvas.
//   resize — Resizes the canvas.
//   frame — Draws one frame.
//   start — Starts the animation.
//   stop — Stops it.
//
// Debugging:
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3CodeRain) return;
  // Extensions Manager (Control Panels) can turn this off for this browser.
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("rain")) return; } catch (e) { /* ignore */ }
  window.__m3CodeRain = true;

  const GLYPHS =
    "ｦｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ" +
    "0123456789" + "Z:・.\"=*+-<>¦|╌çｸﾘ日";
  const NON_DASHBOARD = /^\/(config|developer-tools|profile|history|logbook|map|media-browser|todo|calendar|marketplace|hassio|energy|auth)(\/|$)/;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let canvas = null, ctx = null, drops = [], size = 16, raf = 0, last = 0, running = false;

  const css = (name) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  // Checks whether the theme asks for code rain.
  function wanted() {
    return css("--m3-code-rain") === "1" &&
      !NON_DASHBOARD.test(location.pathname) &&
      !reduceMotion.matches && !document.hidden;
  }

  // Creates the canvas.
  function build() {
    canvas = document.createElement("canvas");
    canvas.id = "m3-code-rain";
    Object.assign(canvas.style, {
      position: "fixed", inset: "0", width: "100vw", height: "100vh",
      pointerEvents: "none", zIndex: "1", mixBlendMode: "screen",
      opacity: css("--m3-code-rain-opacity") || "0.5",
      transition: "opacity 0.6s ease",
    });
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    resize();
  }

  // Resizes the canvas.
  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    size = innerWidth < 600 ? 14 : 18;
    const cols = Math.ceil(innerWidth / size);
    drops = Array.from({ length: cols }, (_, i) => drops[i] ?? -Math.random() * 60);
  }

  const pick = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

  // Draws one frame.
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 55) return; // about 18 frames per second
    last = t;
    // Fade what is already drawn, leaving the canvas transparent elsewhere.
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, 0.09)";
    ctx.fillRect(0, 0, innerWidth, innerHeight);
    ctx.globalCompositeOperation = "source-over";
    ctx.font = `${size}px 'Share Tech Mono', 'MS Gothic', monospace`;
    ctx.textBaseline = "top";
    const color = css("--m3-code-rain-color") || "#00ff41";
    for (let i = 0; i < drops.length; i++) {
      const y = drops[i] * size;
      if (y >= 0) {
        const x = i * size;
        // Bright head glyph, green trail glyph just above it.
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.6;
        ctx.fillText(pick(), x, y - size);
        ctx.fillStyle = "#b8f5c4";
        ctx.globalAlpha = 0.75;
        if (Math.random() < 0.5) {
          ctx.save(); ctx.translate(x + size, y); ctx.scale(-1, 1);
          ctx.fillText(pick(), 0, 0); ctx.restore();
        } else {
          ctx.fillText(pick(), x, y);
        }
      }
      if (y > innerHeight && Math.random() > 0.975) drops[i] = -Math.random() * 20;
      else drops[i] += 1;
    }
    ctx.globalAlpha = 1;
  }

  // Starts the animation.
  function start() {
    if (running) return;
    running = true;
    if (!canvas) build();
    canvas.style.display = "block";
    canvas.style.opacity = css("--m3-code-rain-opacity") || "0.3";
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  // Stops it.
  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    if (canvas) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      canvas.style.display = "none";
    }
  }

  const sync = () => (wanted() ? start() : stop());

  window.addEventListener("resize", resize);
  window.addEventListener("location-changed", () => setTimeout(sync, 200));
  window.addEventListener("popstate", () => setTimeout(sync, 200));
  document.addEventListener("visibilitychange", sync);
  reduceMotion.addEventListener?.("change", sync);
  new MutationObserver(() => requestAnimationFrame(sync))
    .observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class"] });
  setTimeout(sync, 500);
  setInterval(sync, 5000); // catches theme or dark-mode switches
})();
