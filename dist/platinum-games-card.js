// Retro Games: two cards.
//   type: custom:platinum-games-card     A Launcher-style window in Stickies green with
//                                     the games; click one to play it.
//   type: custom:platinum-console-card   A retro computer whose screen plays the game.
//                                     Hidden until a game is launched; Quit hides it.
// Games (original designs, played with a click/tap or Space): Sky Hopper (tap to
// flap between pillars), Cave Copter (hold to rise through a cave) and Dino Dash
// (tap to jump the cacti). Best scores are kept per browser (localStorage
// m3-game-best-<id>). The window frames come from the "M3 title bars" resource.
// To undo: remove both cards from the dashboard and delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-games-card.js?v=N.
// Defines card types: custom:platinum-games-card, custom:platinum-console-card.
// Depends on: Nothing (title bars resource adds the window chrome).
// Provides (window globals): window.__m3Game, window.__m3RetroGames.
// Uses (from other files): window.__m3TitleBarsApply.
// Saved settings (localStorage / Home Assistant user data): m3-game-best-, m3-game-changed.
//
// Code map (in file order):
//   sprite — Turns a pixel-art string into an image for the game canvas.
//   iconURL — Draws a Launcher icon as a data URL.
//   RetroGamesCard — The Games launcher card.
//   RetroConsoleCard — The retro computer card that runs the chosen game.
//
// Debugging:
//   • window.__m3Game holds the running game; best scores are localStorage m3-game-best-*.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3RetroGames) return;
  window.__m3RetroGames = true;

  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  const CHANGED = "m3-game-changed";
  const state = (window.__m3Game = window.__m3Game || { id: null });
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const best = (id) => parseInt(lsGet("m3-game-best-" + id, "0"), 10) || 0;
  const rand = (a, b) => a + Math.random() * (b - a);

  // ---- Pixel art -------------------------------------------------------------
  const PAL = {
    K: "#111111", W: "#ffffff", R: "#e0402f", r: "#a8281d", Y: "#ffd23f", O: "#f5821f",
    G: "#3f9b4b", g: "#2b6e35", L: "#8fd18a", B: "#2d6fd0", b: "#1d4a96", S: "#c9c9c9", s: "#8a8a8a",
    C: "#7fd3ff", P: "#c46bd6", T: "#7a5a3a",
  };
  const ART = {
    birdA: [
      "....KKKK....",
      "..KKRRRRKK..",
      ".KRRRRRWWK..",
      "KYYRRRRWKWK.",
      "KYYYRRRRRROO",
      "KRYYRRRRROOK",
      ".KRRRRRRRKK.",
      "..KKKKKKK...",
    ],
    birdB: [
      "....KKKK....",
      "..KKRRRRKK..",
      ".KRRRRRWWK..",
      "KRRRRRRWKWK.",
      "KRRRRRRRRROO",
      "KYYYRRRRROOK",
      ".KYYRRRRRKK.",
      "..KKKKKKK...",
    ],
    copterA: [
      "KKKKKKKKKKKKKKKK..",
      "........K.........",
      "....BBBBBBBB......",
      "...BBCCCBBBBB.....",
      "KKBBBCCCBBBBBBBBBK",
      "...BBBBBBBBBB....K",
      "....bbbbbbbb......",
      "....K......K......",
      "..KKKKKKKKKKKK....",
    ],
    copterB: [
      "....KKKKKKKKKK....",
      "........K.........",
      "....BBBBBBBB......",
      "...BBCCCBBBBB.....",
      "KKBBBCCCBBBBBBBBBK",
      "...BBBBBBBBBB....K",
      "....bbbbbbbb......",
      "....K......K......",
      "..KKKKKKKKKKKK....",
    ],
    dinoA: [
      "........GGGGG.",
      ".......GGWKGGG",
      ".......GGGGGGG",
      ".......GGGG...",
      "G.....GGGGGGG.",
      "GG...GGGGG....",
      "GGGGGGGGGG.G..",
      ".GGGGGGGGGG...",
      "..GGGGGGGG....",
      "...GGLLGG.....",
      "....GG..GG....",
      "....G....G....",
    ],
    dinoB: [
      "........GGGGG.",
      ".......GGWKGGG",
      ".......GGGGGGG",
      ".......GGGG...",
      "G.....GGGGGGG.",
      "GG...GGGGG....",
      "GGGGGGGGGG.G..",
      ".GGGGGGGGGG...",
      "..GGGGGGGG....",
      "...GGLLGG.....",
      "....GG...GG...",
      "...GG.........",
    ],
    cactus: [
      "...gg...",
      "...gg..g",
      "g..gg..g",
      "g..gg..g",
      "gg.gg.gg",
      ".gggggg.",
      "...gg...",
      "...gg...",
      "...gg...",
      "...gg...",
    ],
    reptA: [
      "PP..........",
      ".PPP........",
      "..PPPPPPPPKY",
      "...PPPPPP...",
      "....PP......",
    ],
    reptB: [
      "............",
      "............",
      "..PPPPPPPPKY",
      "...PPPPPP...",
      "..PPP.......",
    ],
  };
  const spriteCache = {};
  // Turns a pixel-art string into an image for the game canvas.
  function sprite(name, P = 1) {
    const key = name + P;
    if (spriteCache[key]) return spriteCache[key];
    const rows = ART[name], w = Math.max(...rows.map((r) => r.length));
    const c = document.createElement("canvas");
    c.width = w * P; c.height = rows.length * P;
    const g = c.getContext("2d");
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(x * P, y * P, P, P); } }));
    return (spriteCache[key] = c);
  }
  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  // ---- Games (320 x 240 screen) --------------------------------------------------
  const W = 320, H = 240;
  const GAMES = {
    hopper: {
      name: "Sky Hopper", icon: "mdi:bird", hint: "Tap or click to flap",
      init(s) { s.y = 110; s.vy = 0; s.pillars = []; s.next = 60; s.speed = 1.7; s.ground = 0; s.clouds = [[40, 40], [170, 70], [270, 30]]; },
      press(s) { s.vy = -4.4; },
      step(s, dt) {
        s.vy = Math.min(7, s.vy + 0.26 * dt); s.y += s.vy * dt;
        s.speed = Math.min(2.6, 1.7 + s.score * 0.03);
        s.ground = (s.ground + s.speed * dt) % 16;
        if ((s.next -= s.speed * dt) <= 0) { s.next = 150; const gap = Math.max(74, 92 - s.score); s.pillars.push({ x: W, top: rand(30, H - 30 - 24 - gap), gap, scored: false }); }
        const bird = { x: 60, y: s.y - 5, w: 20, h: 11 };
        for (const p of s.pillars) {
          p.x -= s.speed * dt;
          if (!p.scored && p.x + 30 < 60) { p.scored = true; s.score++; }
          if (hit(bird, { x: p.x, y: 0, w: 30, h: p.top }) || hit(bird, { x: p.x, y: p.top + p.gap, w: 30, h: H })) return false;
        }
        s.pillars = s.pillars.filter((p) => p.x > -40);
        for (const c of s.clouds) { c[0] -= 0.3 * dt; if (c[0] < -50) c[0] = W + 20; }
        return s.y > -20 && s.y < H - 24 - 7;
      },
      draw(g, s) {
        const sky = g.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, "#7ec8f2"); sky.addColorStop(1, "#d8f0ff");
        g.fillStyle = sky; g.fillRect(0, 0, W, H);
        g.fillStyle = "#ffffff";
        for (const [x, y] of s.clouds) { g.fillRect(x, y, 34, 8); g.fillRect(x + 6, y - 5, 18, 6); }
        g.fillStyle = "#9ed39a"; g.fillRect(0, H - 52, W, 28);
        for (const p of s.pillars) {
          for (const [y0, y1] of [[0, p.top], [p.top + p.gap, H - 24]]) {
            g.fillStyle = "#bfb7a6"; g.fillRect(p.x, y0, 30, y1 - y0);
            g.fillStyle = "#8f8676";
            for (let y = y0 + 6; y < y1; y += 12) g.fillRect(p.x, y, 30, 1);
            g.fillRect(p.x + 28, y0, 2, y1 - y0);
            g.fillStyle = "#d9d2c3"; g.fillRect(p.x + 2, y0, 3, y1 - y0);
          }
          g.fillStyle = "#8f8676"; g.fillRect(p.x - 3, p.top - 6, 36, 6); g.fillRect(p.x - 3, p.top + p.gap, 36, 6);
        }
        g.fillStyle = "#d8b56a"; g.fillRect(0, H - 24, W, 24);
        g.fillStyle = "#b8924a";
        for (let x = -s.ground; x < W; x += 16) g.fillRect(x, H - 24, 8, 3);
        g.save(); g.translate(70, s.y + 4); g.rotate(Math.max(-0.5, Math.min(1.1, s.vy * 0.09)));
        g.drawImage(sprite(s.vy < 0 && (s.t % 12) < 6 ? "birdB" : "birdA", 2), -12, -8); g.restore();
      },
    },
    copter: {
      name: "Cave Copter", icon: "mdi:helicopter", hint: "Hold to rise, let go to fall",
      hold: true,
      init(s) {
        s.y = 110; s.vy = 0; s.dist = 0; s.speed = 2; s.cols = []; s.blocks = []; s.smoke = [];
        s.top = 30; s.gapH = 150;
        for (let x = 0; x <= W + 10; x += 10) s.cols.push({ x, top: 30, bot: 30 + 150 });
        s.nextBlock = 200;
      },
      step(s, dt) {
        s.vy += (s.holding ? -0.27 : 0.22) * dt; s.vy = Math.max(-3.2, Math.min(3.6, s.vy)); s.y += s.vy * dt;
        s.speed = Math.min(4, 2 + s.dist / 2500); s.dist += s.speed * dt; s.score = Math.floor(s.dist / 10);
        for (const c of s.cols) c.x -= s.speed * dt;
        while (s.cols.length && s.cols[0].x < -10) s.cols.shift();
        while (s.cols[s.cols.length - 1].x < W + 10) {
          const last = s.cols[s.cols.length - 1];
          s.gapH = Math.max(96, 150 - s.dist / 120);
          s.top = Math.max(8, Math.min(H - 8 - s.gapH, s.top + rand(-9, 9)));
          s.cols.push({ x: last.x + 10, top: s.top, bot: s.top + s.gapH });
        }
        if ((s.nextBlock -= s.speed * dt) <= 0) {
          s.nextBlock = rand(160, 260);
          const c = s.cols[s.cols.length - 1];
          s.blocks.push({ x: W, y: rand(c.top + 10, c.bot - 50), w: 12, h: 40 });
        }
        for (const b of s.blocks) b.x -= s.speed * dt;
        s.blocks = s.blocks.filter((b) => b.x > -20);
        if (s.t % 3 < 1) s.smoke.push({ x: 48, y: s.y + 6, a: 1 });
        for (const p of s.smoke) { p.x -= s.speed * dt; p.a -= 0.03 * dt; }
        s.smoke = s.smoke.filter((p) => p.a > 0);
        const me = { x: 52, y: s.y - 3, w: 32, h: 13 };
        for (const c of s.cols) if (c.x + 10 > me.x && c.x < me.x + me.w && (me.y < c.top || me.y + me.h > c.bot)) return false;
        for (const b of s.blocks) if (hit(me, b)) return false;
        return true;
      },
      draw(g, s) {
        g.fillStyle = "#101820"; g.fillRect(0, 0, W, H);
        g.fillStyle = "#3e8e41";
        for (const c of s.cols) { g.fillRect(Math.floor(c.x), 0, 11, c.top); g.fillRect(Math.floor(c.x), c.bot, 11, H - c.bot); }
        g.fillStyle = "#5fb862";
        for (const c of s.cols) { g.fillRect(Math.floor(c.x), c.top - 2, 11, 2); g.fillRect(Math.floor(c.x), c.bot, 11, 2); }
        g.fillStyle = "#3e8e41"; for (const b of s.blocks) g.fillRect(b.x, b.y, b.w, b.h);
        for (const p of s.smoke) { g.fillStyle = `rgba(200,200,200,${p.a * 0.6})`; g.fillRect(p.x, p.y, 4, 4); }
        g.drawImage(sprite(s.t % 4 < 2 ? "copterA" : "copterB", 2), 50, Math.round(s.y) - 8);
      },
    },
    dino: {
      name: "Dino Dash", icon: "mdi:google-downasaur", hint: "Tap or click to jump",
      init(s) { s.y = 0; s.vy = 0; s.obs = []; s.next = 120; s.speed = 3.2; s.dist = 0; s.ground = 0; s.clouds = [[60, 50], [200, 80]]; },
      press(s) { if (s.y >= 0) s.vy = -6.6; },
      step(s, dt) {
        s.vy += 0.36 * dt; s.y = Math.min(0, s.y + s.vy * dt); if (s.y === 0) s.vy = Math.min(0, s.vy);
        s.speed = Math.min(7, 3.2 + s.dist / 1800); s.dist += s.speed * dt; s.score = Math.floor(s.dist / 8);
        s.ground = (s.ground + s.speed * dt) % 24;
        if ((s.next -= s.speed * dt) <= 0) {
          s.next = rand(150, 260) + s.speed * 12;
          if (s.score > 150 && Math.random() < 0.3) s.obs.push({ kind: "rept", x: W, y: pick([150, 170, 182]), w: 22, h: 9 });
          else { const n = Math.random() < 0.3 ? 2 : 1; for (let i = 0; i < n; i++) s.obs.push({ kind: "cactus", x: W + i * 17, y: 180, w: 14, h: 20 }); }
        }
        for (const o of s.obs) o.x -= s.speed * dt;
        s.obs = s.obs.filter((o) => o.x > -30);
        for (const c of s.clouds) { c[0] -= 0.4 * dt; if (c[0] < -50) c[0] = W + 20; }
        const me = { x: 34, y: 176 + s.y, w: 20, h: 22 };
        for (const o of s.obs) if (hit(me, { x: o.x + 2, y: o.y + 2, w: o.w - 4, h: o.h - 3 })) return false;
        return true;
      },
      draw(g, s) {
        g.fillStyle = "#f7f3e8"; g.fillRect(0, 0, W, H);
        g.fillStyle = "#d8d2c2"; for (const [x, y] of s.clouds) { g.fillRect(x, y, 30, 6); g.fillRect(x + 6, y - 4, 16, 5); }
        g.fillStyle = "#6b6252"; g.fillRect(0, 199, W, 1);
        for (let x = -s.ground; x < W; x += 24) { g.fillRect(x, 203, 4, 1); g.fillRect(x + 13, 207, 2, 1); }
        for (const o of s.obs) {
          if (o.kind === "cactus") g.drawImage(sprite("cactus", 2), Math.round(o.x - 1), o.y);
          else g.drawImage(sprite(s.t % 20 < 10 ? "reptA" : "reptB", 2), Math.round(o.x), o.y - 1);
        }
        const run = s.y < 0 ? "dinoA" : (s.t % 10 < 5 ? "dinoA" : "dinoB");
        g.drawImage(sprite(run, 2), 28, Math.round(176 + s.y));
      },
    },
  };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // Launcher icons: 16x16 pixel art drawn at 2x on a colored tile.
  function iconURL(id) {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d");
    g.fillStyle = "#000000"; g.fillRect(0, 0, 32, 32);
    g.fillStyle = { hopper: "#7ec8f2", copter: "#101820", dino: "#f7f3e8" }[id]; g.fillRect(2, 2, 28, 28);
    g.imageSmoothingEnabled = false;
    if (id === "hopper") { g.fillStyle = "#bfb7a6"; g.fillRect(22, 2, 6, 9); g.fillRect(22, 21, 6, 9); g.drawImage(sprite("birdA", 1), 5, 12); }
    if (id === "copter") { g.fillStyle = "#3e8e41"; g.fillRect(2, 2, 28, 6); g.fillRect(2, 24, 28, 6); g.drawImage(sprite("copterA", 1), 7, 12); }
    if (id === "dino") { g.fillStyle = "#6b6252"; g.fillRect(2, 26, 28, 1); g.drawImage(sprite("dinoA", 1), 5, 14); g.drawImage(sprite("cactus", 1), 21, 16); }
    return c.toDataURL();
  }

  // ---- The Games launcher card ----------------------------------------------------
  const BEVEL = `
      border: 1px solid #111111; border-radius: 3px;
      background: #c8c8c8;
      box-shadow: inset 1px 1px 0 #afafaf, inset 2px 2px 0 #e4e4e4, inset -1px -1px 0 #777777, inset -2px -2px 0 #909090;
      font: var(--m3-large-font, 12px ${FONT}); line-height: 18px; color: #000000; text-align: center; cursor: pointer;`;
  const PRESSED = `background: #8c8c8c; color: #ffffff; box-shadow: inset 1px 1px 0 #555555, inset -1px -1px 0 #aaaaaa;`;
  const LAUNCHER_CSS = `
    :host { display: block; }
    ha-card { display: block; }
    .gm { color: #000000; font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; font-synthesis: none; user-select: none; -webkit-user-select: none; cursor: default; }
    .frame { padding: 7px; background: repeating-conic-gradient(#aee6a5 0 25%, #d6fed0 0 50%) 0 0 / 2px 2px; }
    .cats { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 6px 12px; margin-bottom: 8px; }
    .cat { height: 20px; padding: 0 6px; ${BEVEL} }
    .cat.sel { background: #b5dcae; }
    .cat:active { ${PRESSED} }
    .pane {
      border: 1px solid #1a1f1a; box-shadow: inset 1px 1px 0 #b9d9b4;
      background: repeating-conic-gradient(#e6fde2 0 25%, #f3fff1 0 50%) 0 0 / 2px 2px;
      padding: 10px 4px 8px; display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 10px 4px; min-height: 86px;
    }
    .item { display: flex; flex-direction: column; align-items: center; gap: 4px; cursor: pointer; }
    .ib {
      width: 48px; height: 48px; box-sizing: border-box; display: flex; align-items: center; justify-content: center;
      border: 1px solid #111111; border-radius: 2px; background: #c8c8c8;
      box-shadow: inset 1px 1px 0 #afafaf, inset 3px 3px 0 #e4e4e4, inset -1px -1px 0 #777777, inset -3px -3px 0 #909090;
    }
    .ib img { width: 32px; height: 32px; image-rendering: pixelated; pointer-events: none; }
    .item.on .ib, .item:active .ib { background: #9a9a9a; box-shadow: inset 1px 1px 0 #555555, inset 3px 3px 0 #7a7a7a, inset -1px -1px 0 #bbbbbb; }
    .item.on .ib img, .item:active .ib img { transform: translate(1px, 1px); }
    .lbl { max-width: 92px; padding: 0 3px; text-align: center; font: var(--m3-text-font, 13px ${SMALL}); line-height: 15px; font-synthesis: none; }
    .item.on .lbl { background: #000000; color: #ffffff; }
    .best { font: var(--m3-label-font, 11px ${SMALL}); line-height: 13px; color: #3d5a3a; }
  `;
  // The Games launcher card.
  class RetroGamesCard extends HTMLElement {
    setConfig(config) {
      this._config = { title: "Games", icon: "mdi:gamepad-variant", ...(config || {}) };
      if (this._win && window.__m3TitleBarsApply) window.__m3TitleBarsApply(this);
    }
    set hass(h) { this._hass = h; }
    getCardSize() { return 3; }
    getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }
    static getStubConfig() { return {}; }
    connectedCallback() {
      if (!this._win) this._render();
      this._onChange = () => this._refresh();
      window.addEventListener(CHANGED, this._onChange);
      this._refresh();
    }
    disconnectedCallback() { window.removeEventListener(CHANGED, this._onChange); }
    _render() {
      const sr = this.shadowRoot || this.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = LAUNCHER_CSS;
      const card = document.createElement("ha-card");
      const win = document.createElement("div");
      win.className = "gm";
      win.innerHTML = `<div class="frame"><div class="cats"><div class="cat sel">All Games</div><div class="cat quit">Quit Game</div></div><div class="pane"></div></div>`;
      win.querySelector(".quit").addEventListener("click", () => { state.id = null; window.dispatchEvent(new Event(CHANGED)); });
      const pane = win.querySelector(".pane");
      for (const [id, game] of Object.entries(GAMES)) {
        const it = document.createElement("div");
        it.className = "item"; it.dataset.id = id; it.title = `${game.name}: ${game.hint}`;
        it.innerHTML = `<div class="ib"><img alt=""></div><div class="lbl"></div><div class="best"></div>`;
        it.querySelector("img").src = iconURL(id);
        it.querySelector(".lbl").textContent = game.name;
        it.addEventListener("click", () => { state.id = id; state.launch = Date.now(); window.dispatchEvent(new Event(CHANGED)); });
        pane.appendChild(it);
      }
      card.appendChild(win);
      sr.append(style, card);
      this._win = win;
      if (window.__m3TitleBarsApply) window.__m3TitleBarsApply(this);
    }
    _refresh() {
      if (!this._win) return;
      this._win.querySelectorAll(".item").forEach((it) => {
        it.classList.toggle("on", state.id === it.dataset.id);
        const b = best(it.dataset.id);
        it.querySelector(".best").textContent = b ? `Best ${b}` : "";
      });
    }
  }

  // ---- The console card: a retro computer whose screen runs the game -------------------
  const CONSOLE_CSS = `
    :host { display: block; }
    :host([hidden-window]) { display: none; }
    ha-card { display: block; }
    .cn { color: #000000; font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; font-synthesis: none; user-select: none; -webkit-user-select: none; cursor: default; }
    .frame { padding: 14px 10px 10px; background: repeating-conic-gradient(#aee6a5 0 25%, #d6fed0 0 50%) 0 0 / 2px 2px; }
    .pc { width: min(100%, 520px); margin: 0 auto; }
    .mon {
      position: relative; padding: 22px 26px 46px;
      background: linear-gradient(160deg, #f4f1e8, #ded9cc 70%, #cfc9ba);
      border: 1px solid #6e6a60; border-radius: 26px 26px 18px 18px;
      box-shadow: inset 2px 2px 0 #ffffff, inset -3px -3px 0 #b9b3a3, 3px 4px 0 rgba(0,0,0,0.25);
    }
    .bezel {
      padding: 10px; border-radius: 16px;
      background: #3b3a36;
      box-shadow: inset 2px 2px 4px #000000, inset -1px -1px 0 #6c6a63, 0 0 0 3px #cdc7b8, 0 0 0 4px #8d887b;
    }
    .glass { position: relative; border-radius: 10px; overflow: hidden; background: #000000; aspect-ratio: 4 / 3; touch-action: none; cursor: pointer; }
    .glass canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
    .glass::after {
      content: ""; position: absolute; inset: 0; pointer-events: none; border-radius: 10px;
      background: repeating-linear-gradient(180deg, rgba(0,0,0,0) 0 2px, rgba(0,0,0,0.12) 2px 3px),
        radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.16), rgba(255,255,255,0) 45%),
        radial-gradient(ellipse at center, rgba(0,0,0,0) 62%, rgba(0,0,0,0.35));
    }
    .front { position: absolute; left: 26px; right: 26px; bottom: 14px; height: 18px; display: flex; align-items: center; gap: 10px; }
    .grille { flex: 1; height: 10px; background: repeating-linear-gradient(90deg, #9d978a 0 2px, transparent 2px 5px); opacity: 0.8; }
    .slot { width: 70px; height: 5px; border-radius: 3px; background: #4a4740; box-shadow: inset 0 1px 1px #000000, 0 1px 0 #ffffff; }
    .led { width: 6px; height: 6px; border-radius: 50%; background: #3dd35a; box-shadow: 0 0 4px #3dd35a; }
    .pwr { width: 14px; height: 14px; border-radius: 50%; background: #e9e5da; border: 1px solid #8d887b; box-shadow: inset -1px -1px 0 #b9b3a3; }
    .neck { width: 34%; height: 14px; margin: 0 auto; background: linear-gradient(#cfc9ba, #bdb6a5); border-left: 1px solid #8d887b; border-right: 1px solid #8d887b; }
    .foot { width: 56%; height: 12px; margin: 0 auto; border-radius: 0 0 12px 12px; background: linear-gradient(#e6e1d5, #c9c2b1); border: 1px solid #8d887b; }
    .ctl { display: flex; align-items: center; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
    .ctl .info { flex: 1; min-width: 140px; font: var(--m3-text-font, 13px ${SMALL}); line-height: 16px; }
    .ctl .info b { font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; font-weight: 400; }
    .btn { height: 22px; padding: 0 14px; ${BEVEL} }
    .btn:active { ${PRESSED} }
  `;
  // The retro computer card that runs the chosen game.
  class RetroConsoleCard extends HTMLElement {
    setConfig(config) {
      this._config = { title: "Game", icon: "mdi:desktop-classic", ...(config || {}) };
      if (this._win && window.__m3TitleBarsApply) window.__m3TitleBarsApply(this);
    }
    set hass(h) { this._hass = h; }
    getCardSize() { return 8; }
    getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }
    static getStubConfig() { return {}; }

    connectedCallback() {
      if (!this._win) this._render();
      this._onChange = () => this._sync(true);
      this._onKey = (e) => {
        if (!state.id || !this._s || e.repeat) return;
        if (e.code !== "Space" && e.code !== "ArrowUp") return;
        const t = e.composedPath()[0];
        if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        if (!this.offsetParent) return;
        e.preventDefault();
        this._down();
      };
      this._onKeyUp = (e) => { if (e.code === "Space" || e.code === "ArrowUp") this._up(); };
      window.addEventListener(CHANGED, this._onChange);
      window.addEventListener("keydown", this._onKey);
      window.addEventListener("keyup", this._onKeyUp);
      requestAnimationFrame(() => this._sync(false));
    }
    disconnectedCallback() {
      window.removeEventListener(CHANGED, this._onChange);
      window.removeEventListener("keydown", this._onKey);
      window.removeEventListener("keyup", this._onKeyUp);
      this._stop();
    }

    // The element holding this card in its section's grid (hidden with it).
    _cell() {
      let node = this;
      for (let i = 0; i < 12 && node; i++) {
        const parent = node.parentElement || (node.parentNode && node.parentNode.host) || null;
        if (!parent) return null;
        if (node.parentElement && parent.children.length > 1 && getComputedStyle(parent).display === "grid") return node;
        node = parent;
      }
      return null;
    }

    _render() {
      const sr = this.shadowRoot || this.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = CONSOLE_CSS;
      const card = document.createElement("ha-card");
      const win = document.createElement("div");
      win.className = "cn";
      win.innerHTML = `
        <div class="frame">
          <div class="pc">
            <div class="mon">
              <div class="bezel"><div class="glass"><canvas width="${W}" height="${H}"></canvas></div></div>
              <div class="front"><div class="led"></div><div class="grille"></div><div class="slot"></div><div class="grille"></div><div class="pwr"></div></div>
            </div>
            <div class="neck"></div><div class="foot"></div>
          </div>
          <div class="ctl"><div class="info"></div><div class="btn reset">Reset</div><div class="btn quit">Quit</div></div>
        </div>`;
      card.appendChild(win);
      sr.append(style, card);
      this._win = win;
      this._cv = win.querySelector("canvas");
      this._g = this._cv.getContext("2d");
      this._g.imageSmoothingEnabled = false;
      const glass = win.querySelector(".glass");
      glass.addEventListener("pointerdown", (e) => { e.preventDefault(); glass.setPointerCapture(e.pointerId); this._down(); });
      for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) glass.addEventListener(ev, () => this._up());
      win.querySelector(".reset").addEventListener("click", () => this._start(false));
      win.querySelector(".quit").addEventListener("click", () => { state.id = null; window.dispatchEvent(new Event(CHANGED)); });
      if (window.__m3TitleBarsApply) window.__m3TitleBarsApply(this);
    }

    _sync(fromLaunch) {
      const id = state.id;
      const editing = this.editMode || this.preview;
      const show = !!id || editing;
      this.toggleAttribute("hidden-window", !show);
      const cell = this._cell();
      if (cell) { if (show) cell.style.removeProperty("display"); else cell.style.setProperty("display", "none"); }
      if (!id) { this._stop(); this._game = null; this._idle(); return; }
      const game = GAMES[id];
      this._config = { ...this._config, title: game.name, icon: game.icon };
      if (window.__m3TitleBarsApply) window.__m3TitleBarsApply(this);
      if (this._game !== id || (fromLaunch && state.launch !== this._launch)) {
        this._game = id; this._launch = state.launch;
        this._start(true);
        if (fromLaunch && this.isConnected) requestAnimationFrame(() => this.scrollIntoView({ behavior: "smooth", block: "center" }));
      }
    }

    _idle() {
      if (!this._g) return;
      const g = this._g;
      g.fillStyle = "#000000"; g.fillRect(0, 0, W, H);
      this._info("Choose a game in the Games window.");
    }

    _info(html) { const i = this._win && this._win.querySelector(".info"); if (i) i.innerHTML = html; }

    // Boot: a Platinum "Loading…" dialog with a progress bar, then the title screen.
    _start(withLoading) {
      this._stop();
      if (!this._game) return;
      const game = GAMES[this._game];
      const s = (this._s = { t: 0, score: 0, mode: withLoading ? "load" : "ready", load: 0, holding: false });
      game.init(s);
      this._updateInfo();
      let last = 0;
      const frame = (t) => {
        this._raf = requestAnimationFrame(frame);
        if (document.hidden) { last = 0; return; }
        const dt = last ? Math.min(3, (t - last) / 16.67) : 1;
        last = t;
        this._tick(dt);
      };
      this._raf = requestAnimationFrame(frame);
    }
    _stop() { if (this._raf) cancelAnimationFrame(this._raf); this._raf = 0; }

    _tick(dt) {
      const s = this._s, game = GAMES[this._game], g = this._g;
      if (!s || !game) return;
      s.t += dt;
      if (s.mode === "load") {
        // Uneven progress like a real disk load: quick bursts, short stalls.
        if (Math.random() < 0.35) s.load = Math.min(1, s.load + rand(0.004, 0.03) * dt);
        this._drawLoading(s.load, game.name);
        if (s.load >= 1) { s.wait = (s.wait || 0) + dt; if (s.wait > 25) s.mode = "ready"; }
        return;
      }
      if (s.mode === "play") {
        const alive = game.step(s, dt);
        if (!alive) {
          s.mode = "over";
          if (s.score > best(this._game)) { lsSet("m3-game-best-" + this._game, String(s.score)); s.newBest = true; }
          window.dispatchEvent(new Event(CHANGED));
          s.overAt = s.t;
        }
        this._updateInfo();
      }
      game.draw(g, s);
      g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(W - 66, 6, 60, 16);
      g.fillStyle = "#ffffff"; g.font = "12px 'RetroBoot System', Chicago, monospace"; g.textAlign = "right"; g.textBaseline = "middle";
      g.fillText(String(s.score), W - 10, 15);
      if (s.mode === "ready") this._banner(game.name, game.hint);
      if (s.mode === "over") this._banner("Game Over", s.newBest ? `New best: ${s.score}! Tap to play again` : "Tap to play again");
    }

    _banner(title, sub) {
      const g = this._g;
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = "#dddddd"; g.fillRect(50, 82, 220, 66);
      g.strokeStyle = "#000000"; g.lineWidth = 1; g.strokeRect(50.5, 82.5, 219, 65);
      g.fillStyle = "#ffffff"; g.fillRect(51, 83, 218, 1); g.fillRect(51, 83, 1, 64);
      g.fillStyle = "#000000";
      g.font = "16px 'RetroBoot System', Chicago, monospace"; g.fillText(title, W / 2, 104);
      g.font = "11px 'RetroBoot Small', Geneva, monospace"; g.fillText(sub, W / 2, 128);
    }

    _drawLoading(p, name) {
      const g = this._g;
      // Desktop pattern behind the dialog
      g.fillStyle = "#6666aa"; g.fillRect(0, 0, W, H);
      g.fillStyle = "#7777bb";
      for (let y = 0; y < H; y += 2) for (let x = (y / 2) % 2; x < W; x += 2) g.fillRect(x, y, 1, 1);
      // Dialog
      g.fillStyle = "#dddddd"; g.fillRect(40, 80, 240, 80);
      g.strokeStyle = "#000000"; g.strokeRect(40.5, 80.5, 239, 79);
      g.fillStyle = "#ffffff"; g.fillRect(41, 81, 238, 1); g.fillRect(41, 81, 1, 78);
      g.fillStyle = "#999999"; g.fillRect(41, 158, 238, 1); g.fillRect(278, 81, 1, 78);
      g.fillStyle = "#000000"; g.textAlign = "left"; g.textBaseline = "middle";
      g.font = "12px 'RetroBoot System', Chicago, monospace";
      g.fillText(`Loading “${name}”…`, 56, 102);
      // Progress bar: Platinum trough with a blue, striped fill
      const x = 56, y = 120, w = 208, h = 12;
      g.fillStyle = "#eeeeee"; g.fillRect(x, y, w, h);
      g.strokeStyle = "#000000"; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      const fw = Math.round((w - 2) * p);
      g.fillStyle = "#6c6cd9"; g.fillRect(x + 1, y + 1, fw, h - 2);
      g.fillStyle = "#4a4ab8"; for (let i = 0; i < fw; i += 6) g.fillRect(x + 1 + i, y + 1, 3, h - 2);
      g.fillStyle = "#a9a9f0"; g.fillRect(x + 1, y + 1, fw, 2);
      g.fillStyle = "#000000"; g.font = "11px 'RetroBoot Small', Geneva, monospace";
      g.fillText(p >= 1 ? "Ready." : `${Math.floor(p * 100)}%`, 56, 146);
    }

    _updateInfo() {
      const s = this._s, id = this._game;
      if (!s || !id) return;
      this._info(`<b>${GAMES[id].name}</b> · Score ${s.score} · Best ${best(id)}<br>${GAMES[id].hint}`);
    }

    _down() {
      const s = this._s, game = GAMES[this._game];
      if (!s || !game) return;
      if (s.mode === "load") return;
      if (s.mode === "over") { if (s.t - s.overAt < 30) return; this._start(false); this._s.mode = "play"; this._down(); return; }
      if (s.mode === "ready") s.mode = "play";
      s.holding = true;
      if (game.press) game.press(s);
    }
    _up() { if (this._s) this._s.holding = false; }
  }

  if (!customElements.get("platinum-games-card")) customElements.define("platinum-games-card", RetroGamesCard);
  if (!customElements.get("platinum-console-card")) customElements.define("platinum-console-card", RetroConsoleCard);
  window.customCards = window.customCards || [];
  window.customCards.push(
    { type: "platinum-games-card", name: "Platinum Games", description: "Launcher-style window of games to play on the Retro Console." },
    { type: "platinum-console-card", name: "Platinum Console", description: "A retro computer that plays the game chosen in Retro Games; hidden until a game starts." },
  );
})();
