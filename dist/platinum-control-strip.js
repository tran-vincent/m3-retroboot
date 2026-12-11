// M3 control strip: a Mac OS 9-style Control Strip at the bottom-left of every
// dashboard view. Click the end tab to collapse or expand it, or the box button
// at the far left to collapse it; the arrows scroll
// the modules. (The snow, lights and flyer effects now live in the Retro
// Screen Saver card resource.) Modules, in order:
//   1. this dashboard's views (the current one looks pressed),
//   2. the pages listed in PAGES below, with the address and icon taken from
//      your Home Assistant sidebar (a page that can't be found is left out),
//   3. five modules with pop-up menus: Security (lock screen, Security view), Energy
//      Saver (sleep now / sleep time), Desktop (show Desktop Pictures, Screen Saver,
//      Games, Stickies), Music (open the iPod view; play/pause, next, previous on the
//      Pocket Media Card player) and Sound (pick a speaker, mute, volume 1-7).
// Shown when the active theme sets `m3-control-strip: "1"`, or (if not set)
// when it sets `m3-titlebar: "1"`. Optional theme setting
// m3-control-strip-scale (e.g. "1.5") enlarges it. To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-control-strip.js?v=N.
// Depends on: Theme switch m3-control-strip: "1" (or m3-titlebar). Optional: Finder for Control
//     Panels.
// Turn off for one browser: Control Panels > Extensions Manager > "Control Strip" (id "controlstrip").
// Provides (window globals): window.__m3ControlStrip.
// Uses (from other files): window.__m3Finder.
// Sends events: m3-finder-open, m3-idle-changed, m3-show-card, m3-sleep-now.
// Saved settings (localStorage / Home Assistant user data): m3-control-strip-collapsed,
//     m3-cs-speaker, m3-extensions-off, m3-idle-minutes.
//
// Code map (in file order):
//   closePop — Closes an open module pop-up menu.
//   openPop — Opens a module's Mac-style pop-up menu above the strip.
//   findDeep — Searches open shadow roots for a selector.
//   sidebarItems — Reads Home Assistant's sidebar items (for page module addresses/icons).
//   cloneIcon — Copies a sidebar icon into a module button.
//   resolvePages — Builds the page-module list from PAGES + the sidebar.
//   viewList — Lists the current dashboard's views.
//   navigate — Switches to a dashboard path without reloading.
//   markActive — Shows the current view's module as pressed.
//   makeStrip — Builds the strip: box button, arrows, modules, end tab.
//   place — Positions the strip at the bottom-left of the screen.
//   unmount — Removes the strip.
//   sync — Adds or removes the strip as the theme / page changes.
//
// Debugging:
//   • window.__m3ControlStrip; localStorage m3-control-strip-collapsed remembers the collapsed
//     state.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3ControlStrip) return;
  // Extensions Manager (Control Panels) can turn this off for this browser.
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("controlstrip")) return; } catch (e) { /* ignore */ }
  window.__m3ControlStrip = true;

  const H = 24;              // strip height incl. black outline (24, as on Mac OS 9)
  const STORE = "m3-control-strip-collapsed";
  // The four modules at the right end open Mac OS 9-style pop-up menus (MODULES below).
  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const hassNow = () => (document.querySelector("home-assistant") || {}).hass;
  const showCard = (tag) => window.dispatchEvent(new CustomEvent("m3-show-card", { detail: { tag } }));
  const idleNow = () => { try { const v = parseInt(localStorage.getItem("m3-idle-minutes"), 10); return Number.isFinite(v) ? v : 5; } catch (e) { return 5; } };
  const MODULES = [
    { icon: "mdi:lock", art: "lock", title: "Security", items: (root) => {
      const vs = (root.lovelace && root.lovelace.config && root.lovelace.config.views) || [];
      const sec = vs.find((v) => /security/i.test(v.path || v.title || ""));
      const base = location.pathname.split("/").filter(Boolean)[0] || "lovelace";
      return [
        { label: "Lock Screen", go: () => window.dispatchEvent(new Event("m3-sleep-now")) },
        { label: "Security", off: !sec, go: () => navigate(`/${base}/${sec.path}`) },
      ];
    } },
    { icon: "mdi:monitor", art: "monitor", title: "Energy Saver", items: () => {
      const cur = idleNow();
      const set = (m) => { try { localStorage.setItem("m3-idle-minutes", String(m)); } catch (e) { /* ignore */ } window.dispatchEvent(new Event("m3-idle-changed")); };
      return [
        { label: "Sleep Now", go: () => window.dispatchEvent(new Event("m3-sleep-now")) }, "-",
        { label: "Sleep after:", off: true },
        ...[1, 5, 15, 30, 60, 0].map((m) => ({ label: m ? `${m} minute${m === 1 ? "" : "s"}` : "Never", check: cur === m, go: () => set(m) })), "-",
        { label: "Control Panels…", off: !window.__m3Finder, go: () => window.dispatchEvent(new CustomEvent("m3-finder-open", { detail: { kind: "control-panels" } })) },
      ];
    } },
    { icon: "mdi:checkerboard", art: "checker", title: "Desktop", items: () => [
      { label: "Desktop Pictures…", go: () => showCard("platinum-desktop-card") },
      { label: "Screen Saver…", go: () => showCard("platinum-screensaver-card") },
      { label: "Games…", go: () => showCard("platinum-games-card") }, "-",
      { label: "Stickies", go: () => showCard("platinum-stickies-card") },
    ] },
    { icon: "mdi:music", title: "Music", items: (root) => {
      // Retro iPod Card (custom:platinum-ipod-card): jump to its view and control what it is playing.
      const pm = window.__pocketMedia;
      const vs = (root.lovelace && root.lovelace.config && root.lovelace.config.views) || [];
      const has = (cards) => (cards || []).some((c) => c && c.type === "custom:platinum-ipod-card");
      const vi = vs.findIndex((x) => has(x.cards) || (x.sections || []).some((s) => has(s.cards)));
      const base = location.pathname.split("/").filter(Boolean)[0] || "lovelace";
      const open = { label: "Open iPod", off: vi < 0, go: () => navigate(`/${base}/${vs[vi].path || vi}`) };
      if (!pm || !pm.hass) return [open, "-", { label: "Nothing playing", off: true }];
      const st = pm.state(), s = st && st.state, cur = pm.current;
      const cmd = (c) => window.dispatchEvent(new CustomEvent("pocket-media-command", { detail: { cmd: c } }));
      const title = cur ? (cur.label.length > 28 ? cur.label.slice(0, 27) + "…" : cur.label) : "Nothing playing";
      return [
        open, "-",
        { label: title, off: true },
        { label: s === "playing" ? "Pause" : "Play", off: !cur && s !== "paused", go: () => cmd("playpause") },
        { label: "Next Song", off: !cur, go: () => cmd("next") },
        { label: "Previous Song", off: !cur, go: () => cmd("prev") },
      ];
    } },
    { icon: "mdi:volume-high", art: "sound", title: "Sound", items: () => {
      const h = hassNow(); if (!h) return [{ label: "No speakers", off: true }];
      const ids = Object.keys(h.states).filter((k) => k.startsWith("media_player.") && h.states[k].attributes.volume_level != null && !["off", "unavailable", "unknown", "standby"].includes(h.states[k].state));
      if (!ids.length) return [{ label: "No speakers are on", off: true }];
      let target = ""; try { target = localStorage.getItem("m3-cs-speaker") || ""; } catch (e) { /* ignore */ }
      if (!ids.includes(target)) target = ids.find((k) => h.states[k].state === "playing") || ids[0];
      const names = ids.map((k) => h.states[k].attributes.friendly_name || k);
      const a = h.states[target].attributes, level = Math.round((a.volume_level || 0) * 7);
      const call = (svc, data) => h.callService("media_player", svc, { entity_id: target, ...data });
      return [
        ...ids.map((k, i) => ({ label: names.filter((n) => n === names[i]).length > 1 ? `${names[i]} (${k.split(".")[1]})` : names[i], check: k === target,
          go: () => { try { localStorage.setItem("m3-cs-speaker", k); } catch (e) { /* ignore */ } } })), "-",
        { label: "Mute", check: !!a.is_volume_muted, go: () => call("volume_mute", { is_volume_muted: !a.is_volume_muted }) },
        ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ label: `Volume ${n}`, check: !a.is_volume_muted && n === level, go: () => call("volume_set", { volume_level: Math.round((n / 7) * 100) / 100 }) })), "-",
        { label: "QuickTime Player…", off: !(window.__m3Finder && window.__m3Finder.apps && window.__m3Finder.apps.quicktime), go: () => window.__m3Finder.launch("quicktime") },
      ];
    } },
  ];
  let pop = null;
  // Closes an open module pop-up menu.
  function closePop() { if (pop) { pop.el.remove(); pop.mod.classList.remove("active"); pop = null; } }
  // Opens a module's Mac-style pop-up menu above the strip.
  function openPop(strip, m, mod, root) {
    const same = pop && pop.mod === m;
    closePop();
    if (same) return;
    const el = document.createElement("div");
    el.className = "pop";
    for (const it of mod.items(root)) {
      if (it === "-") { const l = document.createElement("div"); l.className = "ln"; el.appendChild(l); continue; }
      const d = document.createElement("div");
      d.className = "it" + (it.off ? " off" : "") + (it.check ? " check" : "");
      d.textContent = it.label;
      if (!it.off && it.go) d.addEventListener("click", (e) => { e.stopPropagation(); closePop(); it.go(); });
      el.appendChild(d);
    }
    strip.appendChild(el);
    const scale = strip.getBoundingClientRect().width / (strip.offsetWidth || 1) || 1;
    let left = Math.round((m.getBoundingClientRect().left - strip.getBoundingClientRect().left) / scale);
    el.style.left = `${left}px`;
    const over = el.getBoundingClientRect().right - (window.innerWidth - 4);
    if (over > 0) { left -= Math.ceil(over / scale); el.style.left = `${left}px`; } // keep it on screen
    m.classList.add("active");
    pop = { el, mod: m };
  }
  document.addEventListener("click", (e) => {
    if (!pop) return;
    const path = e.composedPath();
    if (!path.includes(pop.el) && !path.includes(pop.mod)) closePop();
  }, true);

  // Sidebar pages to add, in order. The sidebar's own label, address and icon
  // are used when found; `path`/`icon` are a fallback for pages confirmed in
  // this Home Assistant (from its panel list) or standard Settings pages.
  const PAGES = [
    { label: "Map", path: "/map", icon: "mdi:map" },
    { label: "Energy", path: "/energy", icon: "mdi:lightning-bolt" },
    { label: "Activity", path: "/logbook", icon: "mdi:format-list-bulleted-type", alt: ["Logbook"] },
    { label: "History", path: "/history", icon: "mdi:chart-box" },
    { label: "Media", path: "/media-browser", icon: "mdi:play-box-multiple" },
    { label: "Pironman 5 Max", path: "/6fa7f6d2_pironman5-max", icon: "mdi:view-dashboard" },
    { label: "Aurral" },
    { label: "Plex Media Server", alt: ["Plex"] },
    { label: "Portainer", path: "/db21ed7f_portainer", icon: "mdi:docker" },
    { label: "Samba share", alt: ["Samba"] },
    { label: "Tailscale", path: "/a0d7b954_tailscale", icon: "mdi:vpn" },
    { label: "To-do lists", path: "/todo", icon: "mdi:clipboard-list", alt: ["To-do list", "To-do"] },
    { label: "Apps", alt: ["Add-ons"] },
    { label: "Marketplace", path: "/marketplace", icon: "mdi:store" },
    { label: "System", path: "/config/system", icon: "mdi:cog" },
    { label: "About", path: "/config/info", icon: "mdi:information-outline" },
  ];

  const svg = (w, h, body) =>
    `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${body}</svg>`
    )}")`;
  // Scroll arrow buttons, pixel for pixel from Mac OS 9: a 13px-wide inset button
  // (#808080 top/left, white bottom/right, #c0c0c0 face) with a #555-outlined,
  // #ddd-filled arrow. Rows give the top half of the arrow; it is mirrored below.
  const ARROW_W = 13;
  const arrowSvg = (half) => {
    const h = H - 2, r = [];
    const put = (x, y, c, w = 1) => r.push(`<rect x='${x}' y='${y}' width='${w}' height='1' fill='${c}'/>`);
    put(0, 0, "#808080", ARROW_W - 1); put(ARROW_W - 1, 0, "#c0c0c0");
    for (let y = 1; y < h - 1; y++) { put(0, y, "#808080"); put(1, y, "#c0c0c0", ARROW_W - 2); put(ARROW_W - 1, y, "#fff"); }
    put(0, h - 1, "#c0c0c0"); put(1, h - 1, "#fff", ARROW_W - 1);
    const rows = [...half, ...half.slice().reverse()];
    const top = Math.floor((h - rows.length) / 2);
    rows.forEach((row, i) => [...row].forEach((ch, x) => {
      if (ch === "a") put(x, top + i, "#555");
      else if (ch === "d") put(x, top + i, "#ddd");
    }));
    return svg(ARROW_W, h, r.join(""));
  };
  const ARROW_L = arrowSvg(["      a", "     aa", "    adaaaa", "   addddda", "  adddddda"]);
  const ARROW_R = arrowSvg(["     a", "     aa", "  aaaada", "  addddda", "  adddddda"]);
  // Control Strip art, copied pixel for pixel from a Mac OS 9 Control Strip (22px tall
  // buttons; one character per pixel, colors in PIXPAL).
  const PIXPAL = {"0": "#c0c0c0", "1": "#ffffff", "2": "#808080", "3": "#a0a0a0", "4": "#555555", "5": "#ccccfb", "6": "#888888", "7": "#444444", "8": "#000000", "9": "#0f0100", "a": "#eeeeee", "b": "#dddddd", "c": "#bbbbbb", "d": "#777777", "e": "#aaaaaa", "f": "#0000d4", "g": "#ffff54", "h": "#cb2b1d", "i": "#54b835", "j": "#6666c5", "k": "#9999f8"};
  const PIXART = {
    box: ["0000000000000","0111111111102","0100000000032","0100000000032","0100000000032","0100000000032","0100000000032","0144444444032","0145555555032","0145666671032","0145666671032","0145666671032","0145666671032","0145777771032","0145111111032","0100000000032","0100000000032","0100000000032","0100000000032","0100000000032","8033333333332","8822222222222"],
    lock: ["000000000000000000000000000","011111111111111111111111102","010000000000000000000000032","010000009999000000000000032","01000009abbb900000000000032","0100009ab99bb80000000000032","0100009b9009b90000000000032","0100009b9009b90000008000032","0100009b9009b90000008800032","0100009b9009b90000008880032","010099999999999900008888032","01009bbabbcc664900008888032","0100966c66dd774900008880032","01009bbabbcc664900008800032","0100966c66dd774900008000032","01009bbabbcc664900000000032","0100966c66dd774900000000032","01009bbabbcc664900000000032","010099999999999900000000032","010000000000000000000000032","003333333333333333333333332","022222222222222222222222222"],
    monitor: ["000000000000000000000000000000","011111111111111111111111111102","010000000000000000000000000032","010000000000000000000000000032","010888888888888880000000000032","018eeeeeeeeeeeeee8000000000032","018e888888888881e8000000000032","018e8ffggghhhii1e8000080000032","018e8ffggghhhii1e8000088000032","018e8ffggghhhii1e8000088800032","018e8ffggghhhii1e8000088880032","018e8ffggghhhii1e8000088880032","018e8ffggghhhii1e8000088800032","018e8ffggghhhii1e8000088000032","018e8ffggghhhii1e8000080000032","0181h11111111111e8000000000032","018444444444444448000000000032","018ceeeeeeeeeeeec8000000000032","010888888888888880000000000032","010000000000000000000000000032","003333333333333333333333333332","022222222222222222222222222222"],
    checker: ["000000000000000000000000000000","011111111111111111111111111102","010000000000000000000000000032","010000000000000000000000000032","010888888888888880000000000032","018eeeeeeeeeeeeee8000000000032","018e888888888881e8000000000032","018e877117711771e8000080000032","018e877117711771e8000088000032","018e811771177111e8000088800032","018e811771177111e8000088880032","018e877117711771e8000088880032","018e877117711771e8000088800032","018e811771177111e8000088000032","018e811771177111e8000080000032","0181h11111111111e8000000000032","018444444444444448000000000032","018ceeeeeeeeeeeec8000000000032","010888888888888880000000000032","010000000000000000000000000032","003333333333333333333333333332","022222222222222222222222222222"],
    sound: ["000000000000000000000000000000","011111111111111111111111111102","010000000000000000000000000032","010000000008000000000000000032","010000000088000000000000000032","0100000008j8000800000000000032","010000008jk8000080000000000032","01000008jk58008080000080000032","0188888jk518008008000088000032","018kkkkc1158000808000088800032","018111111558000808000088880032","018kkkkjkkk8000808000088880032","018jjjjjkkk8000808000088800032","0188888jjkk8008008000088000032","01000008jjk8008080000080000032","010000008jj8000080000000000032","0100000008j8000800000000000032","010000000088000000000000000032","010000000008000000000000000032","010000000000000000000000000032","003333333333333333333333333332","022222222222222222222222222222"],
  };
  const pixArt = (rows) => {
    const r = [];
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        let w = 1; while (row[x + w] === row[x]) w++;
        r.push(`<rect x='${x}' y='${y}' width='${w}' height='1' fill='${PIXPAL[row[x]]}'/>`);
        x += w;
      }
    });
    return { url: svg(rows[0].length, rows.length, r.join("")), w: rows[0].length };
  };
  const ART = Object.fromEntries(Object.entries(PIXART).map(([k, v]) => [k, pixArt(v)]));
  // End tab, drawn pixel for pixel from a Mac OS 9 Control Strip: #ccc body with a
  // white top/left highlight and #888/#444 bottom shading, a 2px black edge that
  // angles in at the top and bottom right, two staggered columns of grip dots, and
  // a small white "D" handle. Column 0 is the left black line (the strip's own 1px
  // black padding makes it 2px, as on the original).
  const TAB_W = 17;
  const TAB = (() => {
    const r = [];
    const put = (x, y, c, w = 1) => { if (w > 0) r.push(`<rect x='${x}' y='${y}' width='${w}' height='1' fill='${c}'/>`); };
    for (let y = 0; y < H; y++) {
      if (y === 0 || y === H - 1) { put(0, y, "#000", 9); continue; }
      const k = Math.min(y, H - 1 - y);          // rows from the nearer outline
      const angled = k <= 8;
      const e = angled ? 7 + k : 16;             // left pixel of the black edge
      put(0, y, "#000");
      put(1, y, y === H - 2 ? "#888" : "#ccc");
      put(2, y, "#ccc", e - 2);
      put(e, y, "#000", angled ? 2 : 1);
      if (!angled) put(15, y, "#888");           // shadow inside the straight edge
      if (y === 2) put(2, y, "#fff", e - 2);      // top highlight
      if (y >= 2 && y <= H - 4) put(2, y, "#fff"); // left highlight
      if (y === H - 3) put(2, y, "#888", e - 2);   // bottom shading
      if (y === H - 2) put(2, y, "#444", e - 2);
      // grip: staggered dot pairs, period 4
      if (y >= 4 && y <= H - 7 && (y - 4) % 4 === 0) put(3, y, "#fff");
      if (y >= 5 && y <= H - 6 && (y - 5) % 4 === 0) put(4, y, "#555");
      if (y >= 6 && y <= H - 9 && (y - 6) % 4 === 0) put(6, y, "#fff");
      if (y >= 7 && y <= H - 8 && (y - 7) % 4 === 0) put(7, y, "#555");
      // "D" handle
      if (y === 7 || y === H - 8) put(10, y, "#000", 2);
      else if (y === 8 || y === H - 9) { put(10, y, "#000"); put(11, y, "#fff"); put(12, y, "#000"); }
      else if (y > 8 && y < H - 9) { put(10, y, "#000"); put(11, y, "#fff", 2); put(13, y, "#000"); }
    }
    return svg(TAB_W, H, r.join(""));
  })();

  const STYLE = `
    .m3cs {
      position: fixed;
      left: var(--m3cs-left, 0px);
      bottom: 0;
      z-index: 6;
      display: flex;
      align-items: stretch;
      height: ${H}px;
      zoom: var(--m3-control-strip-scale, 1);
      user-select: none; -webkit-user-select: none;
      cursor: default;
    }
    .m3cs .body {
      display: flex;
      gap: 1px;
      padding: 1px;
      background: #000000;
      max-width: var(--m3cs-max, 1200px);
      overflow: hidden;
      transition: max-width 0.25s steps(6), padding 0.25s steps(6);
    }
    .m3cs.collapsed .body { max-width: 0; padding: 1px 0; }
    .m3cs .mods {
      display: flex;
      gap: 1px;
      min-width: 0;
      overflow-x: auto;
      scrollbar-width: none;
      scroll-behavior: smooth;
    }
    .m3cs .mods::-webkit-scrollbar { display: none; }
    .m3cs .seg {
      flex: none;
      display: flex; align-items: center; justify-content: center;
      height: ${H - 2}px;
      background: #c0c0c0;
      box-shadow: inset 1px 1px 0 #c0c0c0, inset 2px 2px 0 #ffffff,
                  inset -1px -1px 0 #808080, inset -2px -2px 0 #a0a0a0;
    }
    .m3cs .seg:active { background: #a0a0a0; box-shadow: inset 1px 1px 0 #808080, inset -1px -1px 0 #dddddd; }
    .m3cs .seg.box { width: ${ART.box.w}px; box-shadow: none; background: ${ART.box.url} 0 0 / ${ART.box.w}px ${H - 2}px no-repeat; }
    .m3cs .seg.box:active { filter: brightness(0.85); }
    .m3cs .seg.mod.art { padding: 0; box-shadow: none; background-repeat: no-repeat; background-position: 0 0; }
    .m3cs .seg.mod.art.active, .m3cs .seg.mod.art:active { background-color: transparent; box-shadow: none; filter: brightness(0.7); }
    .m3cs .box i {
      width: 7px; height: 7px; background: #888888;
      box-shadow: 1px 1px 0 #ffffff, -1px -1px 0 #555555;
    }
    .m3cs .seg.arrow { width: ${ARROW_W}px; box-shadow: none; background: 0 0 / ${ARROW_W}px ${H - 2}px no-repeat; }
    .m3cs .seg.arrow.l { background-image: ${ARROW_L}; }
    .m3cs .seg.arrow.r { background-image: ${ARROW_R}; }
    .m3cs .seg.arrow:active { filter: brightness(0.85); }
    .m3cs .mod { width: 32px; gap: 3px; padding-right: 2px; --mdc-icon-size: 16px; }
    .m3cs .mod ha-icon, .m3cs .mod ha-svg-icon { width: 16px; height: 16px; display: inline-flex; color: #000000; }
    .m3cs .mod.go { width: 26px; padding-right: 0; cursor: pointer; }
    .m3cs .mod.go.active {
      background: #a0a0a0;
      box-shadow: inset 1px 1px 0 #808080, inset 2px 2px 0 #909090, inset -1px -1px 0 #dddddd;
    }
    .m3cs .mod .tri {
      width: 0; height: 0;
      border-top: 4px solid transparent; border-bottom: 4px solid transparent;
      border-left: 4px solid #000000;
    }
    .m3cs .mod.pm { cursor: pointer; }
    .m3cs .mod.pm.active { background: #333399; box-shadow: inset 1px 1px 0 #6666cc; }
    .m3cs .mod.pm.active ha-icon { color: #ffffff; }
    .m3cs .mod.pm.active .tri { border-left-color: #ffffff; }
    /* Module pop-up menu: same look as the menu bar's menus */
    .m3cs .pop {
      position: absolute; bottom: ${H - 1}px; min-width: 140px; white-space: nowrap; z-index: 30;
      background:
        linear-gradient(#fff, #fff) 0 0 / calc(100% - 1px) 1px no-repeat,
        linear-gradient(#fff, #fff) 0 0 / 1px calc(100% - 1px) no-repeat,
        linear-gradient(#999, #999) 1px 100% / calc(100% - 1px) 1px no-repeat,
        linear-gradient(#999, #999) 100% 1px / 1px calc(100% - 1px) no-repeat,
        #dddddd;
      border: 1px solid #000; box-shadow: 1px 1px 0 #000; color: #000;
      font: var(--m3-large-font, 14px ${FONT}); line-height: 16px; font-synthesis: none;
    }
    .m3cs .pop .it { position: relative; height: 16px; line-height: 16px; padding: 0 12px 0 20px; cursor: default; }
    .m3cs .pop .it.off { color: #999999; }
    .m3cs .pop .it:not(.off):hover { background: var(--m3-menubar-highlight, #333399); color: #ffffff; }
    .m3cs .pop .it.check::before { content: "\\2713"; position: absolute; left: 4px; }
    .m3cs .pop .ln { height: 6px; background: linear-gradient(transparent 2px, #888888 2px 3px, #ffffff 3px 4px, transparent 4px); }
    .m3cs .tab {
      flex: none;
      width: ${TAB_W}px; height: ${H}px;
      background: ${TAB} 0 0 / ${TAB_W}px ${H}px no-repeat;
      cursor: pointer;
    }
  `;

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLE);
  let built = null; // { root, strip, sig }

  const enabled = () => {
    const cs = getComputedStyle(document.documentElement);
    const v = cs.getPropertyValue("--m3-control-strip").trim();
    if (v) return v === "1";
    return cs.getPropertyValue("--m3-titlebar").trim() === "1";
  };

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

  // Read the sidebar: label -> { href, iconEl }.
  let sidebarEl = null;
  // Reads Home Assistant's sidebar items (for page module addresses/icons).
  function sidebarItems() {
    if (!sidebarEl || !sidebarEl.isConnected) sidebarEl = findDeep("ha-sidebar");
    const bar = sidebarEl;
    const map = new Map();
    if (!bar || !bar.shadowRoot) return map;
    for (const el of bar.shadowRoot.querySelectorAll("[href]")) {
      const href = el.getAttribute("href");
      if (!href || !href.startsWith("/")) continue;
      const labelEl = el.querySelector(".item-text, [slot='headline'], span");
      const label = ((labelEl && labelEl.textContent) || el.textContent || "").trim().replace(/\s+/g, " ");
      if (!label) continue;
      const iconEl = el.querySelector("ha-icon, ha-svg-icon, ha-state-icon");
      if (!map.has(label.toLowerCase())) map.set(label.toLowerCase(), { href, iconEl });
    }
    return map;
  }

  // Copies a sidebar icon into a module button.
  function cloneIcon(src, fallback) {
    if (src && src.localName === "ha-icon" && src.getAttribute("icon")) {
      const ic = document.createElement("ha-icon");
      ic.setAttribute("icon", src.getAttribute("icon")); ic.icon = src.getAttribute("icon");
      return ic;
    }
    if (src && src.localName === "ha-svg-icon" && src.path) {
      const ic = document.createElement("ha-svg-icon");
      ic.path = src.path;
      return ic;
    }
    if (src && src.icon) {
      const ic = document.createElement("ha-icon");
      ic.setAttribute("icon", src.icon); ic.icon = src.icon;
      return ic;
    }
    const ic = document.createElement("ha-icon");
    const name = fallback || "mdi:application-outline";
    ic.setAttribute("icon", name); ic.icon = name;
    return ic;
  }

  // Builds the page-module list from PAGES + the sidebar.
  function resolvePages() {
    const side = sidebarItems();
    const out = [];
    for (const p of PAGES) {
      const names = [p.label, ...(p.alt || [])].map((n) => n.toLowerCase());
      const hit = names.map((n) => side.get(n)).find(Boolean);
      if (hit) out.push({ title: p.label, href: hit.href, icon: cloneIcon(hit.iconEl, p.icon) });
      else if (p.path) out.push({ title: p.label, href: p.path, icon: cloneIcon(null, p.icon) });
      // otherwise: not in the sidebar and no confirmed address, so no module
    }
    return { pages: out, sig: out.map((x) => x.href).join("|") };
  }

  // Lists the current dashboard's views.
  function viewList(root) {
    const cfg = root.lovelace && root.lovelace.config;
    return ((cfg && cfg.views) || []).map((v, i) => ({
      path: v.path || String(i),
      title: v.title || v.path || `View ${i + 1}`,
      icon: v.icon || "mdi:application-outline",
    }));
  }

  // Switches to a dashboard path without reloading.
  function navigate(path) {
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  // Shows the current view's module as pressed.
  function markActive() {
    if (!built) return;
    const parts = location.pathname.split("/").filter(Boolean);
    built.strip.querySelectorAll(".mod.go.view").forEach((m, i) => {
      const on = parts[1] ? m.dataset.path === parts[1] : i === 0;
      m.classList.toggle("active", on);
    });
  }

  const loadCollapsed = () => { try { return localStorage.getItem(STORE) === "1"; } catch (e) { return false; } };
  const saveCollapsed = (v) => { try { localStorage.setItem(STORE, v ? "1" : "0"); } catch (e) { /* ignore */ } };

  // Builds the strip: box button, arrows, modules, end tab.
  function makeStrip(root, pages) {
    const strip = document.createElement("div");
    strip.className = "m3cs" + (loadCollapsed() ? " collapsed" : "");
    const body = document.createElement("div");
    body.className = "body";
    const mods = document.createElement("div");
    mods.className = "mods";
    const seg = (cls, parent) => { const s = document.createElement("div"); s.className = "seg " + cls; parent.appendChild(s); return s; };

    // The box button at the far left collapses the strip, like the end tab.
    const boxBtn = seg("box", body);
    boxBtn.title = "Collapse";
    boxBtn.style.cursor = "pointer";
    const left = seg("arrow l", body);
    body.appendChild(mods);
    const right = seg("arrow r", body);
    left.addEventListener("click", () => mods.scrollBy({ left: -135 }));
    right.addEventListener("click", () => mods.scrollBy({ left: 135 }));

    const base = location.pathname.split("/").filter(Boolean)[0] || "lovelace";
    for (const v of viewList(root)) {
      const m = seg("mod go view", mods);
      m.dataset.path = v.path;
      m.title = v.title;
      const ic = document.createElement("ha-icon");
      ic.setAttribute("icon", v.icon); ic.icon = v.icon;
      m.appendChild(ic);
      m.addEventListener("click", () => navigate(`/${base}/${v.path}`));
    }
    for (const p of pages) {
      const m = seg("mod go page", mods);
      m.title = p.title;
      m.appendChild(p.icon);
      m.addEventListener("click", () => navigate(p.href));
    }
    for (const mod of MODULES) {
      const m = seg("mod pm" + (mod.art ? " art" : ""), mods);
      m.title = mod.title;
      if (mod.art) {
        const a = ART[mod.art];
        m.style.width = a.w + "px";
        m.style.backgroundImage = a.url;
        m.addEventListener("click", (e) => { e.stopPropagation(); openPop(strip, m, mod, root); });
        continue;
      }
      const ic = document.createElement("ha-icon");
      ic.setAttribute("icon", mod.icon); ic.icon = mod.icon;
      const tri = document.createElement("b"); tri.className = "tri";
      m.append(ic, tri);
      m.addEventListener("click", (e) => { e.stopPropagation(); openPop(strip, m, mod, root); });
    }

    const tab = document.createElement("div");
    tab.className = "tab";
    tab.title = "Collapse / expand";
    const setCollapsed = (c) => {
      strip.classList.toggle("collapsed", c);
      saveCollapsed(c);
    };
    tab.addEventListener("click", () => setCollapsed(!strip.classList.contains("collapsed")));
    boxBtn.addEventListener("click", () => setCollapsed(true));
    strip.append(body, tab);
    return strip;
  }

  // Positions the strip at the bottom-left of the screen.
  function place() {
    if (!built) return;
    // Start at the dashboard's left edge (right of the sidebar), and stay on screen.
    const left = Math.max(0, Math.round(built.root.getBoundingClientRect().left));
    const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--m3-control-strip-scale")) || 1;
    built.strip.style.setProperty("--m3cs-left", left / scale + "px");
    built.strip.style.setProperty("--m3cs-max", Math.max(120, (window.innerWidth - left) / scale - 40) + "px");
  }

  // Removes the strip.
  function unmount() {
    if (!built) return;
    built.strip.remove();
    const sr = built.root.shadowRoot;
    if (sr) sr.adoptedStyleSheets = sr.adoptedStyleSheets.filter((s) => s !== sheet);
    built = null;
  }

  // Adds or removes the strip as the theme / page changes.
  function sync() {
    if (!enabled()) { unmount(); return; }
    const root = built && built.root.isConnected ? built.root : findDeep("hui-root");
    if (!root || !root.shadowRoot) { unmount(); return; }
    const { pages, sig } = resolvePages();
    if (built && built.root === root && built.strip.isConnected && built.sig === sig) { place(); markActive(); return; }
    // (Re)build: first time, after navigating to another dashboard, or when the sidebar changed.
    const keepScroll = built && built.strip.querySelector(".mods") ? built.strip.querySelector(".mods").scrollLeft : 0;
    unmount();
    const sr = root.shadowRoot;
    const host = sr.querySelector("hui-view-container") ? sr.querySelector("hui-view-container").parentNode : sr;
    if (!sr.adoptedStyleSheets.includes(sheet)) sr.adoptedStyleSheets = [...sr.adoptedStyleSheets, sheet];
    const strip = makeStrip(root, pages);
    host.appendChild(strip);
    built = { root, strip, sig };
    strip.querySelector(".mods").scrollLeft = keepScroll;
    place();
    markActive();
  }

  window.addEventListener("resize", place);
  window.addEventListener("location-changed", () => setTimeout(sync, 200));
  window.addEventListener("popstate", () => setTimeout(sync, 200));
  new MutationObserver(() => requestAnimationFrame(sync))
    .observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  setInterval(sync, 3000);
  setTimeout(sync, 300);
})();
