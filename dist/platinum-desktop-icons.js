// Platinum Desktop Icons: Mac OS 9 desktop icons down the right edge of the screen.
// Home Assistant HD at the top right, then the aliases Browse the Internet, Mail,
// QuickTime Player and Sherlock 2 on a 64px grid, and the Trash at the bottom right,
// spaced and labeled like the Mac OS 9 desktop. Click selects (icon darkens, label turns
// white on black), double-click opens, drag moves an icon (positions saved per browser,
// m3-desk-pos). Opens: HD = the Home Assistant HD window (switching to its view if needed),
// Browse the Internet = Internet Explorer, Mail = your mail app (mailto:), QuickTime Player
// and Sherlock = those apps, Trash = the Trash folder (full icon when it holds documents).
// Icon images: the user's own copies in /config/www/os9-icons/desktop-*.png (not shipped in
// the repo); without them each icon falls back to a Material icon.
// Shown with the M3 RetroBoot theme (m3-titlebar: "1", or m3-desktop-icons: "1") on screens
// at least 700px wide; the dashboard keeps a 112px right margin so cards don't cover them.
// To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-desktop-icons.js?v=N.
// Depends on: Theme switch m3-titlebar (or m3-desktop-icons). Uses the Finder and HD card.
// Turn off for one browser: Control Panels > Extensions Manager > "Desktop Icons" (id "desktopicons").
// Provides (window globals): window.__m3DesktopIcons, window.__m3DesktopIconsReset.
// Uses (from other files): window.__m3Finder, window.__m3TrashCount.
// Sends events: m3-finder-open, m3-show-card.
// Listens for events: m3-trash-changed.
// Saved settings (localStorage / Home Assistant user data): m3-desk-pos, m3-extensions-off.
//
// Code map (in file order):
//   launch — Opens a Finder app by id (Browse the Internet, QuickTime, Sherlock 2, Newsstand).
//   openHD — Shows the Home Assistant HD card, switching to its view if needed.
//   findDeep — Searches open shadow roots for a selector.
//   topBar — Measures where the menu bar ends (icons start below it).
//   layout — Places icons in their default grid or saved positions.
//   select — Selects/deselects an icon.
//   setTrash — Shows the empty or full Trash icon.
//   build — Creates the icon layer and its icons.
//   unmount — Removes the icon layer.
//   setAppArt — Uses an app's own drawn icon (e.g. Newsstand) once that app has loaded.
//   sync — Adds or removes the icons as the theme / page / screen width changes.
//
// Debugging:
//   • window.__m3DesktopIconsReset() puts icons back; positions are in localStorage
//     m3-desk-pos.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3DesktopIcons) return;
  // Extensions Manager (Control Panels) can turn this off for this browser.
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("desktopicons")) return; } catch (e) { /* ignore */ }
  window.__m3DesktopIcons = true;

  const DIR = "/local/os9-icons/";
  const POS_KEY = "m3-desk-pos";
  const MIN_W = 700, GUTTER = 112, STEP = 64;
  const F = () => window.__m3Finder;
  const ICONS = [
    { id: "hd", name: "Home Assistant HD", img: "desktop-hd", mdi: "mdi:harddisk", open: openHD,
      balloon: "This is the Home Assistant hard disk. Double-click it to see what's on it." },
    // Uses the Newsstand app's own drawn icon (platinum-newsstand.js), once that app has loaded.
    { id: "newsstand", name: "Newsstand", app: "newsstand", mdi: "mdi:newspaper-variant", open: () => launch("newsstand"),
      balloon: "This is Newsstand. Double-click it to read Google News and your RSS feeds." },
    { id: "internet", name: "Browse the Internet", alias: true, img: "desktop-internet", mdi: "mdi:web", open: () => launch("browser"),
      balloon: "This is an alias of Internet Explorer. Double-click it to browse the Internet." },
    { id: "mail", name: "Mail", alias: true, img: "desktop-mail", mdi: "mdi:email-outline", open: () => { window.location.href = "mailto:"; },
      balloon: "This is an alias of your mail program. Double-click it to write an email." },
    { id: "quicktime", name: "QuickTime Player", alias: true, img: "desktop-quicktime", mdi: "mdi:play-circle-outline", open: () => launch("quicktime"),
      balloon: "This is an alias of QuickTime Player. Double-click it to control what a speaker is playing." },
    { id: "sherlock", name: "Sherlock 2", alias: true, img: "desktop-sherlock", mdi: "mdi:magnify", open: () => launch("sherlock"),
      balloon: "This is an alias of Sherlock. Double-click it to find devices, rooms or things on the Internet." },
    { id: "trash", name: "Trash", img: "desktop-trash", full: "6", mdi: "mdi:delete-outline", bottom: true,
      open: () => window.dispatchEvent(new CustomEvent("m3-finder-open", { detail: { kind: "trash" } })),
      balloon: "This is the Trash. Items you throw away go here. Choose Empty Trash from the Special menu to delete them." },
  ];

  // Opens a Finder app by id (Browse the Internet, QuickTime, Sherlock 2, Newsstand).
  function launch(app) { const f = F(); if (f && f.launch) f.launch(app); }
  // Shows the Home Assistant HD card, switching to its view if needed.
  function openHD() {
    const root = findDeep("hui-root");
    const cfg = root && root.lovelace && root.lovelace.config;
    const has = (v) => JSON.stringify(v).includes("custom:platinum-hd-card");
    const show = () => window.dispatchEvent(new CustomEvent("m3-show-card", { detail: { tag: "platinum-hd-card" } }));
    if (!cfg) return show();
    const parts = location.pathname.split("/").filter(Boolean);
    const i = cfg.views.findIndex(has);
    if (i < 0) return;
    const p = cfg.views[i].path || String(i);
    if (parts[1] === p || (!parts[1] && i === 0)) return show();
    history.pushState(null, "", `/${parts[0]}/${p}`);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    setTimeout(show, 700);
  }

  const STYLE = `
    .m3desk { position: fixed; inset: 0; pointer-events: none; z-index: 3; }
    .m3desk .di { position: absolute; width: 32px; pointer-events: auto; display: flex; flex-direction: column; align-items: center;
      touch-action: none; user-select: none; -webkit-user-select: none; cursor: default; }
    .m3desk .di .ic { width: 32px; height: 32px; background: center / 32px 32px no-repeat; image-rendering: pixelated; --mdc-icon-size: 32px; }
    .m3desk .di .ic ha-icon { width: 32px; height: 32px; color: #fff; filter: drop-shadow(1px 1px 0 #000); }
    .m3desk .di .lb { margin-top: 0; height: 13px; padding: 0 3px; white-space: nowrap; background: #cfcfe1; color: #000;
      font: var(--m3-views-font, 11px 'RetroBoot Small', Geneva, Verdana, sans-serif); line-height: var(--m3-views-lh, 13px); letter-spacing: var(--m3-views-ls, 0.2px); -webkit-font-smoothing: none; font-smooth: never; }
    .m3desk .di.alias .lb { font-style: italic; }
    .m3desk .di.sel .ic { filter: brightness(0.5); }
    .m3desk .di.sel .lb { background: #000; color: #fff; }
    .m3desk .di.drag { opacity: 0.6; }
    hui-view-container.m3desk-gutter { padding-right: ${GUTTER}px; box-sizing: border-box; }
  `;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLE);

  const loadPos = () => { try { return JSON.parse(localStorage.getItem(POS_KEY)) || {}; } catch (e) { return {}; } };
  const savePos = (p) => { try { localStorage.setItem(POS_KEY, JSON.stringify(p)); } catch (e) { /* ignore */ } };
  let pos = loadPos(), built = null, imgOk = null, sel = null;

  // Searches open shadow roots for a selector.
  function findDeep(sel2, node = document, depth = 0) {
    if (depth > 9 || !node) return null;
    const direct = node.querySelector && node.querySelector(sel2);
    if (direct) return direct;
    for (const el of node.querySelectorAll ? node.querySelectorAll("*") : []) {
      if (el.shadowRoot) { const r = findDeep(sel2, el.shadowRoot, depth + 1); if (r) return r; }
    }
    return null;
  }
  const enabled = () => {
    const cs = getComputedStyle(document.documentElement);
    const v = cs.getPropertyValue("--m3-desktop-icons").trim();
    if (v) return v === "1" && window.innerWidth >= MIN_W;
    return cs.getPropertyValue("--m3-titlebar").trim() === "1" && window.innerWidth >= MIN_W;
  };
  const checkImg = () => new Promise((res) => {
    if (imgOk !== null) return res(imgOk);
    const i = new Image(); i.onload = () => res(imgOk = true); i.onerror = () => res(imgOk = false); i.src = DIR + "desktop-hd.png?v=1";
  });

  // Default layout, measured from Mac OS 9 (640x480): icons centered 48px from the right
  // edge, the first 8px below the menu bar, 64px apart; the Trash's label ends 24px above
  // the bottom of the screen.
  function topBar() {
    const mb = findDeep(".m3mb");
    return mb ? Math.round(mb.getBoundingClientRect().bottom) : 20;
  }
  // Places icons in their default grid or saved positions.
  function layout() {
    if (!built) return;
    const vw = window.innerWidth, vh = window.innerHeight, top0 = topBar() + 8;
    let n = 0;
    for (const it of ICONS) {
      const el = built.els[it.id];
      const w = el.offsetWidth || 32, h = el.offsetHeight || 45;
      let cx, y;
      if (pos[it.id]) { cx = vw - pos[it.id].r; y = pos[it.id].t; }
      else { cx = vw - 48; y = it.bottom ? vh - 24 - h : top0 + STEP * n; }
      if (!it.bottom) n++;
      cx = Math.max(w / 2, Math.min(vw - w / 2, cx));
      y = Math.max(top0 - 8, Math.min(vh - h, y));
      el.style.left = `${Math.round(cx - w / 2)}px`;
      el.style.top = `${Math.round(y)}px`;
    }
  }
  // Selects/deselects an icon.
  function select(id) {
    sel = id;
    for (const [k, el] of Object.entries(built ? built.els : {})) el.classList.toggle("sel", k === id);
  }
  // Shows the empty or full Trash icon.
  function setTrash() {
    if (!built || !imgOk) return;
    const it = ICONS.find((i) => i.id === "trash");
    const full = (window.__m3TrashCount || 0) > 0;
    built.els.trash.querySelector(".ic").style.backgroundImage = `url("${DIR}${full ? it.full : it.img}.png?v=1")`;
  }

  // Creates the icon layer and its icons.
  function build(root) {
    const sr = root.shadowRoot;
    if (!sr.adoptedStyleSheets.includes(sheet)) sr.adoptedStyleSheets = [...sr.adoptedStyleSheets, sheet];
    const vc = sr.querySelector("hui-view-container");
    if (vc) vc.classList.add("m3desk-gutter");
    const host = vc ? vc.parentNode : sr;
    const layer = document.createElement("div");
    layer.className = "m3desk";
    const els = {};
    for (const it of ICONS) {
      const el = document.createElement("div");
      el.className = "di" + (it.alias ? " alias" : "");
      el.dataset.balloon = it.balloon;
      el.innerHTML = `<div class="ic"></div><div class="lb"></div>`;
      el.querySelector(".lb").textContent = it.name;
      const ic = el.querySelector(".ic");
      if (it.app) { if (!setAppArt(it, ic)) { const h = document.createElement("ha-icon"); h.setAttribute("icon", it.mdi); h.icon = it.mdi; ic.appendChild(h); } }
      else if (imgOk) ic.style.backgroundImage = `url("${DIR}${it.img}.png?v=1")`;
      else { const h = document.createElement("ha-icon"); h.setAttribute("icon", it.mdi); h.icon = it.mdi; ic.appendChild(h); }
      // Click selects, double-click opens, drag moves.
      let start = null;
      el.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        select(it.id);
        const r = el.getBoundingClientRect();
        start = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, moved: false, id: e.pointerId };
        el.setPointerCapture(e.pointerId);
      });
      el.addEventListener("pointermove", (e) => {
        if (!start || e.pointerId !== start.id) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (!start.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
        start.moved = true; el.classList.add("drag");
        el.style.left = `${Math.round(start.l + dx)}px`; el.style.top = `${Math.round(start.t + dy)}px`;
      });
      const end = (e) => {
        if (!start || e.pointerId !== start.id) return;
        if (start.moved) {
          const r = el.getBoundingClientRect();
          pos[it.id] = { r: Math.round(window.innerWidth - (r.left + r.width / 2)), t: Math.round(r.top) };
          savePos(pos);
          layout();
        }
        el.classList.remove("drag");
        start = null;
      };
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", end);
      el.addEventListener("dblclick", (e) => { e.stopPropagation(); it.open(); });
      layer.appendChild(el);
      els[it.id] = el;
    }
    host.appendChild(layer);
    built = { root, layer, vc, els };
    layout();
    setTrash();
    if (sel) select(sel);
  }
  // Removes the icon layer.
  function unmount() {
    if (!built) return;
    built.layer.remove();
    if (built.vc) built.vc.classList.remove("m3desk-gutter");
    built = null;
  }
  // An app's drawn icon (a CSS url) from the Finder's app list; false until the app has loaded.
  function setAppArt(it, ic) {
    const a = F() && F().apps && F().apps[it.app], art = a && String(a.os9 || "");
    if (!art.startsWith("url(")) return false;
    ic.textContent = ""; ic.style.backgroundImage = art;
    return true;
  }
  // Adds or removes the icons as the theme / page / screen width changes.
  async function sync() {
    if (built) for (const it of ICONS) if (it.app) { const ic = built.els[it.id].querySelector(".ic"); if (!ic.style.backgroundImage) setAppArt(it, ic); }
    if (!enabled()) { unmount(); return; }
    const root = built && built.root.isConnected ? built.root : findDeep("hui-root");
    if (!root || !root.shadowRoot) { unmount(); return; }
    if (built && built.root === root && built.layer.isConnected && built.vc && built.vc.isConnected) { layout(); return; }
    unmount();
    await checkImg();
    if (!built) build(root);
  }

  // Clicking anywhere else deselects.
  window.addEventListener("pointerdown", () => { if (sel) select(null); });
  window.addEventListener("resize", () => sync());
  window.addEventListener("location-changed", () => setTimeout(sync, 300));
  window.addEventListener("m3-trash-changed", setTrash);
  // "Restore default positions": window.__m3DesktopIconsReset()
  window.__m3DesktopIconsReset = () => { pos = {}; savePos(pos); layout(); };
  setInterval(sync, 2000);
  sync();
})();
