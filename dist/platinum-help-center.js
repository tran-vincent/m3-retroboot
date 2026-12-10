// Platinum Help Center: a Mac OS 9 "Help Center"-style help browser window for the
// Mac OS 9 dashboard. Help > Help Center and Help > Documentation (menu bar; Documentation =
// the M3 RetroBoot GitHub repository's README) open their
// pages inside this window instead of a new browser tab.
// Toolbar: Back / Forward / Home buttons, a search field and a Search button (searches
// home-assistant.io). The window drags, resizes, collapses, zooms and closes like every
// Finder window (needs platinum-finder.js). Original artwork.
// Light on resources: one page (iframe) at a time, drawn by the device showing the
// dashboard, not by the Raspberry Pi; the page is unloaded when the window closes.
// API: window.__m3HelpCenter.open(url?) — no url opens the Help Center start page.
// To undo: delete this resource (the Help menu then opens its links in a new tab again).
(() => {
  if (window.__m3HelpCenter) return;

  const KEY = "app:helpcenter";
  const HOME = "about:help";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const F = () => window.__m3Finder;
  const LINKS = [
    ["Home Assistant Help", "https://www.home-assistant.io/help/"],
    ["Documentation", "https://github.com/tran-vincent/m3-retroboot"],
    ["Getting Started", "https://www.home-assistant.io/getting-started/"],
  ];
  const SEARCH = (q) => `https://www.google.com/search?igu=1&q=${encodeURIComponent("site:home-assistant.io " + q)}`;
  // Sites that refuse to be shown inside another page open in a new tab instead.
  // GitHub won't load inside another page, so a GitHub repository is shown by fetching its
  // README as HTML from the GitHub API (no scripts) and drawing it in the window.
  const REPO = (u) => { const m = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/?$/i.exec(u || ""); return m ? `${m[1]}/${m[2]}` : null; };
  const repoHtml = (repo, body) => `<!doctype html><html><head><meta charset="utf-8"><base href="https://github.com/${repo}/blob/HEAD/" target="_blank"><style>
    @font-face { font-family: 'RetroBoot Small'; src: url('/local/fonts/RetroBoot-Small-10.ttf'); }
    @font-face { font-family: 'RetroBoot System'; src: url('/local/fonts/RetroBoot-System-12.ttf'); }
    body { margin: 0; padding: 14px 18px 30px; background: #fff; color: #000; font: 12px/17px 'RetroBoot Small', Geneva, Verdana, sans-serif; -webkit-font-smoothing: none; }
    .src { font: 12px/16px 'RetroBoot Small', Geneva, sans-serif; color: #555; margin-bottom: 10px; }
    h1, h2, h3, h4 { font-family: 'RetroBoot System', Charcoal, Geneva, sans-serif; font-weight: normal; margin: 18px 0 8px; }
    h1 { font-size: 22px; line-height: 26px; } h2 { font-size: 17px; line-height: 21px; border-bottom: 1px solid #ccc; padding-bottom: 3px; } h3 { font-size: 14px; }
    a { color: #0000f5; } img { max-width: 100%; } code, pre { font: 12px/16px Monaco, Menlo, monospace; background: #eee; }
    pre { padding: 8px; overflow: auto; border: 1px solid #ccc; } table { border-collapse: collapse; } td, th { border: 1px solid #bbb; padding: 3px 6px; text-align: left; }
    blockquote { margin: 8px 0; padding: 4px 10px; border-left: 3px solid #9999ee; background: #f3f3ff; }
  </style></head><body><div class="src">github.com/${repo} — <a href="https://github.com/${repo}">Open on GitHub</a></div>${body}</body></html>`;
  const BLOCKED = /(^|\.)(community\.home-assistant\.io|github\.com|youtube\.com|reddit\.com|discord\.com|x\.com|twitter\.com)$/i;
  const hostOf = (u) => { try { return new URL(u, location.href).hostname; } catch (e) { return ""; } };
  const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`;
  // Toolbar art, pixel for pixel from the user's Mac OS 9 Help Center screenshot:
  // the joined Back / Forward / Home buttons (75x25) and the Search button (64x26).
  // One character per pixel, colors in TB_PAL.
  const TB_PAL = {"0": "#aaaaaa", "1": "#666666", "2": "#555555", "3": "#dddddd", "4": "#999999", "5": "#ffffff", "6": "#cccccc", "7": "#333333", "8": "#888888", "9": "#b3b3e2", "a": "#9999c8", "b": "#6666c5", "c": "#e6e6fd", "d": "#ccccfb", "e": "#333393", "f": "#7f7f9f", "g": "#9999f8", "h": "#000041", "i": "#222222", "j": "#000000", "k": "#bbbbbb", "l": "#777777", "m": "#cecece", "n": "#3a3a3a", "o": "#2c2c2c", "p": "#a2a2a2", "q": "#585858", "r": "#494949", "s": "#0e0e0e", "t": "#848484", "u": "#b0b0b0", "v": "#1d1d1d", "w": "#676767", "x": "#757575", "y": "#939393", "z": "#bfbfbf"};
  const TB_ART = {
    nav: ["000000000000000000000000000000000000000000000000001111111111111111111111112","033333333333333333333333403333333333333333333333341555555555555555555555567","033333333333333333333333403333333333333333333333341566666666666666666666687","033333333333333333333333403333333333333333333333341566666666666666666666687","033333333333333333333333403333333333333333333333341566666666666666666666687","033333333339333333333333403333333333339333333333341566666666666666666666687","033333333399333333333333403333333333339a3333333334156666666666b666666666687","0333333339c93333333333334033333333333399a33333333415666666666bde66bbb666687","033333339cd9999999993333403333999999999d9a333333341566666666bdbbe6bde666687","03333339cddccccccccf33334033339ccccccccdd9a3333334156666666bdbgebebge666687","0333339cdddddddddd9f33334033339cdddddddddd9a33333415666666bdbgggebege666687","033339cddddddddddd9f33334033339cddddddddddd9a333341566666bdbgggggebee666687","03339cdddddddddddd9f33334033339cdddddddddddd9a3334156666bdbgggggggebe666687","03333a9ddddddddddd9f33334033339cddddddddddd9f3333415666bbbdgggggggbhhh66687","033333a9dddddddddd9f33334033339cdddddddddd9f3333341566666bdggeeeggbh6666687","0333333a9dd99999999f33334033339c9999999dd9f33333341566666bdggedbggbh6666687","03333333a9dfffffffff33334033339ffffffffd9f333333341566666bdggedbggbh6666687","033333333a9f33333333333340333333333333f9f3333333341566666bdggedbggbh6666687","0333333333af33333333333340333333333333ff33333333341566666bdbbegbbbbh6666687","03333333333f33333333333340333333333333f333333333341566666bhhhhhhhhhh6666687","033333333333333333333333403333333333333333333333341566666666666666666666687","033333333333333333333333403333333333333333333333341566666666666666666666687","033333333333333333333333403333333333333333333333341566666666666666666666687","033333333333333333333333403333333333333333333333341688888888888888888888887","044444444444444444444444404444444444444444444444442777777777777777777777777"],
    btn: ["333ijjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjji333","33j3333333333333333333333333333333333333333333333333333333336j33","3j33000000000000000000000000000000000000000000000000000000000kj3","i330lijjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjil008i","j30ljk3333333333333333333333333333333333333333333333333333kjl0lj","j30ik555555555555555555555555555555555555555555555555555553ki0lj","j30j3553333333333333333333333333333333333333333333333333330lj0lj","j30j3533333333333333333333333333333333333333333333333333330lj0lj","j30j3533333mnjjj3333333333333333333333333333333jj3333333330lj0lj","j30j3533333ojp333333333333333333333333333333333jj3333333330lj0lj","j30j3533333jjm3333mqjjrm333jjjsp33jjtjr33qjjj33jjunot333330lj0lj","j30j3533333sjvp333wjxyjr33333zjs33jjyjj3wjw3r33jjqyjj333330lj0lj","j30j3533333ujjjw33jj33jj33uvjjjj33jj3333jj33333jju3jj333330lj0lj","j30j35333333mrjj33jjjjjj33vjpujj33jj3333jj33333jj33jj333330lj0lj","j30j3533333333jj33jj333333jj3mjj33jj3333jj33333jj33jj333330lj0lj","j30j353333333ujv33qjw33333sjuxjj33jj3333qjy3333jj33jj333330lj0lj","j30j3533333jjjou33mqjjjj33tjjtjj33jj3333mqjjj33jj33jj333330lj0lj","j30j3533333333333333333333333333333333333333333333333333330lj0lj","j30j3533333333333333333333333333333333333333333333333333330lj0lj","j30j3533333333333333333333333333333333333333333333333333300lj0lj","j30ik30000000000000000000000000000000000000000000000000000lli0lj","j30ljkllllllllllllllllllllllllllllllllllllllllllllllllllllljl0lj","i600lijjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjil08li","3jk0000000000000000000000000000000000000000000000000000000008lj3","33j8lllllllllllllllllllllllllllllllllllllllllllllllllllllllllj33","333ijjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjji333"],
  };
  const pix = (rows, map = {}) => {
    const r = [];
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        const c = (ch, i) => (map[i < 25 ? "b" : i < 50 ? "f" : "h"] || {})[ch] || ch;
        let w = 1; while (x + w < row.length && c(row[x + w], x + w) === c(row[x], x)) w++;
        r.push(`<rect x='${x}' y='${y}' width='${w}' height='1' fill='${TB_PAL[c(row[x], x)]}'/>`);
        x += w;
      }
    });
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${rows[0].length}' height='${rows.length}' shape-rendering='crispEdges'>${r.join("")}</svg>`)}")`;
  };
  // The screenshot shows Back and Forward disabled (pale); enabled, their arrows take the
  // Home button's colors.
  const ON = { 9: "b", a: "e", c: "d", d: "g", f: "h" };
  const NAV = {};
  for (const b of [0, 1]) for (const f of [0, 1]) NAV[`${b}${f}`] = pix(TB_ART.nav, { b: b ? ON : null, f: f ? ON : null });
  const SEARCH_BTN = pix(TB_ART.btn);

  const STYLE = `
    .hc { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #dddddd; border: 1px solid #000; }
    /* Toolbar measured from Mac OS 9 (38px): white top/left line, #aaa right line, #aaa + black
       bottom lines; buttons 4px in from the lines, 5px between the pieces. */
    .hc-tool { flex: none; height: 38px; box-sizing: border-box; display: flex; align-items: flex-start; gap: 5px;
      padding: 4px 4px 0 4px; background: #dddddd; border-top: 1px solid #fff; border-left: 1px solid #fff; border-right: 1px solid #aaa;
      box-shadow: inset 0 -1px 0 #000, inset 0 -2px 0 #aaa; }
    .hc-nav { flex: none; display: flex; width: 75px; height: 25px; background: ${NAV["00"]} 0 0 / 75px 25px no-repeat; }
    .hc-nav span { width: 25px; height: 25px; cursor: pointer; }
    .hc-nav span.off { cursor: default; }
    .hc-nav span:active:not(.off) { background: rgba(0, 0, 0, 0.15); }
    .hc-field { flex: 1; min-width: 60px; height: 24px; margin-top: 1px; box-sizing: border-box; display: flex; border: 2px solid #6666c5; }
    .hc-field input { flex: 1; min-width: 0; height: 20px; box-sizing: border-box; margin: 0; border: 1px solid #000; outline: none; background: #fff;
      padding: 0 4px; font: 12px/18px ${SMALL}; color: #000; user-select: text; -webkit-user-select: text; }
    .hc-go { flex: none; width: 64px; height: 26px; cursor: pointer; background: ${SEARCH_BTN} 0 0 / 64px 26px no-repeat; }
    .hc-go:active { filter: brightness(0.85); }
    .hc-view { flex: 1; min-height: 0; background: #fff; border-top: 1px solid #fff; position: relative; }
    .hc-view iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: #fff; }
    .dragging .hc-view iframe { pointer-events: none; }
  `;

  // Start page. With the user's own copy of the Mac OS 9 Help Center artwork
  // (/config/www/os9-icons/help-center-bg.png + help-icon-1..3.png, cut from their
  // screenshot; not shipped in the repo) it is laid out on the same pixels as the
  // original: text 176px in, first line's capitals at 32px, links at 74 / 97 / 120px.
  // Without those files it falls back to an original drawing.
  const ART_DIR = "/local/os9-icons/";
  let artOk = null;
  const checkArt = () => new Promise((res) => {
    if (artOk !== null) return res(artOk);
    const i = new Image(); i.onload = () => res(artOk = true); i.onerror = () => res(artOk = false); i.src = ART_DIR + "help-center-bg.png?v=1";
  });
  const homeHtml = (art) => `<!doctype html><html><head><meta charset="utf-8"><style>
    @font-face { font-family: 'RetroBoot Small'; src: url('/local/fonts/RetroBoot-Small-10.ttf'); }
    @font-face { font-family: 'RetroBoot System'; src: url('/local/fonts/RetroBoot-System-12.ttf'); }
    html, body { margin: 0; height: 100%; background: #fff; overflow: hidden; }
    body { position: relative; color: #000; -webkit-font-smoothing: none; font-smooth: never; }
    .bg { position: absolute; left: 0; top: 0; width: 380px; height: 380px; background: url('${ART_DIR}help-center-bg.png?v=1') 0 0 / 380px 380px no-repeat; image-rendering: pixelated; }
    .intro { position: absolute; left: 176px; top: 29px; margin: 0; font: 11px/13px 'RetroBoot Small', Geneva, Verdana, sans-serif; letter-spacing: 0.2px; white-space: nowrap; }
    .lk { position: absolute; left: 176px; height: 19px; display: flex; align-items: flex-start; cursor: pointer; white-space: nowrap; text-decoration: none; }
    .lk img { width: 16px; height: 16px; margin-top: 4px; image-rendering: pixelated; }
    .lk span { margin-left: 6px; font: 14px/19px 'RetroBoot System', Charcoal, Geneva, sans-serif; color: #0000f5;
      text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 1px; }
    /* Fallback drawing (no artwork files) */
    .mark { position: absolute; left: -6%; top: 2%; width: 82%; aspect-ratio: 1; border-radius: 50%;
      background: radial-gradient(circle, transparent 46%, #e3e3fb 47%, #d4d0f7 58%, #e9e7fc 66%, transparent 67%); opacity: .9; }
    .q { position: absolute; left: 8%; top: 4%; font: 520px/1 Georgia, 'Times New Roman', serif; color: #dcdaf8; user-select: none; }
    h1 { position: absolute; left: 18px; top: 70px; margin: 0; font: 400 96px/0.86 'Times New Roman', Times, Georgia, serif; letter-spacing: -0.04em; }
  </style></head><body>
    ${art ? `<div class="bg"></div>` : `<div class="mark"></div><div class="q">?</div><h1>Help<br>Center</h1>`}
    <p class="intro">Type some words and click Search,<br>or click an underlined word.</p>
    ${LINKS.map(([t, u], i) => `<a class="lk" style="top:${70 + 23 * i}px" data-url="${u}">${art ? `<img src="${ART_DIR}help-icon-${i + 1}.png?v=1" alt="">` : `<img alt="" style="visibility:hidden">`}<span>${t}</span></a>`).join("")}
  </body></html>`;

  function open(url, from) {
    const f = F();
    if (!f) { window.open(url || LINKS[0][1], "_blank", "noopener"); return; }
    if (f.isOpen && f.isOpen(KEY) && window.__m3HelpCenter._go) { f.window({ key: KEY }); window.__m3HelpCenter._go(url || HOME); return; }
    const vw = window.innerWidth, vh = window.innerHeight;
    f.window({
      key: KEY, title: "Help Center", w: Math.min(600, vw - 16), h: Math.min(700, vh - 120), minW: 360, minH: 260,
      build(c, win) {
        c.innerHTML = `<div class="hc">
          <div class="hc-tool">
            <div class="hc-nav"><span class="back" title="Back"></span><span class="fwd" title="Forward"></span><span class="home" title="Home"></span></div>
            <div class="hc-field"><input spellcheck="false" autocomplete="off" aria-label="Search Help"></div>
            <div class="hc-go" title="Search" role="button" aria-label="Search"></div>
          </div>
          <div class="hc-view"></div>
        </div>`;
        const view = c.querySelector(".hc-view"), input = c.querySelector("input");
        const btn = (k) => c.querySelector(`.hc-nav .${k}`);
        const frame = document.createElement("iframe");
        frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
        view.appendChild(frame);
        let hist = [], idx = -1;
        const nav = c.querySelector(".hc-nav");
        const update = () => {
          const b = idx > 0, f = idx < hist.length - 1;
          btn("back").classList.toggle("off", !b); btn("fwd").classList.toggle("off", !f);
          nav.style.backgroundImage = NAV[`${+b}${+f}`];
        };
        const show = (u) => {
          if (u === HOME) {
            frame.removeAttribute("sandbox"); frame.removeAttribute("src");
            checkArt().then((art) => { if (hist[idx] === HOME) frame.srcdoc = homeHtml(art); });
            frame.onload = () => {
              try {
                frame.contentDocument.querySelectorAll("a[data-url]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); go(a.dataset.url); }));
              } catch (e) { /* ignore */ }
            };
          } else if (REPO(u)) {
            const repo = REPO(u);
            frame.onload = null; frame.removeAttribute("src");
            frame.setAttribute("sandbox", "allow-same-origin allow-popups allow-popups-to-escape-sandbox");
            frame.srcdoc = repoHtml(repo, "<p>Loading…</p>");
            fetch(`https://api.github.com/repos/${repo}/readme`, { headers: { Accept: "application/vnd.github.html+json" } })
              .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
              .then((html) => { if (hist[idx] === u) frame.srcdoc = repoHtml(repo, html); })
              .catch(() => { if (hist[idx] === u) frame.srcdoc = repoHtml(repo, `<p>Couldn't load the README. Use “Open on GitHub” above.</p>`); });
          } else {
            frame.onload = null; frame.removeAttribute("srcdoc");
            frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox");
            frame.src = u;
          }
          update();
        };
        const go = (u) => {
          if (u !== HOME && !REPO(u) && BLOCKED.test(hostOf(u))) { window.open(u, "_blank", "noopener"); return; }
          hist = hist.slice(0, idx + 1); hist.push(u); idx = hist.length - 1; show(u);
        };
        const search = () => { const q = input.value.trim(); if (q) go(SEARCH(q)); };
        btn("back").addEventListener("click", () => { if (idx > 0) show(hist[--idx]); });
        btn("fwd").addEventListener("click", () => { if (idx < hist.length - 1) show(hist[++idx]); });
        btn("home").addEventListener("click", () => go(HOME));
        c.querySelector(".hc-go").addEventListener("click", search);
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") search(); e.stopPropagation(); });
        window.__m3HelpCenter._go = go;
        // Clicking inside the page brings this window to the front.
        const onBlur = () => setTimeout(() => { if (frame.getRootNode().activeElement === frame && F().frontKey() !== KEY) F().window({ key: KEY }); }, 0);
        window.addEventListener("blur", onBlur);
        // While dragging / resizing, the page must not swallow the pointer.
        const dragOn = () => win.el.classList.add("dragging"), dragOff = () => win.el.classList.remove("dragging");
        win.el.querySelectorAll(".tb, .size").forEach((t) => t.addEventListener("pointerdown", dragOn));
        window.addEventListener("pointerup", dragOff);
        win.spec.onClose = () => {
          window.__m3HelpCenter._go = null;
          window.removeEventListener("blur", onBlur); window.removeEventListener("pointerup", dragOff);
          try { frame.removeAttribute("srcdoc"); frame.src = "about:blank"; } catch (e) { /* ignore */ }
          frame.remove();
        };
        go(url || HOME);
        return null;
      },
    }, from);
  }

  window.__m3HelpCenter = { open, _go: null };
  window.addEventListener("m3-help-open", (e) => open(e.detail && e.detail.url));
  const setup = () => F().addStyle(STYLE);
  if (window.__m3Finder) setup(); else window.addEventListener("m3-finder-ready", setup, { once: true });
})();
