// Platinum Startup: a Mac OS 9-style startup sequence when you open the Mac OS 9 dashboard.
// Plays when the page loads on that dashboard or when you switch to it from another
// dashboard or page, never when you change views inside it. Three stages, laid out like
// the user's 640x480 Mac OS 9 screenshots and placed on the screen by position only:
//   1. gray screen (#888) with the happy computer centered (1.4 s)
//   2. the "HA OS 9" box, centered, 30% of the free height above it: Home Assistant logo in
//      the classic two-tone blue, "HA OS 9" and "Welcome to HA OS 9" (1.2 s)
//   3. desktop color, the box saying "Starting Up…" with its progress bar filling, and the
//      extension icons appearing one by one along the bottom-left (2.4 s)
// then the dashboard. Click or press a key to skip.
// The box, logo, text and progress bar are drawn in code (all text is live text, so it stays
// sharp). The happy computer and extension icons are the user's own copies cut from their
// screenshots, /config/www/os9-icons/boot-happy.png and boot-extensions.png (not shipped in
// the repo); without them those two parts are left out.
// Needs the M3 RetroBoot theme (m3-titlebar: "1"). To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-startup.js?v=N.
// Depends on: Theme switch m3-titlebar; the mac-os-9 dashboard (DASHBOARDS). Images in
//     /config/www/os9-icons/ optional.
// Turn off for one browser: Control Panels > Extensions Manager > "Startup Screen" (id "startup").
// Provides (window globals): window.__m3Startup, window.__m3StartupPlay.
// Saved settings (localStorage / Home Assistant user data): m3-extensions-off.
//
// Code map (in file order):
//   bar — Paints the progress bar on its canvas (repainted only when it grows a pixel; Dec 11:
//     was a new SVG background per frame, which flickered).
//   boxArt — Draws the gray startup box pixel for pixel.
//   fitTitle — Positions the "HA OS 9" title.
//   play — Runs the three startup stages.
//
// Debugging:
//   • window.__m3StartupPlay() replays the startup for testing.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Startup) return;
  // Extensions Manager (Control Panels) can turn this off for this browser.
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("startup")) return; } catch (e) { /* ignore */ }
  window.__m3Startup = true;

  const DASHBOARDS = ["mac-os-9"]; // dashboards (url paths) that play the startup sequence
  const DIR = "/local/os9-icons/";
  const T1 = 1400, T2 = 1200, T3 = 2400;
  const BOX_W = 338, BOX_H = 259;
  // Extension icons in boot-extensions.png: [left x, width] of each, 26px tall, 6px from the bottom.
  const EXT = [[6, 26], [38, 26], [70, 26], [103, 25], [134, 26], [166, 26], [199, 24], [230, 26], [263, 25]];

  const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${body}</svg>`)}")`;
  // Progress bar, pixel for pixel from the screenshot (130x11; 126x8 inside), painted straight
  // onto a canvas each frame (a new SVG picture per frame made the bar flicker while it decoded).
  function bar(ctx, p) {
    ctx.clearRect(0, 0, 130, 11);
    const R = (x, y, w, h, c) => { if (w > 0 && h > 0) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); } };
    R(0, 0, 129, 1, "#aaa"); R(0, 0, 1, 11, "#aaa");
    R(1, 1, 128, 1, "#000"); R(1, 10, 128, 1, "#000"); R(1, 1, 1, 10, "#000"); R(128, 1, 1, 10, "#000"); R(129, 1, 1, 10, "#fff");
    R(2, 2, 125, 1, "#888"); R(127, 2, 1, 1, "#bbb"); R(2, 3, 125, 6, "#bbb"); R(127, 3, 1, 7, "#ddd"); R(2, 9, 126, 1, "#ddd");
    const n = Math.max(0, Math.min(126, Math.round(126 * p)));
    if (n >= 2) {
      R(2, 2, 1, 8, "#6666c5");
      ["#333393", "#9999f8", "#ccccfb", "#eeeeee", "#ccccfb", "#9999f8", "#333393", "#000051"].forEach((c, i) => R(3, 2 + i, n - 2, 1, c));
      R(2 + n - 1, 2, 1, 1, "#333393"); R(2 + n - 1, 3, 1, 7, "#000051");
      if (n < 126) { R(2 + n, 2, 1, 8, "#000"); if (n < 125) R(3 + n, 2, 1, 8, "#555"); if (n < 124) R(4 + n, 2, 1, 8, "#888"); }
    }
    return n;
  }

  // The box, pixel for pixel from the screenshot (338x259): black line, white/#aaa bevel,
  // #ddd face, and a white panel sunk into it (#aaa above/left, white to the right).
  function boxArt() {
    const r = [], R = (x, y, w, h, c) => r.push(`<rect x='${x}' y='${y}' width='${w}' height='${h}' fill='${c}'/>`);
    R(0, 0, 338, 259, "#000"); R(1, 1, 335, 1, "#fff"); R(336, 1, 1, 1, "#eee"); R(1, 2, 1, 255, "#fff"); R(1, 257, 1, 1, "#eee");
    R(2, 2, 334, 255, "#ddd"); R(336, 2, 1, 256, "#aaa"); R(2, 257, 335, 1, "#aaa");
    R(28, 21, 280, 1, "#aaa"); R(28, 22, 1, 178, "#aaa"); R(29, 22, 279, 178, "#000"); R(30, 23, 277, 176, "#fff"); R(308, 22, 1, 178, "#fff");
    return svg(338, 259, r.join(""));
  }
  // Home Assistant logo (their SVG) in the two-tone blue of the classic face logo, with the
  // same 1-pixel dither: the house in the left half's blues, the circuit tree in the right half's.
  const LOGO = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512' width='84' height='84' shape-rendering='crispEdges'>
    <defs><pattern id='dk' width='2' height='2' patternUnits='userSpaceOnUse' patternTransform='scale(6.0952)'><rect width='2' height='2' fill='#6666c5'/><rect width='1' height='1' fill='#4065c5'/><rect x='1' y='1' width='1' height='1' fill='#4065c5'/></pattern>
    <pattern id='lt' width='2' height='2' patternUnits='userSpaceOnUse' patternTransform='scale(6.0952)'><rect width='2' height='2' fill='#aaaaaa'/><rect width='1' height='1' fill='#7198f8'/><rect x='1' y='1' width='1' height='1' fill='#7198f8'/></pattern></defs>
    <path d='M512 473.3c0 17.6-14.4 32-32 32H32c-17.6 0-32-14.4-32-32v-192c0-17.6 10.2-42.2 22.6-54.6L233.4 16c12.4-12.4 32.8-12.4 45.2 0l210.8 210.8c12.4 12.4 22.6 37 22.6 54.6z' fill='url(#lt)'/>
    <path d='M489.4 226.7 278.6 16c-12.4-12.4-32.8-12.4-45.2 0L22.6 226.7C10.2 239.1 0 263.7 0 281.3v192c0 17.6 14.4 32 32 32h196.8l-86.7-86.7c-4.5 1.5-9.2 2.4-14.2 2.4-24.1 0-43.7-19.6-43.7-43.7s19.6-43.7 43.7-43.7 43.7 19.6 43.7 43.7c0 5-.9 9.7-2.4 14.2l67.5 67.5V211.8c-14.5-7.1-24.5-22-24.5-39.2 0-24.1 19.6-43.7 43.7-43.7s43.7 19.6 43.7 43.7c0 17.2-10 32.1-24.5 39.2v173.4l67.1-67.1c-1.3-4.2-2-8.6-2-13.2 0-24.1 19.6-43.7 43.7-43.7s43.7 19.6 43.7 43.7-19.6 43.7-43.7 43.7c-5.3 0-10.4-1-15.1-2.8l-93.7 93.7v65.9H480c17.6 0 32-14.4 32-32v-192c0-17.6-10.2-42.2-22.6-54.7' fill='url(#dk)'/></svg>`;

  const STYLE = `
    .m3boot { position: fixed; inset: 0; z-index: 2147483600; background: #888888; cursor: default; overflow: hidden; }
    .m3boot.s3 { background: #9999c8; }
    .m3boot .happy { position: absolute; width: 21px; height: 26px; background: url("${DIR}boot-happy.png?v=1") 0 0 / 21px 26px; image-rendering: pixelated; }
    .m3boot .box { position: absolute; width: ${BOX_W}px; height: ${BOX_H}px; background: ${boxArt()} 0 0 / ${BOX_W}px ${BOX_H}px no-repeat; image-rendering: pixelated; }
    /* Logo where the face logo was: 84x84, centered at x 168, from y 40 */
    .m3boot .logo { position: absolute; left: 126px; top: 40px; width: 84px; height: 84px; }
    .m3boot .logo svg { display: block; width: 84px; height: 84px; }
    /* Status line ("Welcome to HA OS 9" / "Starting Up…"), live text, baseline 224px down the box */
    .m3boot .msg { position: absolute; left: 0; width: 334px; text-align: center; white-space: nowrap; color: #000;
      font-family: 'Charcoal Pixel', 'RetroBoot System', Charcoal, Chicago, Geneva, sans-serif; font-size: 12px; -webkit-font-smoothing: none; font-smooth: never; }
    /* Title ("HA OS 9") drawn as live text where the original logo text was */
    .m3boot .ttl { position: absolute; left: 0; width: 334px; text-align: center; white-space: nowrap; color: #000;
      font-family: 'EB Garamond', Garamond, 'Times New Roman', Times, serif; font-weight: 400; letter-spacing: -0.02em; }
    .m3boot .bar { position: absolute; left: 104px; top: 232px; width: 130px; height: 11px; display: block; image-rendering: pixelated; }
    .m3boot .ext { position: absolute; left: 0; bottom: 6px; height: 26px; width: 292px; background: url("${DIR}boot-extensions.png?v=1") 0 0 / 292px 26px no-repeat;
      image-rendering: pixelated; clip-path: inset(0 100% 0 0); }
  `;

  let artOk = null;
  const checkArt = () => new Promise((res) => {
    if (artOk !== null) return res(artOk);
    const i = new Image(); i.onload = () => res(artOk = true); i.onerror = () => res(artOk = false); i.src = DIR + "boot-happy.png?v=1";
  });
  const themeOn = () => getComputedStyle(document.documentElement).getPropertyValue("--m3-titlebar").trim() === "1";
  const dashOf = () => location.pathname.split("/").filter(Boolean)[0] || "";

  // Title text: capitals 40px tall with their baseline 180px down the box, centered at x 167
  // (where the original logo text sat). Sized from the font's own metrics once it has loaded.
  const TITLE = "HA OS 9", WELCOME = "Welcome to HA OS 9", STARTING = "Starting Up…", FONT = "'EB Garamond', Garamond, 'Times New Roman', Times, serif";
  let titleFit = null;
  // Positions the "HA OS 9" title.
  async function fitTitle() {
    if (titleFit) return titleFit;
    if (!document.querySelector("link[data-m3boot-font]")) {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.m3bootFont = "1";
      l.href = "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400&display=swap"; document.head.appendChild(l);
    }
    try { await Promise.race([Promise.all([document.fonts.load(`100px 'EB Garamond'`), document.fonts.load("12px 'RetroBoot System'"), document.fonts.load("12px 'Charcoal Pixel'")]), new Promise((r) => setTimeout(r, 800))]); } catch (e) { /* ignore */ }
    const c = document.createElement("canvas").getContext("2d");
    c.font = `100px ${FONT}`;
    const m = c.measureText("H");
    const cap = m.actualBoundingBoxAscent || 66, asc = m.fontBoundingBoxAscent || 90, desc = m.fontBoundingBoxDescent || 25;
    const fs = Math.round((40 / cap) * 100 * 10) / 10, k = fs / 100;
    const top = 180 - ((fs - (asc + desc) * k) / 2 + asc * k);
    // Status line: 12px RetroBoot System with its baseline at 224px.
    c.font = "12px 'Charcoal Pixel', 'RetroBoot System', Charcoal, Geneva, sans-serif";
    const sm = c.measureText("S"), sa = sm.fontBoundingBoxAscent || 12, sd = sm.fontBoundingBoxDescent || 4;
    return (titleFit = { fs, top: Math.round(top), msgTop: 224 - sa, msgLh: sa + sd });
  }

  let playing = null;
  // Runs the three startup stages.
  async function play() {
    if (playing) return;
    playing = () => {};
    // Cover the dashboard right away, then load the art.
    const st = document.createElement("style"); st.textContent = STYLE;
    const el = document.createElement("div"); el.className = "m3boot";
    document.body.append(st, el);
    const [art, fit] = await Promise.all([checkArt(), fitTitle()]);
    const timers = [];
    let raf = 0;
    const done = () => {
      timers.forEach(clearTimeout); cancelAnimationFrame(raf);
      window.removeEventListener("keydown", done, true); el.removeEventListener("pointerdown", done);
      el.remove(); st.remove(); playing = null;
    };
    playing = done;
    el.addEventListener("pointerdown", done);
    window.addEventListener("keydown", done, true);
    const vw = window.innerWidth, vh = window.innerHeight;
    const boxAt = (b) => Object.assign(b.style, { left: `${Math.round((vw - BOX_W) / 2)}px`, top: `${Math.max(0, Math.round((vh - BOX_H) * 0.3))}px` });
    const box = (msg) => {
      const b = document.createElement("div"); b.className = "box";
      b.innerHTML = `<div class="logo">${LOGO}</div><div class="ttl"></div><div class="msg"></div>`;
      const t = b.querySelector(".ttl"); t.textContent = TITLE;
      Object.assign(t.style, { top: `${fit.top}px`, fontSize: `${fit.fs}px`, lineHeight: `${fit.fs}px` });
      const m = b.querySelector(".msg"); m.textContent = msg;
      Object.assign(m.style, { top: `${Math.round(fit.msgTop)}px`, lineHeight: `${Math.round(fit.msgLh)}px` });
      boxAt(b); return b;
    };
    // 1. Happy computer
    if (art) {
      const h = document.createElement("div"); h.className = "happy";
      Object.assign(h.style, { left: `${Math.round(vw / 2) - 11}px`, top: `${Math.round(vh / 2) - 13}px` });
      el.appendChild(h);
    }
    // 2. Welcome box
    timers.push(setTimeout(() => { el.replaceChildren(box(WELCOME)); }, art ? T1 : 300));
    // 3. Starting up: desktop color, progress bar, extension icons
    timers.push(setTimeout(() => {
      el.classList.add("s3");
      const b = box(STARTING);
      const br = document.createElement("canvas"); br.className = "bar"; br.width = 130; br.height = 11; b.appendChild(br);
      const ctx = br.getContext("2d"); bar(ctx, 0); let lastN = 0, lastShown = -1; // drawn empty right away
      const ext = document.createElement("div"); ext.className = "ext";
      el.replaceChildren(b);
      if (art) el.appendChild(ext);
      const t0 = performance.now();
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / T3);
        // Repaint only when the bar grows by a pixel, and the icons only when one more appears.
        const n = Math.max(0, Math.min(126, Math.round(126 * p)));
        if (n !== lastN) { lastN = n; bar(ctx, p); }
        const shown = Math.floor(p * EXT.length + 0.0001);
        if (shown !== lastShown) {
          lastShown = shown;
          const right = shown ? EXT[Math.min(shown, EXT.length) - 1] : null;
          ext.style.clipPath = right ? `inset(0 ${292 - (right[0] + right[1])}px 0 0)` : "inset(0 100% 0 0)";
        }
        if (p < 1) raf = requestAnimationFrame(step);
        else timers.push(setTimeout(done, 250));
      };
      raf = requestAnimationFrame(step);
    }, (art ? T1 : 300) + T2));
  }

  // Play on page load in a startup dashboard, and when arriving at one from elsewhere.
  let lastDash = dashOf();
  const maybe = (from) => {
    const d = dashOf();
    if (DASHBOARDS.includes(d) && d !== from && themeOn()) play();
  };
  window.addEventListener("location-changed", () => {
    const from = lastDash; lastDash = dashOf();
    if (lastDash !== from) setTimeout(() => maybe(from), 50);
  });
  window.addEventListener("popstate", () => { const from = lastDash; lastDash = dashOf(); if (lastDash !== from) maybe(from); });
  // On first load the theme may still be applying: wait until it is (up to 3 s).
  (function first(tries) {
    if (!DASHBOARDS.includes(dashOf())) return;
    if (themeOn()) { play(); return; }
    if (tries > 0) setTimeout(() => first(tries - 1), 100);
  })(30);
  window.__m3StartupPlay = play; // for testing: __m3StartupPlay()
})();
