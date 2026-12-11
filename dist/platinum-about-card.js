// Retro About card: a Mac OS 9 "About This Computer" window for Home Assistant.
//   type: custom:platinum-about-card
// Hidden until "About This Computer" is chosen from the menu bar's system menu
// (M3 menu bar resource); the close box (top left) hides it again. The
// collapse box (top right) rolls it up to its title bar.
// Shows the installation method, Supervisor, operating system and frontend
// versions (from System health / the frontend manifest), and live bars for
// Temperature, Storage, Memory, Network and Processor plus an Uptime reading
// (System Monitor sensors). Laid out pixel for pixel like the Mac OS 9 About This
// Computer window: framed well, raised info panel, sunken banner, a list with
// 19px rows, Mac OS 9 gradient bars, scroll bar and the size box cut into the corner.
// Optional card options (entity IDs): temperature, storage, storage_used,
//   memory, memory_used, network_in, network_out, processor, uptime.
// To undo: remove the card from the dashboard and delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-about-card.js?v=N.
// Defines card types: custom:platinum-about-card.
// Depends on: Home Assistant admin user (System health); System Monitor sensors (see card
//     options).
// Provides (window globals): window.__m3About.
// Listens for events: m3-about-open.
// Saved settings (localStorage / Home Assistant user data): m3-about-changed.
//
// Code map (in file order):
//   loadDetails — Fetches System health + frontend version once per page (cached) for the info
//     panel.
//   RetroAboutCard — The custom card: renders the About window and updates the bars from hass
//     states.
//
// Debugging:
//   • window.__m3About.open() shows the window; check sensor entity IDs if a bar reads 0.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (customElements.get("platinum-about-card")) return;

  const DEFAULTS = {
    temperature: "sensor.system_monitor_processor_temperature",
    storage: "sensor.system_monitor_disk_usage",
    storage_used: "sensor.system_monitor_disk_use",
    memory: "sensor.system_monitor_memory_usage",
    memory_used: "sensor.system_monitor_memory_use",
    network_in: "sensor.system_monitor_network_throughput_in_end0",
    network_out: "sensor.system_monitor_network_throughput_out_end0",
    processor: "sensor.system_monitor_processor_use",
    uptime: "sensor.system_monitor_uptime",
  };

  // Open/close state, shared by every About card (one per view) for this page load.
  const OPEN_EVENT = "m3-about-changed";
  window.__m3About = window.__m3About || { open: false };
  window.addEventListener("m3-about-open", () => {
    window.__m3About.open = true;
    window.dispatchEvent(new Event(OPEN_EVENT));
  });

  // A serif for the big name in the banner (loaded once into the page).
  if (!document.getElementById("m3-about-font")) {
    const l = document.createElement("link");
    l.id = "m3-about-font";
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@500&display=swap";
    document.head.appendChild(l);
  }

  const FACE = "var(--m3-titlebar-face, #cccccc)";
  const LIGHT = "var(--m3-titlebar-stripe-light, #ffffff)";
  const DARK = "var(--m3-titlebar-stripe-dark, #777777)";
  const LINE = "var(--m3-titlebar-frame, #000000)";
  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";

  // Same title bar artwork as the M3 title bars resource (close box left,
  // zoom + collapse boxes right, pinstripes between).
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

  // Inactive scroll arrows and the size box, drawn like the other windows.
  const svg = (w, h, body) =>
    `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${body}</svg>`
    )}")`;
  const UP = svg(14, 14, "<rect x='6' y='5' width='2' height='1' fill='#888'/><rect x='5' y='6' width='4' height='1' fill='#888'/><rect x='4' y='7' width='6' height='1' fill='#888'/><rect x='3' y='8' width='8' height='1' fill='#888'/>");
  const DOWN = svg(14, 14, "<rect x='3' y='5' width='8' height='1' fill='#888'/><rect x='4' y='6' width='6' height='1' fill='#888'/><rect x='5' y='7' width='4' height='1' fill='#888'/><rect x='6' y='8' width='2' height='1' fill='#888'/>");
  const GRIP = svg(15, 15,
    [[4, 13], [7, 10], [10, 7], [13, 4], [7, 13], [10, 10], [13, 7], [10, 13], [13, 10], [13, 13]]
      .map(([x, y]) => `<rect x='${x - 1}' y='${y - 1}' width='1' height='1' fill='#fff'/><rect x='${x}' y='${y}' width='1' height='1' fill='#777'/>`).join(""));

  // Pixel art measured from a Mac OS 9 screenshot.
  const pix = (rows, P) => svg(rows[0].length, rows.length, rows.map((row, y) => [...row].map((ch, x) =>
    P[ch] ? `<rect x='${x}' y='${y}' width='1' height='1' fill='${P[ch]}'/>` : "").join("")).join(""));
  const BP = { F: "#333394", E: "#6666c5", G: "#9999f8", I: "#ccccfb", A: "#eeeeee", H: "#000051", D: "#000000" };
  // Bar body, rows top to bottom; left cap (2 columns) and right cap (3 columns + black edge).
  const BAR_ROWS = ["#333394", "#6666c5", "#9999f8", "#ccccfb", "#eeeeee", "#ccccfb", "#9999f8", "#6666c5", "#333394", "#000051"];
  const BAR_BODY = `linear-gradient(180deg, ${BAR_ROWS.map((c, i) => `${c} ${i * 10}% ${(i + 1) * 10}%`).join(", ")})`;
  const BAR_LEFT = pix(["EE", "EG", "EI", "EA", "EA", "EA", "EI", "EG", "EE", "EF"], BP);
  const BAR_RIGHT = pix(["FFFD", "EEHD", "GFHD", "IFHD", "IFHD", "IFHD", "GFHD", "EFHD", "FFHD", "HHHD"], BP);
  // Size box, 19x19, cut into the window corner (top/left lines continue the list's border).
  const SIZEBOX = (() => {
    const g = [];
    for (let y = 0; y < 19; y++) g.push(Array(19).fill("I"));
    for (let x = 0; x <= 15; x++) g[0][x] = "B";
    g[0][16] = "C";
    for (let x = 1; x <= 16; x++) g[1][x] = "C";
    for (let y = 1; y <= 15; y++) { g[y][0] = "B"; g[y][1] = "C"; }
    g[16][0] = "C"; g[16][1] = "C";
    const C = { 4: [9, 10], 5: [8], 6: [7, 11, 12], 7: [6, 10], 8: [5, 9, 13, 14], 9: [4, 8, 12], 10: [7, 11], 11: [6, 10], 12: [9], 13: [8], 14: [] };
    const P = { 5: [10], 6: [9], 7: [8, 12], 8: [7, 11], 9: [6, 10, 14], 10: [5, 9, 13], 11: [8, 12], 12: [7, 11], 13: [10], 14: [9] };
    const E = { 10: [4], 12: [6], 14: [8] };
    for (const [y, xs] of Object.entries(C)) xs.forEach((x) => { g[y][x] = "C"; });
    for (const [y, xs] of Object.entries(P)) xs.forEach((x) => { g[y][x] = "P"; });
    for (const [y, xs] of Object.entries(E)) xs.forEach((x) => { g[y][x] = "E"; });
    return pix(g.map((r) => r.join("")), { B: "#000000", C: "#ffffff", I: "#cccccc", P: "#777777", E: "#aaaaaa" });
  })();
  // 1px bevel lines as backgrounds, so the corners keep the face color like the original.
  const L = (c, pos, size) => `linear-gradient(${c}, ${c}) ${pos} / ${size} no-repeat`;

  const ROWS = [
    { key: "temperature", label: "Temperature", icon: "mdi:thermometer", color: "#d0352b" },
    { key: "storage", label: "Storage", icon: "mdi:harddisk", color: "#555577" },
    { key: "memory", label: "Memory", icon: "mdi:memory", color: "#2a8a3a" },
    { key: "network", label: "Network", icon: "mdi:lan", color: "#2d6fd0" },
    { key: "processor", label: "Processor", icon: "mdi:cpu-64-bit", color: "#7a3fb0" },
    { key: "uptime", label: "Uptime", icon: "mdi:timer-outline", color: "#b06a1a", noBar: true },
  ];

  const STYLE = `
    :host { display: block; }
    :host([hidden-window]) { display: none; }
    /* Window: black line, raised bevel (white top/left, #999 bottom/right), #ccc face, the
       title bar, then the well (sunk: #999 above/left, white below/right, black line). */
    .win {
      position: relative;
      box-sizing: border-box;
      padding: 20px 4px 4px;
      background:
        ${L("#fff", "0 0", "calc(100% - 1px) 1px")}, ${L("#fff", "0 0", "1px calc(100% - 1px)")},
        ${L("#999", "1px 100%", "calc(100% - 1px) 1px")}, ${L("#999", "100% 1px", "1px calc(100% - 1px)")},
        ${L("#999", "3px 19px", "calc(100% - 7px) 1px")}, ${L("#999", "3px 19px", "1px calc(100% - 23px)")},
        ${L("#fff", "calc(100% - 3px) 20px", "1px calc(100% - 23px)")}, ${L("#fff", "4px calc(100% - 3px)", "calc(100% - 7px) 1px")},
        #cccccc;
      border: 1px solid ${LINE};
      box-shadow: 1px 1px 0 ${LINE};
      color: #000000;
      user-select: none; -webkit-user-select: none;
      cursor: default;
      container-type: inline-size;
    }
    .win.shaded { padding: 0; height: 20px; overflow: hidden; }
    .win.shaded > :not(.tb) { display: none; }
    .tb {
      position: absolute; top: 1px; left: 1px; right: 1px; height: 17px;
      background: ${bar(2)};
    }
    .tb .ttl {
      position: absolute; top: 0; left: 50%; transform: translateX(-50%);
      max-width: calc(100% - 104px); height: 16px; padding: 0 6px;
      background: ${FACE};
      font: var(--m3-large-font, 14px ${FONT}); line-height: 16px; font-weight: 400; font-synthesis: none;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .tb .hit { position: absolute; top: 1px; width: 15px; height: 15px; cursor: pointer; }
    .tb .hit.close { left: 1px; }
    .tb .hit.shade { right: 1px; }
    .well { border: 1px solid #000000; background: #eeeeee; }
    /* Upper panel: raised #ddd (white top/left, #aaa bottom/right) holding the banner,
       which is sunk into it (#888 above/left, white below/right) with a black line. */
    .panel {
      position: relative;
      padding: 5px 5px 0;
      background:
        ${L("#fff", "0 0", "calc(100% - 1px) 1px")}, ${L("#fff", "0 0", "1px calc(100% - 1px)")},
        ${L("#aaa", "1px 100%", "calc(100% - 1px) 1px")}, ${L("#aaa", "100% 1px", "1px calc(100% - 1px)")},
        ${L("#888", "4px 4px", "calc(100% - 9px) 1px")}, ${L("#888", "4px 4px", "1px 93px")},
        ${L("#fff", "calc(100% - 4px) 5px", "1px 93px")}, ${L("#fff", "5px 97px", "calc(100% - 9px) 1px")},
        #dddddd;
    }
    .banner {
      box-sizing: border-box; height: 92px;
      display: flex; align-items: center; justify-content: center; gap: 14px;
      padding: 0 12px;
      background: #ffffff;
      border: 1px solid #000000;
      overflow: hidden;
    }
    .logo {
      flex: none; width: 72px; height: 56px;
      display: flex; align-items: center; justify-content: center;
      background: repeating-conic-gradient(#5a5ac8 0 25%, #7474dc 0 50%) 0 0 / 2px 2px;
      --mdc-icon-size: 40px;
      color: #ffffff;
    }
    .logo ha-icon { display: inline-flex; filter: drop-shadow(1px 1px 0 #1d1d6e); }
    .word {
      font: 500 min(9.6cqw, 62px)/1 'EB Garamond', Garamond, 'Times New Roman', serif;
      letter-spacing: -0.03em;
      white-space: nowrap;
    }
    /* Four 16px lines, 8px in, like Version / Built-in Memory / ... */
    .info { padding: 5px 16px 4px 8px; }
    .info .r { display: flex; align-items: baseline; gap: 8px; min-width: 0; height: 16px; }
    .info b { font: var(--m3-large-font, 14px ${FONT}); line-height: 16px; font-weight: 400; font-synthesis: none; letter-spacing: 0.02em; white-space: nowrap; }
    .info span { font: var(--m3-text-font, 13px ${SMALL}); line-height: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .info .core { margin-left: auto; padding-left: 12px; }
    /* Lower part: the list, 19px rows (18px + a white line), with its scroll bar */
    .list {
      position: relative;
      padding-right: 15px;
      background: #eeeeee;
      border-top: 1px solid #000000;
      min-height: 84px;
    }
    .item {
      display: grid; grid-template-columns: 16px minmax(60px, 1fr) auto 41%;
      align-items: center; column-gap: 9px;
      height: 18px; padding: 0 9px 0 16px;
      border-bottom: 1px solid #ffffff;
      font: var(--m3-text-font, 13px ${SMALL}); line-height: 18px;
    }
    .item ha-icon { --mdc-icon-size: 16px; width: 16px; height: 16px; display: inline-flex; }
    .item span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .item .val { text-align: right; }
    /* Bar: sunk (#aaa above/left, white below/right), black line, 10px inside */
    .meter {
      box-sizing: border-box; height: 14px; padding: 1px;
      background:
        ${L("#aaa", "0 0", "calc(100% - 1px) 1px")}, ${L("#aaa", "0 0", "1px calc(100% - 1px)")},
        ${L("#fff", "100% 0", "1px 100%")}, ${L("#fff", "0 100%", "100% 1px")};
    }
    .meter.none { visibility: hidden; }
    .meter .in {
      position: relative; height: 12px; box-sizing: border-box;
      border: 1px solid #000000; overflow: hidden;
      background:
        ${L("#888", "0 0", "calc(100% - 1px) 1px")}, ${L("#ddd", "100% 1px", "1px calc(100% - 1px)")},
        ${L("#ddd", "0 100%", "100% 1px")}, #bbbbbb;
    }
    .meter .fill {
      position: absolute; left: 0; top: 0; bottom: 0; width: 0;
      background: ${BAR_LEFT} left top / 2px 10px no-repeat, ${BAR_RIGHT} right top / 4px 10px no-repeat, ${BAR_BODY};
      image-rendering: pixelated;
      transition: width 0.6s steps(8);
    }
    /* Too short for the rounded ends: flat dark blue with the black edge */
    .meter .fill.thin { background: ${L("#000", "100% 0", "1px 100%")}, #333394; }
    /* The empty part is shaded by the bar: #555 then #888 just right of it */
    .meter .fill::after {
      content: ""; position: absolute; left: 100%; top: 0; bottom: 0; width: 2px;
      background: linear-gradient(90deg, #555555 0 1px, #888888 1px 2px);
    }
    .meter .fill.full::after { display: none; }
    .vbar {
      position: absolute; top: -1px; right: 0; bottom: 15px; width: 15px; box-sizing: border-box;
      border-left: 1px solid #000000;
      background: ${L("#555", "0 0", "14px 1px")},
        ${DOWN} left bottom / 14px 14px no-repeat,
        linear-gradient(#888, #888) left bottom 14px / 14px 1px no-repeat,
        ${UP} left bottom 15px / 14px 14px no-repeat,
        linear-gradient(#555, #555) left bottom 29px / 14px 1px no-repeat,
        #eeeeee;
    }
    /* Size box cut into the window corner, like Mac OS 9 */
    .size {
      position: absolute; right: 1px; bottom: 1px; width: 19px; height: 19px;
      background: ${SIZEBOX} 0 0 / 19px 19px no-repeat;
      image-rendering: pixelated;
    }
  `;

  // System details, fetched once per page load (admin users).
  let detailsPromise = null;
  // Fetches System health + frontend version once per page (cached) for the info panel.
  function loadDetails(hass) {
    if (detailsPromise) return detailsPromise;
    const health = new Promise((resolve) => {
      let unsub = null, done = false, data = {};
      const finish = () => { if (done) return; done = true; if (unsub) unsub.then((u) => u && u()).catch(() => {}); resolve(data); };
      try {
        unsub = hass.connection.subscribeMessage((msg) => {
          if (msg.type === "initial") data = msg.data || {};
          else if (msg.type === "update" && msg.success && data[msg.domain]) data[msg.domain].info[msg.key] = msg.data;
          else if (msg.type === "finish") finish();
        }, { type: "system_health/info" });
        unsub.catch(() => finish());
      } catch (e) { finish(); }
      setTimeout(finish, 8000);
    });
    const frontend = hass.callWS({ type: "manifest/get", integration: "frontend" })
      .then((m) => {
        const req = (m.requirements || []).find((r) => r.startsWith("home-assistant-frontend=="));
        return req ? req.split("==")[1] : null;
      })
      .catch(() => null);
    detailsPromise = Promise.all([health, frontend]).then(([h, fe]) => {
      const ha = (h.homeassistant && h.homeassistant.info) || {};
      const sup = (h.hassio && h.hassio.info) || {};
      return {
        install: ha.installation_type || null,
        supervisor: sup.supervisor_version ? String(sup.supervisor_version).replace(/^supervisor-/, "") : null,
        os: sup.host_os || (ha.os_name ? `${ha.os_name} ${ha.os_version || ""}`.trim() : null),
        frontend: fe,
      };
    });
    return detailsPromise;
  }

  const num = (hass, id) => {
    const s = id && hass.states[id];
    if (!s) return null;
    const v = parseFloat(s.state);
    return Number.isFinite(v) ? { v, unit: s.attributes.unit_of_measurement || "" } : null;
  };
  const fmt = (v, d = 1) => (Math.abs(v) >= 100 ? Math.round(v).toString() : v.toFixed(d).replace(/\.0$/, ""));
  const toKBs = (r) => {
    if (!r) return 0;
    const u = r.unit.toLowerCase();
    const f = { "b/s": 0.001, "kb/s": 1, "kib/s": 1.024, "mb/s": 1000, "mib/s": 1048.6, "gb/s": 1e6, "kbit/s": 0.125, "mbit/s": 125, "gbit/s": 125000 }[u];
    return r.v * (f == null ? 1 : f);
  };
  const rate = (kbs) => (kbs >= 1000 ? `${fmt(kbs / 1000)} MB/s` : `${fmt(kbs)} kB/s`);

  // The custom card: renders the About window and updates the bars from hass states.
  class RetroAboutCard extends HTMLElement {
    setConfig(config) {
      this._config = { ...DEFAULTS, ...(config || {}) };
    }

    set hass(hass) {
      this._hass = hass;
      if (!this.shadowRoot) this._build();
      if (this._isOpen()) this._update();
    }

    getCardSize() { return 6; }
    getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }
    static getStubConfig() { return {}; }

    connectedCallback() {
      this._onToggle = () => this._sync(true);
      window.addEventListener(OPEN_EVENT, this._onToggle);
      requestAnimationFrame(() => this._sync(false));
      this._tick = setInterval(() => { if (this._isOpen()) this._update(); }, 30000);
    }
    disconnectedCallback() { window.removeEventListener(OPEN_EVENT, this._onToggle); clearInterval(this._tick); }

    _isOpen() { return window.__m3About.open || this.editMode || this.preview; }

    // The element that holds this card in its section's grid (hidden with it).
    _cell() {
      let node = this;
      for (let i = 0; i < 12 && node; i++) {
        const parent = node.parentElement || (node.parentNode && node.parentNode.host) || null;
        if (!parent) return null;
        if (node.parentElement && parent.children.length > 1 && getComputedStyle(parent).display === "grid") return node;
        node = parent;
      }
      return null;
    }

    _sync(fromMenu) {
      if (!this.shadowRoot && this._hass) this._build();
      const open = this._isOpen();
      this.toggleAttribute("hidden-window", !open);
      const cell = this._cell();
      if (cell) {
        if (open) cell.style.removeProperty("display");
        else cell.style.setProperty("display", "none");
      }
      if (open) {
        this._update();
        if (fromMenu && this.isConnected && this.offsetParent !== null) {
          requestAnimationFrame(() => this.scrollIntoView({ behavior: "smooth", block: "center" }));
        }
      }
    }

    _build() {
      const root = this.attachShadow({ mode: "open" });
      root.innerHTML = `<style>${STYLE}</style>
        <div class="win">
          <div class="tb"><span class="hit close" title="Close"></span><span class="ttl">About This Computer</span><span class="hit shade" title="Collapse / expand"></span></div>
          <div class="well">
          <div class="panel">
          <div class="banner"><div class="logo"><ha-icon icon="mdi:home-assistant"></ha-icon></div><div class="word">Home Assistant</div></div>
          <div class="info">
            <div class="r"><b>Installation method:</b><span data-k="install">…</span></div>
            <div class="r"><b>Supervisor:</b><span data-k="supervisor">…</span></div>
            <div class="r"><b>Operating System:</b><span data-k="os">…</span></div>
            <div class="r"><b>Frontend:</b><span data-k="frontend">…</span><span class="core" data-k="core"></span></div>
          </div>
          </div>
          <div class="list">
            ${ROWS.map((r) => `<div class="item" data-row="${r.key}"><ha-icon icon="${r.icon}" style="color:${r.color}"></ha-icon><span>${r.label}</span><span class="val">—</span><div class="meter${r.noBar ? " none" : ""}"><div class="in"><div class="fill"></div></div></div></div>`).join("")}
            <div class="vbar"></div>
          </div>
          </div>
          <div class="size"></div>
        </div>`;
      root.querySelectorAll("ha-icon").forEach((ic) => { ic.icon = ic.getAttribute("icon"); });
      const win = root.querySelector(".win");
      root.querySelector(".hit.close").addEventListener("click", (e) => {
        e.stopPropagation();
        window.__m3About.open = false;
        window.dispatchEvent(new Event(OPEN_EVENT));
      });
      const shade = (e) => { e.stopPropagation(); win.classList.toggle("shaded"); };
      root.querySelector(".hit.shade").addEventListener("click", shade);
      root.querySelector(".tb").addEventListener("dblclick", shade);
    }

    _set(key, text) {
      const el = this.shadowRoot.querySelector(`[data-k="${key}"]`);
      if (el && el.textContent !== text) el.textContent = text;
    }

    _row(key, text, frac) {
      const row = this.shadowRoot.querySelector(`[data-row="${key}"]`);
      if (!row) return;
      const val = row.querySelector(".val");
      if (val.textContent !== text) val.textContent = text;
      const fill = row.querySelector(".meter .fill");
      if (!fill) return;
      const f = frac == null ? 0 : Math.max(0, Math.min(1, frac));
      // Whole pixels, so the bar's 1px ends stay crisp.
      const inner = fill.parentElement.clientWidth || 0;
      const px = Math.round(f * inner);
      fill.style.width = inner ? `${px}px` : `${(f * 100).toFixed(1)}%`;
      fill.classList.toggle("thin", px > 0 && px < 8);
      fill.classList.toggle("full", inner > 0 && px >= inner);
    }

    _update() {
      const hass = this._hass;
      if (!hass || !this.shadowRoot) return;
      const c = this._config || DEFAULTS;
      this._set("core", hass.config && hass.config.version ? `Core ${hass.config.version}` : "");
      if (!this._details) {
        this._details = true;
        loadDetails(hass).then((d) => {
          this._set("install", d.install || "n/a");
          this._set("supervisor", d.supervisor || "n/a");
          this._set("os", d.os || "n/a");
          this._set("frontend", d.frontend || "n/a");
        });
      }
      // Temperature, always in Celsius: bar out of 85 °C (the Raspberry Pi 5 throttles there).
      const t = num(hass, c.temperature);
      const tc = t ? (t.unit.includes("F") ? (t.v - 32) * 5 / 9 : t.v) : null;
      this._row("temperature", t ? `${fmt(tc)} °C` : "n/a", t ? tc / 85 : null);
      const sp = num(hass, c.storage), su = num(hass, c.storage_used);
      this._row("storage", sp ? `${fmt(sp.v)} %${su ? ` · ${fmt(su.v)} ${su.unit}` : ""}` : "n/a", sp ? sp.v / 100 : null);
      const mp = num(hass, c.memory), mu = num(hass, c.memory_used);
      this._row("memory", mp ? `${fmt(mp.v)} %${mu ? ` · ${fmt(mu.v / (mu.unit === "MiB" ? 1024 : 1))} ${mu.unit === "MiB" ? "GiB" : mu.unit}` : ""}` : "n/a", mp ? mp.v / 100 : null);
      const ni = num(hass, c.network_in), no = num(hass, c.network_out);
      const kin = toKBs(ni), kout = toKBs(no);
      // Network: log scale up to 1 Gbit/s (125,000 kB/s).
      this._row("network", ni || no ? `↓${rate(kin)} ↑${rate(kout)}` : "n/a",
        ni || no ? Math.log10(1 + kin + kout) / Math.log10(1 + 125000) : null);
      const p = num(hass, c.processor);
      this._row("processor", p ? `${fmt(p.v)} %` : "n/a", p ? p.v / 100 : null);
      // Uptime: time since the last boot (System Monitor's Uptime sensor holds the boot time).
      const ub = c.uptime && hass.states[c.uptime];
      const boot = ub ? Date.parse(ub.state) : NaN;
      let up = "n/a";
      if (Number.isFinite(boot)) {
        const m = Math.max(0, Math.floor((Date.now() - boot) / 60000));
        const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
        up = `${d ? `${d} day${d === 1 ? "" : "s"}, ` : ""}${h}:${String(mm).padStart(2, "0")}`;
      }
      this._row("uptime", up, null);
    }
  }

  customElements.define("platinum-about-card", RetroAboutCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "platinum-about-card",
    name: "Platinum About This Computer",
    description: "Mac OS 9 About This Computer window with Home Assistant details and live system readings. Opened from the menu bar.",
  });
})();
