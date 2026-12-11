// Platinum Scroll Bars: Mac OS 9 scroll bars for Finder windows and the Home Assistant HD card.
//   When a window's contents can scroll, its scroll bar shows the lavender Platinum thumb (with
//   its grip lines) on a shaded gray track; drag the thumb, click the track to page, or click
//   or hold the arrows. Windows that fit their contents keep the plain empty track.
//   All parts are drawn in code, pixel for pixel from a Mac OS 9 screenshot (no image files).
// Works with platinum-finder.js, platinum-apps.js and platinum-hd-card.js, which call
// window.__m3Scrollbars.attach(root) when they build a window.
// To undo: delete this resource (or turn off "Scroll Bars" in Extensions Manager).
(() => {
  if (window.__m3Scrollbars) return;
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("scrollbars")) return; } catch (e) { /* ignore */ }

  // ---- Pixel art ------------------------------------------------------------------------------------
  const PAL = {
    "#": "#000000", W: "#ffffff", d: "#dddddd", b: "#bbbbbb", g: "#888888",
    L: "#ccccfb", G: "#333393", e: "#eeeeee",
  };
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
  const dim = (rows) => rows.map((r) => r.replace(/#/g, "g"));
  const UP = arrowRows("up"), DN = arrowRows("dn");
  const ART = {
    up: svg(UP), dn: svg(DN), upOff: svg(dim(UP)), dnOff: svg(dim(DN)),
    // Horizontal bar (nothing scrolls sideways): flat, greyed-out arrows like Mac OS 9's.
    lt: svg(["..............", "..............", "..............", "........g.....", ".......gg.....", "......ggg.....", ".....gggg.....",
      ".....gggg.....", "......ggg.....", ".......gg.....", "........g.....", "..............", "..............", ".............."]),
    rt: svg(["..............", "..............", "..............", ".....g........", ".....gg.......", ".....ggg......", ".....gggg.....",
      ".....gggg.....", ".....ggg......", ".....gg.......", ".....g........", "..............", "..............", ".............."]),
    // Thumb grip: 8x8, drawn 3px in from the thumb's left edge.
    grip: svg(["eLLLLLL.", ".GGGGGGG", "eLLLLLL.", ".GGGGGGG", "eLLLLLL.", ".GGGGGGG", "eLLLLLL.", ".GGGGGGG"]),
  };
  const Lg = (c, pos, size) => `linear-gradient(${c}, ${c}) ${pos} / ${size} no-repeat`;
  // Bottom of the vertical bar: down arrow, black line, up arrow, black line (30px).
  const V_ARROWS = (up, dn) => `${dn} left bottom / 14px 14px no-repeat, ${Lg("#000", "left bottom 14px", "14px 1px")},
    ${up} left bottom 15px / 14px 14px no-repeat, ${Lg("#000", "left bottom 29px", "14px 1px")}`;
  // The shaded track (14 wide): columns 777 888 aaa… bbb ccc; its top two rows shaded too.
  const TRACK = `${Lg("#777777", "0 var(--sbt, 0px)", "13px 1px")}, ${Lg("#cccccc", "13px var(--sbt, 0px)", "1px 1px")},
    ${Lg("#888888", "1px calc(var(--sbt, 0px) + 1px)", "11px 1px")},
    linear-gradient(90deg, #777777 0 1px, #888888 1px 2px, #aaaaaa 2px 12px, #bbbbbb 12px 13px, #cccccc 13px 14px)`;

  const CSS = `
    .vbar.m3sb { position: relative; overflow: visible; touch-action: none;
      background: ${Lg("#000", "0 0", "14px var(--sbt, 0px)")}, ${V_ARROWS(ART.upOff, ART.dnOff)}, #eeeeee !important; }
    .vbar.m3sb.can { background: ${Lg("#000", "0 0", "14px var(--sbt, 0px)")}, ${V_ARROWS(ART.up, ART.dn)}, ${TRACK} !important; }
    .vbar.m3sb.can.pu { background: ${Lg("#000", "0 0", "14px var(--sbt, 0px)")}, ${Lg("rgba(0,0,0,.25)", "left bottom 15px", "14px 14px")}, ${V_ARROWS(ART.up, ART.dn)}, ${TRACK} !important; }
    .vbar.m3sb.can.pd { background: ${Lg("#000", "0 0", "14px var(--sbt, 0px)")}, ${Lg("rgba(0,0,0,.25)", "left bottom", "14px 14px")}, ${V_ARROWS(ART.up, ART.dn)}, ${TRACK} !important; }
    .vbar.m3sb .m3th { position: absolute; left: 0; width: 14px; box-sizing: border-box; display: none;
      box-shadow: 0 -1px 0 #000, 0 1px 0 #000;
      background: ${ART.grip} 3px var(--gy, 50%) / 8px 8px no-repeat,
        ${Lg("#ccccfb", "0 0", "13px 1px")}, ${Lg("#ccccfb", "0 0", "1px calc(100% - 1px)")},
        ${Lg("#6666c5", "1px 100%", "13px 1px")}, ${Lg("#6666c5", "100% 1px", "1px calc(100% - 1px)")},
        #9999f8; }
    .vbar.m3sb.can .m3th { display: block; }
    /* The thumb's shadow on the track just below it. */
    .vbar.m3sb .m3th::after { content: ""; position: absolute; left: 0; top: calc(100% + 1px); width: 14px; height: 2px;
      background: ${Lg("#777777", "0 0", "13px 1px")}, ${Lg("#cccccc", "13px 0", "1px 1px")}, ${Lg("#777777", "0 1px", "1px 1px")},
        ${Lg("#888888", "1px 1px", "11px 1px")}, ${Lg("#bbbbbb", "12px 1px", "1px 1px")}, ${Lg("#cccccc", "13px 1px", "1px 1px")}; }
    .vbar.m3sb .m3th.end::after { display: none; }
    .hbar.m3sb { background: ${ART.rt} right 15px top / 14px 14px no-repeat, ${Lg("#888888", "right 29px top", "1px 14px")},
      ${ART.lt} right 30px top / 14px 14px no-repeat, ${Lg("#555555", "right 44px top", "1px 14px")}, #eeeeee !important; }
    .main > .m3sbs { scrollbar-width: none !important; }
    .main > .m3sbs::-webkit-scrollbar { display: none !important; }
  `;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS);
  const addSheet = (root) => {
    const r = root.getRootNode ? root.getRootNode() : root;
    if (r && "adoptedStyleSheets" in r && !r.adoptedStyleSheets.includes(sheet)) r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet];
  };

  // ---- Behavior ------------------------------------------------------------------------------------
  const bars = new Set();
  const done = new WeakSet();
  const MIN_THUMB = 16, ARROWS = 30, STEP = 16;

  function attachOne(vbar) {
    if (done.has(vbar)) return;
    const sc = vbar.previousElementSibling;
    if (!sc) return;
    done.add(vbar);
    vbar.classList.add("m3sb");
    sc.classList.add("m3sbs");
    const hbar = vbar.parentElement && vbar.parentElement.nextElementSibling;
    if (hbar && hbar.classList.contains("hbar")) hbar.classList.add("m3sb");
    const th = document.createElement("div"); th.className = "m3th"; vbar.appendChild(th);
    let top = 0, ready = false;
    const st = { vbar, sc, th, sig: "" };
    const geom = () => {
      const H = vbar.clientHeight, track = Math.max(0, H - ARROWS - top);
      const max = sc.scrollHeight - sc.clientHeight;
      const can = max > 1 && track >= MIN_THUMB;
      const h = can ? Math.max(MIN_THUMB, Math.round(track * sc.clientHeight / sc.scrollHeight)) : 0;
      const y = can ? top + Math.round((track - h) * Math.min(1, sc.scrollTop / max)) : top;
      return { track, max, can, h, y };
    };
    st.update = () => {
      // Windows are often built before they're added to the page: style them once they are.
      if (!ready) {
        if (!vbar.isConnected) return;
        ready = true; addSheet(vbar);
        // Card windows overlap the header line by a pixel (margin-top: -1px); keep that line black.
        top = parseFloat(getComputedStyle(vbar).marginTop) < 0 ? 1 : 0;
        vbar.style.setProperty("--sbt", `${top}px`);
      }
      const g = geom();
      const sig = `${g.can}|${g.h}|${g.y}|${g.track}`;
      if (sig === st.sig) return; st.sig = sig;
      vbar.classList.toggle("can", g.can);
      if (!g.can) return;
      th.style.top = `${g.y}px`; th.style.height = `${g.h}px`;
      th.style.setProperty("--gy", `${Math.floor((g.h - 8) / 2)}px`);
      th.classList.toggle("end", g.y + g.h + 3 > top + g.track);
    };
    // Dragging the thumb, paging on the track, stepping (and holding) on the arrows.
    let rep = 0;
    const stopRep = () => { clearTimeout(rep); clearInterval(rep); rep = 0; vbar.classList.remove("pu", "pd"); };
    vbar.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const g = geom(); if (!g.can) return;
      e.stopPropagation(); e.preventDefault();
      const r = vbar.getBoundingClientRect(), y = e.clientY - r.top, H = vbar.clientHeight;
      if (e.target === th) {
        const y0 = e.clientY, s0 = sc.scrollTop, span = Math.max(1, g.track - g.h);
        th.setPointerCapture(e.pointerId);
        const mv = (ev) => { sc.scrollTop = s0 + (ev.clientY - y0) * g.max / span; };
        const up = () => { th.removeEventListener("pointermove", mv); th.removeEventListener("pointerup", up); th.removeEventListener("pointercancel", up); };
        th.addEventListener("pointermove", mv); th.addEventListener("pointerup", up); th.addEventListener("pointercancel", up);
        return;
      }
      let act;
      if (y >= H - 14) { act = () => { sc.scrollTop += STEP; }; vbar.classList.add("pd"); }
      else if (y >= H - 29 && y < H - 15) { act = () => { sc.scrollTop -= STEP; }; vbar.classList.add("pu"); }
      else if (y < g.y) act = () => { if (geom().y > y) sc.scrollTop -= sc.clientHeight - STEP; };
      else if (y > g.y + g.h && y < H - ARROWS) act = () => { const g2 = geom(); if (g2.y + g2.h < y) sc.scrollTop += sc.clientHeight - STEP; };
      if (!act) return;
      act();
      vbar.setPointerCapture(e.pointerId);
      rep = setTimeout(() => { rep = setInterval(act, 60); }, 350);
      const end = () => { stopRep(); vbar.removeEventListener("pointerup", end); vbar.removeEventListener("pointercancel", end); };
      vbar.addEventListener("pointerup", end); vbar.addEventListener("pointercancel", end);
    });
    sc.addEventListener("scroll", st.update, { passive: true });
    sc.addEventListener("input", st.update);
    bars.add(st);
    st.update();
    if (!ready) requestAnimationFrame(st.update);
  }

  // Watch every attached bar for size or content changes (cheap: a few numbers per bar).
  setInterval(() => {
    for (const st of bars) {
      if (!st.vbar.isConnected) { if (st.seen) bars.delete(st); continue; }
      st.seen = true;
      st.update();
    }
  }, 500);

  const attach = (root) => {
    if (!root || !root.querySelectorAll) return;
    for (const v of root.querySelectorAll(".main > .vbar")) attachOne(v);
  };
  window.__m3Scrollbars = { attach };
  window.dispatchEvent(new Event("m3-scrollbars-ready"));
})();
