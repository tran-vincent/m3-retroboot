// Retro Stickies card: Mac OS 9 Stickies notes on the dashboard, stored in a
// Home Assistant to-do list (one item per note).
//   type: custom:platinum-stickies-card
//   entity: todo.stickies        (required)
//   height: 520                  (card height in px, optional)
//   font: "'RetroBoot Small', Geneva, Verdana, sans-serif"     (note text, optional)
//   title_font: "'RetroBoot System', Chicago, Geneva, sans-serif" (large titles & buttons, optional)
//   font_size: 13                (note text size in px, optional)
// The notes sit straight on the dashboard desktop, with no window around them,
// like Stickies on Mac OS 9.
// Click a note to edit it, drag it to move it, "New Note" adds one.
// The eye button (top right) hides the notes and shrinks the card to a strip with
// the open-eye button to show them again; each browser remembers it
// (localStorage m3-stickies-hidden).
// A note's first line is the to-do item's name; the rest is its description,
// after a small "[sticky ...]" line holding its color, position and style.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-stickies-card.js?v=N.
// Defines card types: custom:platinum-stickies-card.
// Depends on: A Local To-do list (todo.stickies) holding one item per note.
// Saved settings (localStorage / Home Assistant user data): m3-stickies-hidden.
//
// Code map (in file order):
//   RetroStickiesCard — The Stickies card: draws notes from the to-do list, editing, dragging,
//     New Note.
//
// Debugging:
//   • Note color/position live in the to-do item's description ([sticky …] line).
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (customElements.get("platinum-stickies-card")) return;

  // Colors sampled from Mac OS 9 Stickies.
  const COLORS = {
    yellow: "#ffffa5",
    green: "#d6fed0",
    gray: "#eeeeee",
    purple: "#ccccfb",
    pink: "#f7cecd",
  };
  const COLOR_NAMES = Object.keys(COLORS);
  const META = /^\[sticky([^\]]*)\]\r?\n?/;

  const parse = (item) => {
    const raw = item.description || "";
    const m = raw.match(META);
    const meta = { color: "yellow", x: null, y: null, big: false, id: "" };
    if (m) {
      for (const part of m[1].trim().split(/\s+/)) {
        const [k, v] = part.split("=");
        if (k === "big") meta.big = true;
        else if (k === "color" && COLORS[v]) meta.color = v;
        else if (k === "x" || k === "y") meta[k] = Math.max(0, Math.min(100, parseFloat(v) || 0));
        else if (k === "id") meta.id = v || "";
      }
    }
    return { uid: item.uid, summary: item.summary || "", body: m ? raw.slice(m[0].length) : raw, meta };
  };

  const metaLine = (meta) =>
    `[sticky color=${meta.color}` +
    (meta.x != null ? ` x=${Math.round(meta.x * 10) / 10}` : "") +
    (meta.y != null ? ` y=${Math.round(meta.y * 10) / 10}` : "") +
    (meta.big ? " big" : "") +
    (meta.id ? ` id=${meta.id}` : "") +
    "]";

  const description = (meta, body) => metaLine(meta) + (body ? "\n" + body : "");

  const STYLE = `
    :host {
      display: block;
      /* Keep the notes' own stacking order inside the card, so they float over other cards but
         stay under Finder windows (z-index 4), desktop icons (3) and the menu bar. */
      position: relative; z-index: 2;
      --rs-note-w: clamp(170px, 46%, 340px);
      --rs-font: var(--m3-note-face, 'RetroBoot Small', Geneva, Verdana, sans-serif);
      --rs-title-font: 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif;
      --rs-size: var(--m3-note-size, 13px);
      --rs-lh: var(--m3-note-lh, 1.32);
    }
    .desk {
      position: relative;
      height: var(--rs-height, 520px);
      overflow: hidden;
      font: var(--rs-size)/var(--rs-lh) var(--rs-font);
      font-synthesis: none;
      color: #000000;
      user-select: none;
      -webkit-user-select: none;
    }
    .note {
      position: absolute;
      box-sizing: border-box;
      width: var(--rs-note-w);
      max-height: 72%;
      overflow: hidden;
      padding: 8px 9px 10px;
      border-top: 1px solid #ffffff;
      border-left: 1px solid #ffffff;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      cursor: default;
      touch-action: none;
    }
    .note.dragging { opacity: 0.85; cursor: grabbing; }
    .note .title { white-space: pre-wrap; }
    .note.big .title {
      font: 26px/29px var(--rs-title-font);
      font-weight: 400;
      font-synthesis: none;
      letter-spacing: normal;
      margin: 2px 0 6px;
    }
    .note.editing { max-height: none; z-index: 1000 !important; cursor: auto; user-select: text; }
    .editor textarea {
      display: block;
      box-sizing: border-box;
      width: 100%;
      min-height: 150px;
      resize: vertical;
      border: none;
      outline: none;
      background: transparent;
      font: inherit;
      color: inherit;
      padding: 0;
    }
    .editor .tools {
      display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
      margin-top: 8px; padding-top: 7px;
      border-top: 1px solid rgba(0, 0, 0, 0.25);
      font: var(--m3-large-font, 13px var(--rs-title-font)); line-height: 16px;
    }
    .swatch {
      width: 16px; height: 16px; padding: 0;
      border: 1px solid #000000; border-radius: 0;
      box-shadow: inset 1px 1px 0 #ffffff;
      cursor: pointer;
    }
    .swatch.on { outline: 2px solid #000000; outline-offset: 1px; }
    .tools label { display: inline-flex; align-items: center; gap: 3px; margin-left: 4px; }
    .tools .spacer { flex: 1; }
    .btn, .new, .toggle {
      font: var(--m3-large-font, 13px var(--rs-title-font)); line-height: 16px;
      color: #000000;
      background: #dddddd;
      border: 1px solid #000000;
      border-radius: 3px;
      box-shadow: inset 1px 1px 0 #ffffff, inset -1px -1px 0 #999999;
      padding: 2px 10px;
      cursor: pointer;
    }
    .btn:active, .new:active, .toggle:active { background: #333399; color: #ffffff; box-shadow: none; }
    .btn.default { box-shadow: 0 0 0 2px #dddddd, 0 0 0 3px #000000, inset 1px 1px 0 #ffffff, inset -1px -1px 0 #999999; }
    .new { position: absolute; right: 6px; bottom: 6px; z-index: 999; }
    .toggle {
      position: absolute; right: 6px; top: 6px; z-index: 999;
      width: 24px; height: 22px; padding: 0;
      display: inline-flex; align-items: center; justify-content: center;
      --mdc-icon-size: 16px;
    }
    .toggle ha-icon { width: 16px; height: 16px; display: inline-flex; pointer-events: none; }
    /* Notes hidden: only the Show Notes button remains, on a short strip. */
    .desk.notes-off { height: 34px; }
    .desk.notes-off .toggle { top: 6px; }
    .desk.notes-off .note, .desk.notes-off .new, .desk.notes-off .empty { display: none; }
    .empty {
      position: absolute; inset: 0;
      display: flex; align-items: center; justify-content: center;
      color: rgba(255, 255, 255, 0.85);
      font: var(--m3-large-font, 14px var(--rs-title-font)); line-height: 18px;
      pointer-events: none;
    }
  `;

  // The Stickies card: draws notes from the to-do list, editing, dragging, New Note.
  class RetroStickiesCard extends HTMLElement {
    setConfig(config) {
      if (!config || !config.entity) throw new Error("Set entity: to a to-do list, e.g. todo.stickies");
      this._config = { height: 520, ...config };
      this.style.setProperty("--rs-height", `${parseInt(this._config.height, 10) || 520}px`);
      const setVar = (name, value) => (value ? this.style.setProperty(name, value) : this.style.removeProperty(name));
      setVar("--rs-font", this._config.font);
      setVar("--rs-title-font", this._config.title_font);
      setVar("--rs-size", this._config.font_size ? `${parseFloat(this._config.font_size)}px` : "");
      this._notes = this._notes || [];
      this._order = this._order || [];
      if (this._entity && this._entity !== config.entity) this._unsubscribe();
    }

    set hass(hass) {
      this._hass = hass;
      if (!this.shadowRoot) this._build();
      if (this._entity !== this._config.entity) this._subscribe();
    }

    getCardSize() { return Math.ceil((parseInt(this._config.height, 10) || 520) / 50); }
    getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }

    connectedCallback() { if (this._hass && !this._unsub) this._subscribe(); }
    disconnectedCallback() { this._unsubscribe(); }

    _build() {
      const root = this.attachShadow({ mode: "open" });
      root.innerHTML = `<style>${STYLE}</style><div class="desk"></div>`;
      this._desk = root.querySelector(".desk");
      let off = false;
      try { off = localStorage.getItem("m3-stickies-hidden") === "1"; } catch (e) { /* ignore */ }
      this._desk.classList.toggle("notes-off", off);
    }

    _setHidden(off) {
      if (off && this._editing) { this._editing = null; this._render(); }
      this._desk.classList.toggle("notes-off", off);
      try { localStorage.setItem("m3-stickies-hidden", off ? "1" : "0"); } catch (e) { /* ignore */ }
      const t = this._desk.querySelector(".toggle");
      if (t) this._toggleLook(t, off);
    }

    _toggleLook(b, off) {
      const icon = off ? "mdi:eye-outline" : "mdi:eye-off-outline";
      let ic = b.querySelector("ha-icon");
      if (!ic) { ic = document.createElement("ha-icon"); b.appendChild(ic); }
      ic.setAttribute("icon", icon); ic.icon = icon;
      b.title = off ? "Show Notes" : "Hide Notes";
      b.setAttribute("aria-label", b.title);
    }

    _unsubscribe() {
      if (this._unsub) { this._unsub.then((u) => u && u()).catch(() => {}); }
      this._unsub = null;
      this._entity = null;
    }

    _subscribe() {
      this._unsubscribe();
      const entity = this._config.entity;
      this._entity = entity;
      this._unsub = this._hass.connection
        .subscribeMessage((msg) => this._setItems(msg.items || []), { type: "todo/item/subscribe", entity_id: entity })
        .catch((err) => { this._error = err && err.message ? err.message : String(err); this._render(); });
    }

    _setItems(items) {
      this._error = null;
      this._notes = items.filter((i) => i.status !== "completed").map(parse);
      // Keep the local stacking order; new notes go on top.
      const ids = this._notes.map((n) => n.uid);
      this._order = this._order.filter((u) => ids.includes(u));
      for (const u of ids) if (!this._order.includes(u)) this._order.push(u);
      let openNew = null;
      if (this._pendingEdit) {
        openNew = this._notes.find((x) => x.meta.id === this._pendingEdit) || null;
        if (openNew) { this._pendingEdit = null; this._raise(openNew.uid); }
      }
      this._render();
      if (openNew) {
        const el = this._desk.querySelector(`.note[data-uid="${CSS.escape(openNew.uid)}"]`);
        if (el) this._edit(el, openNew);
      }
    }

    _raise(uid) {
      this._order = this._order.filter((u) => u !== uid).concat(uid);
    }

    _pos(note, index) {
      // Notes without a saved position cascade like freshly opened Stickies.
      const x = note.meta.x != null ? note.meta.x : 3 + ((index * 17) % 48);
      const y = note.meta.y != null ? note.meta.y : 3 + ((index * 11) % 55);
      return { x, y };
    }

    _render() {
      if (!this._desk) return;
      const desk = this._desk;
      const editing = this._editing && desk.querySelector(`.note[data-uid="${CSS.escape(this._editing)}"]`);
      for (const el of [...desk.children]) if (el !== editing) el.remove();

      if (this._error) {
        const e = document.createElement("div");
        e.className = "empty";
        e.textContent = `Stickies: ${this._error}`;
        desk.appendChild(e);
      } else if (!this._notes.length) {
        const e = document.createElement("div");
        e.className = "empty";
        e.textContent = "No notes yet — click New Note";
        desk.appendChild(e);
      }

      this._notes.forEach((note, index) => {
        if (editing && note.uid === this._editing) {
          editing.style.zIndex = 1000;
          return;
        }
        const el = document.createElement("div");
        el.className = "note" + (note.meta.big ? " big" : "");
        el.dataset.uid = note.uid;
        const { x, y } = this._pos(note, index);
        // Keep the whole note on the desk, whatever the card's width.
        el.style.left = `min(${x}%, calc(100% - var(--rs-note-w)))`;
        el.style.top = `min(${y}%, calc(100% - 40px))`;
        el.style.background = COLORS[note.meta.color];
        el.style.zIndex = 1 + this._order.indexOf(note.uid);
        const t = document.createElement("div");
        t.className = "title";
        t.textContent = note.summary;
        el.appendChild(t);
        if (note.body) el.appendChild(document.createTextNode(note.body));
        this._wire(el, note);
        desk.appendChild(el);
      });

      if (!desk.querySelector(".new")) {
        const b = document.createElement("button");
        b.className = "new";
        b.textContent = "New Note";
        b.addEventListener("click", () => this._newNote());
        desk.appendChild(b);
      }
      if (!desk.querySelector(".toggle")) {
        const b = document.createElement("button");
        b.className = "toggle";
        this._toggleLook(b, desk.classList.contains("notes-off"));
        b.addEventListener("click", () => this._setHidden(!desk.classList.contains("notes-off")));
        desk.appendChild(b);
      }
    }

    _wire(el, note) {
      el.addEventListener("pointerdown", (ev) => {
        if (ev.button !== 0 || this._editing) return;
        const desk = this._desk.getBoundingClientRect();
        const start = { x: ev.clientX, y: ev.clientY, left: el.offsetLeft, top: el.offsetTop };
        let moved = false;
        this._raise(note.uid);
        el.style.zIndex = 1 + this._order.indexOf(note.uid);
        el.setPointerCapture(ev.pointerId);
        const move = (e) => {
          const dx = e.clientX - start.x, dy = e.clientY - start.y;
          if (!moved && Math.hypot(dx, dy) < 4) return;
          moved = true;
          el.classList.add("dragging");
          const left = Math.max(0, Math.min(desk.width - el.offsetWidth, start.left + dx));
          const top = Math.max(0, Math.min(desk.height - 24, start.top + dy));
          el.style.left = `${(left / desk.width) * 100}%`;
          el.style.top = `${(top / desk.height) * 100}%`;
        };
        const up = () => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerup", up);
          el.removeEventListener("pointercancel", up);
          el.classList.remove("dragging");
          if (moved) {
            const meta = { ...note.meta, x: parseFloat(el.style.left), y: parseFloat(el.style.top) };
            note.meta = meta;
            this._update(note.uid, note.summary, description(meta, note.body));
          } else {
            this._edit(el, note);
          }
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", up);
        el.addEventListener("pointercancel", up);
      });
    }

    _edit(el, note) {
      this._editing = note.uid;
      this._raise(note.uid);
      let meta = { ...note.meta };
      el.classList.add("editing");
      el.classList.remove("big");
      el.style.zIndex = 1000;
      el.innerHTML = "";
      const box = document.createElement("div");
      box.className = "editor";
      const ta = document.createElement("textarea");
      ta.value = note.summary + (note.body ? "\n" + note.body : "");
      box.appendChild(ta);
      const tools = document.createElement("div");
      tools.className = "tools";
      for (const c of COLOR_NAMES) {
        const s = document.createElement("button");
        s.className = "swatch" + (meta.color === c ? " on" : "");
        s.title = c;
        s.style.background = COLORS[c];
        s.addEventListener("click", () => {
          meta.color = c;
          el.style.background = COLORS[c];
          tools.querySelectorAll(".swatch").forEach((b) => b.classList.toggle("on", b === s));
        });
        tools.appendChild(s);
      }
      const lab = document.createElement("label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = meta.big;
      cb.addEventListener("change", () => { meta.big = cb.checked; });
      lab.append(cb, "Large title");
      tools.appendChild(lab);
      const spacer = document.createElement("span");
      spacer.className = "spacer";
      tools.appendChild(spacer);
      const mk = (label, cls, fn) => {
        const b = document.createElement("button");
        b.className = "btn" + (cls ? " " + cls : "");
        b.textContent = label;
        b.addEventListener("click", fn);
        tools.appendChild(b);
      };
      mk("Delete", "", () => {
        if (!confirm("Delete this note?")) return;
        this._editing = null;
        this._hass.callService("todo", "remove_item", { item: [note.uid] }, { entity_id: this._config.entity });
      });
      mk("Cancel", "", () => { this._editing = null; this._render(); });
      mk("Save", "default", () => {
        const text = ta.value.replace(/\r/g, "");
        const nl = text.indexOf("\n");
        const summary = (nl < 0 ? text : text.slice(0, nl)).trim() || "Untitled";
        const body = nl < 0 ? "" : text.slice(nl + 1).replace(/\s+$/, "");
        this._editing = null;
        note.summary = summary; note.body = body; note.meta = meta;
        this._update(note.uid, summary, description(meta, body));
        this._render();
      });
      box.appendChild(tools);
      el.appendChild(box);
      ta.addEventListener("keydown", (e) => { if (e.key === "Escape") { this._editing = null; this._render(); } });
      setTimeout(() => ta.focus(), 0);
    }

    _update(uid, summary, desc) {
      return this._hass.callService(
        "todo", "update_item",
        { item: uid, rename: summary, description: desc },
        { entity_id: this._config.entity }
      );
    }

    _newNote() {
      if (this._editing) return;
      const n = this._notes.length;
      const id = Math.random().toString(36).slice(2, 8);
      const meta = {
        color: "yellow",
        x: 3 + ((n * 17) % 48),
        y: 3 + ((n * 11) % 55),
        big: false,
        id,
      };
      this._pendingEdit = id;
      this._hass.callService(
        "todo", "add_item",
        { item: "New Note", description: description(meta, "") },
        { entity_id: this._config.entity }
      );
    }

    static getStubConfig(hass) {
      const todo = Object.keys((hass && hass.states) || {}).find((e) => e.startsWith("todo."));
      return { entity: todo || "todo.stickies", height: 520 };
    }
  }

  customElements.define("platinum-stickies-card", RetroStickiesCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "platinum-stickies-card",
    name: "Platinum Stickies",
    description: "Mac OS 9 Stickies notes, stored in a to-do list. Click to edit, drag to move.",
  });
})();
