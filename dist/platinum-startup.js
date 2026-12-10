// Platinum Startup: a Mac OS 9 startup sequence when you open the Mac OS 9 dashboard.
// Plays when the page loads on that dashboard or when you switch to it from another
// dashboard or page, never when you change views inside it. Three stages, laid out like
// the user's 640x480 Mac OS 9 screenshots and scaled to the screen by position only:
//   1. gray screen (#888) with the happy computer centered (1.4 s)
//   2. the welcome box, centered, 30% of the free height above it (1.2 s)
//   3. desktop color, the box saying "Starting Up…" with its progress bar filling, and the
//      extension icons appearing one by one along the bottom-left (2.4 s)
// then the dashboard. Click or press a key to skip.
// Art: the user's own copies cut from their screenshots in /config/www/os9-icons/boot-*.png
// (not shipped in the repo); without them a plain drawn box is shown instead.
// Needs the M3 RetroBoot theme (m3-titlebar: "1"). To undo: delete this resource.
(() => {
  if (window.__m3Startup) return;
  window.__m3Startup = true;

  const DASHBOARDS = ["mac-os-9"]; // dashboards (url paths) that play the startup sequence
  const DIR = "/local/os9-icons/";
  const T1 = 1400, T2 = 1200, T3 = 2400;
  const BOX_W = 338, BOX_H = 259;
  // Extension icons in boot-extensions.png: [left x, width] of each, 26px tall, 6px from the bottom.
  const EXT = [[6, 26], [38, 26], [70, 26], [103, 25], [134, 26], [166, 26], [199, 24], [230, 26], [263, 25]];

  const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${body}</svg>`)}")`;
  // Progress bar, pixel for pixel from the screenshot (130x11; 126x8 inside).
  function bar(p) {
    const r = [], R = (x, y, w, h, c) => { if (w > 0 && h > 0) r.push(`<rect x='${x}' y='${y}' width='${w}' height='${h}' fill='${c}'/>`); };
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
    return svg(130, 11, r.join(""));
  }

  const STYLE = `
    .m3boot { position: fixed; inset: 0; z-index: 2147483600; background: #888888; cursor: default; overflow: hidden; }
    .m3boot.s3 { background: #9999c8; }
    .m3boot .happy { position: absolute; width: 21px; height: 26px; background: url("${DIR}boot-happy.png?v=1") 0 0 / 21px 26px; image-rendering: pixelated; }
    .m3boot .box { position: absolute; width: ${BOX_W}px; height: ${BOX_H}px; background: 0 0 / ${BOX_W}px ${BOX_H}px no-repeat; image-rendering: pixelated; }
    .m3boot .box.welcome { background-image: url("${DIR}boot-welcome.png?v=1"); }
    .m3boot .box.starting { background-image: url("${DIR}boot-starting.png?v=1"); }
    .m3boot .bar { position: absolute; left: 104px; top: 232px; width: 130px; height: 11px; image-rendering: pixelated; }
    .m3boot .ext { position: absolute; left: 0; bottom: 6px; height: 26px; width: 292px; background: url("${DIR}boot-extensions.png?v=1") 0 0 / 292px 26px no-repeat;
      image-rendering: pixelated; clip-path: inset(0 100% 0 0); }
    /* Fallback without the art files */
    .m3boot .box.plain { background: #dddddd; border: 1px solid #000; box-sizing: border-box; }
    .m3boot .box.plain .panel { position: absolute; left: 26px; top: 20px; width: 284px; height: 180px; box-sizing: border-box; background: #fff; border: 1px solid #000;
      display: flex; align-items: center; justify-content: center; font: 400 44px/1 'Times New Roman', Times, serif; }
    .m3boot .box.plain .msg { position: absolute; left: 0; right: 0; top: 214px; text-align: center; font: 12px/14px 'RetroBoot System', Charcoal, Geneva, sans-serif; }
  `;

  let artOk = null;
  const checkArt = () => new Promise((res) => {
    if (artOk !== null) return res(artOk);
    const i = new Image(); i.onload = () => res(artOk = true); i.onerror = () => res(artOk = false); i.src = DIR + "boot-welcome.png?v=1";
  });
  const themeOn = () => getComputedStyle(document.documentElement).getPropertyValue("--m3-titlebar").trim() === "1";
  const dashOf = () => location.pathname.split("/").filter(Boolean)[0] || "";

  let playing = null;
  async function play() {
    if (playing) return;
    playing = () => {};
    // Cover the dashboard right away, then load the art.
    const st = document.createElement("style"); st.textContent = STYLE;
    const el = document.createElement("div"); el.className = "m3boot";
    document.body.append(st, el);
    const art = await checkArt();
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
    const box = (cls, msg) => {
      const b = document.createElement("div");
      if (art) b.className = `box ${cls}`;
      else { b.className = "box plain"; b.innerHTML = `<div class="panel">Home Assistant</div><div class="msg"></div>`; b.querySelector(".msg").textContent = msg; }
      boxAt(b); return b;
    };
    // 1. Happy computer
    if (art) {
      const h = document.createElement("div"); h.className = "happy";
      Object.assign(h.style, { left: `${Math.round(vw / 2) - 11}px`, top: `${Math.round(vh / 2) - 13}px` });
      el.appendChild(h);
    }
    // 2. Welcome box
    timers.push(setTimeout(() => { el.replaceChildren(box("welcome", "Welcome to Mac OS")); }, art ? T1 : 300));
    // 3. Starting up: desktop color, progress bar, extension icons
    timers.push(setTimeout(() => {
      el.classList.add("s3");
      const b = box("starting", "Starting Up…");
      const br = document.createElement("div"); br.className = "bar"; b.appendChild(br);
      const ext = document.createElement("div"); ext.className = "ext";
      el.replaceChildren(b);
      if (art) el.appendChild(ext); else br.style.top = "236px";
      const t0 = performance.now();
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / T3);
        br.style.backgroundImage = bar(p);
        const shown = Math.floor(p * EXT.length + 0.0001);
        const right = shown ? EXT[Math.min(shown, EXT.length) - 1] : null;
        ext.style.clipPath = right ? `inset(0 ${292 - (right[0] + right[1])}px 0 0)` : "inset(0 100% 0 0)";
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
