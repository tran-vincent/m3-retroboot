// Retro iTunes 2: an internet radio card, `custom:platinum-itunes-2-card`, styled as an
// early-2000s brushed-metal jukebox window (joined round transport buttons, a pill status
// display, a Source list and a striped stream list). It plays in the
// browser showing the dashboard. Station presets (SomaFM, Bay Area public radio,
// Jazz & Classical), a search of the free Radio Browser directory
// (radio-browser.info) and Favorites (starred stations, kept per browser).
// Playback continues while you switch views; each browser remembers its volume,
// last station and favorites (localStorage m3-radio-*). Draws its own brushed-metal
// window (no Platinum frame): rounded corners, gumdrop window buttons and a centered
// title; the green button switches to a compact player. Card options: title (default "Radio").
// To undo: remove the card from the dashboard and delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-itunes-2-card.js?v=N.
// Defines card types: custom:platinum-itunes-2-card.
// Depends on: Nothing required. Chooser (accessories) can send playback to a speaker.
// Provides (window globals): window.__m3Radio, window.__m3RadioLoaded.
// Uses (from other files): window.__m3Finder, window.__m3HideCard.
// Saved settings (localStorage / Home Assistant user data): m3-itunes-speaker,
//     m3-radio-changed, m3-radio-eq, m3-radio-favs, m3-radio-last, m3-radio-mini,
//     m3-radio-muted, m3-radio-tab, m3-radio-viz, m3-radio-volume.
//
// Code map (in file order):
//   toggleFav — Stars/unstars a station (localStorage m3-radio-favs).
//   setState — Updates the shared player state and tells every iTunes card.
//   play — Plays a station in this browser, or on the Chooser's speaker
//     (media_player.play_media).
//   stop — Stops playback.
//   search — Searches the free Radio Browser directory.
//   metal — Draws the brushed-metal background texture.
//   sigStep — Advances the simulated audio signal for the visualizers.
//   sigWave — Reads the simulated waveform for the visualizers.
//   RetroRadioCard — The iTunes window card.
//
// Debugging:
//   • window.__m3Radio is the shared player; station lists are GROUPS. Keys m3-radio-* in
//     localStorage.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3RadioLoaded) return;
  window.__m3RadioLoaded = true;

  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  const CHANGED = "m3-radio-changed";
  const soma = (id) => [`https://ice2.somafm.com/${id}-128-mp3`, `https://ice4.somafm.com/${id}-128-mp3`, `https://ice6.somafm.com/${id}-128-mp3`];
  // [id, name, description, stream URL(s)]
  const GROUPS = [
    { key: "soma", label: "SomaFM", stations: [
      ["soma-groovesalad", "Groove Salad", "Ambient & downtempo", soma("groovesalad")],
      ["soma-gsclassic", "Groove Salad Classic", "Early-2000s ambient & downtempo", soma("gsclassic")],
      ["soma-vaporwaves", "Vaporwaves", "Vaporwave", soma("vaporwaves")],
      ["soma-dronezone", "Drone Zone", "Atmospheric ambient", soma("dronezone")],
      ["soma-lush", "Lush", "Mellow vocals & electronica", soma("lush")],
      ["soma-secretagent", "Secret Agent", "Spy lounge & soundtrack", soma("secretagent")],
      ["soma-u80s", "Underground 80s", "New wave & synth-pop", soma("u80s")],
      ["soma-seventies", "Left Coast 70s", "Mellow 70s rock", soma("seventies")],
      ["soma-indiepop", "Indie Pop Rocks!", "Indie pop", soma("indiepop")],
      ["soma-deepspaceone", "Deep Space One", "Deep ambient space", soma("deepspaceone")],
      ["soma-spacestation", "Space Station Soma", "Spaced-out electronica", soma("spacestation")],
      ["soma-beatblender", "Beat Blender", "Deep house & downtempo", soma("beatblender")],
      ["soma-bootliquor", "Boot Liquor", "Americana roots", soma("bootliquor")],
      ["soma-christmas", "Christmas Lounge", "Holiday chill", soma("christmas")],
    ] },
    { key: "bay", label: "Bay Area", stations: [
      ["kqed", "KQED 88.5", "NPR · San Francisco", ["https://streams.kqed.org/kqedradio?onsite=true"]],
      ["kalw", "KALW 91.7", "Public radio · San Francisco", ["https://kalw-live.streamguys1.com/kalw"]],
      ["kpfa", "KPFA 94.1", "Community radio · Berkeley", ["https://streams.kpfa.org:8443/kpfa"]],
      ["kalx", "KALX 90.7", "UC Berkeley college radio", ["https://stream.kalx.berkeley.edu:8443/kalx-128.mp3"]],
      ["kfjc", "KFJC 89.7", "Foothill College · Los Altos Hills", ["https://netcast.kfjc.org/kfjc-128k-mp3"]],
    ] },
    { key: "jazz", label: "Jazz & Classical", stations: [
      ["kcsm", "KCSM Jazz 91.1", "Jazz · San Mateo", ["https://ice7.securenetsystems.net/KCSM2"]],
      ["jazz24", "Jazz24", "Jazz · Seattle", ["https://knkx-live-a.edge.audiocdn.com/6285_128k"]],
      ["wbgo", "WBGO Jazz 88.3", "Jazz · Newark", ["https://ais-sa8.cdnstream1.com/3629_128.mp3"]],
      ["kdfc", "KDFC 90.3", "Classical California · San Francisco", ["https://playerservices.streamtheworld.com/api/livestream-redirect/KDFCFMAAC96.aac", "https://18243.live.streamtheworld.com/KDFCFMAAC96_SC"]],
      ["kusc", "KUSC 91.5", "Classical · Los Angeles", ["https://playerservices.streamtheworld.com/api/livestream-redirect/KUSCAAC64.aac"]],
      ["wqxr", "WQXR 105.9", "Classical · New York", ["https://stream.wqxr.org/wqxr"]],
    ] },
  ];
  const PRESETS = {};
  for (const g of GROUPS) for (const [id, name, desc, urls] of g.stations) PRESETS[id] = { id, name, desc, urls };

  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const favs = () => { try { return JSON.parse(lsGet("m3-radio-favs", "[]")) || []; } catch (e) { return []; } };
  const saveFavs = (list) => lsSet("m3-radio-favs", JSON.stringify(list));
  const isFav = (id) => favs().some((s) => s.id === id);
  // Stars/unstars a station (localStorage m3-radio-favs).
  function toggleFav(st) {
    const list = favs();
    const i = list.findIndex((s) => s.id === st.id);
    if (i >= 0) list.splice(i, 1); else list.push({ id: st.id, name: st.name, desc: st.desc, urls: st.urls });
    saveFavs(list);
    emit();
  }

  // ---- One shared player for the whole page ---------------------------------------
  const P = (window.__m3Radio = window.__m3Radio || { audio: new Audio(), station: null, state: "stopped", started: 0 });
  P.audio.preload = "none";
  P.audio.volume = Math.max(0, Math.min(1, parseFloat(lsGet("m3-radio-volume", "0.7")) || 0.7));
  P.audio.muted = lsGet("m3-radio-muted", "0") === "1";
  const emit = () => window.dispatchEvent(new Event(CHANGED));
  let tryIndex = 0;
  // Updates the shared player state and tells every iTunes card.
  function setState(s) { P.state = s; if (s === "playing") P.started = P.started || Date.now(); emit(); }
  P.audio.addEventListener("playing", () => setState("playing"));
  P.audio.addEventListener("waiting", () => { if (P.state === "playing") setState("buffering"); });
  P.audio.addEventListener("error", () => {
    if (!P.station || P.state === "stopped") return;
    // Try the station's next stream address, if it has one.
    if (tryIndex + 1 < P.station.urls.length) { tryIndex++; P.audio.src = P.station.urls[tryIndex]; P.audio.play().catch(() => {}); return; }
    setState("error");
  });
  // The Chooser (platinum-accessories.js) can send iTunes to a speaker instead of this browser.
  const hassNow = () => (window.__m3Finder && window.__m3Finder.hass && window.__m3Finder.hass()) || (document.querySelector("home-assistant") || {}).hass;
  // Plays a station in this browser, or on the Chooser's speaker (media_player.play_media).
  function play(st) {
    P.station = st; tryIndex = 0; P.started = 0;
    lsSet("m3-radio-last", JSON.stringify(st));
    const spk = lsGet("m3-itunes-speaker", ""), h = spk && hassNow();
    if (h && h.states[spk]) {
      if (P.remote && P.remote !== spk) h.callService("media_player", "media_stop", { entity_id: P.remote }).catch(() => {});
      P.audio.pause(); P.audio.removeAttribute("src");
      P.remote = spk; setState("connecting");
      h.callService("media_player", "play_media", { entity_id: spk, media_content_id: st.urls[0], media_content_type: "music" })
        .then(() => setState("playing")).catch(() => setState("error"));
      return;
    }
    if (P.remote) { const h2 = hassNow(); if (h2) h2.callService("media_player", "media_stop", { entity_id: P.remote }).catch(() => {}); P.remote = null; }
    P.audio.src = st.urls[0];
    setState("connecting");
    P.audio.play().catch((e) => { if (e && e.name === "NotAllowedError") setState("stopped"); });
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: st.name, artist: st.desc || "Internet radio", album: "Radio" });
        navigator.mediaSession.setActionHandler("pause", () => stop());
        navigator.mediaSession.setActionHandler("stop", () => stop());
        navigator.mediaSession.setActionHandler("play", () => play(P.station));
      } catch (e) { /* ignore */ }
    }
  }
  // Stops playback.
  function stop() {
    if (P.remote) { const h = hassNow(); if (h) h.callService("media_player", "media_stop", { entity_id: P.remote }).catch(() => {}); P.remote = null; }
    P.audio.pause(); P.audio.removeAttribute("src"); P.audio.load();
    P.started = 0; setState("stopped");
  }
  if (!P.station) { try { P.station = JSON.parse(lsGet("m3-radio-last", "null")); } catch (e) { P.station = null; } }

  // ---- Radio Browser search ------------------------------------------------------------
  async function search(q) {
    const url = `https://all.api.radio-browser.info/json/stations/search?name=${encodeURIComponent(q)}&limit=30&hidebroken=true&order=clickcount&reverse=true`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Search failed (${r.status})`);
    const list = await r.json();
    return list
      .filter((s) => s.url_resolved && (location.protocol !== "https:" || s.url_resolved.startsWith("https:")))
      .map((s) => ({
        id: "rb-" + s.stationuuid, name: (s.name || "").trim() || "Untitled station",
        desc: [s.tags && s.tags.split(",").slice(0, 2).join(", "), s.state || s.country, s.codec && `${s.codec}${s.bitrate ? " " + s.bitrate + "k" : ""}`].filter(Boolean).join(" · "),
        urls: [s.url_resolved],
      }));
  }

  // ---- The card: a brushed-metal jukebox window in the style of early-2000s players ----
  const UI = "'Lucida Grande', 'Geneva', 'Verdana', sans-serif";
  // Brushed metal: per-row brightness streaks smeared sideways, drawn once into a tile.
  let metalURL = "";
  // Draws the brushed-metal background texture.
  function metal() {
    if (metalURL) return metalURL;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d");
    const img = g.createImageData(256, 128);
    for (let y = 0; y < 128; y++) {
      const row = (Math.random() - 0.5) * 22;
      let v = 0;
      for (let x = 0; x < 256; x++) {
        v = v * 0.92 + (Math.random() - 0.5) * 9;
        const l = Math.max(0, Math.min(255, 196 + row + v));
        const i = (y * 256 + x) * 4;
        img.data[i] = l; img.data[i + 1] = l; img.data[i + 2] = l + 2; img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    try { metalURL = c.toDataURL(); } catch (e) { metalURL = ""; }
    return metalURL;
  }
  const CSS = `
    :host { display: block; }
    ha-card { display: block; background: none; border: 0; box-shadow: none; border-radius: 0; overflow: visible; }
    .jb {
      border: 1px solid #6a6a6c; border-radius: 9px 9px 6px 6px; overflow: hidden;
      box-shadow: 0 3px 10px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.7);
      container-type: inline-size;
      color: #000000; font: 12px/15px ${UI}; user-select: none; -webkit-user-select: none; cursor: default;
      background-color: #c3c3c5;
      background-image: linear-gradient(180deg, rgba(255,255,255,0.35), rgba(255,255,255,0) 30%, rgba(0,0,0,0) 70%, rgba(0,0,0,0.12)), var(--metal);
      background-size: 100% 100%, 256px 128px;
      padding: 0 10px 0;
      text-shadow: 0 1px 0 rgba(255,255,255,0.55);
    }
    /* ---- Window title bar (part of the metal) ---- */
    .tbar { position: relative; height: 22px; display: flex; align-items: center; justify-content: center; margin: 0 -10px 4px; padding: 0 10px; }
    .tbar .ttl { font: 13px/22px 'Lucida Grande', 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #1e1e1e; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 60%; }
    .lights { position: absolute; left: 9px; top: 4px; display: flex; gap: 7px; }
    .gd { width: 13px; height: 13px; border-radius: 50%; box-sizing: border-box; border: 1px solid rgba(0,0,0,0.45);
      box-shadow: inset 0 1px 1px rgba(255,255,255,0.35), 0 1px 0 rgba(255,255,255,0.5); position: relative; }
    .gd::after { content: ""; position: absolute; left: 2px; right: 2px; top: 1px; height: 5px; border-radius: 50%; background: linear-gradient(rgba(255,255,255,0.95), rgba(255,255,255,0.1)); }
    .gd.r { background: radial-gradient(circle at 50% 75%, #ff8f80, #e0281a 70%); cursor: pointer; }
    .gd.r:active { filter: brightness(0.8); }
    .gd.y { background: radial-gradient(circle at 50% 75%, #ffe27a, #e7a40c 70%); }
    .gd.g { background: radial-gradient(circle at 50% 75%, #a6f08a, #3ea61f 70%); cursor: pointer; }
    .gd.g:active { filter: brightness(0.8); }
    .mini .body, .mini .bottom { display: none; }
    .mini .top { padding-bottom: 8px; }
    /* ---- Top bar ---- */
    /* Top row: everything aligned to the top edge of the transport buttons */
    .top { display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: start; }
    .transport { display: flex; flex-direction: column; align-items: center; gap: 5px; }
    .tbtns {
      display: flex; align-items: center; padding: 2px; border-radius: 24px;
      background: linear-gradient(#8e8e90, #b9b9bb); box-shadow: inset 0 1px 2px rgba(0,0,0,0.45), 0 1px 0 rgba(255,255,255,0.6);
    }
    .rb {
      position: relative; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
      border: 1px solid #5c5c5e; cursor: pointer; color: #2a2a2a; --mdc-icon-size: 17px;
      background: radial-gradient(circle at 50% 28%, #ffffff 0%, #eeeeef 35%, #c7c7c9 72%, #e2e2e4 100%);
      box-shadow: inset 0 -2px 3px rgba(0,0,0,0.15), inset 0 2px 2px rgba(255,255,255,0.95);
    }
    .rb:active, .rb.on { background: radial-gradient(circle at 50% 35%, #cfcfd1 0%, #b3b3b5 55%, #9d9d9f 100%); box-shadow: inset 0 2px 4px rgba(0,0,0,0.45); }
    .rb ha-icon { display: inline-flex; pointer-events: none; }
    .tbtns .rb.sm { width: 30px; height: 30px; }
    .tbtns .rb.prev { margin-right: -3px; } .tbtns .rb.next { margin-left: -3px; }
    .tbtns .rb.lg { width: 40px; height: 40px; --mdc-icon-size: 24px; z-index: 1; }
    /* Volume row: exactly as wide as the joined transport buttons above it */
    .vol { display: flex; align-items: center; gap: 3px; align-self: stretch; box-sizing: border-box; padding: 0 2px; --mdc-icon-size: 12px; color: #3a3a3a; }
    .vol ha-icon { display: inline-flex; cursor: pointer; }
    input[type=range] { -webkit-appearance: none; appearance: none; flex: 1; width: 0; min-width: 0; height: 14px; background: transparent; margin: 0; }
    input[type=range]::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: linear-gradient(#6f6f71, #a9a9ab); border: 1px solid #5a5a5c; }
    input[type=range]::-webkit-slider-thumb {
      -webkit-appearance: none; width: 12px; height: 12px; margin-top: -5px; border-radius: 50%;
      border: 1px solid #4a4a4c; background: radial-gradient(circle at 40% 35%, #ffffff, #cfcfd1 65%, #a5a5a7);
    }
    input[type=range]::-moz-range-track { height: 4px; border-radius: 2px; background: linear-gradient(#6f6f71, #a9a9ab); border: 1px solid #5a5a5c; }
    input[type=range]::-moz-range-thumb { width: 12px; height: 12px; border-radius: 50%; border: 1px solid #4a4a4c; background: #dddddd; }
    /* The pill-shaped status display */
    .lcd {
      position: relative; min-width: 0; height: 56px; padding: 5px 46px; box-sizing: border-box;
      border-radius: 28px; border: 1px solid #6a6d5c;
      background: linear-gradient(#f3f5df, #dfe3bf 55%, #d3d7b0);
      box-shadow: inset 0 2px 4px rgba(0,0,0,0.35), 0 1px 0 rgba(255,255,255,0.7);
      text-align: center; color: #2b2c22; overflow: hidden; text-shadow: none;
    }
    .lcd .l1 { font-weight: bold; font-size: 12px; line-height: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lcd .l2 { font-size: 11px; line-height: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lcd .l3 { font-size: 11px; line-height: 15px; display: flex; align-items: center; gap: 6px; justify-content: center; }
    .lcd .l3 .err { color: #9b1c12; }
    .lcd .bar { flex: 1; max-width: 220px; height: 7px; border: 1px solid #6c6e5c; border-radius: 4px; background: #eef0d9; overflow: hidden; }
    .lcd .bar i { display: block; height: 100%; width: 100%; border-radius: 3px; background: repeating-linear-gradient(45deg, #8b8d76 0 4px, #a7a991 4px 8px); background-size: 11px 11px; }
    .playing .lcd .bar i { animation: m3jbstripe 1s linear infinite; }
    @keyframes m3jbstripe { from { background-position: 0 0; } to { background-position: 11px 0; } }
    .lcd .note { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); --mdc-icon-size: 22px; color: #5d604c; display: inline-flex; }
    .lcd .lv { position: absolute; right: 16px; top: 13px; height: 30px; display: flex; gap: 2px; align-items: flex-end; }
    .lcd .lv i { width: 3px; height: 3px; background: #5d604c; }
    .playing .lcd .lv i, .playing .lcd .eq i { animation: m3jblv 0.8s ease-in-out infinite alternate; }
    .lcd i:nth-child(2n) { animation-duration: 0.6s !important; animation-delay: -0.2s !important; }
    .lcd i:nth-child(3n) { animation-duration: 1.1s !important; animation-delay: -0.5s !important; }
    .lcd i:nth-child(5n) { animation-duration: 0.7s !important; animation-delay: -0.35s !important; }
    .lcd i:nth-child(7n) { animation-duration: 0.9s !important; animation-delay: -0.1s !important; }
    @keyframes m3jblv { from { height: 3px; } to { height: 28px; } }
    /* Equalizer mode: the display shows a row of level meters instead of the text */
    .lcd .eq { display: none; position: absolute; inset: 10px 46px; align-items: flex-end; justify-content: center; gap: 3px; }
    .lcd .eq i { width: 6px; height: 3px; background: #5d604c; }
    .eqmode .lcd .l1, .eqmode .lcd .l2, .eqmode .lcd .l3 { visibility: hidden; }
    .eqmode .lcd .eq { display: flex; }
    @media (prefers-reduced-motion: reduce) { .playing .lcd i, .playing .lcd .bar i { animation: none !important; } }
    /* Search and Favorite: bottom-aligned so their labels sit on the same line */
    .right { display: flex; align-items: flex-end; gap: 12px; }
    .lab { display: flex; flex-direction: column; align-items: center; gap: 3px; }
    .rlabel { font-size: 11px; line-height: 13px; color: #1e1e1e; }
    .sfield { position: relative; width: 120px; --mdc-icon-size: 13px; margin-top: 7px; }
    .sfield ha-icon { position: absolute; left: 8px; top: 4px; color: #6a6a6a; display: inline-flex; pointer-events: none; }
    .sfield input {
      width: 100%; box-sizing: border-box; height: 22px; padding: 0 8px 0 24px; border-radius: 11px;
      border: 1px solid #5f5f61; box-shadow: inset 0 1px 3px rgba(0,0,0,0.35); background: #ffffff; font: 11px ${UI}; outline: none;
    }
    .sfield input:focus { box-shadow: 0 0 0 2px #7fa7e6, inset 0 1px 3px rgba(0,0,0,0.35); }
    .rb.fav { width: 36px; height: 36px; --mdc-icon-size: 18px; }
    /* ---- Body: source list + stream list ---- */
    .body {
      display: grid; grid-template-columns: 150px 1fr; gap: 8px; margin-top: 8px; height: 300px;
    }
    .pnl { border: 1px solid #5f5f61; background: #ffffff; box-shadow: 0 1px 0 rgba(255,255,255,0.6); text-shadow: none; min-width: 0; }
    .src { overflow-y: auto; background: #ffffff; }
    .hdr {
      height: 17px; line-height: 17px; padding: 0 8px; font-size: 11px; color: #1e1e1e; white-space: nowrap; overflow: hidden;
      background: linear-gradient(#ffffff, #e9e9e9 50%, #d9d9d9 51%, #efefef); border-bottom: 1px solid #8e8e8e;
    }
    .src .hdr { text-align: center; }
    .src .it { display: flex; align-items: center; gap: 6px; padding: 2px 6px; height: 19px; font-size: 12px; cursor: pointer; --mdc-icon-size: 15px; white-space: nowrap; }
    .src .it ha-icon { display: inline-flex; flex: none; }
    .src .it span { overflow: hidden; text-overflow: ellipsis; }
    .src .it.sel { background: linear-gradient(#cdd3dd, #b8c1ce); }
    .main { display: flex; flex-direction: column; position: relative; }
    .cols { display: grid; grid-template-columns: 22px minmax(120px, 1.2fr) minmax(0, 1.6fr) 26px; padding: 0; }
    .cols > div { border-right: 1px solid #b0b0b0; padding: 0 6px; white-space: nowrap; overflow: hidden; }
    .cols > div:last-child { border-right: 0; text-align: center; padding: 0; }
    .cols .sorted { background: linear-gradient(#e6effc, #b8cff2 50%, #a4c0ec 51%, #cfe0f8); }
    .rows { flex: 1; overflow-y: auto; background: repeating-linear-gradient(180deg, #ffffff 0 18px, #edf3fe 18px 36px); }
    .row { display: grid; grid-template-columns: 22px minmax(120px, 1.2fr) minmax(0, 1.6fr) 26px; height: 18px; align-items: center; font-size: 12px; cursor: pointer; --mdc-icon-size: 13px; }
    .row > * { padding: 0 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .row .spk, .row .star { padding: 0; display: inline-flex; justify-content: center; }
    .row .spk { color: #1f5fbf; }
    .row .star { color: #a0a0a0; }
    .row .star.on { color: #d39a00; }
    .row.sel { background: #3d80df; color: #ffffff; }
    .row.sel .spk, .row.sel .star, .row.sel .star.on { color: #ffffff; }
    .row .d { color: #555555; }
    .row.sel .d { color: #e8efff; }
    .msg { padding: 8px; font-size: 12px; color: #444444; background: #ffffff; }
    .viz { position: absolute; inset: 17px 0 0 0; width: 100%; height: calc(100% - 17px); display: none; background: #000000; cursor: pointer; }
    .vizon .viz { display: block; }
    /* ---- Bottom bar ---- */
    .bottom { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 8px; height: 38px; font-size: 11px; color: #1e1e1e; }
    .bottom .count { text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .grp { display: flex; gap: 6px; }
    .sq {
      width: 30px; height: 24px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
      border: 1px solid #5c5c5e; color: #2a2a2a; --mdc-icon-size: 16px;
      background: linear-gradient(#ffffff, #e4e4e6 45%, #cbcbcd 55%, #e7e7e9);
      box-shadow: 0 1px 0 rgba(255,255,255,0.6), inset 0 1px 0 #ffffff;
    }
    .sq:active, .sq.on { background: linear-gradient(#a9a9ab, #c4c4c6); box-shadow: inset 0 2px 3px rgba(0,0,0,0.4); }
    .sq ha-icon { display: inline-flex; pointer-events: none; }
    @container (max-width: 560px) {
      .top { grid-template-columns: auto 1fr; }
      .right { grid-column: span 2; justify-content: space-between; }
      .right .lab:first-child { flex: 1; }
      .sfield { width: 100%; }
      .body { grid-template-columns: 1fr; height: auto; }
      .src { display: flex; flex-wrap: wrap; }
      .src .hdr { display: none; }
      .src .it { flex: 1 1 45%; }
      .main { min-height: 200px; }
      .rows { max-height: 260px; }
      .cols, .row { grid-template-columns: 22px minmax(0, 1fr) 26px; }
      .cols .dcol, .row .d { display: none; }
      .bottom .count { font-size: 10px; }
    }
  `;
  const ICON = (name) => `<ha-icon icon="${name}"></ha-icon>`;
  const SOURCES = [
    ...GROUPS.map((g) => ({ key: g.key, label: g.label, icon: "mdi:radio-tower", color: "#3b6fb6" })),
    { key: "favs", label: "Favorites", icon: "mdi:playlist-star", color: "#c48a00" },
    { key: "search", label: "Search Results", icon: "mdi:magnify", color: "#555555" },
  ];
  const setIcon = (el, name) => { if (el && el.icon !== name) { el.setAttribute("icon", name); el.icon = name; } };

  // ---- Visualizers -------------------------------------------------------------------
  // Browsers can't read the sound of streams from other sites, so the visualizers
  // follow a simulated signal: lively while a station plays, silent when stopped.
  const SIG = { bands: new Float32Array(32), peaks: new Float32Array(32), lv: [0, 0], t: 0, kick: 0 };
  // Advances the simulated audio signal for the visualizers.
  function sigStep(dt, live) {
    SIG.t += dt;
    const t = SIG.t, period = 32, ph = (t % period) / period;
    const kick = live ? Math.exp(-ph * 9) : 0;
    const snare = live ? Math.exp(-(((t + period / 2) % period) / period) * 12) : 0;
    const hat = live && Math.random() < 0.3 ? Math.random() : 0;
    SIG.kick = kick;
    let sum = 0;
    for (let i = 0; i < 32; i++) {
      const shape = Math.exp(-i / 11) * 0.7 + 0.18;
      const wob = 0.55 + 0.45 * Math.sin(t * (0.015 + i * 0.0013) + i * 0.7);
      const target = live ? Math.min(1, shape * wob + (i < 5 ? kick * 0.5 : 0) + (i > 8 && i < 18 ? snare * 0.3 : 0) + (i > 22 ? hat * 0.25 : 0) + Math.random() * 0.12) : 0;
      const b = SIG.bands[i];
      SIG.bands[i] = b + (target - b) * Math.min(1, (target > b ? 0.55 : 0.12) * dt);
      SIG.peaks[i] = Math.max(SIG.bands[i], SIG.peaks[i] - 0.012 * dt);
      sum += SIG.bands[i];
    }
    for (let c = 0; c < 2; c++) {
      const target = live ? Math.min(1, (sum / 32) * 1.6 + kick * 0.25 + (Math.random() - 0.5) * 0.1) : 0;
      SIG.lv[c] += (target - SIG.lv[c]) * Math.min(1, 0.3 * dt);
    }
  }
  // Reads the simulated waveform for the visualizers.
  function sigWave(x) {
    let y = 0;
    for (let i = 1; i < 32; i += 3) y += SIG.bands[i] * Math.sin(x * (i * 0.9 + 1) + SIG.t * (0.2 + i * 0.03)) / (1 + i * 0.15);
    return y * 0.6;
  }
  const fit = (g, text, w) => { if (g.measureText(text).width <= w) return text; while (text.length > 1 && g.measureText(text + "…").width > w) text = text.slice(0, -1); return text + "…"; };
  const VIZ = [
    { name: "Bar Spectrum", draw(g, W, H) {
      g.fillStyle = "#000000"; g.fillRect(0, 0, W, H);
      const n = 32, gap = 3, bw = (W - gap * (n + 1)) / n, top = 10, span = H - top - 8;
      const grad = g.createLinearGradient(0, H - 8, 0, top);
      grad.addColorStop(0, "#3dd35a"); grad.addColorStop(0.6, "#ffd23f"); grad.addColorStop(1, "#ff4a3a");
      for (let i = 0; i < n; i++) {
        const x = gap + i * (bw + gap), h = SIG.bands[i] * span;
        g.fillStyle = grad;
        for (let y = 0; y < h; y += 6) g.fillRect(x, H - 8 - y - 4, bw, 4);
        g.fillStyle = "#ffffff"; g.fillRect(x, H - 8 - SIG.peaks[i] * span - 2, bw, 2);
      }
    } },
    { name: "Oscilloscope", draw(g, W, H) {
      g.fillStyle = "#001a0a"; g.fillRect(0, 0, W, H);
      g.strokeStyle = "rgba(0,255,100,0.13)"; g.lineWidth = 1; g.beginPath();
      for (let x = 0; x <= W; x += W / 10) { g.moveTo(x, 0); g.lineTo(x, H); }
      for (let y = 0; y <= H; y += H / 8) { g.moveTo(0, y); g.lineTo(W, y); }
      g.stroke();
      g.strokeStyle = "#5cff7a"; g.lineWidth = 2; g.shadowColor = "#5cff7a"; g.shadowBlur = 8; g.beginPath();
      for (let x = 0; x <= W; x += 2) { const y = H / 2 - sigWave((x / W) * 12) * H * 0.45; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke(); g.shadowBlur = 0;
    } },
    { name: "Level Meters", draw(g, W, H) {
      g.fillStyle = "#151515"; g.fillRect(0, 0, W, H);
      const mw = Math.min((W - 36) / 2, (H - 30) * 1.6), mh = mw / 1.6;
      ["L", "R"].forEach((ch, c) => {
        const x = W / 2 + (c ? 6 : -6 - mw), y = (H - mh) / 2;
        g.fillStyle = "#ffd88a"; g.beginPath(); g.roundRect(x, y, mw, mh, 8); g.fill();
        g.strokeStyle = "#6b4a10"; g.lineWidth = 2; g.stroke();
        const cx = x + mw / 2, cy = y + mh * 0.95, r = mh * 0.72, a0 = -Math.PI * 0.78, a1 = -Math.PI * 0.22;
        g.lineWidth = 2; g.strokeStyle = "#2b2111"; g.beginPath(); g.arc(cx, cy, r, a0, a0 + (a1 - a0) * 0.72); g.stroke();
        g.strokeStyle = "#c8201c"; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r, a0 + (a1 - a0) * 0.72, a1); g.stroke();
        g.fillStyle = "#2b2111"; g.font = `${Math.max(9, mh * 0.09)}px 'Lucida Grande', Verdana, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
        ["-20", "-10", "-5", "-3", "0", "+3"].forEach((lab, k) => {
          const f = [0, 0.3, 0.52, 0.63, 0.72, 1][k], a = a0 + (a1 - a0) * f;
          g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6));
          g.strokeStyle = f >= 0.72 ? "#c8201c" : "#2b2111"; g.lineWidth = 1.5; g.stroke();
          g.fillStyle = f >= 0.72 ? "#c8201c" : "#2b2111"; g.fillText(lab, cx + Math.cos(a) * (r + 15), cy + Math.sin(a) * (r + 15));
        });
        g.fillStyle = "#2b2111"; g.font = `bold ${Math.max(10, mh * 0.13)}px 'Lucida Grande', Verdana, sans-serif`; g.fillText("VU", cx, y + mh * 0.62);
        g.font = `${Math.max(9, mh * 0.1)}px 'Lucida Grande', Verdana, sans-serif`; g.fillText(ch, x + 14, y + mh - 12);
        const a = a0 + (a1 - a0) * Math.min(1, SIG.lv[c] * 0.95);
        g.strokeStyle = "#111111"; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05); g.stroke();
        g.fillStyle = SIG.lv[c] > 0.8 ? "#ff3a2a" : "#5a1a14"; g.beginPath(); g.arc(x + mw - 14, y + 14, 5, 0, 6.283); g.fill();
      });
      g.textAlign = "left";
    } },
    { name: "Spectrogram", draw(g, W, H, vz, dt, live, cv) {
      if (!vz.sgInit) { g.fillStyle = "#000014"; g.fillRect(0, 0, W, H); vz.sgInit = true; }
      const step = 2;
      g.drawImage(cv, 0, 0, cv.width, cv.height, -step, 0, W, H);
      const bh = H / 32;
      for (let i = 0; i < 32; i++) {
        const v = SIG.bands[i];
        g.fillStyle = `hsl(${240 - v * 240}, 100%, ${8 + v * 52}%)`;
        g.fillRect(W - step, H - (i + 1) * bh, step, bh + 1);
      }
    } },
    { name: "Milkdrop", draw(g, W, H, vz, dt, live, cv) {
      if (!vz.mdInit) { g.fillStyle = "#000000"; g.fillRect(0, 0, W, H); vz.mdInit = true; vz.hue = 0; }
      const bass = SIG.bands[1];
      g.save(); g.globalAlpha = 0.93;
      g.translate(W / 2, H / 2); g.rotate((0.005 + bass * 0.02) * dt); g.scale(1 + 0.022 * dt, 1 + 0.022 * dt); g.translate(-W / 2, -H / 2);
      g.drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, W, H);
      g.restore();
      g.fillStyle = "rgba(0,0,0,0.06)"; g.fillRect(0, 0, W, H);
      vz.hue = (vz.hue + 0.8 * dt) % 360;
      const R = Math.min(W, H) * 0.22;
      g.lineWidth = 2;
      for (let k = 0; k < 2; k++) {
        g.strokeStyle = `hsl(${(vz.hue + k * 160) % 360}, 100%, 62%)`; g.beginPath();
        for (let a = 0; a <= 6.3; a += 0.05) {
          const r = R * (1 + sigWave(a * 3 + k) * 0.7 + bass * 0.35) * (k ? 0.6 : 1);
          const x = W / 2 + Math.cos(a + SIG.t * 0.01) * r, y = H / 2 + Math.sin(a + SIG.t * 0.01) * r;
          if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath(); g.stroke();
      }
      if (live && Math.random() < 0.3) {
        g.fillStyle = `hsl(${(vz.hue + 90) % 360}, 100%, 70%)`;
        g.beginPath(); g.arc(W / 2 + (Math.random() - 0.5) * W * 0.6, H / 2 + (Math.random() - 0.5) * H * 0.6, 2 + SIG.kick * 4, 0, 6.283); g.fill();
      }
    } },
    { name: "Cassette", draw(g, W, H, vz, dt, live) {
      // Fills the whole screen; positions are fractions of the width/height, reels stay round.
      vz.reel = (vz.reel || 0) + (live ? 0.05 * dt : 0);
      vz.tape = ((vz.tape == null ? 0.3 : vz.tape) + (live ? 0.00006 * dt : 0)) % 1;
      const F = "'Helvetica Neue', Helvetica, Arial, sans-serif";
      const X = (f) => f * W, Y = (f) => f * H;
      const st = P.station;
      // Cream label: rows stacked tightly (no empty row when there's no description)
      const rows = [[(st ? st.name : "Radio").toUpperCase(), 0.068, "#4a4a48"]];
      if (st && st.desc) rows.push([st.desc.toUpperCase(), 0.056, "#4a4a48"]);
      rows.push([live ? "STEREO · ON AIR" : "STEREO", 0.046, "#6a6a66"]);
      const top = 0.085, step = 0.085, b0f = Math.max(0.27, top + (rows.length - 1) * step + 0.075);
      g.fillStyle = "#f3f0e4"; g.fillRect(0, 0, W, H);
      g.textBaseline = "middle"; g.textAlign = "left";
      g.fillStyle = "#8a8a86"; g.font = `${Math.max(8, H * 0.032)}px ${F}`; g.fillText("INDEX", X(0.045), Y(top));
      rows.forEach(([t, sz, col], i) => {
        g.fillStyle = col; g.font = `${Math.max(9, H * sz)}px ${F}`;
        g.fillText(fit(g, t, X(0.72)), X(0.22), Y(top + i * step));
      });
      g.fillStyle = "#2a2a2a"; g.fillRect(0, Y(b0f - 0.03), W, Math.max(1.5, H * 0.006));
      // Green band
      const b0 = Y(b0f), b1 = Y(0.79);
      g.fillStyle = "#44e070"; g.fillRect(0, b0, W, b1 - b0);
      const w0 = X(0.115), w1 = X(0.9), t0 = b0 + Y(0.035), t1 = Y(0.755);
      g.fillStyle = "#2c7a47"; g.font = `${Math.max(16, H * 0.15)}px ${F}`; g.fillText("A", X(0.025), (t0 + t1) / 2 - Y(0.02));
      g.font = `${Math.max(7, H * 0.03)}px ${F}`; g.fillText("SIDE", X(0.028), (t0 + t1) / 2 + Y(0.1));
      // Black tape window
      g.fillStyle = "#050505"; g.fillRect(w0, t0, w1 - w0, t1 - t0);
      const cy = (t0 + t1) / 2, cxL = X(0.28), cxR = X(0.735);
      const R = Math.min((t1 - t0) * 0.36, (cxR - cxL) * 0.2);
      // Center window: tape packs winding from one reel to the other
      const m0 = X(0.385), m1 = X(0.63), n0 = t0 + (t1 - t0) * 0.12, n1 = t1 - (t1 - t0) * 0.12;
      g.save(); g.beginPath(); g.rect(m0, n0, m1 - m0, n1 - n0); g.clip();
      const mg = g.createLinearGradient(0, n0, 0, n1); mg.addColorStop(0, "#b7bcc1"); mg.addColorStop(1, "#8e9398");
      g.fillStyle = mg; g.fillRect(m0, n0, m1 - m0, n1 - n0);
      g.fillStyle = "#4d5257";
      g.beginPath(); g.arc(cxL, cy, R * (1.25 + (1 - vz.tape) * 1.6), 0, 6.283); g.fill();
      g.beginPath(); g.arc(cxR, cy, R * (1.25 + vz.tape * 1.6), 0, 6.283); g.fill();
      g.fillStyle = "#1a1a1a";
      const lw = Math.max(1.5, H * 0.005);
      g.fillRect(m0 + (m1 - m0) * 0.12, cy - lw / 2, (m1 - m0) * 0.76, lw);
      for (const [f, hgt] of [[0.3, 0.6], [0.5, 1], [0.7, 0.6]]) g.fillRect(m0 + (m1 - m0) * f - lw / 2, cy - (n1 - n0) * hgt / 2, lw, (n1 - n0) * hgt);
      g.restore();
      // Reels: white rings with six teeth, turning while a station plays
      for (const cx of [cxL, cxR]) {
        g.fillStyle = "#050505"; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill();
        g.strokeStyle = "#f5f5f5"; g.lineWidth = R * 0.2; g.beginPath(); g.arc(cx, cy, R * 0.9, 0, 6.283); g.stroke();
        g.save(); g.translate(cx, cy); g.rotate(vz.reel);
        g.fillStyle = "#f5f5f5";
        for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.fillRect(-R * 0.12, -R * 0.84, R * 0.24, R * 0.26); }
        g.restore();
      }
      // Dark lower edge
      g.fillStyle = "#101010"; g.fillRect(0, b1, W, H - b1);
    } },
  ];

  // The iTunes window card.
  class RetroRadioCard extends HTMLElement {
    setConfig(config) {
      this._config = { title: "Radio", icon: "mdi:radio", ...(config || {}) };
      if (this._win) { const t = this._win.querySelector(".ttl"); if (t) t.textContent = this._config.title || "Radio"; }
    }
    set hass(h) { this._hass = h; }
    getCardSize() { return 8; }
    getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }
    static getStubConfig() { return {}; }

    connectedCallback() {
      if (!this._win) this._render();
      this._onChange = () => this._refresh();
      window.addEventListener(CHANGED, this._onChange);
      this._timer = setInterval(() => this._refreshClock(), 1000);
      this._refresh();
    }
    disconnectedCallback() { window.removeEventListener(CHANGED, this._onChange); clearInterval(this._timer); this._vizStop(); }

    _render() {
      const sr = this.shadowRoot || this.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = CSS;
      const card = document.createElement("ha-card");
      const win = document.createElement("div");
      win.className = "jb";
      const m = metal();
      if (m) win.style.setProperty("--metal", `url(${m})`);
      win.innerHTML = `
        <div class="tbar"><div class="lights"><span class="gd r" title="Close"></span><span class="gd y"></span><span class="gd g" title="Zoom: switch between the full and compact player"></span></div><span class="ttl"></span></div>
        <div class="top">
          <div class="transport">
            <div class="tbtns">
              <div class="rb sm prev" title="Previous station">${ICON("mdi:rewind")}</div>
              <div class="rb lg play" title="Play / Stop">${ICON("mdi:play")}</div>
              <div class="rb sm next" title="Next station">${ICON("mdi:fast-forward")}</div>
            </div>
            <div class="vol"><span class="mute" title="Mute">${ICON("mdi:volume-low")}</span><input type="range" min="0" max="100" step="1" aria-label="Volume">${ICON("mdi:volume-high")}</div>
          </div>
          <div class="lcd"><span class="note">${ICON("mdi:music-note")}</span>
            <div class="l1"></div><div class="l2"></div><div class="l3"><span class="s"></span><span class="bar"><i></i></span><span class="clock"></span></div>
            <div class="lv"><i></i><i></i><i></i><i></i><i></i></div>
            <div class="eq">${"<i></i>".repeat(16)}</div></div>
          <div class="right">
            <div class="lab"><div class="sfield">${ICON("mdi:magnify")}<input type="search" placeholder="" aria-label="Search stations"></div><span class="rlabel">Search</span></div>
            <div class="lab"><div class="rb fav" title="Add to Favorites">${ICON("mdi:star-outline")}</div><span class="rlabel">Favorite</span></div>
          </div>
        </div>
        <div class="body">
          <div class="pnl src"><div class="hdr">Source</div></div>
          <div class="pnl main">
            <div class="hdr cols"><div></div><div class="sorted">Stream</div><div class="dcol">Description</div><div>★</div></div>
            <div class="rows"></div>
            <canvas class="viz" title="Click for the next visualizer"></canvas>
          </div>
        </div>
        <div class="bottom">
          <div class="grp">
            <div class="sq add" title="Add this station to Favorites">${ICON("mdi:plus")}</div>
            <div class="sq shuf" title="Play a random station from this source">${ICON("mdi:shuffle-variant")}</div>
            <div class="sq rep" title="Reconnect the stream">${ICON("mdi:repeat")}</div>
          </div>
          <span class="count"></span>
          <div class="grp">
            <div class="sq eqb" title="Level meters in the display">${ICON("mdi:tune-vertical")}</div>
            <div class="sq vizb" title="Show / hide the visualizer (click the picture for the next one)">${ICON("mdi:flare")}</div>
            <div class="sq ej" title="Stop">${ICON("mdi:eject")}</div>
          </div>
        </div>`;
      card.appendChild(win);
      sr.append(style, card);
      win.querySelectorAll("ha-icon").forEach((i) => { i.icon = i.getAttribute("icon"); });
      this._win = win;
      win.querySelector(".ttl").textContent = this._config.title || "Radio";
      if (lsGet("m3-radio-mini") === "1") win.classList.add("mini");
      win.querySelector(".gd.r").addEventListener("click", (e) => { e.stopPropagation(); if (window.__m3HideCard) window.__m3HideCard(this); });
      win.querySelector(".gd.g").addEventListener("click", () => {
        const on = !win.classList.contains("mini"); win.classList.toggle("mini", on); lsSet("m3-radio-mini", on ? "1" : "0");
      });

      const src = win.querySelector(".src");
      for (const s of SOURCES) {
        const it = document.createElement("div");
        it.className = "it"; it.dataset.tab = s.key;
        it.innerHTML = `${ICON(s.icon)}<span></span>`;
        const ic = it.querySelector("ha-icon"); ic.icon = s.icon; ic.style.color = s.color;
        it.querySelector("span").textContent = s.label;
        it.addEventListener("click", () => { lsSet("m3-radio-tab", s.key); this._fillList(); });
        src.appendChild(it);
      }
      const startOrStop = () => {
        if (P.state !== "stopped" && P.state !== "error") stop();
        else if (P.station) play(P.station);
        else play(PRESETS[GROUPS[0].stations[0][0]]);
      };
      win.querySelector(".play").addEventListener("click", startOrStop);
      const step = (d) => {
        const list = this._currentList();
        if (!list.length) return;
        const i = P.station ? list.findIndex((s) => s.id === P.station.id) : -1;
        play(list[(i + d + list.length) % list.length]);
      };
      win.querySelector(".prev").addEventListener("click", () => step(-1));
      win.querySelector(".next").addEventListener("click", () => step(1));
      const favNow = () => { if (P.station) toggleFav(P.station); if (this._tab() === "favs") this._fillList(); };
      win.querySelector(".fav").addEventListener("click", favNow);
      win.querySelector(".add").addEventListener("click", () => { if (P.station && !isFav(P.station.id)) favNow(); });
      win.querySelector(".shuf").addEventListener("click", () => {
        const list = this._currentList().filter((s) => !P.station || s.id !== P.station.id);
        if (list.length) play(list[Math.floor(Math.random() * list.length)]);
      });
      win.querySelector(".rep").addEventListener("click", () => { if (P.station) play(P.station); });
      win.querySelector(".ej").addEventListener("click", () => stop());
      win.querySelector(".eqb").addEventListener("click", () => { lsSet("m3-radio-eq", lsGet("m3-radio-eq", "0") === "1" ? "0" : "1"); this._refresh(); });
      win.querySelector(".vizb").addEventListener("click", () => this._vizToggle());
      win.querySelector(".viz").addEventListener("click", () => this._vizNext());
      const range = win.querySelector("input[type=range]");
      range.value = String(Math.round(P.audio.volume * 100));
      range.addEventListener("input", () => {
        P.audio.volume = range.value / 100; P.audio.muted = false;
        lsSet("m3-radio-volume", String(P.audio.volume)); lsSet("m3-radio-muted", "0"); this._refresh();
      });
      win.querySelector(".mute").addEventListener("click", () => { P.audio.muted = !P.audio.muted; lsSet("m3-radio-muted", P.audio.muted ? "1" : "0"); this._refresh(); });
      const input = win.querySelector(".sfield input");
      input.value = this._q || "";
      input.addEventListener("keydown", async (e) => {
        e.stopPropagation();
        if (e.key !== "Enter") return;
        const q = input.value.trim();
        if (!q) return;
        this._q = q; lsSet("m3-radio-tab", "search");
        this._msg = "Searching…"; this._results = []; this._fillList();
        try { this._results = await search(q); this._msg = this._results.length ? "" : "No stations found."; }
        catch (err) { this._msg = "Couldn't reach the Radio Browser directory."; }
        this._fillList();
      });
      this._fillList();
    }

    // Visualizer: the button shows / hides it; clicking the picture moves to the next one.
    _vizToggle() {
      const on = !this._win.classList.contains("vizon");
      this._win.classList.toggle("vizon", on);
      this._win.querySelector(".vizb").classList.toggle("on", on);
      if (on) this._vizStart(); else this._vizStop();
    }
    _vizNext() {
      const vz = this._vz;
      if (!vz) return;
      vz.mode = (vz.mode + 1) % VIZ.length;
      lsSet("m3-radio-viz", String(vz.mode));
      vz.shownAt = performance.now(); vz.sgInit = false; vz.mdInit = false;
    }
    _vizStart() {
      const cv = this._win.querySelector(".viz");
      const g = cv.getContext("2d");
      const saved = parseInt(lsGet("m3-radio-viz", "0"), 10) || 0;
      this._vz = this._vz || { mode: Math.min(Math.max(saved, 0), VIZ.length - 1) };
      const vz = this._vz;
      vz.shownAt = performance.now(); vz.sgInit = false; vz.mdInit = false;
      let last = 0;
      const frame = (now) => {
        this._vizRaf = requestAnimationFrame(frame);
        if (document.hidden) { last = 0; return; }
        const dt = last ? Math.min(3, (now - last) / 16.67) : 1;
        last = now;
        const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; vz.sgInit = false; vz.mdInit = false; }
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const W = r.width, H = r.height, live = P.state === "playing";
        sigStep(dt, live);
        VIZ[vz.mode].draw(g, W, H, vz, dt, live, cv);
        // The visualizer's name, shown briefly after switching
        const age = now - vz.shownAt;
        if (age < 1800) {
          g.save(); g.globalAlpha = Math.min(1, (1800 - age) / 400);
          g.font = "11px 'Lucida Grande', Verdana, sans-serif"; g.textBaseline = "middle"; g.textAlign = "left";
          const label = `${VIZ[vz.mode].name}  (${vz.mode + 1}/${VIZ.length})`;
          const tw = g.measureText(label).width;
          g.fillStyle = "rgba(0,0,0,0.65)"; g.fillRect(6, 6, tw + 14, 20);
          g.fillStyle = "#ffffff"; g.fillText(label, 13, 16);
          g.restore();
        }
      };
      cancelAnimationFrame(this._vizRaf);
      this._vizRaf = requestAnimationFrame(frame);
    }
    _vizStop() { cancelAnimationFrame(this._vizRaf); this._vizRaf = 0; }

    _tab() { return lsGet("m3-radio-tab", "soma"); }
    _currentList() {
      const tab = this._tab();
      if (tab === "favs") return favs();
      if (tab === "search") return this._results || [];
      const g = GROUPS.find((x) => x.key === tab);
      return g ? g.stations.map(([id]) => PRESETS[id]) : [];
    }

    _fillList() {
      const rows = this._win.querySelector(".rows");
      rows.textContent = "";
      const tab = this._tab();
      let msg = this._msg && tab === "search" ? this._msg : "";
      if (tab === "search" && !this._results && !msg) msg = "Type a station name in the Search field and press Return.";
      if (tab === "favs" && !favs().length) msg = "No favorites yet — choose a station and click Favorite or +.";
      if (msg) { const m = document.createElement("div"); m.className = "msg"; m.textContent = msg; rows.appendChild(m); }
      for (const st of this._currentList()) {
        const el = document.createElement("div");
        el.className = "row"; el.dataset.id = st.id; el.title = st.desc ? `${st.name} — ${st.desc}` : st.name;
        el.innerHTML = `<span class="spk"></span><span class="n"></span><span class="d"></span><span class="star" title="Favorite">${ICON("mdi:star-outline")}</span>`;
        el.querySelector(".n").textContent = st.name;
        el.querySelector(".d").textContent = st.desc || "";
        el.querySelector(".star ha-icon").icon = "mdi:star-outline";
        el.addEventListener("click", () => play(st));
        el.querySelector(".star").addEventListener("click", (e) => { e.stopPropagation(); toggleFav(st); if (this._tab() === "favs") this._fillList(); });
        rows.appendChild(el);
      }
      this._refresh();
    }

    _refreshClock() {
      const c = this._win && this._win.querySelector(".clock");
      if (!c) return;
      if (P.state === "playing" && P.started) {
        const s = Math.floor((Date.now() - P.started) / 1000);
        c.textContent = `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ":" : ""}${Math.floor(s / 60) % 60}:${String(s % 60).padStart(2, "0")}`;
      } else c.textContent = "";
    }

    _refresh() {
      const w = this._win;
      if (!w) return;
      const st = P.station;
      const live = P.state === "playing" || P.state === "connecting" || P.state === "buffering";
      w.classList.toggle("playing", P.state === "playing");
      const eq = lsGet("m3-radio-eq", "0") === "1";
      w.classList.toggle("eqmode", eq);
      w.querySelector(".eqb").classList.toggle("on", eq);
      w.querySelector(".lcd .l1").textContent = st ? st.name : "Radio";
      w.querySelector(".lcd .l2").textContent = st ? st.desc || "" : "Choose a stream to listen";
      const label = { stopped: st ? "Stopped" : "Ready", connecting: "Connecting…", buffering: "Buffering…", playing: "Elapsed Time:", error: "Couldn't play this stream" }[P.state] || "";
      const s = w.querySelector(".lcd .s");
      s.textContent = label; s.className = "s" + (P.state === "error" ? " err" : "");
      w.querySelector(".lcd .bar").style.display = live ? "" : "none";
      setIcon(w.querySelector(".play ha-icon"), live ? "mdi:pause" : "mdi:play");
      setIcon(w.querySelector(".fav ha-icon"), st && isFav(st.id) ? "mdi:star" : "mdi:star-outline");
      setIcon(w.querySelector(".mute ha-icon"), P.audio.muted || P.audio.volume === 0 ? "mdi:volume-off" : "mdi:volume-low");
      const tab = this._tab();
      w.querySelectorAll(".src .it").forEach((b) => b.classList.toggle("sel", b.dataset.tab === tab));
      const list = this._currentList();
      w.querySelector(".bottom .count").textContent = list.length ? `${list.length} stream${list.length === 1 ? "" : "s"}` : "";
      w.querySelectorAll(".row").forEach((el) => {
        const on = !!st && el.dataset.id === st.id;
        el.classList.toggle("sel", on);
        const spk = el.querySelector(".spk");
        const want = on && live ? "mdi:volume-high" : "";
        if ((spk.dataset.ic || "") !== want) { spk.dataset.ic = want; spk.innerHTML = want ? ICON(want) : ""; const i = spk.querySelector("ha-icon"); if (i) i.icon = want; }
        const star = el.querySelector(".star"), f = isFav(el.dataset.id);
        star.classList.toggle("on", f);
        setIcon(star.querySelector("ha-icon"), f ? "mdi:star" : "mdi:star-outline");
      });
      this._refreshClock();
    }
  }

  if (!customElements.get("platinum-itunes-2-card")) customElements.define("platinum-itunes-2-card", RetroRadioCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "platinum-itunes-2-card", name: "Platinum iTunes 2", description: "Internet radio that plays in this browser: presets, Radio Browser search and favorites." });
})();
