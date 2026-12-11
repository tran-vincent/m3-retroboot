// Platinum Accessories: Mac OS 9 desk accessories and control panels, as Finder windows.
//   Apple menu: Chooser (pick the speaker that iTunes, QuickTime Player and the Control
//   Strip's Sound module play to), Note Pad (8 pages, saved to your Home Assistant user; drawn
//   from Mac OS 9 screenshots)
//   and Key Caps (an on-screen keyboard that lights up as you type).
//   Control Panels: Extensions Manager (turn effects on or off for this browser) and
//   Appearance (highlight color, system font, desktop picture).
// Needs platinum-finder.js (and platinum-apps.js for the shared button styles).
// The Chooser only stores your choice; it never plays or changes a speaker by itself.
// Original artwork and code. To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-accessories.js?v=N.
// Depends on: platinum-finder.js (window API) and platinum-apps.js (__m3AppsApi alert/beep).
// Provides (window globals): window.__m3Accessories.
// Uses (from other files): window.__m3Finder.
// Sends events: m3-appearance-changed, m3-show-card, m3-speaker-changed.
// Listens for events: m3-finder-ready.
// Saved settings (localStorage / Home Assistant user data): m3-appearance, m3-cs-speaker,
//     m3-extensions-off, m3-itunes-speaker, m3-notepad, m3-qt-player.
//
// Code map (in file order):
//   fontReady — Loads a pixel font once and remembers whether it is installed (re-applies
//     Appearance when it loads).
//   applyAppearance — Writes the Appearance choices as CSS variables on <html> (highlight,
//     fonts); runs every 3 s.
//   chooser — Chooser window: pick This Computer or a speaker; saves m3-itunes-speaker /
//     m3-qt-player / m3-cs-speaker.
//   npLoad — Reads Note Pad pages from Home Assistant user data (falls back to localStorage).
//   npSave — Saves Note Pad pages to Home Assistant user data and localStorage.
//   notePad — Note Pad window: 8 pages, folded-corner page turning, Mac scroll bar.
//   keyCaps — Key Caps window: on-screen keyboard that lights up as keys are pressed.
//   extensionsManager — Extensions Manager control panel: checkboxes write m3-extensions-off;
//     Restart reloads.
//   appearancePanel — Appearance control panel: highlight color and the three font settings.
//   setup — Registers the apps and control panels with the Finder once it is ready.
//
// Debugging:
//   • window.__m3Accessories lists the registered panels/apps; localStorage m3-appearance holds
//     Appearance choices.
//   • Font CSS variables (--m3-views-font etc.) are set on <html>; inspect it in DevTools to
//     see which are active.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Accessories) return;
  window.__m3Accessories = true;

  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  const F = () => window.__m3Finder;
  const H = () => (F() && F().hass && F().hass()) || (document.querySelector("home-assistant") || {}).hass;
  const lsGet = (k, d = "") => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { if (v === "" || v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const icon = (name, color) => { const i = document.createElement("ha-icon"); i.setAttribute("icon", name); i.icon = name; if (color) i.style.color = color; return i; };
  const nameOf = (h, id) => (h.states[id] && h.states[id].attributes.friendly_name) || id;

  // ---- Appearance: applied on every page, even before the Finder loads -------------------------
  const HILITES = [
    ["Default (Indigo)", ""], ["Blue", "#2b5fcf"], ["Green", "#2a7a3a"], ["Red", "#b02a2a"],
    ["Orange", "#c8620a"], ["Purple", "#6a2a9a"], ["Graphite", "#555555"], ["Black", "#000000"],
  ];
  const FONTS = [
    ["Default (Charcoal)", ""],
    ["Chicago", "'Chicago', 'RetroBoot System', Charcoal, Geneva, Verdana, sans-serif"],
    ["Geneva", "'RetroBoot Small', Geneva, Verdana, sans-serif"],
  ];
  // Mac OS 9 Appearance → Fonts: pixel fonts from /config/www/fonts (only used when installed).
  const VIEWS = [["Geneva 9", "9px 'Geneva Pixel 9'"], ["Geneva 10", ""], ["Monaco 9", "9px 'Monaco Pixel 9'"],
    ["Monaco 10", "10px 'Monaco Pixel 10'"], ["New York 9", "9px 'New York Pixel 9'"], ["New York 10", "10px 'New York Pixel 10'"]];
  const SMALLS = [["Geneva 9", ""], ["Geneva 10", "10px 'Geneva Pixel 10'"]];
  const VIEWS_DEFAULT = "10px 'Geneva Pixel 10'", SMALL_DEFAULT = "9px 'Geneva Pixel 9'", DOC_FONT = "12px 'Geneva Pixel 12'";
  const fontOk = {};
  // Loads a pixel font once and remembers whether it is installed (re-applies Appearance when it
  //     loads).
  function fontReady(spec) {
    if (spec in fontOk) return fontOk[spec];
    fontOk[spec] = false;
    if (document.fonts && document.fonts.load) document.fonts.load(spec).then((f) => { fontOk[spec] = f.length > 0; applyAppearance(); }).catch(() => {});
    return false;
  }
  const APPEAR = "m3-appearance";
  const appearance = () => { try { return JSON.parse(lsGet(APPEAR, "{}")) || {}; } catch (e) { return {}; } };
  // Writes the Appearance choices as CSS variables on <html> (highlight, fonts); runs every 3 s.
  function applyAppearance() {
    const a = appearance(), st = document.documentElement.style;
    for (const [prop, val] of [["--m3-menubar-highlight", a.hilite], ["--m3-titlebar-font", a.font]]) {
      if (val) { if (st.getPropertyValue(prop) !== val || st.getPropertyPriority(prop) !== "important") st.setProperty(prop, val, "important"); }
      else if (st.getPropertyPriority(prop) === "important") st.removeProperty(prop);
    }
    // Views / Small System / document fonts: set only when the pixel font is installed, else the old look stays.
    const rest = ", 'RetroBoot Small', Geneva, Verdana, sans-serif";
    const views = a.views || VIEWS_DEFAULT, small = a.small || SMALL_DEFAULT;
    const vars = [
      ["--m3-views-font", fontReady(views) ? views + rest : ""], ["--m3-views-ls", fontReady(views) ? "0px" : ""],
      // Names sit in 13px label boxes with the baseline 10px down, as on Mac OS 9.
      ["--m3-views-lh", fontReady(views) ? (/Monaco Pixel 10/.test(views) ? "13px" : "12px") : ""],
      ["--m3-small-font", fontReady(small) ? small + rest : ""], ["--m3-small-ls", fontReady(small) ? "0px" : ""],
      ["--m3-doc-font", fontReady(DOC_FONT) ? DOC_FONT + rest : ""], ["--m3-doc-lh", fontReady(DOC_FONT) ? "16px" : ""],
      // Large System Font (window titles): Charcoal 12, or Chicago 12 if chosen; Geneva style keeps RetroBoot.
      ["--m3-large-font", (() => { const sp = /Chicago/.test(a.font || "") ? "12px 'Chicago Pixel 12'" : a.font ? "" : "12px 'Charcoal Pixel'";
        return sp && fontReady(sp) ? sp + ", 'RetroBoot System', Charcoal, Geneva, sans-serif" : ""; })()],
      // Body text in windows (Geneva 10) and small labels (Geneva 9), as on Mac OS 9.
      ["--m3-text-font", fontReady(VIEWS_DEFAULT) ? VIEWS_DEFAULT + rest : ""],
      ["--m3-label-font", fontReady(SMALL_DEFAULT) ? SMALL_DEFAULT + rest : ""],
      // Stickies notes: Geneva 9 with 12px lines, as on Mac OS 9.
      ["--m3-note-face", fontReady(SMALL_DEFAULT) ? "'Geneva Pixel 9', 'RetroBoot Small', Geneva, Verdana, sans-serif" : ""],
      ["--m3-note-size", fontReady(SMALL_DEFAULT) ? "9px" : ""], ["--m3-note-lh", fontReady(SMALL_DEFAULT) ? "12px" : ""],
    ];
    for (const [prop, val] of vars) {
      if (val) { if (st.getPropertyValue(prop) !== val) st.setProperty(prop, val); }
      else if (st.getPropertyValue(prop)) st.removeProperty(prop);
    }
  }
  applyAppearance();
  // Home Assistant re-applies its theme now and then; put our choices back.
  setInterval(applyAppearance, 3000);

  const STYLE = `
    .acc-list { background: #fff; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff; overflow: auto; font: var(--m3-text-font, 12px ${SMALL}); line-height: 18px; }
    .acc-list .row { display: flex; align-items: center; gap: 6px; padding: 0 6px; height: 20px; cursor: default; white-space: nowrap; }
    .acc-list .row ha-icon { --mdc-icon-size: 16px; flex: none; }
    .acc-list .row .sub { color: #777; overflow: hidden; text-overflow: ellipsis; }
    .acc-list .row.sel { background: var(--m3-menubar-highlight, #333399); color: #fff; }
    .acc-list .row.sel .sub { color: #ddd; }
    .acc-list .empty { padding: 6px; color: #777; }
    .acc-label { font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; margin-bottom: 4px; }
    .acc-note { font: var(--m3-text-font, 12px ${SMALL}); line-height: 15px; color: #222; }

    /* Chooser */
    .chz { display: grid; grid-template-columns: 150px 1fr; grid-template-rows: 1fr auto; gap: 10px 12px; height: 100%; box-sizing: border-box; }
    .chz .left { display: flex; flex-direction: column; min-height: 0; }
    .chz .left .acc-list { flex: 1; }
    .chz .left .row { height: 54px; flex-direction: column; justify-content: center; gap: 2px; }
    .chz .left .row ha-icon { --mdc-icon-size: 30px; }
    .chz .right { display: flex; flex-direction: column; min-height: 0; }
    .chz .right .acc-list { flex: 1; }
    .chz .foot { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; border-top: 1px solid #888; box-shadow: 0 1px 0 #fff inset; padding-top: 8px; }
    .chz .foot .acc-note { flex: 1; }

    /* Note Pad (drawn from a Mac OS 9 screenshot) */
    .np9 { display: flex; flex-direction: column; height: 100%; background: #dddddd; padding: 0 0 0 0; box-sizing: border-box; }
    .np9 > .main { position: relative; flex: 1; min-height: 0; display: flex; border: 1px solid #000; background: #fff; }
    .np9 > .main > textarea { flex: 1; min-width: 0; resize: none; border: 0; outline: none; background: #fff; color: #000;
      font: var(--m3-text-font, 12px ${SMALL}); line-height: 15px; padding: 4px 4px 30px 4px; box-sizing: border-box; user-select: text; -webkit-user-select: text; cursor: text; }
    .np9 .pg { position: absolute; left: 0; right: 15px; bottom: 5px; text-align: center; font: var(--m3-text-font, 12px ${SMALL}); line-height: 14px; color: #000; pointer-events: none; }
    .np9 .ear { position: absolute; left: 0; bottom: -1px; width: 24px; height: 25px; cursor: pointer; background: var(--np-ear) 0 0 / 24px 25px no-repeat; }
    /* The edges of the pages underneath, then the bottom line. */
    .np9 .stack { flex: none; height: 6px; margin-right: 15px;
      background: linear-gradient(#eeeeee 0 1px, #444444 1px 2px, #eeeeee 2px 3px, #444444 3px 4px, #eeeeee 4px 5px, #000000 5px 6px);
      border-left: 1px solid #000; border-right: 1px solid #000; }
    /* Key Caps */
    .kc { display: flex; flex-direction: column; gap: 10px; height: 100%; box-sizing: border-box; }
    .kc .out { height: 24px; line-height: 24px; padding: 0 6px; background: #fff; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff;
      font: var(--m3-large-font, 15px ${FONT}); line-height: 24px; white-space: pre; overflow: hidden; text-align: right; }
    .kc .kb { display: flex; flex-direction: column; gap: 3px; padding: 6px; background: #c8c8c8; border: 1px solid #555; box-shadow: inset 1px 1px 0 #eee, inset -1px -1px 0 #888; }
    .kc .r { display: flex; gap: 3px; }
    .kc .k { flex: none; width: 28px; height: 26px; box-sizing: border-box; display: flex; align-items: center; justify-content: center;
      background: #f2f2f2; border: 1px solid #333; border-radius: 3px; box-shadow: inset -1px -2px 0 #aaa, inset 1px 1px 0 #fff;
      font: var(--m3-large-font, 13px ${FONT}); line-height: 14px; color: #000; cursor: pointer; user-select: none; }
    .kc .k.mod { font: 10px/12px ${SMALL}; color: #333; }
    .kc .k.down, .kc .k.on { background: #333; color: #fff; box-shadow: none; }
    .kc .acc-note { text-align: center; }

    /* Extensions Manager */
    .xm { display: flex; flex-direction: column; gap: 8px; height: 100%; box-sizing: border-box; }
    .xm .acc-list { flex: 1; min-height: 0; }
    .xm .hd, .xm .acc-list .row { display: grid; grid-template-columns: 30px 1fr 170px; gap: 6px; align-items: center; }
    .xm .hd { padding: 0 7px; font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; }
    .xm .acc-list .row { cursor: pointer; }
    .xm .acc-list .row:nth-child(odd) { background: #f1f1f8; }
    .xm .acc-list .row .sub { font-size: 11px; }
    .xm .foot { display: flex; align-items: center; gap: 8px; }
    .xm .foot .acc-note { flex: 1; }

    /* Appearance */
    .ap .line { display: grid; grid-template-columns: 130px 1fr; gap: 8px; align-items: center; margin: 6px 0; }
    .ap .line > b { font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; font-weight: 400; text-align: right; }
    .ap select { font: var(--m3-text-font, 12px ${SMALL}); line-height: 16px; }
    .ap .sw { display: flex; gap: 4px; flex-wrap: wrap; }
    .ap .sw i { width: 18px; height: 18px; border: 1px solid #000; box-sizing: border-box; cursor: pointer; }
    .ap .sw i.on { outline: 2px solid #000; outline-offset: 1px; }
    .ap .sample { display: inline-block; padding: 1px 8px; background: var(--m3-menubar-highlight, #333399); color: #fff; font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; }
  `;

  // ---- Chooser -------------------------------------------------------------------------------------
  // Saves the choice to the keys the other files read: iTunes (m3-itunes-speaker), QuickTime Player
  // (m3-qt-player) and the Control Strip's Sound module (m3-cs-speaker).
  function chooser(from) {
    F().window({
      key: "app:chooser", title: "Chooser", w: 470, h: 300, minW: 400, os9: "menu-chooser",
      build(c) {
        c.innerHTML = `<div class="face"><div class="chz">
          <div class="left"><div class="acc-list"></div></div>
          <div class="right"><div class="acc-label">Select a speaker:</div><div class="acc-list"></div></div>
          <div class="foot"><span class="acc-note"></span></div></div></div>`;
        const left = c.querySelector(".left .acc-list"), right = c.querySelector(".right .acc-list"), note = c.querySelector(".foot .acc-note");
        let kind = lsGet("m3-itunes-speaker") ? "speakers" : "computer";
        let sig = "";
        const choose = (id) => {
          lsSet("m3-itunes-speaker", id);
          if (id) { lsSet("m3-qt-player", id); lsSet("m3-cs-speaker", id); }
          window.dispatchEvent(new CustomEvent("m3-speaker-changed", { detail: { entity_id: id } }));
          // QuickTime Player reads its speaker when it opens.
          const f = F();
          if (id && f.isOpen("app:quicktime")) { f.close("app:quicktime"); f.launch("quicktime"); }
          sig = ""; draw();
        };
        const drawLeft = () => {
          left.textContent = "";
          for (const [k, label, ic] of [["computer", "This Computer", "mdi:laptop"], ["speakers", "Speakers", "mdi:speaker"]]) {
            const r = document.createElement("div"); r.className = "row" + (kind === k ? " sel" : "");
            r.append(icon(ic, kind === k ? "#fff" : "#333")); const s = document.createElement("span"); s.textContent = label; r.appendChild(s);
            r.addEventListener("click", () => { kind = k; sig = ""; drawLeft(); draw(); });
            left.appendChild(r);
          }
        };
        const draw = () => {
          const h = H(); if (!h) return;
          const cur = lsGet("m3-itunes-speaker");
          const ids = Object.keys(h.states).filter((k) => k.startsWith("media_player.") && h.states[k].state !== "unavailable")
            .sort((a, b) => nameOf(h, a).localeCompare(nameOf(h, b)));
          const s2 = kind + "|" + cur + "|" + ids.map((k) => k + h.states[k].state).join(",");
          if (s2 === sig) return; sig = s2;
          right.textContent = "";
          if (kind === "computer") {
            const r = document.createElement("div"); r.className = "row" + (!cur ? " sel" : "");
            r.append(icon("mdi:laptop", !cur ? "#fff" : "#333")); const s = document.createElement("span"); s.textContent = "This computer's speakers"; r.appendChild(s);
            r.addEventListener("click", () => choose(""));
            right.appendChild(r);
          } else if (!ids.length) {
            right.innerHTML = `<div class="empty">No speakers found.</div>`;
          } else {
            const names = {}; for (const id of ids) names[nameOf(h, id)] = (names[nameOf(h, id)] || 0) + 1;
            for (const id of ids) {
              const on = id === cur, st = h.states[id].state;
              const r = document.createElement("div"); r.className = "row" + (on ? " sel" : "");
              r.append(icon("mdi:speaker", on ? "#fff" : "#333"));
              const n = document.createElement("span"); n.textContent = nameOf(h, id); r.appendChild(n);
              const sub = document.createElement("span"); sub.className = "sub";
              sub.textContent = names[nameOf(h, id)] > 1 ? `${id.slice(13)} · ${st}` : st; r.appendChild(sub);
              r.addEventListener("click", () => choose(id));
              right.appendChild(r);
            }
          }
          note.textContent = cur
            ? `iTunes, QuickTime Player and the Control Strip's Sound module play to ${nameOf(h, cur)}.`
            : "iTunes plays through this computer. QuickTime Player and the Sound module keep their last speaker.";
        };
        drawLeft(); draw();
        return draw;
      },
    }, from);
  }

  // ---- Note Pad --------------------------------------------------------------------------------------
  const NP_KEY = "m3-notepad", NP_PAGES = 8;
  let npData = null, npSaveT = 0;
  // Reads Note Pad pages from Home Assistant user data (falls back to localStorage).
  async function npLoad() {
    if (npData) return npData;
    let v = null;
    try { const r = await H().callWS({ type: "frontend/get_user_data", key: NP_KEY }); if (r && r.value) v = r.value; } catch (e) { /* fall back */ }
    if (!v) { try { v = JSON.parse(lsGet(NP_KEY, "null")); } catch (e) { v = null; } }
    npData = { page: 0, pages: Array.from({ length: NP_PAGES }, (_, i) => (v && v.pages && v.pages[i]) || "") };
    if (v && Number.isInteger(v.page)) npData.page = Math.min(NP_PAGES - 1, Math.max(0, v.page));
    return npData;
  }
  // Saves Note Pad pages to Home Assistant user data and localStorage.
  function npSave() {
    clearTimeout(npSaveT);
    npSaveT = setTimeout(() => {
      lsSet(NP_KEY, JSON.stringify(npData));
      try { H().callWS({ type: "frontend/set_user_data", key: NP_KEY, value: npData }).catch(() => {}); } catch (e) { /* local copy kept */ }
    }, 700);
  }
  // The folded page corner (24x25): a diagonal fold shaded #444 → #ddd over the page beneath (#eee).
  const EAR = (() => {
    const shade = (k) => (k === 0 ? "#444444" : k === 1 ? "#888888" : k === 2 ? "#999999" : k === 3 ? "#aaaaaa" : k <= 6 ? "#bbbbbb" : k <= 9 ? "#cccccc" : "#dddddd");
    let r = "<rect x='0' y='0' width='24' height='25' fill='#eeeeee'/><rect x='0' y='0' width='24' height='1' fill='#000'/><rect x='23' y='0' width='1' height='24' fill='#000'/>";
    for (let y = 1; y < 24; y++) for (let x = y - 1; x < 23; x++) r += `<rect x='${x}' y='${y}' width='1' height='1' fill='${shade(x - y + 1)}'/>`;
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='25' shape-rendering='crispEdges'>${r}</svg>`)}")`;
  })();
  // Note Pad icon, 32x32 pixel art copied from the Mac OS 9 icon (0-6 = palette, "." = clear).
  const NOTEPAD_ICON = (() => {
    const pal = ["000000", "eeeeee", "ffffff", "f7cea0", "ccccfb", "cccccc", "888888"];
    const rows = [
      "...000.000.000.000.000.000......",
      ".00102010201020102010201010000..",
      ".01110111011101110111011111110..",
      ".01110101010101010101010111110..",
      ".01111001100110011001100111110..",
      ".01111131111111111111111111110..",
      ".01111131111111111111111111110..",
      ".04444434444444444444444444440..",
      ".01111131111111111111111111110..",
      ".01111131111111111111111111110..",
      ".01111131111111111111111111110..",
      ".04444434444444444444444444440..",
      ".01111131111111111111111111110..",
      ".01111131111111111111111111110..",
      ".01111131111111111111111111110..",
      ".04444434444444444444444444440..",
      ".01111131111111111111111111110..",
      ".01111131111111111111111111110..",
      ".01111131111111111111111111110..",
      ".04444434444444444444444444440..",
      ".01111131111111111111111111110..",
      ".01111131111111111111111111110..",
      ".00000031111111111111111111110..",
      ".00555034444444444444444444440..",
      ".05055031111111111111111111110..",
      ".05505031111111111111111111110..",
      ".05550031111111111111111111110..",
      ".05555000000000000000000000000..",
      ".05555555555555555555555555550..",
      ".00000000000000000000000000000..",
      ".06666666666666666666666666660..",
      ".00000000000000000000000000000..",
    ];
    let r = "";
    rows.forEach((row, y) => { for (let x = 0; x < row.length;) { let n = 1; while (x + n < row.length && row[x + n] === row[x]) n++; if (row[x] !== ".") r += `<rect x='${x}' y='${y}' width='${n}' height='1' fill='#${pal[+row[x]]}'/>`; x += n; } });
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' shape-rendering='crispEdges'>${r}</svg>`)}")`;
  })();
  // Note Pad window: 8 pages, folded-corner page turning, Mac scroll bar.
  function notePad(from) {
    F().window({
      key: "app:notepad", title: "Note Pad", w: 236, h: 303, minW: 160,
      build(c, win) {
        c.innerHTML = `<div class="np9"><div class="main"><textarea spellcheck="false"></textarea><div class="vbar"></div><div class="pg"></div><div class="ear" title="Turn the page"></div></div><div class="stack"></div></div>`;
        c.querySelector(".ear").style.setProperty("--np-ear", EAR);
        const ta = c.querySelector("textarea"), pg = c.querySelector(".pg");
        ta.addEventListener("pointerdown", (e) => e.stopPropagation());
        ta.addEventListener("keydown", (e) => e.stopPropagation());
        const show = () => { ta.value = npData.pages[npData.page]; pg.textContent = String(npData.page + 1); };
        const turn = (d) => { npData.page = (npData.page + d + NP_PAGES) % NP_PAGES; show(); npSave(); };
        // Like Mac OS 9: click the folded corner for the next page, the page beneath it for the previous one.
        const ear = c.querySelector(".ear");
        ear.addEventListener("pointerdown", (e) => e.stopPropagation());
        ear.addEventListener("click", (e) => {
          e.stopPropagation();
          const r = ear.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
          turn(x >= y - 1 ? 1 : -1);
        });
        ta.addEventListener("input", () => { npData.pages[npData.page] = ta.value; npSave(); });
        ta.disabled = true;
        npLoad().then(() => { ta.disabled = false; show(); setTimeout(() => ta.focus(), 200); });
        win.spec.onClose = () => { if (npData) { clearTimeout(npSaveT); npSaveT = 0; lsSet(NP_KEY, JSON.stringify(npData)); try { H().callWS({ type: "frontend/set_user_data", key: NP_KEY, value: npData }).catch(() => {}); } catch (e) { /* ignore */ } } };
        return null;
      },
    }, from);
  }

  // ---- Key Caps -------------------------------------------------------------------------------------
  const KC_ROWS = [
    [["Backquote", "`", "~"], ["Digit1", "1", "!"], ["Digit2", "2", "@"], ["Digit3", "3", "#"], ["Digit4", "4", "$"], ["Digit5", "5", "%"], ["Digit6", "6", "^"],
      ["Digit7", "7", "&"], ["Digit8", "8", "*"], ["Digit9", "9", "("], ["Digit0", "0", ")"], ["Minus", "-", "_"], ["Equal", "=", "+"], ["Backspace", "delete", null, 50]],
    [["Tab", "tab", null, 44], ..."qwertyuiop".split("").map((ch) => [`Key${ch.toUpperCase()}`, ch, ch.toUpperCase()]), ["BracketLeft", "[", "{"], ["BracketRight", "]", "}"], ["Backslash", "\\", "|", 34]],
    [["CapsLock", "caps lock", null, 52], ..."asdfghjkl".split("").map((ch) => [`Key${ch.toUpperCase()}`, ch, ch.toUpperCase()]), ["Semicolon", ";", ":"], ["Quote", "'", "\""], ["Enter", "return", null, 57]],
    [["ShiftLeft", "shift", null, 68], ..."zxcvbnm".split("").map((ch) => [`Key${ch.toUpperCase()}`, ch, ch.toUpperCase()]), ["Comma", ",", "<"], ["Period", ".", ">"], ["Slash", "/", "?"], ["ShiftRight", "shift", null, 74]],
    [["Space", "", null, 220]],
  ];
  // Key Caps window: on-screen keyboard that lights up as keys are pressed.
  function keyCaps(from) {
    F().window({
      key: "app:keycaps", title: "Key Caps", w: 520, h: 262, minW: 520, noSize: true, os9: "menu-key-caps",
      build(c, win) {
        c.innerHTML = `<div class="face"><div class="kc"><div class="out"></div><div class="kb"></div><div class="acc-note">Type, or click the keys. Hold Shift to see the other characters.</div></div></div>`;
        const out = c.querySelector(".out"), kb = c.querySelector(".kb");
        let text = "", shift = false, caps = false;
        const keys = {};
        for (const row of KC_ROWS) {
          const r = document.createElement("div"); r.className = "r";
          if (row.length === 1) r.style.justifyContent = "center";
          for (const [code, lo, hi, w] of row) {
            const k = document.createElement("div"); k.className = "k" + (hi === null ? " mod" : "");
            if (w) k.style.width = `${w}px`;
            k.dataset.lo = lo; if (hi) k.dataset.hi = hi;
            k.addEventListener("click", (e) => { e.stopPropagation(); press(code, null); flash(code); });
            r.appendChild(k); keys[code] = k;
          }
          kb.appendChild(r);
        }
        const label = () => {
          for (const [code, k] of Object.entries(keys)) {
            const lo = k.dataset.lo, hi = k.dataset.hi;
            const letter = /^Key[A-Z]$/.test(code);
            k.textContent = hi ? ((shift !== (caps && letter)) ? hi : lo) : lo;
          }
          keys.ShiftLeft.classList.toggle("on", shift); keys.ShiftRight.classList.toggle("on", shift); keys.CapsLock.classList.toggle("on", caps);
        };
        const render = () => { out.textContent = text.slice(-60) || " "; };
        const press = (code, typed) => {
          if (code === "ShiftLeft" || code === "ShiftRight") { if (typed === null) { shift = !shift; label(); } return; }
          if (code === "CapsLock") { caps = !caps; label(); return; }
          if (code === "Backspace") text = text.slice(0, -1);
          else if (code === "Enter") text = "";
          else if (code === "Tab") text += "    ";
          else if (code === "Space") text += " ";
          else if (typed != null) text += typed;
          else { const k = keys[code]; if (k) text += k.textContent; if (shift && typed === null) { shift = false; label(); } }
          render();
        };
        const flash = (code) => { const k = keys[code]; if (!k) return; k.classList.add("down"); setTimeout(() => k.classList.remove("down"), 120); };
        const front = () => F().frontKey() === win.key;
        const onDown = (e) => {
          if (!front() || e.metaKey || e.ctrlKey || e.altKey) return;
          const t = e.composedPath()[0]; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""))) return;
          if (!keys[e.code]) return;
          e.preventDefault();
          if (e.code === "ShiftLeft" || e.code === "ShiftRight") { if (!shift) { shift = true; label(); } keys[e.code].classList.add("down"); return; }
          if (e.code === "CapsLock") { caps = e.getModifierState ? e.getModifierState("CapsLock") : !caps; label(); flash("CapsLock"); return; }
          keys[e.code].classList.add("down");
          let ch = e.key.length === 1 ? e.key : undefined;
          const k0 = keys[e.code];
          if (ch && e.shiftKey && k0.dataset.hi && ch === k0.dataset.lo) ch = k0.dataset.hi;
          press(e.code, ch);
        };
        const onUp = (e) => {
          const k = keys[e.code]; if (k) k.classList.remove("down");
          if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && shift) { shift = false; label(); }
        };
        window.addEventListener("keydown", onDown, true);
        window.addEventListener("keyup", onUp, true);
        win.spec.onClose = () => { window.removeEventListener("keydown", onDown, true); window.removeEventListener("keyup", onUp, true); };
        label(); render();
        return null;
      },
    }, from);
  }

  // ---- Extensions Manager -----------------------------------------------------------------------------
  // Each listed file checks m3-extensions-off when the page loads, so changes need a restart (reload).
  const EXTENSIONS = [
    ["startup", "Startup Screen", "platinum-startup.js"],
    ["controlstrip", "Control Strip", "platinum-control-strip.js"],
    ["desktopicons", "Desktop Icons", "platinum-desktop-icons.js"],
    ["extras", "Desktop Extras (cursors, right-click menus, shortcuts)", "platinum-desktop-extras.js"],
    ["balloons", "Balloon Help", "platinum-balloons.js"],
    ["scrollbars", "Scroll Bars", "platinum-scrollbars.js"],
    ["alerts", "Notification Alerts", "platinum-alerts.js"],
    ["titlebars", "Platinum Title Bars", "platinum-title-bars.js"],
    ["corners", "Square Corners", "platinum-square-corners.js"],
    ["details", "Platinum Details", "platinum-details.js"],
    ["rain", "Digital Rain", "digital-rain.js"],
    ["terminal", "Terminal Text", "platinum-terminal-text.js"],
  ];
  const offList = () => lsGet("m3-extensions-off").split(",").filter(Boolean);
  // Extensions Manager control panel: checkboxes write m3-extensions-off; Restart reloads.
  function extensionsManager(from) {
    const atLoad = offList().sort().join(",");
    F().window({
      key: "panel:extensions", title: "Extensions Manager", w: 470, h: 360, minW: 420,
      build(c) {
        c.innerHTML = `<div class="face"><div class="xm"><div class="hd"><span>On</span><span>Name</span><span>File</span></div><div class="acc-list"></div>
          <div class="foot"><span class="acc-note"></span><span class="btn sm rv">Revert</span><span class="btn sm def rs">Restart</span></div></div></div>`;
        const list = c.querySelector(".acc-list"), note = c.querySelector(".acc-note");
        const draw = () => {
          const off = offList();
          list.textContent = "";
          for (const [id, name, file] of EXTENSIONS) {
            const r = document.createElement("div"); r.className = "row";
            r.innerHTML = `<span class="chk${off.includes(id) ? "" : " on"}"><i></i></span><span></span><span class="sub"></span>`;
            r.children[1].textContent = name; r.children[2].textContent = file;
            r.addEventListener("click", () => {
              const o = offList(); const i = o.indexOf(id);
              if (i >= 0) o.splice(i, 1); else o.push(id);
              lsSet("m3-extensions-off", o.join(",")); draw();
            });
            list.appendChild(r);
          }
          const changed = offList().sort().join(",") !== atLoad;
          note.textContent = changed ? "Restart to apply your changes." : `${EXTENSIONS.length - off.length} of ${EXTENSIONS.length} on. Settings are for this browser.`;
        };
        c.querySelector(".rv").addEventListener("click", () => { lsSet("m3-extensions-off", atLoad); draw(); });
        c.querySelector(".rs").addEventListener("click", () => location.reload());
        draw();
        return null;
      },
    }, from);
  }

  // ---- Appearance -------------------------------------------------------------------------------------
  function appearancePanel(from) {
    F().window({
      key: "panel:appearance", title: "Appearance", w: 400, h: 350, minW: 360,
      build(c) {
        c.innerHTML = `<div class="face ap">
          <div class="grp"><span class="gl">Appearance</span>
            <div class="line"><b>Highlight Color:</b><div class="sw"></div></div>
            <div class="line"><b></b><span><span class="sample">Selected text</span></span></div></div>
          <div class="grp"><span class="gl">Fonts</span>
            <div class="line"><b>Large System Font:</b><select class="fld fo"></select></div>
            <div class="line"><b>Small System Font:</b><select class="fld fs"></select></div>
            <div class="line"><b>Views Font:</b><select class="fld fv"></select></div></div>
          <div class="grp"><span class="gl">Desktop</span>
            <div class="line"><b>Picture:</b><span><span class="btn sm dp">Desktop Pictures…</span></span></div></div>
          <div class="acc-note">Settings are for this browser.</div></div>`;
        const save = (patch) => { const a = { ...appearance(), ...patch }; for (const k of Object.keys(a)) if (!a[k]) delete a[k]; lsSet(APPEAR, Object.keys(a).length ? JSON.stringify(a) : ""); applyAppearance(); window.dispatchEvent(new Event("m3-appearance-changed")); draw(); };
        const sw = c.querySelector(".sw"), fo = c.querySelector(".fo");
        for (const [n, v] of FONTS) { const o = document.createElement("option"); o.textContent = n; o.value = v; fo.appendChild(o); }
        fo.addEventListener("pointerdown", (e) => e.stopPropagation());
        fo.addEventListener("change", () => save({ font: fo.value }));
        const fs = c.querySelector(".fs"), fv = c.querySelector(".fv");
        for (const [sel, list, key] of [[fs, SMALLS, "small"], [fv, VIEWS, "views"]]) {
          for (const [n, v] of list) { const o = document.createElement("option"); o.textContent = n; o.value = v; sel.appendChild(o); }
          sel.addEventListener("pointerdown", (e) => e.stopPropagation());
          sel.addEventListener("change", () => save({ [key]: sel.value }));
        }
        c.querySelector(".dp").addEventListener("click", () => window.dispatchEvent(new CustomEvent("m3-show-card", { detail: { tag: "platinum-desktop-card" } })));
        const draw = () => {
          const a = appearance();
          sw.textContent = "";
          for (const [n, v] of HILITES) {
            const i = document.createElement("i"); i.title = n; i.style.background = v || "#333399";
            if ((a.hilite || "") === v) i.className = "on";
            i.addEventListener("click", () => save({ hilite: v }));
            sw.appendChild(i);
          }
          fo.value = a.font || "";
          fs.value = a.small || ""; fv.value = a.views || "";
        };
        draw();
        return null;
      },
    }, from);
  }

  // ---- Register -----------------------------------------------------------------------------------------
  function setup() {
    const f = F();
    f.addStyle(STYLE);
    f.register({ id: "chooser", name: "Chooser", open: chooser, icon: "mdi:printer", color: "#5a4fb0", os9: "app-chooser" });
    f.register({ id: "notepad", name: "Note Pad", open: notePad, icon: "mdi:notebook-outline", color: "#c9a400", os9: NOTEPAD_ICON });
    f.register({ id: "keycaps", name: "Key Caps", open: keyCaps, icon: "mdi:keyboard", color: "#333399", os9: "app-keycaps" });
    if (f.panels) {
      for (const p of [
        { id: "appearance", name: "Appearance", icon: "mdi:palette", color: "#c040b8", open: appearancePanel },
        { id: "extensions", name: "Extensions Manager", icon: "mdi:puzzle-outline", color: "#2a8a3a", open: extensionsManager },
      ]) if (!f.panels.some((x) => x.id === p.id)) f.panels.push(p);
      f.panels.sort((a, b) => a.name.localeCompare(b.name));
    }
  }
  if (window.__m3Finder) setup(); else window.addEventListener("m3-finder-ready", setup, { once: true });
})();
