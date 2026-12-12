// Platinum Scroll Bars: Mac OS 9 scroll bars for Finder windows and the Home Assistant HD card.
//   When a window's contents can scroll, its scroll bars (vertical and horizontal) show the
//   lavender Platinum thumb (with its grip lines) on a shaded gray track; drag the thumb, click
//   the track to page, or click or hold the arrows. While a thumb is held it turns a darker
//   violet, as in Mac OS 9. A direction that fits its contents keeps the plain empty track.
//   All parts are drawn in code, pixel for pixel from Mac OS 9 screenshots (no image files).
// Works with platinum-finder.js, platinum-apps.js and platinum-hd-card.js, which call
// window.__m3Scrollbars.attach(root) when they build a window.
// To undo: delete this resource (or turn off "Scroll Bars" in Extensions Manager).
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-scrollbars.js?v=N.
// Depends on: Called by platinum-finder.js, platinum-apps.js and platinum-hd-card.js.
// Turn off for one browser: Control Panels > Extensions Manager > "Scroll Bars" (id "scrollbars").
// Provides (window globals): window.__m3Scrollbars.
// Sends events: m3-scrollbars-ready.
// Saved settings (localStorage / Home Assistant user data): m3-extensions-off.
//
// Window structure it expects: .main > [scroller] + .vbar, and optionally a .hbar right after
// .main. The scroller is the element just before .vbar (.pane, .icons or a textarea).
//
// Code map (in file order):
//   svg / arrowRows / transpose — pixel art helpers (rows of letters → data: SVG).
//   CSS — vertical (.vbar.m3sb) and horizontal (.hbar.m3sb) bars; .can = scrollable;
//         .m3th = thumb; .m3th.held = thumb being dragged; pu/pd/pl/pr = arrow held.
//   makeAxis — Wires one bar (vertical or horizontal) to its scroller: geometry, thumb, input.
//   attachOne — Finds a window's .vbar / .hbar and makes both working Mac scroll bars.
//   attach — Public: wires up every .main > .vbar inside root.
//
// Geometry: vertical track runs from the top (1px lower on HD-card windows, --sbt) to 30px above
//   the bottom (two arrows). Horizontal track runs from the left edge to 45px from the right
//   (two arrows + the 15px size box). Arrow hit zones match the drawn arrows.
//
// Debugging:
//   • window.__m3Scrollbars.attach(root) wires up every .main > .pane + .vbar inside root.
//   • A bar shows its thumb only when its scroller overflows in that direction (class "can").
//     Finder icon views wrap icons to the window width, so their horizontal bar usually has
//     nothing to scroll; narrow a list-view window to see the horizontal thumb.
//   • While a thumb is being dragged it has the class "held" (.m3th.held), which swaps in the
//     darker pressed colors (fill #6666c5, edges #9999f8 / #333393, grip #9999f8 / #000051).
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Scrollbars) return;
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("scrollbars")) return; } catch (e) { /* ignore */ }

  // ---- Pixel art ------------------------------------------------------------------------------------
  const PAL = {
    "#": "#000000", W: "#ffffff", d: "#dddddd", b: "#bbbbbb", g: "#888888",
    L: "#ccccfb", G: "#333393", e: "#eeeeee",
  };
  const HELD = { ...PAL, e: "#ccccfb", L: "#9999f8", G: "#000051" };
  // Turns rows of palette letters into a crisp data: SVG background image.
  const svg = (rows, pal = PAL) => {
    let r = "";
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        let n = 1; while (x + n < row.length && row[x + n] === row[x]) n++;
        if (pal[row[x]]) r += `<rect x='${x}' y='${y}' width='${n}' height='1' fill='${pal[row[x]]}'/>`;
        x += n;
      }
    });
    const w = rows[0].length, h = rows.length;
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' shape-rendering='crispEdges'>${r}</svg>`)}")`;
  };
  // A scroll arrow button, 14x14 (the black line between buttons is drawn separately).
  const arrowRows = (glyph) => {
    const blank = "Wddddddddddddb";
    const tri = ["Wddddd##dddddb", "Wdddd####ddddb", "Wddd######dddb", "Wdd########ddb"];
    const t = (glyph === "dn" ? [...tri].reverse() : tri);
    return ["WWWWWWWWWWWWWd", blank, blank, blank, blank, ...t, blank, blank, blank, blank, "dbbbbbbbbbbbbb"];
  };
  // Flips pixel rows across the diagonal (turns vertical art into horizontal art).
  const transpose = (rows) => rows[0].split("").map((_, x) => rows.map((r) => r[x]).join(""));
  const UP = arrowRows("up"), DN = arrowRows("dn");
  // Greyed-out arrows (nothing to scroll): flat, with a gray triangle, like Mac OS 9's.
  const LT_OFF = ["..............", "..............", "..............", "........g.....", ".......gg.....", "......ggg.....", ".....gggg.....",
    ".....gggg.....", "......ggg.....", ".......gg.....", "........g.....", "..............", "..............", ".............."];
  const RT_OFF = LT_OFF.map((r) => r.split("").reverse().join(""));
  const GRIP = ["eLLLLLL.", ".GGGGGGG", "eLLLLLL.", ".GGGGGGG", "eLLLLLL.", ".GGGGGGG", "eLLLLLL.", ".GGGGGGG"];
  const ART = {
    up: svg(UP), dn: svg(DN),
    lt: svg(transpose(UP)), rt: svg(transpose(DN)),
    ltOff: svg(LT_OFF), rtOff: svg(RT_OFF),
    upOff: svg(transpose(LT_OFF)), dnOff: svg(transpose(RT_OFF)),
    // Thumb grip: 8x8, drawn 3px in from the thumb's edge; vertical lines on the horizontal thumb.
    grip: svg(GRIP), gripH: svg(transpose(GRIP)),
    // The same grips while the thumb is held: lighter ridges, near-black grooves.
    gripHeld: svg(GRIP, HELD), gripHHeld: svg(transpose(GRIP), HELD),
  };
  const Lg = (c, pos, size) => `linear-gradient(${c}, ${c}) ${pos} / ${size} no-repeat`;
  // Bottom of the vertical bar: down arrow, black line, up arrow, black line (30px).
  const V_ARROWS = (up, dn, mid = "#000", end = "#000") => `${dn} left bottom / 14px 14px no-repeat, ${Lg(mid, "left bottom 14px", "14px 1px")},
    ${up} left bottom 15px / 14px 14px no-repeat, ${Lg(end, "left bottom 29px", "14px 1px")}`;
  // Right end of the horizontal bar (left of the size box): right arrow, line, left arrow, line.
  const H_ARROWS = (lt, rt, mid = "#000", end = "#000") => `${rt} right 15px top / 14px 14px no-repeat, ${Lg(mid, "right 29px top", "1px 14px")},
    ${lt} right 30px top / 14px 14px no-repeat, ${Lg(end, "right 44px top", "1px 14px")}`;
  // The shaded track (14 wide): columns 777 888 aaa… bbb ccc; its top two rows shaded too.
  const TRACK = `${Lg("#777777", "0 var(--sbt, 0px)", "13px 1px")}, ${Lg("#cccccc", "13px var(--sbt, 0px)", "1px 1px")},
    ${Lg("#888888", "1px calc(var(--sbt, 0px) + 1px)", "11px 1px")},
    linear-gradient(90deg, #777777 0 1px, #888888 1px 2px, #aaaaaa 2px 12px, #bbbbbb 12px 13px, #cccccc 13px 14px)`;
  // The same track turned sideways: rows 777 888 aaa… bbb ccc; its left two columns shaded.
  const TRACK_H = `${Lg("#777777", "0 0", "1px 13px")}, ${Lg("#cccccc", "0 13px", "1px 1px")},
    ${Lg("#888888", "1px 1px", "1px 11px")},
    linear-gradient(180deg, #777777 0 1px, #888888 1px 2px, #aaaaaa 2px 12px, #bbbbbb 12px 13px, #cccccc 13px 14px)`;
  // Thumb faces: [highlight, shadow, fill] for the normal and held looks.
  const UPC = ["#ccccfb", "#6666c5", "#9999f8"], DOWNC = ["#9999f8", "#333393", "#6666c5"];
  const V_FACE = (grip, [hi, lo, fill]) => `${grip} 3px var(--gy, 50%) / 8px 8px no-repeat,
    ${Lg(hi, "0 0", "13px 1px")}, ${Lg(hi, "0 0", "1px calc(100% - 1px)")},
    ${Lg(lo, "1px 100%", "13px 1px")}, ${Lg(lo, "100% 1px", "1px calc(100% - 1px)")}, ${fill}`;
  const H_FACE = (grip, [hi, lo, fill]) => `${grip} var(--gx, 50%) 3px / 8px 8px no-repeat,
    ${Lg(hi, "0 0", "calc(100% - 1px) 1px")}, ${Lg(hi, "0 0", "1px 13px")},
    ${Lg(lo, "1px 100%", "calc(100% - 1px) 1px")}, ${Lg(lo, "100% 1px", "1px 13px")}, ${fill}`;
  const HOLD = (pos) => Lg("rgba(0,0,0,.25)", pos, "14px 14px");

  const CSS = `
    .vbar.m3sb { position: relative; overflow: visible; touch-action: none;
      background: ${Lg("#000", "0 0", "14px var(--sbt, 0px)")}, ${V_ARROWS(ART.upOff, ART.dnOff, "#888888", "#555555")}, #eeeeee !important; }
    .vbar.m3sb.can { background: ${Lg("#000", "0 0", "14px var(--sbt, 0px)")}, ${V_ARROWS(ART.up, ART.dn)}, ${TRACK} !important; }
    .vbar.m3sb.can.pu { background: ${Lg("#000", "0 0", "14px var(--sbt, 0px)")}, ${HOLD("left bottom 15px")}, ${V_ARROWS(ART.up, ART.dn)}, ${TRACK} !important; }
    .vbar.m3sb.can.pd { background: ${Lg("#000", "0 0", "14px var(--sbt, 0px)")}, ${HOLD("left bottom")}, ${V_ARROWS(ART.up, ART.dn)}, ${TRACK} !important; }
    .vbar.m3sb .m3th { position: absolute; left: 0; width: 14px; box-sizing: border-box; display: none;
      box-shadow: 0 -1px 0 #000, 0 1px 0 #000; background: ${V_FACE(ART.grip, UPC)}; }
    .vbar.m3sb.can .m3th { display: block; }
    /* Held (being dragged): the darker violet thumb from Mac OS 9. */
    .vbar.m3sb .m3th.held { background: ${V_FACE(ART.gripHeld, DOWNC)}; }
    /* The thumb's shadow on the track just below it. */
    .vbar.m3sb .m3th::after { content: ""; position: absolute; left: 0; top: calc(100% + 1px); width: 14px; height: 2px;
      background: ${Lg("#777777", "0 0", "13px 1px")}, ${Lg("#cccccc", "13px 0", "1px 1px")}, ${Lg("#777777", "0 1px", "1px 1px")},
        ${Lg("#888888", "1px 1px", "11px 1px")}, ${Lg("#bbbbbb", "12px 1px", "1px 1px")}, ${Lg("#cccccc", "13px 1px", "1px 1px")}; }
    .vbar.m3sb .m3th.end::after { display: none; }

    .hbar.m3sb { position: relative; overflow: visible; touch-action: none;
      background: ${H_ARROWS(ART.ltOff, ART.rtOff, "#888888", "#555555")}, #eeeeee !important; }
    .hbar.m3sb.can { background: ${H_ARROWS(ART.lt, ART.rt)}, ${TRACK_H} !important; }
    .hbar.m3sb.can.pl { background: ${HOLD("right 30px top")}, ${H_ARROWS(ART.lt, ART.rt)}, ${TRACK_H} !important; }
    .hbar.m3sb.can.pr { background: ${HOLD("right 15px top")}, ${H_ARROWS(ART.lt, ART.rt)}, ${TRACK_H} !important; }
    .hbar.m3sb .m3th { position: absolute; top: 0; height: 14px; box-sizing: border-box; display: none;
      box-shadow: -1px 0 0 #000, 1px 0 0 #000; background: ${H_FACE(ART.gripH, UPC)}; }
    .hbar.m3sb.can .m3th { display: block; }
    .hbar.m3sb .m3th.held { background: ${H_FACE(ART.gripHHeld, DOWNC)}; }
    /* The thumb's shadow on the track just right of it. */
    .hbar.m3sb .m3th::after { content: ""; position: absolute; top: 0; left: calc(100% + 1px); width: 2px; height: 14px;
      background: ${Lg("#777777", "0 0", "1px 13px")}, ${Lg("#cccccc", "0 13px", "1px 1px")}, ${Lg("#777777", "1px 0", "1px 1px")},
        ${Lg("#888888", "1px 1px", "1px 11px")}, ${Lg("#bbbbbb", "1px 12px", "1px 1px")}, ${Lg("#cccccc", "1px 13px", "1px 1px")}; }
    .hbar.m3sb .m3th.end::after { display: none; }

    .main > .m3sbs { scrollbar-width: none !important; }
    .main > .m3sbs::-webkit-scrollbar { display: none !important; }
  `;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS);
  // Adds the scroll bar stylesheet to the shadow root (or document) holding a bar.
  const addSheet = (root) => {
    const r = root.getRootNode ? root.getRootNode() : root;
    if (r && "adoptedStyleSheets" in r && !r.adoptedStyleSheets.includes(sheet)) r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet];
  };

  // ---- Behavior ------------------------------------------------------------------------------------
  const bars = new Set();
  const done = new WeakSet();
  const MIN_THUMB = 16, STEP = 16;
  // Per-direction names. lead = px before the track; tail = px after it (arrows, size box);
  // gap = px between the bar's end and the "forward" arrow.
  const AXES = {
    v: { len: "clientHeight", total: "scrollHeight", pos: "scrollTop", ptr: "clientY", edge: "top", size: "height",
      gripVar: "--gy", tail: 30, gap: 0, back: "pu", fwd: "pd" },
    h: { len: "clientWidth", total: "scrollWidth", pos: "scrollLeft", ptr: "clientX", edge: "left", size: "width",
      gripVar: "--gx", tail: 45, gap: 15, back: "pl", fwd: "pr" },
  };

  // Wires one bar (vertical or horizontal) to its scroller: geometry, thumb, input.
  function makeAxis(bar, sc, A, isV) {
    const th = document.createElement("div"); th.className = "m3th"; bar.appendChild(th);
    let lead = 0, ready = false;
    const st = { bar, sc, th, sig: "" };
    // Where the thumb sits right now: track length, scroll range, size and offset.
    const geom = () => {
      const N = bar[A.len], track = Math.max(0, N - A.tail - lead);
      const max = sc[A.total] - sc[A.len];
      const can = max > 1 && track >= MIN_THUMB;
      const h = can ? Math.max(MIN_THUMB, Math.round(track * sc[A.len] / sc[A.total])) : 0;
      const y = can ? lead + Math.round((track - h) * Math.min(1, sc[A.pos] / max)) : lead;
      return { N, track, max, can, h, y };
    };
    // Redraws the bar when its scroller moves or changes size (skips if nothing changed).
    st.update = () => {
      // Windows are often built before they're added to the page: style them once they are.
      if (!ready) {
        if (!bar.isConnected) return;
        ready = true; addSheet(bar);
        // Card windows overlap the header line by a pixel (margin-top: -1px); keep that line black.
        if (isV) { lead = parseFloat(getComputedStyle(bar).marginTop) < 0 ? 1 : 0; bar.style.setProperty("--sbt", `${lead}px`); }
      }
      const g = geom();
      const sig = `${g.can}|${g.h}|${g.y}|${g.track}`;
      if (sig === st.sig) return; st.sig = sig;
      bar.classList.toggle("can", g.can);
      if (!g.can) return;
      th.style[A.edge] = `${g.y}px`; th.style[A.size] = `${g.h}px`;
      th.style.setProperty(A.gripVar, `${Math.floor((g.h - 8) / 2)}px`);
      th.classList.toggle("end", g.y + g.h + 3 > lead + g.track);
    };
    // Dragging the thumb, paging on the track, stepping (and holding) on the arrows.
    let rep = 0;
    // Stops an arrow/track auto-repeat and un-darkens the arrow.
    const stopRep = () => { clearTimeout(rep); clearInterval(rep); rep = 0; bar.classList.remove(A.back, A.fwd); };
    bar.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const g = geom(); if (!g.can) return;
      e.stopPropagation(); e.preventDefault();
      const r = bar.getBoundingClientRect(), p = e[A.ptr] - r[A.edge], N = g.N;
      if (e.target === th) {
        const p0 = e[A.ptr], s0 = sc[A.pos], span = Math.max(1, g.track - g.h);
        th.setPointerCapture(e.pointerId);
        th.classList.add("held");
        const mv = (ev) => { sc[A.pos] = s0 + (ev[A.ptr] - p0) * g.max / span; };
        const up = () => { th.classList.remove("held"); th.removeEventListener("pointermove", mv); th.removeEventListener("pointerup", up); th.removeEventListener("pointercancel", up); };
        th.addEventListener("pointermove", mv); th.addEventListener("pointerup", up); th.addEventListener("pointercancel", up);
        return;
      }
      const end = N - A.gap; // far end of the forward arrow
      let act;
      if (p >= end - 14 && p < end) { act = () => { sc[A.pos] += STEP; }; bar.classList.add(A.fwd); }
      else if (p >= end - 29 && p < end - 15) { act = () => { sc[A.pos] -= STEP; }; bar.classList.add(A.back); }
      else if (p < g.y) act = () => { if (geom().y > p) sc[A.pos] -= sc[A.len] - STEP; };
      else if (p > g.y + g.h && p < N - A.tail) act = () => { const g2 = geom(); if (g2.y + g2.h < p) sc[A.pos] += sc[A.len] - STEP; };
      if (!act) return;
      act();
      bar.setPointerCapture(e.pointerId);
      rep = setTimeout(() => { rep = setInterval(act, 60); }, 350);
      const fin = () => { stopRep(); bar.removeEventListener("pointerup", fin); bar.removeEventListener("pointercancel", fin); };
      bar.addEventListener("pointerup", fin); bar.addEventListener("pointercancel", fin);
    });
    sc.addEventListener("scroll", st.update, { passive: true });
    sc.addEventListener("input", st.update);
    bars.add(st);
    st.update();
    if (!ready) requestAnimationFrame(st.update);
  }

  // Finds a window's .vbar / .hbar and makes both working Mac scroll bars.
  function attachOne(vbar) {
    if (done.has(vbar)) return;
    const sc = vbar.previousElementSibling;
    if (!sc) return;
    done.add(vbar);
    vbar.classList.add("m3sb");
    sc.classList.add("m3sbs");
    makeAxis(vbar, sc, AXES.v, true);
    const hbar = vbar.parentElement && vbar.parentElement.nextElementSibling;
    if (hbar && hbar.classList.contains("hbar") && !done.has(hbar)) {
      done.add(hbar);
      hbar.classList.add("m3sb");
      makeAxis(hbar, sc, AXES.h, false);
    }
  }

  // Watch every attached bar for size or content changes (cheap: a few numbers per bar).
  setInterval(() => {
    for (const st of bars) {
      if (!st.bar.isConnected) { if (st.seen) bars.delete(st); continue; }
      st.seen = true;
      st.update();
    }
  }, 500);

  // Public: wires up every .main > .vbar inside root.
  const attach = (root) => {
    if (!root || !root.querySelectorAll) return;
    for (const v of root.querySelectorAll(".main > .vbar")) attachOne(v);
  };
  window.__m3Scrollbars = { attach };
  window.dispatchEvent(new Event("m3-scrollbars-ready"));
})();
