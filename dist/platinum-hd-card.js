// Retro HD card: a Mac OS 9 Finder disk window, `custom:platinum-hd-card`, titled
// "Home Assistant HD". Laid out pixel for pixel like a Mac OS 9 icon-view window:
// Platinum frame, header strip ("7 items, 412.3 GB available"), white icon area
// with 32px folder icons on a 128 x 64 grid, scroll bars and the size box.
//   - Click / tap a folder once: it is selected (icon darkened, name in white on black).
//   - Double-click / double-tap: the folder opens (zoom-rectangle animation, then its
//     `open` target if one is set: a "#hash" for a popup, or a dashboard path).
//   - Click the white space: nothing selected.
// The item count follows the folders; the free space comes from System Monitor's
// "Disk free" sensor (or, if that is unavailable, is worked out from used GiB and % used).
// Uses the real Mac OS 9 folder / disk icons from /config/www/os9-icons when they are there.
// Card options: title, folders: [{ name, open }], free (GiB sensor), storage (percent
// sensor), storage_used (GiB sensor).
// To undo: remove the card from the dashboard and delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-hd-card.js?v=N.
// Defines card types: custom:platinum-hd-card.
// Depends on: platinum-finder.js (opening folders), platinum-scrollbars.js (optional).
// Uses (from other files): window.__m3Finder, window.__m3HideCard, window.__m3Scrollbars,
//     window.__m3TrashCount.
// Sends events: m3-finder-open, m3-folder-open, m3-hd-refresh.
// Listens for events: m3-hd-refresh, m3-scrollbars-ready, m3-trash-changed.
//
// Code map (in file order):
//   RetroHdCard — The Home Assistant HD card: header, folder grid, selection and double-click
//     to open.
//
// Debugging:
//   • Dispatch window event m3-hd-refresh to redraw the folders; os9 icon files are optional.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (customElements.get("platinum-hd-card")) return;

  const FACE = "var(--m3-titlebar-face, #cccccc)";
  const LIGHT = "var(--m3-titlebar-stripe-light, #ffffff)";
  const DARK = "var(--m3-titlebar-stripe-dark, #777777)";
  const LINE = "var(--m3-titlebar-frame, #000000)";
  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";

  // Same title bar artwork as the other Platinum windows.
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

  const svg = (w, h, body) =>
    `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${body}</svg>`
    )}")`;
  const tri = (cells) => svg(14, 14, cells.map(([x, y, w, h]) => `<rect x='${x}' y='${y}' width='${w}' height='${h}' fill='#888'/>`).join(""));
  // Inactive scroll arrows (gray), 14x14 cells.
  const UP = tri([[6, 5, 2, 1], [5, 6, 4, 1], [4, 7, 6, 1], [3, 8, 8, 1]]);
  const DOWN = tri([[3, 5, 8, 1], [4, 6, 6, 1], [5, 7, 4, 1], [6, 8, 2, 1]]);
  const LEFT = tri([[5, 6, 1, 2], [6, 5, 1, 4], [7, 4, 1, 6], [8, 3, 1, 8]]);
  const RIGHT = tri([[5, 3, 1, 8], [6, 4, 1, 6], [7, 5, 1, 4], [8, 6, 1, 2]]);
  const pix = (rows, P) => svg(rows[0].length, rows.length, rows.map((row, y) => [...row].map((ch, x) =>
    P[ch] ? `<rect x='${x}' y='${y}' width='1' height='1' fill='${P[ch]}'/>` : "").join("")).join(""));
  // Size box, 19x19, cut into the window corner (measured from Mac OS 9).
  const SIZEBOX = (() => {
    const g = [];
    for (let y = 0; y < 19; y++) g.push(Array(19).fill("I"));
    for (let x = 0; x <= 15; x++) g[0][x] = "B";
    g[0][16] = "C";
    for (let x = 1; x <= 16; x++) g[1][x] = "C";
    for (let y = 1; y <= 15; y++) { g[y][0] = "B"; g[y][1] = "C"; }
    g[16][0] = "C"; g[16][1] = "C";
    const C = { 4: [9, 10], 5: [8], 6: [7, 11, 12], 7: [6, 10], 8: [5, 9, 13, 14], 9: [4, 8, 12], 10: [7, 11], 11: [6, 10], 12: [9], 13: [8] };
    const P = { 5: [10], 6: [9], 7: [8, 12], 8: [7, 11], 9: [6, 10, 14], 10: [5, 9, 13], 11: [8, 12], 12: [7, 11], 13: [10], 14: [9] };
    const E = { 10: [4], 12: [6], 14: [8] };
    for (const [y, xs] of Object.entries(C)) xs.forEach((x) => { g[y][x] = "C"; });
    for (const [y, xs] of Object.entries(P)) xs.forEach((x) => { g[y][x] = "P"; });
    for (const [y, xs] of Object.entries(E)) xs.forEach((x) => { g[y][x] = "E"; });
    return pix(g.map((r) => r.join("")), { B: "#000000", C: "#ffffff", I: "#cccccc", P: "#777777", E: "#aaaaaa" });
  })();
  // Original artwork: a purple folder in three-quarter view with a soft drop shadow (32x32).
  const FOLDER = `url("data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'>" +
    "<defs><linearGradient id='f' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#e2e2fd'/><stop offset='1' stop-color='#a4a4ea'/></linearGradient>" +
    "<linearGradient id='b' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#a7a7ee'/><stop offset='1' stop-color='#7d7dd8'/></linearGradient>" +
    "<filter id='s' x='-30%' y='-30%' width='160%' height='160%'><feGaussianBlur stdDeviation='1.2'/></filter></defs>" +
    "<path d='M25 15 L31 18.5 L31 29 L24 31.5 Z' fill='#000' opacity='.5' filter='url(#s)'/>" +
    "<path d='M1.5 2.5 L4.5 0.5 L8.5 2.5 L8.5 3.2 L24.5 10.5 L24.5 27.5 L1.5 17 Z' fill='url(#b)' stroke='#2e2e66' stroke-linejoin='round'/>" +
    "<path d='M21 13.5 L24.5 11.5 L24.5 27.5 L21 30.5 Z' fill='#5d5dc4' stroke='#1f1f55' stroke-linejoin='round'/>" +
    "<path d='M0.5 3.5 L21 13.3 L21 30.5 L0.5 21.5 Z' fill='url(#f)' stroke='#2e2e66' stroke-linejoin='round'/>" +
    "<path d='M1.5 5 L20 13.9' stroke='#fff' stroke-opacity='.85'/><path d='M1.5 5 L1.5 20.6' stroke='#fff' stroke-opacity='.55'/>" +
    "</svg>")}")`;
  // Small drive icon for the title (original artwork).
  const DRIVE = svg(18, 7, "<rect x='0.5' y='0.5' width='17' height='6' rx='1' fill='#fff' stroke='#000'/><rect x='2' y='4' width='2' height='1' fill='#000'/>");

  const L = (c, pos, size) => `linear-gradient(${c}, ${c}) ${pos} / ${size} no-repeat`;

  const STYLE = `
    :host { display: block; }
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
      overflow: hidden;
    }
    .win.shaded { padding: 0; height: 20px; }
    .win.shaded > :not(.tb) { display: none; }
    .tb { position: absolute; top: 1px; left: 1px; right: 1px; height: 17px; background: ${bar(2)}; }
    .tb .ttl {
      position: absolute; top: 0; left: 50%; transform: translateX(-50%);
      max-width: calc(100% - 104px); height: 16px; padding: 0 6px;
      display: flex; align-items: center; gap: 5px;
      background: ${FACE};
      font: var(--m3-large-font, 14px ${FONT}); line-height: 16px; font-weight: 400; font-synthesis: none;
      white-space: nowrap; overflow: hidden;
    }
    .tb .ttl i { flex: none; width: 18px; height: 7px; background: ${DRIVE} 0 0 / 18px 7px no-repeat; }
    .tb .hit { position: absolute; top: 1px; width: 15px; height: 15px; cursor: pointer; }
    .tb .hit.close { left: 1px; }
    .tb .hit.shade { right: 1px; }
    .well { border: 1px solid #000000; }
    /* Header strip: raised #ddd (white top/left, #aaa bottom/right), 20px */
    .hdr {
      height: 20px; box-sizing: border-box;
      display: flex; align-items: center; justify-content: center;
      font: var(--m3-views-font, 13px 'RetroBoot Small', Geneva, Verdana, sans-serif); line-height: 18px; letter-spacing: var(--m3-views-ls, normal); white-space: nowrap; overflow: hidden;
      background:
        ${L("#fff", "0 0", "calc(100% - 1px) 1px")}, ${L("#fff", "0 0", "1px calc(100% - 1px)")},
        ${L("#aaa", "1px 100%", "calc(100% - 1px) 1px")}, ${L("#aaa", "100% 1px", "1px calc(100% - 1px)")},
        #dddddd;
    }
    .main { position: relative; display: flex; border-top: 1px solid #000000; }
    /* 128 x 64 icon grid; the first column's centre is 50px in, like the Finder */
    .icons { flex: 1; min-width: 0; min-height: 182px; background: #ffffff; overflow: hidden; }
    .grid {
      display: grid; grid-template-columns: repeat(auto-fill, 128px); grid-auto-rows: 64px;
      align-content: start; margin-left: -14px; padding: 4px 0 6px;
    }
    .f { position: relative; height: 64px; display: flex; flex-direction: column; align-items: center; cursor: default; -webkit-tap-highlight-color: transparent; }
    .f .ic { width: 32px; height: 32px; background: ${FOLDER} 0 0 / 32px 32px no-repeat; }
    .f .nm {
      max-width: 122px; box-sizing: border-box;
      padding: 0 2px; height: 13px;
      font: var(--m3-views-font, 13px 'RetroBoot Small', Geneva, Verdana, sans-serif); line-height: var(--m3-views-lh, 13px); letter-spacing: var(--m3-views-ls, normal); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      color: #000000;
    }
    /* The user's real Mac OS 9 icons (/config/www/os9-icons) when present: folder 24, disk 1 */
    .win.os9 .f .ic { background: var(--ic, url("/local/os9-icons/24.png?v=1")) 0 0 / 32px 32px no-repeat; image-rendering: pixelated; }
    .win.os9 .tb .ttl i { width: 16px; height: 16px; background: url("/local/os9-icons/1.png?v=1") center / 16px 16px no-repeat; }
    .f.sel .ic { filter: brightness(0.5) saturate(0.7); }
    .f.sel .nm { background: #000000; color: #ffffff; }
    .vbar {
      position: relative; flex: none; width: 15px; box-sizing: border-box;
      margin-top: -1px;
      border-left: 1px solid #000000;
      background: ${L("#555", "0 0", "14px 1px")},
        ${DOWN} left bottom / 14px 14px no-repeat,
        ${L("#888", "left bottom 14px", "14px 1px")},
        ${UP} left bottom 15px / 14px 14px no-repeat,
        ${L("#555", "left bottom 29px", "14px 1px")},
        #eeeeee;
    }
    .hbar {
      height: 15px; box-sizing: border-box;
      border-top: 1px solid #000000;
      background:
        ${RIGHT} right 15px top / 14px 14px no-repeat,
        ${L("#888", "right 29px top", "1px 14px")},
        ${LEFT} right 30px top / 14px 14px no-repeat,
        ${L("#555", "right 44px top", "1px 14px")},
        #eeeeee;
    }
    .size {
      position: absolute; right: 1px; bottom: 1px; width: 19px; height: 19px;
      background: ${SIZEBOX} 0 0 / 19px 19px no-repeat;
      image-rendering: pixelated;
    }
    .zoom { position: absolute; border: 1px dotted #000000; pointer-events: none; box-sizing: border-box; }
  `;

  // Default folders: Control Panels, then one folder per Home Assistant area (room).
  // They open Retro Finder windows (list view of the room, or the control panels).
  // Then Applications and Documents (Retro Apps), the rooms, and the Trash (full icon
  // when it holds documents).
  const defaultFolders = (hass) => [
    { name: "Applications", finder: "applications", os9: 44 },
    { name: "Control Panels", finder: "control-panels", os9: 36 },
    { name: "Documents", finder: "documents", os9: "folder-documents" }, // Mac OS 9 Documents folder (falls back to the plain folder)
    ...Object.values((hass && hass.areas) || {}).map((a) => ({ name: a.name, finder: "area", id: a.area_id })),
    { name: "Trash", finder: "trash", os9: window.__m3TrashCount ? 6 : 7 },
  ];
  window.addEventListener("m3-trash-changed", () => document.dispatchEvent(new Event("m3-hd-refresh")));

  // The Home Assistant HD card: header, folder grid, selection and double-click to open.
  class RetroHdCard extends HTMLElement {
    setConfig(config) {
      this._config = {
        title: "Home Assistant HD",
        free: "sensor.system_monitor_disk_free",
        storage: "sensor.system_monitor_disk_usage",
        storage_used: "sensor.system_monitor_disk_use",
        ...(config || {}),
      };
      this._custom = Array.isArray(this._config.folders) && this._config.folders.length;
      this._folders = this._custom ? this._config.folders : defaultFolders(this._hass);
      if (this.shadowRoot) this._render();
    }
    set hass(hass) {
      this._hass = hass;
      if (!this.shadowRoot) {
        this._build();
        document.addEventListener("m3-hd-refresh", () => { if (!this._custom && this._hass) { this._folders = defaultFolders(this._hass); this._render(); } });
      }
      if (!this._custom && this._config) {
        const sig = Object.keys(hass.areas || {}).map((k) => `${k}:${hass.areas[k].name}`).join("|");
        if (sig !== this._areaSig) { this._areaSig = sig; this._folders = defaultFolders(hass); this._render(); }
      }
      this._header();
    }
    getCardSize() { return 5; }
    getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }
    static getStubConfig() { return {}; }

    _build() {
      const root = this.attachShadow({ mode: "open" });
      root.innerHTML = `<style>${STYLE}</style>
        <div class="win">
          <div class="tb"><span class="hit close" title="Close"></span><span class="ttl"><i></i><span class="tt"></span></span><span class="hit shade" title="Collapse / expand"></span></div>
          <div class="well">
            <div class="hdr"></div>
            <div class="main"><div class="icons"><div class="grid"></div></div><div class="vbar"></div></div>
            <div class="hbar"></div>
          </div>
          <div class="size"></div>
        </div>`;
      const win = root.querySelector(".win");
      // Mac OS 9 scroll bars (platinum-scrollbars.js), whenever that file loads.
      if (window.__m3Scrollbars) window.__m3Scrollbars.attach(root);
      else window.addEventListener("m3-scrollbars-ready", () => window.__m3Scrollbars.attach(root), { once: true });
      const probe = new Image();
      probe.onload = () => win.classList.add("os9");
      probe.src = "/local/os9-icons/24.png?v=1";
      root.querySelector(".hit.close").addEventListener("click", (e) => {
        e.stopPropagation();
        if (window.__m3HideCard) window.__m3HideCard(this);
      });
      const shade = (e) => { e.stopPropagation(); win.classList.toggle("shaded"); };
      root.querySelector(".hit.shade").addEventListener("click", shade);
      root.querySelector(".tb").addEventListener("dblclick", shade);
      // Clicking the white space clears the selection.
      root.querySelector(".icons").addEventListener("click", (e) => { if (!e.target.closest(".f")) this._select(-1); });
      this._render();
    }

    _render() {
      const root = this.shadowRoot;
      if (!root) return;
      root.querySelector(".tt").textContent = this._config.title || "Home Assistant HD";
      const box = root.querySelector(".grid");
      box.textContent = "";
      this._folders.forEach((f, i) => {
        const el = document.createElement("div");
        el.className = "f";
        el.innerHTML = `<div class="ic"></div><div class="nm"></div>`;
        el.querySelector(".nm").textContent = f.name || "untitled folder";
        if (typeof f.os9 === "number") el.querySelector(".ic").style.setProperty("--ic", `url("/local/os9-icons/${f.os9}.png?v=1")`);
        else if (f.os9) {
          // Named icons are optional extras: use one only once it has loaded.
          const ic = el.querySelector(".ic"), url = `/local/os9-icons/${f.os9}.png?v=1`, img = new Image();
          img.onload = () => ic.style.setProperty("--ic", `url("${url}")`); img.src = url;
        }
        el.title = f.name || "";
        let last = 0;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          const now = Date.now();
          if (now - last < 450) { last = 0; this._open(i, el); return; }
          last = now;
          this._select(i);
        });
        box.appendChild(el);
      });
      this._select(this._sel == null ? -1 : this._sel);
      this._header();
    }

    _select(i) {
      this._sel = i;
      this.shadowRoot.querySelectorAll(".f").forEach((el, k) => el.classList.toggle("sel", k === i));
      // Share the selection with the Finder (File > Get Info / Open).
      const f = this._folders && this._folders[i];
      if (window.__m3Finder && f && f.finder) window.__m3Finder.select(f.finder === "area" ? { type: "area", id: f.id, win: "hd" } : { type: "folder", id: f.finder, name: f.name, os9: f.os9, win: "hd" });
      else if (window.__m3Finder && i < 0 && window.__m3Finder.selection && window.__m3Finder.selection.win === "hd") window.__m3Finder.select(null);
    }

    // Mac OS 9 "zoom rects" from the icon out to the window, then the folder's target.
    _open(i, el) {
      this._select(i);
      const win = this.shadowRoot.querySelector(".win");
      const wr = win.getBoundingClientRect(), ir = el.querySelector(".ic").getBoundingClientRect();
      const from = { x: ir.left - wr.left, y: ir.top - wr.top, w: ir.width, h: ir.height };
      const to = { x: 8, y: 24, w: wr.width - 18, h: wr.height - 30 };
      const finder = !!(this._folders[i] && this._folders[i].finder && !this._folders[i].open);
      const steps = finder ? 0 : 8; // Finder windows run their own zoom from the icon.
      for (let s = 1; s <= steps; s++) {
        setTimeout(() => {
          const t = s / steps;
          const z = document.createElement("div");
          z.className = "zoom";
          z.style.left = `${Math.round(from.x + (to.x - from.x) * t)}px`;
          z.style.top = `${Math.round(from.y + (to.y - from.y) * t)}px`;
          z.style.width = `${Math.round(from.w + (to.w - from.w) * t)}px`;
          z.style.height = `${Math.round(from.h + (to.h - from.h) * t)}px`;
          win.appendChild(z);
          setTimeout(() => z.remove(), 90);
        }, s * 22);
      }
      const target = this._folders[i] && this._folders[i].open;
      const fold = this._folders[i] || {};
      const icRect = el.querySelector(".ic").getBoundingClientRect();
      setTimeout(() => {
        this.dispatchEvent(new CustomEvent("m3-folder-open", { detail: { index: i, folder: this._folders[i] }, bubbles: true, composed: true }));
        if (!target && fold.finder) {
          window.dispatchEvent(new CustomEvent("m3-finder-open", { detail: { kind: fold.finder, id: fold.id, from: icRect } }));
          return;
        }
        if (!target) return;
        if (target.startsWith("#")) { if (location.hash === target) location.hash = ""; location.hash = target; }
        else {
          history.pushState(null, "", target);
          window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
        }
      }, steps * 22 + 60);
    }

    _header() {
      const root = this.shadowRoot;
      if (!root) return;
      const n = this._folders.length;
      let free = null;
      const hass = this._hass, c = this._config || {};
      const gib = (st) => {
        let v = parseFloat(st && st.state);
        if (st && /mib/i.test(st.attributes.unit_of_measurement || "")) v /= 1024;
        return v;
      };
      if (hass && Number.isFinite(gib(hass.states[c.free]))) free = gib(hass.states[c.free]);
      else if (hass) {
        const pct = parseFloat(hass.states[c.storage] && hass.states[c.storage].state);
        const u = hass.states[c.storage_used];
        let used = parseFloat(u && u.state);
        if (u && /mib/i.test(u.attributes.unit_of_measurement || "")) used /= 1024;
        if (Number.isFinite(pct) && Number.isFinite(used) && pct > 0) free = used * (100 / pct) - used;
      }
      const text = `${n} item${n === 1 ? "" : "s"}${free == null ? "" : `, ${free.toFixed(1)} GB available`}`;
      const h = root.querySelector(".hdr");
      if (h.textContent !== text) h.textContent = text;
    }
  }

  customElements.define("platinum-hd-card", RetroHdCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "platinum-hd-card",
    name: "Platinum HD window",
    description: "Mac OS 9 Finder disk window with folder icons and free space.",
  });
})();
