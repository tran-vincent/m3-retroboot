// Retro Desktop Pictures: a Launcher-style window card, `custom:platinum-desktop-card`,
// in Stickies purple. Click a picture to make it the dashboard wallpaper on every
// view; "Theme Default" goes back to the theme's own background. "Change picture"
// switches automatically to the next picture in the chosen set (in order or at
// random). Each browser remembers its own choice.
// Pictures are served from /config/www/wallpapers/ (/local/wallpapers/), with
// thumbnails in /config/www/wallpapers/thumbs/. Patterns are small tiles repeated
// across the screen (/config/www/wallpapers/patterns/<name>.png, also their own
// thumbnails); Colors are plain solid colors. The window frame and title bar
// come from the "M3 title bars" resource, like every M3 card.
// Card options: title (default "Desktop Pictures"), icon (default mdi:image-multiple).
// To undo: remove the card from the dashboard and delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-desktop-card.js?v=N.
// Defines card types: custom:platinum-desktop-card.
// Depends on: Wallpaper files in /config/www/wallpapers/ (see PICS/TILES/COLORS).
// Provides (window globals): window.__m3Desktop.
// Uses (from other files): window.__m3TitleBarsApply.
// Saved settings (localStorage / Home Assistant user data): m3-desktop-changed.
//
// Code map (in file order):
//   findDeep — Searches open shadow roots for a selector.
//   clearLayer — Removes the wallpaper layer.
//   apply — Paints the chosen picture/pattern/color behind the dashboard (cross-fade).
//   setPicture — Saves and applies a new choice.
//   inSet — Lists the pictures in the selected set (for automatic changing).
//   rotateTick — Timer: moves to the next picture when it is due.
//   RetroDesktopCard — The Desktop Pictures card (category buttons, thumbnails, options).
//
// Debugging:
//   • window.__m3Desktop; localStorage keys m3-wp-* hold the choice and the change timer.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Desktop) return;
  window.__m3Desktop = true;

  const BASE = "/local/wallpapers/";
  const PICS = [
    ["3d-capsule", "Capsule", "3D"], ["3d-tub", "Tub", "3D"], ["3d-ufo-1", "UFO 1", "3D"],
    ["convergency-convergence-1", "Convergence 1", "Convergency"], ["convergency-convergence-4", "Convergence 4", "Convergency"],
    ["convergency-convergence-10", "Convergence 10", "Convergency"], ["convergency-convergence-11", "Convergence 11", "Convergency"],
    ["ensemble-blueberry-oxygen", "Blueberry Oxygen", "Ensemble"], ["ensemble-blueberry-union", "Blueberry Union", "Ensemble"],
    ["ensemble-grape-gravity", "Grape Gravity", "Ensemble"], ["ensemble-grape-mission", "Grape Mission", "Ensemble"],
    ["ensemble-lime-horizon", "Lime Horizon", "Ensemble"], ["ensemble-lime-sharp", "Lime Sharp", "Ensemble"],
    ["ensemble-quantum-foam", "Quantum Foam", "Ensemble"], ["ensemble-strawberry-baby", "Strawberry Baby", "Ensemble"],
    ["ensemble-strawberry-parabola", "Strawberry Parabola", "Ensemble"], ["ensemble-tangerine-fusion", "Tangerine Fusion", "Ensemble"],
    ["ensemble-tangerine-melt", "Tangerine Melt", "Ensemble"],
    ["photo-bottles", "Bottles", "Photo"], ["photo-golden-poppy", "Golden Poppy", "Photo"],
    ["photo-mac-os-background", "Mac OS Background", "Photo"], ["photo-shutters", "Shutters", "Photo"],
  ].map(([slug, name, set]) => ({ slug, name, set }));
  // Desktop patterns (tiles repeated at their own size) and solid colors.
  const TILES = [
    ["bossanova-bondi", "Bossanova Bondi"],
    ["bossanova-poppy-2", "Bossanova Poppy 2"],
    ["bossanova-poppy", "Bossanova Poppy"],
    ["bubbles-bondi", "Bubbles Bondi"],
    ["bubbles-poppy", "Bubbles Poppy"],
    ["candy-bar-azul", "Candy Bar Azul"],
    ["candy-bar-pistachio", "Candy Bar Pistachio"],
    ["candy-bar-sunny", "Candy Bar Sunny"],
    ["candy-bar", "Candy Bar"],
    ["diagonals-bondi-dark", "Diagonals Bondi Dark"],
    ["diagonals-bondi", "Diagonals Bondi"],
    ["diagonals-poppy", "Diagonals Poppy"],
    ["flat-peanuts-poppy", "Flat Peanuts Poppy"],
    ["flat-peanuts", "Flat Peanuts"],
    ["lollipop-2", "Lollipop 2"],
    ["lollipop-3", "Lollipop 3"],
    ["lollipop-4", "Lollipop 4"],
    ["lollipop-5", "Lollipop 5"],
    ["lollipop", "Lollipop"],
    ["mac-os-default", "Mac OS Default"],
    ["peanuts-azul", "Peanuts Azul"],
    ["peanuts-pistachio", "Peanuts Pistachio"],
    ["rio-azul", "Rio Azul"],
    ["rio-pistachio", "Rio Pistachio"],
    ["ripple-azul", "Ripple Azul"],
    ["ripple-bondi", "Ripple Bondi"],
    ["ripple-poppy", "Ripple Poppy"],
    ["waves-azul", "Waves Azul"],
    ["waves-bondi", "Waves Bondi"],
  ];
  const COLORS = [
    ["azul-dark", "Azul Dark", "#30467d"],
    ["azul-extra-light", "Azul Extra Light", "#87a6e8"],
    ["azul-light", "Azul Light", "#7d99d7"],
    ["bondi-dark", "Bondi Dark", "#0c706b"],
    ["bondi-extra-dark", "Bondi Extra Dark", "#00454a"],
    ["bondi-light", "Bondi Light", "#59b8ae"],
    ["bondi-medium", "Bondi Medium", "#2ea699"],
    ["bondi", "Bondi", "#2e9e8f"],
    ["french-blue-dark", "French Blue Dark", "#63639c"],
    ["french-blue-light", "French Blue Light", "#9999cc"],
    ["pistachio-dark", "Pistachio Dark", "#99cc3d"],
    ["pistachio-light", "Pistachio Light", "#e8f5ba"],
    ["pistachio-medium", "Pistachio Medium", "#caee7f"],
    ["poppy-dark", "Poppy Dark", "#e14200"],
    ["poppy-light", "Poppy Light", "#fd8502"],
    ["poppy-medium", "Poppy Medium", "#ff5400"],
    ["poppy", "Poppy", "#ff7011"],
    ["sunny-dark", "Sunny Dark", "#e6bf42"],
    ["sunny-light", "Sunny Light", "#ffeb84"],
    ["sunny", "Sunny", "#f3e66e"],
  ];
  for (const [slug, name] of TILES) PICS.push({ slug: "pattern-" + slug, name, set: "Patterns", tile: `${BASE}patterns/${slug}.png` });
  for (const [slug, name, color] of COLORS) PICS.push({ slug: "color-" + slug, name, set: "Colors", color });
  const SETS = ["3D", "Convergency", "Ensemble", "Photo", "Patterns", "Colors"];
  const INTERVALS = [
    [0, "Never"], [60e3, "Every minute"], [5 * 60e3, "Every 5 minutes"], [15 * 60e3, "Every 15 minutes"],
    [60 * 60e3, "Every hour"], [24 * 60 * 60e3, "Every day"],
  ];

  const ls = (k, d = "") => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { /* ignore */ } };
  const K = { pic: "m3-wp-picture", set: "m3-wp-set", every: "m3-wp-every", random: "m3-wp-random", last: "m3-wp-last" };
  const CHANGED = "m3-desktop-changed";
  // Only on these dashboards (by the address after the host). "Mac OS 9" is /mac-os-9;
  // add another url_path here to allow it there too.
  const RETRO_DASHBOARDS = ["mac-os-9"];
  const retroDash = () => RETRO_DASHBOARDS.includes(location.pathname.split("/").filter(Boolean)[0] || "");

  // ---- Wallpaper layer -----------------------------------------------------------
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    hui-view { position: relative; z-index: 1; }
    .m3wp {
      position: fixed; inset: 0; z-index: 0; pointer-events: none;
      background: #000 center / cover no-repeat;
      transition: opacity 1.2s ease;
    }
  `);
  let root = null, layer = null, shownSlug = "";

  // Searches open shadow roots for a selector.
  function findDeep(sel, node = document, depth = 0) {
    if (depth > 9 || !node) return null;
    const direct = node.querySelector && node.querySelector(sel);
    if (direct) return direct;
    for (const el of node.querySelectorAll ? node.querySelectorAll("*") : []) {
      if (el.shadowRoot) {
        const r = findDeep(sel, el.shadowRoot, depth + 1);
        if (r) return r;
      }
    }
    return null;
  }

  // Removes the wallpaper layer.
  function clearLayer() {
    if (layer) layer.remove();
    layer = null; shownSlug = "";
    if (root && root.shadowRoot) root.shadowRoot.adoptedStyleSheets = root.shadowRoot.adoptedStyleSheets.filter((s) => s !== sheet);
  }

  // Paints the chosen picture/pattern/color behind the dashboard (cross-fade).
  function apply() {
    const slug = ls(K.pic);
    const pic = PICS.find((p) => p.slug === slug);
    if (root && !root.isConnected) { clearLayer(); root = null; }
    if (!pic || !retroDash()) { clearLayer(); root = null; return; } // no picture on other dashboards
    if (!root) root = findDeep("hui-root");
    if (!root || !root.shadowRoot) { root = null; return; } // not on a dashboard page
    const sr = root.shadowRoot;
    const host = sr.querySelector("hui-view-container") || sr;
    if (!sr.adoptedStyleSheets.includes(sheet)) sr.adoptedStyleSheets = [...sr.adoptedStyleSheets, sheet];
    if (layer && layer.isConnected && shownSlug === slug) return;
    // Cross-fade: the new picture fades in over the old one, then the old one goes.
    const el = document.createElement("div");
    el.className = "m3wp";
    if (pic.color) el.style.background = pic.color;
    else if (pic.tile) el.style.background = `${pic.color || "#000"} url("${pic.tile}") 0 0 / auto repeat`;
    else el.style.backgroundImage = `url("${BASE}${pic.slug}.jpg")`;
    const old = layer && layer.isConnected ? layer : null;
    el.style.opacity = old ? "0" : "1";
    // First thing in the view container, so the cards and effects sit above it.
    if (old) old.after(el); else host.insertBefore(el, host.firstChild);
    layer = el; shownSlug = slug;
    if (old) {
      requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = "1"; }));
      setTimeout(() => old.remove(), 1400);
    }
  }

  // Saves and applies a new choice.
  function setPicture(slug) {
    lsSet(K.pic, slug);
    lsSet(K.last, Date.now());
    apply();
    window.dispatchEvent(new Event(CHANGED));
  }

  // "Change picture": move on to the next picture in the chosen set when it's time.
  function inSet(set) { return set && set !== "all" ? PICS.filter((p) => p.set === set) : PICS; }
  // Timer: moves to the next picture when it is due.
  function rotateTick() {
    const every = parseInt(ls(K.every, "0"), 10) || 0;
    if (!every) return;
    if (Date.now() - (parseInt(ls(K.last, "0"), 10) || 0) < every) return;
    const list = inSet(ls(K.set, "all"));
    if (!list.length) return;
    const i = list.findIndex((p) => p.slug === ls(K.pic));
    let next;
    if (ls(K.random) === "1" && list.length > 1) {
      do { next = list[Math.floor(Math.random() * list.length)]; } while (next.slug === ls(K.pic));
    } else next = list[(i + 1) % list.length];
    setPicture(next.slug);
  }

  window.addEventListener("location-changed", () => setTimeout(apply, 200));
  window.addEventListener("popstate", () => setTimeout(apply, 200));
  window.addEventListener("storage", (e) => { if (e.key && e.key.startsWith("m3-wp-")) { apply(); window.dispatchEvent(new Event(CHANGED)); } });
  setInterval(apply, 3000);
  setInterval(rotateTick, 15000);
  setTimeout(() => { apply(); rotateTick(); }, 300);

  // ---- The card --------------------------------------------------------------------
  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  // "Theme Default" button: a small lavender checkerboard like the RetroBoot desktop.
  const THEME_THUMB = `data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='64' height='48' shape-rendering='crispEdges'>" +
    "<defs><pattern id='p' width='4' height='4' patternUnits='userSpaceOnUse'><rect width='4' height='4' fill='#66669d'/>" +
    "<rect width='2' height='2' fill='#606099'/><rect x='2' y='2' width='2' height='2' fill='#606099'/></pattern></defs>" +
    "<rect width='64' height='48' fill='url(#p)'/><rect x='18' y='12' width='28' height='22' fill='#dddddd' stroke='#000'/>" +
    "<rect x='18' y='12' width='28' height='5' fill='#bbbbbb' stroke='#000'/></svg>")}`;

  const CARD_CSS = `
    :host { display: block; }
    ha-card { display: block; }
    .dp {
      color: #000000;
      font: var(--m3-large-font, 12px ${FONT}); line-height: 16px;
      font-synthesis: none;
      user-select: none; -webkit-user-select: none;
      cursor: default;
    }
    /* Stickies purple (#ccccfb) in place of the Launcher's beige */
    .frame {
      padding: 7px;
      background: repeating-conic-gradient(#b8b8ee 0 25%, #d6d6fc 0 50%) 0 0 / 2px 2px;
    }
    .cats { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 6px 12px; margin-bottom: 8px; }
    .cat {
      height: 20px; padding: 0 6px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
      border: 1px solid #111111; border-radius: 3px;
      background: #c8c8c8;
      box-shadow: inset 1px 1px 0 #afafaf, inset 2px 2px 0 #e4e4e4, inset -1px -1px 0 #777777, inset -2px -2px 0 #909090;
      font: inherit; font-size: 12px; line-height: 18px; color: #000000; text-align: center;
      cursor: pointer;
    }
    .cat.sel { background: #b4b4e8; }
    .cat:active { background: #8c8c8c; color: #ffffff; box-shadow: inset 1px 1px 0 #555555, inset -1px -1px 0 #aaaaaa; }
    .pane {
      border: 1px solid #1f1f2a;
      box-shadow: inset 1px 1px 0 #c4c4ee;
      background: repeating-conic-gradient(#eeeefe 0 25%, #e6e6fc 0 50%) 0 0 / 2px 2px;
      padding: 10px 4px 8px;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
      gap: 10px 4px;
      min-height: 96px;
    }
    .item { display: flex; flex-direction: column; align-items: center; gap: 5px; cursor: pointer; }
    .item[hidden] { display: none; }
    .ib {
      width: 76px; height: 60px; box-sizing: border-box;
      display: flex; align-items: center; justify-content: center;
      border: 1px solid #111111; border-radius: 2px;
      background: #c8c8c8;
      box-shadow: inset 1px 1px 0 #afafaf, inset 3px 3px 0 #e4e4e4, inset -1px -1px 0 #777777, inset -3px -3px 0 #909090;
    }
    .ib img { width: 64px; height: 48px; object-fit: cover; border: 1px solid #000; box-sizing: border-box; background: #66669d; pointer-events: none; }
    .item.on .ib {
      background: #9a9a9a;
      box-shadow: inset 1px 1px 0 #555555, inset 3px 3px 0 #7a7a7a, inset -1px -1px 0 #bbbbbb;
    }
    .item.on .ib img { transform: translate(1px, 1px); }
    .item .lbl { max-width: 104px; padding: 0 3px; text-align: center; font: var(--m3-text-font, 13px ${SMALL}); line-height: 15px; font-synthesis: none; }
    .item.on .lbl { background: #000000; color: #ffffff; }
    .opts {
      display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px;
      margin-top: 8px; padding: 2px 2px 0;
    }
    .opts label { display: inline-flex; align-items: center; gap: 6px; }
    .opts select {
      font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; color: #000;
      height: 20px; padding: 0 22px 0 6px;
      border: 1px solid #111111; border-radius: 3px;
      background-color: #dddddd;
      box-shadow: inset 1px 1px 0 #ffffff, inset -1px -1px 0 #888888, 1px 1px 0 #555555;
      -webkit-appearance: none; appearance: none;
      background-image:
        linear-gradient(#999, #999), linear-gradient(#fff, #fff),
        url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='7' height='10'><path d='M0 4 L3.5 0 L7 4 Z M0 6 L3.5 10 L7 6 Z' fill='#000'/></svg>")}");
      background-position: right 17px top 2px, right 16px top 2px, right 5px center;
      background-size: 1px 14px, 1px 14px, 7px 10px;
      background-repeat: no-repeat;
    }
    .opts input[type=checkbox] { accent-color: #333399; margin: 0; }
    .opts .note { font: var(--m3-text-font, 12px ${SMALL}); line-height: 16px; color: #333355; }
  `;

  // The Desktop Pictures card (category buttons, thumbnails, options).
  class RetroDesktopCard extends HTMLElement {
    setConfig(config) {
      this._config = { title: "Desktop Pictures", icon: "mdi:image-multiple", ...(config || {}) };
      if (this._win && window.__m3TitleBarsApply) window.__m3TitleBarsApply(this);
    }
    set hass(h) { this._hass = h; }
    getCardSize() { return 5; }
    getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }
    static getStubConfig() { return {}; }

    connectedCallback() {
      if (!this._win) this._render();
      this._onChange = () => this._refresh();
      window.addEventListener(CHANGED, this._onChange);
      this._refresh();
    }
    disconnectedCallback() { window.removeEventListener(CHANGED, this._onChange); }

    _render() {
      const sr = this.shadowRoot || this.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = CARD_CSS;
      const card = document.createElement("ha-card");
      const win = document.createElement("div");
      win.className = "dp";
      win.innerHTML = `<div class="frame"><div class="cats"></div><div class="pane"></div><div class="opts">
          <label>Change picture: <select class="every"></select></label>
          <label><input type="checkbox" class="random"> Random order</label>
          <span class="note"></span></div></div>`;
      card.appendChild(win);

      const cats = win.querySelector(".cats");
      for (const t of ["All Pictures", ...SETS]) {
        const key = t === "All Pictures" ? "all" : t;
        const b = document.createElement("div");
        b.className = "cat"; b.dataset.tab = key; b.textContent = t;
        b.addEventListener("click", () => { lsSet(K.set, key); window.dispatchEvent(new Event(CHANGED)); });
        cats.appendChild(b);
      }

      const pane = win.querySelector(".pane");
      const add = (slug, name, set, src) => {
        const it = document.createElement("div");
        it.className = "item"; it.dataset.slug = slug; it.dataset.set = set;
        it.title = slug ? `${name} (${set})` : "Use the theme's own background";
        it.innerHTML = `<div class="ib"><img alt="" loading="lazy"></div><div class="lbl"></div>`;
        it.querySelector("img").src = src;
        it.querySelector(".lbl").textContent = name;
        it.addEventListener("click", () => setPicture(slug));
        pane.appendChild(it);
      };
      add("", "Theme Default", "", THEME_THUMB);
      const swatch = (c) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='48'><rect width='64' height='48' fill='${c}'/></svg>`)}`;
      for (const p of PICS) add(p.slug, p.name, p.set, p.color ? swatch(p.color) : p.tile || `${BASE}thumbs/${p.slug}.jpg`);

      const sel = win.querySelector("select.every");
      for (const [ms, label] of INTERVALS) {
        const o = document.createElement("option");
        o.value = String(ms); o.textContent = label;
        sel.appendChild(o);
      }
      sel.addEventListener("change", () => {
        lsSet(K.every, sel.value);
        lsSet(K.last, Date.now()); // count from now
        window.dispatchEvent(new Event(CHANGED));
      });
      const rnd = win.querySelector("input.random");
      rnd.addEventListener("change", () => { lsSet(K.random, rnd.checked ? "1" : "0"); window.dispatchEvent(new Event(CHANGED)); });

      sr.append(style, card);
      this._win = win;
      // Platinum window chrome from the "M3 title bars" resource, when loaded.
      if (window.__m3TitleBarsApply) window.__m3TitleBarsApply(this);
    }

    _refresh() {
      if (!this._win) return;
      const tab = ls(K.set, "all"), pic = ls(K.pic);
      this._win.querySelectorAll(".cat").forEach((b) => b.classList.toggle("sel", b.dataset.tab === tab));
      this._win.querySelectorAll(".item").forEach((it) => {
        it.classList.toggle("on", it.dataset.slug === pic);
        it.hidden = tab !== "all" && it.dataset.slug !== "" && it.dataset.set !== tab;
      });
      const sel = this._win.querySelector("select.every");
      sel.value = ls(K.every, "0");
      if (!sel.value) sel.value = "0";
      this._win.querySelector("input.random").checked = ls(K.random) === "1";
      const every = parseInt(ls(K.every, "0"), 10) || 0;
      this._win.querySelector(".note").textContent = every
        ? `Cycling through ${tab === "all" ? "all pictures" : `the ${tab} set`}`
        : "";
    }
  }

  if (!customElements.get("platinum-desktop-card")) customElements.define("platinum-desktop-card", RetroDesktopCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "platinum-desktop-card",
    name: "Platinum Desktop Pictures",
    description: "Launcher-style window that sets and automatically changes the dashboard wallpaper.",
  });
})();
