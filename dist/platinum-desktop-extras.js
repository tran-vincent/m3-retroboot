// Platinum Desktop Extras: the smaller Mac OS 9 behaviors of the Mac OS 9 dashboard.
//  • Classic cursors: the black Mac OS arrow everywhere (I-beam kept in text fields), and the
//    wristwatch while something is starting (startup screen, opening a window, changing views).
//  • Contextual menus: right-click (or Control-click) the desktop, a card, a Finder window or
//    a desktop icon for a Mac OS 9-style menu (Help, Close Window, Add To Favorites, Change
//    Desktop Background…). Hold Shift while right-clicking for the browser's own menu.
//  • Favorites: File > Add To Favorites (or the contextual menu) adds the front window (a room
//    folder, an application, Control Panels, Documents…); Apple menu > Favorites opens them.
//    Saved per browser (m3-favorites).
//  • Keyboard shortcuts: ⌘/Ctrl-? Documentation, ⌘/Ctrl-F Find (Sherlock). (⌘O, ⌘W and ⌘I are
//    handled by the Finder windows.)
// Only with the M3 RetroBoot theme (m3-titlebar: "1"). API: window.__m3Desk.
// To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-desktop-extras.js?v=N.
// Depends on: Theme switch m3-titlebar. Uses the Finder, Help Center and Balloons when present.
// Turn off for one browser: Control Panels > Extensions Manager > "Desktop Extras" (id "extras").
// Provides (window globals): window.__m3Desk.
// Uses (from other files): window.__m3Balloons, window.__m3DesktopIconsReset,
//     window.__m3Finder, window.__m3HelpCenter, window.__m3HideCard.
// Sends events: m3-about-open, m3-finder-open, m3-show-card.
// Listens for events: m3-finder-open.
// Saved settings (localStorage / Home Assistant user data): m3-extensions-off, m3-favorites.
//
// Code map (in file order):
//   adoptCursor — Adds the cursor stylesheet to the page and every open shadow root.
//   cursors — Re-walks shadow roots every few seconds so new cards get the Mac cursor.
//   busy — Shows the wristwatch cursor for a moment.
//   describeKey — Turns a Finder window key into a Favorites entry (name + how to open it).
//   addFavorite — File > Add To Favorites.
//   openFavorite — Opens a saved favorite.
//   showCtx — Builds and shows a right-click (contextual) menu at the pointer.
//   hardReload — Reload: re-downloads /local and /hacsfiles files past the cache, then reloads.
//   itemsFor — Chooses the contextual-menu items for what was right-clicked.
//
// Debugging:
//   • window.__m3Desk.busy(ms) shows the wristwatch; localStorage m3-favorites holds Favorites.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Desk) return;
  // Extensions Manager (Control Panels) can turn this off for this browser.
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("extras")) return; } catch (e) { /* ignore */ }
  const themeOn = () => getComputedStyle(document.documentElement).getPropertyValue("--m3-titlebar").trim() === "1";
  const F = () => window.__m3Finder;
  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";

  // ---- Cursors (original pixel art in the classic style) ---------------------------------------
  const pix = (rows, map) => {
    const c = document.createElement("canvas"); c.width = rows[0].length; c.height = rows.length;
    const x = c.getContext("2d");
    rows.forEach((row, y) => [...row].forEach((ch, i) => { if (map[ch]) { x.fillStyle = map[ch]; x.fillRect(i, y, 1, 1); } }));
    return c.toDataURL("image/png");
  };
  const ARROW = pix([
    "W          ", "WW         ", "W#W        ", "W##W       ", "W###W      ", "W####W     ", "W#####W    ", "W######W   ",
    "W#######W  ", "W########W ", "W#####WWWWW", "W##W##W    ", "W#WW##W    ", "WW  W##W   ", "W   W##W   ", "     W##W  ", "     W##W  ", "      WW   ",
  ], { W: "#fff", "#": "#000" });
  const WATCH = pix([
    "     ######     ", "     #....#     ", "     #....#     ", "    ########    ", "   #WWWWWWWW#   ", "  #WWWW#WWWWW#  ", "  #WWWW#WWWWW#  ", " ##WWWW#WWWWW## ",
    " ##WWWW###WWWW## ", "  #WWWWWWWWWW#  ", "  #WWWWWWWWWW#  ", "   #WWWWWWWW#   ", "    ########    ", "     #....#     ", "     #....#     ", "     ######     ",
  ], { W: "#fff", "#": "#000", ".": "#888" });
  const CUR_ARROW = `url("${ARROW}") 1 1, default`, CUR_WATCH = `url("${WATCH}") 8 8, wait`;
  const cursorSheet = new CSSStyleSheet();
  cursorSheet.replaceSync(`
    *:not(input):not(textarea):not(select):not([contenteditable]), *::before, *::after { cursor: var(--m3-cursor, auto) !important; }`);
  let curOn = false;
  // Adds the cursor stylesheet to the page and every open shadow root.
  function adoptCursor(node = document, depth = 0) {
    if (depth > 14 || !node) return;
    const sr = node === document ? document : node.shadowRoot;
    if (sr && sr.adoptedStyleSheets && !sr.adoptedStyleSheets.includes(cursorSheet)) sr.adoptedStyleSheets = [...sr.adoptedStyleSheets, cursorSheet];
    const scope = node === document ? document : node.shadowRoot;
    if (!scope) return;
    for (const el of scope.querySelectorAll("*")) if (el.shadowRoot) adoptCursor(el, depth + 1);
  }
  // Re-walks shadow roots every few seconds so new cards get the Mac cursor.
  function cursors() {
    const on = themeOn();
    const de = document.documentElement;
    if (on && !curOn) { de.style.setProperty("--m3-cursor", CUR_ARROW); curOn = true; }
    if (!on && curOn) { de.style.removeProperty("--m3-cursor"); curOn = false; }
    if (on) adoptCursor();
  }
  let busyT = null;
  // Shows the wristwatch cursor for a moment.
  function busy(ms = 600) {
    if (!curOn) return;
    document.documentElement.style.setProperty("--m3-cursor", CUR_WATCH);
    clearTimeout(busyT);
    busyT = setTimeout(() => { if (curOn) document.documentElement.style.setProperty("--m3-cursor", CUR_ARROW); }, ms);
  }
  window.addEventListener("location-changed", () => { busy(700); setTimeout(cursors, 800); });
  window.addEventListener("m3-finder-open", () => busy(500));
  // While the startup screen is up, show the watch.
  new MutationObserver(() => { if (document.querySelector(".m3boot")) busy(1000); }).observe(document.body, { childList: true });

  // ---- Favorites -------------------------------------------------------------------------------
  const FAV_KEY = "m3-favorites";
  const favs = () => { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch (e) { return []; } };
  const saveFavs = (l) => { try { localStorage.setItem(FAV_KEY, JSON.stringify(l)); } catch (e) { /* ignore */ } };
  const FOLDERS = { "control-panels": ["Control Panels", 36], applications: ["Applications", 44], documents: ["Documents", 24], trash: ["Trash", 7] };
  // Turns a Finder window key into a Favorites entry (name + how to open it).
  function describeKey(key, title) {
    if (!key) return null;
    if (key.startsWith("app:")) {
      const a = F() && F().apps && F().apps[key.slice(4)];
      return a ? { kind: "app", id: key.slice(4), name: a.name, icon: a.icon, os9: a.os9 } : null;
    }
    if (key.startsWith("area:")) return { kind: "area", id: key.slice(5), name: title || key.slice(5), os9: 24, icon: "mdi:folder" };
    if (FOLDERS[key]) return { kind: "folder", id: key, name: FOLDERS[key][0], os9: FOLDERS[key][1], icon: "mdi:folder" };
    return null;
  }
  const frontFav = () => { const f = F(); return f ? describeKey(f.frontKey(), f.frontTitle && f.frontTitle()) : null; };
  const same = (a, b) => a.kind === b.kind && a.id === b.id;
  // File > Add To Favorites.
  function addFavorite(item = frontFav()) {
    if (!item) return;
    const l = favs().filter((x) => !same(x, item)); l.push(item); saveFavs(l.slice(-20));
  }
  // Opens a saved favorite.
  function openFavorite(f) {
    if (f.kind === "app") F() && F().launch(f.id);
    else if (f.kind === "area") window.dispatchEvent(new CustomEvent("m3-finder-open", { detail: { kind: "area", id: f.id } }));
    else if (f.kind === "folder") window.dispatchEvent(new CustomEvent("m3-finder-open", { detail: { kind: f.id } }));
  }

  // ---- Contextual menus ------------------------------------------------------------------------
  const STYLE = `
    .m3ctx { position: fixed; z-index: 2147483400; min-width: 140px; white-space: nowrap; padding: 0;
      background: linear-gradient(#fff, #fff) 0 0 / calc(100% - 1px) 1px no-repeat, linear-gradient(#fff, #fff) 0 0 / 1px calc(100% - 1px) no-repeat,
        linear-gradient(#999, #999) 1px 100% / calc(100% - 1px) 1px no-repeat, linear-gradient(#999, #999) 100% 1px / 1px calc(100% - 1px) no-repeat, #dddddd;
      border: 1px solid #000; box-shadow: 1px 1px 0 #000; color: #000; font: var(--m3-large-font, 14px ${FONT}); line-height: 16px; font-synthesis: none;
      user-select: none; -webkit-user-select: none; }
    .m3ctx .it { position: relative; height: 16px; line-height: 16px; padding: 0 12px 0 20px; }
    .m3ctx .it.off { color: #999; }
    .m3ctx .it:not(.off):hover { background: var(--m3-menubar-highlight, #333399); color: #fff; }
    .m3ctx .ln { height: 6px; background: linear-gradient(transparent 2px, #888 2px 3px, #fff 3px 4px, transparent 4px); }
  `;
  let ctxEl = null;
  const closeCtx = () => { if (ctxEl) { ctxEl.remove(); ctxEl = null; } };
  // Builds and shows a right-click (contextual) menu at the pointer.
  function showCtx(x, y, items) {
    closeCtx();
    if (!document.getElementById("m3ctx-style")) { const st = document.createElement("style"); st.id = "m3ctx-style"; st.textContent = STYLE; document.head.appendChild(st); }
    const m = document.createElement("div"); m.className = "m3ctx";
    for (const it of items) {
      if (it === "-") { const l = document.createElement("div"); l.className = "ln"; m.appendChild(l); continue; }
      const d = document.createElement("div"); d.className = "it" + (it.go ? "" : " off"); d.textContent = it.label;
      if (it.go) d.addEventListener("click", (e) => { e.stopPropagation(); closeCtx(); it.go(); });
      m.appendChild(d);
    }
    m.addEventListener("pointerdown", (e) => e.stopPropagation());
    document.body.appendChild(m); ctxEl = m;
    const r = m.getBoundingClientRect();
    m.style.left = `${Math.round(Math.min(x, window.innerWidth - r.width - 2))}px`;
    m.style.top = `${Math.round(Math.min(y, window.innerHeight - r.height - 2))}px`;
  }
  // Reload like a hard refresh: re-download the dashboard's own files (custom cards, themes'
  // fonts and images under /local and /hacsfiles) past the browser cache, empty the frontend's
  // Cache Storage if there is one, then reload the page.
  async function hardReload() {
    busy(8000);
    try {
      const urls = [...new Set(performance.getEntriesByType("resource").map((e) => e.name)
        .filter((u) => u.startsWith(location.origin) && /\/(local|hacsfiles)\//.test(u)))];
      await Promise.race([Promise.all(urls.map((u) => fetch(u, { cache: "reload" }).catch(() => null))), new Promise((r) => setTimeout(r, 6000))]);
    } catch (e) { /* ignore */ }
    try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) { /* ignore */ }
    location.reload();
  }
  const help = () => (window.__m3HelpCenter ? window.__m3HelpCenter.open() : window.open("https://www.home-assistant.io/help/", "_blank", "noopener"));
  const showCard = (tag) => window.dispatchEvent(new CustomEvent("m3-show-card", { detail: { tag } }));
  const balloonsItem = () => window.__m3Balloons ? [{ label: window.__m3Balloons.on ? "Hide Balloons" : "Show Balloons", go: () => window.__m3Balloons.toggle() }] : [];

  // Chooses the contextual-menu items for what was right-clicked.
  function itemsFor(path) {
    const f = F();
    // The Stickies card's note area spans the empty desktop around its notes; a
    // right-click there (not on a note) counts as the desktop.
    const t0 = path[0], h0 = t0 instanceof Element && t0.getRootNode().host;
    const onDesk = !!(h0 && h0.localName === "platinum-stickies-card" && t0.classList.contains("desk"));
    if (!onDesk) for (const el of path) {
      if (!(el instanceof Element)) continue;
      // Desktop icon
      if (el.classList.contains("di") && el.closest && el.closest(".m3desk")) {
        return [{ label: "Help", go: help }, "-", { label: "Open", go: () => el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, composed: true })) }];
      }
      // Pop-up window tab or Finder window
      const isWin = el.classList.contains("w") && el.querySelector(":scope > .tb .tt");
      if (isWin && f) {
        const key = f.keyOf(el);
        const fav = describeKey(key, el.querySelector(":scope > .tb .tt").textContent);
        return [
          { label: "Help", go: help }, "-",
          { label: "Close Window", go: () => f.close(key) },
          { label: "Get Info", go: f.selection ? () => f.getInfo() : null },
          { label: "Add To Favorites", go: fav ? () => addFavorite(fav) : null },
          "-",
          { label: f.isPopup(key) ? "Turn Into Standard Window" : "Turn Into Pop-up Window", go: () => f.popup(key) },
        ];
      }
      if (el.classList.contains("ptab")) return [{ label: "Help", go: help }];
      // Menu bar / Control Strip: leave alone
      if (el.classList.contains("m3mb") || el.classList.contains("m3cs")) return [{ label: "Help", go: help }];
      // A card
      if (el.localName === "hui-card") {
        return [
          { label: "Help", go: help }, "-",
          { label: "Hide Window", go: window.__m3HideCard ? () => window.__m3HideCard(el) : null },
          ...balloonsItem(),
          "-",
          { label: "Change Desktop Background…", go: () => showCard("platinum-desktop-card") },
        ];
      }
    }
    // The desktop
    return [
      { label: "Help", go: help }, "-",
      { label: "Change Desktop Background…", go: () => showCard("platinum-desktop-card") },
      ...balloonsItem(),
      { label: "Clean Up", go: window.__m3DesktopIconsReset ? () => window.__m3DesktopIconsReset() : null },
      { label: "Reload", go: hardReload },
      "-",
      { label: "About This Computer", go: () => window.dispatchEvent(new Event("m3-about-open")) },
    ];
  }
  window.addEventListener("contextmenu", (e) => {
    if (!themeOn() || e.shiftKey) return;
    const path = e.composedPath();
    const t = path[0];
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|IFRAME|A)$/.test(t.tagName || ""))) return;
    if (!path.some((n) => n && n.localName === "home-assistant")) return;
    e.preventDefault();
    showCtx(e.clientX, e.clientY, itemsFor(path));
  }, true);
  // Close on a press outside the menu (a press on the menu itself must reach its items).
  window.addEventListener("pointerdown", (e) => { if (ctxEl && !e.composedPath().includes(ctxEl)) closeCtx(); }, true);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeCtx(); }, true);
  window.addEventListener("blur", closeCtx);
  window.addEventListener("scroll", closeCtx, true);

  // ---- Keyboard shortcuts ----------------------------------------------------------------------
  window.addEventListener("keydown", (e) => {
    if (!themeOn() || !(e.metaKey || e.ctrlKey) || e.altKey) return;
    const t = e.composedPath()[0];
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""))) return;
    if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
      e.preventDefault();
      if (window.__m3HelpCenter) window.__m3HelpCenter.open("https://www.home-assistant.io/docs/");
    } else if (e.key.toLowerCase() === "f" && !e.shiftKey && F() && F().apps && F().apps.sherlock) {
      e.preventDefault(); busy(400); F().launch("sherlock");
    }
  });

  window.__m3Desk = {
    favorites: () => favs(),
    addFavorite: (item) => addFavorite(item),
    removeFavorite: (item) => saveFavs(favs().filter((x) => !same(x, item))),
    openFavorite,
    canFavorite: () => !!frontFav(),
    busy,
  };
  cursors();
  setInterval(cursors, 4000);
})();
