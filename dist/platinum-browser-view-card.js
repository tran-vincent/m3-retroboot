// Retro Browser view card: opens the Retro Browser ("Internet Explorer") window filling
// two-thirds of the screen, centered, whenever this card's view is shown, and closes it when you leave the view.
//   type: custom:platinum-browser-view-card
//   auto_open: false   # optional: only open when the button is pressed
// Needs the Retro Finder and Retro Browser resources (the window itself is theirs).
// To undo: delete this resource and the view that uses it.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-browser-view-card.js?v=N.
// Defines card types: custom:platinum-browser-view-card.
// Depends on: platinum-finder.js and platinum-browser.js.
// Uses (from other files): window.__m3Finder.
//
// Code map (in file order):
//   RetroBrowserViewCard — The card: opens/closes the browser window as its view is shown/left.
//
// Debugging:
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (customElements.get("platinum-browser-view-card")) return;

  const KEY = "app:browser";
  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const F = () => window.__m3Finder;
  const ready = () => !!(F() && F().apps && F().apps.browser);

  // The card: opens/closes the browser window as its view is shown/left.
  class RetroBrowserViewCard extends HTMLElement {
    setConfig(config) { this._config = config || {}; }
    set hass(hass) { this._hass = hass; }
    getCardSize() { return 12; }
    getGridOptions() { return { columns: "full", rows: 8 }; }

    connectedCallback() {
      if (!this.shadowRoot) {
        const root = this.attachShadow({ mode: "open" });
        root.innerHTML = `<style>
          :host { display: block; }
          .box { min-height: 220px; height: calc(100vh - 170px); display: flex; flex-direction: column;
            align-items: center; justify-content: center; gap: 12px; text-align: center;
            font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; color: var(--primary-text-color); }
          button { font: var(--m3-large-font, 12px ${FONT}); color: #000; background: #dddddd; border: 1px solid #000; border-radius: 4px;
            height: 22px; padding: 0 14px; cursor: pointer; box-shadow: inset 1px 1px 0 #fff, inset -1px -1px 0 #999; }
          button:active { background: #333399; color: #fff; box-shadow: none; }
        </style>
        <div class="box"><span class="msg">Opening Internet Explorer…</span><button>Open Internet Explorer</button></div>`;
        root.querySelector("button").addEventListener("click", () => this._open(true));
      }
      this._alive = true;
      clearTimeout(this._t);
      this._t = setTimeout(() => this._open(false), 350);
      this._onResize = () => {
        const w = this._w;
        if (w && w.el.isConnected && !w.prev) this._fit(w); // keep it centered (unless zoomed full-screen)
      };
      window.addEventListener("resize", this._onResize);
    }

    disconnectedCallback() {
      this._alive = false;
      clearTimeout(this._t);
      window.removeEventListener("resize", this._onResize);
      const w = this._w;
      this._w = null;
      if (w && w.el.isConnected) {
        const x = w.el.querySelector(".close");
        if (x) x.click(); // the browser frees its page when its window closes
      }
    }

    _msg(text) {
      const m = this.shadowRoot && this.shadowRoot.querySelector(".msg");
      if (m) m.textContent = text;
    }

    _open(force, tries = 0) {
      if (!this._alive) return;
      if (!force && this._config && this._config.auto_open === false) {
        this._msg("Press the button to open Internet Explorer.");
        return;
      }
      if (!ready()) {
        if (tries < 40) this._t = setTimeout(() => this._open(force, tries + 1), 150);
        else this._msg("The Retro Browser isn't available. Check that its resource is installed.");
        return;
      }
      F().launch("browser");
      const w = F().window({ key: KEY }); // already open now, so this just brings it to the front
      this._w = w;
      if (!w.prev) this._fit(w);
      this._msg("Internet Explorer is open. If you close it, open it again here.");
    }
  }

  // Two-thirds of the dashboard's width and height, centered, clear of the menu bar
  // above and the Control Strip below.
  RetroBrowserViewCard.prototype._fit = function (w) {
    const r = this.getBoundingClientRect();
    const areaL = r.width ? r.left : 0, areaW = r.width || window.innerWidth;
    const top = Math.max(r.top || 0, 76) + 16;                 // below the toolbar and menu bar
    const bottom = window.innerHeight - 48;                    // above the Control Strip
    const W = Math.max(320, Math.round(areaW * 2 / 3));
    const H = Math.max(240, Math.min(Math.round(window.innerHeight * 2 / 3), bottom - top));
    Object.assign(w.el.style, {
      left: `${Math.round(areaL + (areaW - W) / 2)}px`,
      top: `${Math.round(top + Math.max(0, (bottom - top - H) / 2))}px`,
      width: `${W}px`,
      height: `${H}px`,
    });
    if (w.spec && w.spec.onResize) w.spec.onResize();
  };

  customElements.define("platinum-browser-view-card", RetroBrowserViewCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "platinum-browser-view-card",
    name: "Platinum Browser View",
    description: "Opens the Retro Browser window full-screen while this view is shown.",
  });
})();
