// Retro Apps: Mac OS 9-style applications that open as Retro Finder windows.
//   Calculator, Alarm Clock, Puzzle, SimpleText, Scrapbook, System Profiler,
//   Network Browser, Sherlock and QuickTime Player — plus the Documents and Trash
//   folders of the Home Assistant HD card. Open them from the HD card's Applications
//   folder or the system (house) menu. Needs the Retro Finder resource.
// SimpleText documents and the alarm are saved per Home Assistant user on the server
// (frontend user data keys m3-simpletext and m3-alarm), so they follow you to every
// device. Deleted documents go to the Trash until Special > Empty Trash.
// Original artwork and code; no Apple logos. To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-apps.js?v=N.
// Depends on: platinum-finder.js (window, register, launch). Documents/alarm use Home Assistant
//     frontend user data.
// Provides (window globals): window.__m3Apps, window.__m3AppsApi, window.__m3TrashCount.
// Uses (from other files): window.__m3Finder.
// Sends events: m3-trash-changed.
// Listens for events: m3-finder-ready.
// Saved settings (localStorage / Home Assistant user data): m3-alarm, m3-qt-player,
//     m3-recent-docs, m3-scrapbook-item, m3-simpletext.
//
// Code map (in file order):
//   loadData — Reads a frontend user-data key from Home Assistant (per user, on the server).
//   saveData — Writes a frontend user-data key to Home Assistant.
//   beep — Plays a short classic alert beep (Web Audio).
//   alertBox — Opens a Mac OS 9 alert window (caution/note icon, message, buttons); returns a
//     promise.
//   calculator — Calculator window (keyboard works while it is the front window).
//   alarmClock — Alarm Clock window and the alarm checker.
//   puzzle — 15-tile sliding Puzzle window.
//   newDoc — Creates a new untitled SimpleText document.
//   noteRecentDoc — Adds a document to Recent Documents (localStorage m3-recent-docs).
//   openDoc — Opens a SimpleText document window (saves as you type).
//   trashDoc — Moves a document to the Trash.
//   putAway — Moves a document from the Trash back to Documents.
//   documentsFolder — Documents folder window (icon view of SimpleText documents).
//   trashFolder — Trash folder window.
//   emptyTrash — Special > Empty Trash: asks, then deletes trashed documents for good.
//   scrapItems — Builds the Scrapbook item list (album art, documents, desktop pictures).
//   scrapbook — Scrapbook window.
//   health — Fetches System health for System Profiler.
//   profiler — Home Assistant System Profiler window.
//   listInto — Fills a list-view element with rows (used by Network Browser and Sherlock).
//   openUrl — Opens a device/config link (http(s) only) — Home Assistant pages in place, others
//     in a new tab.
//   networkBrowser — Network Browser window.
//   sherlock — Sherlock 2 window (find entities/rooms, search the web).
//   quicktime — QuickTime Player window (now-playing remote for a media player).
//   loadReady — Waits for Home Assistant user data before opening document windows.
//   setup — Registers every app with the Finder once it is ready.
//
// Debugging:
//   • window.__m3Apps / window.__m3AppsApi; SimpleText docs are in frontend user data key
//     m3-simpletext.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Apps) return;
  window.__m3Apps = true;

  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  const F = () => window.__m3Finder;
  const H = () => F().hass();
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const icon = (name, color) => { const i = document.createElement("ha-icon"); i.setAttribute("icon", name); i.icon = name; if (color) i.style.color = color; return i; };
  const navigate = (path) => { history.pushState(null, "", path); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); };
  const dbl = () => { let last = 0, k0 = null; return (k) => { const n = Date.now(); const y = k === k0 && n - last < 450; last = y ? 0 : n; k0 = k; return y; }; };

  // Saved per user on the server (frontend user data), with a local copy as fallback.
  async function loadData(key, def) {
    try { const r = await H().callWS({ type: "frontend/get_user_data", key }); if (r && r.value != null) return r.value; } catch (e) { /* fall back */ }
    try { const v = JSON.parse(localStorage.getItem(key)); if (v != null) return v; } catch (e) { /* ignore */ }
    return def;
  }
  // Writes a frontend user-data key to Home Assistant.
  function saveData(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
    try { H().callWS({ type: "frontend/set_user_data", key, value }).catch(() => {}); } catch (e) { /* ignore */ }
  }

  // Plays a short classic alert beep (Web Audio).
  function beep(n = 1) {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      for (let i = 0; i < n; i++) {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.35;
        o.type = "square"; o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(660, t + 0.09);
        g.gain.value = 0.05; o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.18);
      }
      setTimeout(() => ac.close(), n * 400 + 300);
    } catch (e) { /* no sound */ }
  }

  const STYLE = `
    .btn { display: inline-flex; align-items: center; justify-content: center; min-width: 58px; height: 20px; padding: 0 10px; box-sizing: border-box;
      font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; color: #000; background: #ddd; border: 1px solid #000; border-radius: 4px; box-shadow: inset 1px 1px 0 #fff, inset -1px -1px 0 #999; cursor: pointer; white-space: nowrap; }
    .btn:active, .btn.down { background: var(--m3-menubar-highlight, #333399); color: #fff; box-shadow: none; }
    .btn.def { box-shadow: 0 0 0 2px #ddd, 0 0 0 3px #000, inset 1px 1px 0 #fff, inset -1px -1px 0 #999; }
    .btn.sm { min-width: 0; height: 18px; padding: 0 8px; }
    .fld { font: var(--m3-text-font, 13px ${SMALL}); line-height: 16px; padding: 2px 4px; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff; background: #fff; outline: none; color: #000; }
    .fld:focus { box-shadow: 0 0 0 2px #9999ff; }
    .strip { flex: none; display: flex; align-items: center; gap: 6px; padding: 4px 6px; background: #dddddd; border: 1px solid #000; border-bottom: 0; }
    .strip .info { margin-left: auto; color: #333; }
    /* alerts */
    .alertf { display: flex; flex-direction: column; gap: 14px; }
    .arow { display: flex; gap: 14px; align-items: flex-start; }
    .aic { flex: none; width: 32px; height: 32px; }
    .atx b { display: block; font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; font-weight: 400; margin-bottom: 6px; }
    .atx p { margin: 0; }
    .abtns { display: flex; justify-content: flex-end; gap: 14px; margin-top: auto; padding: 0 4px 4px; }
    /* calculator */
    .calc { flex: 1; background: #dddddd; padding: 8px; display: flex; flex-direction: column; gap: 8px; }
    .calc .lcd { height: 26px; box-sizing: border-box; padding: 0 6px; background: #fff; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff;
      font: 18px/24px ${FONT}; text-align: right; overflow: hidden; white-space: nowrap; }
    .calc .keys { display: grid; grid-template-columns: repeat(4, 1fr); grid-auto-rows: 28px; gap: 6px; }
    .calc .k { display: flex; align-items: center; justify-content: center; background: #eee; border: 1px solid #000; border-radius: 3px;
      box-shadow: inset 1px 1px 0 #fff, inset -1px -1px 0 #999, 1px 1px 0 #888; font: var(--m3-large-font, 15px ${FONT}); line-height: 16px; cursor: pointer; }
    .calc .k.op { background: #ccccff; }
    .calc .k:active, .calc .k.down { background: var(--m3-menubar-highlight, #333399); color: #fff; box-shadow: none; }
    .calc .k.tall { grid-row: span 2; } .calc .k.wide { grid-column: span 2; }
    /* alarm clock */
    .ac { flex: 1; background: #dddddd; padding: 6px 8px; display: flex; flex-direction: column; gap: 6px; }
    .ac .top { display: flex; align-items: center; gap: 8px; }
    .ac .tm { flex: 1; height: 24px; box-sizing: border-box; padding: 0 8px; background: #fff; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff;
      font: 16px/22px ${FONT}; white-space: nowrap; overflow: hidden; display: flex; align-items: center; gap: 6px; }
    .ac .tm ha-icon { --mdc-icon-size: 14px; width: 14px; height: 14px; display: inline-flex; color: #c0392b; }
    .ac .lever { width: 16px; height: 24px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
    .ac .lever::after { content: ""; border: 5px solid transparent; border-top: 7px solid #000; margin-top: 6px; }
    .ac.open .lever::after { border-top: 0; border-bottom: 7px solid #000; margin: 0 0 6px; }
    .ac .panel { display: none; flex-direction: column; gap: 6px; border-top: 1px solid #888; box-shadow: 0 -1px 0 #fff inset; padding-top: 6px; }
    .ac.open .panel { display: flex; }
    .ac .tabs { display: flex; gap: 4px; }
    .ac .tabs span { width: 30px; height: 24px; display: flex; align-items: center; justify-content: center; border: 1px solid #000; border-radius: 3px; background: #eee;
      box-shadow: inset 1px 1px 0 #fff, inset -1px -1px 0 #999; cursor: pointer; --mdc-icon-size: 16px; }
    .ac .tabs span.on { background: #aaa; box-shadow: inset 1px 1px 0 #777, inset -1px -1px 0 #ddd; }
    .ac .row2 { display: flex; align-items: center; gap: 8px; min-height: 24px; }
    /* puzzle */
    .pz { flex: 1; background: #dddddd; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 10px; }
    .pz .board { position: relative; width: 162px; height: 162px; background: #777; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff; }
    .pz .tile { position: absolute; width: 40px; height: 40px; box-sizing: border-box; display: flex; align-items: center; justify-content: center;
      background: #ccccff; border: 1px solid #000; box-shadow: inset 1px 1px 0 #fff, inset -1px -1px 0 #6666cc; font: 16px/16px ${FONT}; cursor: pointer;
      transition: transform 0.08s steps(3); }
    .pz .msg { min-height: 16px; }
    /* SimpleText */
    .st-well { flex: 1; min-height: 0; border: 1px solid #000; display: flex; flex-direction: column; background: #fff; }
    .st-ta { flex: 1; min-width: 0; border: 0; outline: none; resize: none; padding: 6px 8px; font: var(--m3-doc-font, 13px ${SMALL}); line-height: var(--m3-doc-lh, 17px); color: #000; background: #fff;
      scrollbar-width: thin; user-select: text; -webkit-user-select: text; cursor: text; }
    /* Scrapbook */
    .sb { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #dddddd; padding: 6px; gap: 6px; }
    .sb .pic { flex: 1; min-height: 0; background: #fff; border: 1px solid #000; box-shadow: -1px -1px 0 #888, 1px 1px 0 #fff; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .sb .pic img { max-width: calc(100% - 16px); max-height: calc(100% - 16px); object-fit: contain; image-rendering: auto; }
    .sb .meta { display: grid; grid-template-columns: auto auto 1fr; gap: 2px 14px; }
    .sb .meta b { font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; font-weight: 400; }
    .sb .track { position: relative; height: 15px; border: 1px solid #000; background: #eee; }
    .sb .track .a { position: absolute; top: 0; width: 15px; height: 15px; display: flex; align-items: center; justify-content: center; cursor: pointer; background: #ddd; }
    .sb .track .a.l { left: 0; border-right: 1px solid #000; } .sb .track .a.r { right: 0; border-left: 1px solid #000; }
    .sb .track .a::after { content: ""; border: 4px solid transparent; }
    .sb .track .a.l::after { border-right: 5px solid #555; margin-left: -4px; } .sb .track .a.r::after { border-left: 5px solid #555; margin-right: -4px; }
    .sb .track .th { position: absolute; top: 0; width: 15px; height: 15px; box-sizing: border-box; background: #ccccff; border: 1px solid #000; border-top: 0; border-bottom: 0;
      box-shadow: inset 1px 1px 0 #fff, inset -1px -1px 0 #6666cc; }
    /* profiler / lists */
    .tabsbar { flex: none; display: flex; gap: 2px; padding: 6px 8px 0; background: #dddddd; }
    .tabsbar span { padding: 2px 12px; border: 1px solid #000; border-bottom: 0; border-radius: 5px 5px 0 0; background: #ccc; box-shadow: inset 1px 1px 0 #eee; font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; cursor: pointer; }
    .tabsbar span.on { background: #eee; position: relative; top: 1px; }
    .sp { flex: 1; min-height: 0; overflow: auto; background: #fff; border: 1px solid #000; margin: 0 8px 8px; padding: 6px 8px; scrollbar-width: thin; }
    .sp .sec { display: flex; align-items: center; gap: 6px; margin: 6px 0 4px; font: var(--m3-large-font, 13px ${FONT}); line-height: 16px; cursor: pointer; }
    .sp .sec i { width: 9px; height: 9px; flex: none; background: var(--disc-d) center / 9px 9px no-repeat; }
    .sp .sec.shut i { background-image: var(--disc-r); }
    .sp .kv { margin: 0 0 6px 22px; }
    .sp .sec.shut + .kv { display: none; }
    .facew { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #dddddd; }
    .find { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 8px; }
    .find .fld { flex: 1; min-width: 120px; }
    .sites { padding: 0 10px 8px; display: flex; flex-direction: column; gap: 6px; }
    /* QuickTime-style player (original look) */
    .w.qt { background: linear-gradient(#ececec, #bdbdbd 60%, #a9a9a9) !important; }
    .qtf { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 6px; padding: 4px 6px 6px; }
    .qtf select { font: var(--m3-text-font, 13px ${SMALL}); line-height: 16px; }
    .qtf .scr { flex: 1; min-height: 80px; background: #000; border: 1px solid #000; box-shadow: 0 0 0 1px #888; display: flex; align-items: center; justify-content: center; overflow: hidden; position: relative; }
    .qtf .scr img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .qtf .scr .none { color: #8fd; font: var(--m3-text-font, 13px ${SMALL}); line-height: 16px; text-align: center; opacity: 0.8; }
    .qtf .lcd { height: 40px; box-sizing: border-box; padding: 3px 8px; border-radius: 8px; border: 1px solid #555; background: linear-gradient(#dfe8d2, #c4d1b4);
      box-shadow: inset 1px 1px 2px rgba(0,0,0,.35); display: flex; flex-direction: column; justify-content: center; overflow: hidden; }
    .qtf .lcd div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .qtf .lcd .t1 { font: var(--m3-large-font, 13px ${FONT}); line-height: 15px; }
    .qtf .lcd .bar { height: 4px; background: rgba(0,0,0,.15); margin-top: 3px; } .qtf .lcd .bar i { display: block; height: 100%; background: #333; width: 0; }
    .qtf .ctl { display: flex; align-items: center; gap: 8px; }
    .qtf .rb { width: 28px; height: 28px; border-radius: 50%; border: 1px solid #444; background: radial-gradient(circle at 40% 30%, #fff, #c8c8c8 55%, #8d8d8d);
      display: flex; align-items: center; justify-content: center; cursor: pointer; --mdc-icon-size: 18px; box-shadow: 0 1px 0 rgba(255,255,255,.7); }
    .qtf .rb.big { width: 34px; height: 34px; --mdc-icon-size: 22px; }
    .qtf .rb:active { background: radial-gradient(circle at 50% 60%, #eee, #9a9a9a); }
    .qtf .vol { flex: 1; }
  `;

  // ---- Small dialogs --------------------------------------------------------------------------
  const CAUTION = `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><path d='M16 2 L31 29 H1 Z' fill='#ffd400' stroke='#000' stroke-width='1.5' stroke-linejoin='round'/><rect x='14.3' y='10' width='3.4' height='11' fill='#000'/><rect x='14.3' y='23' width='3.4' height='3.4' fill='#000'/></svg>`;
  const NOTE = `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><path d='M4 3 H22 L28 9 V29 H4 Z' fill='#ccccff' stroke='#000'/><path d='M22 3 V9 H28' fill='#fff' stroke='#000'/><rect x='14' y='11' width='4' height='10' fill='#000'/><rect x='14' y='23' width='4' height='4' fill='#000'/></svg>`;
  let alertN = 0;
  // Opens a Mac OS 9 alert window (caution/note icon, message, buttons); returns a promise.
  function alertBox({ title, text, ic = CAUTION, buttons = [{ label: "OK", def: true }], field }) {
    const key = `alert:${++alertN}`;
    F().window({
      key, title: "", w: 380, h: field ? 170 : 150, noSize: true,
      build(c) {
        c.innerHTML = `<div class="face alertf"><div class="arow"><div class="aic">${ic}</div><div class="atx"><b></b><p></p>${field ? '<input class="fld" style="width:100%;box-sizing:border-box;margin-top:6px">' : ""}</div></div><div class="abtns"></div></div>`;
        c.querySelector(".atx b").textContent = title || "";
        c.querySelector(".atx p").textContent = text || "";
        const inp = c.querySelector("input");
        if (inp) { inp.value = field; setTimeout(() => { inp.focus(); inp.select(); }, 250); }
        const box = c.querySelector(".abtns");
        const press = (b) => { F().close(key); if (b.go) b.go(inp ? inp.value : undefined); };
        for (const b of buttons) {
          const el = document.createElement("span");
          el.className = "btn" + (b.def ? " def" : ""); el.textContent = b.label;
          el.addEventListener("click", () => press(b));
          box.appendChild(el);
        }
        if (inp) inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); press(buttons.find((b) => b.def) || buttons[0]); } if (e.key === "Escape") F().close(key); });
        return null;
      },
    });
  }

  // ---- Calculator ------------------------------------------------------------------------------
  function calculator(from) {
    F().window({
      key: "app:calculator", title: "Calculator", w: 186, h: 252, minW: 170, noSize: true,
      build(c, win) {
        c.innerHTML = `<div class="calc"><div class="lcd">0</div><div class="keys"></div></div>`;
        const lcd = c.querySelector(".lcd"), keys = c.querySelector(".keys");
        let acc = null, op = null, cur = "0", fresh = true;
        const fmt = (n) => { if (!isFinite(n)) return "Error"; let s = String(+n.toPrecision(12)); if (s.length > 14) s = n.toExponential(6); return s; };
        const compute = () => { const b = parseFloat(cur); const r = op === "+" ? acc + b : op === "-" ? acc - b : op === "*" ? acc * b : b === 0 ? NaN : acc / b; cur = fmt(r); acc = parseFloat(cur); };
        const press = (k) => {
          if (/^[0-9.]$/.test(k)) {
            if (cur === "Error") cur = "0";
            if (fresh) { cur = k === "." ? "0." : k; fresh = false; }
            else if (k === "." && cur.includes(".")) return;
            else if (cur.replace(/[-.]/g, "").length < 14) cur = cur === "0" && k !== "." ? k : cur + k;
          } else if ("+-*/".includes(k)) {
            if (op !== null && !fresh) compute(); else if (op === null) acc = parseFloat(cur);
            op = k; fresh = true;
          } else if (k === "=") { if (op !== null) { compute(); op = null; fresh = true; } }
          else if (k === "C") { acc = null; op = null; cur = "0"; fresh = true; }
          else if (k === "E") { cur = "0"; fresh = true; }
          lcd.textContent = cur;
        };
        const LAYOUT = [["C", "op"], ["E", "op"], ["=", "op"], ["*", "op"], ["7"], ["8"], ["9"], ["/", "op"], ["4"], ["5"], ["6"], ["-", "op"], ["1"], ["2"], ["3"], ["+", "op tall"], ["0", "wide"], ["."]];
        const els = {};
        for (const [k, cls] of LAYOUT) {
          const el = document.createElement("div");
          el.className = "k " + (cls || ""); el.textContent = k === "*" ? "×" : k === "/" ? "÷" : k;
          el.addEventListener("click", () => press(k));
          keys.appendChild(el); els[k] = el;
        }
        const onKey = (e) => {
          if (F().frontKey() !== win.key || e.metaKey || e.ctrlKey) return;
          const t = e.composedPath()[0]; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || "")) return;
          let k = e.key; if (k === "Enter") k = "="; if (k === "Escape" || k === "Clear") k = "C"; if (k === "Backspace" || k === "Delete") k = "E"; if (k === "x" || k === "X") k = "*";
          if (!els[k]) return;
          e.preventDefault(); press(k); els[k].classList.add("down"); setTimeout(() => els[k].classList.remove("down"), 90);
        };
        window.addEventListener("keydown", onKey);
        win.spec.onClose = () => window.removeEventListener("keydown", onKey);
        return null;
      },
    }, from);
  }

  // ---- Alarm Clock ------------------------------------------------------------------------------
  let alarm = { time: "07:00", on: false, fired: "" };
  loadReady(() => loadData("m3-alarm", alarm).then((v) => { alarm = Object.assign({ time: "07:00", on: false, fired: "" }, v); }));
  setInterval(() => {
    if (!alarm.on) return;
    const n = new Date(), hm = `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
    const tag = `${n.toDateString()} ${alarm.time}`;
    if (hm === alarm.time && alarm.fired !== tag) {
      alarm.fired = tag; saveData("m3-alarm", alarm); beep(3);
      if (window.__m3Finder) alertBox({ title: "Alarm Clock", text: `It's ${n.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}. Your alarm went off.`, ic: NOTE });
    }
  }, 5000);
  // Alarm Clock window and the alarm checker.
  function alarmClock(from) {
    F().window({
      key: "app:alarm", title: "Alarm Clock", w: 250, h: 64, minW: 230, noSize: true,
      build(c, win) {
        c.innerHTML = `<div class="ac"><div class="top"><div class="tm"><span class="t"></span><span class="bell"></span></div><div class="lever" title="Show settings"></div></div>
          <div class="panel"><div class="tabs"><span data-t="time"></span><span data-t="date"></span><span data-t="alarm"></span></div><div class="row2"></div></div></div>`;
        const ac = c.querySelector(".ac"), t = c.querySelector(".t"), bell = c.querySelector(".bell"), row = c.querySelector(".row2");
        const IC = { time: "mdi:clock-outline", date: "mdi:calendar", alarm: "mdi:alarm" };
        let tab = "alarm";
        c.querySelectorAll(".tabs span").forEach((s) => { s.appendChild(icon(IC[s.dataset.t])); s.addEventListener("click", () => { tab = s.dataset.t; drawPanel(); }); });
        c.querySelector(".lever").addEventListener("click", () => { ac.classList.toggle("open"); win.el.style.height = ac.classList.contains("open") ? "132px" : "64px"; });
        const drawPanel = () => {
          c.querySelectorAll(".tabs span").forEach((s) => s.classList.toggle("on", s.dataset.t === tab));
          row.textContent = "";
          if (tab === "time") row.textContent = `Time zone: ${(H() && H().config.time_zone) || ""}`;
          else if (tab === "date") row.textContent = new Date().toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
          else {
            row.innerHTML = `<input type="time" class="fld" style="width:96px"><span class="chk${alarm.on ? " on" : ""}"><i></i>Alarm on</span>`;
            const inp = row.querySelector("input"); inp.value = alarm.time;
            inp.addEventListener("change", () => { if (inp.value) { alarm.time = inp.value; alarm.fired = ""; saveData("m3-alarm", alarm); } });
            row.querySelector(".chk").addEventListener("click", (e) => { alarm.on = !alarm.on; alarm.fired = ""; e.currentTarget.classList.toggle("on", alarm.on); saveData("m3-alarm", alarm); });
          }
        };
        drawPanel();
        return () => {
          t.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
          bell.textContent = ""; if (alarm.on) { bell.appendChild(icon("mdi:bell")); bell.title = `Alarm at ${alarm.time}`; }
        };
      },
    }, from);
  }

  // ---- Puzzle (sliding numbers) -----------------------------------------------------------------
  function puzzle(from) {
    F().window({
      key: "app:puzzle", title: "Puzzle", w: 200, h: 250, minW: 190, noSize: true,
      build(c) {
        c.innerHTML = `<div class="pz"><div class="board"></div><div class="msg"></div><span class="btn sm sh">Shuffle</span></div>`;
        const board = c.querySelector(".board"), msg = c.querySelector(".msg");
        let cells = [...Array(15)].map((_, i) => i + 1).concat(0), moves = 0;
        const tiles = {};
        for (let n = 1; n <= 15; n++) {
          const el = document.createElement("div"); el.className = "tile"; el.textContent = n;
          el.addEventListener("click", () => move(cells.indexOf(n), true));
          board.appendChild(el); tiles[n] = el;
        }
        const draw = () => cells.forEach((n, i) => { if (n) tiles[n].style.transform = `translate(${1 + (i % 4) * 40}px, ${1 + Math.floor(i / 4) * 40}px)`; });
        const adj = (a, b) => (Math.abs(a - b) === 1 && Math.floor(a / 4) === Math.floor(b / 4)) || Math.abs(a - b) === 4;
        const move = (i, user) => {
          const z = cells.indexOf(0);
          if (!adj(i, z)) return false;
          [cells[i], cells[z]] = [cells[z], cells[i]];
          if (user) {
            moves++; draw();
            if (cells.every((n, k) => n === (k === 15 ? 0 : k + 1))) { msg.textContent = `Solved in ${moves} moves!`; beep(2); }
            else msg.textContent = `${moves} move${moves === 1 ? "" : "s"}`;
          }
          return true;
        };
        const shuffle = () => {
          let prev = -1;
          for (let k = 0; k < 400; k++) {
            const z = cells.indexOf(0);
            const opts = [z - 1, z + 1, z - 4, z + 4].filter((i) => i >= 0 && i < 16 && adj(i, z) && i !== prev);
            const pick = opts[Math.floor(Math.random() * opts.length)];
            move(pick, false); prev = z;
          }
          moves = 0; msg.textContent = "Put the tiles in order."; draw();
        };
        c.querySelector(".sh").addEventListener("click", shuffle);
        shuffle();
        return null;
      },
    }, from);
  }

  // ---- SimpleText, Documents and Trash ----------------------------------------------------------
  let docs = [];
  let docsLoaded = false;
  let saveT = null;
  const saveDocs = (now) => { clearTimeout(saveT); const go = () => saveData("m3-simpletext", { docs }); if (now) go(); else saveT = setTimeout(go, 800); };
  const trashed = () => docs.filter((d) => d.trash);
  const trashEvent = () => { window.__m3TrashCount = trashed().length; window.dispatchEvent(new CustomEvent("m3-trash-changed", { detail: { count: window.__m3TrashCount } })); };
  loadReady(() => loadData("m3-simpletext", { docs: [] }).then((v) => { docs = (v && v.docs) || []; docsLoaded = true; trashEvent(); }));
  const docInfo = (d) => ({
    title: d.name, os9: DOC_ART, icon: "mdi:file-document-outline",
    rows: () => [["Kind:", "SimpleText document"], ["Size:", `${(d.text || "").length} characters`], ["Where:", d.trash ? "Trash" : "Home Assistant HD: Documents"], ["Modified:", new Date(d.mod).toLocaleString()]],
  });
  // Creates a new untitled SimpleText document.
  function newDoc(from) {
    const used = new Set(docs.map((d) => d.name));
    let name = "untitled", n = 2;
    while (used.has(name)) name = `untitled ${n++}`;
    const d = { id: Date.now().toString(36), name, text: "", mod: Date.now(), trash: false };
    docs.push(d); saveDocs(true); openDoc(d, from);
  }
  // Recent Documents (Apple menu): the last 10 SimpleText documents opened, per browser.
  const RECENT_DOCS = "m3-recent-docs";
  const recentIds = () => { try { return JSON.parse(localStorage.getItem(RECENT_DOCS)) || []; } catch (e) { return []; } };
  // Adds a document to Recent Documents (localStorage m3-recent-docs).
  function noteRecentDoc(d) {
    const ids = [d.id, ...recentIds().filter((x) => x !== d.id)].slice(0, 10);
    try { localStorage.setItem(RECENT_DOCS, JSON.stringify(ids)); } catch (e) { /* ignore */ }
  }
  const recentDocs = () => recentIds().map((id) => docs.find((x) => x.id === id && !x.trash)).filter(Boolean)
    .map((d) => ({ name: d.name, open: () => openDoc(d) }));
  // Opens a SimpleText document window (saves as you type).
  function openDoc(d, from) {
    if (d.trash) { alertBox({ title: "Items in the Trash can't be opened.", text: "Put it away first (double-click it in the Trash)." }); return; }
    noteRecentDoc(d);
    F().window({
      key: `doc:${d.id}`, title: d.name, os9: DOC_ART, w: 460, h: 340,
      onClose: () => saveDocs(true),
      build(c, win) {
        c.innerHTML = `<div class="strip"><span class="btn sm new">New</span><span class="btn sm ren">Rename…</span><span class="btn sm del">Move To Trash</span><span class="info"></span></div>
          <div class="st-well"><div class="main"><textarea class="st-ta" spellcheck="false"></textarea><div class="vbar"></div></div><div class="hbar"></div></div>`;
        const ta = c.querySelector("textarea"), info = c.querySelector(".info");
        ta.value = d.text || "";
        const count = () => { info.textContent = `${ta.value.length} characters`; };
        ta.addEventListener("input", () => { d.text = ta.value; d.mod = Date.now(); count(); saveDocs(); });
        ta.addEventListener("pointerdown", (e) => e.stopPropagation());
        c.querySelector(".new").addEventListener("click", () => newDoc());
        c.querySelector(".ren").addEventListener("click", () => alertBox({
          title: "Rename document", text: "New name:", ic: NOTE, field: d.name,
          buttons: [{ label: "Cancel" }, { label: "Rename", def: true, go: (v) => { v = (v || "").trim(); if (v) { d.name = v.slice(0, 60); d.mod = Date.now(); saveDocs(true); win.el.querySelector(".tt").textContent = d.name; } } }],
        }));
        c.querySelector(".del").addEventListener("click", () => trashDoc(d));
        count();
        setTimeout(() => ta.focus(), 250);
        return null;
      },
    }, from);
  }
  // Moves a document to the Trash.
  function trashDoc(d) { d.trash = true; d.mod = Date.now(); F().close(`doc:${d.id}`); saveDocs(true); trashEvent(); }
  // Moves a document from the Trash back to Documents.
  function putAway(d) { d.trash = false; saveDocs(true); trashEvent(); }
  // Documents folder window (icon view of SimpleText documents).
  function documentsFolder(from) {
    F().iconWindow({
      key: "documents", title: "Documents", os9: 24,
      items: () => docs.filter((d) => !d.trash).map((d) => ({ id: `doc:${d.id}`, name: d.name, os9: DOC_ART, icon: "mdi:file-document-outline", open: (r) => openDoc(d, r), trash: () => trashDoc(d), info: docInfo(d) })),
      note: () => (docsLoaded && !docs.some((d) => !d.trash) ? " — open SimpleText to write one" : ""),
    }, from);
  }
  // Trash folder window.
  function trashFolder(from) {
    F().iconWindow({
      key: "trash", title: "Trash", os9: 7,
      items: () => trashed().map((d) => ({ id: `doc:${d.id}`, name: d.name, os9: DOC_ART, icon: "mdi:file-document-outline", open: () => putAway(d), info: docInfo(d) })),
      note: () => (trashed().length ? " — double-click an item to put it away" : ""),
    }, from);
  }
  // Special > Empty Trash: asks, then deletes trashed documents for good.
  function emptyTrash() {
    const n = trashed().length;
    alertBox({
      title: `The Trash contains ${n} item${n === 1 ? "" : "s"}. Are you sure you want to permanently remove ${n === 1 ? "it" : "them"}?`,
      text: "This can't be undone.",
      buttons: [{ label: "Cancel" }, { label: "OK", def: true, go: () => { docs = docs.filter((d) => !d.trash); saveDocs(true); trashEvent(); } }],
    });
  }

  // ---- Scrapbook ------------------------------------------------------------------------------------
  const PICS = [
    ["3d-capsule", "Capsule"], ["3d-tub", "Tub"], ["3d-ufo-1", "UFO 1"], ["convergency-convergence-1", "Convergence 1"], ["convergency-convergence-4", "Convergence 4"],
    ["convergency-convergence-10", "Convergence 10"], ["convergency-convergence-11", "Convergence 11"], ["ensemble-blueberry-oxygen", "Blueberry Oxygen"],
    ["ensemble-blueberry-union", "Blueberry Union"], ["ensemble-grape-gravity", "Grape Gravity"], ["ensemble-grape-mission", "Grape Mission"],
    ["ensemble-lime-horizon", "Lime Horizon"], ["ensemble-lime-sharp", "Lime Sharp"], ["ensemble-quantum-foam", "Quantum Foam"],
    ["ensemble-strawberry-baby", "Strawberry Baby"], ["ensemble-strawberry-parabola", "Strawberry Parabola"], ["ensemble-tangerine-fusion", "Tangerine Fusion"],
    ["ensemble-tangerine-melt", "Tangerine Melt"], ["photo-bottles", "Bottles"], ["photo-golden-poppy", "Golden Poppy"], ["photo-mac-os-background", "Mac OS Background"], ["photo-shutters", "Shutters"],
  ];
  // Builds the Scrapbook item list (album art, documents, desktop pictures).
  function scrapItems() {
    const h = H(), out = [];
    for (const [k, st] of Object.entries(h.states)) {
      if (!k.startsWith("media_player.") || !st.attributes.entity_picture || !["playing", "paused"].includes(st.state)) continue;
      out.push({ src: st.attributes.entity_picture, name: [st.attributes.media_title, st.attributes.media_artist].filter(Boolean).join(" — ") || st.attributes.friendly_name, type: "PICT (Now Playing)" });
    }
    for (const d of docs.filter((x) => !x.trash && x.text)) out.push({ text: d.text, name: d.name, type: "TEXT" });
    for (const [slug, name] of PICS) out.push({ src: `/local/wallpapers/${slug}.jpg`, name, type: "PICT" });
    return out;
  }
  // Scrapbook window.
  function scrapbook(from) {
    F().window({
      key: "app:scrapbook", title: "Scrapbook", w: 420, h: 360,
      build(c, win) {
        c.innerHTML = `<div class="sb"><div class="pic"></div><div class="meta"><span><b>Item:</b> <span class="n"></span></span><span><b>Type:</b> <span class="ty"></span></span><span><b>Size:</b> <span class="sz"></span></span><span class="nm" style="grid-column:1/-1"></span></div>
          <div class="track"><span class="a l"></span><span class="th"></span><span class="a r"></span></div></div>`;
        const pic = c.querySelector(".pic"), th = c.querySelector(".th");
        let idx = parseInt(localStorage.getItem("m3-scrapbook-item") || "0", 10) || 0, sig = "";
        const show = (force) => {
          const items = scrapItems();
          idx = Math.max(0, Math.min(items.length - 1, idx));
          const it = items[idx];
          const s2 = `${idx}|${items.length}|${it && (it.src || it.name)}`;
          if (s2 === sig && !force) return;
          sig = s2;
          try { localStorage.setItem("m3-scrapbook-item", String(idx)); } catch (e) { /* ignore */ }
          c.querySelector(".n").textContent = `${idx + 1} of ${items.length}`;
          c.querySelector(".ty").textContent = it ? it.type : "";
          c.querySelector(".nm").textContent = it ? it.name : "";
          const sz = c.querySelector(".sz");
          pic.textContent = "";
          if (it && it.src) {
            const img = new Image(); img.src = it.src; img.alt = it.name;
            img.onload = () => { sz.textContent = `${img.naturalWidth} × ${img.naturalHeight} pixels`; };
            img.onerror = () => { pic.textContent = "Picture not found."; sz.textContent = "—"; };
            sz.textContent = "…"; pic.appendChild(img);
          } else if (it) {
            const p = document.createElement("div"); p.style.cssText = `padding:10px;font: var(--m3-text-font, 13px ${SMALL}); line-height: 17px;white-space:pre-wrap;overflow:auto;max-height:100%;align-self:stretch;width:100%`;
            p.textContent = it.text; pic.appendChild(p); sz.textContent = `${it.text.length} characters`;
          }
          const tw = th.parentElement.clientWidth - 45;
          th.style.left = `${15 + Math.round(items.length > 1 ? (idx / (items.length - 1)) * tw : 0)}px`;
        };
        const step = (d) => { idx += d; show(true); };
        c.querySelector(".a.l").addEventListener("click", () => step(-1));
        c.querySelector(".a.r").addEventListener("click", () => step(1));
        const onKey = (e) => { if (F().frontKey() !== win.key) return; if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); } if (e.key === "ArrowRight") { e.preventDefault(); step(1); } };
        window.addEventListener("keydown", onKey);
        win.spec.onClose = () => window.removeEventListener("keydown", onKey);
        return () => show(false);
      },
    }, from);
  }

  // ---- System Profiler ------------------------------------------------------------------------------
  let healthP = null;
  // Fetches System health for System Profiler.
  function health() {
    if (healthP) return healthP;
    healthP = new Promise((resolve) => {
      let unsub = null, done = false, data = {};
      const finish = () => { if (done) return; done = true; if (unsub) unsub.then((u) => u && u()).catch(() => {}); resolve(data); };
      try {
        unsub = H().connection.subscribeMessage((msg) => {
          if (msg.type === "initial") data = msg.data || {};
          else if (msg.type === "update" && msg.success && data[msg.domain]) data[msg.domain].info[msg.key] = msg.data;
          else if (msg.type === "finish") finish();
        }, { type: "system_health/info" });
        unsub.catch(() => finish());
      } catch (e) { finish(); }
      setTimeout(finish, 8000);
    });
    return healthP;
  }
  const disc = (d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9' shape-rendering='crispEdges'>${d}</svg>`)}")`;
  const DISC_D = disc("<path d='M0 2h9v1H0zM1 3h7v1H1zM2 4h5v1H2zM3 5h3v1H3zM4 6h1v1H4z'/>");
  const DISC_R = disc("<path d='M2 0h1v9H2zM3 1h1v7H3zM4 2h1v5H4zM5 3h1v3H5zM6 4h1v1H6z'/>");
  // Home Assistant System Profiler window.
  function profiler(from) {
    F().window({
      key: "app:profiler", title: "System Profiler", w: 480, h: 440,
      build(c) {
        c.innerHTML = `<div class="facew"><div class="tabsbar"><span data-t="sys" class="on">System Profile</span><span data-t="dev">Devices and Volumes</span></div><div class="sp">Gathering information…</div></div>`;
        const sp = c.querySelector(".sp");
        sp.style.setProperty("--disc-d", DISC_D); sp.style.setProperty("--disc-r", DISC_R);
        let tab = "sys", hd = null;
        const st = (id) => { const s = H().states[id]; return s && !["unavailable", "unknown"].includes(s.state) ? s : null; };
        const num = (id, unit) => { const s = st(id); return s ? `${s.state} ${unit != null ? unit : s.attributes.unit_of_measurement || ""}`.trim() : "—"; };
        const sections = () => {
          const h = H(), ha = (hd && hd.homeassistant && hd.homeassistant.info) || {}, sup = (hd && hd.hassio && hd.hassio.info) || {};
          if (tab === "sys") return [
            ["Software overview", [["Home Assistant:", h.config.version], ["Installation:", ha.installation_type || "—"], ["Operating system:", [ha.os_name, ha.os_version].filter(Boolean).join(" ") || sup.host_os || "—"],
              ["Supervisor:", sup.supervisor_version || "—"], ["Python:", ha.python_version || "—"], ["Time zone:", h.config.time_zone]]],
            ["Hardware overview", [["Machine:", sup.board || "—"], ["Architecture:", ha.arch || "—"], ["Processor use:", num("sensor.system_monitor_processor_use")],
              ["Processor temperature:", num("sensor.system_monitor_processor_temperature")], ["Memory in use:", `${num("sensor.system_monitor_memory_use")} (${num("sensor.system_monitor_memory_usage")})`]]],
            ["Network overview", [["Address:", location.host], ["Internal URL:", h.config.internal_url || "—"], ["External URL:", h.config.external_url || "—"], ["Location:", h.config.location_name || "—"]]],
            ["Production information", [["Up since:", st("sensor.system_monitor_uptime") ? new Date(st("sensor.system_monitor_uptime").state).toLocaleString() : "—"], ["Updates waiting:", String(Object.keys(h.states).filter((k) => k.startsWith("update.") && h.states[k].state === "on").length)]]],
          ];
          const dom = {};
          Object.keys(h.states).forEach((k) => { const d = k.split(".")[0]; dom[d] = (dom[d] || 0) + 1; });
          return [
            ["Devices", [["Devices:", String(Object.keys(h.devices || {}).length)], ["Entities:", String(Object.keys(h.states).length)], ["Areas:", String(Object.keys(h.areas || {}).length)]]],
            ["Entities by kind", Object.entries(dom).sort((a, b) => b[1] - a[1]).map(([d, n]) => [`${d.replace(/_/g, " ")}:`, String(n)])],
            ["Volumes", [["Home Assistant HD:", `${num("sensor.system_monitor_disk_free")} available`], ["Used:", `${num("sensor.system_monitor_disk_use")} (${num("sensor.system_monitor_disk_usage")})`],
              ["Disk size:", sup.disk_total != null ? `${sup.disk_total} GB` : "—"]]],
          ];
        };
        const shut = new Set();
        let sig = "";
        const draw = () => {
          const secs = sections(), s2 = JSON.stringify([tab, [...shut], secs]);
          if (s2 === sig) return; sig = s2;
          sp.textContent = "";
          for (const [title, rows] of secs) {
            const hdr = document.createElement("div"); hdr.className = "sec" + (shut.has(title) ? " shut" : ""); hdr.innerHTML = "<i></i>";
            hdr.append(title); hdr.addEventListener("click", () => { shut.has(title) ? shut.delete(title) : shut.add(title); draw(); });
            const kv = document.createElement("div"); kv.className = "kv";
            rows.forEach(([k, v]) => { const b = document.createElement("b"); b.textContent = k; const s = document.createElement("span"); s.textContent = v; kv.append(b, s); });
            sp.append(hdr, kv);
          }
        };
        c.querySelectorAll(".tabsbar span").forEach((s) => s.addEventListener("click", () => { tab = s.dataset.t; c.querySelectorAll(".tabsbar span").forEach((x) => x.classList.toggle("on", x === s)); draw(); }));
        health().then((d) => { hd = d; draw(); });
        return () => { if (hd) draw(); };
      },
    }, from);
  }

  // ---- List helper (Network Browser, Sherlock) -------------------------------------------------------
  const COLS = "minmax(150px,1.6fr) minmax(90px,1fr)";
  // Fills a list-view element with rows (used by Network Browser and Sherlock).
  function listInto(pane, groups, st) {
    // groups: [{ name, rows: [{ id, name, sub, icon, color, open(), select() }] }]; st: { closed:Set, sel, isDbl, redraw }
    pane.textContent = "";
    const mk = (lvl, name, sub, iconEl, disc, open, selected) => {
      const r = document.createElement("div"); r.className = "row" + (open ? " open" : "") + (selected ? " sel" : "");
      r.style.setProperty("--cols", COLS);
      r.innerHTML = `<div style="--lvl:${lvl}"><span class="${disc ? "disc" : "nodisc"}"></span></div><div class="st"></div>`;
      r.firstElementChild.appendChild(iconEl);
      const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = name; r.firstElementChild.appendChild(nm);
      r.querySelector(".st").textContent = sub || ""; pane.appendChild(r); return r;
    };
    for (const g of groups) {
      const gi = document.createElement("span"); gi.className = "gi";
      if (F().os9ok()) gi.style.backgroundImage = `url("/local/os9-icons/${g.os9 || 24}.png?v=1")`;
      const open = !st.closed.has(g.name);
      const gr = mk(0, g.name, `${g.rows.length} item${g.rows.length === 1 ? "" : "s"}`, gi, true, open, false);
      const tog = () => { open ? st.closed.add(g.name) : st.closed.delete(g.name); st.redraw(true); };
      gr.querySelector(".disc").addEventListener("click", (e) => { e.stopPropagation(); tog(); });
      gr.addEventListener("click", () => { if (st.isDbl(`g:${g.name}`)) tog(); });
      if (!open) continue;
      for (const it of g.rows) {
        const r = mk(1, it.name, it.sub, icon(it.icon || "mdi:circle-small", it.color || "#333366"), false, false, st.sel === it.id);
        r.title = it.title || it.id;
        r.addEventListener("click", () => { if (st.isDbl(it.id)) { if (it.open) it.open(); return; } st.sel = it.id; if (it.select) it.select(); st.redraw(true); });
      }
    }
  }
  const listShell = (extra = "") => `${extra}<div class="well"><div class="cols" style="--cols:${COLS}"><div class="sorted">Name</div><div>Kind / State</div></div>
    <div class="main"><div class="pane"></div><div class="vbar"></div></div><div class="hbar"></div></div>`;

  // ---- Network Browser --------------------------------------------------------------------------------
  function openUrl(u) {
    if (u.startsWith("homeassistant://")) navigate("/" + u.slice("homeassistant://".length));
    // Only ordinary web links: a device could otherwise supply a javascript: link.
    else if (/^https?:\/\//i.test(u)) window.open(u, "_blank", "noopener");
  }
  // Network Browser window.
  function networkBrowser(from) {
    F().window({
      key: "app:network", title: "Network Browser", os9: 81, w: 470, h: 360,
      build(c, win) {
        c.innerHTML = listShell(`<div class="strip" style="border:0;border-bottom:1px solid #000">Neighborhoods on ${esc(location.hostname)} — double-click to connect</div>`);
        c.firstElementChild.style.cssText = "flex:none;display:flex;padding:4px 8px;background:#ddd";
        const pane = c.querySelector(".pane");
        const st = { closed: new Set(["Internet Services"]), sel: null, isDbl: dbl(), redraw: (f) => { if (f) sig = ""; draw(); } };
        let sig = "";
        const draw = () => {
          const h = H(), apps = [], lan = [], web = new Map(), trk = [];
          for (const d of Object.values(h.devices || {})) {
            const u = d.configuration_url, name = d.name_by_user || d.name || "Device";
            if (!u) continue;
            if (u.startsWith("homeassistant://")) apps.push({ id: d.id, name, sub: u.includes("/app/") ? "App" : "Home Assistant page", icon: "mdi:puzzle", color: "#2d6fd0", open: () => openUrl(u), title: u });
            else if (/^https?:\/\/(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|[^/]*\.local\b)/.test(u)) lan.push({ id: d.id, name, sub: new URL(u).host, icon: "mdi:lan", color: "#2a8a3a", open: () => openUrl(u), title: u });
            else { try { const host = new URL(u).host; const e = web.get(host) || { id: host, name: host, n: 0, icon: "mdi:web", color: "#5a4fb0", open: () => openUrl(u), title: u }; e.n++; web.set(host, e); } catch (e) { /* skip */ } }
          }
          for (const k of Object.keys(h.states).filter((x) => x.startsWith("device_tracker."))) {
            const s = h.states[k];
            trk.push({ id: k, name: s.attributes.friendly_name || k, sub: s.state, icon: "mdi:cellphone-wireless", color: "#c0392b", open: () => F().getInfo({ type: "entity", id: k }), select: () => F().select({ type: "entity", id: k, win: win.key }) });
          }
          const groups = [
            { name: `Home Assistant (${location.hostname})`, os9: 84, rows: apps.sort((a, b) => a.name.localeCompare(b.name)) },
            { name: "Local Network", os9: 83, rows: lan },
            { name: "Device Trackers", os9: 81, rows: trk },
            { name: "Internet Services", os9: 15, rows: [...web.values()].map((e) => ({ ...e, sub: `${e.n} device${e.n === 1 ? "" : "s"}` })) },
          ].filter((g) => g.rows.length);
          const s2 = JSON.stringify([groups.map((g) => [g.name, g.rows.map((r) => [r.id, r.sub])]), [...st.closed], st.sel]);
          if (s2 === sig) return; sig = s2;
          listInto(pane, groups, st);
        };
        return draw;
      },
    }, from);
  }

  // ---- Sherlock (find) ------------------------------------------------------------------------------
  const SITES = [
    ["Home Assistant Docs", (q) => `https://www.google.com/search?q=${encodeURIComponent("site:home-assistant.io " + q)}`],
    ["Home Assistant Community", (q) => `https://community.home-assistant.io/search?q=${encodeURIComponent(q)}`],
    ["Wikipedia", (q) => `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`],
  ];
  // Sherlock 2 window (find entities/rooms, search the web).
  function sherlock(from) {
    F().window({
      key: "app:sherlock", title: "Sherlock 2", os9: 12, w: 480, h: 380,
      build(c, win) {
        c.innerHTML = `<div class="facew"><div class="tabsbar"><span data-t="file" class="on">Find File</span><span data-t="web">Search Internet</span></div>
          <div class="find"><span>Find items whose name contains</span><input class="fld q" placeholder="living room, light.kitchen…"><span class="btn def go">Find</span></div>
          <div class="sites" style="display:none"></div><div class="res" style="flex:1;min-height:0;display:flex;flex-direction:column;margin:0 8px 8px"></div></div>`;
        const q = c.querySelector(".q"), res = c.querySelector(".res"), sites = c.querySelector(".sites");
        res.innerHTML = listShell(); res.firstElementChild.style.flex = "1";
        const pane = res.querySelector(".pane");
        const picks = new Set([0]);
        SITES.forEach(([name], i) => {
          const s = document.createElement("span"); s.className = "chk" + (picks.has(i) ? " on" : ""); s.innerHTML = "<i></i>"; s.append(name);
          s.addEventListener("click", () => { picks.has(i) ? picks.delete(i) : picks.add(i); s.classList.toggle("on", picks.has(i)); });
          sites.appendChild(s);
        });
        let tab = "file", last = "";
        const st = { closed: new Set(), sel: null, isDbl: dbl(), redraw: () => run(true) };
        const run = (again) => {
          const term = q.value.trim().toLowerCase();
          if (tab === "web") { if (term && !again) for (const i of picks) window.open(SITES[i][1](q.value.trim()), "_blank", "noopener"); return; }
          if (!term) { pane.textContent = ""; return; }
          last = term;
          const h = H(), byKind = {};
          let n = 0;
          for (const [id, s] of Object.entries(h.states)) {
            const name = s.attributes.friendly_name || id;
            if (!name.toLowerCase().includes(term) && !id.includes(term)) continue;
            if (++n > 200) break;
            const d = id.split(".")[0], kind = d.replace(/_/g, " ");
            (byKind[kind] = byKind[kind] || []).push({ id, name, sub: s.state, icon: s.attributes.icon || "mdi:file-outline", title: id,
              open: () => F().getInfo({ type: "entity", id }), select: () => F().select({ type: "entity", id, win: win.key }) });
          }
          for (const a of Object.values(h.areas || {})) if (a.name.toLowerCase().includes(term)) (byKind.rooms = byKind.rooms || []).push({ id: `area:${a.area_id}`, name: a.name, sub: "folder", icon: "mdi:folder", color: "#7a6fd0", open: () => F().open({ kind: "area", id: a.area_id }) });
          const groups = Object.entries(byKind).sort().map(([k, rows]) => ({ name: k[0].toUpperCase() + k.slice(1), rows: rows.sort((a, b) => a.name.localeCompare(b.name)) }));
          listInto(pane, groups, st);
          if (!groups.length) pane.innerHTML = `<div style="padding:10px">No items found.</div>`;
        };
        c.querySelector(".go").addEventListener("click", () => run());
        q.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); run(); } });
        q.addEventListener("pointerdown", (e) => e.stopPropagation());
        c.querySelectorAll(".tabsbar span").forEach((s) => s.addEventListener("click", () => {
          tab = s.dataset.t; c.querySelectorAll(".tabsbar span").forEach((x) => x.classList.toggle("on", x === s));
          sites.style.display = tab === "web" ? "" : "none"; res.style.display = tab === "web" ? "none" : "flex";
          c.querySelector(".find span").textContent = tab === "web" ? "Search the Internet for" : "Find items whose name contains";
          c.querySelector(".go").textContent = tab === "web" ? "Search" : "Find";
        }));
        setTimeout(() => q.focus(), 250);
        return null;
      },
    }, from);
  }

  // ---- QuickTime Player (now playing on a Home Assistant speaker) --------------------------------------
  function quicktime(from) {
    F().window({
      key: "app:quicktime", title: "QuickTime Player", w: 360, h: 380, minW: 300, cls: "qt",
      build(c) {
        c.innerHTML = `<div class="qtf"><select class="fld"></select><div class="scr"></div><div class="lcd"><div class="t1"></div><div class="t2"></div><div class="bar"><i></i></div></div>
          <div class="ctl"><span class="rb prev"></span><span class="rb big play"></span><span class="rb next"></span><span style="--mdc-icon-size:16px" class="vi"></span><div class="slider vol"><div class="tr"></div><div class="th"></div></div></div></div>`;
        const sel = c.querySelector("select"), scr = c.querySelector(".scr"), bar = c.querySelector(".bar i");
        c.querySelector(".prev").appendChild(icon("mdi:skip-previous")); c.querySelector(".next").appendChild(icon("mdi:skip-next"));
        const playI = icon("mdi:play"); c.querySelector(".play").appendChild(playI); c.querySelector(".vi").appendChild(icon("mdi:volume-high", "#333"));
        sel.addEventListener("pointerdown", (e) => e.stopPropagation());
        let ent = localStorage.getItem("m3-qt-player") || "";
        sel.addEventListener("change", () => { ent = sel.value; try { localStorage.setItem("m3-qt-player", ent); } catch (e) { /* ignore */ } sig = ""; draw(); });
        const call = (svc, data = {}) => ent && H().callService("media_player", svc, { entity_id: ent, ...data });
        c.querySelector(".prev").addEventListener("click", () => call("media_previous_track"));
        c.querySelector(".next").addEventListener("click", () => call("media_next_track"));
        c.querySelector(".play").addEventListener("click", () => call("media_play_pause"));
        const vol = c.querySelector(".vol"), vth = vol.querySelector(".th");
        vol.addEventListener("pointerdown", (e) => {
          e.stopPropagation(); vol.setPointerCapture(e.pointerId);
          const at = (x) => { const r = vol.getBoundingClientRect(); return Math.min(1, Math.max(0, (x - r.left) / r.width)); };
          const mv = (ev) => { vth.style.left = `${Math.round(at(ev.clientX) * 100)}%`; };
          const up = (ev) => { call("volume_set", { volume_level: Math.round(at(ev.clientX) * 100) / 100 }); vol.removeEventListener("pointermove", mv); vol.removeEventListener("pointerup", up); };
          mv(e); vol.addEventListener("pointermove", mv); vol.addEventListener("pointerup", up);
        });
        let sig = "", listSig = "";
        const draw = () => {
          const h = H();
          const ids = Object.keys(h.states).filter((k) => k.startsWith("media_player.") && h.states[k].state !== "unavailable").sort((a, b) => (h.states[a].attributes.friendly_name || a).localeCompare(h.states[b].attributes.friendly_name || b));
          if (!ent || !h.states[ent]) ent = ids.find((k) => h.states[k].state === "playing") || ids.find((k) => !["off", "standby", "idle"].includes(h.states[k].state)) || ids[0] || "";
          const ls = ids.join("|") + ent;
          if (ls !== listSig) {
            listSig = ls; sel.textContent = "";
            for (const k of ids) { const o = document.createElement("option"); o.value = k; o.textContent = `${h.states[k].attributes.friendly_name || k} (${k.split(".")[1]})`; sel.appendChild(o); }
            sel.value = ent;
          }
          const s = h.states[ent];
          if (!s) return;
          const a = s.attributes;
          const s2 = [ent, s.state, a.entity_picture, a.media_title, a.media_artist, a.volume_level].join("|");
          if (a.media_duration && a.media_position != null) {
            const pos = a.media_position + (s.state === "playing" && a.media_position_updated_at ? (Date.now() - new Date(a.media_position_updated_at)) / 1000 : 0);
            bar.style.width = `${Math.min(100, (pos / a.media_duration) * 100)}%`;
          } else bar.style.width = "0";
          if (s2 === sig) return; sig = s2;
          scr.textContent = "";
          if (a.entity_picture) { const img = new Image(); img.src = a.entity_picture; scr.appendChild(img); }
          else { const n = document.createElement("div"); n.className = "none"; n.textContent = s.state === "off" ? "Turned off" : "No picture"; scr.appendChild(n); }
          c.querySelector(".t1").textContent = a.media_title || a.friendly_name || ent;
          c.querySelector(".t2").textContent = [a.media_artist, a.media_album_name].filter(Boolean).join(" — ") || s.state;
          const ic = s.state === "playing" ? "mdi:pause" : "mdi:play"; playI.setAttribute("icon", ic); playI.icon = ic;
          vth.style.left = `${Math.round((a.volume_level || 0) * 100)}%`;
        };
        return draw;
      },
    }, from);
  }

  // The SimpleText icon, drawn here as 16x16 pixel art (no image file); used as the app's
  // icon in the Apple menu, Applications folder, Recent Applications and its window.
  const SIMPLETEXT_ART = (() => {
    const rows = [
      ".......#........", "......#w#.......", ".....#www#...##.", "....#ww#ww#.#pb#",
      "...#ww#wwww#pbd#", "..#ww#wwww#pbd#.", ".#ww#wwww#pbd#..", "#ww#ww#w#pbd#w#.",
      ".#www#ww#td#www#", "..#wwwww###www#.", "...#wwwwwwwww#..", "....#wwwwwww#...",
      ".....#wwwww#....", "......#www#.....", ".......#w#......", "........#.......",
    ];
    const pal = { "#": "#000000", w: "#eeeeee", p: "#926896", b: "#9999f8", d: "#333363", t: "#f7cea0" };
    let r = "";
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        let n = 1; while (x + n < row.length && row[x + n] === row[x]) n++;
        if (pal[row[x]]) r += `<rect x='${x}' y='${y}' width='${n}' height='1' fill='${pal[row[x]]}'/>`;
        x += n;
      }
    });
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'>${r}</svg>`)}")`;
  })();

  // SimpleText document icon, 32x32 pixel art copied from Mac OS 9 (0 black, 1 #eee, 2 #ccc, "." clear).
  const DOC_ART = (() => {
    const pal = ["#000000", "#eeeeee", "#cccccc"];
    const rows = [
      "...0000000000000000000..........",
      "...01111111111111111100.........",
      "...011111111111111111020........",
      "...0111111111111111110220.......",
      "...01111111111111111102220......",
      "...011111111111111111022220.....",
      "...0111111111111111110000000....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111000100010001001001110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111000100001000010001110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111001000000010001001110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0111111111111111111111110....",
      "...0000000000000000000000000....",
    ];
    let r = "";
    rows.forEach((row, y) => { for (let x = 0; x < row.length;) { let n = 1; while (x + n < row.length && row[x + n] === row[x]) n++; if (row[x] !== ".") r += `<rect x='${x}' y='${y}' width='${n}' height='1' fill='${pal[+row[x]]}'/>`; x += n; } });
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' shape-rendering='crispEdges'>${r}</svg>`)}")`;
  })();

  // ---- Register with the Finder -------------------------------------------------------------------------
  function loadReady(fn) {
    const go = () => { if (H()) fn(); else setTimeout(go, 500); };
    if (window.__m3Finder) go(); else window.addEventListener("m3-finder-ready", go, { once: true });
  }
  // Registers every app with the Finder once it is ready.
  function setup() {
    const f = F();
    f.addStyle(STYLE);
    const reg = (id, name, open, ic, color, os9) => f.register({ id, name, open, icon: ic, color, os9 });
    reg("alarm", "Alarm Clock", alarmClock, "mdi:alarm", "#c0392b");
    reg("calculator", "Calculator", calculator, "mdi:calculator-variant", "#555555", "app-calculator");
    reg("network", "Network Browser", networkBrowser, "mdi:lan", "#2a8a3a", "app-network");
    reg("puzzle", "Puzzle", puzzle, "mdi:puzzle", "#2a8a3a");
    reg("quicktime", "QuickTime Player", quicktime, "mdi:play-circle", "#2d6fd0", "app-quicktime");
    reg("scrapbook", "Scrapbook", scrapbook, "mdi:image-album", "#d07a2b", "app-scrapbook");
    reg("sherlock", "Sherlock 2", sherlock, "mdi:magnify", "#8a5a2b", "app-sherlock");
    reg("simpletext", "SimpleText", (r) => { const d = docs.filter((x) => !x.trash).sort((a, b) => b.mod - a.mod)[0]; if (d && !d.text) openDoc(d, r); else newDoc(r); }, "mdi:file-document-edit", "#333399", SIMPLETEXT_ART);
    reg("profiler", "System Profiler", profiler, "mdi:information-outline", "#2d6fd0", "app-profiler");
    // Shared with other files (platinum-accessories.js uses the alert box and beep).
    window.__m3AppsApi = { alertBox, beep, CAUTION, NOTE, recentDocs };
    f.folders.documents = documentsFolder;
    f.folders.trash = trashFolder;
    f.menu["Empty Trash…"] = { can: () => trashed().length > 0, go: emptyTrash };
  }
  if (window.__m3Finder) setup(); else window.addEventListener("m3-finder-ready", setup, { once: true });
})();
