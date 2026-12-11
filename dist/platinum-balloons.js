// Platinum Balloon Help: Mac OS 9-style help balloons for the Mac OS 9 dashboard.
// Help > Show Balloons turns them on (the item then reads Hide Balloons). While on, resting
// the mouse over a card, a Finder window, the menu bar or the Control Strip shows a balloon
// that says briefly what it is. Add `balloon: "..."` to any card's YAML to write its text
// yourself; other cards are described from their type, entity or title. Balloon size and look copied from a Mac OS 9 screenshot:
// rounded white box with a 1px black line and 1px black shadow, a pointer on the left
// whose tip sits at the mouse, Geneva-style text (RetroBoot Small) wrapped at 96px.
// Mouse only (touch screens have no hover). Saved per browser: m3-balloons.
// API: window.__m3Balloons = { on, toggle(), set(bool) }. To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-balloons.js?v=N.
// Depends on: Help menu item in platinum-menu-bar.js; reads card configs and Finder window
//     titles.
// Turn off for one browser: Control Panels > Extensions Manager > "Balloon Help" (id "balloons").
// Provides (window globals): window.__m3Balloons.
// Saved settings (localStorage / Home Assistant user data): m3-balloons, m3-extensions-off.
//
// Code map (in file order):
//   builtIn — Describes Home Assistant's built-in cards (by type or entity domain).
//   describe — Works out the balloon text for whatever is under the pointer.
//   mount — Adds the balloon element and its stylesheet to the page.
//   hide — Hides the balloon.
//   show — Positions and shows the balloon next to the pointer (flips near screen edges).
//   onMove — Pointer-move handler, throttled to one check per animation frame.
//
// Debugging:
//   • window.__m3Balloons.on / .toggle(); localStorage m3-balloons = "1" while on.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Balloons) return;
  // Extensions Manager (Control Panels) can turn this off for this browser.
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("balloons")) return; } catch (e) { /* ignore */ }
  const KEY = "m3-balloons";
  const load = () => { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } };
  const save = (v) => { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) { /* ignore */ } };

  // ---- Artwork (pixel for pixel from the screenshot; # black, W white, . clear) -----------
  const FRAME = [ // 21x21, sliced 10px: corners, edges and the white middle
    ".....###########.....", "...###WWWWWWWWW###...", "..##WWWWWWWWWWWWW##..", ".##WWWWWWWWWWWWWWW##.",
    ".#WWWWWWWWWWWWWWWW##.", "##WWWWWWWWWWWWWWWWW##", "#WWWWWWWWWWWWWWWWWW##", "#WWWWWWWWWWWWWWWWWW##",
    "#WWWWWWWWWWWWWWWWWW##", "#WWWWWWWWWWWWWWWWWW##", "#WWWWWWWWWWWWWWWWWW##", "#WWWWWWWWWWWWWWWWWW##",
    "#WWWWWWWWWWWWWWWWWW##", "#WWWWWWWWWWWWWWWWWW##", "#WWWWWWWWWWWWWWWWW###", "##WWWWWWWWWWWWWWWW###",
    ".#WWWWWWWWWWWWWWW###.", ".##WWWWWWWWWWWWW####.", "..###WWWWWWWWW#####..", "...###############...",
    ".....###########.....",
  ];
  const TAIL = [ // 19x20; the last column is the box's left line, opened up where the pointer joins
    "...................", "..#................", "...##..............", "....###............",
    ".....####..........", "......#####.......#", ".......##W###.....#", "........##WW###...#",
    ".........##WWW###.#", "..........##WWWW###", "...........##WWWWWW", "............##WWWWW",
    ".............##WWWW", "..............##WWW", "...............##WW", "................##W",
    ".................##", "..................#", "..................#", "..................#",
  ];
  const art = (rows) => {
    const r = [];
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        let w = 1; while (row[x + w] === row[x]) w++;
        if (row[x] !== ".") r.push(`<rect x='${x}' y='${y}' width='${w}' height='1' fill='${row[x] === "#" ? "#000" : "#fff"}'/>`);
        x += w;
      }
    });
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${rows[0].length}' height='${rows.length}' shape-rendering='crispEdges'>${r.join("")}</svg>`)}")`;
  };

  const STYLE = `
    .m3bln { position: fixed; left: 0; top: 0; z-index: 2147483000; pointer-events: none; display: none; }
    .m3bln.on { display: block; }
    .m3bln .box { position: relative; box-sizing: border-box; border: 10px solid transparent;
      border-image: ${art(FRAME)} 10 fill / 10px / 0 stretch; image-rendering: pixelated; }
    .m3bln .txt { width: max-content; max-width: 96px; padding: 1px 4px 5px 2px; white-space: normal; overflow-wrap: break-word;
      font: var(--m3-small-font, 11px 'RetroBoot Small', Geneva, Verdana, sans-serif); line-height: 12px; letter-spacing: var(--m3-small-ls, 0.2px); color: #000;
      -webkit-font-smoothing: none; font-smooth: never; }
    .m3bln .tail { position: absolute; width: 19px; height: 20px; background: ${art(TAIL)} 0 0 / 19px 20px no-repeat; image-rendering: pixelated; }
  `;

  // ---- What each thing is ------------------------------------------------------------------
  const CARDS = {
    "m3-clock-card": "This is the Clock. It shows the time, the date and today's sunset.",
    "m3-weather-card": "This window shows the weather now and the forecast for the next few days.",
    "m3-presence-card": "This window shows who is home and who is away.",
    "m3-lights-overview-card": "This window shows which lights are on in each room.",
    "m3-chip-buttons-card": "These buttons are shortcuts. Click one to use it.",
    "m3-calendar-card": "This window shows upcoming events from your calendars.",
    "m3-todo-card": "This window shows a to-do list. Check off an item when it is done.",
    "m3-energy-card": "This window shows a chart of {title}.",
    "m3-room-card": "This window shows the devices in a room. Click one to control it.",
    "m3-availability-card": "This window lists devices that are not responding.",
    "m3-battery-card": "This window shows the battery levels of your devices.",
    "m3-leak-card": "This window shows your water leak sensors.",
    "m3-openings-card": "This window shows which doors and windows are open.",
    "m3-system-card": "This window shows the health of your Home Assistant system.",
    "m3-updates-card": "This window lists updates that are waiting to be installed.",
    "platinum-about-card": "This window shows information about this computer, such as its versions, memory and storage.",
    "platinum-stickies-card": "These are Stickies notes. Click a note to edit it, or drag it to move it.",
    "platinum-games-card": "This is the Games launcher. Click a game to play it.",
    "platinum-console-card": "This computer plays the game you chose. Click Quit to stop playing.",
    "platinum-screensaver-card": "Click an icon to turn a desktop effect on or off.",
    "platinum-desktop-card": "Click a picture to use it as your desktop background.",
    "platinum-hd-card": "This is the Home Assistant hard disk. Double-click a folder to open it.",
    "platinum-itunes-2-card": "This is iTunes. Choose a station to listen to internet radio.",
    "platinum-ipod-card": "This is the iPod. Use the click wheel to choose and play music.",
    "platinum-browser-view-card": "This view opens Internet Explorer.",
  };
  const WINDOWS = {
    "Calculator": "This is the Calculator. Click the keys, or type, to do arithmetic.",
    "Alarm Clock": "This is the Alarm Clock. Click the lever to set the time and the alarm.",
    "Puzzle": "Click a tile next to the gap to slide it. Put the numbers in order to win.",
    "SimpleText": "Type here to write a note. Your note is saved as you type.",
    "Scrapbook": "This is the Scrapbook. Click the arrows to look through its items.",
    "System Profiler": "This window shows details about your Home Assistant system and its devices.",
    "Network Browser": "This window lists services and devices on your network. Double-click one to open it.",
    "Sherlock 2": "Type what you are looking for, then click Find.",
    "QuickTime Player": "This is QuickTime Player. Use it to control what a speaker is playing.",
    "Internet Explorer": "This is Internet Explorer. Type an address and press Return to visit a page.",
    "Help Center": "This is the Help Center. Type some words and click Search, or click a link.",
    "Control Panels": "Control Panels change how your dashboard works. Double-click a panel to open it.",
    "Applications": "This folder holds your applications. Double-click one to open it.",
    "Documents": "This folder holds your SimpleText documents. Double-click one to open it.",
    "Trash": "Items you throw away go here. Choose Empty Trash from the Special menu to delete them.",
  };
  const INACTIVE = "This is an inactive window. To make this window active, click in it.";

  const hass = () => { const ha = document.querySelector("home-assistant"); return ha && ha.hass; };
  const nameOf = (id) => { const h = hass(), st = h && h.states[id]; return (st && st.attributes.friendly_name) || id; };
  const DOING = {
    light: "Click it to turn it on or off.", switch: "Click it to turn it on or off.", fan: "Click it to turn it on or off.",
    input_boolean: "Click it to turn it on or off.", cover: "Click it to open or close it.", lock: "Click it to lock or unlock it.",
    climate: "Use it to set the temperature.", media_player: "Use it to control what is playing.", scene: "Click it to turn on the scene.",
    script: "Click it to run it.", button: "Click it to press it.", sensor: "It shows the current reading.",
    binary_sensor: "It shows the current state.", person: "It shows where this person is.", weather: "It shows the weather.",
    camera: "It shows the camera picture.", vacuum: "Use it to start or stop the vacuum.",
  };
  const TYPES = {
    "entities-card": "This window lists {what}. Click a row for more details.",
    "glance-card": "This window shows {what} at a glance.",
    "markdown-card": "This window shows a note.",
    "history-graph-card": "This window shows a history chart of {what}.",
    "statistics-graph-card": "This window shows a chart of {what}.",
    "map-card": "This window shows a map.",
    "calendar-card": "This window shows a calendar.",
    "todo-list-card": "This window shows a to-do list.",
    "weather-forecast-card": "This window shows the weather forecast.",
    "heading-card": "This is a heading. It labels the cards below it.",
    "picture-card": "This is a picture.",
    "iframe-card": "This window shows a web page.",
    "energy-distribution-card": "This window shows where your energy comes from and goes.",
  };
  // Describes Home Assistant's built-in cards (by type or entity domain).
  function builtIn(key, cfg) {
    const ents = (cfg.entities || []).map((e) => (typeof e === "string" ? e : e && e.entity)).filter(Boolean);
    const what = cfg.title || cfg.heading || (ents.length ? ents.slice(0, 2).map(nameOf).join(" and ") + (ents.length > 2 ? " and more" : "") : "several devices");
    if (TYPES[key]) return TYPES[key].replace("{what}", what);
    if (cfg.entity) {
      const dom = cfg.entity.split(".")[0];
      return `This shows ${cfg.name || nameOf(cfg.entity)}. ${DOING[dom] || "Click it for more details."}`;
    }
    if (cfg.title) return `This window shows ${cfg.title}.`;
    if (ents.length) return `This window shows ${what}.`;
    return null;
  }

  // Works out the balloon text for whatever is under the pointer.
  function describe(path) {
    for (const el of path) {
      if (!(el instanceof Element)) continue;
      if (el.dataset && el.dataset.balloon) return el.dataset.balloon; // e.g. desktop icons
      const cl = el.classList;
      if (cl.contains("w") && el.querySelector(":scope > .tb .tt")) { // Finder window
        if (!cl.contains("front")) return INACTIVE;
        const t = el.querySelector(":scope > .tb .tt").textContent.trim();
        if (WINDOWS[t]) return WINDOWS[t];
        if (/ Info$/.test(t)) return "This window shows information about the item you selected.";
        const h = hass(), areas = h && h.areas ? Object.values(h.areas).map((a) => a.name) : [];
        if (areas.includes(t)) return `This window lists the devices in ${t}. Double-click a light or switch to turn it on or off.`;
        return `This is the ${t} window.`;
      }
      if (cl.contains("tab") && el.closest && el.closest(".m3cs")) return "Click here to hide or show the Control Strip.";
      if (cl.contains("m3cs")) {
        const mod = path.find((e) => e instanceof Element && e.classList.contains("seg") && e.title);
        return mod ? `${mod.title}. Click this Control Strip module to use it.` : "This is the Control Strip. Click a module to change a setting or go to a page.";
      }
      if (cl.contains("m3mb")) return "This is the menu bar. Click a menu title to see its commands.";
      const n = el.localName;
      if (n && n.endsWith("-card") && n !== "ha-card" && n !== "hui-card") {
        const hc = path.find((e) => e instanceof Element && e.localName === "hui-card");
        const cfg = el._config || el.config || (hc && (hc.config || hc._config)) || {};
        // 1. Your own text: add `balloon: "..."` to any card's YAML.
        if (typeof cfg.balloon === "string" && cfg.balloon.trim()) return cfg.balloon.trim();
        // 2. Cards known by type.
        const key = n.replace(/^hui-/, "");
        const msg = CARDS[key];
        if (msg) return msg.replace("{title}", (cfg.title || "your data").toLowerCase());
        // 3. Home Assistant's built-in cards, and anything else, described from their config.
        const auto = builtIn(key, cfg);
        if (auto) return auto;
      }
    }
    return null;
  }

  // ---- Balloon --------------------------------------------------------------------------------
  let on = load(), el = null, txt = null, tail = null, cur = null, raf = 0, last = null;
  // Adds the balloon element and its stylesheet to the page.
  function mount() {
    if (el) return;
    const st = document.createElement("style"); st.textContent = STYLE; document.head.appendChild(st);
    el = document.createElement("div"); el.className = "m3bln";
    el.innerHTML = `<div class="box"><div class="txt"></div></div><div class="tail"></div>`;
    txt = el.querySelector(".txt"); tail = el.querySelector(".tail");
    document.body.appendChild(el);
  }
  // Hides the balloon.
  function hide() { cur = null; if (el) el.classList.remove("on"); }
  // Positions and shows the balloon next to the pointer (flips near screen edges).
  function show(msg, x, y) {
    mount();
    txt.textContent = msg;
    el.classList.add("on");
    const box = el.querySelector(".box"), bw = box.offsetWidth, bh = box.offsetHeight;
    const vw = window.innerWidth, vh = window.innerHeight;
    // Tip at the mouse; the box starts 16px to the right and 1px above it (as in the original).
    const flipX = x + 16 + bw > vw - 4, flipY = y - 1 + bh > vh - 4;
    const left = flipX ? x - 16 - bw : x + 16, top = flipY ? y + 1 - bh : y - 1;
    el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    Object.assign(tail.style, {
      left: flipX ? `${bw - 1}px` : "-18px", top: flipY ? `${bh - 20}px` : "0px",
      transform: `scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1})`,
    });
  }
  // Pointer-move handler, throttled to one check per animation frame.
  function onMove(e) {
    if (!on || e.pointerType === "touch") return;
    // composedPath() only works while the event is being dispatched, so keep it now.
    last = { x: e.clientX, y: e.clientY, path: e.composedPath ? e.composedPath() : [] };
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const ev = last, path = ev.path;
      const msg = describe(path);
      if (!msg) { hide(); return; }
      if (msg !== cur) { cur = msg; show(msg, ev.x, ev.y); }
    });
  }
  window.addEventListener("pointermove", onMove, { passive: true, capture: true });
  window.addEventListener("pointerdown", () => hide(), { capture: true });
  window.addEventListener("scroll", () => hide(), { capture: true, passive: true });
  document.addEventListener("mouseleave", () => hide());

  const set = (v) => { on = !!v; save(on); if (!on) hide(); window.__m3Balloons.on = on; };
  window.__m3Balloons = { on, set, toggle: () => set(!on) };
})();
