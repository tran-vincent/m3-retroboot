// M3 menu bar: a Mac OS 9 Platinum menu bar under the dashboard toolbar on every
// view, with a live clock. Theme setting m3-menubar-icon: "url('/local/…png')"
// replaces the system menu icon. Shown when the active theme sets `m3-menubar: "1"`,
// or (if m3-menubar is not set) when it sets `m3-titlebar: "1"` (M3 RetroBoot).
// The system icon opens the system menu: "About This Computer" shows the Retro
// About card (platinum-about-card) and "Stickies" unhides the Stickies notes card;
// the other items are look-only for now.
// File / Edit open authentic but inactive menus; View lists the dashboard's views
// and switches between them. Help > Help Center opens home-assistant.io/help;
// Special > Sleep starts the Matrix screen right away; Restart, Shut Down and Logout
// ask first in a Mac OS 9-style alert (Restart = reboot the whole system). The application menu at the right
// end (Home Assistant) works like the Mac OS 9 Finder's: Hide Finder (hides the
// Home Assistant HD window), Hide Others / Show Finder Only (only the HD window),
// Show All (checked when every card on the view is showing), Quit All (hides every
// card), then Stickies, Games, Screen Saver and Desktop Pictures (show / hide that
// card; checked while showing) and Who's Home (opens the presence popup). The Control
// Strip and menu bar always stay. Window close boxes call window.__m3HideCard(card).
// To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-menu-bar.js?v=N.
// Depends on: Theme switch m3-menubar or m3-titlebar. Other files add apps/menus through
//     __m3Finder.
// Provides (window globals): window.__m3Charcoal, window.__m3Chicago, window.__m3Hide,
//     window.__m3HideCard, window.__m3MenuBar.
// Uses (from other files): window.__m3About, window.__m3AppsApi, window.__m3Balloons,
//     window.__m3Desk, window.__m3Finder, window.__m3HelpCenter.
// Sends events: m3-about-open, m3-finder-open, m3-sleep-now.
// Listens for events: m3-about-open, m3-appearance-changed, m3-show-card.
// Saved settings (localStorage / Home Assistant user data): m3-appearance.
//
// Code map (in file order):
//   openPresence — Opens the Who's Home popup.
//   findRoot — Finds Home Assistant's dashboard root (shadow DOM).
//   closeMenus — Closes any open menu.
//   views — Lists the dashboard's views (View menu).
//   navigate — Switches to a dashboard path without reloading.
//   alertBox — Restart / Shut Down confirmation dialog.
//   hassOf — Gets the hass object from the page.
//   systemCall — Calls a Home Assistant service (Restart / Shut Down) after confirmation.
//   specialActions — Special and Help menu actions.
//   buildMenu — Builds one dropdown menu (items, icons, submenus, shortcuts).
//   makeBar — Builds the menu bar: Apple menu, titles, clock, application menu.
//   viewCells — Lists the card cells on the current view (for Hide/Show).
//   cardCell — Finds the grid cell holding a given card type.
//   hideCells — Hides cards (application menu / close boxes).
//   showStickies — Shows the Stickies card.
//   showAll — Shows every hidden card.
//   collect — Collects card cells by type.
//   setHidden — Hides or shows one card cell.
//   applyHide — Re-applies hidden state after Home Assistant redraws the view.
//   tick — Updates the clock (and the date after a click).
//   snap — Rounds title widths to whole pixels and picks Charcoal/Chicago when installed.
//   unmount — Removes the menu bar.
//   sync — Adds or removes the menu bar as the theme / page changes.
//
// Debugging:
//   • window.__m3MenuBar; hidden cards are window.__m3Hide.closed. Charcoal/Chicago use:
//     window.__m3Charcoal / __m3Chicago.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3MenuBar) return;
  window.__m3MenuBar = true;

  const BAR_H = 20;
  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const HILITE = "var(--m3-menubar-highlight, #333399)";

  // Small rainbow-striped house in place of the system menu logo.
  const SYSTEM_ICON = `url("data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' shape-rendering='crispEdges'>" +
    "<defs><clipPath id='h'><path d='M8 1 L15 8 L13 8 L13 15 L3 15 L3 8 L1 8 Z'/></clipPath></defs>" +
    "<g clip-path='url(#h)'>" +
    "<rect y='0' width='16' height='5' fill='#61bb46'/><rect y='5' width='16' height='2' fill='#fdb827'/>" +
    "<rect y='7' width='16' height='2' fill='#f5821f'/><rect y='9' width='16' height='2' fill='#e03a3e'/>" +
    "<rect y='11' width='16' height='2' fill='#963d97'/><rect y='13' width='16' height='3' fill='#009ddc'/></g>" +
    "<path d='M8 1 L15 8 L13 8 L13 15 L3 15 L3 8 L1 8 Z' fill='none' stroke='#000' stroke-opacity='.35'/></svg>"
  )}")`;

  const MENUS = {
    File: ["New Folder", "Open", "Print", "Move To Trash", "-", "Close Window", "-", "Get Info", "Duplicate", "Make Alias", "Add To Favorites", "-", "Find…"],
    Edit: ["Undo", "-", "Cut", "Copy", "Paste", "Clear", "Select All", "-", "Show Clipboard", "-", "Preferences…"],
    // Special and Help match the user's Mac OS 9 screenshots (Dec 10, 2026).
    Special: ["Empty Trash…", "-", "Eject", "Erase Disk…", "-", "Sleep", "Restart", "Shut Down"],
    Help: ["Help Center", "-", "Show Balloons", "-", "Documentation"],
  };
  // System menu items after "About This Computer" (look-only).
  // `app` items open a Retro Apps window (when that resource is loaded).
  // Keyboard shortcuts shown at the right of a menu item, as on Mac OS 9.
  const MENU_KEYS = { Open: "⌘O", "Close Window": "⌘W", "Get Info": "⌘I", "Find…": "⌘F", Eject: "⌘E", Documentation: "⌘?" };
  const SYSTEM_ITEMS = [
    { label: "Home Assistant System Profiler", icon: "mdi:information-outline", color: "#2d6fd0", app: "profiler", os9: "menu-system-profiler" },
    { label: "Calculator", icon: "mdi:calculator-variant", color: "#555555", app: "calculator", os9: "menu-calculator" },
    { label: "Chooser", icon: "mdi:printer", color: "#5a4fb0", os9: "menu-chooser", app: "chooser" },
    { label: "Control Panels", icon: "mdi:tune-variant", color: "#2d6fd0", sub: true, os9: "menu-control-panels" },
    { label: "Favorites", icon: "mdi:folder-star", color: "#c040b8", sub: true, os9: "menu-favorites" },
    { label: "Key Caps", icon: "mdi:keyboard", color: "#333399", os9: "menu-key-caps", app: "keycaps" },
    { label: "Network Browser", icon: "mdi:lan", color: "#2a8a3a", os9: "menu-network-browser", app: "network" },
    { label: "Recent Applications", icon: "mdi:history", color: "#3d5fb0", sub: true, os9: "menu-recent-applications" },
    { label: "Recent Documents", icon: "mdi:file-clock-outline", color: "#3d5fb0", sub: true, os9: "menu-recent-documents" },
    { label: "Scrapbook", icon: "mdi:image-album", color: "#d07a2b", app: "scrapbook", os9: "menu-scrapbook" },
    { label: "Sherlock 2", icon: "mdi:magnify", color: "#8a5a2b", os9: "menu-sherlock", app: "sherlock" },
    { label: "Stickies", icon: "mdi:note-text", color: "#d4a300", os9: "menu-stickies" },
  ];
  // The user's real Mac OS 9 icons (/config/www/os9-icons/<n>.png): used for the items
  // above that have an `os9` number or file name (menu-*.png: the Apple menu icons, cropped
  // from the user's Mac OS 9 screenshot), when the files are there.
  const OS9_DIR = "/local/os9-icons/";
  let os9ok = false;
  // An os9 icon is a file name in /config/www/os9-icons, or drawn art given as a CSS url(...).
  const os9Url = (n) => (String(n).startsWith("url(") ? n : `url("${OS9_DIR}${n}.png?v=1")`);
  const hasArt = (n) => !!n && (os9ok || String(n).startsWith("url("));
  const appArt = (id) => { const a = window.__m3Finder && window.__m3Finder.apps && window.__m3Finder.apps[id]; return a && String(a.os9 || "").startsWith("url(") ? a.os9 : undefined; };
  (() => { const p = new Image(); p.onload = () => { os9ok = true; }; p.src = OS9_DIR + "24.png?v=1"; })();

  // "Who's Home": open the dashboard's presence popup (an m3-popup-card with a
  // `person:` option), going to the view that holds it first if needed.
  function openPresence(root) {
    const vs = views(root);
    for (let i = 0; i < vs.length; i++) {
      const v = vs[i];
      const all = [...(v.cards || []), ...((v.sections || []).flatMap((s) => s.cards || []))];
      const pc = all.find((c) => c && c.type === "custom:m3-popup-card" && c.person && c.hash);
      if (!pc) continue;
      const parts = location.pathname.split("/").filter(Boolean);
      const base = parts[0] || "lovelace";
      const p = v.path || String(i);
      const here = parts[1] === p || (!parts[1] && i === 0);
      const open = () => { if (location.hash === pc.hash) location.hash = ""; location.hash = pc.hash; };
      if (here) open(); else { navigate(`/${base}/${p}`); setTimeout(open, 700); }
      return;
    }
  }

  // Right-end divider, measured from a Mac OS 9 screenshot: white line, four 2x2 grip
  // dots (#888 #aaa / #bbb #fff) at rows 4, 7, 10, 13, and a #999 line.
  const GRIP_DOTS = (() => {
    const C = { I: "#888888", J: "#aaaaaa", K: "#bbbbbb", W: "#ffffff" };
    let r = "";
    ["IJ", "KW", "..", "IJ", "KW", "..", "IJ", "KW", "..", "IJ", "KW"].forEach((row, y) =>
      [...row].forEach((ch, x) => { if (C[ch]) r += `<rect x='${x}' y='${y}' width='1' height='1' fill='${C[ch]}'/>`; }));
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='2' height='11' shape-rendering='crispEdges'>${r}</svg>`)}")`;
  })();

  // Submenu arrow, 6x11 px stepped triangle (used as a mask so it follows the text color).
  const SUB_ARROW = `url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='6' height='11' shape-rendering='crispEdges'>" +
    [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].map((w, y) => `<rect x='0' y='${y}' width='${w}' height='1'/>`).join("") + "</svg>")}")`;

  const STYLE = `
    .m3mb {
      position: relative;
      flex: none;
      display: flex;
      align-items: stretch;
      box-sizing: border-box;
      height: ${BAR_H}px;
      padding: 0 11px 0 9px;
      background: #dddddd;
      border-bottom: 1px solid #000000;
      box-shadow: inset 0 1px 0 #ffffff, inset 0 -1px 0 #999999;
      color: #000000;
      font: 14px/18px ${FONT};
      font-weight: 400;
      font-synthesis: none;
      letter-spacing: normal;
      white-space: nowrap;
      user-select: none;
      -webkit-user-select: none;
      cursor: default;
      z-index: 10;
    }
    .m3mb .t {
      position: relative;
      display: flex; align-items: center;
      height: ${BAR_H - 1}px;
      padding: 0 7px; /* Mac OS 9: 7px each side of a menu title */
    }
    .m3mb .t.sys { padding: 0 6px; align-items: flex-start; } /* 6px, 16px icon, 6px */
    /* System menu icon: the theme's m3-menubar-icon image if set, else the striped house */
    .m3mb .t.sys > i {
      width: 16px; height: 16px; margin-top: 2px;
      background: var(--m3-menubar-icon, ${SYSTEM_ICON}) center / contain no-repeat;
      image-rendering: pixelated;
    }
    .m3mb .t.open { background: ${HILITE}; color: #ffffff; box-shadow: inset 0 1px 0 #6666cc; }
    .m3mb .fill { flex: 1; }
    .m3mb .clock { box-sizing: border-box; padding: 0 6px 0 9px; display: flex; align-items: center; }
    /* Divider: 6px wide, full height of the bar above the bottom #999 line */
    .m3mb .sep {
      flex: none; width: 6px; height: ${BAR_H - 2}px; align-self: flex-start; image-rendering: pixelated;
      background:
        ${GRIP_DOTS} 2px 4px / 2px 11px no-repeat,
        linear-gradient(#ffffff, #ffffff) 0 0 / 1px 100% no-repeat,
        linear-gradient(#dddddd, #dddddd) 5px 0 / 1px 1px no-repeat,
        linear-gradient(#999999, #999999) 5px 1px / 1px calc(100% - 1px) no-repeat;
    }
    /* Application menu title, spaced like Mac OS 9: 6px, 16px icon, 5px, name, 8px;
       11px of bar after it */
    .m3mb .app { box-sizing: border-box; padding: 0 8px 0 6px; gap: 5px; --mdc-icon-size: 16px; }
    .m3mb .app ha-icon { width: 16px; height: 16px; display: inline-flex; color: #18bcf2; align-self: flex-start; margin-top: 2px; }
    /* Pull-down menus */
    .m3mb .menu {
      position: absolute; top: ${BAR_H - 1}px; left: 0;
      min-width: 0;
      padding: 0;
      white-space: nowrap;
      /* Mac OS 9 menu: 1px black line, 1px bevel (white top/left, #999 bottom/right,
         #ddd corners), 1px black drop shadow, no padding */
      background:
        linear-gradient(#fff, #fff) 0 0 / calc(100% - 1px) 1px no-repeat,
        linear-gradient(#fff, #fff) 0 0 / 1px calc(100% - 1px) no-repeat,
        linear-gradient(#999, #999) 1px 100% / calc(100% - 1px) 1px no-repeat,
        linear-gradient(#999, #999) 100% 1px / 1px calc(100% - 1px) no-repeat,
        #dddddd;
      border: 1px solid #000000;
      box-shadow: 1px 1px 0 #000000;
      color: #000000;
      z-index: 20;
    }
    .m3mb .t:not(.open) .menu { display: none; }
    /* Items measured from a Mac OS 9 screenshot (counting from the menu's black border):
       text items 16px tall, text 21px in, 11px clear after the longest; icon items 18px
       tall, 16px icon 19px in and 1px down, name 40px in, 21px clear after the longest;
       check 3px in; submenu arrow 6x11, 3px down, 6px clear of the right border.
       Submenus open with their border 1px above the item and 5px over the menu's edge. */
    .m3mb .item { position: relative; height: 16px; line-height: 16px; padding: 0 11px 0 20px; }
    .m3mb .item.off { color: #999999; }
    .m3mb .item:not(.off):not(.plain):hover { background: ${HILITE}; color: #ffffff; }
    .m3mb .item.ic { height: 18px; line-height: 18px; padding-left: 39px; padding-right: 21px; }
    .m3mb .item.ic ha-icon {
      position: absolute; left: 18px; top: 1px; width: 16px; height: 16px;
      display: inline-flex; --mdc-icon-size: 16px;
    }
    .m3mb .item.sub { padding-right: 28px; }
    .m3mb .menu.subm { left: calc(100% - 5px); }
    .m3mb .item.hot { background: ${HILITE}; color: #ffffff; }
    .m3mb .item.ic i.os9 { position: absolute; left: 18px; top: 1px; width: 16px; height: 16px; background: center / 16px 16px no-repeat; image-rendering: pixelated; }
    .m3mb .item.sub::after {
      content: ""; position: absolute; right: 6px; top: 3px; width: 6px; height: 11px;
      background: currentColor; -webkit-mask: ${SUB_ARROW} 0 0 / 6px 11px no-repeat; mask: ${SUB_ARROW} 0 0 / 6px 11px no-repeat;
    }
    /* Shortcut column (⌘E, ⌘?), as on Mac OS 9: 14px after the label, 14px from the menu edge */
    .m3mb .item.haskb { padding-right: calc(28px + var(--kbw, 17px)); }
    .m3mb .item .kb { position: absolute; right: 14px; top: 0; }
    .m3mb .item.check::before { content: "✓"; position: absolute; left: 3px; }
    /* Application menu (right end): right-aligned, check mark left of the icon */
    /* Application menu, measured from Mac OS 9: right edge under the title's right edge,
       same item spacing as every menu (see .item below), icon items 12px after the name. */
    .m3mb .menu.appm { left: auto; right: 0; }
    .m3mb .menu.appm .item.ic { padding-right: 12px; }
    .m3mb .item.dim { color: #999999; }
    .m3mb .item.dim ha-icon { opacity: 0.45; filter: grayscale(1); }
    .m3mb .item.dim:hover ha-icon { opacity: 0.85; }
    /* With Charcoal Pixel (Mac OS 9's own font, 12px): text sits on the same pixels as the
       original, capitals 4px down in every item. */
    .m3mb.cp { font-size: 12px; font-family: var(--m3-menu-face, 'Charcoal Pixel'), ${FONT}; -webkit-font-smoothing: none; }
    .m3mb.cp .item.ic { line-height: 16px; }
    .m3mb .line { height: 6px; background: linear-gradient(transparent 2px, #888888 2px 3px, #ffffff 3px 4px, transparent 4px); }
  `;

  const sheet = new CSSStyleSheet();
  let built = null; // { root, bar, sheetPad }

  const enabled = () => {
    const cs = getComputedStyle(document.documentElement);
    const mb = cs.getPropertyValue("--m3-menubar").trim();
    if (mb) return mb === "1";
    return cs.getPropertyValue("--m3-titlebar").trim() === "1";
  };

  // Find the dashboard's hui-root through the shadow roots.
  function findRoot(node = document, depth = 0) {
    if (depth > 8 || !node) return null;
    const direct = node.querySelector && node.querySelector("hui-root");
    if (direct) return direct;
    for (const el of node.querySelectorAll ? node.querySelectorAll("*") : []) {
      if (el.shadowRoot) {
        const r = findRoot(el.shadowRoot, depth + 1);
        if (r) return r;
      }
    }
    return null;
  }

  // Closes any open menu.
  function closeMenus(bar) {
    bar.querySelectorAll(".t.open").forEach((t) => t.classList.remove("open"));
  }

  // Lists the dashboard's views (View menu).
  function views(root) {
    const cfg = root.lovelace && root.lovelace.config;
    return (cfg && cfg.views) || [];
  }

  // Switches to a dashboard path without reloading.
  function navigate(path) {
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  // ---- Mac OS 9-style alert box (Cancel + a default button) ---------------------------
  const CAUTION = `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><path d='M16 2 L31 29 H1 Z' fill='#ffd400' stroke='#000' stroke-width='1.5' stroke-linejoin='round'/><rect x='14.3' y='10' width='3.4' height='11' fill='#000'/><rect x='14.3' y='23' width='3.4' height='3.4' fill='#000'/></svg>`;
  const STOP = `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><path d='M10 1 H22 L31 10 V22 L22 31 H10 L1 22 V10 Z' fill='#d8261c' stroke='#000' stroke-width='1.5'/><rect x='8' y='14' width='16' height='4' fill='#fff'/></svg>`;
  // Restart / Shut Down confirmation dialog.
  function alertBox({ icon, title, text, ok, onOk }) {
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;inset:0;z-index:2147483100";
    const sr = host.attachShadow({ mode: "open" });
    sr.innerHTML = `<style>
      .ov { position: fixed; inset: 0; background: rgba(0,0,0,0.18); display: flex; justify-content: center; align-items: flex-start; padding-top: 18vh; }
      .box { width: min(420px, calc(100vw - 32px)); box-sizing: border-box; padding: 3px; background: #dddddd; border: 1px solid #000000;
        box-shadow: inset 1px 1px 0 #ffffff, inset -1px -1px 0 #888888, 3px 3px 0 rgba(0,0,0,0.45); color: #000000;
        font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; font-synthesis: none; user-select: none; -webkit-user-select: none; }
      .in { border: 1px solid #888888; box-shadow: inset 1px 1px 0 #ffffff; padding: 14px 14px 12px; }
      .row { display: flex; gap: 14px; align-items: flex-start; }
      .ic { flex: none; width: 32px; height: 32px; }
      .t { font-weight: 400; margin: 0 0 6px; }
      .s { font: var(--m3-label-font, 11px 'RetroBoot Small', Geneva, Verdana, sans-serif); line-height: 15px; margin: 0; }
      .btns { display: flex; justify-content: flex-end; gap: 14px; margin-top: 16px; }
      button { min-width: 72px; height: 22px; padding: 0 12px; font: var(--m3-large-font, 12px ${FONT}); color: #000000; background: #dddddd; border: 1px solid #000000; border-radius: 4px;
        box-shadow: inset 1px 1px 0 #ffffff, inset -1px -1px 0 #999999; cursor: pointer; }
      button:active { background: var(--m3-menubar-highlight, #333399); color: #ffffff; box-shadow: none; }
      button.def { box-shadow: 0 0 0 2px #dddddd, 0 0 0 4px #000000, inset 1px 1px 0 #ffffff, inset -1px -1px 0 #999999; }
    </style>
    <div class="ov"><div class="box" role="alertdialog" aria-modal="true"><div class="in">
      <div class="row"><div class="ic">${icon}</div><div><p class="t"></p><p class="s"></p></div></div>
      <div class="btns"><button class="cancel">Cancel</button><button class="def ok"></button></div>
    </div></div></div>`;
    sr.querySelector(".t").textContent = title;
    sr.querySelector(".s").textContent = text;
    sr.querySelector(".ok").textContent = ok;
    const close = () => { window.removeEventListener("keydown", onKey, true); host.remove(); };
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); close(); onOk(); }
    };
    sr.querySelector(".cancel").addEventListener("click", close);
    sr.querySelector(".ok").addEventListener("click", () => { close(); onOk(); });
    sr.querySelector(".ov").addEventListener("click", (e) => { if (e.target === e.currentTarget) close(); });
    window.addEventListener("keydown", onKey, true);
    document.body.appendChild(host);
    sr.querySelector(".cancel").focus();
  }
  // Gets the hass object from the page.
  function hassOf(root) { return (root && root.hass) || (document.querySelector("home-assistant") || {}).hass; }
  // Calls a Home Assistant service (Restart / Shut Down) after confirmation.
  function systemCall(root, service, fallback) {
    const hass = hassOf(root);
    if (!hass) return;
    const has = (d, s) => !!(hass.services && hass.services[d] && hass.services[d][s]);
    if (has("hassio", service)) hass.callService("hassio", service, {});
    else if (fallback && has("homeassistant", fallback)) hass.callService("homeassistant", fallback, {});
  }
  // Special and Help menu actions.
  function specialActions(root) {
    return {
      // Both open inside the Help Center window (platinum-help-center.js); new tab without it.
      "Help Center": () => window.__m3HelpCenter ? window.__m3HelpCenter.open() : window.open("https://www.home-assistant.io/help/", "_blank", "noopener"),
      Documentation: () => window.__m3HelpCenter ? window.__m3HelpCenter.open("https://www.home-assistant.io/docs/") : window.open("https://www.home-assistant.io/docs/", "_blank", "noopener"),
      Sleep: () => window.dispatchEvent(new Event("m3-sleep-now")),
      Restart: () => alertBox({
        icon: CAUTION, title: "Are you sure you want to restart your computer now?",
        text: "Home Assistant will restart the whole system. The dashboard will be unavailable for a few minutes.",
        ok: "Restart", onOk: () => systemCall(root, "host_reboot", "restart"),
      }),
      "Shut Down": () => alertBox({
        icon: STOP, title: "Are you sure you want to shut down your computer now?",
        text: "Home Assistant will shut down the whole system. To turn it back on, unplug its power and plug it back in.",
        ok: "Shut Down", onOk: () => systemCall(root, "host_shutdown", null),
      }),
      Logout: () => alertBox({
        icon: CAUTION, title: "Are you sure you want to log out?",
        text: "You will need to sign in again to use Home Assistant in this browser.",
        ok: "Log Out", onOk: () => {
          const ha = document.querySelector("home-assistant");
          if (ha) ha.dispatchEvent(new CustomEvent("hass-logout", { bubbles: true, composed: true }));
        },
      }),
    };
  }

  // Builds one dropdown menu (items, icons, submenus, shortcuts).
  function buildMenu(t, name, root, bar) {
    const menu = document.createElement("div");
    menu.className = "menu";
    const add = (label, opts = {}) => {
      if (label === "-") { const l = document.createElement("div"); l.className = "line"; menu.appendChild(l); return; }
      const it = document.createElement("div");
      it.className = "item" + (opts.off ? " off" : "") + (opts.check ? " check" : "") +
        (opts.plain ? " plain" : "") + (opts.icon ? " ic" : "") + (opts.sub ? " sub" : "") + (opts.dim ? " dim" : "");
      it.textContent = label;
      if (MENU_KEYS[label]) { const k = document.createElement("span"); k.className = "kb"; k.textContent = MENU_KEYS[label]; it.appendChild(k); it.classList.add("haskb");
        requestAnimationFrame(() => { const w = k.getBoundingClientRect().width; if (w) it.style.setProperty("--kbw", Math.ceil(w) + "px"); }); }
      if (hasArt(opts.os9)) {
        const oi = document.createElement("i");
        oi.className = "os9";
        oi.style.backgroundImage = os9Url(opts.os9);
        it.prepend(oi);
      } else if (opts.icon) {
        const ic = document.createElement("ha-icon");
        ic.setAttribute("icon", opts.icon); ic.icon = opts.icon;
        ic.style.color = opts.color || "#000000";
        it.prepend(ic);
      }
      if (opts.go && !opts.off) it.addEventListener("click", (e) => { e.stopPropagation(); closeMenus(bar); opts.go(); });
      // Submenus (Control Panels, Favorites, Recent Applications, Recent Documents): open to the right while hovered.
      if (opts.subItems) it.classList.remove("plain");
      it.addEventListener("pointerenter", () => {
        menu.querySelectorAll(":scope > .menu.subm").forEach((m) => m.remove());
        menu.querySelectorAll(":scope > .item.hot").forEach((m) => m.classList.remove("hot"));
        if (!opts.subItems) return;
        const list = opts.subItems();
        const sm = document.createElement("div"); sm.className = "menu subm";
        sm.style.top = `${it.offsetTop - 1}px`;
        const subAdd = (o) => {
          const si = document.createElement("div");
          // Like Mac OS 9, submenu items are text only (no icons).
          si.className = "item" + (o.off ? " off" : "");
          si.textContent = o.label;
          if (o.go && !o.off) si.addEventListener("click", (e) => { e.stopPropagation(); closeMenus(bar); o.go(); });
          sm.appendChild(si);
        };
        (list.length ? list : [{ label: opts.empty || "(none)", off: true }]).forEach(subAdd);
        menu.appendChild(sm); it.classList.add("hot");
        requestAnimationFrame(() => { const w = sm.getBoundingClientRect().width; if (w) { sm.style.boxSizing = "border-box"; sm.style.width = Math.ceil(w) + "px"; } });
      });
      menu.appendChild(it);
    };
    if (name === "App") {
      menu.classList.add("appm");
      // Like the Mac OS 9 Finder's application menu; the "Finder" is the Home Assistant
      // HD window. Everything acts on the cards of the current view only.
      const cells = viewCells();
      const HD = ["platinum-hd-card"];
      const hd = cells.filter((x) => HD.includes(x.tag)).map((x) => x.cell);
      const shown = (c) => !HIDE.closed.has(c);
      const hdShown = hd.some(shown);
      // The view that holds the Home Assistant HD window (Show Finder Only / Hide Others go
      // there first when used on another view).
      const vs = views(root);
      const hdView = vs.findIndex((v) => [...(v.cards || []), ...((v.sections || []).flatMap((s) => s.cards || []))].some((c) => c && c.type === "custom:platinum-hd-card"));
      const finderOnly = () => {
        const run = () => {
          const cs = viewCells();
          cs.forEach((x) => { if (HD.includes(x.tag)) HIDE.closed.delete(x.cell); else HIDE.closed.add(x.cell); });
          applyHide();
          const c = cs.find((x) => HD.includes(x.tag));
          if (c) setTimeout(() => c.cell.scrollIntoView({ behavior: "smooth", block: "nearest" }), 120);
        };
        if (hd.length || hdView < 0) { run(); return; }
        const base = location.pathname.split("/").filter(Boolean)[0] || "lovelace";
        navigate(`/${base}/${vs[hdView].path || hdView}`);
        setTimeout(run, 900);
      };
      add("Hide Finder", { off: !hdShown, go: () => hideCells(hd, true) });
      add("Hide Others", { off: !hd.length && hdView < 0, go: finderOnly });
      add("Show All", { check: cells.every((x) => shown(x.cell)), go: showAll });
      // Checked only when the HD window is the only card showing (the menu bar and Control
      // Strip always stay; cards that hide themselves, like a closed About window, count as hidden).
      const othersShowing = cells.some((x) => !HD.includes(x.tag) && getComputedStyle(x.cell).display !== "none");
      add("Show Finder Only", { off: !hd.length && hdView < 0, check: hdShown && !othersShowing, go: finderOnly });
      // Quit All also closes every Finder window (folders, apps, Get Info, browser).
      const F9 = window.__m3Finder, finderOpen = !!(F9 && F9.count && F9.count());
      add("Quit All", { off: !cells.some((x) => shown(x.cell)) && !finderOpen, go: () => { if (F9 && F9.closeAll) F9.closeAll(); hideCells(cells.map((x) => x.cell), true); } });
      add("-");
      // Show / hide one card (checked while it is showing; greyed when hidden or not on this view).
      const toggle = (label, tags, icon, color, os9) => {
        const cs = cells.filter((x) => tags.includes(x.tag)).map((x) => x.cell);
        const main = cells.find((x) => x.tag === tags[0]);
        const on = !!main && shown(main.cell);
        add(label, { icon, color, os9, check: on, dim: !on, off: !main, go: () => hideCells(cs, on) });
      };
      toggle("Stickies", ["platinum-stickies-card"], "mdi:note-text", "#d4a300", "menu-stickies");
      add("-");
      toggle("Games", ["platinum-games-card", "platinum-console-card"], "mdi:gamepad-variant", "#2a8a3a", 44);
      toggle("Screen Saver", ["platinum-screensaver-card"], "mdi:monitor", "#555577", 3);
      toggle("Desktop Pictures", ["platinum-desktop-card"], "mdi:image-multiple", "#7a3fb0", 82);
      add("-");
      add("Who's Home", { icon: "mdi:account-badge", color: "#2a8a3a", os9: 64, go: () => openPresence(root) });
    } else if (name === "System") {
      menu.classList.add("sys");
      add("About This Computer", { go: () => window.dispatchEvent(new Event("m3-about-open")) });
      add("-");
      for (const s of SYSTEM_ITEMS) {
        // Stickies opens (unhides) the Stickies notes card; the rest are look-only.
        if (s.label === "Stickies") add(s.label, { icon: s.icon, color: s.color, os9: s.os9, go: showStickies });
        else if (s.label === "Who's Home") add(s.label, { icon: s.icon, color: s.color, os9: s.os9, go: () => openPresence(root) });
        else if (s.app && window.__m3Finder && window.__m3Finder.apps && window.__m3Finder.apps[s.app]) add(s.label, { icon: s.icon, color: s.color, os9: s.os9 || appArt(s.app), go: () => window.__m3Finder.launch(s.app) });
        // Control Panels: a submenu of the panels (click the item itself to open the folder).
        else if (s.label === "Control Panels" && window.__m3Finder) add(s.label, { icon: s.icon, color: s.color, sub: true, os9: s.os9, empty: "No control panels",
          go: () => window.dispatchEvent(new CustomEvent("m3-finder-open", { detail: { kind: "control-panels" } })),
          subItems: () => (window.__m3Finder.panels || []).map((p) => ({ label: p.name, icon: p.icon, color: p.color,
            os9: p.art || (window.__m3Finder.panelArt && window.__m3Finder.panelArt(p.id)) || undefined, go: () => p.open() })) });
        else if (s.label === "Recent Documents" && window.__m3AppsApi && window.__m3AppsApi.recentDocs) add(s.label, { icon: s.icon, color: s.color, sub: true, os9: s.os9, empty: "No recent documents",
          subItems: () => window.__m3AppsApi.recentDocs().map((d) => ({ label: d.name, go: d.open })) });
        else if (s.label === "Recent Applications" && window.__m3Finder && window.__m3Finder.recent) add(s.label, { icon: s.icon, color: s.color, sub: true, os9: s.os9, empty: "No recent applications",
          subItems: () => window.__m3Finder.recent().map((a) => ({ label: a.name, icon: a.icon, color: a.color, os9: a.os9, go: () => window.__m3Finder.launch(a.id) })) });
        else if (s.label === "Favorites" && window.__m3Desk) add(s.label, { icon: s.icon, color: s.color, sub: true, os9: s.os9, empty: "No favorites yet",
          subItems: () => window.__m3Desk.favorites().map((f) => ({ label: f.name, icon: f.icon, os9: f.os9, go: () => window.__m3Desk.openFavorite(f) })) });
        else add(s.label, { plain: true, icon: s.icon, color: s.color, sub: s.sub, os9: s.os9 });
      }
    } else if (name === "View") {
      const parts = location.pathname.split("/").filter(Boolean);
      const base = parts[0] || "lovelace";
      const current = parts[1];
      views(root).forEach((v, i) => {
        const p = v.path || String(i);
        add(v.title || p, { check: p === current || (!current && i === 0), go: () => navigate(`/${base}/${p}`) });
      });
      add("-");
      add("as Icons", { off: true });
      add("as List", { off: true });
    } else {
      const act = specialActions(root);
      // Items the Retro Finder / Retro Apps handle (Open, Close Window, Get Info, Move To
      // Trash, Empty Trash…) are enabled from the current selection and open windows.
      const F = window.__m3Finder;
      for (const label of MENUS[name]) {
        // Balloon help (platinum-balloons.js): the item toggles between Show and Hide Balloons.
        if (label === "Show Balloons" && window.__m3Balloons) {
          const B = window.__m3Balloons;
          add(B.on ? "Hide Balloons" : "Show Balloons", { go: () => B.toggle() });
          continue;
        }
        if (label === "Add To Favorites") {
          const D = window.__m3Desk;
          add(label, D && D.canFavorite() ? { go: () => D.addFavorite() } : { off: true });
          continue;
        }
        if (label === "Find…" && F && F.apps && F.apps.sherlock) { add(label, { go: () => F.launch("sherlock") }); continue; }
        if (F && F.has && F.has(label)) { add(label, F.can(label) ? { go: () => F.run(label) } : { off: true }); continue; }
        add(label, act[label] ? { go: act[label] } : { off: true });
      }
    }
    t.appendChild(menu);
    // Whole-pixel width once it is open, so its 1px lines stay crisp.
    requestAnimationFrame(() => {
      const w = menu.getBoundingClientRect().width;
      if (w) { menu.style.boxSizing = "border-box"; menu.style.width = Math.ceil(w) + "px"; }
    });
  }

  // Builds the menu bar: Apple menu, titles, clock, application menu.
  function makeBar(root) {
    const bar = document.createElement("div");
    bar.className = "m3mb";
    const title = (cls, text, name) => {
      const t = document.createElement("div");
      t.className = "t " + cls;
      if (text) t.append(text); else t.appendChild(document.createElement("i"));
      t.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasOpen = t.classList.contains("open");
        closeMenus(bar);
        if (wasOpen) return;
        t.querySelector(".menu")?.remove();
        if (name) buildMenu(t, name, root, bar);
        t.classList.add("open");
      });
      bar.appendChild(t);
    };
    title("sys", "", "System");
    for (const n of ["File", "Edit", "View", "Special", "Help"]) title("", n, n);
    const fill = document.createElement("div"); fill.className = "fill"; bar.appendChild(fill);
    const clock = document.createElement("div"); clock.className = "clock"; bar.appendChild(clock);
    // Like Mac OS 9: click the clock to see the date for a few seconds (click again for the time).
    clock.addEventListener("click", (e) => { e.stopPropagation(); dateUntil = dateUntil > Date.now() ? 0 : Date.now() + 4000; tick(); });
    const sep = document.createElement("div"); sep.className = "sep"; bar.appendChild(sep);
    const app = document.createElement("div"); app.className = "t app";
    const ic = document.createElement("ha-icon"); ic.setAttribute("icon", "mdi:home-assistant"); ic.icon = "mdi:home-assistant";
    app.append(ic, "Home Assistant");
    app.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasOpen = app.classList.contains("open");
      closeMenus(bar);
      if (wasOpen) return;
      app.querySelector(".menu")?.remove();
      buildMenu(app, "App", root, bar);
      app.classList.add("open");
    });
    bar.appendChild(app);
    return bar;
  }

  // ---- Application menu: which cards are hidden ------------------------------
  // The grid cells of hidden cards, for this page load (each view has its own cells).
  // The About window also keeps its own open/closed state (window.__m3About).
  const HIDE = window.__m3Hide = window.__m3Hide || {};
  HIDE.closed = HIDE.closed || new Set();
  HIDE.seen = HIDE.seen || new WeakSet();
  // Cards that start hidden (until shown from the Home Assistant menu).
  const DEFAULT_HIDDEN = ["platinum-games-card", "platinum-console-card", "platinum-screensaver-card", "platinum-desktop-card"];
  // Lists the card cells on the current view (for Hide/Show).
  function viewCells() {
    const root = built && built.root;
    const view = root && root.shadowRoot && root.shadowRoot.querySelector("hui-view");
    if (!view) return [];
    return collect(view, "hui-card", []).map((c) => ({ tag: c.firstElementChild ? c.firstElementChild.localName : "", cell: cellOf(c) }))
      .filter((x) => x.tag !== "m3-popup-card"); // popups are not windows (and Who's Home needs theirs)
  }
  // Finds the grid cell holding a given card type.
  function cardCell(tag) { const x = viewCells().find((v) => v.tag === tag); return x ? x.cell : null; }
  // Hides cards (application menu / close boxes).
  function hideCells(cells, on) { cells.forEach((c) => (on ? HIDE.closed.add(c) : HIDE.closed.delete(c))); applyHide(); }
  // Shows the Stickies card.
  function showStickies() { const c = cardCell("platinum-stickies-card"); if (c) hideCells([c], false); }
  // Shows every hidden card.
  function showAll() { hideCells(viewCells().map((x) => x.cell), false); }
  // Other resources (Control Strip) can ask for a card to be shown: m3-show-card {tag}.
  window.addEventListener("m3-show-card", (e) => {
    const c = cardCell(e.detail && e.detail.tag);
    if (!c) return;
    hideCells([c], false);
    setTimeout(() => c.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
  });
  // Opening About This Computer brings its cell back if Quit All / Hide Others hid it.
  window.addEventListener("m3-about-open", () => { const c = cardCell("platinum-about-card"); if (c && HIDE.closed.has(c)) hideCells([c], false); });
  // Close box of any card window: hide that card until Show All.
  window.__m3HideCard = (el) => {
    let n = el;
    for (let i = 0; i < 40 && n && n.localName !== "hui-card"; i++) n = n.parentElement || (n.parentNode && n.parentNode.host) || null;
    if (!n) return;
    const cell = cellOf(n);
    HIDE.closed.add(cell);
    setHidden(cell, true);
    applyHide();
  };
  // Collects card cells by type.
  function collect(node, tag, out, depth = 0) {
    if (!node || depth > 12) return out;
    for (const el of node.querySelectorAll("*")) {
      if (el.localName === tag) out.push(el);
      if (el.shadowRoot) collect(el.shadowRoot, tag, out, depth + 1);
    }
    return out;
  }
  const cellOf = (card) => (card.parentElement && card.parentElement.classList.contains("card") ? card.parentElement : card);
  // Hides or shows one card cell.
  function setHidden(el, hide) {
    // Remembers the element's own inline display (cards like About and the game
    // console hide their cell themselves) and puts it back when shown again.
    if (hide) { if (el.dataset.m3hide !== "1") { el.__m3prevDisplay = el.style.getPropertyValue("display"); el.dataset.m3hide = "1"; el.style.setProperty("display", "none"); } }
    else if (el.dataset.m3hide === "1") {
      delete el.dataset.m3hide;
      if (el.__m3prevDisplay) el.style.setProperty("display", el.__m3prevDisplay); else el.style.removeProperty("display");
    }
  }
  // Re-applies hidden state after Home Assistant redraws the view.
  function applyHide() {
    const root = built && built.root;
    const view = root && root.shadowRoot && root.shadowRoot.querySelector("hui-view");
    if (!view) return;
    const edit = !!(root.lovelace && root.lovelace.editMode); // never hide while editing
    for (const card of collect(view, "hui-card", [])) {
      const cell = cellOf(card);
      if (!HIDE.seen.has(cell)) {
        HIDE.seen.add(cell);
        if (card.firstElementChild && DEFAULT_HIDDEN.includes(card.firstElementChild.localName)) HIDE.closed.add(cell);
      }
      setHidden(cell, !edit && HIDE.closed.has(cell));
    }
    // A section left with nothing showing is folded away too.
    for (const sec of collect(view, "hui-section", [])) {
      const box = sec.parentElement;
      if (!box) continue;
      const cells = collect(sec, "hui-card", []).map(cellOf);
      const ours = cells.some((c) => c.dataset.m3hide === "1");
      const empty = cells.length > 0 && cells.every((c) => c.dataset.m3hide === "1" || getComputedStyle(c).display === "none");
      setHidden(box, !edit && ours && empty);
    }
  }

  let dateUntil = 0;
  // Updates the clock (and the date after a click).
  function tick() {
    if (!built) return;
    const c = built.bar.querySelector(".clock");
    const d = new Date();
    const now = dateUntil > Date.now() ? d.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "2-digit" }) : d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (c && c.textContent !== now) { c.textContent = now; snap(built.bar); }
  }
  // Round the widths of the menu titles and the clock up to whole pixels, so the
  // divider and the menus' 1px lines land on whole pixels and stay crisp.
  function snap(bar) {
    // Use Charcoal Pixel when its (private) font file is installed and Appearance's font is the default.
    // Appearance's Large System Font: default = Charcoal, Chicago = the real Chicago (both 12px pixel fonts).
    let custom = "";
    try { custom = (JSON.parse(localStorage.getItem("m3-appearance") || "{}").font || ""); } catch (e) {}
    const chicago = /Chicago/.test(custom);
    bar.style.setProperty("--m3-menu-face", chicago ? "'Chicago Pixel 12'" : "'Charcoal Pixel'");
    bar.classList.toggle("cp", custom ? (chicago && !!window.__m3Chicago) : !!window.__m3Charcoal);
    for (const el of bar.querySelectorAll(":scope > .clock, :scope > .t")) {
      el.style.boxSizing = "border-box";
      el.style.removeProperty("width");
      el.style.width = Math.ceil(el.getBoundingClientRect().width) + "px";
    }
  }

  // Removes the menu bar.
  function unmount() {
    if (!built) return;
    built.bar.remove();
    const sr = built.root.shadowRoot;
    if (sr) sr.adoptedStyleSheets = sr.adoptedStyleSheets.filter((s) => s !== sheet);
    built = null;
  }

  // Adds or removes the menu bar as the theme / page changes.
  function sync() {
    const on = enabled();
    if (!on) { unmount(); return; }
    let root = built && built.root.isConnected ? built.root : findRoot();
    if (!root || !root.shadowRoot) { unmount(); return; }
    const header = root.shadowRoot.querySelector(".header");
    if (!header) { unmount(); return; } // unknown layout: show nothing rather than overlap
    if (built && built.root === root && built.bar.parentNode === header) { tick(); return; }
    unmount();
    const sr = root.shadowRoot;
    if (!sr.adoptedStyleSheets.includes(sheet)) sr.adoptedStyleSheets = [...sr.adoptedStyleSheets, sheet];
    const bar = makeBar(root);
    header.appendChild(bar); // directly below Home Assistant's own toolbar
    built = { root, bar };
    tick();
    snap(bar);
    applyHide();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => built && built.bar === bar && snap(bar));
    if (document.fonts && document.fonts.load && window.__m3Charcoal === undefined) {
      window.__m3Charcoal = false;
      document.fonts.load("12px 'Charcoal Pixel'").then((f) => {
        window.__m3Charcoal = f.length > 0;
        if (built) snap(built.bar);
      }).catch(() => {});
      document.fonts.load("12px 'Chicago Pixel 12'").then((f) => {
        window.__m3Chicago = f.length > 0;
        if (built) snap(built.bar);
      }).catch(() => {});
      window.addEventListener("m3-appearance-changed", () => built && snap(built.bar));
    }
  }

  sheet.replaceSync(STYLE + `
    /* Make room for the menu bar above the dashboard's own toolbar. */
    hui-view-container, #view {
      padding-top: calc(var(--header-height, 56px) + ${BAR_H}px + var(--safe-area-inset-top, 0px)) !important;
    }
    /* Browser Mod "Hide header" hides the whole header with an inline style.
       Keep the header box (and the menu bar in it), hide only HA's own toolbar. */
    .header[style*="display: none"], .header[style*="display:none"] { display: block !important; }
    .header[style*="display: none"] .toolbar, .header[style*="display:none"] .toolbar { display: none !important; }
  `);

  document.addEventListener("click", (e) => {
    if (built && !e.composedPath().includes(built.bar)) closeMenus(built.bar);
  }, true);
  window.addEventListener("location-changed", () => { setTimeout(sync, 200); setTimeout(applyHide, 250); });
  window.addEventListener("popstate", () => setTimeout(sync, 200));
  new MutationObserver(() => requestAnimationFrame(sync))
    .observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  setInterval(() => {
    if (built && built.root.isConnected) { tick(); applyHide(); }
    else sync();
  }, 1000);
  setInterval(sync, 5000);
  setTimeout(sync, 300);
})();
