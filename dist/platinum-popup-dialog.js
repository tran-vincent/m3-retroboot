// M3 popup dialog: restyles M3 Cards popups (custom:m3-popup-card) as a Mac OS 9
// notification dialog — pale yellow message area, dotted grip strip on the left
// with the close box, a 1px black frame and an alert icon at the top left of the
// message (original artwork). Only where the active theme sets
// `m3-window-cards: "1"` (M3 RetroBoot). The popup's title is the message; a
// popup with no title and no cards shows a short default message. Optional card
// option `message:` adds a second paragraph.
// Presence: with `person: person.x` on the popup card, the message follows that
// person (home_message / away_message, {name} = their name) with the time of the
// last change underneath, and the popup opens by itself in any browser showing
// that view when the person arrives home or leaves (set auto_open: false to stop
// that). Changes from or to unavailable/unknown are ignored.
// To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-popup-dialog.js?v=N.
// Depends on: Theme switch m3-window-cards. Styles M3 Cards popups.
// Provides (window globals): window.__m3PopupDialog.
//
// Code map (in file order):
//   collect — Finds M3 popup cards on the page.
//   dress — Applies the Mac OS 9 dialog look to one popup.
//   personMessage — Builds the Who's Home message for the popup's person.
//   cards — Lists the popup's inner cards.
//   watch — Watches for popups opening.
//   sync — Re-applies when the theme / page changes.
//
// Debugging:
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3PopupDialog) return;
  window.__m3PopupDialog = true;

  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  // Original 32x32 alert icon: a dog-eared lavender document with a black alert balloon.
  const ICON = `data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32' shape-rendering='crispEdges'>" +
    "<path d='M5 2 H19 L26 9 V30 H5 Z' fill='#ccccff' stroke='#000' stroke-width='1'/>" +
    "<path d='M19 2 V9 H26' fill='#ffffff' stroke='#000' stroke-width='1'/>" +
    "<rect x='6' y='3' width='1' height='26' fill='#ffffff'/>" +
    "<g fill='#6666cc'><rect x='9' y='12' width='9' height='1'/><rect x='9' y='15' width='13' height='1'/><rect x='9' y='18' width='11' height='1'/></g>" +
    "<path d='M14 20 H30 V30 H21 L18 32 L18 30 H14 Z' fill='#000'/>" +
    "<rect x='21' y='21' width='2' height='5' fill='#ffff66'/><rect x='21' y='27' width='2' height='2' fill='#ffff66'/>" +
    "</svg>")}`;
  // Pixel-exact pieces of the Mac OS 9 notification frame, measured from the user's
  // screenshot (true colors: the screenshot's 248s are #ffffff etc.).
  const PX = { B: "#ffffff", C: "#888888", D: "#cccccc", E: "#999999", F: "#222222", G: "#aaaaaa", H: "#dddddd", I: "#eeeeee", J: "#777777" };
  const pix = (rows) => {
    let r = "";
    rows.forEach((row, y) => [...row].forEach((ch, x) => { r += `<rect x='${x}' y='${y}' width='1' height='1' fill='${PX[ch]}'/>`; }));
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${rows[0].length}' height='${rows.length}' shape-rendering='crispEdges'>${r}</svg>`)}")`;
  };
  // Close box (top of the strip): sunken edge, black square, shaded face.
  const CLOSEBOX = pix([
    "CCCCCCCCCD", "CFFFFFFFFB", "CFBDDDDDFB", "CFDEEGDCFB", "CFDEGDHCFB",
    "CFDGDHICFB", "CFDDHIBCFB", "CFDCCCCCFB", "CFFFFFFFFB", "DBBBBBBBBB"]);
  // Bottom box: same, with two black lines running top to bottom (three light bars).
  const GRIPBOX = pix([
    "CCCCCCCCCD", "CFFFFFFFFB", "CFBFDFDDFB", "CFDFEFDCFB", "CFDFGFHCFB",
    "CFDFDFICFB", "CFDFHFBCFB", "CFDFCFCCFB", "CFFFFFFFFB", "DBBBBBBBBB"]);
  // Strip dots: 3x3 tile, white dot with a dark dot below-right.
  const DOTS = pix(["BDD", "DJD", "DDD"]);

  const CSS = `
    dialog { background: transparent !important; }
    dialog::backdrop { background: rgba(0, 0, 0, 0.12) !important; backdrop-filter: none !important; }
    /* Frame: 1px black line, raised 2px band (white outer edge top/left, #999 outer edge
       bottom/right), the message well sunk into it, and a 1px black drop shadow. */
    .sheet {
      /* Whole-pixel position and size so the 1px lines stay crisp */
      position: fixed !important; right: auto !important; bottom: auto !important; transform: none !important;
      left: 12px !important; top: 160px !important;
      left: round(down, calc(50vw - min(280px, 50vw - 12px)), 1px) !important;
      top: round(down, max(96px, 20vh), 1px) !important;
      width: 560px !important; width: round(down, min(560px, 100vw - 24px), 2px) !important; max-width: none !important;
      height: auto !important; max-height: calc(100vh - 140px) !important; min-height: 0 !important;
      margin: 0 !important; box-sizing: border-box !important;
      padding: 2px 2px 2px 12px !important;
      border-radius: 0 !important; border: 1px solid #000000 !important;
      /* Bevels as 1px lines so the corners stay #ccc, exactly like the original:
         outer band (white top/left, gray bottom/right) and the ring round the message well
         (gray top/left, white bottom/right). */
      background:
        linear-gradient(#fff, #fff) 0 0 / calc(100% - 1px) 1px no-repeat,
        linear-gradient(#fff, #fff) 0 0 / 1px calc(100% - 1px) no-repeat,
        linear-gradient(#999, #999) 1px 100% / calc(100% - 1px) 1px no-repeat,
        linear-gradient(#999, #999) 100% 1px / 1px calc(100% - 1px) no-repeat,
        linear-gradient(#999, #999) 11px 1px / calc(100% - 13px) 1px no-repeat,
        linear-gradient(#999, #999) 11px 1px / 1px calc(100% - 3px) no-repeat,
        linear-gradient(#fff, #fff) 12px calc(100% - 1px) / calc(100% - 13px) 1px no-repeat,
        linear-gradient(#fff, #fff) calc(100% - 1px) 2px / 1px calc(100% - 3px) no-repeat,
        #cccccc !important;
      backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
      box-shadow: 1px 1px 0 #000000 !important;
      color: #000000 !important; overflow: visible !important;
      display: flex !important; flex-direction: column !important;
      font: var(--m3-large-font, 15px ${FONT}); line-height: 20px; font-synthesis: none; letter-spacing: normal;
    }
    /* Dotted strip between the two boxes (2px plain gap above and below) */
    .sheet::before {
      content: ""; position: absolute; left: 1px; width: 10px; top: 13px; bottom: 13px;
      background: ${DOTS} 1px 0 / 3px 3px repeat; image-rendering: pixelated;
    }
    /* Box at the bottom of the strip (decoration, like the original) */
    .sheet::after {
      content: ""; position: absolute; left: 1px; bottom: 1px; width: 10px; height: 10px;
      background: ${GRIPBOX} 0 0 / 10px 10px no-repeat; image-rendering: pixelated;
    }
    .grip-zone { display: none !important; }
    .body {
      position: static !important; flex: 1 1 auto; min-height: 0;
      padding: 12px 16px 14px 12px !important; overflow: auto !important; margin: 0 !important;
      background: #ffffcc !important; border: 1px solid #000000 !important; border-radius: 0 !important;
      box-shadow: none !important;
    }
    .header {
      position: static !important; display: grid !important; grid-template-columns: 32px 1fr !important;
      align-items: start !important; gap: 12px !important; padding: 0 !important; margin: 0 !important;
      min-height: 32px; background: transparent !important; border: 0 !important;
    }
    .header > :not(.m3dlg-ic):not(.m3dlg-msg):not(.close) { display: none !important; }
    .m3dlg-ic { width: 32px; height: 32px; background: url("${ICON}") center / 32px 32px no-repeat; image-rendering: pixelated; }
    .m3dlg-msg { font: var(--m3-large-font, 15px ${FONT}); line-height: 20px; color: #000000; white-space: pre-line; padding-top: 6px; }
    .m3dlg-msg .m3dlg-more { display: block; margin-top: 20px; }
    /* Close box at the top of the strip, drawn like the original notification's */
    .close {
      position: absolute !important; left: 1px !important; top: 1px !important; right: auto !important;
      width: 10px !important; height: 10px !important; min-width: 0 !important; padding: 0 !important; margin: 0 !important;
      border: 0 !important; border-radius: 0 !important; box-sizing: border-box !important;
      background: ${CLOSEBOX} 0 0 / 10px 10px no-repeat !important;
      box-shadow: none !important; image-rendering: pixelated;
      cursor: pointer; z-index: 2;
    }
    .close:active { filter: invert(1); }
    .close ha-icon { display: none !important; }
    .cards { padding: 12px 0 0 44px !important; background: transparent !important; }
    .cards:empty { display: none !important; }
  `;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS);

  const enabled = () => getComputedStyle(document.documentElement).getPropertyValue("--m3-window-cards").trim() === "1";

  // Finds M3 popup cards on the page.
  function collect(node, out, depth = 0) {
    if (!node || depth > 14) return out;
    for (const el of node.querySelectorAll("*")) {
      if (el.localName === "m3-popup-sheet") out.push(el);
      if (el.shadowRoot) collect(el.shadowRoot, out, depth + 1);
    }
    return out;
  }

  // Applies the Mac OS 9 dialog look to one popup.
  function dress(ps, on) {
    const sr = ps.shadowRoot;
    if (!sr) return;
    const has = sr.adoptedStyleSheets.includes(sheet);
    if (on && !has) sr.adoptedStyleSheets = [...sr.adoptedStyleSheets, sheet];
    if (!on && has) sr.adoptedStyleSheets = sr.adoptedStyleSheets.filter((s) => s !== sheet);
    const header = sr.querySelector(".header");
    if (!header) return;
    let ic = header.querySelector(":scope > .m3dlg-ic");
    if (!on) { if (ic) ic.remove(); header.querySelector(":scope > .m3dlg-msg")?.remove(); return; }
    if (!ic) { ic = document.createElement("div"); ic.className = "m3dlg-ic"; header.prepend(ic); }
    const host = ps.getRootNode().host;
    const cfg = (host && host._config) || {};
    const cards = sr.querySelector(".cards");
    const pm = personMessage(cfg);
    let msg = header.querySelector(":scope > .m3dlg-msg");
    if (!msg) { msg = document.createElement("div"); msg.className = "m3dlg-msg"; ic.after(msg); }
    const empty = !(cfg.title || "").trim() && !(cards && cards.children.length);
    const main = pm ? pm.main : (cfg.title || "").trim() || (empty ? "There is nothing to show here yet." : "");
    const more = pm ? pm.more : cfg.message || (empty ? "Add cards to this popup in the dashboard editor." : "");
    const key = main + "|" + more;
    if (msg.dataset.k !== key) {
      msg.dataset.k = key;
      msg.textContent = main;
      if (more) { const p = document.createElement("span"); p.className = "m3dlg-more"; p.textContent = more; msg.appendChild(p); }
    }
  }

  // ---- Presence -------------------------------------------------------------------
  const hassNow = () => (document.querySelector("home-assistant") || {}).hass;
  const BAD = ["unavailable", "unknown", ""];
  // Builds the Who's Home message for the popup's person.
  function personMessage(cfg) {
    if (!cfg.person) return null;
    const hass = hassNow();
    const st = hass && hass.states[cfg.person];
    if (!st || BAD.includes(st.state)) return null;
    const name = (st.attributes && st.attributes.friendly_name) || cfg.person.split(".")[1];
    const home = st.state === "home";
    const tpl = home ? cfg.home_message || "User “{name}” has logged in at Home."
                     : cfg.away_message || "User “{name}” has unexpectedly left the building.";
    const when = new Date(st.last_changed);
    const same = when.toDateString() === new Date().toDateString();
    const t = when.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const more = (home ? "Arrived " : "Left ") + (same ? "today at " + t : when.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }) + " at " + t) + ".";
    return { main: tpl.split("{name}").join(name), more };
  }
  // Lists the popup's inner cards.
  function cards(node, out, depth = 0) {
    if (!node || depth > 14) return out;
    for (const el of node.querySelectorAll("*")) {
      if (el.localName === "m3-popup-card") out.push(el);
      if (el.shadowRoot) cards(el.shadowRoot, out, depth + 1);
    }
    return out;
  }
  const last = {}; // person -> last good state seen in this browser
  // Watches for popups opening.
  function watch() {
    const hass = hassNow();
    if (!hass) return;
    const list = cards(document, []);
    const seen = new Set();
    for (const c of list) {
      const cfg = c._config || {};
      if (!cfg.person || seen.has(cfg.person)) continue;
      seen.add(cfg.person);
      const st = hass.states[cfg.person];
      const cur = st ? st.state : "";
      if (BAD.includes(cur)) continue; // keep the last good state; never fire on unavailable/unknown
      const prev = last[cfg.person];
      last[cfg.person] = cur;
      if (prev === undefined || (prev === "home") === (cur === "home")) continue;
      if (cfg.auto_open === false || !cfg.hash) continue;
      if (location.hash !== cfg.hash) location.hash = cfg.hash;
      else sync();
    }
  }
  setInterval(watch, 1000);

  // Re-applies when the theme / page changes.
  function sync() {
    const on = enabled();
    for (const ps of collect(document, [])) if (ps.hasAttribute("open") || ps.shadowRoot?.querySelector("dialog[open]")) dress(ps, on);
  }
  window.addEventListener("hashchange", () => { setTimeout(sync, 0); setTimeout(sync, 150); setTimeout(sync, 500); });
  window.addEventListener("location-changed", () => setTimeout(sync, 300));
  setInterval(() => { if (location.hash) sync(); }, 700);
  setTimeout(sync, 500);
})();
