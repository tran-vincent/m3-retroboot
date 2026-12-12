// Retro Browser: an "Internet Explorer 5 for Mac"-style web browser window for the
// M3 Cards dashboard, opened from Home Assistant HD > Applications (Retro Finder app).
// Toolbar (Back, Forward, Stop, Refresh, Home | AutoFill, Print, Mail), Address bar,
// Favorites bar, Explorer bar (Favorites / History / Search / Scrapbook / Page Holder tabs)
// and status bar; the window drags, resizes, collapses (minimize), zooms (maximize) and
// closes like every Finder window.
// Since ?v=4 the chrome is matched pixel for pixel to the user's IE5 for Mac screenshots
// (Dec 11, 2026): the toolbar icons, @ icons, tab strip, address-bar ends, folder and
// disclosure icons, status globe and Scrapbook label are the user's own crops, saved as
// PRIVATE images in /config/www/os9-icons/ie/ (git-ignored, not in the repo); without them
// the window falls back to Material icons and plain text. The "e" logo is not used — the
// globe throbber sits in its place (click it to open the page in a real browser tab).
// Light on resources: one page (iframe) at a time (plus one in Page Holder while a page is
// held), rendered by the device showing the dashboard — not by the Raspberry Pi; nothing
// runs while idle; pages are unloaded when the window closes or you leave the dashboard.
// Sites that refuse to be shown inside another page open in a new browser tab instead.
// To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-browser.js?v=N.
// Depends on: platinum-finder.js (window frame). Fonts: "Geneva Pixel 9" and "Charcoal Pixel"
//   from platinum-fonts.css (falls back to RetroBoot Small / System).
// Images (optional, private): /local/os9-icons/ie/ie-*.png — see ART below for the list.
//   Checked once per page load (ie-tb-back-on.png); missing → class .noart (Material icons, text tabs).
// Provides (window globals): window.__m3Browser (true; the app registers with the Finder as "browser").
// Uses (from other files): window.__m3Finder (window, register, addStyle, hass, frontKey, close),
//   window.__m3AppsApi.alertBox (name prompts for New Folder / New Favorite; platinum-apps.js).
//   Home Assistant API GET /api/m3_newsstand/feed?url= (M3 Newsstand integration) — only for Page
//   Holder's Links view of another site's page (the page's HTML is parsed for links, never run).
// History: localStorage "m3-ie-history" [{url,title,t,sid}] (max 500), kept until you press Clear
//   in the History tab. History ▸ menu: Remember History / Never Remember (m3-ie-histmode
//   "remember" | "never"; never = new pages aren't added). This window's pages (sid) are listed
//   first, earlier windows' pages in a folder per day. (A History kept by ?v=14–18 in
//   sessionStorage is moved into localStorage once.)
// Last page: kept in memory only (`resume` {hist, idx}), saved on every page change. The window
//   reopens there after a view switch (browser view card) or leaving the dashboard; closing the
//   window yourself (trusted close-box click, ⌘W, File ▸ Close) or reloading the page starts it on
//   the Live Home Page. Page Holder's held page (`heldPage`) is kept and reset the same way.
//   (Older copies — sessionStorage m3-ie-resume / m3-ie-holder, localStorage m3-ie-holder — are
//   removed at setup.)
// Listens for events: m3-finder-ready; window blur (front-window on page click), pointerup.
// Synced to your HA user (frontend user data "m3-browser" {favs, favtree, scrap, holdfavs}, pulled
//   each time the browser opens, pushed 0.3 s after a change): m3-ie-favs, m3-ie-favtree, m3-ie-scrap,
//   m3-ie-holdfavs. Uses hass.callWS frontend/get_user_data + set_user_data.
// Saved settings (localStorage, per browser; the synced lists are also cached here):
//   m3-ie-favs (your Toolbar Favorites [{id,url,title}]), m3-ie-favtree (your folders, dividers and
//   pages below them [{id,type:page|folder|divider,...}]), m3-ie-holdfavs (Page Holder Favorites),
//   m3-ie-panel ("" | fav | hist | search | scrap | holder — the open Explorer tab),
//   m3-ie-tree (open folders), m3-ie-scrap (Scrapbook: pages, folders, dividers),
//   m3-ie-engine (google | wikipedia | hadocs),
//   m3-ie-panelw (Explorer panel width, drag its right edge), m3-ie-collapsed (collapsed view on),
//   m3-ie-tree-closed (History day folders you closed), m3-ie-history (History list, see above),
//   m3-ie-histmode ("never" = History ▸ Never Remember; missing = Remember History).
//
// Layout (1x pixels, measured from the screenshots; the .ie box is the window's black-edged well):
//   toolbar 42px (buttons 56 wide from x 11; icons 56×26 at y 2; label baseline y 35; separator
//   13 wide with a dotted line at x 6/7), address bar 26px (label art 68 + field + "go" art 49),
//   favorites bar 24px (@ at x 21 y 5, text 4px after, 13px between items), main area
//   (Explorer panel 246 wide with an inset box at 7px; tab strip 22 wide; page), status bar 14px
//   (globe x 22, text x 39, 14px left free for the size box). Every gray bar = 1px #f8 left and
//   top, #e8 second column, #a8 right and bottom, stripes #d8 / #c8 / #e6e0e7 from the 2nd row.
//
// Code map (in file order):
//   ART / art() — private image names and their URLs.
//   addBars / glyph / px — IE5 scroll bars (teal thumb + grip, gray track, arrows) drawn in code.
//   nativeBarWidth — width of the browser's own scroll bars (hidden for other sites' pages).
//   framedBars — an iframe in a clip box with IE scroll bars (main page and Page Holder).
//   pageLinks / drawLinks — Page Holder's Links view: the main page's links (read directly when
//     possible, otherwise fetched via the M3 Newsstand integration's /api/m3_newsstand/feed).
//   listWindow / holdFavsWindow — Name / Address list windows (Favorites, Page Holder Favorites);
//     resizable from the size box in their corner (the window's own Finder size box).
//   setCollapsed — collapsed view (◀||| / |||▶ in the tab strip; Back/Forward/Stop/Refresh there).
//   dndBind / dndStart / dndOver / dndTarget / dndOk / dndMove (takeOut, putIn) — drag & drop in the
//     Favorites and Scrapbook lists (rows carry ._dnd; pages anywhere in the same list incl.
//     Toolbar Favorites, folders/dividers at the top level; spring-loaded folders after 0.6 s).
//   setPanelW — Explorer panel width (drag handle .ie-rsz; 60px … window − 142).
//   togglePanel / tapped — double-tap the tab strip's empty space or the drag edge: close the
//     panel all the way left, or reopen the last tab at the default 246px.
//   isPhone / defaultSize — window size: 420 × 720 on phones, 960 × 640 (3:2) on computers; on phones
//     the window then opens almost maximized (zoomed, 4px margin; the zoom box restores 420 × 720).
//   store / push / pull — localStorage, plus syncing the favorites lists to your HA user.
//   STYLE — all CSS for the window.
//   homeHtml — Builds the built-in Live Home Page (same-origin srcdoc; every dynamic value is escaped).
//   browser — The Internet Explorer window: toolbar, address bar, favorites bar, Explorer bar
//     (panels: Favorites tree, History, Search, Scrapbook, Page Holder), status bar.
//   setup — Checks the private art, registers the app with the Finder.
//
// Debugging:
//   • Sites in BLOCKED open in a new tab because they refuse to be framed.
//   • No toolbar pictures? Check /local/os9-icons/ie/ie-tb-back-on.png opens in the browser.
//   • Stripes out of step under the tab strip / status bar: the status bar's stripe phase is
//     set from the main area's height (--ie-sp) by a ResizeObserver in browser().
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Scroll bars: live for pages this window can read (Live Home Page, Home Assistant pages) and
//     for the Explorer-bar lists; another site's page can't be read, so both its bars show
//     inactive (no thumb, gray arrows) and the page scrolls with the wheel / trackpad / touch.
//   • While a scroll thumb is being dragged it has the class "held" (.ie-sb .th.held): every teal
//     shade steps one darker (fill #4596ad, edges #52adc5 / #2e6676, grip #52adc5 / #1f4756).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Browser) return;
  window.__m3Browser = true;

  const KEY = "app:browser";
  const G9 = "'Geneva Pixel 9', 'RetroBoot Small', Geneva, Verdana, sans-serif";
  const CH = "'Charcoal Pixel', 'RetroBoot System', 'Chicago', Charcoal, Geneva, sans-serif";
  const F = () => window.__m3Finder;
  const H = () => F().hass();
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = (name) => { const i = document.createElement("ha-icon"); i.setAttribute("icon", name); i.icon = name; return i; };
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  // Favorites, your folders, Scrapbook and Page Holder favorites follow your Home Assistant user to
  // every phone and browser: kept in frontend user data "m3-browser" (a local copy stays in
  // localStorage for speed / offline). Everything else (open tab, open folders, search site) is per browser.
  const SYNC = { "m3-ie-favs": "favs", "m3-ie-favtree": "favtree", "m3-ie-scrap": "scrap", "m3-ie-holdfavs": "holdfavs" };
  const USER_KEY = "m3-browser";
  let pushT = 0;
  const store = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ }
    if (SYNC[k]) { clearTimeout(pushT); pushT = setTimeout(push, 300); }
  };
  // Sends the synced lists to Home Assistant (frontend/set_user_data for the signed-in user).
  function push() {
    const value = {}; for (const [k, f] of Object.entries(SYNC)) value[f] = load(k, []);
    try { H().callWS({ type: "frontend/set_user_data", key: USER_KEY, value }).catch(() => {}); } catch (e) { /* offline: local copy kept */ }
  }
  // Fetches the synced lists from Home Assistant; returns true when they changed this browser's copy.
  // The first time (nothing saved on the server yet) this browser's lists are uploaded instead.
  async function pull() {
    let v = null;
    try { const r = await H().callWS({ type: "frontend/get_user_data", key: USER_KEY }); v = r && r.value; } catch (e) { return false; }
    if (!v) { if (Object.keys(SYNC).some((k) => load(k, []).length)) push(); return false; }
    let changed = false;
    for (const [k, f] of Object.entries(SYNC)) {
      const nv = JSON.stringify(Array.isArray(v[f]) ? v[f] : []);
      if (localStorage.getItem(k) !== nv) { try { localStorage.setItem(k, nv); } catch (e) { /* ignore */ } changed = true; }
    }
    return changed;
  }

  // Private images cut from the user's screenshots (/config/www/os9-icons/ie/, git-ignored).
  const ART_DIR = "/local/os9-icons/ie/";
  const art = (n) => `url("${ART_DIR}${n}.png")`;
  const TB = ["back", "forward", "stop", "refresh", "home", "autofill", "print", "mail"];

  const HOME = "about:home";
  const ENGINES = {
    google: ["Google", (q) => `https://www.google.com/search?igu=1&q=${encodeURIComponent(q)}`],
    wikipedia: ["Wikipedia", (q) => `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`],
    hadocs: ["Home Assistant Docs", (q) => `https://www.google.com/search?igu=1&q=${encodeURIComponent("site:home-assistant.io " + q)}`],
  };
  const SEARCH = (q, e) => (ENGINES[e] || ENGINES.google)[1](q);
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
  // Toolbar: [class, label, status-bar help, Material fallback icon].
  const BUTTONS = [
    ["back", "Back", "Opens the previous page.", "mdi:arrow-left-bold"],
    ["forward", "Forward", "Opens the next page.", "mdi:arrow-right-bold"],
    ["stop", "Stop", "Stops loading this page.", "mdi:close-thick"],
    ["refresh", "Refresh", "Reloads this page.", "mdi:refresh"],
    ["home", "Home", "Opens the Live Home Page.", "mdi:home"],
    null,
    ["autofill", "AutoFill", "Fills in forms on this page.", "mdi:pencil"],
    ["print", "Print", "Prints this page.", "mdi:printer"],
    ["mail", "Mail", "Sends this page’s address by email.", "mdi:email"],
  ];
  // Explorer bar tabs: id, label, rows inside the 375px tab-strip picture (for clicks).
  const TABS = [["fav", "Favorites", 24, 89], ["hist", "History", 89, 149], ["search", "Search", 149, 209], ["scrap", "Scrapbook", 209, 291], ["holder", "Page Holder", 291, 374]];

  // Gray bar: #f8 left column and top row, #e8 second column, #a8 right column and bottom row,
  // stripes from the second row (exactly as in the screenshots).
  const LN = (c, pos, size) => `linear-gradient(${c}, ${c}) ${pos} / ${size} no-repeat`;
  const STRIPES = "linear-gradient(#d8d8d8 0 1px, #c8c8c8 1px 2px, #e6e0e7 2px 3px)";
  const BAR = [LN("#a8a8a8", "0 100%", "100% 1px"), LN("#a8a8a8", "100% 0", "1px 100%"), LN("#f8f8f8", "0 0", "1px 100%"),
    LN("#e8e8e8", "1px 0", "1px 100%"), LN("#f8f8f8", "0 0", "100% 1px"), `${STRIPES} 0 1px / 100% 3px repeat-y`].join(", ");

  // ── IE5-style scroll bars (teal thumb with grip, gray track, arrows at the end) ─────────────
  // Measured from the user's screenshot: 15px bars (1px black edge + 14px), 14×14 arrow buttons
  // split by 1px black lines, thumb #52adc5 with #64d5ec / #4596ad edges and a 4-line grip.
  const px = (w, h, rects) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${rects.map(([x, y, rw, rh, c]) => `<rect x='${x}' y='${y}' width='${rw}' height='${rh}' fill='${c}'/>`).join("")}</svg>`)}")`;
  // Arrow glyphs (black, or gray when the bar is inactive), as rows/columns of pixels.
  const glyph = (dir, c) => {
    const r = [];
    if (dir === "up") [[6, 2], [5, 4], [4, 6], [3, 8]].forEach(([x, w], i) => r.push([x, 5 + i, w, 1, c]));
    if (dir === "dn") [[3, 8], [4, 6], [5, 4], [6, 2]].forEach(([x, w], i) => r.push([x, 5 + i, w, 1, c]));
    if (dir === "lf") [[8, 1], [7, 2], [6, 3], [5, 4], [5, 4], [6, 3], [7, 2], [8, 1]].forEach(([x, w], i) => r.push([x, 3 + i, w, 1, c]));
    if (dir === "rt") [[5, 1], [5, 2], [5, 3], [5, 4], [5, 4], [5, 3], [5, 2], [5, 1]].forEach(([x, w], i) => r.push([x, 3 + i, w, 1, c]));
    return px(14, 14, r);
  };
  // Teal shades for the thumb: [corner, highlight, fill, shadow, grip groove]. HELD is the same
  // thumb while it's being dragged (each shade one step darker, from the user's screenshot).
  const TEAL = ["#75f5f6", "#64d5ec", "#52adc5", "#4596ad", "#2e6676"];
  const TEAL_HELD = ["#64d5ec", "#52adc5", "#4596ad", "#2e6676", "#1f4756"];
  // Vertical-thumb grip (horizontal ridges) in the given shades.
  const gripV = ([k, hi, , , gr]) => px(8, 8, [0, 2, 4, 6].flatMap((y) => [[0, y, 1, 1, k], [1, y, 6, 1, hi], [1, y + 1, 7, 1, gr]]));
  // Horizontal-thumb grip (vertical ridges) in the given shades.
  const gripH = ([k, hi, , , gr]) => px(8, 8, [0, 2, 4, 6].flatMap((x) => [[x, 0, 1, 1, k], [x, 1, 1, 6, hi], [x + 1, 1, 1, 7, gr]]));
  // The thumb's face: corner pixel, highlight top/left, shadow bottom/right, fill.
  const thumb = ([k, hi, fill, lo]) => [LN(k, "0 0", "1px 1px"), LN(lo, "1px 100%", "calc(100% - 1px) 1px"), LN(lo, "100% 1px", "1px calc(100% - 1px)"),
    LN(hi, "0 0", "calc(100% - 1px) 1px"), LN(hi, "0 0", "1px calc(100% - 1px)"), fill].join(", ");
  const GRIP_V = gripV(TEAL), GRIP_H = gripH(TEAL), THUMB = thumb(TEAL);
  const BTN = (edge) => [LN("#d8d8d8", "100% 0", "1px 1px"), LN("#d8d8d8", "0 100%", "1px 1px"), LN(edge, "1px 100%", "calc(100% - 1px) 1px"), LN(edge, "100% 1px", "1px calc(100% - 1px)"),
    LN("#f8f8f8", "0 0", "calc(100% - 1px) 1px"), LN("#f8f8f8", "0 0", "1px calc(100% - 1px)"), "#d8d8d8"].join(", ");
  const BAR_CSS = `
    .ie-sb { position: absolute; display: none; box-sizing: border-box; z-index: 2; user-select: none; -webkit-user-select: none; touch-action: none; }
    .sv > .ie-sb.v, .sh > .ie-sb.h { display: flex; }
    .ie-sb.v { right: 0; top: 0; bottom: 0; width: 15px; border-left: 1px solid #000; flex-direction: column; }
    .sh > .ie-sb.v { bottom: 15px; }
    .ie-sb.h { left: 0; right: 0; bottom: 0; height: 15px; border-top: 1px solid #000; flex-direction: row; }
    .ie-sb .tr { flex: 1; position: relative; overflow: hidden; min-width: 0; min-height: 0; }
    .ie-sb.v .tr { background: ${LN("#707070", "0 0", "calc(100% - 1px) 1px")}, ${LN("#c8c8c8", "100% 0", "1px 100%")}, ${LN("#707070", "0 0", "1px 100%")},
      ${LN("#888888", "1px 1px", "calc(100% - 3px) 1px")}, ${LN("#888888", "1px 1px", "1px 100%")}, ${LN("#b8b8b8", "calc(100% - 1px) 1px", "1px 100%")}, #a8a8a8; }
    .ie-sb.h .tr { background: ${LN("#c8c8c8", "0 100%", "100% 1px")}, ${LN("#707070", "0 0", "100% 1px")}, ${LN("#707070", "0 0", "1px calc(100% - 1px)")},
      ${LN("#b8b8b8", "1px calc(100% - 1px)", "100% 1px")}, ${LN("#888888", "1px 1px", "100% 1px")}, ${LN("#888888", "1px 1px", "1px calc(100% - 3px)")}, #a8a8a8; }
    .ie-sb .th { position: absolute; background: ${THUMB}; }
    .ie-sb.v .th { left: 0; right: 0; box-shadow: 0 1px 0 #000, 0 -1px 0 #000; }
    .ie-sb.h .th { top: 0; bottom: 0; box-shadow: 1px 0 0 #000, -1px 0 0 #000; }
    .ie-sb .th::before { content: ""; position: absolute; width: 8px; height: 8px; }
    .ie-sb.v .th::before { left: 3px; top: calc(50% - 4px); background: ${GRIP_V}; }
    .ie-sb.h .th::before { top: 3px; left: calc(50% - 4px); background: ${GRIP_H}; }
    .ie-sb .th.small::before { display: none; }
    /* held (being dragged): the darker teal thumb from IE5 */
    .ie-sb .th.held { background: ${thumb(TEAL_HELD)}; }
    .ie-sb.v .th.held::before { background: ${gripV(TEAL_HELD)}; }
    .ie-sb.h .th.held::before { background: ${gripH(TEAL_HELD)}; }
    /* the recessed track's shading starts again just past the thumb */
    .ie-sb .th::after { content: ""; position: absolute; }
    .ie-sb.v .th::after { left: 0; right: 0; top: calc(100% + 1px); height: 2px; background: ${LN("#707070", "0 0", "calc(100% - 1px) 1px")}, ${LN("#888888", "1px 1px", "calc(100% - 3px) 1px")}, ${LN("#888888", "1px 1px", "1px 1px")}; }
    .ie-sb.h .th::after { top: 0; bottom: 0; left: calc(100% + 1px); width: 2px; background: ${LN("#707070", "0 0", "1px 100%")}, ${LN("#888888", "1px 1px", "1px calc(100% - 3px)")}; }
    .ie-sb .ar, .ie-sb .cn { flex: none; width: 14px; height: 14px; background: ${BTN("#b8b8b8")}; }
    .ie-sb.v .ar { border-top: 1px solid #000; } .ie-sb.h .ar, .ie-sb.h .cn { border-left: 1px solid #000; }
    .ie-sb .cn { display: none; background: ${BTN("#a8a8a8")}; } .sv > .ie-sb.h .cn { display: block; }
    .ie-sb .ar::after { content: ""; display: block; width: 14px; height: 14px; }
    .ie-sb .ar.up::after { background: ${glyph("up", "#000")}; } .ie-sb .ar.dn::after { background: ${glyph("dn", "#000")}; }
    .ie-sb .ar.lf::after { background: ${glyph("lf", "#000")}; } .ie-sb .ar.rt::after { background: ${glyph("rt", "#000")}; }
    .ie-sb.off .ar.up::after { background: ${glyph("up", "#888")}; } .ie-sb.off .ar.dn::after { background: ${glyph("dn", "#888")}; }
    .ie-sb.off .ar.lf::after { background: ${glyph("lf", "#888")}; } .ie-sb.off .ar.rt::after { background: ${glyph("rt", "#888")}; }
    .ie-sb .ar:active { filter: brightness(0.8); } .ie-sb.off .ar:active { filter: none; }
    .ie-sb.off .th { display: none; }
    .ie-sb.off .tr { background: #e8e8e8; } /* inactive: flat track, as in the screenshots */
  `;
  // Adds IE scroll bars to host (position: relative). m() returns {sh, ch, st, sw, cw, sl}
  // (scroll sizes/positions) or null when the page can't be read (another site: both bars are
  // then shown inactive); set({top, left}) scrolls. Returns {update, destroy}.
  function addBars(host, m, set, opts = {}) {
    const mk = (cls, inner) => { const d = document.createElement("div"); d.className = `ie-sb ${cls}`; d.innerHTML = inner; host.appendChild(d); return d; };
    const vb = mk("v", `<div class="tr"><div class="th"></div></div><div class="ar up"></div><div class="ar dn"></div>`);
    const hb = mk("h", `<div class="tr"><div class="th"></div></div><div class="ar lf"></div><div class="ar rt"></div><div class="cn"></div>`);
    let cur = null, timers = [];
    // Sizes and places both thumbs from the current scroll position.
    const update = () => {
      cur = m();
      const canV = !!cur && cur.sh > cur.ch + 1, canH = !!cur && cur.sw > cur.cw + 1;
      const needV = canV || !cur || !!opts.always, needH = canH || !cur || !!opts.always;
      host.classList.toggle("sv", needV); host.classList.toggle("sh", needH);
      vb.classList.toggle("off", !canV); hb.classList.toggle("off", !canH);
      if (!cur) return;
      const place = (bar, total, view, pos, vert) => {
        const tr = bar.querySelector(".tr"), th = bar.querySelector(".th");
        const len = vert ? tr.clientHeight : tr.clientWidth;
        if (total <= view || len <= 0) return;
        const size = Math.max(16, Math.round(len * view / total)), at = Math.round((len - size) * pos / (total - view));
        th.classList.toggle("small", size < 18);
        if (vert) { th.style.height = `${size - 1}px`; th.style.top = `${at}px`; } else { th.style.width = `${size - 1}px`; th.style.left = `${at}px`; }
        th._len = len; th._size = size;
      };
      if (canV) place(vb, cur.sh, cur.ch, cur.st, true);
      if (canH) place(hb, cur.sw, cur.cw, cur.sl, false);
    };
    // Thumb drag, track paging and arrow buttons (hold to repeat) for one bar.
    const wire = (bar, vert) => {
      const th = bar.querySelector(".th"), tr = bar.querySelector(".tr");
      const key = vert ? "top" : "left", posK = vert ? "st" : "sl", totK = vert ? "sh" : "sw", viewK = vert ? "ch" : "cw";
      const by = (d) => { if (!cur || bar.classList.contains("off")) return; set({ [key]: cur[posK] + d }); };
      th.addEventListener("pointerdown", (e) => {
        if (!cur) return; e.preventDefault(); e.stopPropagation(); th.setPointerCapture(e.pointerId);
        th.classList.add("held");
        const start = vert ? e.clientY : e.clientX, from = cur[posK], range = (th._len - th._size) || 1, span = cur[totK] - cur[viewK];
        const mv = (ev) => set({ [key]: from + ((vert ? ev.clientY : ev.clientX) - start) * span / range });
        const up = () => { th.classList.remove("held"); th.removeEventListener("pointermove", mv); th.removeEventListener("pointerup", up); th.removeEventListener("pointercancel", up); };
        th.addEventListener("pointermove", mv); th.addEventListener("pointerup", up); th.addEventListener("pointercancel", up);
      });
      const hold = (el, fn) => el.addEventListener("pointerdown", (e) => {
        if (!cur) return; e.preventDefault(); e.stopPropagation(); fn(e);
        const t1 = setTimeout(() => { const t2 = setInterval(() => fn(e), 50); timers.push(t2); }, 300); timers.push(t1);
        const stop = () => { timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); timers = []; window.removeEventListener("pointerup", stop, true); };
        window.addEventListener("pointerup", stop, true);
      });
      hold(tr, (e) => { if (e.target === th || th.contains(e.target)) return; const r = th.getBoundingClientRect(); const before = vert ? e.clientY < r.top : e.clientX < r.left; by((before ? -1 : 1) * Math.max(16, cur[viewK] - 16)); });
      bar.querySelectorAll(".ar").forEach((a) => hold(a, () => by(a.classList.contains("up") || a.classList.contains("lf") ? -16 : 16)));
      bar.addEventListener("wheel", (e) => { if (!cur) return; e.preventDefault(); set({ top: cur.st + e.deltaY, left: cur.sl + e.deltaX }); }, { passive: false });
    };
    wire(vb, true); wire(hb, false);
    return { update, destroy: () => { timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); vb.remove(); hb.remove(); host.classList.remove("sv", "sh"); } };
  }
  // Width of the browser's own scroll bars (0 for overlay scroll bars on Macs and phones).
  const nativeBarWidth = () => { const d = document.createElement("div"); d.style.cssText = "position:absolute;top:-999px;width:100px;height:100px;overflow:scroll"; document.body.appendChild(d); const w = d.offsetWidth - d.clientWidth; d.remove(); return w; };
  // Default window size: 420 × 720 on phones / narrow screens, 960 × 640 (3:2) on computers,
  // scaled down with the same shape when the screen is smaller.
  // True on phones and other small screens.
  const isPhone = () => window.innerWidth < 700 || !!(window.matchMedia && matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 768);
  const defaultSize = () => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const [bw, bh] = isPhone() ? [420, 720] : [960, 640];
    const k = Math.min(1, (vw - 16) / bw, (vh - 110) / bh);
    return { w: Math.round(bw * k), h: Math.round(bh * k) };
  };

  const STYLE = `
    /* z-index 0: everything inside (scroll bars too) stays under the window's size box, so the
       window can always be resized from its corner. */
    .ie { flex: 1; min-height: 0; display: flex; flex-direction: column; position: relative; z-index: 0; background: #e8e8e8; border: 1px solid #000;
      font: 9px ${G9}; line-height: 11px; color: #101010; -webkit-font-smoothing: none; font-smooth: never; }
    .ie img, .ie .px { image-rendering: pixelated; }
    /* Toolbar */
    .ie-tool { flex: none; height: 42px; box-sizing: border-box; display: flex; padding-left: 11px; position: relative; background: ${BAR}; }
    .ie-b { flex: none; width: 56px; height: 41px; position: relative; cursor: pointer; }
    .ie-b .ic { position: absolute; left: 0; top: 2px; width: 56px; height: 26px; background: center / 56px 26px no-repeat; }
    .ie-b .lb { position: absolute; left: 0; top: 27px; white-space: nowrap; font: 9px ${G9}; line-height: 11px; color: #101010; }
    .ie-b.off { cursor: default; } .ie-b.off .lb { color: #707070; }
    .ie-b:not(.off):hover .lb { color: #285f6e; }
    .ie-b .mn { position: absolute; top: 22px; width: 6px; height: 4px; background: ${art("ie-tb-menu")} 0 0 / 6px 4px no-repeat; display: none; }
    .ie-b.back .mn { left: 31px; } .ie-b.forward .mn { left: 33px; }
    .ie-b:not(.off):hover .mn { display: block; }
    ${TB.map((n) => `.ie-b.${n} .ic { background-image: ${art(`ie-tb-${n}-on`)}; } .ie-b.${n}.off .ic { background-image: ${art(`ie-tb-${n}-off`)}; } .ie-b.${n}:not(.off):hover .ic { background-image: ${art(`ie-tb-${n}-hover`)}; }`).join("\n    ")}
    .ie-b:not(.off):active .ic { filter: brightness(0.8); }
    .ie-sep { flex: none; width: 13px; position: relative; }
    .ie-sep::before { content: ""; position: absolute; left: 6px; top: 4px; width: 2px; height: 29px;
      background: linear-gradient(90deg, #377686 0 1px, #4596ad 1px 2px); -webkit-mask: linear-gradient(transparent 0 1px, #000 1px 2px, transparent 2px 3px) 0 0 / 2px 3px repeat-y;
      mask: linear-gradient(transparent 0 1px, #000 1px 2px, transparent 2px 3px) 0 0 / 2px 3px repeat-y; }
    .ie-throb { position: absolute; right: 3px; top: 3px; width: 36px; height: 36px; cursor: pointer; }
    .ie-throb .g { position: absolute; inset: 3px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #c8f0ff, #4fa9c9 55%, #1c5d74);
      box-shadow: inset -2px -3px 4px rgba(0,0,0,.25), 1px 1px 0 rgba(0,0,0,.2); overflow: hidden; }
    .ie-throb .g::before { content: ""; position: absolute; inset: 0; background:
      radial-gradient(ellipse 30% 20% at 30% 40%, #77b06c 60%, transparent 62%), radial-gradient(ellipse 22% 30% at 70% 65%, #77b06c 60%, transparent 62%); }
    .ie-throb .o { position: absolute; inset: 0; border-radius: 50%; }
    .ie-throb .o::after { content: ""; position: absolute; top: 0; left: 50%; width: 6px; height: 6px; margin-left: -3px; border-radius: 50%; background: #ffcc33; box-shadow: 0 0 3px #ffaa00; opacity: 0; }
    .ie.loading .ie-throb .o { animation: ieorb 0.9s linear infinite; } .ie.loading .ie-throb .o::after { opacity: 1; }
    @keyframes ieorb { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .ie.loading .ie-throb .o { animation: none; } }
    /* Address bar: 3 dark rows, 20px middle (label art, field, "go" art), 3 dark rows */
    .ie-addr { flex: none; height: 26px; position: relative;
      background: linear-gradient(#1f3f47 0 1px, #284f57 1px 2px, #2f5f66 2px 3px, #3d7f8a 3px 23px, #284f57 23px 24px, #1f3f47 24px 25px, #010808 25px 26px); }
    .ie-addr .lbl { position: absolute; left: 0; top: 3px; width: 68px; height: 20px; background: ${art("ie-addr-label")} 0 0 / 68px 20px no-repeat; cursor: default; }
    .ie-addr .go { position: absolute; right: 0; top: 3px; width: 49px; height: 20px; background: ${art("ie-addr-go")} 0 0 / 49px 20px no-repeat; cursor: pointer; }
    .ie-addr .box { position: absolute; left: 68px; right: 49px; top: 3px; height: 20px; box-sizing: border-box; border: 1px solid #000; background: #f8f8f8; }
    .ie-addr .box .at { position: absolute; left: 2px; top: 2px; width: 14px; height: 14px; background: ${art("ie-at-addr")} 0 0 / 14px 14px no-repeat; }
    .ie-addr input { position: absolute; left: 20px; right: 4px; top: 2px; height: 14px; border: 0; outline: none; padding: 0; margin: 0; background: transparent;
      font: 9px ${G9}; line-height: 14px; color: #000; user-select: text; -webkit-user-select: text; }
    /* Favorites bar */
    .ie-favs { flex: none; height: 24px; box-sizing: border-box; display: flex; position: relative; padding-left: 21px; overflow: hidden; white-space: nowrap; background: ${BAR}; }
    .ie-favs .fv { flex: none; height: 23px; display: flex; margin-right: 12px; cursor: pointer; position: relative; }
    .ie-favs .fv .at { width: 14px; height: 14px; margin-top: 5px; background: ${art("ie-at-bar")} 0 0 / 14px 14px no-repeat; }
    .ie-favs .fv .t { margin-left: 4px; padding-top: 7px; line-height: 11px; }
    /* Main area: Explorer panel + tab strip + page */
    .ie-main { flex: 1; min-height: 0; display: flex; position: relative; }
    .ie-panel { flex: none; width: 246px; display: none; position: relative; box-sizing: border-box; overflow: hidden; background:
      ${LN("#888888", "0 0", "100% 1px")}, ${LN("#888888", "0 100%", "100% 1px")}, ${LN("#888888", "100% 0", "1px 100%")}, ${LN("#f8f8f8", "0 1px", "100% 1px")}, #e8e8e8; }
    .ie.panel .ie-panel { display: block; }
    .ie.tab-holder .ie-panel { background: ${LN("#888888", "0 0", "100% 1px")}, ${LN("#888888", "0 100%", "100% 1px")}, ${LN("#f8f8f8", "0 1px", "100% 1px")}, #e8e8e8; }
    .ie-pbox { position: absolute; left: 7px; top: 7px; right: 8px; bottom: 7px; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #f8f8f8;
      display: flex; flex-direction: column; background: #e8e8e8; }
    .ie-ph { flex: none; height: 31px; box-sizing: border-box; display: flex; align-items: flex-start; gap: 5px; padding: 5px 0 0 5px; border-bottom: 1px solid #000;
      background: ${LN("#a8a8a8", "0 100%", "100% 1px")}, ${LN("#a8a8a8", "100% 0", "1px 100%")}, ${LN("#f8f8f8", "0 0", "1px 100%")}, ${LN("#f8f8f8", "0 0", "100% 1px")}, #d8d8d8; }
    .ie-ph .slbl { flex: none; width: 56px; height: 21px; margin-right: 11px; background: ${art("ie-scrapbook-label")} 0 0 / 56px 21px no-repeat; }
    .ie-pb { flex: none; height: 20px; box-sizing: border-box; position: relative; cursor: pointer; font: 9px ${G9}; line-height: 11px; color: #101010;
      border: 1px solid; border-color: #606060 #303030 #303030 #606060; background: ${LN("#888888", "0 100%", "100% 1px")}, ${LN("#888888", "100% 0", "1px 100%")}, ${LN("#f8f8f8", "0 0", "1px 100%")}, ${LN("#f8f8f8", "0 0", "100% 1px")}, #c8c8c8; }
    .ie-pb .tx { position: absolute; top: 4px; left: 0; white-space: nowrap; }
    .ie-pb.arrow::after { content: ""; position: absolute; right: 2px; top: 11px; width: 3px; height: 5px;
      background: linear-gradient(90deg, #000 0 1px, transparent 1px) 0 0 / 1px 5px no-repeat, linear-gradient(#000, #000) 1px 1px / 1px 3px no-repeat, linear-gradient(#000, #000) 2px 2px / 1px 1px no-repeat; }
    .ie-pb:active:not(.off) { background: #888; color: #fff; }
    .ie-pb.off { cursor: default; color: #707070; border-color: #a8a8a8 #989898 #989898 #a8a8a8; background: #d8d8d8; }
    .ie-pb.off::after { filter: opacity(0.45); }
    .ie-pl { flex: 1; min-height: 0; overflow: auto; scrollbar-width: thin; }
    .ie-pl.white { background: #f8f8f8; }
    .ie-row { height: 19px; box-sizing: border-box; border-bottom: 1px solid #f8f8f8; display: flex; align-items: flex-start; position: relative; cursor: pointer; white-space: nowrap; }
    .ie-row { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    .ie-row.dnd-src { opacity: 0.45; }
    .ie-row.dnd-b::before, .ie-row.dnd-a::after { content: ""; position: absolute; left: 18px; right: 4px; height: 2px; background: #000; z-index: 1; pointer-events: none; }
    .ie-row.dnd-b::before { top: -1px; } .ie-row.dnd-a::after { bottom: -2px; }
    .ie-row.dnd-in { background: var(--m3-menubar-highlight, #333399); } .ie-row.dnd-in .t { color: #fff; }
    .ie-dnd { position: absolute; z-index: 30; pointer-events: none; font: 9px/11px ${G9}; color: #000; background: rgba(255, 255, 255, 0.85); border: 1px dotted #000; padding: 1px 4px; white-space: nowrap; max-width: 200px; overflow: hidden; text-overflow: ellipsis; }
    .ie-row .dc { position: absolute; top: 6px; }
    .ie-row .dc.o { left: 28px; width: 12px; height: 7px; background: ${art("ie-disc-open")} 0 0 / 12px 7px no-repeat; }
    .ie-row .dc.c { left: 32px; top: 2px; width: 7px; height: 12px; background: ${art("ie-disc-closed")} 0 0 / 7px 12px no-repeat; }
    .ie-row .fd { position: absolute; top: 4px; width: 15px; height: 9px; background: ${art("ie-folder")} 0 0 / 15px 9px no-repeat; }
    .ie-row .at { position: absolute; top: 2px; width: 14px; height: 14px; background: ${art("ie-at-list")} 0 0 / 14px 14px no-repeat; }
    .ie-row .t { position: absolute; top: 4px; line-height: 11px; overflow: hidden; text-overflow: ellipsis; right: 6px; }
    .ie-row.sel .t { background: var(--m3-menubar-highlight, #333399); color: #fff; right: auto; max-width: calc(100% - 110px); padding: 0 2px; margin-left: -2px; }
    .ie-row .x { position: absolute; right: 4px; top: 5px; color: #888; display: none; } .ie-row.mine:hover .x { display: block; } .ie-row .x:hover { color: #c00; }
    .ie-empty { padding: 12px 10px; color: #707070; }
    .ie-doc { padding: 18px 20px; font: 12px/15px "Times New Roman", Times, serif; color: #000; -webkit-font-smoothing: auto; }
    .ie-doc p { margin: 0 0 12px; }
    .ie-doc input { width: 100%; box-sizing: border-box; font: 12px "Times New Roman", Times, serif; padding: 2px 3px; border: 1px solid #000; box-shadow: inset 1px 1px 0 #aaa; user-select: text; -webkit-user-select: text; }
    .ie-doc a { color: #0000ee; text-decoration: underline; cursor: pointer; }
    .ie-holdtxt { padding: 58px 16px 0 21px; font: 18px/20px Helvetica, Arial, sans-serif; color: #555; -webkit-font-smoothing: auto; }
    .ie-holdtxt b { font-weight: 400; font-size: 23px; }
    /* The held page's box stays in the panel (hidden when not shown) so the page isn't reloaded on
       every redraw; order: 1 keeps it under the header. */
    .ie-hold { flex: 1; min-height: 0; position: relative; background: #fff; display: none; order: 1; }
    .ie-pbox.holding .ie-hold { display: block; }
    .ie-links .note { color: #555; white-space: normal; }
    /* Tab strip (22px; the picture is 23px wide when the panel is open so it covers the panel's
       right edge where the chosen tab joins it) */
    .ie-tabs { flex: none; width: 22px; touch-action: manipulation; position: relative; box-sizing: border-box; border-right: 1px solid #000;
      background: ${LN("#888888", "0 0", "100% 1px")}, ${LN("#a8a8a8", "100% 0", "1px 100%")}, ${LN("#f8f8f8", "0 0", "1px 100%")}, ${LN("#e8e8e8", "1px 0", "1px 100%")}, ${STRIPES} 0 1px / 100% 3px repeat-y; }
    .ie.tab-holder.panel .ie-tabs { background: ${LN("#888888", "0 0", "100% 1px")}, ${LN("#a8a8a8", "100% 0", "1px 100%")}, #e8e8e8; }
    .ie-tabs .pic { position: absolute; left: 0; top: 0; width: 22px; height: 375px; background: ${art("ie-tabs-closed")} 0 0 / 22px 375px no-repeat; pointer-events: none; }
    .ie.panel .ie-tabs .pic { left: -1px; width: 23px; background-size: 23px 375px; }
    ${TABS.map(([id]) => `.ie.panel.tab-${id} .ie-tabs .pic { background-image: ${art(`ie-tabs-${id}`)}; }`).join("\n    ")}
    .ie-tabs .hit { position: absolute; left: 0; right: 0; cursor: pointer; }
    /* Explorer bar resize handle: the strip between the panel's box and its right edge */
    .ie-rsz { position: absolute; right: 0; top: 0; bottom: 0; width: 8px; cursor: ew-resize; z-index: 3; touch-action: none; }
    .w.dragging .ie-hold iframe { pointer-events: none; }
    /* Page Holder: Links list (Times, blue / purple once opened) */
    .ie-links { padding: 8px 8px 10px; font: 13px/17px "Times New Roman", Times, serif; -webkit-font-smoothing: auto; }
    .ie-links a { display: block; color: #0000ee; text-decoration: underline; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ie-links a.seen { color: #8b21aa; }
    /* Collapsed view (the ◀||| button): no toolbar, address bar, favorites bar or status bar; the
       tab strip gets Back / Forward / Stop / Refresh and the |||▶ button, and the globe at the bottom. */
    .ie.collapsed .ie-tool, .ie.collapsed .ie-addr, .ie.collapsed .ie-favs, .ie.collapsed .ie-status { display: none; }
    .ie.collapsed .ie-view { border-top: 0; border-bottom: 0; }
    .ie.collapsed .ie-tabs { background: ${LN("#a8a8a8", "100% 0", "1px 100%")}, ${LN("#f8f8f8", "0 0", "1px 100%")}, ${LN("#e8e8e8", "1px 0", "1px 100%")}, ${STRIPES} 0 0 / 100% 3px repeat-y; }
    .ie.collapsed.tab-holder.panel .ie-tabs { background: ${LN("#a8a8a8", "100% 0", "1px 100%")}, #e8e8e8; }
    .ie.collapsed .ie-tabs .pic, .ie.collapsed .ie-tabs .txt, .ie.collapsed .ie-tabs .hit[data-p] { margin-top: 92px; }
    .ie-tabs .ctop, .ie-tabs .cn, .ie-tabs .cgl { display: none; position: absolute; pointer-events: none; }
    .ie.collapsed .ie-tabs .ctop, .ie.collapsed .ie-tabs .cn, .ie.collapsed .ie-tabs .cgl { display: block; }
    .ie-tabs .ctop { left: 0; top: 0; width: 22px; height: 117px; background: ${art("ie-cstrip-top")} 0 0 / 22px 117px no-repeat; }
    .ie-tabs .cn { left: 2px; width: 18px; height: 23px; background: center / 18px 23px no-repeat; }
    ${["back", "forward", "stop", "refresh"].map((n, i) => `.ie-tabs .cn.${n} { top: ${23 * i}px; background-image: ${art(`ie-cs-${n}-on`)}; } .ie-tabs .cn.${n}.off { background-image: ${art(`ie-cs-${n}-off`)}; }`).join("\n    ")}
    .ie-tabs .cgl { left: 3px; bottom: 4px; width: 12px; height: 12px; background: ${art("ie-globe")} 0 0 / 12px 12px no-repeat; }
    .ie-tabs .hit.nav, .ie-tabs .hit.ex { display: none; } .ie.collapsed .ie-tabs .hit.nav, .ie.collapsed .ie-tabs .hit.ex { display: block; }
    .ie.collapsed .ie-tabs .hit.tg { display: none; }
    .ie.collapsed .ie-tabs .hit.nav:active + .cn { filter: brightness(0.8); }
    .ie.noart.collapsed .ie-tabs .ctop { background: none; } .ie.noart .ie-tabs .cn { background: none !important; text-align: center; font: 12px/23px sans-serif; color: #2f7db5; }
    .ie.noart .ie-tabs .cn.off { color: #a9c3d6; }
    .ie.noart .ie-tabs .cn.back::after { content: "◀"; } .ie.noart .ie-tabs .cn.forward::after { content: "▶"; } .ie.noart .ie-tabs .cn.stop::after { content: "✕"; } .ie.noart .ie-tabs .cn.refresh::after { content: "↻"; }
    /* List windows (Page Holder Favorites, Favorites), from the user's screenshot: Name / Address
       header cells, 19px rows, selected name white on black, IE scroll bars. */
    .ie-lw { flex: 1; overflow: hidden; }
    .ie-lw .hd { flex: none; height: 20px; display: flex; position: relative; z-index: 1; }
    .ie-lw .hc { flex: none; height: 20px; box-sizing: border-box; position: relative; overflow: hidden; white-space: nowrap;
      background: ${LN("#303030", "0 100%", "100% 1px")}, ${LN("#888888", "0 calc(100% - 1px)", "100% 1px")}, ${LN("#606060", "0 0", "1px 100%")}, ${LN("#303030", "100% 0", "1px 100%")},
        ${LN("#888888", "calc(100% - 1px) 0", "1px 100%")}, ${LN("#f8f8f8", "1px 0", "1px 100%")}, ${LN("#f8f8f8", "0 0", "100% 1px")}, #c8c8c8; }
    .ie-lw .hc .tx { position: absolute; top: 5px; line-height: 11px; }
    .ie-lw .hc.ic { width: 20px; } .ie-lw .hc.ic i { position: absolute; left: 1px; top: 1px; width: 17px; height: 17px; background: ${art("ie-lw-head")} 0 0 / 17px 17px no-repeat; }
    .ie-lw .hc.nm { width: 244px; } .ie-lw .hc.ad { flex: 1; min-width: 274px; }
    .ie-lw .bd { flex: 1; min-height: 0; position: relative; }
    .ie-lw .bd > .ie-pl { position: absolute; inset: 0; overflow: auto; scrollbar-width: none; background: #e8e8e8; }
    .ie-lw .bd > .ie-pl::-webkit-scrollbar { display: none; }
    .ie-lw .bd.sv > .ie-pl { right: 15px; } .ie-lw .bd.sh > .ie-pl { bottom: 15px; }
    .ie-lw .lr { height: 19px; box-sizing: border-box; border-bottom: 1px solid #f8f8f8; position: relative; min-width: 538px; white-space: nowrap; cursor: default; }
    .ie-lw .lr .i { position: absolute; left: 48px; top: 1px; width: 15px; height: 15px; background: ${art("ie-lw-item")} 0 0 / 15px 15px no-repeat; }
    .ie-lw .lr .i.at { left: 49px; top: 2px; width: 14px; height: 14px; background-image: ${art("ie-at-list")}; background-size: 14px 14px; }
    .ie-lw .lr .i.fd { left: 48px; top: 4px; width: 15px; height: 9px; background-image: ${art("ie-folder")}; background-size: 15px 9px; }
    .ie-lw .lr .n { position: absolute; left: 68px; top: 3px; height: 12px; line-height: 12px; max-width: 192px; overflow: hidden; text-overflow: ellipsis; }
    .ie-lw .lr.sel .n { background: #000; color: #fff; }
    .ie-lw .lr .a { position: absolute; left: 275px; top: 3px; line-height: 12px; }
    .ie.noart .ie-lw .lr .i, .ie.noart .ie-lw .hc.ic i { background: none; }
    .ie-tabs .txt { display: none; }
    .ie-view { flex: 1; min-width: 0; position: relative; background: #fff; border-top: 1px solid #000; border-bottom: 1px solid #000; }
    /* The page sits in a clip box; another site's own scroll bars (width --xs) are pushed outside it
       so only the IE bars show. --vr / --hb make room for the IE bars when they are shown. */
    .ie-pg { position: absolute; left: 0; top: 0; right: 0; bottom: 0; overflow: hidden; }
    .sv > .ie-pg, .sv > .ie-pl { right: 15px; } .sh > .ie-pg, .sh > .ie-pl { bottom: 15px; }
    .ie-pg iframe { position: absolute; left: 0; top: 0; width: calc(100% + var(--xs, 0px)); height: calc(100% + var(--xs, 0px)); border: 0; background: #fff; }
    .ie-plw { flex: 1; min-height: 0; position: relative; }
    .ie-plw > .ie-pl { position: absolute; left: 0; top: 0; right: 0; bottom: 0; scrollbar-width: none; }
    .ie-plw > .ie-pl::-webkit-scrollbar { display: none; }
    .ie-plw.sv > .ie-pl { right: 15px; } .ie-plw.sh > .ie-pl { bottom: 15px; }
    .ie-favs .chev { position: absolute; right: 10px; top: 7px; width: 13px; height: 9px; background: ${art("ie-chevron")} 0 0 / 13px 9px no-repeat; cursor: pointer; display: none; }
    .ie-favs .chev::before { content: ""; position: absolute; inset: -5px -4px; }
    .ie-favs.more .chev { display: block; }
    .ie.noart .ie-favs .chev { background: none; font: bold 11px ${G9}; line-height: 9px; } .ie.noart .ie-favs .chev::after { content: "»"; }
    .ie.narrow .ie-throb { display: none; }
${BAR_CSS}
    .w.dragging .ie-view iframe, .w.dragging .ie-hold iframe { pointer-events: none; }
    /* Status bar: 13 striped rows + #a8 row; the stripes carry on from the tab strip (--ie-sp) */
    .ie-status { flex: none; height: 14px; box-sizing: border-box; margin-right: 14px; position: relative; border-right: 1px solid #000; white-space: nowrap; overflow: hidden;
      background: ${LN("#a8a8a8", "0 100%", "100% 1px")}, ${LN("#a8a8a8", "100% 0", "1px 100%")}, ${LN("#f8f8f8", "0 0", "1px 100%")}, ${LN("#e8e8e8", "1px 0", "1px 100%")},
        ${STRIPES} 0 var(--ie-sp, -2px) / 100% 3px repeat-y; }
    .ie-status .gl { position: absolute; left: 22px; top: 1px; width: 12px; height: 12px; background: ${art("ie-globe")} 0 0 / 12px 12px no-repeat; }
    .ie-status .st { position: absolute; left: 39px; right: 4px; top: 2px; line-height: 11px; overflow: hidden; text-overflow: ellipsis; }
    /* Pop-up menus (Organize, Customize, Favorites), measured from the screenshots: 1px black
       edge, #f8 top/left and #989898 bottom/right bevel (corners #d8), #d8 face, 1px #202020 shadow
       starting 2px in; 12px items (Geneva 9, text 16px in); 6px dividers (#888 line over #f8). */
    .ie-menu { position: absolute; z-index: 6; box-sizing: border-box; width: max-content; border: 1px solid #000; padding: 0; font: 9px ${G9}; color: #101010;
      background: ${LN("#f8f8f8", "0 0", "calc(100% - 1px) 1px")}, ${LN("#f8f8f8", "0 0", "1px calc(100% - 1px)")}, ${LN("#989898", "1px 100%", "calc(100% - 1px) 1px")},
        ${LN("#989898", "100% 1px", "1px calc(100% - 1px)")}, #d8d8d8; }
    .ie-menu::before { content: ""; position: absolute; right: -2px; top: 1px; bottom: -2px; width: 1px; background: #202020; }
    .ie-menu::after { content: ""; position: absolute; left: 1px; right: -2px; bottom: -2px; height: 1px; background: #202020; }
    .ie-menu div { height: 12px; box-sizing: border-box; padding: 1px 11px 0 16px; line-height: 11px; white-space: nowrap; cursor: default; position: relative; }
    .ie-menu div.on::before { content: "✓"; position: absolute; left: 4px; }
    .ie-menu div.off { color: #707070; }
    .ie-menu div:not(.off):hover { background: var(--m3-menubar-highlight, #333399); color: #fff; }
    .ie-menu .sep { display: block; height: 6px; background: linear-gradient(transparent 0 2px, #888 2px 3px, #f8f8f8 3px 4px, transparent 4px); }
    /* A panel button while its menu is open: pressed in (dark gray, white text) */
    .ie-pb.down { color: #f8f8f8; border-color: #101010 #101010 #404040 #101010;
      background: ${LN("#505050", "0 0", "100% 1px")}, ${LN("#505050", "0 0", "1px 100%")}, ${LN("#a8a8a8", "0 100%", "100% 1px")}, #888888; }
    /* Dividers in Favorites / Scrapbook */
    .ie-row.div .ln { position: absolute; right: 8px; top: 8px; height: 2px; background: linear-gradient(#888 0 1px, #f8f8f8 1px 2px); }
    .ie-row.sel.div .ln { background: var(--m3-menubar-highlight, #333399); }
    .ie-lw { border: 0; }
    /* Without the private pictures: Material icons and text labels */
    .ie.noart .ie-b .ic { background: none !important; display: flex; justify-content: center; align-items: center; --mdc-icon-size: 22px; color: #2f7db5; }
    .ie.noart .ie-b.off .ic { color: #a9c3d6; } .ie.noart .ie-b .mn { display: none !important; }
    .ie.noart .ie-addr { background: linear-gradient(#1f3f47 0 1px, #284f57 1px 2px, #2f5f66 2px 3px, #3d8794 3px 13px, #2f6f7a 13px 23px, #284f57 23px 24px, #1f3f47 24px 25px, #010808 25px 26px); }
    .ie.noart .ie-addr .lbl, .ie.noart .ie-addr .go { background: none; color: #fff; font: 9px ${G9}; line-height: 20px; text-align: center; }
    .ie.noart .ie-addr .lbl::after { content: "Address:"; } .ie.noart .ie-addr .go::after { content: "› go"; }
    .ie.noart .at, .ie.noart .ie-status .gl { background: none !important; border: 1px solid #777; border-radius: 50%; box-sizing: border-box; width: 12px !important; height: 12px !important; }
    .ie.noart .ie-row .dc, .ie.noart .ie-row .fd { background: none; }
    .ie.noart .ie-row .dc.o::after { content: "▾"; } .ie.noart .ie-row .dc.c::after { content: "▸"; }
    .ie.noart .ie-ph .slbl { background: none; color: #357686; font: bold 9px ${G9}; line-height: 10px; } .ie.noart .ie-ph .slbl::after { content: "Internet Scrapbook"; }
    .ie.noart .ie-tabs .pic { display: none; }
    .ie.noart .ie-tabs .txt { display: block; position: absolute; left: 0; right: 0; writing-mode: vertical-rl; font: bold 9px ${G9}; line-height: 20px; text-align: center; color: #333; }
    .ie.noart .ie-tabs .txt.on { color: #357686; background: #e8e8e8; }
  `;

  // Built-in start page ("Live Home Page"), drawn locally — no network needed. Fixed 640px wide on
  // computers; fits the screen on phones (isPhone).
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
      .pg { ${isPhone() ? "max-width: 640px" : "width: 640px"}; margin: 14px auto; padding: 0 12px; } /* computers: fixed width like a 1999 page (narrow windows scroll sideways); phones: fits the screen */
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
      ${isPhone() ? "h1 { font-size: 32px; } .hero { gap: 12px; } .tower { width: 64px; height: 100px; } .tower::after { left: 28px; top: 60px; } .news { flex-direction: column; }" : ""}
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

  let hasArt = true; // set by setup() after checking the private pictures
  // History tab: kept in localStorage (this browser) until you press Clear in the History tab.
  const HKEY = "m3-ie-history", HMODE = "m3-ie-histmode";
  // Last page + Back / Forward list, in memory only: switching views keeps it, reloading the page
  // (or closing the window yourself) starts again on the Live Home Page.
  let resume = null;
  // The page held in Page Holder, in memory only — reset with the last page (reload / closing yourself).
  let heldPage = "";
  let memHist = [];
  // Reads the History list ([{url,title,t,sid}], newest first).
  const histLoad = () => { try { const v = JSON.parse(localStorage.getItem(HKEY)); return Array.isArray(v) ? v : memHist; } catch (e) { return memHist; } };
  // Saves the History list (an empty list removes the key).
  const histSave = (h) => { memHist = h; try { if (h.length) localStorage.setItem(HKEY, JSON.stringify(h)); else localStorage.removeItem(HKEY); } catch (e) { /* memory copy kept */ } };
  // True unless History ▸ Never Remember is chosen.
  const histOn = () => { try { return localStorage.getItem(HMODE) !== "never"; } catch (e) { return true; } };
  // Sets History ▸ Remember History (true) / Never Remember (false).
  const histSetOn = (on) => { try { if (on) localStorage.removeItem(HMODE); else localStorage.setItem(HMODE, "never"); } catch (e) { /* ignore */ } };

  // The Internet Explorer window: toolbar, address bar, favorites bar, Explorer bar, status bar.
  function browser(from) {
    const sz = defaultSize();
    F().window({
      key: KEY, title: "Internet Explorer", os9: 15, w: sz.w, h: sz.h, minW: 300,
      build(c, win) {
        c.innerHTML = `<div class="ie${hasArt ? "" : " noart"}">
          <div class="ie-tool">${BUTTONS.map((b) => b ? `<span class="ie-b ${b[0]}" data-help="${esc(b[2])}" data-i="${b[3]}"><span class="ic"></span><span class="mn"></span><span class="lb">${b[1]}</span></span>` : `<span class="ie-sep"></span>`).join("")}
            <span class="ie-throb" data-help="Opens this page in a new browser tab."><span class="g"></span><span class="o"></span></span></div>
          <div class="ie-addr"><span class="lbl"></span><span class="box"><span class="at"></span><input spellcheck="false" autocomplete="off" aria-label="Address"></span><span class="go" data-help="Opens the address you typed."></span></div>
          <div class="ie-favs"></div>
          <div class="ie-main"><div class="ie-panel"><div class="ie-pbox"></div><span class="ie-rsz" title="Drag to resize"></span></div>
            <div class="ie-tabs"><span class="pic"></span>${TABS.map(([id, t, y0, y1]) => `<span class="txt" data-t="${id}" style="top:${y0}px;height:${y1 - y0}px">${t}</span><span class="hit" data-p="${id}" style="top:${y0}px;height:${y1 - y0}px" title="${t}"></span>`).join("")}<span class="hit tg" style="top:0;height:24px" title="Collapse the window (hide the toolbar and address bar)"></span>
              <span class="ctop"></span>${["back", "forward", "stop", "refresh"].map((n, i) => `<span class="hit nav" data-n="${n}" style="top:${23 * i}px;height:23px" title="${n[0].toUpperCase() + n.slice(1)}"></span><span class="cn ${n}"></span>`).join("")}<span class="hit ex" style="top:92px;height:24px" title="Show the toolbar and address bar"></span><span class="cgl"></span></div>
            <div class="ie-view"></div></div>
          <div class="ie-status"><i class="gl"></i><span class="st">Internet zone</span></div>
        </div>`;
        const ie = c.querySelector(".ie"), view = c.querySelector(".ie-view"), addr = c.querySelector(".ie-addr input"), status = c.querySelector(".ie-status .st");
        const main = c.querySelector(".ie-main"), pbox = c.querySelector(".ie-pbox");
        if (!hasArt) c.querySelectorAll(".ie-b").forEach((b) => b.querySelector(".ic").appendChild(icon(b.dataset.i)));
        // Centers each toolbar label the way IE does (half a pixel to the right, then 1px more).
        // (Print and Mail sit 1px further left in the screenshots.)
        const NUDGE = { print: -1, mail: -1 };
        const placeLabels = () => c.querySelectorAll(".ie-b").forEach((b) => { const l = b.querySelector(".lb"); l.style.left = `${Math.ceil((56 - l.offsetWidth) / 2) + 1 + (NUDGE[b.classList[1]] || 0)}px`; });
        placeLabels(); if (document.fonts) document.fonts.ready.then(() => { placeLabels(); placeBtns(); });
        const btn = (cls) => c.querySelector(`.ie-b.${cls}`);
        const frame = document.createElement("iframe");
        frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
        frame.setAttribute("allow", "fullscreen");
        const SBW = nativeBarWidth();
        // Puts an iframe in host (position: relative) with IE scroll bars: live for pages this window
        // can read (Live Home Page, Home Assistant pages); inactive for other sites, which still scroll
        // with the wheel, trackpad or touch. Returns {hook (call on each page load), destroy}.
        const framedBars = (host, fr) => {
          const pg = document.createElement("div"); pg.className = "ie-pg"; pg.appendChild(fr); host.appendChild(pg);
          let fdoc = null, fro = null;
          const bars = addBars(host, () => {
            if (!fdoc) return null;
            const se = fdoc.scrollingElement || fdoc.documentElement; if (!se) return null;
            return { sh: se.scrollHeight, ch: se.clientHeight, st: se.scrollTop, sw: se.scrollWidth, cw: se.clientWidth, sl: se.scrollLeft };
          }, ({ top, left }) => { try { const se = fdoc.scrollingElement || fdoc.documentElement; fr.contentWindow.scrollTo(left == null ? se.scrollLeft : left, top == null ? se.scrollTop : top); } catch (e) { /* page gone */ } });
          const hro = new ResizeObserver(bars.update); hro.observe(host);
          // Hooks the bars up to a newly loaded page (or marks them inactive for another site).
          const hook = () => {
            if (fro) { fro.disconnect(); fro = null; }
            fdoc = null;
            try { const d = fr.contentDocument; if (d && d.documentElement) fdoc = d; } catch (e) { fdoc = null; }
            host.style.setProperty("--xs", fdoc ? "0px" : `${SBW}px`);
            if (fdoc) {
              const st = fdoc.createElement("style");
              st.textContent = "html { scrollbar-width: none; } html::-webkit-scrollbar, body::-webkit-scrollbar { display: none; }";
              (fdoc.head || fdoc.documentElement).appendChild(st);
              fr.contentWindow.addEventListener("scroll", bars.update, { passive: true });
              fr.contentWindow.addEventListener("resize", bars.update);
              fro = new ResizeObserver(bars.update); fro.observe(fdoc.documentElement); if (fdoc.body) fro.observe(fdoc.body);
            }
            bars.update();
          };
          return { hook, update: bars.update, destroy: () => { if (fro) fro.disconnect(); hro.disconnect(); bars.destroy(); } };
        };
        const pageFB = framedBars(view, frame);
        const hookBars = pageFB.hook;

        // Keeps the status bar's stripes in step with the tab strip above it.
        const ro = new ResizeObserver(() => { const h = Math.round(main.getBoundingClientRect().height); ie.style.setProperty("--ie-sp", `${-((h - 1) % 3)}px`); });
        ro.observe(main);
        // Narrow windows (phones) drop the globe so it doesn't cover the toolbar buttons.
        const nro = new ResizeObserver(() => { ie.classList.toggle("narrow", ie.clientWidth < 560); if (typeof fitFavs === "function") fitFavs(); });
        nro.observe(ie);

        let hist = [], idx = -1, loading = false, timer = null, zone = "Internet zone", hover = false;
        const SID = Date.now().toString(36); // this window's History session
        const cur = () => hist[idx] || HOME;
        // Saves where the window is (pages + Back/Forward position) so it reopens there.
        const saveResume = () => { resume = { hist: hist.slice(), idx }; };
        const sameOrigin = (u) => u === HOME || u.startsWith("/") || u.startsWith(location.origin);
        const setStatus = (t) => { status.textContent = t; };
        const setLoading = (v) => {
          loading = v; ie.classList.toggle("loading", v); clearTimeout(timer);
          if (v) timer = setTimeout(() => { setLoading(false); if (!hover) setStatus(zone); }, 25000);
          update();
        };
        const update = () => {
          btn("back").classList.toggle("off", idx <= 0);
          btn("forward").classList.toggle("off", idx >= hist.length - 1);
          btn("stop").classList.toggle("off", !loading);
          btn("autofill").classList.add("off");
          btn("print").classList.toggle("off", !sameOrigin(cur()));
          // The collapsed view's tab-strip buttons follow the toolbar.
          ["back", "forward", "stop", "refresh"].forEach((n) => { const cn = c.querySelector(`.ie-tabs .cn.${n}`); if (cn) cn.classList.toggle("off", btn(n).classList.contains("off")); });
        };
        const setTitle = (t) => { const tt = win.el.querySelector(".tt"); if (tt) tt.textContent = t || "Internet Explorer"; };
        const engine = () => load("m3-ie-engine", "google");
        const normalize = (u) => {
          u = String(u || "").trim();
          if (!u) return null;
          if (u === HOME || u === "about:home") return HOME;
          if (u.startsWith("/")) return u;
          if (/^https?:\/\//i.test(u)) return u;
          if (/^[a-z]+:/i.test(u)) return null; // no javascript:, file:, etc.
          if (/\s/.test(u) || !/\.[a-z]{2,}(\/|$|:|\?)/i.test(u)) return SEARCH(u, engine());
          return `http://${u}`;
        };
        // Adds a page to History (this window's session; a repeat visit moves it to the top).
        const remember = (u, t) => {
          if (u === HOME || !histOn()) return;
          histSave([{ url: u, title: t || u, t: Date.now(), sid: SID }, ...histLoad().filter((x) => !(x.url === u && x.sid === SID))].slice(0, 500));
          if (panelTab === "hist") drawPanel();
        };
        const hostOf = (u) => { try { return new URL(u, location.href).host; } catch (e) { return u; } };
        const full = (u) => (u === HOME ? "about:home" : u.startsWith("/") ? location.origin + u : u);
        // Loads a page into an iframe (main window or Page Holder), sandboxing other sites.
        const loadInto = (fr, u) => {
          if (u === HOME) { fr.removeAttribute("sandbox"); fr.removeAttribute("src"); fr.srcdoc = homeHtml(); return; }
          fr.removeAttribute("srcdoc");
          if (sameOrigin(u)) fr.removeAttribute("sandbox");
          else fr.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox");
          fr.src = u;
        };
        const show = (u) => {
          addr.value = full(u);
          if (u !== HOME && BLOCKED.test(hostOf(u))) {
            frame.removeAttribute("sandbox"); frame.removeAttribute("src");
            frame.srcdoc = `<!doctype html><body style="font:14px Georgia,serif;padding:24px"><h2 style="font-weight:normal">This page can't be shown here.</h2>
              <p>${esc(hostOf(u))} doesn't allow itself to be shown inside another page, so it opened in a new browser tab.</p></body>`;
            window.open(u, "_blank", "noopener");
            setTitle(hostOf(u)); setStatus(`Opened ${hostOf(u)} in a new tab`); setLoading(false); return;
          }
          setLoading(true);
          zone = sameOrigin(u) ? "Local intranet zone" : "Internet zone";
          setStatus(u === HOME ? "Opening Live Home Page…" : `Contacting “${hostOf(u)}”…`);
          loadInto(frame, u); saveResume();
        };
        const go = (raw, push = true) => {
          const u = normalize(raw);
          if (!u) { setStatus("That address can't be opened here."); return; }
          if (push) { hist = hist.slice(0, idx + 1); if (hist[idx] !== u) { hist.push(u); idx = hist.length - 1; } }
          show(u);
        };
        // Links and the search box on the Live Home Page navigate the main window.
        const hookHome = (doc) => {
          doc.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("a[href]"); if (a) { e.preventDefault(); go(a.getAttribute("href")); } });
          doc.addEventListener("mouseover", (e) => { const a = e.target.closest && e.target.closest("a[href]"); setStatus(a ? `Link: ${full(a.getAttribute("href"))}` : zone); });
          const f = doc.getElementById("s"); if (f) f.addEventListener("submit", (e) => { e.preventDefault(); const q = f.q.value.trim(); if (q) go(SEARCH(q, engine())); });
        };
        frame.addEventListener("load", () => {
          if (!frame.getAttribute("src") && !frame.getAttribute("srcdoc")) return;
          setLoading(false); hookBars();
          let title = null, doc = null;
          try { doc = frame.contentDocument; title = doc && doc.title; } catch (e) { doc = null; }
          if (doc && cur() === HOME) hookHome(doc);
          if (doc && sameOrigin(cur()) && cur() !== HOME) {
            try { const href = frame.contentWindow.location.href, rel = href.replace(location.origin, ""); if (rel !== cur() && href !== cur()) { hist[idx] = rel; addr.value = href; saveResume(); } } catch (e) { /* ignore */ }
          }
          const t = title || (cur() === HOME ? "Home Assistant Today" : hostOf(cur()));
          setTitle(t); if (!hover) setStatus(zone); remember(cur(), t);
          if (panelTab === "holder" && holderLinks) drawPanel(); // Links follows the main page
        });

        // Toolbar
        const on = (cls, fn) => btn(cls).addEventListener("click", () => { if (!btn(cls).classList.contains("off")) fn(); });
        on("back", () => { idx--; show(hist[idx]); });
        on("forward", () => { idx++; show(hist[idx]); });
        on("stop", () => { try { frame.contentWindow.stop(); } catch (e) { /* not allowed for other sites */ } setLoading(false); setStatus("Stopped"); });
        on("refresh", () => show(cur()));
        on("home", () => go(HOME));
        on("print", () => { try { frame.contentWindow.print(); } catch (e) { /* ignore */ } });
        on("mail", () => { window.open(`mailto:?subject=${encodeURIComponent(win.el.querySelector(".tt").textContent)}&body=${encodeURIComponent(full(cur()))}`, "_blank"); });
        c.querySelector(".ie-throb").addEventListener("click", () => { const u = cur(); window.open(u === HOME ? location.href : full(u), "_blank", "noopener"); });
        // Status-bar help while the pointer rests on a button (as IE does).
        const help = (el, text) => {
          el.addEventListener("mouseenter", () => { hover = true; setStatus(typeof text === "function" ? text() : text); });
          el.addEventListener("mouseleave", () => { hover = false; setStatus(loading ? status.textContent : zone); });
        };
        c.querySelectorAll("[data-help]").forEach((el) => help(el, el.dataset.help));
        // Address bar
        const goAddr = () => { go(addr.value); addr.blur(); };
        addr.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); goAddr(); } });
        addr.addEventListener("focus", () => addr.select());
        addr.addEventListener("pointerdown", (e) => e.stopPropagation());
        c.querySelector(".ie-addr .go").addEventListener("click", goAddr);
        // Favorites bar ("Toolbar Favorites": the built-in favorites plus yours)
        const favBar = c.querySelector(".ie-favs");
        const allFavs = () => [...FAVS.map(([title, url]) => ({ title, url })), ...load("m3-ie-favs", []).map((f) => ({ ...f, mine: true }))];
        const drawFavBar = () => {
          favBar.textContent = "";
          for (const f of allFavs()) {
            const s = document.createElement("span"); s.className = "fv"; s.innerHTML = `<span class="at"></span><span class="t"></span>`; s.querySelector(".t").textContent = f.title;
            s.addEventListener("click", () => go(f.url)); help(s, `Link: ${full(f.url)}`); s._fav = f; favBar.appendChild(s);
          }
          const ch = document.createElement("span"); ch.className = "chev"; ch.title = "More favorites";
          ch.addEventListener("click", (e) => { e.stopPropagation(); const hidden = [...favBar.querySelectorAll(".fv")].filter((x) => x.style.visibility === "hidden"); popMenu(ch, hidden.map((x) => [x._fav.title, () => go(x._fav.url)])); });
          favBar.appendChild(ch);
          fitFavs();
        };
        // Hides favorites that don't fit whole and shows the » button for them (as IE does).
        function fitFavs() {
          const items = [...favBar.querySelectorAll(".fv")]; if (!items.length) return;
          items.forEach((x) => { x.style.visibility = ""; });
          const limit = favBar.clientWidth - 28;
          let more = false;
          for (const x of items) { if (x.offsetLeft + x.offsetWidth - 12 > limit) { x.style.visibility = "hidden"; more = true; } }
          favBar.classList.toggle("more", more);
        }
        drawFavBar();
        if (document.fonts) document.fonts.ready.then(fitFavs);

        // Explorer bar
        let panelTab = load("m3-ie-panel", "");
        if (!TABS.some(([id]) => id === panelTab)) panelTab = "";
        let lastTab = panelTab || "fav", selected = null, menuEl = null;
        const subWins = new Set(); // Favorites / Page Holder Favorites windows opened from here
        let holder = heldPage;
        const holdFrame = document.createElement("iframe");
        holdFrame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
        // Page Holder's held page sits in its own box with IE scroll bars (kept between redraws).
        const holdBox = document.createElement("div"); holdBox.className = "ie-hold";
        const holdFB = framedBars(holdBox, holdFrame);
        holdFrame.addEventListener("load", () => { try { const d = holdFrame.contentDocument; if (d && holder === HOME) hookHome(d); } catch (e) { /* other site */ } holdFB.hook(); });
        let holderLinks = false; const seenLinks = new Set(); // Links (links-only view) pressed; links opened from it
        const closeMenu = () => { if (menuEl) { menuEl.remove(); menuEl = null; } c.querySelectorAll(".ie-pb.down:not(.tog)").forEach((b) => b.classList.remove("down")); };
        // Platinum pop-up menu beside a panel button (top-left on the button's right edge, as in
        // the screenshots): items [label, fn, {off, on}] or null for a divider line.
        const popMenu = (anchor, items) => {
          closeMenu();
          const m = document.createElement("div"); m.className = "ie-menu";
          for (const it of items) {
            if (!it) { const s = document.createElement("i"); s.className = "sep"; m.appendChild(s); continue; }
            const o = it[2] || {};
            const d = document.createElement("div"); d.textContent = it[0]; d.className = (o.off ? "off" : "") + (o.on ? " on" : "");
            d.addEventListener("click", (e) => { e.stopPropagation(); if (o.off) return; closeMenu(); it[1](); }); m.appendChild(d);
          }
          const r = anchor.getBoundingClientRect(), ir = ie.getBoundingClientRect();
          m.style.left = `${Math.round(r.right - ir.left) - 2}px`; m.style.top = `${Math.round(r.top - ir.top) - 1}px`;
          ie.appendChild(m); menuEl = m; anchor.classList.add("down");
          // Keep the menu inside the window.
          const mr = m.getBoundingClientRect(); if (mr.right > ir.right - 2) m.style.left = `${Math.max(0, ir.right - 2 - mr.width - ir.left)}px`;
          setTimeout(() => window.addEventListener("pointerdown", (e) => { if (!m.contains(e.composedPath()[0])) closeMenu(); }, { once: true, capture: true }), 0);
        };
        // A panel header button.
        const pbtn = (label, width, fn, opts = {}) => {
          const b = document.createElement("span"); b.className = "ie-pb" + (opts.arrow ? " arrow" : "") + (opts.off ? " off" : "") + (opts.toggle ? " tog" : "");
          b.style.width = `${width}px`; b.innerHTML = `<span class="tx"></span>`; b.firstChild.textContent = label;
          b.addEventListener("click", (e) => { e.stopPropagation(); if (b.classList.contains("off")) return; if (!opts.toggle && b.classList.contains("down")) { closeMenu(); return; } fn(b); });
          return b;
        };
        const header = (...kids) => { const h = document.createElement("div"); h.className = "ie-ph"; h.append(...kids); return h; };
        const listBox = (white) => { const l = document.createElement("div"); l.className = "ie-pl" + (white ? " white" : ""); return l; };
        // One list row: a folder (open/closed), a page, or a divider line, at icon position x.
        const row = (o) => {
          const r = document.createElement("div"); r.className = "ie-row" + (o.divider ? " div" : "") + (o.mine ? " mine" : "") + (o.key && selected === o.key ? " sel" : "");
          const x = o.x; // icon x inside the box (folders 48, level-0 pages 49, level-1 pages 69, history 29)
          if (o.divider) r.innerHTML = `<span class="ln" style="left:${x}px"></span>`;
          else if (o.folder) r.innerHTML = `<span class="dc ${o.open ? "o" : "c"}" style="left:${x - 20 + (o.open ? 0 : 4)}px"></span><span class="fd" style="left:${x}px"></span><span class="t" style="left:${x + 21}px"></span>`;
          else r.innerHTML = `<span class="at" style="left:${x}px"></span><span class="t" style="left:${x + 20}px"></span>`;
          if (!o.divider) r.querySelector(".t").textContent = o.title;
          if (o.url) help(r, `Link: ${full(o.url)}`);
          r.addEventListener("click", () => { if (Date.now() - dndEnded < 300) return; if (o.click) o.click(); });
          if (o.dnd) { r._dnd = o.dnd; if (o.dnd.drag) dndBind(r, o.dnd); }
          return r;
        };
        // Asks for a line of text in a Mac OS 9 alert (Retro Apps), then calls back with it.
        const ask = (title, value, then) => {
          const A = window.__m3AppsApi;
          if (!A || !A.alertBox) { then(value); return; }
          A.alertBox({ title, text: "", ic: A.NOTE, field: value, buttons: [{ label: "Cancel" }, { label: "OK", def: true, go: (v) => { if (v != null && String(v).trim()) then(String(v).trim()); } }] });
        };
        const curTitle = () => (cur() === HOME ? "Live Home Page" : win.el.querySelector(".tt").textContent).slice(0, 60);
        const uid = () => Math.random().toString(36).slice(2, 9);
        // Tree helpers for Favorites / Scrapbook lists: [{id, type: page|folder|divider, ...}].
        const norm = (arr) => arr.map((x) => (x.id ? x : { id: uid(), type: "page", ...x }));
        const dropId = (arr, id) => arr.filter((x) => x.id !== id).map((x) => (x.type === "folder" ? { ...x, items: dropId(x.items || [], id) } : x));
        const findId = (arr, id) => { for (const x of arr) { if (x.id === id) return x; if (x.type === "folder") { const f = findId(x.items || [], id); if (f) return f; } } return null; };
        // Adds a page to the selected folder of a tree, or to the top of it; returns the tree.
        const putPage = (arr, page) => { const f = findId(arr, selected); if (f && f.type === "folder") { f.items = [...(f.items || []), page]; return arr; } return [...arr, page]; };
        const isOpen = (id) => load("m3-ie-tree", ["toolbar"]).includes(id);
        const toggleOpen = (id) => { const o = load("m3-ie-tree", ["toolbar"]); store("m3-ie-tree", o.includes(id) ? o.filter((k) => k !== id) : [...o, id]); };
        // Draws a tree (user items) into list l: folders open/close, pages open in the window.
        // zone ("tree" = your Favorites folders, "scrap" = Scrapbook) makes the rows draggable.
        const drawTree = (l, arr, x0, zone) => {
          l._dndZone = zone;
          const dd = (it, parent = null) => ({ zone, id: it.id, type: it.type || "page", title: it.title, url: it.url, parent, drag: true });
          for (const it of arr) {
            if (it.type === "divider") l.appendChild(row({ divider: true, x: x0 - 20, key: it.id, dnd: dd(it), click: () => { selected = it.id; drawPanel(); } }));
            else if (it.type === "folder") {
              const op = isOpen(it.id);
              l.appendChild(row({ folder: true, open: op, x: x0 - 1, title: it.title, key: it.id, dnd: { ...dd(it), folder: true, open: op }, click: () => { selected = it.id; toggleOpen(it.id); drawPanel(); } }));
              if (op) for (const p of it.items || []) l.appendChild(row({ x: x0 + 20, title: p.title, url: p.url, key: p.id, dnd: dd(p, it.id), click: () => { selected = p.id; go(p.url); drawPanel(); } }));
            } else l.appendChild(row({ x: x0, title: it.title, url: it.url, key: it.id, dnd: dd(it), click: () => { selected = it.id; go(it.url); drawPanel(); } }));
          }
        };
        // Loads a list, giving old entries an id once (saved, so selections stay stable).
        const loadTree = (k) => { const raw = load(k, []); const n = norm(raw); if (n.some((x, i) => x !== raw[i])) store(k, n); return n; };
        const favTree = () => loadTree("m3-ie-favtree");
        const tbFavs = () => loadTree("m3-ie-favs");

        // ---- Drag & drop in the Favorites and Scrapbook lists ----
        // Rows carry r._dnd {zone: tree | tb | scrap, id, type, folder, open, parent, builtin, drag}.
        // Mouse: press and move 4px. Touch: hold 0.38 s, then drag. Pages can go anywhere in the
        // same list (into folders, Toolbar Favorites); folders and dividers move at the top level.
        const ZKEY = { tree: "m3-ie-favtree", tb: "m3-ie-favs", scrap: "m3-ie-scrap" };
        let dnd = null, dndEnded = 0;
        // Removes item id from a list (or a folder in it); returns [new list, the item].
        const takeOut = (arr, id) => {
          let got = null;
          const walk = (a) => a.filter((x) => { if (x.id === id) { got = x; return false; } return true; }).map((x) => (x.type === "folder" ? { ...x, items: walk(x.items || []) } : x));
          return [walk(arr), got];
        };
        // Inserts item into a list at drop target t (first / end / into folder / before / after a row).
        const putIn = (arr, item, t) => {
          if (t.kind === "end") return [...arr, item];
          if (t.kind === "first") return [item, ...arr];
          if (t.kind === "into") return arr.map((x) => (x.id === t.id ? { ...x, items: [...(x.items || []), item] } : x));
          const ins = (a) => { const i = a.findIndex((x) => x.id === t.id); if (i < 0) return [...a, item]; const b = a.slice(); b.splice(t.kind === "after" ? i + 1 : i, 0, item); return b; };
          return t.parent ? arr.map((x) => (x.id === t.parent ? { ...x, items: ins(x.items || []) } : x)) : ins(arr);
        };
        // True when src may be dropped at t.
        const dndOk = (src, t) => {
          if (!t || t.id === src.id) return false;
          if ((src.zone === "scrap") !== (t.zone === "scrap")) return false;
          if (src.type !== "page") return t.zone !== "tb" && t.kind !== "into" && !t.parent;
          return true;
        };
        // Moves src to t, saves the lists (synced ones are pushed by store) and redraws.
        const dndMove = (src, t) => {
          const lists = {}; const get = (z) => lists[z] || (lists[z] = loadTree(ZKEY[z]));
          const [rest, item] = takeOut(get(src.zone), src.id); if (!item) return;
          lists[src.zone] = rest;
          lists[t.zone] = putIn(get(t.zone), t.zone === "tb" ? { id: item.id, type: "page", url: item.url, title: item.title } : item, t);
          for (const z of Object.keys(lists)) store(ZKEY[z], lists[z]);
          selected = item.id; if (lists.tb) drawFavBar(); dndRedraw();
        };
        // Redraws the panel, keeping the list's scroll position.
        const dndRedraw = () => { const l = pbox.querySelector(".ie-pl"), st = l ? l.scrollTop : 0; drawPanel(); const n = pbox.querySelector(".ie-pl"); if (n) n.scrollTop = st; };
        // The drop target under the pointer, or null.
        const dndTarget = (x, y, src) => {
          const el = ie.getRootNode().elementFromPoint(x, y);
          if (!el || !el.closest || !pbox.contains(el)) return null;
          const r = el.closest(".ie-row"), l = el.closest(".ie-pl");
          if (r && r._dnd) {
            const d = r._dnd, b = r.getBoundingClientRect(), dy = y - b.top, top = dy < b.height / 2;
            if (d.builtin) { const tr = [...l.querySelectorAll(".ie-row")].find((x) => x._dnd && x._dnd.id === "toolbar"); return { zone: "tb", kind: "first", row: tr, cls: "dnd-in" }; }
            if (d.folder && d.id === "toolbar") return { zone: "tb", kind: "end", row: r, cls: "dnd-in", closed: !d.open, fid: "toolbar" };
            if (d.folder && src.type === "page" && dy >= 6) return { zone: d.zone, kind: "into", id: d.id, row: r, cls: "dnd-in", closed: !d.open, fid: d.id };
            return { zone: d.zone, kind: top ? "before" : "after", id: d.id, parent: d.parent || null, row: r, cls: top ? "dnd-b" : "dnd-a" };
          }
          if (!r && l && l._dndZone) { const rows = [...l.querySelectorAll(".ie-row")]; return { zone: l._dndZone, kind: "end", row: rows[rows.length - 1], cls: "dnd-a" }; }
          return null;
        };
        // Follows the pointer: ghost, auto-scroll, drop marker, spring-loaded folders.
        const dndOver = (x, y) => {
          if (!dnd) return;
          dnd.x = x; dnd.y = y;
          const ir = ie.getBoundingClientRect();
          dnd.g.style.left = `${Math.round(x - ir.left + 12)}px`; dnd.g.style.top = `${Math.round(y - ir.top + 6)}px`;
          const l = pbox.querySelector(".ie-pl");
          if (l) { const lr = l.getBoundingClientRect(); if (y < lr.top + 18) l.scrollTop -= 8; else if (y > lr.bottom - 18) l.scrollTop += 8; }
          let t = dndTarget(x, y, dnd.src); if (!dndOk(dnd.src, t)) t = null;
          pbox.querySelectorAll(".dnd-b, .dnd-a, .dnd-in").forEach((e) => e.classList.remove("dnd-b", "dnd-a", "dnd-in"));
          if (t && t.row) t.row.classList.add(t.cls);
          dnd.t = t;
          const fid = t && t.closed ? t.fid : null;
          if (fid !== dnd.springId) {
            clearTimeout(dnd.spring); dnd.springId = fid;
            if (fid) dnd.spring = setTimeout(() => { if (!dnd || dnd.springId !== fid) return; toggleOpen(fid); dndRedraw(); markSrc(); dnd.springId = null; dndOver(dnd.x, dnd.y); }, 600);
          }
        };
        // Dims the dragged row (again after a redraw).
        const markSrc = () => { if (dnd) pbox.querySelectorAll(".ie-row").forEach((r) => { if (r._dnd && r._dnd.id === dnd.src.id && r._dnd.zone === dnd.src.zone) r.classList.add("dnd-src"); }); };
        // Starts dragging src (pointer e); the panel box captures the pointer until it's let go.
        const dndStart = (src, e) => {
          const pid = e.pointerId;
          try { pbox.setPointerCapture(pid); } catch (er) { /* pointer already gone */ }
          const g = document.createElement("div"); g.className = "ie-dnd"; g.textContent = src.type === "divider" ? "Divider" : src.title || src.url || ""; ie.appendChild(g);
          dnd = { src, g, t: null, spring: null, springId: null, x: e.clientX, y: e.clientY };
          win.el.classList.add("dragging"); closeMenu(); markSrc();
          if (e.pointerType !== "mouse" && navigator.vibrate) try { navigator.vibrate(10); } catch (er) { /* ignore */ }
          const mv = (ev) => { if (ev.pointerId === pid) { ev.preventDefault(); dndOver(ev.clientX, ev.clientY); } };
          const tm = (ev) => ev.preventDefault(); // no scrolling while dragging on touch screens
          const end = (ev) => {
            if (ev.pointerId !== pid) return;
            pbox.removeEventListener("pointermove", mv); pbox.removeEventListener("pointerup", end); pbox.removeEventListener("pointercancel", end); pbox.removeEventListener("touchmove", tm);
            const t = dnd.t; clearTimeout(dnd.spring); g.remove(); dnd = null; dndEnded = Date.now(); win.el.classList.remove("dragging");
            if (ev.type === "pointerup" && t) dndMove(src, t); else dndRedraw();
          };
          pbox.addEventListener("pointermove", mv); pbox.addEventListener("pointerup", end); pbox.addEventListener("pointercancel", end);
          pbox.addEventListener("touchmove", tm, { passive: false });
          dndOver(e.clientX, e.clientY);
        };
        // Makes row r draggable as src (mouse: move 4px; touch / pen: hold 0.38 s).
        const dndBind = (r, src) => {
          r.addEventListener("pointerdown", (e) => {
            if (e.button !== 0 || dnd) return;
            const x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== "mouse";
            if (!touch) e.preventDefault(); // no text selection
            let timer = null, last = e;
            const stop = () => { clearTimeout(timer); window.removeEventListener("pointermove", mv, true); window.removeEventListener("pointerup", stop, true); window.removeEventListener("pointercancel", stop, true); };
            const mv = (ev) => {
              if (ev.pointerId !== e.pointerId) return; last = ev;
              const far = Math.hypot(ev.clientX - x0, ev.clientY - y0);
              if (touch) { if (far > 8) stop(); } else if (far > 4) { stop(); dndStart(src, ev); }
            };
            if (touch) timer = setTimeout(() => { stop(); dndStart(src, last); }, 380);
            window.addEventListener("pointermove", mv, true); window.addEventListener("pointerup", stop, true); window.addEventListener("pointercancel", stop, true);
          });
        };
        // Adds a page to Favorites: into the selected folder, otherwise to Toolbar Favorites.
        const addFavPage = (url, title) => {
          const page = { id: uid(), type: "page", url, title };
          const t = favTree(); const f = findId(t, selected);
          if (f && f.type === "folder") { store("m3-ie-favtree", putPage(t, page)); }
          else { if (url === HOME) { setStatus("The Live Home Page is already a favorite."); return; } store("m3-ie-favs", [...tbFavs().filter((x) => x.url !== url), page].slice(-30)); drawFavBar(); }
          drawPanel();
        };
        // A list window like IE's Page Holder Favorites: Name / Address columns, 19px rows,
        // click selects, double-click opens, Delete / Backspace removes (when remove is given).
        // items: [{title, url, type?, items?}] (folders list their pages under them).
        const listWindow = (key, title, items, onOpen, remove, icon = "item") => {
          F().close && F().close(key);
          const n = items.reduce((k, it) => k + 1 + (it.type === "folder" ? (it.items || []).length : 0), 0);
          F().window({ key, title, w: 549, h: Math.max(151, Math.min(400, 92 + 19 * n)), minW: 220, build(wc) {
            wc.innerHTML = `<div class="ie ie-lw"><div class="hd"><span class="hc ic"><i></i></span><span class="hc nm"><span class="tx" style="left:47px">Name</span></span><span class="hc ad"><span class="tx" style="left:11px">Address</span></span></div><div class="bd"><div class="ie-pl"></div></div></div>`;
            const l = wc.querySelector(".ie-pl"), bd = wc.querySelector(".bd"), hd = wc.querySelector(".hd");
            let sel = null;
            const draw = () => {
              l.textContent = "";
              const put = (it, indent) => {
                const r = document.createElement("div"); r.className = "lr" + (sel === it ? " sel" : "");
                const kind = it.type === "folder" ? "fd" : it.type === "divider" ? "" : icon === "at" ? "at" : "";
                r.innerHTML = it.type === "divider" ? `<span class="n" style="left:${68 + indent}px">——————</span>` : `<i class="i ${kind}" style="margin-left:${indent}px"></i><span class="n" style="margin-left:${indent}px"></span><span class="a"></span>`;
                if (it.type !== "divider") { r.querySelector(".n").textContent = it.title || ""; r.querySelector(".a").textContent = it.url ? full(it.url) : ""; }
                r.addEventListener("click", () => { sel = it; draw(); });
                r.addEventListener("dblclick", () => { if (it.url) onOpen(it.url); });
                l.appendChild(r);
                if (it.type === "folder") (it.items || []).forEach((p) => put(p, indent + 20));
              };
              items.forEach((it) => put(it, 0));
              bars.update();
            };
            const bars = addBars(bd, () => ({ sh: l.scrollHeight, ch: l.clientHeight, st: l.scrollTop, sw: l.scrollWidth, cw: l.clientWidth, sl: l.scrollLeft }),
              ({ top, left }) => l.scrollTo(left == null ? l.scrollLeft : left, top == null ? l.scrollTop : top), { always: true });
            // Header scrolls sideways with the list.
            l.addEventListener("scroll", () => { hd.style.transform = `translateX(${-l.scrollLeft}px)`; bars.update(); }, { passive: true });
            new ResizeObserver(bars.update).observe(bd);
            wc.addEventListener("keydown", (e) => { if (remove && sel && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); remove(sel); items = items.filter((x) => x !== sel); sel = null; draw(); } });
            wc.tabIndex = -1;
            draw();
            return null;
          } });
          subWins.add(key);
        };
        // The Page Holder Favorites window (double-click holds the page).
        const holdFavsWindow = (hold) => listWindow("app:browser-holdfavs", "Page Holder Favorites", load("m3-ie-holdfavs", []), (u) => hold(u),
          (it) => store("m3-ie-holdfavs", load("m3-ie-holdfavs", []).filter((x) => x.url !== it.url)));
        // Reads the links on the main page: straight from the page when this window can read it
        // (Live Home Page, Home Assistant pages); other sites are fetched through Home Assistant
        // (M3 Newsstand integration, /api/m3_newsstand/feed) and parsed as plain data — never run.
        const linkCache = new Map();
        const pageLinks = async (u) => {
          if (linkCache.has(u)) return linkCache.get(u);
          const pick = (doc, base) => {
            const seen = new Set(), out = [];
            for (const a of doc.querySelectorAll("a[href]")) {
              let url; try { url = new URL(a.getAttribute("href"), base).href; } catch (e) { continue; }
              if (!/^https?:/i.test(url)) continue;
              const text = (a.textContent || a.getAttribute("title") || "").replace(/\s+/g, " ").trim() || url;
              const k = url + "\n" + text; if (seen.has(k)) continue; seen.add(k);
              out.push({ url: url.startsWith(location.origin + "/") ? url.slice(location.origin.length) : url, text });
              if (out.length >= 400) break;
            }
            return out;
          };
          let res;
          try {
            const d = frame.contentDocument;
            if (d && d.documentElement && sameOrigin(u)) res = { links: pick(d, u === HOME ? location.href : new URL(u, location.href).href) };
          } catch (e) { /* another site */ }
          if (!res) {
            try {
              const r = await H().callApi("GET", `m3_newsstand/feed?url=${encodeURIComponent(full(u))}`);
              if (!r || r.error || typeof r.text !== "string") throw new Error((r && r.error) || "");
              res = { links: pick(new DOMParser().parseFromString(r.text, "text/html"), r.url || full(u)) };
            } catch (e) {
              const code = e && (e.status_code || e.status);
              res = { error: code === 404 ? "Reading another site's links needs the M3 Newsstand integration (Settings → Devices & services)." : "This page's links couldn't be read." };
            }
          }
          if (!res.error) linkCache.set(u, res);
          return res;
        };
        // Fills the Links view with the main page's links (visited ones in purple).
        const drawLinks = async (box) => {
          const u = cur();
          box.innerHTML = `<span class="note">Reading the links on this page…</span>`;
          const res = await pageLinks(u);
          if (!box.isConnected || cur() !== u) return;
          box.textContent = "";
          if (res.error || !res.links.length) { const n = document.createElement("span"); n.className = "note"; n.textContent = res.error || "This page has no links."; box.appendChild(n); return; }
          const visited = new Set(histLoad().map((x) => full(x.url)));
          for (const it of res.links) {
            const a = document.createElement("a"); a.textContent = it.text;
            if (seenLinks.has(it.url) || visited.has(full(it.url))) a.className = "seen";
            help(a, `Link: ${full(it.url)}`);
            a.addEventListener("click", () => { seenLinks.add(it.url); a.className = "seen"; go(it.url); });
            box.appendChild(a);
          }
          const lb = listBars.find((b) => b.update); if (lb) lb.update();
        };
        const drawPanel = () => {
          ie.classList.toggle("panel", !!panelTab);
          TABS.forEach(([id]) => ie.classList.toggle(`tab-${id}`, panelTab === id));
          c.querySelectorAll(".ie-tabs .txt").forEach((t) => t.classList.toggle("on", t.dataset.t === panelTab));
          [...pbox.childNodes].forEach((n) => { if (n !== holdBox) n.remove(); }); pbox.classList.remove("holding"); closeMenu();
          if (panelTab === "fav") {
            const t = favTree(), tb = tbFavs();
            const canDel = !!(findId(t, selected) || tb.some((m) => m.id === selected));
            pbox.appendChild(header(pbtn("Add", 29, () => addFavPage(cur(), curTitle())), pbtn("Delete", 40, () => {
              store("m3-ie-favtree", dropId(t, selected)); store("m3-ie-favs", tb.filter((x) => x.id !== selected)); selected = null; drawFavBar(); drawPanel();
            }, { off: !canDel }), pbtn("Organize", 57, (b) => popMenu(b, [
              ["New Folder", () => ask("Name of the new folder:", "untitled folder", (n) => { const id = uid(); store("m3-ie-favtree", [...favTree(), { id, type: "folder", title: n, items: [] }]); toggleOpen(id); selected = id; drawPanel(); })],
              ["New Favorite", () => ask("Address of the new favorite:", full(cur()), (u) => { const nu = normalize(u); if (!nu) return; ask("Name of the new favorite:", nu === cur() ? curTitle() : hostOf(nu), (n) => addFavPage(nu, n)); })],
              ["New Divider", () => { store("m3-ie-favtree", [...favTree(), { id: uid(), type: "divider" }]); drawPanel(); }],
              null,
              ["Open Favorites Window", () => listWindow("app:browser-favs", "Favorites", [{ type: "folder", title: "Toolbar Favorites", items: allFavs() }, ...favTree()], (u) => go(u), null, "at")],
            ]), { arrow: true })));
            const l = listBox(); pbox.appendChild(l);
            // Built-in folders first (Toolbar Favorites = the favorites bar), then yours.
            // Toolbar Favorites takes dropped pages; your own pages in it can be dragged out.
            const builtIn = (id, title, items) => {
              const op = isOpen(id), tb0 = id === "toolbar";
              l.appendChild(row({ folder: true, open: op, x: 48, title, dnd: tb0 ? { zone: "tb", id: "toolbar", folder: true, open: op } : null, click: () => { selected = null; toggleOpen(id); drawPanel(); } }));
              if (op) for (const it of items) l.appendChild(row({ x: 69, title: it.title, url: it.url, key: it.id,
                dnd: !tb0 ? null : it.id ? { zone: "tb", id: it.id, type: "page", title: it.title, url: it.url, parent: null, drag: true } : { zone: "tb", builtin: true },
                click: () => { selected = it.id || null; go(it.url); drawPanel(); } }));
            };
            builtIn("toolbar", "Toolbar Favorites", [...FAVS.map(([title, url]) => ({ title, url })), ...tb]);
            builtIn("ha", "Home Assistant", HA_PAGES.map(([title, url]) => ({ title, url })));
            drawTree(l, t, 49, "tree");
          } else if (panelTab === "hist") {
            // This window's pages first, then earlier windows' pages in a folder per day (as in IE).
            // Clear empties History (greyed when empty); History ▸ chooses whether pages are remembered.
            const h = histLoad(), on = histOn();
            pbox.appendChild(header(pbtn("Clear", 36, () => { histSave([]); drawPanel(); }, { off: !h.length }),
              pbtn("History", 50, (b) => popMenu(b, [
                ["Remember History", () => { histSetOn(true); drawPanel(); }, { on }],
                ["Never Remember", () => { histSetOn(false); drawPanel(); }, { on: !on }],
              ]), { arrow: true })));
            const l = listBox(); pbox.appendChild(l);
            if (!h.length) { const e = document.createElement("div"); e.className = "ie-empty"; e.textContent = on ? "No pages yet." : "History is off (History ▸ Remember History)."; l.appendChild(e); }
            for (const it of h.filter((x) => x.sid === SID)) l.appendChild(row({ x: 29, title: it.title, url: it.url, click: () => go(it.url) }));
            const days = new Map();
            for (const it of h.filter((x) => x.sid !== SID)) {
              const d = new Date(it.t || Date.now()).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
              if (!days.has(d)) days.set(d, []); days.get(d).push(it);
            }
            for (const [d, items] of days) {
              const id = "h:" + d, op = !load("m3-ie-tree-closed", []).includes(id);
              l.appendChild(row({ folder: true, open: op, x: 28, title: d, click: () => { const cl = load("m3-ie-tree-closed", []); store("m3-ie-tree-closed", op ? [...cl, id] : cl.filter((k) => k !== id)); drawPanel(); } }));
              if (op) for (const it of items) l.appendChild(row({ x: 49, title: it.title, url: it.url, click: () => go(it.url) }));
            }
          } else if (panelTab === "search") {
            const doc = document.createElement("div"); doc.className = "ie-doc";
            const name = (ENGINES[engine()] || ENGINES.google)[0];
            doc.innerHTML = `<p>Search the Web with <b></b>.</p><form><input placeholder="Type some words, then press Return"></form><p style="margin-top:12px">Results open in the main window. Choose another search site with <a class="cu">Customize</a>.</p>`;
            doc.querySelector("b").textContent = name;
            const inp = doc.querySelector("input"); inp.addEventListener("pointerdown", (e) => e.stopPropagation());
            doc.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); if (inp.value.trim()) go(SEARCH(inp.value.trim(), engine())); });
            const custom = (b) => popMenu(b, Object.entries(ENGINES).map(([k, [n]]) => [n, () => { store("m3-ie-engine", k); drawPanel(); }, { on: k === engine() }]));
            const cb = pbtn("Customize", 58, custom);
            doc.querySelector(".cu").addEventListener("click", () => custom(cb));
            pbox.appendChild(header(pbtn("New Search", 65, () => { inp.value = ""; inp.focus(); }), pbtn("Next", 39, () => {}, { arrow: true, off: true }), cb));
            const l = listBox(true); l.appendChild(doc); pbox.appendChild(l);
            setTimeout(() => inp.focus(), 50);
          } else if (panelTab === "scrap") {
            const items = loadTree("m3-ie-scrap");
            const lbl = document.createElement("span"); lbl.className = "slbl";
            pbox.appendChild(header(lbl, pbtn("Add", 29, () => {
              store("m3-ie-scrap", putPage(loadTree("m3-ie-scrap"), { id: uid(), type: "page", url: cur(), title: curTitle(), t: Date.now() })); drawPanel();
            }), pbtn("Delete", 40, () => { store("m3-ie-scrap", dropId(items, selected)); selected = null; drawPanel(); }, { off: !findId(items, selected) }),
            pbtn("Organize", 57, (b) => popMenu(b, [
              ["New Folder", () => ask("Name of the new folder:", "untitled folder", (n) => { const id = uid(); store("m3-ie-scrap", [...loadTree("m3-ie-scrap"), { id, type: "folder", title: n, items: [] }]); toggleOpen(id); selected = id; drawPanel(); })],
              ["New Divider", () => { store("m3-ie-scrap", [...loadTree("m3-ie-scrap"), { id: uid(), type: "divider" }]); drawPanel(); }],
            ]), { arrow: true })));
            const l = listBox(); pbox.appendChild(l);
            drawTree(l, items, 29, "scrap");
          } else if (panelTab === "holder") {
            const hold = (u) => { holder = u; heldPage = u; holderLinks = false; drawPanel(); };
            if (!holder) holderLinks = false;
            // Add: copy the main page here. Clear: empty Page Holder (off when empty). Links: toggle
            // the links-only view of the main page (off when Page Holder is empty).
            const links = pbtn("Links", 35, () => { holderLinks = !holderLinks; drawPanel(); }, { off: !holder, toggle: true });
            pbox.appendChild(header(pbtn("Add", 29, () => hold(cur())), pbtn("Clear", 36, () => hold(""), { off: !holder }), links,
              pbtn("Favorites", 58, (b) => { const hf = load("m3-ie-holdfavs", []); popMenu(b, [
                ["Add to Page Holder Favorites", () => {
                  const t = holder === HOME ? "Live Home Page" : (() => { try { return holdFrame.contentDocument.title || hostOf(holder); } catch (e) { return hostOf(holder); } })();
                  store("m3-ie-holdfavs", [...load("m3-ie-holdfavs", []).filter((x) => x.url !== holder), { url: holder, title: t.slice(0, 60) }].slice(-20));
                }, { off: !holder }],
                null,
                ["Open Page Holder Favorites Window", () => holdFavsWindow(hold), { off: !hf.length }],
                null,
                ...hf.map((f) => [f.title, () => hold(f.url)]),
              ]); }, { arrow: true })));
            if (holder) {
              // The held page, with IE scroll bars (live when the page can be read). Its box stays put.
              if (!holdBox.isConnected) pbox.appendChild(holdBox);
              if (holdFrame.dataset.u !== holder) { holdFrame.dataset.u = holder; loadInto(holdFrame, holder); }
            } else if (holdFrame.dataset.u) {
              holdFrame.dataset.u = ""; holdFrame.removeAttribute("srcdoc"); holdFrame.removeAttribute("src");
            }
            if (holder && holderLinks) {
              // Links pressed: every link on the page open in the main window; a click opens it there.
              links.classList.add("down");
              const l = listBox(true), box = document.createElement("div"); box.className = "ie-links";
              l.appendChild(box); pbox.appendChild(l);
              drawLinks(box);
            } else if (holder) {
              pbox.classList.add("holding"); holdFB.update();
            } else {
              const l = listBox(true), txt = document.createElement("div"); txt.className = "ie-holdtxt";
              txt.innerHTML = `<b>Page Holder</b> makes it easy to browse from any page containing a list of links.<br>Just place the page in the Page Holder pane by clicking on the Add button above, and then click on the links to view them in the main browser window.<br><br>For more information, see Help.`;
              l.appendChild(txt); pbox.appendChild(l);
            }
          }
          placeBtns(); wrapLists();
        };
        // Puts each panel list in a box with IE scroll bars (live: the list is part of this page).
        let listBars = [];
        const wrapLists = () => {
          listBars.forEach((b) => b.destroy()); listBars = [];
          pbox.querySelectorAll(".ie-pl").forEach((l) => {
            const w = document.createElement("div"); w.className = "ie-plw"; l.replaceWith(w); w.appendChild(l);
            const b = addBars(w, () => ({ sh: l.scrollHeight, ch: l.clientHeight, st: l.scrollTop, sw: l.scrollWidth, cw: l.clientWidth, sl: l.scrollLeft }),
              ({ top, left }) => l.scrollTo(left == null ? l.scrollLeft : left, top == null ? l.scrollTop : top));
            l.addEventListener("scroll", b.update, { passive: true });
            const r = new ResizeObserver(b.update); r.observe(w);
            listBars.push({ update: b.update, destroy: () => { r.disconnect(); b.destroy(); } });
            b.update();
          });
        };
        // Centers panel-button labels the way the screenshots do (half pixels round right).
        const placeBtns = () => pbox.querySelectorAll(".ie-pb").forEach((b) => { const t = b.firstChild; t.style.left = `${Math.ceil((b.clientWidth - t.offsetWidth) / 2)}px`; });
        const openPanel = (p) => { panelTab = panelTab === p ? "" : p; if (panelTab) lastTab = panelTab; store("m3-ie-panel", panelTab); drawPanel(); };
        c.querySelectorAll(".ie-tabs .hit[data-p]").forEach((s) => s.addEventListener("click", () => openPanel(s.dataset.p)));
        // Collapsed view: ◀||| hides the toolbar, address bar, favorites bar and status bar; |||▶ brings them back.
        const setCollapsed = (on) => { ie.classList.toggle("collapsed", on); store("m3-ie-collapsed", on); };
        setCollapsed(!!load("m3-ie-collapsed", false));
        c.querySelector(".ie-tabs .tg").addEventListener("click", () => setCollapsed(true));
        c.querySelector(".ie-tabs .ex").addEventListener("click", () => setCollapsed(false));
        c.querySelectorAll(".ie-tabs .hit.nav").forEach((h) => h.addEventListener("click", () => { const b = btn(h.dataset.n); if (b) b.click(); }));
        // Drag the panel's right edge to resize it (60px … window − 142, remembered per browser in
        // m3-ie-panelw). Double-tap / double-click the tab strip's empty space (or the drag edge)
        // to close the panel all the way left, and again to reopen it at the default 246px.
        const panelEl = c.querySelector(".ie-panel"), tabsEl = c.querySelector(".ie-tabs");
        // Set the panel width within its limits and return the width used.
        const setPanelW = (w) => { const avail = main.clientWidth, max = avail > 320 ? avail - 22 - 120 : 2000; w = Math.round(Math.max(60, Math.min(max, w))); panelEl.style.width = `${w}px`; return w; };
        setPanelW(load("m3-ie-panelw", 246));
        // Close the panel, or reopen the last tab at the default width.
        const togglePanel = () => { if (panelTab) openPanel(panelTab); else { store("m3-ie-panelw", setPanelW(246)); openPanel(lastTab || "fav"); } };
        // Two taps / clicks within 350ms and 24px of each other count as a double-tap.
        let tap0 = null;
        const tapped = (e) => {
          const now = performance.now();
          if (tap0 && now - tap0.t < 350 && Math.abs(e.clientX - tap0.x) < 24 && Math.abs(e.clientY - tap0.y) < 24) { tap0 = null; togglePanel(); }
          else tap0 = { t: now, x: e.clientX, y: e.clientY };
        };
        tabsEl.addEventListener("pointerup", (e) => { if (e.target === tabsEl) tapped(e); });
        const rsz = c.querySelector(".ie-rsz");
        rsz.addEventListener("pointerdown", (e) => {
          e.preventDefault(); e.stopPropagation(); rsz.setPointerCapture(e.pointerId); win.el.classList.add("dragging");
          const x0 = e.clientX, y0 = e.clientY, w0 = panelEl.offsetWidth;
          let moved = false;
          const mv = (ev) => { if (Math.abs(ev.clientX - x0) > 4) moved = true; if (moved) setPanelW(w0 + ev.clientX - x0); };
          const up = (ev) => {
            rsz.removeEventListener("pointermove", mv); rsz.removeEventListener("pointerup", up); rsz.removeEventListener("pointercancel", up); win.el.classList.remove("dragging");
            if (moved) { tap0 = null; store("m3-ie-panelw", panelEl.offsetWidth); }
            else if (ev.type === "pointerup") tapped({ clientX: x0, clientY: y0 });
          };
          rsz.addEventListener("pointermove", mv); rsz.addEventListener("pointerup", up); rsz.addEventListener("pointercancel", up);
        });
        drawPanel();
        // Bring in favorites saved on your other devices (redraw unless you're typing a search).
        pull().then((changed) => { if (changed && win.el.isConnected) { drawFavBar(); if (panelTab !== "search") drawPanel(); } });

        // Clicking inside the page brings this window to the front.
        const onBlur = () => setTimeout(() => { const a = frame.getRootNode().activeElement; if ((a === frame || a === holdFrame) && F().frontKey() !== KEY) F().window({ key: KEY }); }, 0);
        window.addEventListener("blur", onBlur);
        // While dragging / resizing, the pages must not swallow the pointer.
        const dragOn = () => win.el.classList.add("dragging"), dragOff = () => win.el.classList.remove("dragging");
        win.el.querySelectorAll(".tb, .size").forEach((t) => t.addEventListener("pointerdown", dragOn));
        window.addEventListener("pointerup", dragOff);
        // Closing it yourself (close box, ⌘W, File ▸ Close) forgets the page and the Page Holder page,
        // so the next window opens on the Live Home Page with Page Holder empty. A close made by code — the browser view card when you switch views
        // (an untrusted .close click), or the Finder when you leave the dashboard — keeps it.
        let keepPage = false;
        const dashAtOpen = location.pathname.split("/").filter(Boolean)[0] || "";
        const closeBox = win.el.querySelector(".close");
        if (closeBox) closeBox.addEventListener("click", (e) => { keepPage = !e.isTrusted; }, true);
        // Free the pages' memory when the window closes.
        win.spec.onClose = () => {
          const left = (location.pathname.split("/").filter(Boolean)[0] || "") !== dashAtOpen;
          if (!keepPage && !left) { resume = null; heldPage = ""; }
          clearTimeout(timer); ro.disconnect(); nro.disconnect(); pageFB.destroy(); holdFB.destroy(); listBars.forEach((b) => b.destroy()); closeMenu();
          // History is kept (localStorage) until you press Clear in the History tab.
          for (const k of subWins) { try { F().close(k); } catch (e) { /* already closed */ } }
          window.removeEventListener("blur", onBlur); window.removeEventListener("pointerup", dragOff);
          for (const fr of [frame, holdFrame]) { try { fr.removeAttribute("srcdoc"); fr.src = "about:blank"; } catch (e) { /* ignore */ } fr.remove(); }
        };
        // Phones: open almost maximized — the zoom box's full-screen size (below the menu bar, above
        // the Control Strip) with a 4px margin; the zoom box then switches to the 420 × 720 window.
        if (isPhone()) setTimeout(() => {
          if (!win.zoom || !win.el.isConnected) return;
          win.zoom();
          const r = win.el.getBoundingClientRect();
          Object.assign(win.el.style, { left: "4px", top: `${Math.round(r.top) + 2}px`, width: `${window.innerWidth - 10}px`, height: `${Math.round(r.height) - 4}px` });
          if (win.spec.onResize) win.spec.onResize();
        }, 0);
        // Reopen on the last page (and its Back / Forward list) unless you closed the window yourself.
        const r = resume;
        if (r && Array.isArray(r.hist) && r.hist.length && r.hist.every((x) => typeof x === "string" && (x === HOME || normalize(x) === x)) && r.idx >= 0 && r.idx < r.hist.length) {
          hist = r.hist; idx = r.idx; show(hist[idx]);
        } else go(HOME);
        return null;
      },
    }, from);
  }

  // Checks the private pictures once, then registers the app with the Finder.
  function setup() {
    const f = F();
    f.addStyle(STYLE);
    try { sessionStorage.removeItem("m3-ie-resume"); } catch (e) { /* ignore */ } // ?v=20–21 kept the last page there
    try { localStorage.removeItem("m3-ie-holder"); sessionStorage.removeItem("m3-ie-holder"); } catch (e) { /* ignore */ } // older versions kept the held page there
    // ?v=14–18 kept History in sessionStorage: move it into localStorage once.
    try { const old = JSON.parse(sessionStorage.getItem(HKEY) || "[]"); if (Array.isArray(old) && old.length) { const h = histLoad(); histSave([...old, ...h.filter((x) => !old.some((o) => o.url === x.url && o.sid === x.sid))].slice(0, 500)); } sessionStorage.removeItem(HKEY); } catch (e) { /* ignore */ }
    f.register({ id: "browser", name: "Internet Explorer", open: browser, icon: "mdi:web", color: "#2f7db5", os9: 15 });
    const probe = new Image();
    probe.onload = () => { hasArt = true; };
    probe.onerror = () => { hasArt = false; };
    probe.src = `${ART_DIR}ie-tb-back-on.png`;
  }
  if (window.__m3Finder) setup(); else window.addEventListener("m3-finder-ready", setup, { once: true });
})();
