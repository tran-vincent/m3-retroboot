// Platinum Accessories: Mac OS 9 desk accessories and control panels, as Finder windows.
//   Apple menu: Chooser (pick the speaker that iTunes, QuickTime Player and the Control
//   Strip's Sound module play to), Note Pad (8 pages, saved to your Home Assistant user)
//   and Key Caps (an on-screen keyboard that lights up as you type).
//   Control Panels: Extensions Manager (turn effects on or off for this browser) and
//   Appearance (highlight color, system font, desktop picture).
// Needs platinum-finder.js (and platinum-apps.js for the shared button styles).
// The Chooser only stores your choice; it never plays or changes a speaker by itself.
// Original artwork and code. To undo: delete this resource.
(() => {
  if (window.__m3Accessories) return;
  window.__m3Accessories = true;

  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  const F = () => window.__m3Finder;
  const H = () => (F() && F().hass && F().hass()) || (document.querySelector("home-assistant") || {}).hass;
  const lsGet = (k, d = "") => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { if (v === "" || v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const icon = (name, color) => { const i = document.createElement("ha-icon"); i.setAttribute("icon", name); i.icon = name; if (color) i.style.color = color; return i; };
  const nameOf = (h, id) => (h.states[id] && h.states[id].attributes.friendly_name) || id;

  // ---- Appearance: applied on every page, even before the Finder loads -------------------------
  const HILITES = [
    ["Default (Indigo)", ""], ["Blue", "#2b5fcf"], ["Green", "#2a7a3a"], ["Red", "#b02a2a"],
    ["Orange", "#c8620a"], ["Purple", "#6a2a9a"], ["Graphite", "#555555"], ["Black", "#000000"],
  ];
  const FONTS = [
    ["Default (Charcoal)", ""],
    ["Chicago", "'Chicago', 'RetroBoot System', Charcoal, Geneva, Verdana, sans-serif"],
    ["Geneva", "'RetroBoot Small', Geneva, Verdana, sans-serif"],
  ];
  const APPEAR = "m3-appearance";
  const appearance = () => { try { return JSON.parse(lsGet(APPEAR, "{}")) || {}; } catch (e) { return {}; } };
  function applyAppearance() {
    const a = appearance(), st = document.documentElement.style;
    for (const [prop, val] of [["--m3-menubar-highlight", a.hilite], ["--m3-titlebar-font", a.font]]) {
      if (val) { if (st.getPropertyValue(prop) !== val || st.getPropertyPriority(prop) !== "important") st.setProperty(prop, val, "important"); }
      else if (st.getPropertyPriority(prop) === "important") st.removeProperty(prop);
    }
  }
  applyAppearance();
  // Home Assistant re-applies its theme now and then; put our choices back.
  setInterval(applyAppearance, 3000);

  const STYLE = `
    .acc-list { background: #fff; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff; overflow: auto; font: 12px/18px ${SMALL}; }
    .acc-list .row { display: flex; align-items: center; gap: 6px; padding: 0 6px; height: 20px; cursor: default; white-space: nowrap; }
    .acc-list .row ha-icon { --mdc-icon-size: 16px; flex: none; }
    .acc-list .row .sub { color: #777; overflow: hidden; text-overflow: ellipsis; }
    .acc-list .row.sel { background: var(--m3-menubar-highlight, #333399); color: #fff; }
    .acc-list .row.sel .sub { color: #ddd; }
    .acc-list .empty { padding: 6px; color: #777; }
    .acc-label { font: 13px/16px ${FONT}; margin-bottom: 4px; }
    .acc-note { font: 12px/15px ${SMALL}; color: #222; }

    /* Chooser */
    .chz { display: grid; grid-template-columns: 150px 1fr; grid-template-rows: 1fr auto; gap: 10px 12px; height: 100%; box-sizing: border-box; }
    .chz .left { display: flex; flex-direction: column; min-height: 0; }
    .chz .left .acc-list { flex: 1; }
    .chz .left .row { height: 54px; flex-direction: column; justify-content: center; gap: 2px; }
    .chz .left .row ha-icon { --mdc-icon-size: 30px; }
    .chz .right { display: flex; flex-direction: column; min-height: 0; }
    .chz .right .acc-list { flex: 1; }
    .chz .foot { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; border-top: 1px solid #888; box-shadow: 0 1px 0 #fff inset; padding-top: 8px; }
    .chz .foot .acc-note { flex: 1; }

    /* Note Pad */
    .npad { position: relative; height: 100%; box-sizing: border-box; background: #fffbd0; border: 1px solid #000;
      background-image: repeating-linear-gradient(transparent 0 17px, #ece2a0 17px 18px); background-position: 0 4px; }
    .npad textarea { position: absolute; inset: 4px 8px 30px 8px; width: auto; height: auto; resize: none; border: 0; outline: none; background: transparent;
      font: 13px/18px ${SMALL}; color: #000; padding: 0; scrollbar-width: thin; }
    .npad .pg { position: absolute; left: 0; right: 0; bottom: 6px; text-align: center; font: 12px/14px ${SMALL}; color: #333; pointer-events: none; }
    .npad .ear { position: absolute; left: -1px; bottom: -1px; width: 26px; height: 26px; }
    .npad .ear svg { display: block; }
    .npad .ear .up, .npad .ear .dn { position: absolute; left: 0; width: 26px; height: 13px; cursor: pointer; }
    .npad .ear .up { top: 0; } .npad .ear .dn { top: 13px; }

    /* Key Caps */
    .kc { display: flex; flex-direction: column; gap: 10px; height: 100%; box-sizing: border-box; }
    .kc .out { height: 24px; line-height: 24px; padding: 0 6px; background: #fff; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff;
      font: 15px/24px ${FONT}; white-space: pre; overflow: hidden; text-align: right; }
    .kc .kb { display: flex; flex-direction: column; gap: 3px; padding: 6px; background: #c8c8c8; border: 1px solid #555; box-shadow: inset 1px 1px 0 #eee, inset -1px -1px 0 #888; }
    .kc .r { display: flex; gap: 3px; }
    .kc .k { flex: none; width: 28px; height: 26px; box-sizing: border-box; display: flex; align-items: center; justify-content: center;
      background: #f2f2f2; border: 1px solid #333; border-radius: 3px; box-shadow: inset -1px -2px 0 #aaa, inset 1px 1px 0 #fff;
      font: 13px/14px ${FONT}; color: #000; cursor: pointer; user-select: none; }
    .kc .k.mod { font: 10px/12px ${SMALL}; color: #333; }
    .kc .k.down, .kc .k.on { background: #333; color: #fff; box-shadow: none; }
    .kc .acc-note { text-align: center; }

    /* Extensions Manager */
    .xm { display: flex; flex-direction: column; gap: 8px; height: 100%; box-sizing: border-box; }
    .xm .acc-list { flex: 1; min-height: 0; }
    .xm .hd, .xm .acc-list .row { display: grid; grid-template-columns: 30px 1fr 170px; gap: 6px; align-items: center; }
    .xm .hd { padding: 0 7px; font: 12px/16px ${FONT}; }
    .xm .acc-list .row { cursor: pointer; }
    .xm .acc-list .row:nth-child(odd) { background: #f1f1f8; }
    .xm .acc-list .row .sub { font-size: 11px; }
    .xm .foot { display: flex; align-items: center; gap: 8px; }
    .xm .foot .acc-note { flex: 1; }

    /* Appearance */
    .ap .line { display: grid; grid-template-columns: 130px 1fr; gap: 8px; align-items: center; margin: 6px 0; }
    .ap .line > b { font: 13px/16px ${FONT}; font-weight: 400; text-align: right; }
    .ap select { font: 12px/16px ${SMALL}; }
    .ap .sw { display: flex; gap: 4px; flex-wrap: wrap; }
    .ap .sw i { width: 18px; height: 18px; border: 1px solid #000; box-sizing: border-box; cursor: pointer; }
    .ap .sw i.on { outline: 2px solid #000; outline-offset: 1px; }
    .ap .sample { display: inline-block; padding: 1px 8px; background: var(--m3-menubar-highlight, #333399); color: #fff; font: 13px/16px ${FONT}; }
  `;

  // ---- Chooser -------------------------------------------------------------------------------------
  // Saves the choice to the keys the other files read: iTunes (m3-itunes-speaker), QuickTime Player
  // (m3-qt-player) and the Control Strip's Sound module (m3-cs-speaker).
  function chooser(from) {
    F().window({
      key: "app:chooser", title: "Chooser", w: 470, h: 300, minW: 400, os9: "menu-chooser",
      build(c) {
        c.innerHTML = `<div class="face"><div class="chz">
          <div class="left"><div class="acc-list"></div></div>
          <div class="right"><div class="acc-label">Select a speaker:</div><div class="acc-list"></div></div>
          <div class="foot"><span class="acc-note"></span></div></div></div>`;
        const left = c.querySelector(".left .acc-list"), right = c.querySelector(".right .acc-list"), note = c.querySelector(".foot .acc-note");
        let kind = lsGet("m3-itunes-speaker") ? "speakers" : "computer";
        let sig = "";
        const choose = (id) => {
          lsSet("m3-itunes-speaker", id);
          if (id) { lsSet("m3-qt-player", id); lsSet("m3-cs-speaker", id); }
          window.dispatchEvent(new CustomEvent("m3-speaker-changed", { detail: { entity_id: id } }));
          // QuickTime Player reads its speaker when it opens.
          const f = F();
          if (id && f.isOpen("app:quicktime")) { f.close("app:quicktime"); f.launch("quicktime"); }
          sig = ""; draw();
        };
        const drawLeft = () => {
          left.textContent = "";
          for (const [k, label, ic] of [["computer", "This Computer", "mdi:laptop"], ["speakers", "Speakers", "mdi:speaker"]]) {
            const r = document.createElement("div"); r.className = "row" + (kind === k ? " sel" : "");
            r.append(icon(ic, kind === k ? "#fff" : "#333")); const s = document.createElement("span"); s.textContent = label; r.appendChild(s);
            r.addEventListener("click", () => { kind = k; sig = ""; drawLeft(); draw(); });
            left.appendChild(r);
          }
        };
        const draw = () => {
          const h = H(); if (!h) return;
          const cur = lsGet("m3-itunes-speaker");
          const ids = Object.keys(h.states).filter((k) => k.startsWith("media_player.") && h.states[k].state !== "unavailable")
            .sort((a, b) => nameOf(h, a).localeCompare(nameOf(h, b)));
          const s2 = kind + "|" + cur + "|" + ids.map((k) => k + h.states[k].state).join(",");
          if (s2 === sig) return; sig = s2;
          right.textContent = "";
          if (kind === "computer") {
            const r = document.createElement("div"); r.className = "row" + (!cur ? " sel" : "");
            r.append(icon("mdi:laptop", !cur ? "#fff" : "#333")); const s = document.createElement("span"); s.textContent = "This computer's speakers"; r.appendChild(s);
            r.addEventListener("click", () => choose(""));
            right.appendChild(r);
          } else if (!ids.length) {
            right.innerHTML = `<div class="empty">No speakers found.</div>`;
          } else {
            const names = {}; for (const id of ids) names[nameOf(h, id)] = (names[nameOf(h, id)] || 0) + 1;
            for (const id of ids) {
              const on = id === cur, st = h.states[id].state;
              const r = document.createElement("div"); r.className = "row" + (on ? " sel" : "");
              r.append(icon("mdi:speaker", on ? "#fff" : "#333"));
              const n = document.createElement("span"); n.textContent = nameOf(h, id); r.appendChild(n);
              const sub = document.createElement("span"); sub.className = "sub";
              sub.textContent = names[nameOf(h, id)] > 1 ? `${id.slice(13)} · ${st}` : st; r.appendChild(sub);
              r.addEventListener("click", () => choose(id));
              right.appendChild(r);
            }
          }
          note.textContent = cur
            ? `iTunes, QuickTime Player and the Control Strip's Sound module play to ${nameOf(h, cur)}.`
            : "iTunes plays through this computer. QuickTime Player and the Sound module keep their last speaker.";
        };
        drawLeft(); draw();
        return draw;
      },
    }, from);
  }

  // ---- Note Pad --------------------------------------------------------------------------------------
  const NP_KEY = "m3-notepad", NP_PAGES = 8;
  let npData = null, npSaveT = 0;
  async function npLoad() {
    if (npData) return npData;
    let v = null;
    try { const r = await H().callWS({ type: "frontend/get_user_data", key: NP_KEY }); if (r && r.value) v = r.value; } catch (e) { /* fall back */ }
    if (!v) { try { v = JSON.parse(lsGet(NP_KEY, "null")); } catch (e) { v = null; } }
    npData = { page: 0, pages: Array.from({ length: NP_PAGES }, (_, i) => (v && v.pages && v.pages[i]) || "") };
    if (v && Number.isInteger(v.page)) npData.page = Math.min(NP_PAGES - 1, Math.max(0, v.page));
    return npData;
  }
  function npSave() {
    clearTimeout(npSaveT);
    npSaveT = setTimeout(() => {
      lsSet(NP_KEY, JSON.stringify(npData));
      try { H().callWS({ type: "frontend/set_user_data", key: NP_KEY, value: npData }).catch(() => {}); } catch (e) { /* local copy kept */ }
    }, 700);
  }
  const EAR = `<svg width="26" height="26" viewBox="0 0 26 26"><path d="M0 0 L26 26 H0 Z" fill="#dddddd"/><path d="M0 0 L26 26" stroke="#000" fill="none"/><path d="M1 1 L25 25 H1 Z" fill="#f4eeb8"/><path d="M0.5 0.5 L25.5 25.5" stroke="#000" fill="none"/><path d="M4 21 L8 17 M4 21 L8 21" stroke="#777" fill="none"/></svg>`;
  function notePad(from) {
    F().window({
      key: "app:notepad", title: "Note Pad", w: 300, h: 280, minW: 220,
      build(c, win) {
        c.innerHTML = `<div class="face" style="padding:8px"><div class="npad"><textarea spellcheck="false" placeholder=""></textarea><div class="pg"></div><div class="ear">${EAR}<span class="up" title="Previous page"></span><span class="dn" title="Next page"></span></div></div></div>`;
        const ta = c.querySelector("textarea"), pg = c.querySelector(".pg");
        ta.addEventListener("pointerdown", (e) => e.stopPropagation());
        ta.addEventListener("keydown", (e) => e.stopPropagation());
        const show = () => { ta.value = npData.pages[npData.page]; pg.textContent = String(npData.page + 1); };
        const turn = (d) => { npData.page = (npData.page + d + NP_PAGES) % NP_PAGES; show(); npSave(); };
        c.querySelector(".ear .up").addEventListener("click", (e) => { e.stopPropagation(); turn(-1); });
        c.querySelector(".ear .dn").addEventListener("click", (e) => { e.stopPropagation(); turn(1); });
        ta.addEventListener("input", () => { npData.pages[npData.page] = ta.value; npSave(); });
        ta.disabled = true;
        npLoad().then(() => { ta.disabled = false; show(); setTimeout(() => ta.focus(), 200); });
        win.spec.onClose = () => { if (npData) { clearTimeout(npSaveT); npSaveT = 0; lsSet(NP_KEY, JSON.stringify(npData)); try { H().callWS({ type: "frontend/set_user_data", key: NP_KEY, value: npData }).catch(() => {}); } catch (e) { /* ignore */ } } };
        return null;
      },
    }, from);
  }

  // ---- Key Caps -------------------------------------------------------------------------------------
  const KC_ROWS = [
    [["Backquote", "`", "~"], ["Digit1", "1", "!"], ["Digit2", "2", "@"], ["Digit3", "3", "#"], ["Digit4", "4", "$"], ["Digit5", "5", "%"], ["Digit6", "6", "^"],
      ["Digit7", "7", "&"], ["Digit8", "8", "*"], ["Digit9", "9", "("], ["Digit0", "0", ")"], ["Minus", "-", "_"], ["Equal", "=", "+"], ["Backspace", "delete", null, 50]],
    [["Tab", "tab", null, 44], ..."qwertyuiop".split("").map((ch) => [`Key${ch.toUpperCase()}`, ch, ch.toUpperCase()]), ["BracketLeft", "[", "{"], ["BracketRight", "]", "}"], ["Backslash", "\\", "|", 34]],
    [["CapsLock", "caps lock", null, 52], ..."asdfghjkl".split("").map((ch) => [`Key${ch.toUpperCase()}`, ch, ch.toUpperCase()]), ["Semicolon", ";", ":"], ["Quote", "'", "\""], ["Enter", "return", null, 57]],
    [["ShiftLeft", "shift", null, 68], ..."zxcvbnm".split("").map((ch) => [`Key${ch.toUpperCase()}`, ch, ch.toUpperCase()]), ["Comma", ",", "<"], ["Period", ".", ">"], ["Slash", "/", "?"], ["ShiftRight", "shift", null, 74]],
    [["Space", "", null, 220]],
  ];
  function keyCaps(from) {
    F().window({
      key: "app:keycaps", title: "Key Caps", w: 520, h: 262, minW: 520, noSize: true, os9: "menu-key-caps",
      build(c, win) {
        c.innerHTML = `<div class="face"><div class="kc"><div class="out"></div><div class="kb"></div><div class="acc-note">Type, or click the keys. Hold Shift to see the other characters.</div></div></div>`;
        const out = c.querySelector(".out"), kb = c.querySelector(".kb");
        let text = "", shift = false, caps = false;
        const keys = {};
        for (const row of KC_ROWS) {
          const r = document.createElement("div"); r.className = "r";
          if (row.length === 1) r.style.justifyContent = "center";
          for (const [code, lo, hi, w] of row) {
            const k = document.createElement("div"); k.className = "k" + (hi === null ? " mod" : "");
            if (w) k.style.width = `${w}px`;
            k.dataset.lo = lo; if (hi) k.dataset.hi = hi;
            k.addEventListener("click", (e) => { e.stopPropagation(); press(code, null); flash(code); });
            r.appendChild(k); keys[code] = k;
          }
          kb.appendChild(r);
        }
        const label = () => {
          for (const [code, k] of Object.entries(keys)) {
            const lo = k.dataset.lo, hi = k.dataset.hi;
            const letter = /^Key[A-Z]$/.test(code);
            k.textContent = hi ? ((shift !== (caps && letter)) ? hi : lo) : lo;
          }
          keys.ShiftLeft.classList.toggle("on", shift); keys.ShiftRight.classList.toggle("on", shift); keys.CapsLock.classList.toggle("on", caps);
        };
        const render = () => { out.textContent = text.slice(-60) || " "; };
        const press = (code, typed) => {
          if (code === "ShiftLeft" || code === "ShiftRight") { if (typed === null) { shift = !shift; label(); } return; }
          if (code === "CapsLock") { caps = !caps; label(); return; }
          if (code === "Backspace") text = text.slice(0, -1);
          else if (code === "Enter") text = "";
          else if (code === "Tab") text += "    ";
          else if (code === "Space") text += " ";
          else if (typed != null) text += typed;
          else { const k = keys[code]; if (k) text += k.textContent; if (shift && typed === null) { shift = false; label(); } }
          render();
        };
        const flash = (code) => { const k = keys[code]; if (!k) return; k.classList.add("down"); setTimeout(() => k.classList.remove("down"), 120); };
        const front = () => F().frontKey() === win.key;
        const onDown = (e) => {
          if (!front() || e.metaKey || e.ctrlKey || e.altKey) return;
          const t = e.composedPath()[0]; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""))) return;
          if (!keys[e.code]) return;
          e.preventDefault();
          if (e.code === "ShiftLeft" || e.code === "ShiftRight") { if (!shift) { shift = true; label(); } keys[e.code].classList.add("down"); return; }
          if (e.code === "CapsLock") { caps = e.getModifierState ? e.getModifierState("CapsLock") : !caps; label(); flash("CapsLock"); return; }
          keys[e.code].classList.add("down");
          let ch = e.key.length === 1 ? e.key : undefined;
          const k0 = keys[e.code];
          if (ch && e.shiftKey && k0.dataset.hi && ch === k0.dataset.lo) ch = k0.dataset.hi;
          press(e.code, ch);
        };
        const onUp = (e) => {
          const k = keys[e.code]; if (k) k.classList.remove("down");
          if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && shift) { shift = false; label(); }
        };
        window.addEventListener("keydown", onDown, true);
        window.addEventListener("keyup", onUp, true);
        win.spec.onClose = () => { window.removeEventListener("keydown", onDown, true); window.removeEventListener("keyup", onUp, true); };
        label(); render();
        return null;
      },
    }, from);
  }

  // ---- Extensions Manager -----------------------------------------------------------------------------
  // Each listed file checks m3-extensions-off when the page loads, so changes need a restart (reload).
  const EXTENSIONS = [
    ["startup", "Startup Screen", "platinum-startup.js"],
    ["controlstrip", "Control Strip", "platinum-control-strip.js"],
    ["desktopicons", "Desktop Icons", "platinum-desktop-icons.js"],
    ["extras", "Desktop Extras (cursors, right-click menus, shortcuts)", "platinum-desktop-extras.js"],
    ["balloons", "Balloon Help", "platinum-balloons.js"],
    ["scrollbars", "Scroll Bars", "platinum-scrollbars.js"],
    ["alerts", "Notification Alerts", "platinum-alerts.js"],
    ["titlebars", "Platinum Title Bars", "platinum-title-bars.js"],
    ["corners", "Square Corners", "platinum-square-corners.js"],
    ["details", "Platinum Details", "platinum-details.js"],
    ["rain", "Digital Rain", "digital-rain.js"],
    ["terminal", "Terminal Text", "platinum-terminal-text.js"],
  ];
  const offList = () => lsGet("m3-extensions-off").split(",").filter(Boolean);
  function extensionsManager(from) {
    const atLoad = offList().sort().join(",");
    F().window({
      key: "panel:extensions", title: "Extensions Manager", w: 470, h: 360, minW: 420,
      build(c) {
        c.innerHTML = `<div class="face"><div class="xm"><div class="hd"><span>On</span><span>Name</span><span>File</span></div><div class="acc-list"></div>
          <div class="foot"><span class="acc-note"></span><span class="btn sm rv">Revert</span><span class="btn sm def rs">Restart</span></div></div></div>`;
        const list = c.querySelector(".acc-list"), note = c.querySelector(".acc-note");
        const draw = () => {
          const off = offList();
          list.textContent = "";
          for (const [id, name, file] of EXTENSIONS) {
            const r = document.createElement("div"); r.className = "row";
            r.innerHTML = `<span class="chk${off.includes(id) ? "" : " on"}"><i></i></span><span></span><span class="sub"></span>`;
            r.children[1].textContent = name; r.children[2].textContent = file;
            r.addEventListener("click", () => {
              const o = offList(); const i = o.indexOf(id);
              if (i >= 0) o.splice(i, 1); else o.push(id);
              lsSet("m3-extensions-off", o.join(",")); draw();
            });
            list.appendChild(r);
          }
          const changed = offList().sort().join(",") !== atLoad;
          note.textContent = changed ? "Restart to apply your changes." : `${EXTENSIONS.length - off.length} of ${EXTENSIONS.length} on. Settings are for this browser.`;
        };
        c.querySelector(".rv").addEventListener("click", () => { lsSet("m3-extensions-off", atLoad); draw(); });
        c.querySelector(".rs").addEventListener("click", () => location.reload());
        draw();
        return null;
      },
    }, from);
  }

  // ---- Appearance -------------------------------------------------------------------------------------
  function appearancePanel(from) {
    F().window({
      key: "panel:appearance", title: "Appearance", w: 400, h: 300, minW: 360,
      build(c) {
        c.innerHTML = `<div class="face ap">
          <div class="grp"><span class="gl">Appearance</span>
            <div class="line"><b>Highlight Color:</b><div class="sw"></div></div>
            <div class="line"><b></b><span><span class="sample">Selected text</span></span></div></div>
          <div class="grp"><span class="gl">Fonts</span>
            <div class="line"><b>Large System Font:</b><select class="fld fo"></select></div></div>
          <div class="grp"><span class="gl">Desktop</span>
            <div class="line"><b>Picture:</b><span><span class="btn sm dp">Desktop Pictures…</span></span></div></div>
          <div class="acc-note">Settings are for this browser.</div></div>`;
        const save = (patch) => { const a = { ...appearance(), ...patch }; for (const k of Object.keys(a)) if (!a[k]) delete a[k]; lsSet(APPEAR, Object.keys(a).length ? JSON.stringify(a) : ""); applyAppearance(); draw(); };
        const sw = c.querySelector(".sw"), fo = c.querySelector(".fo");
        for (const [n, v] of FONTS) { const o = document.createElement("option"); o.textContent = n; o.value = v; fo.appendChild(o); }
        fo.addEventListener("pointerdown", (e) => e.stopPropagation());
        fo.addEventListener("change", () => save({ font: fo.value }));
        c.querySelector(".dp").addEventListener("click", () => window.dispatchEvent(new CustomEvent("m3-show-card", { detail: { tag: "platinum-desktop-card" } })));
        const draw = () => {
          const a = appearance();
          sw.textContent = "";
          for (const [n, v] of HILITES) {
            const i = document.createElement("i"); i.title = n; i.style.background = v || "#333399";
            if ((a.hilite || "") === v) i.className = "on";
            i.addEventListener("click", () => save({ hilite: v }));
            sw.appendChild(i);
          }
          fo.value = a.font || "";
        };
        draw();
        return null;
      },
    }, from);
  }

  // ---- Register -----------------------------------------------------------------------------------------
  function setup() {
    const f = F();
    f.addStyle(STYLE);
    f.register({ id: "chooser", name: "Chooser", open: chooser, icon: "mdi:printer", color: "#5a4fb0" });
    f.register({ id: "notepad", name: "Note Pad", open: notePad, icon: "mdi:notebook-outline", color: "#c9a400" });
    f.register({ id: "keycaps", name: "Key Caps", open: keyCaps, icon: "mdi:keyboard", color: "#333399" });
    if (f.panels) {
      for (const p of [
        { id: "appearance", name: "Appearance", icon: "mdi:palette", color: "#c040b8", open: appearancePanel },
        { id: "extensions", name: "Extensions Manager", icon: "mdi:puzzle-outline", color: "#2a8a3a", open: extensionsManager },
      ]) if (!f.panels.some((x) => x.id === p.id)) f.panels.push(p);
      f.panels.sort((a, b) => a.name.localeCompare(b.name));
    }
  }
  if (window.__m3Finder) setup(); else window.addEventListener("m3-finder-ready", setup, { once: true });
})();
