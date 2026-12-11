// Retro Finder: Mac OS 9 Finder windows that open from the Home Assistant HD card.
//   - A room folder opens a list-view window (Name / State / Kind) of that area's
//     devices, grouped by kind with disclosure triangles. Click selects; double-click
//     toggles a light / switch / fan, activates a scene or script, or opens Get Info.
//   - "Control Panels" opens an icon-view window of panels: Date & Time, Energy Saver
//     (sleep time for the Matrix screen saver), Location Manager (people and zones) and
//     Monitors & Sound (media player volume).
//   - Get Info (File menu, Cmd/Ctrl-I, or double-clicking a sensor) shows a Mac OS 9 Info
//     window for the selected device, room folder or control panel.
// Windows float over the dashboard (below the menu bar), can be dragged by the title bar,
// rolled up with the collapse box and closed with the close box; File > Close Window /
// Cmd-W closes the front one. Uses the real Mac OS 9 icons in /config/www/os9-icons when
// they are there. API: window.__m3Finder (open, select, getInfo, closeFront, can).
// To undo: delete this resource (the HD card then only shows its opening animation).
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-finder.js?v=N.
// Depends on: Nothing; the other apps build on it. Its window layer lives in the dashboard
//     header.
// Provides (window globals): window.__m3Finder.
// Uses (from other files): window.__m3Scrollbars.
// Sends events: m3-finder-open-selection, m3-finder-ready, m3-finder-selection,
//     m3-idle-changed, m3-recent-changed.
// Listens for events: m3-finder-close, m3-finder-open, m3-finder-open-selection, m3-get-info.
// Saved settings (localStorage / Home Assistant user data): m3-idle-minutes, m3-recent-apps.
//
// Code map (in file order):
//   findHeader — Finds the dashboard header element that holds the window layer.
//   front — Brings a window to the front (title bar active).
//   zoom — Zoom-rectangle animation when a folder opens.
//   openWindow — Creates a Platinum window (frame, title bar, boxes, drag, resize, collapse,
//     zoom, scroll bars).
//   closeWindow — Closes a window and tells listeners (m3-finder-close).
//   findStrip — Finds the Control Strip (pop-up tabs sit above it).
//   placeTab — Positions a pop-up window's tab on the bottom edge.
//   popOpen — Slides a pop-up window up or down.
//   makePopup — Turns a window into a pop-up window (tab at the bottom).
//   unPopup — Turns a pop-up window back into a normal window.
//   noteRecent — Records an opened app in Recent Applications (localStorage m3-recent-apps).
//   setSel — Sets the selection used by File > Open / Get Info.
//   areaEntities — Lists a room's entities, grouped by kind.
//   areaWindow — Room folder window (list view; double-click toggles/activates).
//   controlPanels — Control Panels folder window.
//   faceWindow — Shared layout for a control panel window.
//   dateTimePanel — Date & Time panel.
//   energyPanel — Energy Saver panel (screen saver idle time, m3-idle-minutes).
//   locationPanel — Location Manager panel (people and zones).
//   soundPanel — Monitors & Sound panel (speaker volume — controls real devices).
//   getInfo — Get Info window for an entity or folder.
//   iconWindow — Generic icon-view window (used by apps and folders).
//   open — Opens a folder or panel by kind (control-panels, area, applications, documents,
//     trash, app).
//
// Debugging:
//   • window.__m3Finder is the API (open, window, register, launch, closeAll…). Events:
//     m3-finder-ready when loaded.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Finder) return;

  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  const FACE = "var(--m3-titlebar-face, #cccccc)";
  const LIGHT = "var(--m3-titlebar-stripe-light, #ffffff)";
  const DARK = "var(--m3-titlebar-stripe-dark, #777777)";
  // An os9 icon is a file name/number in /config/www/os9-icons, or drawn art given as a CSS url(...).
  const OS9 = (n) => (String(n).startsWith("url(") ? n : `url("/local/os9-icons/${n}.png?v=1")`);
  const hasArt = (n) => !!n && (os9ok || String(n).startsWith("url("));
  const hassNow = () => (document.querySelector("home-assistant") || {}).hass;

  const bar = (o) => `
      var(--m3-titlebar-closebox, none) left ${o}px top ${o}px / 13px 13px no-repeat,
      var(--m3-titlebar-collapsebox, none) right ${o}px top ${o}px / 13px 13px no-repeat,
      var(--m3-titlebar-zoombox, none) right ${o + 16}px top ${o}px / 13px 13px no-repeat,
      repeating-linear-gradient(180deg, ${LIGHT} 0 1px, transparent 1px 2px) left ${o + 17}px top ${o}px / 1px 12px no-repeat,
      repeating-linear-gradient(180deg, transparent 0 1px, ${DARK} 1px 2px) right ${o + 33}px top ${o}px / 1px 12px no-repeat,
      repeating-linear-gradient(180deg, ${LIGHT} 0 1px, ${DARK} 1px 2px) left ${o + 18}px top ${o}px / calc(100% - ${2 * o + 52}px) 12px no-repeat,
      ${FACE}`;
  const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${body}</svg>`)}")`;
  const tri = (cells) => svg(14, 14, cells.map(([x, y, w, h]) => `<rect x='${x}' y='${y}' width='${w}' height='${h}' fill='#888'/>`).join(""));
  const UP = tri([[6, 5, 2, 1], [5, 6, 4, 1], [4, 7, 6, 1], [3, 8, 8, 1]]);
  const DOWN = tri([[3, 5, 8, 1], [4, 6, 6, 1], [5, 7, 4, 1], [6, 8, 2, 1]]);
  const LEFT = tri([[5, 6, 1, 2], [6, 5, 1, 4], [7, 4, 1, 6], [8, 3, 1, 8]]);
  const RIGHT = tri([[5, 3, 1, 8], [6, 4, 1, 6], [7, 5, 1, 4], [8, 6, 1, 2]]);
  // Disclosure triangles (black, 9x9): right = closed, down = open.
  const DISC_R = svg(9, 9, [[2, 0, 1, 9], [3, 1, 1, 7], [4, 2, 1, 5], [5, 3, 1, 3], [6, 4, 1, 1]].map(([x, y, w, h]) => `<rect x='${x}' y='${y}' width='${w}' height='${h}'/>`).join(""));
  const DISC_D = svg(9, 9, [[0, 2, 9, 1], [1, 3, 7, 1], [2, 4, 5, 1], [3, 5, 3, 1], [4, 6, 1, 1]].map(([x, y, w, h]) => `<rect x='${x}' y='${y}' width='${w}' height='${h}'/>`).join(""));
  const L = (c, pos, size) => `linear-gradient(${c}, ${c}) ${pos} / ${size} no-repeat`;
  const SIZEBOX = svg(19, 19, (() => {
    let r = "<rect width='19' height='19' fill='#ccc'/><rect width='16' height='1' fill='#000'/><rect width='1' height='16' fill='#000'/>" +
      "<rect x='16' width='1' height='1' fill='#fff'/><rect x='1' y='1' width='16' height='1' fill='#fff'/><rect x='1' y='1' width='1' height='16' fill='#fff'/><rect y='16' width='2' height='1' fill='#fff'/>";
    const C = { 4: [9, 10], 5: [8], 6: [7, 11, 12], 7: [6, 10], 8: [5, 9, 13, 14], 9: [4, 8, 12], 10: [7, 11], 11: [6, 10], 12: [9], 13: [8] };
    const P = { 5: [10], 6: [9], 7: [8, 12], 8: [7, 11], 9: [6, 10, 14], 10: [5, 9, 13], 11: [8, 12], 12: [7, 11], 13: [10], 14: [9] };
    for (const [y, xs] of Object.entries(C)) xs.forEach((x) => { r += `<rect x='${x}' y='${y}' width='1' height='1' fill='#fff'/>`; });
    for (const [y, xs] of Object.entries(P)) xs.forEach((x) => { r += `<rect x='${x}' y='${y}' width='1' height='1' fill='#777'/>`; });
    return r;
  })());

  const STYLE = `
    :host { all: initial; }
    .layer { position: fixed; inset: 0; pointer-events: none; z-index: 5; }
    .w {
      position: fixed; pointer-events: auto; box-sizing: border-box;
      padding: 20px 4px 4px; min-width: 200px;
      background:
        ${L("#fff", "0 0", "calc(100% - 1px) 1px")}, ${L("#fff", "0 0", "1px calc(100% - 1px)")},
        ${L("#999", "1px 100%", "calc(100% - 1px) 1px")}, ${L("#999", "100% 1px", "1px calc(100% - 1px)")},
        ${L("#999", "3px 19px", "calc(100% - 7px) 1px")}, ${L("#999", "3px 19px", "1px calc(100% - 23px)")},
        ${L("#fff", "calc(100% - 3px) 20px", "1px calc(100% - 23px)")}, ${L("#fff", "4px calc(100% - 3px)", "calc(100% - 7px) 1px")},
        #cccccc;
      border: 1px solid #000; box-shadow: 1px 1px 0 #000;
      color: #000; font: var(--m3-text-font, 13px ${SMALL}); line-height: 16px; user-select: none; -webkit-user-select: none; cursor: default;
      display: flex; flex-direction: column;
    }
    .w.shaded { height: 20px !important; padding: 0; overflow: hidden; }
    /* Pop-up windows (drag a window's title bar to the bottom of the screen): the window
       hides behind a tab on the bottom edge and slides up when the tab is clicked. */
    .w.popw { transition: top 0.15s steps(5); }
    .w.popw:not(.popopen) { visibility: hidden; }
    .ptab { position: fixed; bottom: 0; height: 20px; box-sizing: border-box; padding: 0 14px; pointer-events: auto;
      display: flex; align-items: center; gap: 4px; white-space: nowrap; cursor: default; touch-action: none;
      background: linear-gradient(#fff, #fff) 1px 1px / calc(100% - 3px) 1px no-repeat, linear-gradient(#fff, #fff) 1px 1px / 1px 100% no-repeat,
        linear-gradient(#999, #999) calc(100% - 2px) 2px / 1px 100% no-repeat, #dddddd;
      border: 1px solid #000; border-bottom: 0; border-radius: 5px 5px 0 0; box-shadow: 1px 0 0 #000;
      font: var(--m3-large-font, 14px ${FONT}); line-height: 16px; color: #000; user-select: none; -webkit-user-select: none; }
    .ptab.on { background: ${bar(2)}; }
    .ptab i { flex: none; width: 16px; height: 16px; background: center / 16px 16px no-repeat; }
    .w.shaded > :not(.tb) { display: none; }
    .tb { position: absolute; top: 1px; left: 1px; right: 1px; height: 17px; background: ${bar(2)}; cursor: default; touch-action: none; }
    .w:not(.front) .tb { background: #dddddd; }
    .tb .ttl {
      position: absolute; top: 0; left: 50%; transform: translateX(-50%); max-width: calc(100% - 104px);
      height: 16px; padding: 0 6px; display: flex; align-items: center; gap: 4px;
      background: ${FACE}; font: var(--m3-large-font, 14px ${FONT}); line-height: 16px; white-space: nowrap; overflow: hidden;
    }
    .w:not(.front) .tb .ttl { background: #dddddd; color: #777; }
    .tb .ttl i { flex: none; width: 16px; height: 16px; background: center / 16px 16px no-repeat; }
    .tb .hit { position: absolute; top: 1px; width: 15px; height: 15px; cursor: pointer; }
    .tb .close { left: 1px; } .tb .shade { right: 1px; } .tb .zoomb { right: 17px; }
    .well { flex: 1; min-height: 0; border: 1px solid #000; display: flex; flex-direction: column; background: #fff; }
    .hdr {
      flex: none; height: 20px; box-sizing: border-box; display: flex; align-items: center; justify-content: center;
      white-space: nowrap; overflow: hidden;
      background: ${L("#fff", "0 0", "calc(100% - 1px) 1px")}, ${L("#fff", "0 0", "1px calc(100% - 1px)")},
        ${L("#aaa", "1px 100%", "calc(100% - 1px) 1px")}, ${L("#aaa", "100% 1px", "1px calc(100% - 1px)")}, #dddddd;
      border-bottom: 1px solid #000;
    }
    .main { flex: 1; min-height: 0; display: flex; }
    .pane { flex: 1; min-width: 0; overflow: auto; background: #fff; scrollbar-width: none; }
    .pane::-webkit-scrollbar { display: none; }
    .vbar { flex: none; width: 15px; box-sizing: border-box; border-left: 1px solid #000;
      background: ${DOWN} left bottom / 14px 14px no-repeat, ${L("#888", "left bottom 14px", "14px 1px")},
        ${UP} left bottom 15px / 14px 14px no-repeat, ${L("#555", "left bottom 29px", "14px 1px")}, #eee; }
    .hbar { flex: none; height: 15px; box-sizing: border-box; border-top: 1px solid #000;
      background: ${RIGHT} right 15px top / 14px 14px no-repeat, ${L("#888", "right 29px top", "1px 14px")},
        ${LEFT} right 30px top / 14px 14px no-repeat, ${L("#555", "right 44px top", "1px 14px")}, #eee; }
    .size { position: absolute; right: 1px; bottom: 1px; width: 19px; height: 19px; background: ${SIZEBOX}; cursor: nwse-resize; touch-action: none; }
    .zoom { position: fixed; border: 1px dotted #000; pointer-events: none; box-sizing: border-box; }
    /* List view */
    .cols { flex: none; display: grid; grid-template-columns: var(--cols); height: 17px; border-bottom: 1px solid #000; background: #ddd; }
    .cols div { box-sizing: border-box; padding: 0 6px; line-height: 16px; font: var(--m3-text-font, 13px ${SMALL}); line-height: 16px; border-right: 1px solid #999;
      box-shadow: inset 1px 1px 0 #fff; white-space: nowrap; overflow: hidden; }
    .cols div.sorted { background: #bbb; box-shadow: inset 1px 1px 0 #ddd; }
    .row { display: grid; grid-template-columns: var(--cols); height: 18px; align-items: center; }
    .row > div { padding: 0 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .row > div:first-child { background: #eee; display: flex; align-items: center; gap: 4px; padding-left: calc(4px + var(--lvl, 0) * 16px); }
    .row .disc { flex: none; width: 9px; height: 9px; background: ${DISC_R}; cursor: pointer; }
    .row.open .disc { background: ${DISC_D}; }
    .row .nodisc { flex: none; width: 9px; }
    .row ha-icon { flex: none; --mdc-icon-size: 16px; width: 16px; height: 16px; display: inline-flex; }
    .row .gi { flex: none; width: 16px; height: 16px; background: center / 16px 16px no-repeat; }
    .row .nm { overflow: hidden; text-overflow: ellipsis; padding: 0 2px; }
    .row.sel .nm { background: #000; color: #fff; }
    .row .st, .row .kd { color: #000; }
    /* Icon view */
    .icons { display: grid; grid-template-columns: repeat(auto-fill, 96px); grid-auto-rows: 64px; padding: 6px 0 0; justify-content: start; }
    .ii { display: flex; flex-direction: column; align-items: center; }
    .ii .ic { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; --mdc-icon-size: 30px; filter: drop-shadow(2px 2px 1px rgba(0,0,0,.35)); }
    .ii .nm { max-width: 92px; padding: 0 2px; height: 13px; font: var(--m3-text-font, 13px ${SMALL}); line-height: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ii.sel .ic { filter: brightness(.5) drop-shadow(2px 2px 1px rgba(0,0,0,.35)); }
    .ii .ic.art { filter: none; }
    .ii.sel .ic.art { filter: brightness(.5); }
    .ii.sel .nm { background: #000; color: #fff; }
    /* Panels (Date & Time, ...) and Get Info: window face */
    .face { flex: 1; min-height: 0; overflow: auto; background: #dddddd; padding: 10px 12px 12px; scrollbar-width: none; }
    .face::-webkit-scrollbar { display: none; }
    .grp { position: relative; border: 1px solid #888; box-shadow: 1px 1px 0 #fff, inset 1px 1px 0 #fff; padding: 12px 10px 8px; margin: 8px 0 10px; }
    .grp > .gl { position: absolute; top: -8px; left: 8px; padding: 0 4px; background: #dddddd; font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; }
    .kv { display: grid; grid-template-columns: max-content 1fr; column-gap: 8px; row-gap: 4px; align-items: baseline; }
    .kv b { font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; font-weight: 400; text-align: right; }
    .kv span { overflow-wrap: anywhere; }
    .field { display: inline-block; min-width: 120px; padding: 1px 6px; background: #fff; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff; font: var(--m3-text-font, 13px ${SMALL}); line-height: 16px; }
    .big { font: 22px/26px ${FONT}; }
    .slider { position: relative; height: 16px; margin: 4px 0; touch-action: none; cursor: pointer; }
    .slider .tr { position: absolute; left: 0; right: 0; top: 6px; height: 4px; box-sizing: border-box; border: 1px solid #000; background: #fff; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff; }
    .slider .th { position: absolute; top: 0; width: 11px; height: 16px; margin-left: -6px; box-sizing: border-box; border: 1px solid #000; background: #ccccff;
      box-shadow: inset 1px 1px 0 #fff, inset -1px -1px 0 #6666cc; clip-path: polygon(0 0, 100% 0, 100% 70%, 50% 100%, 0 70%); }
    .ticks { position: relative; height: 12px; margin: 0 2px; font: var(--m3-label-font, 11px ${SMALL}); line-height: 12px; color: #333; }
    .ticks span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; }
    .ticks span:first-child { transform: none; } .ticks span:last-child { transform: translateX(-100%); }
    .chk { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
    .chk i { width: 12px; height: 12px; box-sizing: border-box; border: 1px solid #000; background: #fff; box-shadow: inset 1px 1px 0 #ccc; position: relative; }
    .chk.on i::after { content: "\\2715"; position: absolute; inset: -2px 0 0 1px; font: var(--m3-label-font, 11px ${SMALL}); line-height: 12px; }
    .mp { display: grid; grid-template-columns: minmax(90px, 1fr) 140px auto; gap: 4px 10px; align-items: center; margin-bottom: 4px; }
    .info-top { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
    .info-top .ic { width: 32px; height: 32px; flex: none; display: flex; align-items: center; justify-content: center; --mdc-icon-size: 30px; background: center / 32px 32px no-repeat; }
    .info-top .nm { font: var(--m3-large-font, 14px ${FONT}); line-height: 18px; }
    .show { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
    .popup { display: inline-flex; align-items: center; height: 18px; padding: 0 22px 0 8px; position: relative; background: #ddd; border: 1px solid #000; border-radius: 3px;
      box-shadow: inset 1px 1px 0 #fff, 1px 1px 0 #000; font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; }
    .popup::after { content: ""; position: absolute; right: 6px; top: 6px; border: 4px solid transparent; border-top: 5px solid #000; }
    .rule { height: 2px; background: linear-gradient(#888 0 1px, #fff 1px 2px); margin: 6px 0 10px; }
    /* Views Font (Appearance; Geneva 10 when the pixel fonts are installed) */
    .hdr, .row, .cols div, .ii .nm { font: var(--m3-views-font, 13px 'RetroBoot Small', Geneva, Verdana, sans-serif); letter-spacing: var(--m3-views-ls, normal); }
    .hdr, .row { line-height: 16px; } .cols div { line-height: 16px; } .ii .nm { line-height: var(--m3-views-lh, 13px); }
  `;

  // ---- Layer and windows ------------------------------------------------------------------
  const host = document.createElement("div");
  host.id = "m3-finder";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${STYLE}</style><div class="layer"></div>`;
  const layer = root.querySelector(".layer");
  // The windows live inside the dashboard header's stacking context (z-index 4), so they
  // float over every card but stay under the menu bar's pull-down menus (z-index 10).
  function findHeader(node = document, depth = 0) {
    if (depth > 8 || !node) return null;
    const r = node.querySelector && node.querySelector("hui-root");
    if (r) return r.shadowRoot && r.shadowRoot.querySelector(".header");
    for (const el of node.querySelectorAll ? node.querySelectorAll("*") : []) {
      if (el.shadowRoot) { const h = findHeader(el.shadowRoot, depth + 1); if (h) return h; }
    }
    return null;
  }
  const mount = () => {
    const header = findHeader();
    if (header) { if (host.parentNode !== header) header.insertBefore(host, header.firstChild); }
    else if (!host.isConnected) document.body.appendChild(host);
  };

  let os9ok = false;
  { const p = new Image(); p.onload = () => { os9ok = true; }; p.src = "/local/os9-icons/24.png?v=1"; }

  const wins = new Map(); // key -> { el, render, key }
  let zTop = 10;
  let cascade = 0;

  // Brings a window to the front (title bar active).
  function front(w) {
    for (const o of wins.values()) o.el.classList.remove("front");
    w.el.classList.add("front");
    w.el.style.zIndex = String(++zTop);
  }

  // Zoom-rectangle animation when a folder opens.
  function zoom(from, to, done) {
    if (!from) { done(); return; }
    const steps = 8;
    for (let s = 1; s <= steps; s++) {
      setTimeout(() => {
        const t = s / steps, z = document.createElement("div");
        z.className = "zoom";
        Object.assign(z.style, {
          left: `${Math.round(from.left + (to.left - from.left) * t)}px`, top: `${Math.round(from.top + (to.top - from.top) * t)}px`,
          width: `${Math.round(from.width + (to.width - from.width) * t)}px`, height: `${Math.round(from.height + (to.height - from.height) * t)}px`,
        });
        layer.appendChild(z);
        setTimeout(() => z.remove(), 90);
      }, s * 22);
    }
    setTimeout(done, steps * 22 + 40);
  }

  // spec: { key, title, os9, icon, w, h, header, body: (container) => render fn, list: bool }
  function openWindow(spec, from) {
    if (!wins.size) openDash = location.pathname.split("/").filter(Boolean)[0] || "";
    mount();
    const have = wins.get(spec.key);
    if (have) { front(have); have.el.classList.remove("shaded"); return have; }
    const vw = window.innerWidth, vh = window.innerHeight;
    const w = Math.min(spec.w || 420, vw - 16), h = Math.min(spec.h || 300, vh - 110);
    const left = Math.max(8, Math.round((vw - w) / 2) + (cascade % 5) * 20 - 40);
    const top = Math.max(96, Math.round(110 + (cascade % 5) * 20));
    cascade++;
    const el = document.createElement("div");
    el.className = "w";
    Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
    el.innerHTML = `<div class="tb"><span class="hit close" title="Close"></span><span class="ttl"><i></i><span class="tt"></span></span><span class="hit zoomb" title="Zoom"></span><span class="hit shade" title="Collapse / expand"></span></div>`;
    el.querySelector(".tt").textContent = spec.title;
    const ti = el.querySelector(".ttl i");
    if (hasArt(spec.os9)) ti.style.backgroundImage = OS9(spec.os9);
    else ti.style.display = "none";
    if (spec.minW) el.style.minWidth = `${spec.minW}px`;
    if (spec.cls) el.classList.add(...spec.cls.split(" "));
    const win = { el, key: spec.key, render: null, spec };
    const content = document.createElement("div");
    content.style.cssText = "display:contents";
    el.appendChild(content);
    const size = document.createElement("div"); size.className = "size"; el.appendChild(size);
    if (spec.noSize) size.style.display = "none";
    win.render = spec.build(content, win);
    // Mac OS 9 scroll bars (platinum-scrollbars.js), when that file is loaded.
    if (window.__m3Scrollbars) window.__m3Scrollbars.attach(content);
    // Title bar: drag; close box; collapse box / double-click.
    const tb = el.querySelector(".tb");
    el.querySelector(".close").addEventListener("click", (e) => { e.stopPropagation(); closeWindow(win); });
    const shade = (e) => { e.stopPropagation(); el.classList.toggle("shaded"); };
    el.querySelector(".shade").addEventListener("click", shade);
    // Zoom box: fill the screen between the menu bar and the Control Strip, click again to restore.
    const zoomBox = (e) => {
      if (e) e.stopPropagation();
      el.classList.remove("shaded");
      if (win.prev) { Object.assign(el.style, win.prev); win.prev = null; }
      else {
        win.prev = { left: el.style.left, top: el.style.top, width: el.style.width, height: el.style.height };
        const hdr = findHeader();
        const top = Math.round(hdr ? hdr.getBoundingClientRect().bottom : 76) + 2;
        Object.assign(el.style, { left: "0px", top: `${top}px`, width: `${window.innerWidth - 2}px`, height: `${window.innerHeight - top - 36}px` });
      }
      if (spec.onResize) spec.onResize();
    };
    win.zoom = zoomBox;
    if (spec.noSize) el.querySelector(".zoomb").style.display = "none";
    else el.querySelector(".zoomb").addEventListener("click", zoomBox);
    tb.addEventListener("dblclick", shade);
    const drag = (target, onMove, onUp) => target.addEventListener("pointerdown", (e) => {
      if (e.target.classList.contains("hit")) return;
      e.preventDefault(); front(win);
      const sx = e.clientX, sy = e.clientY, r = el.getBoundingClientRect();
      target.setPointerCapture(e.pointerId);
      const mv = (ev) => onMove(ev.clientX - sx, ev.clientY - sy, r);
      const up = (ev) => {
        target.removeEventListener("pointermove", mv); target.removeEventListener("pointerup", up); target.removeEventListener("pointercancel", up);
        if (onUp && ev.type === "pointerup") onUp(ev);
      };
      target.addEventListener("pointermove", mv); target.addEventListener("pointerup", up); target.addEventListener("pointercancel", up);
    });
    drag(tb, (dx, dy, r) => {
      el.style.left = `${Math.round(Math.min(window.innerWidth - 40, Math.max(-r.width + 60, r.left + dx)))}px`;
      el.style.top = `${Math.round(Math.min(window.innerHeight - 20, Math.max(76, r.top + dy)))}px`;
    }, (ev) => { if (!win.pop && ev.clientY >= window.innerHeight - 10) makePopup(win); });
    drag(size, (dx, dy, r) => {
      win.prev = null;
      el.style.width = `${Math.round(Math.max(200, r.width + dx))}px`;
      el.style.height = `${Math.round(Math.max(120, r.height + dy))}px`;
    });
    el.addEventListener("pointerdown", () => front(win), true);
    wins.set(spec.key, win);
    if (/^app:/.test(spec.key)) noteRecent(spec.key.slice(4));
    el.style.visibility = "hidden";
    layer.appendChild(el);
    front(win);
    const to = el.getBoundingClientRect();
    zoom(from, to, () => { el.style.visibility = ""; });
    if (win.render) win.render();
    return win;
  }

  // Closes a window and tells listeners (m3-finder-close).
  function closeWindow(win) {
    if (!win) return;
    if (win.pop) win.pop.tab.remove();
    win.el.remove();
    wins.delete(win.key);
    if (win.spec.onClose) try { win.spec.onClose(); } catch (e) { /* ignore */ }
    if (sel && sel.win === win.key) setSel(null);
    const rest = [...wins.values()].sort((a, b) => Number(b.el.style.zIndex) - Number(a.el.style.zIndex));
    if (rest[0]) front(rest[0]);
  }
  const frontWin = () => [...wins.values()].find((w) => w.el.classList.contains("front"));

  // ---- Pop-up windows ----------------------------------------------------------------------------
  function findStrip(node = document, depth = 0) {
    if (depth > 8 || !node) return null;
    const r = node.querySelector && node.querySelector(".m3cs");
    if (r) return r;
    for (const e of node.querySelectorAll ? node.querySelectorAll("*") : []) if (e.shadowRoot) { const x = findStrip(e.shadowRoot, depth + 1); if (x) return x; }
    return null;
  }
  // Positions a pop-up window's tab on the bottom edge.
  function placeTab(win) {
    const tab = win.pop.tab, vw = window.innerWidth;
    const left = Math.max(0, Math.min(vw - tab.offsetWidth - 2, parseInt(win.el.style.left, 10) + 24));
    tab.style.left = `${left}px`;
    // Sit above the Control Strip where they would overlap.
    const cs = findStrip(), r = cs && cs.getBoundingClientRect();
    const over = r && r.width && left < r.right && left + tab.offsetWidth > r.left;
    tab.style.bottom = over ? `${Math.round(window.innerHeight - r.top)}px` : "0px";
  }
  // Slides a pop-up window up or down.
  function popOpen(win, open) {
    const el = win.el, tab = win.pop.tab;
    el.classList.remove("shaded");
    if (open) {
      const tb = tab.getBoundingClientRect();
      el.style.top = `${Math.round(window.innerHeight)}px`;
      el.classList.add("popopen"); tab.classList.add("on"); front(win);
      requestAnimationFrame(() => { el.style.top = `${Math.max(20, Math.round(tb.top - el.offsetHeight))}px`; });
    } else {
      el.classList.remove("popopen"); tab.classList.remove("on");
    }
  }
  // Turns a window into a pop-up window (tab at the bottom).
  function makePopup(win) {
    if (win.pop) return;
    const el = win.el;
    el.classList.add("popw"); el.classList.remove("shaded");
    const tab = document.createElement("div"); tab.className = "ptab";
    tab.dataset.balloon = "This is a pop-up window. Click its tab to open or close it. Drag the tab up to make it a standard window again.";
    tab.innerHTML = `<i></i><span></span>`;
    tab.querySelector("span").textContent = el.querySelector(".tt").textContent;
    const ti = el.querySelector(".ttl i"), ic = tab.querySelector("i");
    if (ti.style.backgroundImage && ti.style.display !== "none") ic.style.backgroundImage = ti.style.backgroundImage; else ic.style.display = "none";
    layer.appendChild(tab);
    win.pop = { tab };
    placeTab(win);
    let start = null;
    tab.addEventListener("pointerdown", (e) => { e.preventDefault(); start = { x: e.clientX, y: e.clientY }; tab.setPointerCapture(e.pointerId); });
    tab.addEventListener("pointerup", (e) => {
      if (!start) return;
      const dy = start.y - e.clientY; start = null;
      if (dy > 30) { unPopup(win, e.clientX, e.clientY); return; }
      popOpen(win, !el.classList.contains("popopen"));
    });
  }
  // Turns a pop-up window back into a normal window.
  function unPopup(win, x, y) {
    if (!win.pop) return;
    const el = win.el;
    win.pop.tab.remove(); win.pop = null;
    el.classList.remove("popw", "popopen");
    if (x != null) { el.style.left = `${Math.round(Math.max(0, x - 40))}px`; el.style.top = `${Math.round(Math.max(76, y - 8))}px`; }
    else el.style.top = `${Math.max(76, Math.round(window.innerHeight - el.offsetHeight - 60))}px`;
    front(win);
  }
  // Clicking outside an open pop-up window slides it back down.
  window.addEventListener("pointerdown", (e) => {
    const path = e.composedPath();
    for (const w of wins.values()) {
      if (w.pop && w.el.classList.contains("popopen") && !path.includes(w.el) && !path.includes(w.pop.tab)) popOpen(w, false);
    }
  }, true);
  window.addEventListener("resize", () => { for (const w of wins.values()) if (w.pop) placeTab(w); });

  // ---- Recent applications (Apple menu > Recent Applications) -----------------------------------
  const RECENT_KEY = "m3-recent-apps";
  const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch (e) { return []; } };
  // Records an opened app in Recent Applications (localStorage m3-recent-apps).
  function noteRecent(id) {
    const list = [id, ...recent().filter((x) => x !== id)].slice(0, 10);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
    window.dispatchEvent(new Event("m3-recent-changed"));
  }

  // ---- Selection (shared with the HD card) ------------------------------------------------------
  let sel = null; // { type: 'entity'|'area'|'panel'|'folder', id, win }
  // Sets the selection used by File > Open / Get Info.
  function setSel(s) {
    sel = s;
    window.dispatchEvent(new CustomEvent("m3-finder-selection", { detail: s }));
  }

  // ---- Data helpers --------------------------------------------------------------------------
  const DOMAIN = {
    light: ["Lights", "Light", "mdi:lightbulb"], switch: ["Switches", "Switch", "mdi:toggle-switch-variant"],
    fan: ["Fans", "Fan", "mdi:fan"], cover: ["Covers", "Cover", "mdi:window-shutter"], climate: ["Climate", "Thermostat", "mdi:thermostat"],
    media_player: ["Media", "Media player", "mdi:cast"], scene: ["Scenes", "Scene", "mdi:palette"], script: ["Scripts", "Script", "mdi:script-text"],
    lock: ["Locks", "Lock", "mdi:lock"], binary_sensor: ["Sensors", "Binary sensor", "mdi:checkbox-blank-circle-outline"],
    sensor: ["Sensors", "Sensor", "mdi:eye"], select: ["Settings", "Selector", "mdi:format-list-bulleted"],
    number: ["Settings", "Number", "mdi:ray-vertex"], remote: ["Remotes", "Remote", "mdi:remote"],
    vacuum: ["Other", "Vacuum", "mdi:robot-vacuum"], camera: ["Other", "Camera", "mdi:cctv"],
  };
  const GROUP_ORDER = ["Lights", "Switches", "Fans", "Covers", "Climate", "Locks", "Media", "Remotes", "Scenes", "Scripts", "Sensors", "Settings", "Other"];
  const OPEN_GROUPS = new Set(["Lights", "Switches", "Fans", "Covers", "Climate", "Locks", "Media"]);
  const domainOf = (id) => id.split(".")[0];
  const nameOf = (hass, id) => {
    const st = hass.states[id];
    const ent = hass.entities && hass.entities[id];
    return (st && st.attributes.friendly_name) || (ent && ent.name) || id;
  };
  const kindOf = (id) => (DOMAIN[domainOf(id)] || ["Other", domainOf(id).replace(/_/g, " ")])[1];
  const iconOf = (hass, id) => {
    const st = hass.states[id], ent = hass.entities && hass.entities[id];
    return (ent && ent.icon) || (st && st.attributes.icon) || (DOMAIN[domainOf(id)] || [0, 0, "mdi:checkbox-blank-outline"])[2];
  };
  const stateText = (hass, id) => {
    const st = hass.states[id];
    if (!st) return "—";
    if (hass.formatEntityState) { try { return hass.formatEntityState(st); } catch (e) { /* fall back */ } }
    const u = st.attributes.unit_of_measurement;
    return u ? `${st.state} ${u}` : st.state;
  };
  // Lists a room's entities, grouped by kind.
  function areaEntities(hass, areaId) {
    const out = [];
    for (const e of Object.values(hass.entities || {})) {
      const area = e.area_id || (e.device_id && hass.devices[e.device_id] && hass.devices[e.device_id].area_id);
      if (area !== areaId || e.hidden || e.entity_category) continue;
      const d = domainOf(e.entity_id);
      if (d === "event" || d === "button" || d === "update" || d === "image") continue;
      if (!hass.states[e.entity_id]) continue;
      out.push(e.entity_id);
    }
    return out;
  }
  const act = (hass, id) => {
    const d = domainOf(id);
    if (["light", "switch", "fan", "input_boolean"].includes(d)) { hass.callService(d, "toggle", { entity_id: id }); return true; }
    if (d === "scene" || d === "script") { hass.callService(d, "turn_on", { entity_id: id }); return true; }
    if (d === "cover") { hass.callService(d, "toggle", { entity_id: id }); return true; }
    if (d === "media_player") { hass.callService(d, "media_play_pause", { entity_id: id }); return true; }
    return false;
  };
  const dbl = () => { let last = 0, lastKey = null; return (key) => { const n = Date.now(); const yes = key === lastKey && n - last < 450; last = yes ? 0 : n; lastKey = key; return yes; }; };

  // ---- Room folder: list view ----------------------------------------------------------------
  function areaWindow(areaId, from) {
    const hass = hassNow();
    const area = hass && hass.areas[areaId];
    if (!area) return;
    const isDbl = dbl();
    const closed = new Set(); // groups closed (others open by default)
    openWindow({
      key: `area:${areaId}`, title: area.name, os9: 24, w: 480, h: 320,
      build(c, win) {
        c.innerHTML = `<div class="well"><div class="hdr"></div><div class="cols" style="--cols: minmax(150px,1.6fr) minmax(80px,1fr) 104px"><div class="sorted">Name</div><div>State</div><div>Kind</div></div>
          <div class="main"><div class="pane"></div><div class="vbar"></div></div><div class="hbar"></div></div>`;
        const pane = c.querySelector(".pane"), hdr = c.querySelector(".hdr");
        let sig = "";
        return () => {
          const h2 = hassNow(); if (!h2) return;
          const ids = areaEntities(h2, areaId);
          const groups = {};
          ids.forEach((id) => { const g = (DOMAIN[domainOf(id)] || ["Other"])[0]; (groups[g] = groups[g] || []).push(id); });
          const order = GROUP_ORDER.filter((g) => groups[g]);
          const s2 = JSON.stringify([order, [...closed], ids.map((id) => [id, stateText(h2, id)]), sel && sel.win === win.key ? sel.id : ""]);
          if (s2 === sig) return;
          sig = s2;
          hdr.textContent = `${ids.length} item${ids.length === 1 ? "" : "s"}`;
          pane.textContent = "";
          const row = (lvl, name, state, kind, iconEl, opts) => {
            const r = document.createElement("div");
            r.className = "row" + (opts.open ? " open" : "") + (opts.sel ? " sel" : "");
            r.style.setProperty("--cols", "minmax(150px,1.6fr) minmax(80px,1fr) 104px");
            r.innerHTML = `<div style="--lvl:${lvl}"><span class="${opts.disc ? "disc" : "nodisc"}"></span></div><div class="st"></div><div class="kd"></div>`;
            const first = r.firstElementChild;
            first.appendChild(iconEl);
            const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = name; first.appendChild(nm);
            r.querySelector(".st").textContent = state; r.querySelector(".kd").textContent = kind;
            pane.appendChild(r);
            return r;
          };
          for (const g of order) {
            const gi = document.createElement("span"); gi.className = "gi";
            if (os9ok) gi.style.backgroundImage = OS9(24); else { gi.innerHTML = ""; }
            const open = !closed.has(g) && (OPEN_GROUPS.has(g) || closed.has(`+${g}`));
            const gr = row(0, g, "", `${groups[g].length} item${groups[g].length === 1 ? "" : "s"}`, gi, { disc: true, open });
            const toggleG = () => { if (open) { closed.add(g); closed.delete(`+${g}`); } else { closed.delete(g); closed.add(`+${g}`); } sig = ""; win.render(); };
            gr.querySelector(".disc").addEventListener("click", (e) => { e.stopPropagation(); toggleG(); });
            gr.addEventListener("click", () => { if (isDbl(`g:${g}`)) toggleG(); });
            if (!open) continue;
            for (const id of groups[g].sort((a, b) => nameOf(h2, a).localeCompare(nameOf(h2, b)))) {
              const ic = document.createElement("ha-icon"); const icon = iconOf(h2, id); ic.setAttribute("icon", icon); ic.icon = icon;
              const on = ["on", "open", "playing", "unlocked", "home"].includes(h2.states[id].state);
              ic.style.color = on ? "#c08a00" : "#333366";
              const r = row(1, nameOf(h2, id), stateText(h2, id), kindOf(id), ic, { sel: sel && sel.win === win.key && sel.id === id });
              r.title = id;
              r.addEventListener("click", () => {
                const h3 = hassNow();
                if (isDbl(id)) { if (!act(h3, id)) getInfo({ type: "entity", id }); return; }
                setSel({ type: "entity", id, win: win.key }); sig = ""; win.render();
              });
            }
          }
        };
      },
    }, from);
  }

  // ---- Control Panels folder: icon view + panels -------------------------------------------
  const PANELS = [
    { id: "datetime", name: "Date & Time", icon: "mdi:clock-time-four-outline", color: "#2d6fd0", open: dateTimePanel },
    { id: "energy", name: "Energy Saver", icon: "mdi:leaf", color: "#2a8a3a", open: energyPanel },
    { id: "location", name: "Location Manager", icon: "mdi:map-marker-radius", color: "#c0392b", open: locationPanel },
    { id: "sound", name: "Monitors & Sound", icon: "mdi:monitor-speaker", color: "#5a4fb0", open: soundPanel },
  ];
  // Control panel icons: 32x32 Mac OS 9 pixel art drawn in code (from the user's 6x screenshots).
  // Each icon is a palette (hex colors) plus 32 rows; a row character is the palette index
  // (0-9, a-z, A-Z, @, $) and "." is transparent.
  const PANEL_PX = {
    appearance: { pal: "000000,ffffff,777777,6666c5,dddddd,eeeeee,333393,aaaaaa,555555,000082,888888,444444,222222,666666,cccccc,999999",
      px: [
        "00000000000000000000000000000000",
        "01111111211113333333111111111140",
        "01444444214516161666111111155570",
        "01488444215516616166111111115470",
        "01427144214519999999111111155570",
        "01427144217ab000000000000cbda770",
        "01427144217770111111110777777770",
        "014271442144401aa77ee10744444470",
        "014271442144401ee455410744444470",
        "0142714421444c1aaaa7710744444470",
        "0142714421444b5eeee4510744444470",
        "0142714421444a54555515c744444470",
        "0142714421444744455555be44444470",
        "0111110421444e54445454a444444470",
        "0114440721444444444444ee44444470",
        "01144407214444444444444444444470",
        "010000072140000000000000cbda7470",
        "01402777214055555111111141554470",
        "0142714421405bbb44ffffff7ee45470",
        "0142714421405beb4eeeeeeee5544470",
        "0142714421405bbb44fffff7ee444470",
        "01427144214054444444444445444470",
        "0142714421405400000ccbda7e444470",
        "01427144214c54011111155444444470",
        "01427144214b54011111515544444470",
        "01427144214a54c15155444444444470",
        "01427144214754b54555444444444470",
        "01427144214e45a44454444444444470",
        "01441444214444754444444444444470",
        "01444444214444e44444444444444470",
        "01444444247777777777777777777770",
        "00000000000000000000000000000000",
      ] },
    datetime: { pal: "000000,dddddd,bbbbbb,aaaaaa,cccccc,333333,222222,111111,777777,888888,999999,444444,ffffff,666666,555555,ffffd1,eeeeee,cccc9e,000010,ffffa6,123208,092104,406565,225413,71982c,1a430d,33330a,40651a,406595,719898,7198c7,52972a,99996c,719843,529742,7198f8,000051,123232,406539,a4ca9d,80c94e,5297f7,123293,1232c4,a4ca50,5297c7,80c9fa,9999f8,1232f5,2a64c5,2a64f6,b1fc5c,d6fd5e,80c971,a4cafa,a4cacb,80c93d,4065f6,b1fcfe,4397f7",
      px: [
        "00000000000000000000000000000000",
        "01111111111111111111233333224110",
        "01111111111111111123567589a32410",
        "011111111111111112a531113589a240",
        "011111291111294429b4cc08c3bd9a20",
        "011114e09444e093a53ccc3ccc35d930",
        "01100000000000000041cc71ccc8e8a0",
        "0110ff509fff509ff094gc71ccc35d90",
        "0110ff90hfff9ihff068gc71cc087d90",
        "0110fffhfffffhfff053gc371c116e90",
        "01101150d115031110e3gcc371c35d90",
        "0110ffff6hff3bhff053gcc13715bd90",
        "0110111402120d111079gc08c3e7e8a0",
        "0110ffh63ff1j0hff066da11a5bklb30",
        "01101105591b0a1110l8b5765bm8nop0",
        "0110fffffffffffff0qr88n8m8stuuv0",
        "011000000000000000rwxtxytttuuuz0",
        "011438ebbb6ABAlpqrC8hDExruuzzzF0",
        "011143aaaaGGHpvoxIwuEJEvKLKuKzF0",
        "0111144448MNOpEIPIQzPRvSTKzzFzF0",
        "011111114HHNOnUPPEPQPvSzKzzFzFF0",
        "011111113GGMOOxPPEvvESKKzzzFFFV0",
        "011111118GGHHOCUEWSSvKKzzFFFFVX0",
        "0bbbbbbbbbbbbbbbbbbbbbbbbebbbbb0",
        "0ccccccccccccccccccccccccccccc10",
        "0c111111111111cccb111111111111a0",
        "0c1eeeeeeeeeeec1176eeeeeeeee11a0",
        "0c1b3333333333c1178333333333c1a0",
        "0c11ccccccccccc1173cccccccccc1a0",
        "0c111111111111b777311111111111a0",
        "01aaaaaaaaaaaa88888aaaaaaaaaaaa0",
        "00000000000000000000000000000000",
      ] },
    energy: { pal: "000000,dddddd,555555,2e0493,2a6438,eeeeee,888888,ffff61,bb27c5,aaaaaa,ffffff,bbbbbb,444444,111111,222222,777777",
      px: [
        "00000000000000000000000000000000",
        "01111111111111111111111111111110",
        "01111111111111111111111111111110",
        "01111111111111111111111111111110",
        "01111122222222222222222221111110",
        "01111123334333333333333335111110",
        "01111123333333333333333335111110",
        "01111123333336113333337335111110",
        "0111112383339a933343333335111110",
        "011111233339ab333333333335111110",
        "01111123353a19333333338335111110",
        "01111123333a19333333333335111110",
        "01111123333a19333333333335111110",
        "011111233339a9333333a33335111110",
        "01111123733395933333333335111110",
        "01111123333336113333333335111110",
        "0111112333a333333338333335111110",
        "0111112333333333a333333335111110",
        "01111123333333333333333335111110",
        "01111115555555555555555555111110",
        "01111111111111111111111111111110",
        "01111111111111111111111111111110",
        "01111111111111111111111111111110",
        "0cccccccccccccccccccccccccccccc0",
        "0aaaaaaaaaaaaaaaaaaaaaaaaaaaaa10",
        "0a111111111111aaac11111111111160",
        "0a122222222222a11de2222222221160",
        "0a1c9999999999a11df999999999a160",
        "0a11aaaaaaaaaaa11d9aaaaaaaaaa160",
        "0a111111111111cddd61111111111160",
        "01666666666666fffff6666666666660",
        "00000000000000000000000000000000",
      ] },
    extensions: { pal: "000000,ffffff,dddddd,aaaaaa,222222,ccccfb,9999f8,6666c5,ca2b1d,777777,555555",
      px: [
        "00000000000000000000000000000000",
        "01111111111111111111111111111120",
        "01222222222222222222222222222230",
        "01222222222222222222222222222230",
        "01222222222222222444444444422230",
        "01224444444444222455555556432230",
        "01224111111154322456666667432230",
        "01224155555564322445666667442230",
        "01224415555564422245666666743230",
        "01222415555556432245666666743230",
        "01222415555444444444466666743230",
        "01222415555411111115476667443230",
        "01224415555415555556476667433230",
        "01224155555441855586447777432230",
        "01224566666641586865644444432230",
        "01224444444441558655643333332230",
        "01222333333341586865643222222230",
        "01222222222441865686443222222230",
        "01222222222415555556433222222230",
        "01222222222456666666432222222230",
        "01222222222444444444432222222230",
        "01222222222233333333332222222230",
        "01222222222222222222222222222230",
        "09999999999999999999999999999990",
        "01111111111111111111111111111110",
        "01222222222222111022222222222220",
        "012a9999999999122009999999992220",
        "012a3333333333122093333333331220",
        "01221111111111122031111111112220",
        "01222222222222000032222222222220",
        "01222222222222333332222222222220",
        "00000000000000000000000000000000",
      ] },
    location: { pal: "000000,dddddd,ca2b1d,eeeeee,ed7043,8c1a63,111111,bbbbbb,222222,888888,444444,ffffff,555555,aaaaaa,777777",
      px: [
        "00000000000000000000000000000000",
        "01111111111111111111111111111110",
        "01111111111111111111111111111110",
        "01111111111111111111111111111110",
        "01111111111111111111111111111110",
        "01100000000001111200000000011110",
        "01103333333000111223333330001110",
        "01103333322222222242333330100110",
        "01103333324444444444233330000110",
        "01103300355555555525063337770110",
        "01103017033337011550686333370110",
        "011030790300270115308a0300070110",
        "01103300333227011033003333370110",
        "01103333332422222222233333370110",
        "01103306324444444444203333370110",
        "01103068635255555555570333370110",
        "0110308a030557011030790300070110",
        "01103300333357011033003333370110",
        "01103333333337011033333333370110",
        "01100000000000811000000000008110",
        "01111111111111111111111111111110",
        "01111111111111111111111111111110",
        "01111111111111111111111111111110",
        "0aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0",
        "0bbbbbbbbbbbbbbbbbbbbbbbbbbbbb10",
        "0b111111111111bbba11111111111190",
        "0b1cccccccccccb1168ccccccccc1190",
        "0b1addddddddddb116edddddddddb190",
        "0b11bbbbbbbbbbb116dbbbbbbbbbb190",
        "0b111111111111a66691111111111190",
        "01999999999999eeeee9999999999990",
        "00000000000000000000000000000000",
      ] },
    sound: { pal: "000000,ffffff,bbbbbb,555555,aaaaaa,888888,999999,dddddd,222222,444444,666666,777777,333333,eeeeee,cccccc,666695,ccccfb,a4cafa,9999c8,111111,9999f8,926867,333363,66663a,9268c6,7198c7,6666c5,99996c,5f3634",
      px: [
        "00000000000000000000000000000000",
        "01111112111111111111111111111120",
        "01222223456644466422222222222250",
        "0125372389933a3bb564444444222250",
        "01234123caabb5444442222246624450",
        "012341238b29888899ab542711de2550",
        "012341238b7346665bfaa333aa5ed4b0",
        "012341238aebgddgggg7ge2446984250",
        "0123412383752ggggggggggggd2c5260",
        "012341238975hggggggggggggg73a260",
        "012341238c25egggggggggggggga3240",
        "012341238c66iggghggghggghggf824j",
        "01234123c8526hghghghghghghg5824j",
        "01111113ccbefgkgkgkgkgkgkgkic668",
        "01122293ccaebkgkgkgkgkgkgkgi9l68",
        "01122293ccaebkkkkkkkkkkkkkkimb4c",
        "01599993cc3ebi4k4k4k4k4k4k4k3n4a",
        "01295253c89ebokkkkkkkkkkkkkkfc25",
        "012341239c9e5pkkkkkkkkkkkkkkf825",
        "012341239c946qkkkkkkkkkkkkkkf955",
        "012341239cc66fikkiiiii6i666if8r5",
        "012341239ccbb339ccsanlblrrrrb676",
        "012341239ccaaab5664466644422ee72",
        "01234123999abbb55566664222ee7772",
        "01234123999b565644424472e22224b8",
        "01234123ccc3333aababbb6556444260",
        "0123412399a939jj8c9c3aa222222250",
        "012341232222bacj88cc3ba422222250",
        "01251723222jjj888c93a563b5222250",
        "01222223222888c9933abb5627222250",
        "025555532555555555555555555555b0",
        "00000000000000000000000000000000",
      ] },
  };
  const PX_ALPHA = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ@$";
  const pixArt = ({ pal, px }) => {
    const colors = pal.split(",");
    let r = "";
    px.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        let n = 1; while (x + n < row.length && row[x + n] === row[x]) n++;
        if (row[x] !== ".") r += `<rect x='${x}' y='${y}' width='${n}' height='1' fill='#${colors[PX_ALPHA.indexOf(row[x])]}'/>`;
        x += n;
      }
    });
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32' shape-rendering='crispEdges'>${r}</svg>`)}")`;
  };
  const PANEL_ART = {};
  const panelArt = (id) => (PANEL_PX[id] ? (PANEL_ART[id] = PANEL_ART[id] || pixArt(PANEL_PX[id])) : null);
  // Control Panels folder window.
  function controlPanels(from) {
    const isDbl = dbl();
    openWindow({
      key: "control-panels", title: "Control Panels", os9: 36, w: 420, h: 210,
      build(c, win) {
        c.innerHTML = `<div class="well"><div class="hdr"></div><div class="main"><div class="pane"><div class="icons"></div></div><div class="vbar"></div></div><div class="hbar"></div></div>`;
        c.querySelector(".hdr").textContent = `${PANELS.length} items`;
        const box = c.querySelector(".icons");
        const draw = () => {
          box.textContent = "";
          for (const p of PANELS) {
            const it = document.createElement("div");
            it.className = "ii" + (sel && sel.win === win.key && sel.id === p.id ? " sel" : "");
            it.innerHTML = `<div class="ic"><ha-icon></ha-icon></div><div class="nm"></div>`;
            const art = p.art || panelArt(p.id);
            if (art) { const box = it.querySelector(".ic"); box.classList.add("art"); box.textContent = ""; box.style.background = `${art} center / 32px 32px no-repeat`; }
            else { const ic = it.querySelector("ha-icon"); ic.setAttribute("icon", p.icon); ic.icon = p.icon; ic.style.color = p.color; }
            it.querySelector(".nm").textContent = p.name;
            it.addEventListener("click", (e) => {
              e.stopPropagation();
              if (isDbl(p.id)) { p.open(it.querySelector(".ic").getBoundingClientRect()); return; }
              setSel({ type: "panel", id: p.id, win: win.key }); draw();
            });
            box.appendChild(it);
          }
        };
        c.querySelector(".pane").addEventListener("click", () => { if (sel && sel.win === win.key) { setSel(null); draw(); } });
        draw();
        return null;
      },
    }, from);
  }

  // Shared layout for a control panel window.
  function faceWindow(key, title, w, h, from, fill) {
    openWindow({
      key, title, w, h,
      build(c, win) {
        c.innerHTML = `<div class="face"></div>`;
        return fill(c.querySelector(".face"), win);
      },
    }, from);
  }

  // Date & Time panel.
  function dateTimePanel(from) {
    faceWindow("panel:datetime", "Date & Time", 340, 300, from, (f) => {
      f.innerHTML = `<div class="grp"><span class="gl">Current Date</span><span class="field big d"></span></div>
        <div class="grp"><span class="gl">Current Time</span><span class="field big t"></span></div>
        <div class="grp"><span class="gl">Time Zone</span><div class="kv"><b>Zone:</b><span class="z"></span><b>Sunrise:</b><span class="sr"></span><b>Sunset:</b><span class="ss"></span></div></div>`;
      return () => {
        const h = hassNow(), now = new Date();
        f.querySelector(".d").textContent = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" });
        f.querySelector(".t").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
        f.querySelector(".z").textContent = (h && h.config.time_zone) || Intl.DateTimeFormat().resolvedOptions().timeZone;
        const sun = h && h.states["sun.sun"];
        const tm = (v) => (v ? new Date(v).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "—");
        f.querySelector(".sr").textContent = tm(sun && sun.attributes.next_rising);
        f.querySelector(".ss").textContent = tm(sun && sun.attributes.next_setting);
      };
    });
  }

  // Energy Saver: sleep time for the Matrix idle screen saver (Screen Saver resource reads it).
  const IDLE_STEPS = [1, 2, 5, 10, 15, 20, 30, 45, 60, 0]; // minutes; 0 = Never
  // Energy Saver panel (screen saver idle time, m3-idle-minutes).
  function energyPanel(from) {
    faceWindow("panel:energy", "Energy Saver", 380, 220, from, (f) => {
      f.innerHTML = `<div class="grp"><span class="gl">Sleep Setup</span>
        <div>Put the display to sleep (Matrix screen saver) when the dashboard is inactive for:</div>
        <div class="slider"><div class="tr"></div><div class="th"></div></div>
        <div class="ticks">${[[1, "1 min"], [5, "5"], [15, "15"], [30, "30"], [0, "Never"]].map(([v, t]) => `<span style="left:${(IDLE_STEPS.indexOf(v) / (IDLE_STEPS.length - 1)) * 100}%">${t}</span>`).join("")}</div>
        <div style="margin-top:6px"><b class="val" style="font: var(--m3-large-font, 13px ${FONT}); line-height: 16px"></b></div>
        <div style="margin-top:6px;color:#444">Works while the Matrix effect is on in the Screen Saver card.</div></div>`;
      const sl = f.querySelector(".slider"), th = f.querySelector(".th"), val = f.querySelector(".val");
      const get = () => { const v = parseInt(localStorage.getItem("m3-idle-minutes") || "5", 10); return Number.isFinite(v) ? v : 5; };
      const draw = () => {
        const v = get(); const i = Math.max(0, IDLE_STEPS.indexOf(v));
        th.style.left = `${(i / (IDLE_STEPS.length - 1)) * 100}%`;
        val.textContent = v ? `${v} minute${v === 1 ? "" : "s"}` : "Never";
      };
      const setFrom = (x) => {
        const r = sl.getBoundingClientRect();
        const i = Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * (IDLE_STEPS.length - 1));
        try { localStorage.setItem("m3-idle-minutes", String(IDLE_STEPS[i])); } catch (e) { /* ignore */ }
        window.dispatchEvent(new Event("m3-idle-changed"));
        draw();
      };
      sl.addEventListener("pointerdown", (e) => {
        sl.setPointerCapture(e.pointerId); setFrom(e.clientX);
        const mv = (ev) => setFrom(ev.clientX);
        const up = () => { sl.removeEventListener("pointermove", mv); sl.removeEventListener("pointerup", up); };
        sl.addEventListener("pointermove", mv); sl.addEventListener("pointerup", up);
      });
      draw();
      return null;
    });
  }

  // Location Manager panel (people and zones).
  function locationPanel(from) {
    faceWindow("panel:location", "Location Manager", 360, 280, from, (f) => {
      f.innerHTML = `<div class="grp"><span class="gl">People</span><div class="kv p"></div></div><div class="grp"><span class="gl">Zones</span><div class="kv z"></div></div>`;
      return () => {
        const h = hassNow(); if (!h) return;
        const p = f.querySelector(".p"), z = f.querySelector(".z");
        const ps = Object.keys(h.states).filter((k) => k.startsWith("person.")), zs = Object.keys(h.states).filter((k) => k.startsWith("zone."));
        const sig = JSON.stringify(ps.map((k) => h.states[k].state));
        if (p.dataset.sig !== sig) {
          p.dataset.sig = sig; p.textContent = "";
          ps.forEach((k) => { const b = document.createElement("b"); b.textContent = `${nameOf(h, k)}:`; const s = document.createElement("span"); s.textContent = stateText(h, k); p.append(b, s); });
        }
        if (!z.dataset.done) {
          z.dataset.done = "1";
          zs.forEach((k) => { const a = h.states[k].attributes; const b = document.createElement("b"); b.textContent = `${a.friendly_name || k}:`; const s = document.createElement("span"); s.textContent = `${Math.round(a.radius || 0)} m radius`; z.append(b, s); });
        }
      };
    });
  }

  // Monitors & Sound panel (speaker volume — controls real devices).
  function soundPanel(from) {
    faceWindow("panel:sound", "Monitors & Sound", 440, 340, from, (f) => {
      f.innerHTML = `<div class="grp"><span class="gl">Sound — Volume</span><div class="list"></div></div>`;
      const list = f.querySelector(".list");
      let sig = "";
      return () => {
        const h = hassNow(); if (!h) return;
        const ids = Object.keys(h.states).filter((k) => k.startsWith("media_player.") && h.states[k].attributes.volume_level != null && h.states[k].state !== "unavailable");
        const s2 = JSON.stringify(ids.map((k) => [k, h.states[k].attributes.volume_level, h.states[k].attributes.is_volume_muted]));
        if (s2 === sig) return;
        sig = s2; list.textContent = "";
        if (!ids.length) { list.textContent = "No speakers are on right now."; return; }
        for (const id of ids) {
          const a = h.states[id].attributes;
          const row = document.createElement("div"); row.className = "mp";
          row.innerHTML = `<span class="n"></span><div class="slider"><div class="tr"></div><div class="th"></div></div><span class="chk${a.is_volume_muted ? " on" : ""}"><i></i>Mute</span>`;
          row.querySelector(".n").textContent = nameOf(h, id);
          const sl = row.querySelector(".slider"), th = row.querySelector(".th");
          th.style.left = `${Math.round((a.volume_level || 0) * 100)}%`;
          const setFrom = (x, send) => {
            const r = sl.getBoundingClientRect(); const v = Math.min(1, Math.max(0, (x - r.left) / r.width));
            th.style.left = `${Math.round(v * 100)}%`;
            if (send) hassNow().callService("media_player", "volume_set", { entity_id: id, volume_level: Math.round(v * 100) / 100 });
          };
          sl.addEventListener("pointerdown", (e) => {
            sl.setPointerCapture(e.pointerId); setFrom(e.clientX, false);
            const mv = (ev) => setFrom(ev.clientX, false);
            const up = (ev) => { setFrom(ev.clientX, true); sl.removeEventListener("pointermove", mv); sl.removeEventListener("pointerup", up); };
            sl.addEventListener("pointermove", mv); sl.addEventListener("pointerup", up);
          });
          row.querySelector(".chk").addEventListener("click", () => hassNow().callService("media_player", "volume_mute", { entity_id: id, is_volume_muted: !a.is_volume_muted }));
          list.appendChild(row);
        }
      };
    });
  }

  // ---- Get Info -----------------------------------------------------------------------------------
  function getInfo(s, from) {
    s = s || sel;
    if (!s) return;
    const h = hassNow(); if (!h) return;
    let title, os9 = null, icon = null, color = "#333366", rows;
    if (s.type === "entity") {
      title = nameOf(h, s.id); icon = iconOf(h, s.id);
      rows = () => {
        const st = h.states[s.id], ent = h.entities && h.entities[s.id];
        const area = ent && (ent.area_id || (ent.device_id && h.devices[ent.device_id] && h.devices[ent.device_id].area_id));
        const dev = ent && ent.device_id && h.devices[ent.device_id];
        const base = [["Kind:", kindOf(s.id)], ["State:", stateText(hassNow(), s.id)], ["Where:", area && h.areas[area] ? `Home Assistant HD: ${h.areas[area].name}` : "—"],
          ["Device:", dev ? [dev.manufacturer, dev.model].filter(Boolean).join(" ") || dev.name || "—" : "—"], ["Entity ID:", s.id],
          ["Changed:", st ? new Date(st.last_changed).toLocaleString() : "—"]];
        const skip = new Set(["friendly_name", "icon", "entity_picture", "supported_features", "supported_color_modes", "effect_list", "source_list", "sound_mode_list"]);
        const attrs = st ? Object.entries(st.attributes).filter(([k, v]) => !skip.has(k) && (typeof v !== "object" || v === null)).slice(0, 14)
          .map(([k, v]) => [`${k.replace(/_/g, " ")}:`, String(v)]) : [];
        return [base, attrs];
      };
    } else if (s.type === "area") {
      const a = h.areas[s.id]; if (!a) return;
      title = a.name; os9 = 24;
      rows = () => [[["Kind:", "folder (room)"], ["Size:", `${areaEntities(hassNow(), s.id).length} items`], ["Where:", "Home Assistant HD"], ["Area ID:", s.id]], []];
    } else if (s.type === "folder") {
      title = s.name || "Control Panels"; os9 = s.os9 || 36;
      rows = () => [[["Kind:", "folder"], ...(s.id === "control-panels" ? [["Size:", `${PANELS.length} items`]] : []), ["Where:", "Home Assistant HD"]], []];
    } else if (s.type === "panel") {
      const p = PANELS.find((x) => x.id === s.id); if (!p) return;
      title = p.name; icon = p.icon; color = p.color; os9 = p.art || panelArt(p.id) || null;
      rows = () => [[["Kind:", "control panel"], ["Where:", "Home Assistant HD: Control Panels"]], []];
    } else if (s.info) {
      title = s.info.title; os9 = s.info.os9 || null; icon = s.info.icon || null; color = s.info.color || color;
      rows = () => [s.info.rows(), []];
    } else return;
    faceWindow(`info:${s.type}:${s.id}`, `${title} Info`, 330, 380, from, (f) => {
      f.innerHTML = `<div class="info-top"><div class="ic"></div><div class="nm"></div></div>
        <div class="show"><b style="font: var(--m3-large-font, 13px ${FONT}); line-height: 16px;font-weight:400">Show:</b><span class="popup">General Information</span></div><div class="rule"></div>
        <div class="kv base"></div><div class="rule more-rule"></div><div class="kv more"></div>`;
      const ic = f.querySelector(".info-top .ic");
      if (hasArt(os9)) ic.style.backgroundImage = OS9(os9);
      else if (icon || os9) { const hi = document.createElement("ha-icon"); hi.setAttribute("icon", icon || "mdi:folder"); hi.icon = icon || "mdi:folder"; hi.style.color = color; ic.appendChild(hi); }
      f.querySelector(".info-top .nm").textContent = title;
      let sig = "";
      return () => {
        const [base, more] = rows();
        const s2 = JSON.stringify([base, more]);
        if (s2 === sig) return;
        sig = s2;
        const fill = (el, list) => { el.textContent = ""; list.forEach(([k, v]) => { const b = document.createElement("b"); b.textContent = k; const sp = document.createElement("span"); sp.textContent = v; el.append(b, sp); }); };
        fill(f.querySelector(".base"), base);
        fill(f.querySelector(".more"), more);
        f.querySelector(".more-rule").style.display = more.length ? "" : "none";
      };
    });
  }

  // ---- Wiring -------------------------------------------------------------------------------------
  // Generic icon-view folder window (Applications, Documents, Trash...). o.items() returns
  // [{ id, name, icon, color, os9, open(rect), info, trash }]; redrawn when the list changes.
  function iconWindow(o, from) {
    const isDbl = dbl();
    openWindow({
      key: o.key, title: o.title, os9: o.os9, w: o.w || 440, h: o.h || 230,
      build(c, win) {
        c.innerHTML = `<div class="well"><div class="hdr"></div><div class="main"><div class="pane"><div class="icons"></div></div><div class="vbar"></div></div><div class="hbar"></div></div>`;
        const box = c.querySelector(".icons"), hdr = c.querySelector(".hdr");
        let sig = "";
        c.querySelector(".pane").addEventListener("click", () => { if (sel && sel.win === win.key) { setSel(null); sig = ""; draw(); } });
        const draw = () => {
          const items = o.items();
          const s2 = JSON.stringify([items.map((i) => [i.id, i.name, i.os9, i.icon]), sel && sel.win === win.key ? sel.id : ""]);
          if (s2 === sig) return;
          sig = s2;
          hdr.textContent = `${items.length} item${items.length === 1 ? "" : "s"}${o.note ? o.note() : ""}`;
          box.textContent = "";
          for (const it of items) {
            const el = document.createElement("div");
            el.className = "ii" + (sel && sel.win === win.key && sel.id === it.id ? " sel" : "");
            el.innerHTML = `<div class="ic"></div><div class="nm"></div>`;
            const ic = el.querySelector(".ic");
            if (hasArt(it.os9)) { ic.style.background = `${OS9(it.os9)} center / 32px 32px no-repeat`; }
            else { const hi = document.createElement("ha-icon"); hi.setAttribute("icon", it.icon || "mdi:file"); hi.icon = it.icon || "mdi:file"; hi.style.color = it.color || "#333366"; ic.appendChild(hi); }
            el.querySelector(".nm").textContent = it.name;
            el.title = it.name;
            el.addEventListener("click", (e) => {
              e.stopPropagation();
              if (isDbl(it.id)) { if (it.open) it.open(ic.getBoundingClientRect()); return; }
              setSel({ type: "item", id: it.id, win: win.key, open: it.open, info: it.info, trash: it.trash }); sig = ""; draw();
            });
            box.appendChild(el);
          }
        };
        return draw;
      },
    }, from);
  }

  // Apps and extra folders registered by other resources (Retro Apps).
  const apps = {};      // id -> { id, name, icon, color, os9, open(rect) }
  const folders = {};   // kind -> (from) => void
  const menu = {};      // menu label -> { can(), go() }
  const appItems = () => Object.values(apps).sort((a, b) => a.name.localeCompare(b.name)).map((a) => ({
    id: `app:${a.id}`, name: a.name, icon: a.icon, color: a.color, os9: a.os9, open: (r) => a.open(r),
    info: { title: a.name, icon: a.icon, color: a.color, os9: a.os9, rows: () => [["Kind:", "application program"], ["Where:", "Home Assistant HD: Applications"], ["Version:", "9.2.2"]] },
  }));
  folders.applications = (from) => iconWindow({ key: "applications", title: "Applications", os9: 44, items: appItems }, from);

  // Opens a folder or panel by kind (control-panels, area, applications, documents, trash, app).
  function open(detail) {
    const from = detail.from || null;
    if (detail.kind === "control-panels") controlPanels(from);
    else if (detail.kind === "area") areaWindow(detail.id, from);
    else if (detail.kind === "app" && apps[detail.id]) apps[detail.id].open(from);
    else if (folders[detail.kind]) folders[detail.kind](from);
  }
  // File menu items (the menu bar asks has / can / run).
  const BUILTIN = {
    Open: { can: () => !!sel, go: () => window.dispatchEvent(new Event("m3-finder-open-selection")) },
    "Close Window": { can: () => wins.size > 0, go: () => closeWindow(frontWin()) },
    "Get Info": { can: () => !!sel, go: () => getInfo() },
    "Move To Trash": { can: () => !!(sel && sel.trash), go: () => { const t = sel.trash; setSel(null); t(); } },
  };
  const item = (label) => menu[label] || BUILTIN[label];
  window.addEventListener("m3-finder-open", (e) => open(e.detail || {}));
  window.addEventListener("m3-get-info", () => getInfo());
  window.addEventListener("m3-finder-close", () => closeWindow(frontWin()));
  window.addEventListener("m3-finder-open-selection", () => {
    if (!sel) return;
    if (sel.type === "area") areaWindow(sel.id);
    else if (sel.open) sel.open();
    else if (sel.type === "folder") open({ kind: sel.id });
    else if (sel.type === "panel") { const p = PANELS.find((x) => x.id === sel.id); if (p) p.open(); }
    else if (sel.type === "entity") getInfo(sel);
  });
  window.addEventListener("keydown", (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const t = e.composedPath()[0];
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""))) return;
    const k = e.key.toLowerCase();
    if (k === "i" && sel) { e.preventDefault(); getInfo(); }
    else if (k === "w" && wins.size) { e.preventDefault(); closeWindow(frontWin()); }
    else if (k === "o" && sel) { e.preventDefault(); window.dispatchEvent(new Event("m3-finder-open-selection")); }
  });
  // Close every window when leaving the dashboard the windows were opened on (whatever its
  // address is, e.g. /mac-os-9 or /m3-cards); switching views inside it keeps them open.
  const dashOf = () => location.pathname.split("/").filter(Boolean)[0] || "";
  let openDash = null;
  window.addEventListener("location-changed", () => setTimeout(() => {
    if (!wins.size) { openDash = null; return; }
    if (openDash === null) openDash = dashOf();
    if (dashOf() !== openDash) { for (const w of [...wins.values()]) closeWindow(w); openDash = null; }
  }, 300));
  setInterval(() => {
    if (wins.size) mount(); // follow the header if the dashboard was rebuilt
    for (const w of wins.values()) if (w.render) try { w.render(); } catch (e) { /* keep going */ }
  }, 1000);

  window.__m3Finder = {
    open, getInfo, closeFront: () => closeWindow(frontWin()),
    closeAll: () => { for (const w of [...wins.values()]) closeWindow(w); },
    count: () => wins.size,
    select: (s) => setSel(s),
    get selection() { return sel; },
    has: (label) => !!item(label),
    can: (label) => { const i = item(label); try { return !!(i && i.can()); } catch (e) { return false; } },
    run: (label) => { const i = item(label); if (i) i.go(); },
    // For Retro Apps:
    window: (spec, from) => openWindow(spec, from),
    iconWindow, apps, folders, menu,
    // Control Panels: other files can push { id, name, icon, color, open(from) } here.
    panels: PANELS,
    panelArt: (id) => panelArt(id),
    register: (app) => { apps[app.id] = app; },
    launch: (id, from) => { if (apps[id]) apps[id].open(from); },
    close: (key) => closeWindow(wins.get(key)),
    isOpen: (key) => wins.has(key),
    frontKey: () => { const w = frontWin(); return w ? w.key : null; },
    frontTitle: () => { const w = frontWin(); return w ? w.el.querySelector(".tt").textContent : null; },
    keyOf: (el) => { for (const w of wins.values()) if (w.el === el) return w.key; return null; },
    popup: (key, on) => { const w = wins.get(key); if (!w) return; if (on === false || (on == null && w.pop)) unPopup(w); else makePopup(w); },
    isPopup: (key) => !!(wins.get(key) && wins.get(key).pop),
    recent: () => recent().filter((id) => apps[id]).map((id) => ({ id, name: apps[id].name, icon: apps[id].icon, color: apps[id].color, os9: apps[id].os9 })),
    addStyle: (css) => { const st = document.createElement("style"); st.textContent = css; root.appendChild(st); },
    os9ok: () => os9ok,
    hass: hassNow,
  };
  window.dispatchEvent(new Event("m3-finder-ready"));
})();
