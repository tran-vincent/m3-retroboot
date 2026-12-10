// M3 terminal text: glowing text and uppercase headings for M3 Cards, only
// where the active theme sets `m3-terminal-text: "1"` (M3 Digital Rain v2 themes).
// Theme settings used: m3-terminal-heading-color, m3-terminal-heading-shadow,
// m3-terminal-text-shadow. To undo: delete this dashboard resource.
(() => {
  if (window.__m3TerminalText) return;
  // Extensions Manager (Control Panels) can turn this off for this browser.
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("terminal")) return; } catch (e) { /* ignore */ }
  window.__m3TerminalText = true;

  const FLAG = "--m3-terminal-text";
  const HEADING_TAGS = new Set(["m3-heading-card"]);

  const headingSheet = new CSSStyleSheet();
  headingSheet.replaceSync(`
    :host, :host * {
      text-transform: uppercase !important;
      letter-spacing: 0.04em !important;
      font-family: var(--ha-font-family-heading, inherit) !important;
      font-weight: 400 !important;
      font-synthesis: none;
      color: var(--m3-terminal-heading-color, inherit) !important;
      text-shadow: var(--m3-terminal-heading-shadow, none) !important;
    }
  `);

  const textSheet = new CSSStyleSheet();
  textSheet.replaceSync(`
    :host { text-shadow: var(--m3-terminal-text-shadow, none); }
  `);

  const live = new Set();

  function apply(el) {
    const root = el.shadowRoot;
    if (!root) return;
    const sheet = HEADING_TAGS.has(el.localName) ? headingSheet : textSheet;
    const on = getComputedStyle(el).getPropertyValue(FLAG).trim() === "1";
    const has = root.adoptedStyleSheets.includes(sheet);
    if (on && !has) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    else if (!on && has) root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== sheet);
  }

  function rescan() {
    for (const el of live) {
      if (!el.isConnected) { live.delete(el); continue; }
      try { apply(el); } catch (e) { /* ignore */ }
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
          try { apply(this); } catch (e) { /* ignore */ }
          return result;
        };
      }
      rescan();
    });
  }

  function discover() {
    for (const c of window.customCards || []) {
      if (c && typeof c.type === "string" && c.type.startsWith("m3-")) patch(c.type);
    }
  }

  discover();
  [500, 2000, 5000, 10000].forEach((ms) => setTimeout(discover, ms));

  new MutationObserver(() => requestAnimationFrame(rescan))
    .observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  window.addEventListener("location-changed", () => setTimeout(rescan, 300));
})();
