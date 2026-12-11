// Retro Browser: an "Internet Explorer 5 for Mac"-style web browser window for the
// M3 Cards dashboard, opened from Home Assistant HD > Applications (Retro Finder app).
// Toolbar (Back, Forward, Stop, Refresh, Home, Search, Print, Mail, Open), Address bar,
// Favorites bar, Explorer bar (Favorites / History / Search tabs) and status bar; the
// window drags, resizes, collapses (minimize), zooms (maximize) and closes like every
// Finder window. Original artwork (no Microsoft logo).
// Light on resources: one page (iframe) at a time, rendered by the device showing the
// dashboard — not by the Raspberry Pi; nothing runs while idle; the page is unloaded
// when the window closes or you leave the dashboard. Sites that refuse to be shown inside
// another page open in a new browser tab instead.
// Saved per browser: m3-ie-favs (your favorites), m3-ie-history (last 40 pages), m3-ie-panel.
// To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-browser.js?v=N.
// Depends on: platinum-finder.js (+ platinum-apps.js for button styles).
// Provides (window globals): window.__m3Browser.
// Uses (from other files): window.__m3Finder.
// Listens for events: m3-finder-ready.
//
// Code map (in file order):
//   homeHtml — Builds the built-in Live Home Page (same-origin srcdoc; every dynamic value is
//     escaped).
//   browser — The Internet Explorer window: toolbar, address bar, favorites, Explorer bar,
//     status bar.
//   setup — Registers the app with the Finder.
//
// Debugging:
//   • window.__m3Browser.open(url). Sites in BLOCKED open in a new tab because they refuse to
//     be framed.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Browser) return;
  window.__m3Browser = true;

  const KEY = "app:browser";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const F = () => window.__m3Finder;
  const H = () => F().hass();
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = (name) => { const i = document.createElement("ha-icon"); i.setAttribute("icon", name); i.icon = name; return i; };
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };

  const HOME = "about:home";
  const SEARCH = (q) => `https://www.google.com/search?igu=1&q=${encodeURIComponent(q)}`;
  const FAVS = [
    ["Live Home Page", HOME],
    ["Home Assistant", "https://www.home-assistant.io/"],
    ["HA Docs", "https://www.home-assistant.io/docs/"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Main_Page"],
    ["Google", "https://www.google.com/?igu=1"],
    ["Web in 1999", "https://web.archive.org/web/1999/http://www.apple.com/"],
    ["Mac OS 9", "https://en.wikipedia.org/wiki/Mac_OS_9"],
  ];
  // Home Assistant's own pages (each loads a second copy of the Home Assistant app).
  const HA_PAGES = [["History", "/history"], ["Logbook", "/logbook"], ["Map", "/map"], ["Energy", "/energy"], ["Media", "/media-browser"]];
  // Sites known to refuse being shown inside another page: these open in a new tab.
  const BLOCKED = /(^|\.)(community\.home-assistant\.io|github\.com|youtube\.com|duckduckgo\.com|facebook\.com|instagram\.com|x\.com|twitter\.com|reddit\.com|linkedin\.com|amazon\.com|netflix\.com|apple\.com|icloud\.com|microsoft\.com|outlook\.com|live\.com|mail\.google\.com|accounts\.google\.com|drive\.google\.com|docs\.google\.com|chatgpt\.com|claude\.ai|spotify\.com|discord\.com|stackoverflow\.com|paypal\.com|bankofamerica\.com|chase\.com)$/i;

  const PIN = (c) => "linear-gradient(" + c + ")";
  const STYLE = `
    .ie { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #dddddd; border: 1px solid #000; }
    .ie-tool { flex: none; height: 50px; display: flex; align-items: stretch; padding: 0 8px; gap: 2px;
      background: repeating-linear-gradient(180deg, #f4f4f4 0 1px, #e7e7e7 1px 2px); border-bottom: 1px solid #999; }
    .ie-b { width: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; cursor: pointer;
      font: var(--m3-label-font, 11px ${SMALL}); line-height: 13px; color: #222; --mdc-icon-size: 24px; border-radius: 3px; }
    .ie-b ha-icon { width: 24px; height: 24px; display: inline-flex; color: #2f7db5; filter: drop-shadow(1px 1px 0 rgba(0,0,0,.18)); }
    .ie-b:active:not(.off) { background: rgba(0,0,0,.08); }
    .ie-b.off { color: #9a9a9a; cursor: default; } .ie-b.off ha-icon { color: #a9c3d6; filter: none; }
    .ie-sep { width: 1px; margin: 8px 6px; background: repeating-linear-gradient(180deg, #8aa 0 2px, transparent 2px 4px); }
    .ie-throb { margin-left: auto; align-self: center; width: 38px; height: 38px; position: relative; }
    .ie-throb .g { position: absolute; inset: 6px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #bfe6ff, #3d8fd1 55%, #1b4f8c);
      box-shadow: inset -2px -3px 4px rgba(0,0,0,.25), 1px 1px 0 rgba(0,0,0,.2); overflow: hidden; }
    .ie-throb .g::before { content: ""; position: absolute; inset: 0; background:
      radial-gradient(ellipse 30% 20% at 30% 40%, #5fb35a 60%, transparent 62%), radial-gradient(ellipse 22% 30% at 70% 65%, #5fb35a 60%, transparent 62%); }
    .ie-throb .o { position: absolute; inset: 0; border-radius: 50%; }
    .ie-throb .o::after { content: ""; position: absolute; top: 1px; left: 50%; width: 6px; height: 6px; margin-left: -3px; border-radius: 50%; background: #ffcc33; box-shadow: 0 0 3px #ffaa00; opacity: 0; }
    .ie.loading .ie-throb .o { animation: ieorb 0.9s linear infinite; } .ie.loading .ie-throb .o::after { opacity: 1; }
    @keyframes ieorb { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .ie.loading .ie-throb .o { animation: none; } }
    .ie-addr { flex: none; height: 26px; display: flex; align-items: center; gap: 6px; padding: 0 6px;
      background: linear-gradient(#5bb2cf, #2d89ab); border-bottom: 1px solid #1d5f79; }
    .ie-addr .lbl { color: #fff; font: var(--m3-text-font, 12px ${SMALL}); line-height: 14px; text-shadow: 0 1px 0 rgba(0,0,0,.25); padding-left: 2px; }
    .ie-addr .box { flex: 1; min-width: 0; height: 18px; display: flex; align-items: center; gap: 4px; padding: 0 4px; background: #fff; border: 1px solid #1d5f79; box-shadow: inset 1px 1px 0 #bbb; }
    .ie-addr input { flex: 1; min-width: 0; border: 0; outline: none; font: var(--m3-text-font, 12px ${SMALL}); line-height: 16px; color: #000; background: transparent; padding: 0; user-select: text; -webkit-user-select: text; }
    .ie-at { flex: none; width: 11px; height: 11px; border-radius: 50%; border: 1px solid #777; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; font: 8px/9px ${SMALL}; color: #555; }
    .ie-addr .go { color: #fff; font: bold 13px/16px ${SMALL}; cursor: pointer; padding: 0 4px; text-shadow: 0 1px 0 rgba(0,0,0,.3); }
    .ie-favs { flex: none; height: 22px; display: flex; align-items: center; gap: 14px; padding: 0 10px; overflow: hidden; white-space: nowrap;
      background: repeating-linear-gradient(180deg, #f4f4f4 0 1px, #e7e7e7 1px 2px); border-bottom: 1px solid #999; }
    .ie-favs span, .ie-list .it { display: inline-flex; align-items: center; gap: 4px; font: var(--m3-text-font, 12px ${SMALL}); line-height: 14px; cursor: pointer; color: #000; }
    .ie-favs span:hover, .ie-list .it:hover .t { text-decoration: underline; }
    .ie-main { flex: 1; min-height: 0; display: flex; background: #fff; }
    .ie-tabs { flex: none; width: 20px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding-top: 4px;
      background: repeating-linear-gradient(90deg, #f0f0f0 0 1px, #e3e3e3 1px 2px); border-right: 1px solid #999; }
    .ie-tabs .tg { width: 16px; height: 14px; border-radius: 2px; background: linear-gradient(#5bb2cf, #2d89ab); cursor: pointer; margin-bottom: 6px;
      display: flex; align-items: center; justify-content: center; color: #fff; font: 9px/10px ${SMALL}; }
    .ie-tabs span[data-p] { writing-mode: vertical-rl; transform: rotate(180deg); font: var(--m3-text-font, 12px ${SMALL}); line-height: 18px; padding: 8px 0; cursor: pointer; color: #333;
      border-bottom: 1px solid #aaa; }
    .ie-tabs span[data-p].on { font-weight: bold; color: #000; background: #fff; }
    .ie-panel { flex: none; width: 190px; border-right: 1px solid #999; background: #fff; overflow: auto; scrollbar-width: thin; display: none; padding: 6px 8px; }
    .ie.panel .ie-panel { display: block; }
    .ie-panel h4 { margin: 4px 0 6px; font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; font-weight: 400; }
    .ie-list { display: flex; flex-direction: column; gap: 5px; margin-bottom: 10px; }
    .ie-list .it { justify-content: flex-start; width: 100%; } .ie-list .it .t { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ie-list .it .x { color: #999; padding: 0 2px; } .ie-list .it .x:hover { color: #c00; }
    .ie-panel .row3 { display: flex; gap: 6px; margin: 4px 0 10px; flex-wrap: wrap; }
    .ie-view { flex: 1; min-width: 0; position: relative; background: #fff; }
    .ie-view iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: #fff; }
    .w.dragging .ie-view iframe { pointer-events: none; }
    .ie-status { flex: none; height: 16px; display: flex; align-items: center; gap: 5px; padding: 0 24px 0 6px; font: var(--m3-label-font, 11px ${SMALL}); line-height: 14px; color: #222;
      background: #dddddd; border-top: 1px solid #999; white-space: nowrap; overflow: hidden; }
    .ie-status i { flex: none; width: 11px; height: 11px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #bfe6ff, #3d8fd1 60%, #1b4f8c); }
    .ie-status span { overflow: hidden; text-overflow: ellipsis; }
  `;

  // Built-in start page ("Live Home Page"), drawn locally — no network needed.
  function homeHtml() {
    const h = H(), st = h ? h.states : {};
    const lightsOn = Object.keys(st).filter((k) => k.startsWith("light.") && st[k].state === "on").length;
    const w = Object.keys(st).find((k) => k.startsWith("weather."));
    // Names and states come from integrations, so escape them: this page is shown same-origin.
    const weather = w ? esc(`${st[w].state.replace(/-/g, " ")}, ${st[w].attributes.temperature}${st[w].attributes.temperature_unit || "°"}`) : "";
    const people = Object.keys(st).filter((k) => k.startsWith("person.")).map((k) => esc(`${st[k].attributes.friendly_name || k} is ${st[k].state === "home" ? "home" : "away"}`)).join(", ");
    const upd = Object.keys(st).filter((k) => k.startsWith("update.") && st[k].state === "on").length;
    const news = [people, `${lightsOn} light${lightsOn === 1 ? "" : "s"} on`, weather, upd ? `${upd} update${upd === 1 ? "" : "s"} waiting` : "Everything is up to date"].filter(Boolean).join(" &nbsp;•&nbsp; ");
    const link = (t, u) => `<li><a href="${esc(u)}">${esc(t)}</a></li>`;
    return `<!doctype html><html><head><meta charset="utf-8"><title>Home Assistant Today</title><style>
      body { margin: 0; background: #fff; font: 15px/1.35 Georgia, "Times New Roman", serif; color: #111; }
      .pg { max-width: 640px; margin: 14px auto; padding: 0 12px; }
      .bar { background: #000; color: #fff; display: flex; justify-content: space-between; align-items: center; padding: 5px 8px; font: bold 17px Arial, sans-serif; }
      .bar i { font: 17px Georgia, serif; font-style: normal; }
      .hero { display: flex; align-items: center; gap: 18px; margin: 22px 0 16px; flex-wrap: wrap; }
      .tower { width: 96px; height: 150px; border-radius: 8px 8px 4px 4px; background: linear-gradient(90deg, #d8d8d8, #f7f7f7 45%, #cfcfcf);
        box-shadow: 3px 4px 8px rgba(0,0,0,.25); position: relative; flex: none; }
      .tower::before { content: ""; position: absolute; left: 14px; right: 14px; top: 22px; height: 8px; background: #bbb; border-radius: 2px; box-shadow: 0 22px 0 #ccc; }
      .tower::after { content: ""; position: absolute; left: 44px; top: 88px; width: 8px; height: 8px; border-radius: 50%; background: #41c050; box-shadow: 0 0 4px #41c050; }
      h1 { font: 42px/1.05 Georgia, serif; margin: 0; letter-spacing: -1px; }
      .sub { font-style: italic; color: #444; margin-top: 6px; }
      .news { display: flex; border: 1px solid #000; background: #d8d6a0; font: bold 13px Arial, sans-serif; margin: 10px 0 18px; }
      .news b { background: #b9b77a; color: #fff; padding: 4px 10px; white-space: nowrap; }
      .news span { padding: 4px 10px; }
      .box { display: flex; background: #000; color: #fff; border-radius: 8px 8px 0 0; flex-wrap: wrap; }
      .box > div { flex: 1 1 240px; padding: 14px 18px; }
      .box > div + div { border-left: 1px solid #555; }
      .box h2 { font: 26px Georgia, serif; margin: 0 0 6px; }
      .box ul { margin: 0; padding-left: 16px; font: bold 13px/1.6 Arial, sans-serif; } .box a { color: #fff; }
      form { margin: 8px 0 0; } input { font: 14px Arial, sans-serif; padding: 3px 5px; width: 60%; }
      button { font: 13px Arial, sans-serif; }
      .foot { font: 11px Arial, sans-serif; color: #666; margin: 14px 0; }
    </style></head><body><div class="pg">
      <div class="bar"><span>Home</span><i>Home Assistant Today</i></div>
      <div class="hero"><div class="tower"></div><div><h1>Let’s talk Home Assistant.</h1><div class="sub">The friendliest smart home for your Raspberry Pi 5.</div></div></div>
      <div class="news"><b>Hot News Headlines</b><span>${news}</span></div>
      <div class="box"><div><h2>Search the Web.</h2><form id="s"><input name="q" placeholder="Search Google"> <button>Search</button></form></div>
        <div><h2>Explore:</h2><ul>${FAVS.slice(1).map(([t, u]) => link(t, u)).join("")}</ul></div></div>
      <div class="box" style="border-radius:0 0 8px 8px;margin-top:1px"><div><h2>Your Home.</h2><ul>${HA_PAGES.map(([t, u]) => link(t, u)).join("")}</ul></div></div>
      <div class="foot">Some sites can't be shown inside the dashboard; those open in a new tab.</div>
    </div></body></html>`;
  }

  // The Internet Explorer window: toolbar, address bar, favorites, Explorer bar, status bar.
  function browser(from) {
    const vw = window.innerWidth, vh = window.innerHeight;
    F().window({
      key: KEY, title: "Internet Explorer", os9: 15, w: Math.min(780, vw - 16), h: Math.min(620, vh - 150), minW: 320,
      build(c, win) {
        c.innerHTML = `<div class="ie">
          <div class="ie-tool">
            <span class="ie-b back" data-i="mdi:arrow-left-bold">Back</span><span class="ie-b fwd" data-i="mdi:arrow-right-bold">Forward</span>
            <span class="ie-b stop" data-i="mdi:close-thick">Stop</span><span class="ie-b ref" data-i="mdi:refresh">Refresh</span><span class="ie-b home" data-i="mdi:home">Home</span>
            <span class="ie-sep"></span>
            <span class="ie-b srch" data-i="mdi:magnify">Search</span><span class="ie-b prt" data-i="mdi:printer">Print</span><span class="ie-b mail" data-i="mdi:email">Mail</span><span class="ie-b ext" data-i="mdi:open-in-new">Open</span>
            <span class="ie-throb"><span class="g"></span><span class="o"></span></span>
          </div>
          <div class="ie-addr"><span class="lbl">Address:</span><span class="box"><span class="ie-at">@</span><input spellcheck="false" autocomplete="off"></span><span class="go">› go</span></div>
          <div class="ie-favs"></div>
          <div class="ie-main"><div class="ie-tabs"><span class="tg">◂▸</span><span data-p="fav">Favorites</span><span data-p="hist">History</span><span data-p="search">Search</span></div>
            <div class="ie-panel"></div><div class="ie-view"></div></div>
          <div class="ie-status"><i></i><span>Ready</span></div>
        </div>`;
        const ie = c.querySelector(".ie"), view = c.querySelector(".ie-view"), addr = c.querySelector(".ie-addr input"), status = c.querySelector(".ie-status span"), panel = c.querySelector(".ie-panel");
        c.querySelectorAll(".ie-b").forEach((b) => b.prepend(icon(b.dataset.i)));
        const btn = (cls) => c.querySelector(`.ie-b.${cls}`);
        const frame = document.createElement("iframe");
        frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
        frame.setAttribute("allow", "fullscreen");
        view.appendChild(frame);

        let hist = [], idx = -1, loading = false, timer = null;
        const cur = () => hist[idx] || HOME;
        const sameOrigin = (u) => u === HOME || u.startsWith("/") || u.startsWith(location.origin);
        const setLoading = (v) => {
          loading = v; ie.classList.toggle("loading", v); clearTimeout(timer);
          if (v) timer = setTimeout(() => { setLoading(false); status.textContent = "Done"; }, 25000);
          update();
        };
        const update = () => {
          btn("back").classList.toggle("off", idx <= 0);
          btn("fwd").classList.toggle("off", idx >= hist.length - 1);
          btn("stop").classList.toggle("off", !loading);
          btn("prt").classList.toggle("off", !sameOrigin(cur()));
          btn("ext").classList.toggle("off", cur() === HOME);
        };
        const setTitle = (t) => { const tt = win.el.querySelector(".tt"); if (tt) tt.textContent = t || "Internet Explorer"; };
        const normalize = (u) => {
          u = String(u || "").trim();
          if (!u) return null;
          if (u === HOME || u === "about:home") return HOME;
          if (u.startsWith("/")) return u;
          if (/^https?:\/\//i.test(u)) return u;
          if (/^[a-z]+:/i.test(u)) return null; // no javascript:, file:, etc.
          if (/\s/.test(u) || !/\.[a-z]{2,}(\/|$|:|\?)/i.test(u)) return SEARCH(u);
          return `http://${u}`;
        };
        const remember = (u, t) => {
          if (u === HOME) return;
          const h = load("m3-ie-history", []).filter((x) => x.url !== u);
          h.unshift({ url: u, title: t || u, t: Date.now() });
          store("m3-ie-history", h.slice(0, 40));
          if (panelTab === "hist") drawPanel();
        };
        const hostOf = (u) => { try { return new URL(u, location.href).host; } catch (e) { return u; } };
        const show = (u) => {
          addr.value = u === HOME ? "about:home" : u.startsWith("/") ? location.origin + u : u;
          if (u !== HOME && BLOCKED.test(hostOf(u))) {
            frame.removeAttribute("sandbox"); frame.removeAttribute("src");
            frame.srcdoc = `<!doctype html><body style="font:14px Georgia,serif;padding:24px"><h2 style="font-weight:normal">This page can't be shown here.</h2>
              <p>${esc(hostOf(u))} doesn't allow itself to be shown inside another page, so it opened in a new browser tab.</p></body>`;
            window.open(u, "_blank", "noopener");
            setTitle(hostOf(u)); status.textContent = `Opened ${hostOf(u)} in a new tab`; setLoading(false); return;
          }
          setLoading(true);
          status.textContent = u === HOME ? "Opening Live Home Page…" : `Contacting “${hostOf(u)}”…`;
          if (u === HOME) { frame.removeAttribute("sandbox"); frame.removeAttribute("src"); frame.srcdoc = homeHtml(); }
          else {
            frame.removeAttribute("srcdoc");
            if (sameOrigin(u)) frame.removeAttribute("sandbox");
            else frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox");
            frame.src = u;
          }
        };
        const go = (raw, push = true) => {
          const u = normalize(raw);
          if (!u) { status.textContent = "That address can't be opened here."; return; }
          if (push) { hist = hist.slice(0, idx + 1); if (hist[idx] !== u) { hist.push(u); idx = hist.length - 1; } }
          show(u);
        };
        frame.addEventListener("load", () => {
          if (!frame.getAttribute("src") && !frame.getAttribute("srcdoc")) return;
          setLoading(false);
          let title = null, doc = null;
          try { doc = frame.contentDocument; title = doc && doc.title; } catch (e) { doc = null; }
          if (doc && cur() === HOME) {
            // Links and the search box on the start page navigate this window.
            doc.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("a[href]"); if (a) { e.preventDefault(); go(a.getAttribute("href")); } });
            const f = doc.getElementById("s"); if (f) f.addEventListener("submit", (e) => { e.preventDefault(); const q = f.q.value.trim(); if (q) go(SEARCH(q)); });
          }
          if (doc && sameOrigin(cur()) && cur() !== HOME) {
            try { const href = frame.contentWindow.location.href, rel = href.replace(location.origin, ""); if (rel !== cur() && href !== cur()) { hist[idx] = rel; addr.value = href; } } catch (e) { /* ignore */ }
          }
          const t = title || (cur() === HOME ? "Home Assistant Today" : hostOf(cur()));
          setTitle(t); status.textContent = "Done"; remember(cur(), t);
        });

        // Toolbar
        const on = (cls, fn) => btn(cls).addEventListener("click", () => { if (!btn(cls).classList.contains("off")) fn(); });
        on("back", () => { idx--; show(hist[idx]); });
        on("fwd", () => { idx++; show(hist[idx]); });
        on("stop", () => { try { frame.contentWindow.stop(); } catch (e) { /* not allowed for other sites */ } setLoading(false); status.textContent = "Stopped"; });
        btn("ref").addEventListener("click", () => show(cur()));
        btn("home").addEventListener("click", () => go(HOME));
        btn("srch").addEventListener("click", () => openPanel("search"));
        on("prt", () => { try { frame.contentWindow.print(); } catch (e) { /* ignore */ } });
        btn("mail").addEventListener("click", () => { const u = addr.value; window.open(`mailto:?subject=${encodeURIComponent(win.el.querySelector(".tt").textContent)}&body=${encodeURIComponent(u)}`, "_blank"); });
        on("ext", () => { const u = cur(); window.open(u.startsWith("/") ? location.origin + u : u, "_blank", "noopener"); });
        // Address bar
        const goAddr = () => { go(addr.value); addr.blur(); };
        addr.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); goAddr(); } });
        addr.addEventListener("focus", () => addr.select());
        addr.addEventListener("pointerdown", (e) => e.stopPropagation());
        c.querySelector(".go").addEventListener("click", goAddr);
        // Favorites bar
        const favBar = c.querySelector(".ie-favs");
        const drawFavBar = () => {
          favBar.textContent = "";
          for (const [t, u] of [...FAVS, ...load("m3-ie-favs", []).map((f) => [f.title, f.url])]) {
            const s = document.createElement("span"); s.innerHTML = `<span class="ie-at">@</span>`; s.append(t); s.title = u;
            s.addEventListener("click", () => go(u)); favBar.appendChild(s);
          }
        };
        drawFavBar();
        // Explorer bar
        let panelTab = load("m3-ie-panel", "");
        const list = (items, opts = {}) => {
          const box = document.createElement("div"); box.className = "ie-list";
          for (const it of items) {
            const d = document.createElement("span"); d.className = "it"; d.title = it.url;
            d.innerHTML = `<span class="ie-at">@</span><span class="t"></span>`; d.querySelector(".t").textContent = it.title;
            d.addEventListener("click", () => go(it.url));
            if (opts.remove) { const x = document.createElement("span"); x.className = "x"; x.textContent = "×"; x.title = "Remove"; x.addEventListener("click", (e) => { e.stopPropagation(); opts.remove(it); }); d.appendChild(x); }
            box.appendChild(d);
          }
          if (!items.length) box.textContent = opts.empty || "";
          return box;
        };
        const h4 = (t) => { const e = document.createElement("h4"); e.textContent = t; return e; };
        const pbtn = (t, fn) => { const b = document.createElement("span"); b.className = "btn sm"; b.textContent = t; b.addEventListener("click", fn); return b; };
        const drawPanel = () => {
          c.querySelectorAll(".ie-tabs span[data-p]").forEach((s) => s.classList.toggle("on", s.dataset.p === panelTab));
          ie.classList.toggle("panel", !!panelTab);
          panel.textContent = "";
          if (panelTab === "fav") {
            const mine = load("m3-ie-favs", []);
            const row = document.createElement("div"); row.className = "row3";
            row.appendChild(pbtn("Add Page", () => {
              const u = cur(); if (u === HOME) return;
              const f = load("m3-ie-favs", []).filter((x) => x.url !== u); f.push({ url: u, title: win.el.querySelector(".tt").textContent.slice(0, 40) });
              store("m3-ie-favs", f.slice(-20)); drawPanel(); drawFavBar();
            }));
            panel.append(h4("Favorites"), row, list(FAVS.map(([title, url]) => ({ title, url }))));
            if (mine.length) panel.append(h4("My Favorites"), list(mine, { remove: (it) => { store("m3-ie-favs", load("m3-ie-favs", []).filter((x) => x.url !== it.url)); drawPanel(); drawFavBar(); } }));
            panel.append(h4("Home Assistant"), list(HA_PAGES.map(([title, url]) => ({ title, url }))));
          } else if (panelTab === "hist") {
            const row = document.createElement("div"); row.className = "row3";
            row.appendChild(pbtn("Clear History", () => { store("m3-ie-history", []); drawPanel(); }));
            panel.append(h4("History"), row, list(load("m3-ie-history", []), { empty: "No pages yet." }));
          } else if (panelTab === "search") {
            panel.append(h4("Search"));
            const f = document.createElement("form"); f.innerHTML = `<input class="fld" style="width:100%;box-sizing:border-box" placeholder="Search the web"><div class="row3"></div>`;
            const inp = f.querySelector("input"); inp.addEventListener("pointerdown", (e) => e.stopPropagation());
            f.querySelector(".row3").append(pbtn("Google", () => inp.value.trim() && go(SEARCH(inp.value.trim()))),
              pbtn("Wikipedia", () => inp.value.trim() && go(`https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(inp.value.trim())}`)));
            f.addEventListener("submit", (e) => { e.preventDefault(); if (inp.value.trim()) go(SEARCH(inp.value.trim())); });
            panel.appendChild(f); setTimeout(() => inp.focus(), 50);
          }
        };
        const openPanel = (p) => { panelTab = panelTab === p ? "" : p; store("m3-ie-panel", panelTab); drawPanel(); };
        c.querySelectorAll(".ie-tabs span[data-p]").forEach((s) => s.addEventListener("click", () => openPanel(s.dataset.p)));
        c.querySelector(".ie-tabs .tg").addEventListener("click", () => openPanel(panelTab ? panelTab : "fav"));
        drawPanel();

        // Clicking inside the page brings this window to the front.
        const onBlur = () => setTimeout(() => { if (frame.getRootNode().activeElement === frame && F().frontKey() !== KEY) F().window({ key: KEY }); }, 0);
        window.addEventListener("blur", onBlur);
        // While dragging / resizing, the page must not swallow the pointer.
        const dragOn = () => win.el.classList.add("dragging"), dragOff = () => win.el.classList.remove("dragging");
        win.el.querySelectorAll(".tb, .size").forEach((t) => t.addEventListener("pointerdown", dragOn));
        window.addEventListener("pointerup", dragOff);
        // Free the page's memory when the window closes.
        win.spec.onClose = () => {
          clearTimeout(timer);
          window.removeEventListener("blur", onBlur); window.removeEventListener("pointerup", dragOff);
          try { frame.removeAttribute("srcdoc"); frame.src = "about:blank"; } catch (e) { /* ignore */ }
          frame.remove();
        };
        go(HOME);
        return null;
      },
    }, from);
  }

  // Registers the app with the Finder.
  function setup() {
    const f = F();
    f.addStyle(STYLE);
    f.register({ id: "browser", name: "Internet Explorer", open: browser, icon: "mdi:web", color: "#2f7db5", os9: 15 });
  }
  if (window.__m3Finder) setup(); else window.addEventListener("m3-finder-ready", setup, { once: true });
})();
