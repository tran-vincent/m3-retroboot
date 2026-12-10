// M3 retro details: per-theme extras for M3 Cards.
//   m3-card-title-font: "<font stack>"  -> card titles (e.g. room names) use that font
//   m3-sharp-corners: "1"               -> every rounded corner inside M3 cards becomes 90°
// Only themes that set these are affected (used by M3 RetroBoot).
// To undo: delete this dashboard resource.
(() => {
  if (window.__m3RetroDetails) return;
  // Extensions Manager (Control Panels) can turn this off for this browser.
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("details")) return; } catch (e) { /* ignore */ }
  window.__m3RetroDetails = true;

  const TITLE_SELECTORS = [
    ".title", ".name", ".header-name", ".rname", ".m3-name", ".hero-name",
    ".pill-name", ".meta-title", ".cp-title", ".banner-title", ".sheet-title",
    ".sub-heading", ".thermo-title", ".core-title", ".header-picker",
    ".camera-caption-name", ".popup-title", ".confirm-title",
  ].join(", ");

  const titleSheet = new CSSStyleSheet();
  titleSheet.replaceSync(`
    ${TITLE_SELECTORS} {
      font-family: var(--m3-card-title-font) !important;
      font-weight: 400 !important;
      font-synthesis: none !important;
      letter-spacing: normal !important;
    }
  `);

  const sharpSheet = new CSSStyleSheet();
  sharpSheet.replaceSync(`
    *, *::before, *::after { border-radius: 0 !important; }
  `);

  const set = (root, sheet, on) => {
    const has = root.adoptedStyleSheets.includes(sheet);
    if (on && !has) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    else if (!on && has) root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== sheet);
  };

  // Apply to a card's shadow root and every nested shadow root inside it
  // (sliders, switches, chips and sub-components keep their own rounding otherwise).
  function walk(root, sharp, depth) {
    set(root, sharpSheet, sharp);
    if (depth > 6) return;
    for (const node of root.querySelectorAll("*")) {
      if (node.shadowRoot) walk(node.shadowRoot, sharp, depth + 1);
    }
  }

  const state = new WeakMap();
  const live = new Set();

  function apply(el, force) {
    const root = el.shadowRoot;
    if (!root) return;
    const cs = getComputedStyle(el);
    const titleFont = cs.getPropertyValue("--m3-card-title-font").trim() !== "";
    const sharp = cs.getPropertyValue("--m3-sharp-corners").trim() === "1";
    const prev = state.get(el);
    const now = Date.now();
    const changed = !prev || prev.titleFont !== titleFont || prev.sharp !== sharp;
    if (!changed && !force && now - prev.at < 2000) return; // throttle re-walks
    state.set(el, { titleFont, sharp, at: now });
    set(root, titleSheet, titleFont);
    if (sharp || changed) walk(root, sharp, 0);
  }

  function rescan(force) {
    for (const el of live) {
      if (!el.isConnected) { live.delete(el); continue; }
      try { apply(el, force); } catch (e) { /* ignore */ }
    }
  }

  const patched = new Set();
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
          const self = this;
          requestAnimationFrame(() => { try { apply(self, name === "connectedCallback"); } catch (e) {} });
          return result;
        };
      }
      rescan(true);
    });
  }

  function discover() {
    for (const c of window.customCards || []) {
      if (c && typeof c.type === "string" && c.type.startsWith("m3-")) patch(c.type);
    }
  }

  discover();
  [500, 2000, 5000, 10000].forEach((ms) => setTimeout(discover, ms));

  new MutationObserver(() => requestAnimationFrame(() => rescan(true)))
    .observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  window.addEventListener("location-changed", () => setTimeout(() => rescan(true), 300));
})();
