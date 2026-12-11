// M3 terminal text: glowing text and uppercase headings for M3 Cards, only
// where the active theme sets `m3-terminal-text: "1"` (M3 Digital Rain v2 themes).
// Theme settings used: m3-terminal-heading-color, m3-terminal-heading-shadow,
// m3-terminal-text-shadow. To undo: delete this dashboard resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-terminal-text.js?v=N.
// Depends on: Theme switch m3-terminal-text.
// Turn off for one browser: Control Panels > Extensions Manager > "Terminal Text" (id "terminal").
// Provides (window globals): window.__m3TerminalText.
// Saved settings (localStorage / Home Assistant user data): m3-extensions-off.
//
// Code map (in file order):
//   apply — Adds the glow styles to one M3 card.
//   rescan — Re-applies to every M3 card.
//   patch — Wraps M3 card classes so new cards get it.
//   discover — Finds M3 card classes as they are defined.
//
// Debugging:
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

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

  // Adds the glow styles to one M3 card.
  function apply(el) {
    const root = el.shadowRoot;
    if (!root) return;
    const sheet = HEADING_TAGS.has(el.localName) ? headingSheet : textSheet;
    const on = getComputedStyle(el).getPropertyValue(FLAG).trim() === "1";
    const has = root.adoptedStyleSheets.includes(sheet);
    if (on && !has) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    else if (!on && has) root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== sheet);
  }

  // Re-applies to every M3 card.
  function rescan() {
    for (const el of live) {
      if (!el.isConnected) { live.delete(el); continue; }
      try { apply(el); } catch (e) { /* ignore */ }
    }
  }

  const patched = new Set();
  // Wraps M3 card classes so new cards get it.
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

  // Finds M3 card classes as they are defined.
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
