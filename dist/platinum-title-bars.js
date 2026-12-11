// M3 title bars: classic Mac OS 9 Platinum window chrome for M3 Cards,
// measured from a real Mac OS 9 Finder window.
//   m3-titlebar: "1"     -> M3 heading cards become window-shaded title bars
//   m3-window-cards: "1" -> every other M3 card becomes a Platinum window with
//                           title bar, (inactive) scroll bars and a size box
// Theme settings: m3-titlebar-face, m3-titlebar-frame, m3-titlebar-font,
//   m3-titlebar-stripe-light, m3-titlebar-stripe-dark, m3-window-body,
//   m3-titlebar-closebox, m3-titlebar-zoombox, m3-titlebar-collapsebox (images).
// The collapse box (right end of each title bar) works, like a window shade:
// a window card rolls up to its title bar; a heading card folds away the cards
// below it, up to the next heading. Double-clicking a title bar does the same.
// The close box (left end) hides the card until Show All in the menu bar's
// Home Assistant menu (or a page reload). Each browser remembers what is collapsed. The other boxes, the scroll bars
// and the size box are decoration only. Tappable tiles, chips and buttons
// inside window cards are drawn as Platinum bevel buttons.
// To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-title-bars.js?v=N.
// Depends on: Theme switches m3-titlebar and m3-window-cards.
// Turn off for one browser: Control Panels > Extensions Manager > "Platinum Title Bars" (id "titlebars").
// Provides (window globals): window.__m3TitleBars, window.__m3TitleBarsApply.
// Uses (from other files): window.__m3HideCard.
// Saved settings (localStorage / Home Assistant user data): m3-extensions-off, m3-heading-card,
//     m3-shade:.
//
// Code map (in file order):
//   windowInfo — Picks a card's window title and icon.
//   closeCard — Close box: hides the card (via the menu bar's hide list).
//   addClose — Adds the close-box hit area.
//   chrome — Builds a card's Platinum frame, title bar, scroll bars and size box.
//   gridCell — Finds a card's grid cell.
//   holdsHeading — Checks whether a cell holds an M3 heading card.
//   fitCell — Sizes a cell around the window chrome.
//   setWindowShade — Collapses or expands a card (window shade).
//   toggleShade — Collapse box / title double-click handler.
//   foldGroup — Folds the cards below a heading.
//   headingShade — Heading collapse handler.
//   applyFold — Re-applies folded headings after a redraw.
//   apply — Dresses one M3 card.
//   rescan — Re-dresses every card.
//   patch — Wraps M3 card classes so new cards get dressed.
//   adoptExisting — Dresses cards already on the page at load.
//   discover — Finds M3 card classes as they are defined.
//
// Debugging:
//   • Collapsed cards are remembered as localStorage m3-shade:* keys;
//     window.__m3TitleBarsApply(card) re-dresses a card.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3TitleBars) return;
  // Extensions Manager (Control Panels) can turn this off for this browser.
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("titlebars")) return; } catch (e) { /* ignore */ }
  window.__m3TitleBars = true;

  const HEADING = "m3-heading-card";
  // Non-M3 cards that also get the window chrome (they render an <ha-card>).
  const EXTRA = ["platinum-screensaver-card", "platinum-desktop-card", "platinum-games-card", "platinum-console-card"];
  const NO_WINDOW = new Set([HEADING, "m3-nav-card"]);
  const FACE = "var(--m3-titlebar-face, #cccccc)";
  const LINE = "var(--m3-titlebar-frame, #000000)";
  const LIGHT = "var(--m3-titlebar-stripe-light, #ffffff)";
  const DARK = "var(--m3-titlebar-stripe-dark, #777777)";

  // Title bar artwork; o = inset (px). Close box left, collapse + zoom boxes right,
  // 12px of continuous pinstripes between them with Platinum end caps.
  const bar = (o) => `
      var(--m3-titlebar-closebox, none) left ${o}px top ${o}px / 13px 13px no-repeat,
      var(--m3-titlebar-collapsebox, none) right ${o}px top ${o}px / 13px 13px no-repeat,
      var(--m3-titlebar-zoombox, none) right ${o + 16}px top ${o}px / 13px 13px no-repeat,
      repeating-linear-gradient(180deg, ${LIGHT} 0 1px, transparent 1px 2px)
        left ${o + 17}px top ${o}px / 1px 12px no-repeat,
      repeating-linear-gradient(180deg, transparent 0 1px, ${DARK} 1px 2px)
        right ${o + 33}px top ${o}px / 1px 12px no-repeat,
      repeating-linear-gradient(180deg, ${LIGHT} 0 1px, ${DARK} 1px 2px)
        left ${o + 18}px top ${o}px / calc(100% - ${2 * o + 52}px) 12px no-repeat,
      ${FACE}`;

  const TITLE_FONT = `
      font: var(--m3-large-font, 14px var(--m3-titlebar-font, var(--ha-font-family-heading, inherit))) !important;
      line-height: 16px !important;
      font-weight: 400 !important;
      font-synthesis: none;
      letter-spacing: normal !important;
      color: #000000 !important;`;

  // Raised Platinum frame: black outline, white top/left and #999 bottom/right bevel,
  // plus the extra black line along the right and bottom.
  const FRAME = `
      border: 1px solid ${LINE} !important;
      border-radius: 0 !important;
      box-shadow: inset 1px 1px 0 #ffffff, inset -1px -1px 0 #999999,
                  1px 1px 0 ${LINE} !important;`;

  // Gray (inactive) scroll arrows, pixel-exact Platinum shapes in a 14px cell.
  const ARROWS = {
    up: [[6, 5, 2, 1], [5, 6, 4, 1], [4, 7, 6, 1], [3, 8, 8, 1]],
    down: [[3, 5, 8, 1], [4, 6, 6, 1], [5, 7, 4, 1], [6, 8, 2, 1]],
    left: [[8, 3, 1, 8], [7, 4, 1, 6], [6, 5, 1, 4], [5, 6, 1, 2]],
    right: [[5, 3, 1, 8], [6, 4, 1, 6], [7, 5, 1, 4], [8, 6, 1, 2]],
  };
  const svg = (w, h, body) =>
    `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${body}</svg>`
    )}")`;
  const arrow = (d) =>
    svg(14, 14, ARROWS[d].map(([x, y, w, h]) => `<rect x='${x}' y='${y}' width='${w}' height='${h}' fill='#888'/>`).join(""));
  // Size box (grow box), copied pixel for pixel from a Mac OS 9 Finder window.
  const SIZE_BOX = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='19' height='19' shape-rendering='crispEdges'><rect width='19' height='19' fill='#ccc'/><rect x='0' y='0' width='16' height='1' fill='#000'/><rect x='16' y='0' width='1' height='1' fill='#fff'/><rect x='0' y='1' width='1' height='1' fill='#000'/><rect x='1' y='1' width='16' height='1' fill='#fff'/><rect x='0' y='2' width='1' height='1' fill='#000'/><rect x='1' y='2' width='1' height='1' fill='#fff'/><rect x='0' y='3' width='1' height='1' fill='#000'/><rect x='1' y='3' width='1' height='1' fill='#fff'/><rect x='0' y='4' width='1' height='1' fill='#000'/><rect x='1' y='4' width='1' height='1' fill='#fff'/><rect x='9' y='4' width='2' height='1' fill='#fff'/><rect x='0' y='5' width='1' height='1' fill='#000'/><rect x='1' y='5' width='1' height='1' fill='#fff'/><rect x='8' y='5' width='1' height='1' fill='#fff'/><rect x='10' y='5' width='1' height='1' fill='#777'/><rect x='0' y='6' width='1' height='1' fill='#000'/><rect x='1' y='6' width='1' height='1' fill='#fff'/><rect x='7' y='6' width='1' height='1' fill='#fff'/><rect x='9' y='6' width='1' height='1' fill='#777'/><rect x='11' y='6' width='2' height='1' fill='#fff'/><rect x='0' y='7' width='1' height='1' fill='#000'/><rect x='1' y='7' width='1' height='1' fill='#fff'/><rect x='6' y='7' width='1' height='1' fill='#fff'/><rect x='8' y='7' width='1' height='1' fill='#777'/><rect x='10' y='7' width='1' height='1' fill='#fff'/><rect x='12' y='7' width='1' height='1' fill='#777'/><rect x='0' y='8' width='1' height='1' fill='#000'/><rect x='1' y='8' width='1' height='1' fill='#fff'/><rect x='5' y='8' width='1' height='1' fill='#fff'/><rect x='7' y='8' width='1' height='1' fill='#777'/><rect x='9' y='8' width='1' height='1' fill='#fff'/><rect x='11' y='8' width='1' height='1' fill='#777'/><rect x='13' y='8' width='2' height='1' fill='#fff'/><rect x='0' y='9' width='1' height='1' fill='#000'/><rect x='1' y='9' width='1' height='1' fill='#fff'/><rect x='4' y='9' width='1' height='1' fill='#fff'/><rect x='6' y='9' width='1' height='1' fill='#777'/><rect x='8' y='9' width='1' height='1' fill='#fff'/><rect x='10' y='9' width='1' height='1' fill='#777'/><rect x='12' y='9' width='1' height='1' fill='#fff'/><rect x='14' y='9' width='1' height='1' fill='#777'/><rect x='0' y='10' width='1' height='1' fill='#000'/><rect x='1' y='10' width='1' height='1' fill='#fff'/><rect x='4' y='10' width='1' height='1' fill='#aaa'/><rect x='5' y='10' width='1' height='1' fill='#777'/><rect x='7' y='10' width='1' height='1' fill='#fff'/><rect x='9' y='10' width='1' height='1' fill='#777'/><rect x='11' y='10' width='1' height='1' fill='#fff'/><rect x='13' y='10' width='1' height='1' fill='#777'/><rect x='0' y='11' width='1' height='1' fill='#000'/><rect x='1' y='11' width='1' height='1' fill='#fff'/><rect x='6' y='11' width='1' height='1' fill='#fff'/><rect x='8' y='11' width='1' height='1' fill='#777'/><rect x='10' y='11' width='1' height='1' fill='#fff'/><rect x='12' y='11' width='1' height='1' fill='#777'/><rect x='0' y='12' width='1' height='1' fill='#000'/><rect x='1' y='12' width='1' height='1' fill='#fff'/><rect x='6' y='12' width='1' height='1' fill='#aaa'/><rect x='7' y='12' width='1' height='1' fill='#777'/><rect x='9' y='12' width='1' height='1' fill='#fff'/><rect x='11' y='12' width='1' height='1' fill='#777'/><rect x='0' y='13' width='1' height='1' fill='#000'/><rect x='1' y='13' width='1' height='1' fill='#fff'/><rect x='8' y='13' width='1' height='1' fill='#fff'/><rect x='10' y='13' width='1' height='1' fill='#777'/><rect x='0' y='14' width='1' height='1' fill='#000'/><rect x='1' y='14' width='1' height='1' fill='#fff'/><rect x='8' y='14' width='1' height='1' fill='#aaa'/><rect x='9' y='14' width='1' height='1' fill='#777'/><rect x='0' y='15' width='1' height='1' fill='#000'/><rect x='1' y='15' width='1' height='1' fill='#fff'/><rect x='0' y='16' width='2' height='1' fill='#fff'/></svg>`)}")`;

  // ---------------------------------------------------------------- heading cards
  const headingSheet = new CSSStyleSheet();
  headingSheet.replaceSync(`
    .root { padding: 2px 1px 11px 0 !important; }
    .row {
      box-sizing: border-box;
      justify-content: center !important;
      gap: 0 !important;
      height: 20px;
      min-height: 20px;
      padding: 0 50px !important;
      ${FRAME}
      background: ${bar(3)} !important;
    }
    .spacer { display: none !important; }
    .row { position: relative; }
    .m3-shade-hit {
      position: absolute; top: 2px; right: 2px; width: 15px; height: 15px;
      cursor: pointer; z-index: 2;
    }
    .m3-close-hit {
      position: absolute; top: 2px; left: 2px; width: 15px; height: 15px;
      cursor: pointer; z-index: 2;
    }
    .row.m3-folded .title::after { content: " \\2026"; }
    .icon {
      width: auto !important;
      height: 16px !important;
      padding: 0 3px 0 5px;
      background: ${FACE} !important;
      border-radius: 0 !important;
      --mdc-icon-size: 16px !important;
      color: #000000 !important;
    }
    .icon ha-icon, .icon ha-state-icon { color: #000000 !important; }
    .title {
      background: ${FACE} !important;
      padding: 0 5px 0 0;
      ${TITLE_FONT}
      opacity: 1 !important;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
  `);

  // ---------------------------------------------------------------- window cards
  // Geometry (inside the 1px black outline):
  //   title bar rows 0-18, content well #999/black lines at 19/20, content from 21;
  //   left: white 0, gray 1-2, #999 3, black 4, content from 5;
  //   right/bottom: #999 0, gray 1-2, white 3, black 4, scroll bar 5-18, black 19.
  const windowSheet = new CSSStyleSheet();
  windowSheet.replaceSync(`
    ha-card {
      position: relative !important;
      box-sizing: border-box !important;
      overflow: visible !important;
      padding: 21px 20px 20px 5px !important;
      background: ${FACE} !important;
      ${FRAME}
    }
    ha-card::before {
      content: "";
      position: absolute;
      top: 1px; left: 1px; right: 1px;
      height: 17px;
      background: ${bar(2)};
      pointer-events: none;
      z-index: 2;
    }
    .card-inner {
      border: none !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      background: var(--m3-window-body, #ffffff) !important;
      height: 100%;
      overflow: hidden;
    }
    .m3w { display: contents; }
    .m3w > * { position: absolute; box-sizing: border-box; pointer-events: none; }
    /* Content well: black line, sunk into the frame (#999 above/left, white below/right) */
    .m3w-well {
      top: 19px; left: 3px; right: 3px; bottom: 3px;
      border-style: solid; border-width: 1px;
      border-color: #999999 #ffffff #ffffff #999999;
      box-shadow: inset 0 0 0 1px ${LINE};
      z-index: 1;
    }
    /* Window title: icon + name centered over the stripes */
    .m3w-title {
      top: 1px; left: 50%;
      transform: translateX(-50%);
      max-width: calc(100% - 104px);
      height: 16px;
      display: flex; align-items: center; gap: 3px;
      padding: 0 5px;
      background: ${FACE};
      z-index: 3;
      white-space: nowrap;
      --mdc-icon-size: 16px;
    }
    .m3w-title ha-icon { flex: none; color: #000000; width: 16px; height: 16px; display: inline-flex; }
    /* Real Mac OS 9 icons (the user's set in /config/www/os9-icons) when present */
    .m3w-title i.os9 { display: none; flex: none; width: 16px; height: 16px; background: center / 16px 16px no-repeat; }
    .m3w-title.os9 i.os9 { display: block; }
    .m3w-title.os9 ha-icon { display: none; }
    .m3w-title span { ${TITLE_FONT} overflow: hidden; text-overflow: ellipsis; }
    /* Vertical scroll bar: empty track, arrows together at the bottom */
    .m3w-v {
      top: 21px; right: 5px; bottom: 20px; width: 15px;
      border-left: 1px solid ${LINE};
      background:
        ${arrow("down")} left bottom / 14px 14px no-repeat,
        linear-gradient(#888888, #888888) left bottom 14px / 14px 1px no-repeat,
        ${arrow("up")} left bottom 15px / 14px 14px no-repeat,
        linear-gradient(#555555, #555555) left bottom 29px / 14px 1px no-repeat,
        #eeeeee;
      z-index: 2;
    }
    /* Horizontal scroll bar: arrows together at the right end */
    .m3w-h {
      left: 5px; right: 20px; bottom: 5px; height: 15px;
      border-top: 1px solid ${LINE};
      background:
        ${arrow("right")} right top / 14px 14px no-repeat,
        linear-gradient(#888888, #888888) right 14px top / 1px 14px no-repeat,
        ${arrow("left")} right 15px top / 14px 14px no-repeat,
        linear-gradient(#555555, #555555) right 29px top / 1px 14px no-repeat,
        #eeeeee;
      z-index: 2;
    }
    /* Working collapse box + double-click area over the title bar */
    .m3w > .m3w-shade {
      top: 2px; right: 2px; width: 15px; height: 15px;
      pointer-events: auto; cursor: pointer; z-index: 4;
    }
    .m3w > .m3w-close {
      top: 2px; left: 2px; width: 15px; height: 15px;
      pointer-events: auto; cursor: pointer; z-index: 4;
    }
    .m3w > .m3w-tbhit {
      top: 1px; left: 18px; right: 34px; height: 17px;
      pointer-events: auto; z-index: 3;
    }
    /* Rolled up: only the title bar is left */
    ha-card.m3-shaded {
      height: 20px !important; min-height: 0 !important;
      padding: 0 !important; overflow: hidden !important;
    }
    ha-card.m3-shaded > :not(.m3w),
    ha-card.m3-shaded .m3w-well, ha-card.m3-shaded .m3w-v,
    ha-card.m3-shaded .m3w-h, ha-card.m3-shaded .m3w-size { display: none !important; }
    /* Platinum bevel buttons: every tappable tile, chip and button inside the card
       keeps its color but gets a black outline, a light top-left edge and a dark
       bottom-right edge; it looks pressed in while held down and while "on". */
    :is(.tile, .room-tile, .m3-chip-button, .chip, .presence-chip, .critical-chip, .count-chip,
      .m3-icon-swatch, .header-icon-swatch, button.days-toggle, button.expand-toggle,
      button.toggle, button.note-pill, button.bell, button.core-btn) {
      border: 1px solid #111111 !important;
      border-radius: 3px !important;
      box-shadow: inset 1px 1px 0 rgba(255, 255, 255, 0.85), inset 2px 2px 0 rgba(255, 255, 255, 0.35),
                  inset -1px -1px 0 rgba(0, 0, 0, 0.5), inset -2px -2px 0 rgba(0, 0, 0, 0.2) !important;
    }
    :is(.tile, .room-tile, .m3-chip-button, .chip, .presence-chip, .critical-chip, .count-chip,
      .m3-icon-swatch, .header-icon-swatch, button.days-toggle, button.expand-toggle,
      button.toggle, button.note-pill, button.bell, button.core-btn):is(.on, .is-on, .active), :is(.tile, .room-tile, .m3-chip-button, .chip, .presence-chip, .critical-chip, .count-chip,
      .m3-icon-swatch, .header-icon-swatch, button.days-toggle, button.expand-toggle,
      button.toggle, button.note-pill, button.bell, button.core-btn):active {
      box-shadow: inset 1px 1px 0 rgba(0, 0, 0, 0.55), inset 2px 2px 0 rgba(0, 0, 0, 0.22),
                  inset -1px -1px 0 rgba(255, 255, 255, 0.6) !important;
    }
    :is(.tile, .room-tile, .m3-chip-button, .chip, .presence-chip, .critical-chip, .count-chip,
      .m3-icon-swatch, .header-icon-swatch, button.days-toggle, button.expand-toggle,
      button.toggle, button.note-pill, button.bell, button.core-btn):active > * { transform: translate(1px, 1px); }
    /* Icon wells inside tiles and rows: sunk into the button */
    .well, .lr-icon, .ricon {
      border-radius: 2px !important;
      box-shadow: inset 1px 1px 0 rgba(0, 0, 0, 0.45), inset -1px -1px 0 rgba(255, 255, 255, 0.55) !important;
    }
    /* Size box in the frame corner */
    .m3w-size {
      right: 1px; bottom: 1px; width: 19px; height: 19px;
      background: ${SIZE_BOX} 0 0 / 19px 19px no-repeat;
      z-index: 3;
    }
  `);

  const TYPE_ICONS = {
    "m3-clock-card": "mdi:clock-outline",
    "m3-weather-card": "mdi:weather-partly-cloudy",
    "m3-presence-card": "mdi:account-group",
    "m3-lights-overview-card": "mdi:lightbulb-group",
    "m3-chip-buttons-card": "mdi:gesture-tap-button",
    "m3-room-card": "mdi:home-outline",
    "m3-openings-card": "mdi:door",
    "m3-leak-card": "mdi:water-alert",
    "m3-battery-card": "mdi:battery",
    "m3-availability-card": "mdi:lan-connect",
    "m3-updates-card": "mdi:package-up",
    "platinum-screensaver-card": "mdi:monitor",
    "platinum-desktop-card": "mdi:image-multiple",
    "platinum-games-card": "mdi:gamepad-variant",
    "platinum-console-card": "mdi:desktop-classic",
    "platinum-itunes-2-card": "mdi:radio",
  };

  const cardNames = {};
  const niceName = (tag) => {
    if (cardNames[tag]) return cardNames[tag];
    const entry = (window.customCards || []).find((c) => c && c.type === tag);
    const raw = entry && entry.name ? entry.name : tag.replace(/^m3-|-card$/g, "").replace(/-/g, " ");
    return (cardNames[tag] = raw.replace(/^M3\s+/i, "").replace(/\s+Card$/i, "").trim());
  };

  // Mac OS 9 icon (file number in /local/os9-icons/) for each window; folder by default.
  const OS9_DIR = "/local/os9-icons/";
  const TYPE_OS9 = {
    "m3-weather-card": 15, "m3-presence-card": 64, "m3-availability-card": 45, "m3-updates-card": 51,
    "platinum-screensaver-card": 3, "platinum-desktop-card": 82, "platinum-games-card": 44, "platinum-console-card": 28,
  };
  let os9ok = false;
  (() => {
    const probe = new Image();
    probe.onload = () => { os9ok = true; try { rescan(); } catch (e) { /* not ready yet */ } };
    probe.src = OS9_DIR + "24.png?v=1"; // ?v= so a 404 cached before the files existed is skipped
  })();

  // Picks a card's window title and icon.
  function windowInfo(el) {
    const c = el._config || el.config || {};
    const hass = el.hass || el._hass;
    const area = c.area && hass && hass.areas ? hass.areas[c.area] : null;
    const st = c.entity && hass && hass.states ? hass.states[c.entity] : null;
    const title =
      c.title || c.name || (area && area.name) ||
      (st && (st.attributes.friendly_name || c.entity)) || niceName(el.localName);
    const icon =
      c.icon || (area && area.icon) || (st && st.attributes.icon) ||
      TYPE_ICONS[el.localName] || "mdi:application-outline";
    return { title: String(title), icon: String(icon) };
  }

  // Close box: hide the whole card (the menu bar's Show All brings it back).
  function closeCard(el) {
    if (!el) return;
    if (window.__m3HideCard) { window.__m3HideCard(el); return; }
    const cell = gridCell(el);
    if (cell) cell.style.setProperty("display", "none");
  }
  // Adds the close-box hit area.
  function addClose(box) {
    if (box.querySelector(":scope > .m3w-close")) return;
    const c = document.createElement("div");
    c.className = "m3w-close"; c.title = "Close";
    c.addEventListener("click", (e) => { e.stopPropagation(); closeCard(box.parentNode.getRootNode().host); });
    box.appendChild(c);
  }

  // Builds a card's Platinum frame, title bar, scroll bars and size box.
  function chrome(card) {
    let box = card.querySelector(":scope > .m3w");
    if (box) { addClose(box); return box; }
    box = document.createElement("div");
    box.className = "m3w";
    box.innerHTML =
      '<div class="m3w-well"></div>' +
      '<div class="m3w-title"><i class="os9"></i><ha-icon></ha-icon><span></span></div>' +
      '<div class="m3w-v"></div><div class="m3w-h"></div><div class="m3w-size"></div>' +
      '<div class="m3w-tbhit"></div><div class="m3w-shade" title="Collapse / expand"></div>';
    box.querySelector(".m3w-shade").addEventListener("click", (e) => { e.stopPropagation(); toggleShade(box); });
    box.querySelector(".m3w-tbhit").addEventListener("dblclick", (e) => { e.stopPropagation(); toggleShade(box); });
    addClose(box);
    card.appendChild(box);
    return box;
  }

  const set = (root, sheet, on) => {
    const has = root.adoptedStyleSheets.includes(sheet);
    if (on && !has) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    else if (!on && has) root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== sheet);
  };

  const live = new Set();

  // ---- Collapsing ----------------------------------------------------------------
  const KEY = "m3-shade:";
  const isShaded = (k) => { try { return localStorage.getItem(KEY + k) === "1"; } catch (e) { return false; } };
  const saveShaded = (k, v) => {
    try { if (v) localStorage.setItem(KEY + k, "1"); else localStorage.removeItem(KEY + k); } catch (e) { /* ignore */ }
  };
  const viewKey = () => location.pathname.split("/").filter(Boolean).slice(0, 2).join("/");

  // The element that holds this card in its section's grid.
  function gridCell(el) {
    let node = el;
    for (let i = 0; i < 12 && node; i++) {
      const parent = node.parentElement || (node.parentNode && node.parentNode.host) || null;
      if (!parent) return null;
      if (node.parentElement && parent.children.length > 1 && getComputedStyle(parent).display === "grid") return node;
      node = parent;
    }
    return null;
  }
  // Does this grid cell hold an M3 heading card?
  function holdsHeading(cell, depth = 0) {
    if (!cell || depth > 4) return false;
    if (cell.localName === HEADING) return true;
    for (const ch of cell.children) if (holdsHeading(ch, depth + 1)) return true;
    if (cell.shadowRoot) for (const ch of cell.shadowRoot.children) if (holdsHeading(ch, depth + 1)) return true;
    return false;
  }

  // Sizes a cell around the window chrome.
  function fitCell(el, shaded) {
    const cell = gridCell(el);
    if (!cell) return;
    if (shaded) { cell.style.setProperty("height", "auto"); cell.style.setProperty("grid-row", "auto"); }
    else { cell.style.removeProperty("height"); cell.style.removeProperty("grid-row"); }
  }

  // Collapses or expands a card (window shade).
  function setWindowShade(el, card, shaded) {
    card.classList.toggle("m3-shaded", shaded);
    fitCell(el, shaded);
  }

  // Collapse box / title double-click handler.
  function toggleShade(box) {
    const card = box.parentNode;
    const el = card.getRootNode().host;
    if (!el) return;
    const shaded = !card.classList.contains("m3-shaded");
    saveShaded(el.__m3ShadeKey, shaded);
    setWindowShade(el, card, shaded);
  }

  // Heading cards fold the cards after them, up to the next heading.
  const folded = new Set();
  // Folds the cards below a heading.
  function foldGroup(el, on) {
    const cell = gridCell(el);
    if (!cell) return;
    for (let n = cell.nextElementSibling; n && !holdsHeading(n); n = n.nextElementSibling) {
      if (on) n.style.setProperty("display", "none");
      else n.style.removeProperty("display");
    }
  }
  // Heading collapse handler.
  function headingShade(el, row, on) {
    const key = viewKey() + "|heading|" + ((el._config && el._config.title) || "");
    el.__m3ShadeKey = key;
    let hit = row.querySelector(":scope > .m3-shade-hit");
    let xhit = row.querySelector(":scope > .m3-close-hit");
    if (!on) {
      if (hit) hit.remove();
      if (xhit) xhit.remove();
      if (folded.has(el)) { foldGroup(el, false); folded.delete(el); }
      row.classList.remove("m3-folded");
      return;
    }
    if (!hit) {
      hit = document.createElement("div");
      hit.className = "m3-shade-hit";
      hit.title = "Collapse / expand";
      const toggle = (e) => {
        e.stopPropagation(); e.preventDefault();
        const f = !isShaded(el.__m3ShadeKey);
        saveShaded(el.__m3ShadeKey, f);
        applyFold(el);
      };
      hit.addEventListener("click", toggle);
      row.addEventListener("dblclick", toggle);
      row.appendChild(hit);
    }
    if (!xhit) {
      xhit = document.createElement("div");
      xhit.className = "m3-close-hit";
      xhit.title = "Close";
      xhit.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); closeCard(el); });
      xhit.addEventListener("dblclick", (e) => e.stopPropagation());
      row.appendChild(xhit);
    }
    applyFold(el);
  }
  // Re-applies folded headings after a redraw.
  function applyFold(el) {
    const f = isShaded(el.__m3ShadeKey);
    const row = el.shadowRoot && el.shadowRoot.querySelector(".row");
    if (row) row.classList.toggle("m3-folded", f);
    if (f) { foldGroup(el, true); folded.add(el); }
    else if (folded.has(el)) { foldGroup(el, false); folded.delete(el); }
  }

  // Dresses one M3 card.
  function apply(el) {
    const root = el.shadowRoot;
    if (!root) return;
    const cs = getComputedStyle(el);
    if (el.localName === HEADING) {
      const on = cs.getPropertyValue("--m3-titlebar").trim() === "1";
      set(root, headingSheet, on);
      const row = root.querySelector(".row");
      if (row) headingShade(el, row, on);
      return;
    }
    if (NO_WINDOW.has(el.localName)) return;
    const on = cs.getPropertyValue("--m3-window-cards").trim() === "1";
    set(root, windowSheet, on);
    const card = root.querySelector("ha-card");
    if (!card) return;
    const existing = card.querySelector(":scope > .m3w");
    if (!on) {
      if (existing) existing.remove();
      if (card.classList.contains("m3-shaded")) setWindowShade(el, card, false);
      return;
    }
    const box = chrome(card);
    const { title, icon } = windowInfo(el);
    el.__m3ShadeKey = viewKey() + "|" + el.localName + "|" + title;
    const shaded = isShaded(el.__m3ShadeKey);
    if (card.classList.contains("m3-shaded") !== shaded) setWindowShade(el, card, shaded);
    const span = box.querySelector(".m3w-title span");
    const ic = box.querySelector(".m3w-title ha-icon");
    if (span.textContent !== title) span.textContent = title;
    if (ic.getAttribute("icon") !== icon) { ic.setAttribute("icon", icon); ic.icon = icon; }
    const tbox = box.querySelector(".m3w-title"), oi = tbox.querySelector("i.os9");
    tbox.classList.toggle("os9", os9ok && !!oi);
    if (os9ok && oi) {
      const url = `url("${OS9_DIR}${TYPE_OS9[el.localName] || 24}.png?v=1")`;
      if (oi.style.backgroundImage !== url) oi.style.backgroundImage = url;
    }
  }

  // Re-dresses every card.
  function rescan() {
    for (const el of live) {
      if (!el.isConnected) { live.delete(el); continue; }
      try { apply(el); } catch (e) { /* ignore */ }
    }
  }

  const patched = new Set();
  // Wraps M3 card classes so new cards get dressed.
  function patch(tag) {
    if (patched.has(tag)) return;
    patched.add(tag);
    customElements.whenDefined(tag).then(() => {
      const proto = customElements.get(tag).prototype;
      for (const name of ["connectedCallback", "updated"]) {
        const orig = proto[name];
        proto[name] = function (...args) {
          const result = orig ? orig.apply(this, args) : undefined;
          live.add(this);
          try { apply(this); } catch (e) { /* ignore */ }
          return result;
        };
      }
      rescan();
    });
  }

  // Also pick up M3 cards that were already on screen before this loaded.
  function adoptExisting(root, depth) {
    if (!root || depth > 12) return;
    for (const node of root.querySelectorAll("*")) {
      if (patched.has(node.localName) && !live.has(node)) {
        live.add(node);
        try { apply(node); } catch (e) { /* ignore */ }
      }
      if (node.shadowRoot) adoptExisting(node.shadowRoot, depth + 1);
    }
  }

  // Finds M3 card classes as they are defined.
  function discover() {
    patch(HEADING);
    EXTRA.forEach(patch);
    for (const c of window.customCards || []) {
      if (c && typeof c.type === "string" && c.type.startsWith("m3-")) patch(c.type);
    }
    Promise.resolve().then(() => adoptExisting(document, 0));
  }

  // Cards can ask for their chrome as soon as they have rendered.
  window.__m3TitleBarsApply = (el) => {
    live.add(el);
    try { apply(el); } catch (e) { /* ignore */ }
  };

  discover();
  [500, 2000, 5000, 10000].forEach((ms) => setTimeout(discover, ms));

  new MutationObserver(() => requestAnimationFrame(rescan))
    .observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  window.addEventListener("location-changed", () => setTimeout(rescan, 300));
  // Cards under a folded heading can be re-created by the dashboard; keep them folded.
  setInterval(() => {
    for (const el of folded) {
      if (!el.isConnected) { folded.delete(el); continue; }
      foldGroup(el, true);
    }
  }, 1500);
})();
