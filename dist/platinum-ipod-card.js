/*
 * Pocket Media Card — a retro click-wheel music player for Home Assistant
 * Browses Home Assistant's /media folder (media_source) and plays audio
 * on any media_player, or right in this browser ("This Device").
 *
 *   type: custom:platinum-ipod-card
 *   entity: media_player.living_room_speaker     # default speaker (or "browser")
 *
 * Other resources can drive it:
 *   window.dispatchEvent(new CustomEvent("pocket-media-command", { detail: { cmd: "playpause" | "next" | "prev" } }))
 *   window.__pocketMedia  -> the shared player (current track, state())
 *   "pocket-media-changed" window event fires when playback changes.
 */
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-ipod-card.js?v=N.
// Defines card types: custom:platinum-ipod-card.
// Depends on: Home Assistant media_source (/media) and media players; made in another chat.
// Saved settings (localStorage / Home Assistant user data): m3-radio-favs.
//
// Code map (in file order):
//   silentWavUrl — A tiny silent audio clip used to unlock browser audio on first tap.
//   PocketPlayer — Playback engine (this browser or a Home Assistant media player).
//   PocketMediaCard — The click-wheel iPod card UI.
//
// Debugging:
//   • Card type custom:platinum-ipod-card; its saved settings keep the old pocket-media names
//     on purpose.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────


const PMC_VERSION = "1.21.1-classic";
const ROW_H = 31;          // px per menu row
const VISIBLE = 5;         // rows visible on the screen
const TICK_DEG = 15;       // degrees of wheel rotation per scroll step
const BROWSER = "browser"; // target id for in-browser playback
const F = { PAUSE: 1, SEEK: 2, VOLUME_SET: 4, PREV: 16, NEXT: 32, STOP: 4096, PLAY_MEDIA: 512, PLAY: 16384 };
const AUDIO_EXT = /\.(mp3|flac|m4a|aac|ogg|oga|opus|wav|wma|aiff?|alac|mka)$/i;
// Repeat modes, in the order the Repeat setting cycles through them.
const REPEAT = { off: "Off", all: "All", one: "One", shuffle: "Shuffle" };
const repeatMode = (v) => (v === "1" ? "all" : REPEAT[v] ? v : "off"); // "1" = the old on/off setting
const isAudioItem = (c, all) => {
  if (all) return true;
  const t = String(c.media_content_type || "");
  return t.startsWith("audio") || ["music", "track", "podcast", "album"].includes(c.media_class) || AUDIO_EXT.test(c.title || "");
};

const ICON = {
  play: '<svg viewBox="0 0 10 10"><path d="M2 1l7 4-7 4z"/></svg>',
  pause: '<svg viewBox="0 0 10 10"><path d="M2 1h2.3v8H2zM5.7 1H8v8H5.7z"/></svg>',
  menu: '<span class="menu-lbl">MENU</span><svg class="menu-arc" viewBox="0 0 200 70"><defs><path id="pmc-menu-arc" d="M 38,56 A 78,78 0 0,1 162,56"/></defs><text><textPath href="#pmc-menu-arc" startOffset="50%" text-anchor="middle">MENU</textPath></text></svg>',
  next: '<svg viewBox="0 0 18 10"><path d="M1 1l6 4-6 4zM7 1l6 4-6 4zM14 1h2v8h-2z"/></svg>',
  prev: '<svg viewBox="0 0 18 10"><path d="M17 1l-6 4 6 4zM11 1L5 5l6 4zM2 1h2v8H2z"/></svg>',
  pp: '<svg viewBox="0 0 20 10"><path d="M1 1l6 4-6 4zM11 1h2.4v8H11zM15.6 1H18v8h-2.4z"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 6 10"><path d="M1 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  check: '<svg class="chk" viewBox="0 0 10 10"><path d="M1 5.5l2.5 2.5L9 2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  note: '<svg class="chk" viewBox="0 0 10 10"><path d="M4 1h5v2H5.5v4.5A1.8 1.8 0 1 1 4 5.8z"/></svg>',
  spk: '<svg viewBox="0 0 12 12"><path d="M1 4h2.5L7 1v10L3.5 8H1z"/><path d="M8.5 3.5a3.5 3.5 0 0 1 0 5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  art: '<svg viewBox="0 0 24 24"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>',
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fmt = (s) => {
  if (s == null || !isFinite(s)) return "--:--";
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};
const LS = "pocket-media-card:";
const lsGet = (k) => { try { return localStorage.getItem(LS + k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(LS + k, v); } catch (e) { /* ignore */ } };
// Favorites (kept per browser): [{ id, label, type, folder, thumb }]
const favLoad = () => { try { const v = JSON.parse(lsGet("favorites")); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const favSave = (list) => lsSet("favorites", JSON.stringify(list.slice(0, 500)));
// Playlists (kept per browser): [{ id, name, tracks: [{ id, label, type, folder, thumb }] }]
const plLoad = () => { try { const v = JSON.parse(lsGet("playlists")); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const plSave = (list) => lsSet("playlists", JSON.stringify(list));
const trackRef = (t) => ({ id: t.id, label: t.label, type: t.type, folder: t.folder, thumb: t.thumb });
// Internet radio: the same stations as the Retro Radio card, plus its starred stations
// (m3-radio-favs) when they're saved in this browser. [name, description, stream URL]
const somafm = (id) => `https://ice2.somafm.com/${id}-128-mp3`;
const RADIO = [
  { label: "SomaFM", stations: [
    ["Groove Salad", "Ambient & downtempo", somafm("groovesalad")],
    ["Groove Salad Classic", "Early-2000s ambient", somafm("gsclassic")],
    ["Vaporwaves", "Vaporwave", somafm("vaporwaves")],
    ["Drone Zone", "Atmospheric ambient", somafm("dronezone")],
    ["Lush", "Mellow vocals & electronica", somafm("lush")],
    ["Secret Agent", "Spy lounge & soundtrack", somafm("secretagent")],
    ["Underground 80s", "New wave & synth-pop", somafm("u80s")],
    ["Left Coast 70s", "Mellow 70s rock", somafm("seventies")],
    ["Indie Pop Rocks!", "Indie pop", somafm("indiepop")],
    ["Deep Space One", "Deep ambient space", somafm("deepspaceone")],
    ["Space Station Soma", "Spaced-out electronica", somafm("spacestation")],
    ["Beat Blender", "Deep house & downtempo", somafm("beatblender")],
    ["Boot Liquor", "Americana roots", somafm("bootliquor")],
    ["Christmas Lounge", "Holiday chill", somafm("christmas")],
  ] },
  { label: "Bay Area", stations: [
    ["KQED 88.5", "NPR · San Francisco", "https://streams.kqed.org/kqedradio?onsite=true"],
    ["KALW 91.7", "Public radio · San Francisco", "https://kalw-live.streamguys1.com/kalw"],
    ["KPFA 94.1", "Community radio · Berkeley", "https://streams.kpfa.org:8443/kpfa"],
    ["KALX 90.7", "UC Berkeley college radio", "https://stream.kalx.berkeley.edu:8443/kalx-128.mp3"],
    ["KFJC 89.7", "Foothill College", "https://netcast.kfjc.org/kfjc-128k-mp3"],
  ] },
  { label: "Jazz & Classical", stations: [
    ["KCSM Jazz 91.1", "Jazz · San Mateo", "https://ice7.securenetsystems.net/KCSM2"],
    ["Jazz24", "Jazz · Seattle", "https://knkx-live-a.edge.audiocdn.com/6285_128k"],
    ["WBGO Jazz 88.3", "Jazz · Newark", "https://ais-sa8.cdnstream1.com/3629_128.mp3"],
    ["KDFC 90.3", "Classical · San Francisco", "https://playerservices.streamtheworld.com/api/livestream-redirect/KDFCFMAAC96.aac"],
    ["KUSC 91.5", "Classical · Los Angeles", "https://playerservices.streamtheworld.com/api/livestream-redirect/KUSCAAC64.aac"],
    ["WQXR 105.9", "Classical · New York", "https://stream.wqxr.org/wqxr"],
  ] },
];
const radioStars = () => {
  try {
    const v = JSON.parse(localStorage.getItem("m3-radio-favs"));
    return (Array.isArray(v) ? v : []).map((s) => [s.name, s.desc || "", (s.urls || [])[0]]).filter((x) => x[0] && x[2]);
  } catch (e) { return []; }
};

// A tiny silent WAV, played once inside a tap so phones (iOS especially) allow
// this page to start audio later without another tap.
function silentWavUrl() {
  const n = 800, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  w(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

const _artCache = new Map();
async function extractEmbeddedArt(url) {
  if (!url) return "";
  if (_artCache.has(url)) return _artCache.get(url);
  try {
    const res = await fetch(url, { headers: { Range: "bytes=0-524287" } });
    const buf = await res.arrayBuffer();
    const u8 = new Uint8Array(buf);
    const dv = new DataView(buf);

    // 1. MP3 ID3v2 APIC frame
    if (u8.length > 10 && u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) {
      const ver = u8[3];
      const tagSize = ((u8[6] & 0x7f) << 21) | ((u8[7] & 0x7f) << 14) | ((u8[8] & 0x7f) << 7) | (u8[9] & 0x7f);
      let pos = 10;
      const limit = Math.min(u8.length, tagSize + 10);
      while (pos + 10 < limit) {
        const id = String.fromCharCode(u8[pos], u8[pos + 1], u8[pos + 2], u8[pos + 3]);
        if (!/^[A-Z0-9]{4}$/.test(id)) break;
        const fSize = ver === 4
          ? ((u8[pos + 4] & 0x7f) << 21) | ((u8[pos + 5] & 0x7f) << 14) | ((u8[pos + 6] & 0x7f) << 7) | (u8[pos + 7] & 0x7f)
          : dv.getUint32(pos + 4);
        if (fSize <= 0 || pos + 10 + fSize > limit) break;
        if (id === "APIC") {
          let p = pos + 10;
          const enc = u8[p++];
          let mimeEnd = p;
          while (mimeEnd < pos + 10 + fSize && u8[mimeEnd] !== 0) mimeEnd++;
          const mime = String.fromCharCode(...u8.slice(p, mimeEnd)) || "image/jpeg";
          p = mimeEnd + 2; // skip null + picture type byte
          if (enc === 1 || enc === 2) {
            while (p + 1 < pos + 10 + fSize && !(u8[p] === 0 && u8[p + 1] === 0)) p += 2;
            p += 2;
          } else {
            while (p < pos + 10 + fSize && u8[p] !== 0) p++;
            p += 1;
          }
          const imgBytes = u8.slice(p, pos + 10 + fSize);
          if (imgBytes.length > 32) {
            const blobUrl = URL.createObjectURL(new Blob([imgBytes], { type: mime }));
            _artCache.set(url, blobUrl);
            return blobUrl;
          }
        }
        pos += 10 + fSize;
      }
    }

    // 2. MP4 / M4A / ALAC 'covr' atom
    const text = new TextDecoder("latin1").decode(u8);
    const covrIdx = text.indexOf("covr");
    if (covrIdx >= 4 && covrIdx + 20 < u8.length) {
      const dataIdx = text.indexOf("data", covrIdx);
      if (dataIdx >= 4 && dataIdx + 12 < u8.length) {
        const atomSize = dv.getUint32(dataIdx - 4);
        const typeFlag = dv.getUint32(dataIdx + 4);
        const mime = typeFlag === 14 ? "image/png" : "image/jpeg";
        const start = dataIdx + 12;
        const end = Math.min(u8.length, dataIdx - 4 + atomSize);
        if (end - start > 32) {
          const blobUrl = URL.createObjectURL(new Blob([u8.slice(start, end)], { type: mime }));
          _artCache.set(url, blobUrl);
          return blobUrl;
        }
      }
    }
  } catch (e) { /* ignore range/CORS errors */ }
  _artCache.set(url, "");
  return "";
}

/* ======================================================================
 * Shared player: one per browser tab, so music keeps going when you switch
 * views and other resources (e.g. a Control Strip module) can control it.
 * ==================================================================== */
class PocketPlayer {
  constructor() {
    this.hass = null;
    this.target = null;
    this.queue = [];
    this.order = [];
    this.qi = -1;
    this.current = null;
    this.settings = { shuffle: lsGet("shuffle") === "1", repeat: repeatMode(lsGet("repeat")), autoDir: lsGet("autodir") === "1", click: lsGet("click") };
    this.folderPath = null; // media-source ids from the music root down to the playing folder
    this.showAll = false;
    this.audio = null;
    this.browserLoaded = false;
    this.unlocked = false;
    this.unlocking = false;
    this.silentUrl = null;
    this.playToken = 0;
    this.userStop = false;
    this.playStarted = 0;
    this.lastState = null;
    this.browserName = "This Device";
    this.cards = new Set();
    window.addEventListener("pocket-media-command", (e) => this.command(e.detail && e.detail.cmd));
    window.addEventListener("pagehide", () => this.saveLast());
    this.last = null;    // { pos, dur } of the remembered song while it isn't playing
    this.resumeAt = 0;   // seconds to pick up from when the remembered song is played again
    // Bring back the last song (and its list) from this browser's previous visit.
    try {
      const L = JSON.parse(lsGet("last"));
      if (L && Array.isArray(L.queue) && L.queue.length) {
        this.queue = L.queue;
        this.order = Array.isArray(L.order) && L.order.length === L.queue.length ? L.order : L.queue.map((_, i) => i);
        this.qi = clamp(L.qi | 0, 0, this.queue.length - 1);
        this.current = this.queue[this.order[this.qi]] || null;
        this.folderPath = Array.isArray(L.folderPath) ? L.folderPath : null;
        this.last = { pos: +L.pos || 0, dur: +L.dur || null };
        this.resumeAt = this.last.pos;
      }
    } catch (e) { /* nothing saved yet */ }
  }

  emit(kind, msg) {
    this.cards.forEach((c) => c._onPlayer(kind, msg));
    if (kind !== "toast") window.dispatchEvent(new CustomEvent("pocket-media-changed"));
  }
  toast(m) { this.emit("toast", m); }
  isBrowser() { return this.target === BROWSER; }

  getAudio() {
    if (!this.audio) {
      const a = new Audio();
      a.preload = "auto";
      const v = parseFloat(lsGet("browser_volume"));
      a.volume = isFinite(v) ? clamp(v, 0, 1) : 0.6;
      ["play", "pause", "volumechange", "loadedmetadata", "durationchange", "seeked"].forEach((ev) =>
        a.addEventListener(ev, () => { if (!this.unlocking) this.emit("state"); }));
      // Remember how far into the song we are (every few seconds, and on pause).
      a.addEventListener("timeupdate", () => {
        if (this.browserLoaded && !this.unlocking && Date.now() - (this._savedAt || 0) > 5000) { this._savedAt = Date.now(); this.saveLast(); }
      });
      a.addEventListener("pause", () => { if (this.browserLoaded && !this.unlocking) this.saveLast(); });
      a.addEventListener("ended", () => {
        if (this.unlocking || !this.browserLoaded) return;
        this.emit("state");
        if (this.isBrowser()) this.advance(1, true);
      });
      a.addEventListener("error", () => {
        if (this.browserLoaded && !this.unlocking && a.error) this.toast("Can't play this file here");
      });
      this.audio = a;
    }
    return this.audio;
  }

  // Call from inside a tap/click.
  unlock() {
    if (this.unlocked || !this.isBrowser()) return;
    const a = this.getAudio();
    this.unlocked = true;
    if (this.browserLoaded) return;
    this.unlocking = true;
    this.silentUrl = this.silentUrl || silentWavUrl();
    a.src = this.silentUrl;
    const done = () => {
      if (a.src === this.silentUrl) a.pause();
      this.unlocking = false;
    };
    try {
      const p = a.play();
      if (p && p.then) p.then(done, () => { this.unlocked = false; this.unlocking = false; });
      else done();
    } catch (e) { this.unlocked = false; this.unlocking = false; }
  }

  state() {
    if (!this.hass) return null;
    if (this.isBrowser()) return this.browserState();
    return this.target ? this.hass.states[this.target] : null;
  }

  browserState() {
    const a = this.getAudio();
    const loaded = this.browserLoaded;
    const state = !loaded || a.ended ? "idle" : a.paused ? "paused" : "playing";
    return {
      entity_id: BROWSER,
      state,
      attributes: {
        friendly_name: this.browserName,
        supported_features: F.PAUSE | F.SEEK | F.VOLUME_SET | F.PLAY_MEDIA | F.STOP | F.PLAY,
        volume_level: a.volume,
        is_volume_muted: a.muted,
        media_title: loaded ? this.current?.label : undefined,
        media_artist: loaded ? this.current?.folder : undefined,
        media_duration: loaded && isFinite(a.duration) ? a.duration : undefined,
        media_position: loaded ? a.currentTime : undefined,
      },
    };
  }

  supports(bit) { return ((this.state()?.attributes.supported_features || 0) & bit) !== 0; }

  setTarget(id) {
    if (this.isBrowser() && id !== BROWSER && this.audio && !this.audio.paused) this.audio.pause();
    this.target = id;
    lsSet("target", id);
    this.lastState = this.state()?.state;
    this.emit("state");
  }

  // Move playback to another player: stop the old one, then carry on with the
  // same song on the new one (from the same spot where the player allows it).
  switchTarget(id) {
    if (id === this.target) { this.unlock(); return false; }
    const old = this.target, wasBrowser = this.isBrowser();
    const st = this.state();
    const playing = !!(st && st.state === "playing");
    const live = !!(st && ["playing", "paused", "buffering"].includes(st.state));
    let pos = 0;
    try { pos = playing ? (wasBrowser ? this.audio.currentTime : this.pos(st)) || 0 : 0; } catch (e) { pos = 0; }
    if (wasBrowser) {
      if (this.audio && !this.audio.paused) this.audio.pause();
    } else if (old && live && this.current && this.hass) {
      const f = st.attributes.supported_features || 0;
      this.hass.callService("media_player", (f & F.STOP) ? "media_stop" : "media_pause", { entity_id: old }).catch(() => {});
    }
    this.setTarget(id);
    this.unlock();
    if (playing && this.current && this.queue.length) {
      this.resumeAt = pos;
      this.playCurrent();
      if (!this.isBrowser()) {
        this.resumeAt = 0;
        const cur = this.current;
        if (pos > 2) setTimeout(() => {
          const ns = this.state();
          if (cur === this.current && this.target === id && ns && ns.state === "playing" &&
              ns.attributes.media_duration && this.supports(F.SEEK)) this.call("media_seek", { seek_position: pos });
        }, 3000);
      }
    }
    return playing;
  }

  async call(service, data = {}) {
    if (!this.target || !this.hass) { this.toast("Choose a speaker first"); return; }
    if (this.isBrowser()) { await this.browserCall(service, data); return; }
    try {
      await this.hass.callService("media_player", service, { entity_id: this.target, ...data });
    } catch (e) {
      this.toast(e.message || `${service} failed`);
    }
  }

  async resolve(id) {
    // Ask for a long-lived signed link so seeking keeps working; older
    // Home Assistant versions don't take `expires`, so retry without it.
    try {
      return await this.hass.callWS({ type: "media_source/resolve_media", media_content_id: id, expires: 21600 });
    } catch (e) {
      return await this.hass.callWS({ type: "media_source/resolve_media", media_content_id: id });
    }
  }

  async browserCall(service, data) {
    const a = this.getAudio();
    try {
      switch (service) {
        case "play_media": {
          const token = ++this.playToken;
          const direct = /^https?:\/\//i.test(data.media_content_id);
          const r = direct ? { url: data.media_content_id } : await this.resolve(data.media_content_id);
          if (token !== this.playToken) return;
          const url = /^https?:/i.test(r.url) ? r.url : this.hass.hassUrl ? this.hass.hassUrl(r.url) : r.url;
          this.unlocking = false;
          this.browserLoaded = true;
          a.src = url;
          const at = this.resumeAt;
          this.resumeAt = 0;
          if (at > 1) a.addEventListener("loadedmetadata", () => { try { if (isFinite(a.duration) && at < a.duration - 1) a.currentTime = at; } catch (e) { /* ignore */ } }, { once: true });
          await a.play();
          break;
        }
        case "media_play": if (this.browserLoaded) await a.play(); break;
        case "media_pause":
        case "media_stop": a.pause(); break;
        case "media_seek": if (this.browserLoaded) a.currentTime = data.seek_position; break;
        case "volume_set":
          a.volume = clamp(data.volume_level, 0, 1);
          lsSet("browser_volume", String(a.volume));
          break;
        default: break;
      }
    } catch (e) {
      if (e && e.name === "NotAllowedError") this.toast("Tap play to start audio");
      else if (e && e.name !== "AbortError") this.toast(e.message || "Playback failed");
    }
    this.emit("state");
  }

  playQueue(tracks, idx, folder, forceShuffle, path) {
    if (!tracks.length) return false;
    if (!this.target) { this.toast("Choose a speaker first"); return false; }
    this.folderPath = path && path.length ? path.slice() : null;
    this.source = null; // set by the card: a playlist id, "favorites" or null
    this.resumeAt = 0;
    this.queue = tracks.map((t) => ({ ...t, folder }));
    const order = tracks.map((_, i) => i);
    if (forceShuffle || this.settings.shuffle) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      if (idx >= 0) { order.splice(order.indexOf(idx), 1); order.unshift(idx); }
      this.qi = 0;
    } else {
      this.qi = Math.max(0, idx);
    }
    this.order = order;
    this.playCurrent();
    return true;
  }

  playCurrent() {
    const t = this.queue[this.order[this.qi]];
    if (!t) return;
    this.current = t;
    this.playStarted = Date.now();
    this.userStop = false;
    this.call("play_media", { media_content_id: t.id, media_content_type: t.type || "music" });
    this.updateSession();
    this.last = { pos: this.resumeAt || 0, dur: this.last && this.last.dur && this.resumeAt ? this.last.dur : null };
    this.saveLast();
    this.emit("track");
  }

  // Save the current song, its list and position in this browser.
  saveLast() {
    if (!this.current || !this.queue.length) return;
    try {
      const a = this.audio;
      const st = this.state();
      const live = this.isBrowser() ? !!(a && this.browserLoaded) : !!(st && ["playing", "paused"].includes(st.state));
      if (live) {
        const pos = this.isBrowser() ? a.currentTime : this.pos(st);
        const dur = this.isBrowser() ? (isFinite(a.duration) ? a.duration : null) : st.attributes.media_duration;
        this.last = { pos: pos || 0, dur: dur || null };
      }
      const big = this.queue.length > 2000;
      lsSet("last", JSON.stringify({
        queue: big ? [this.current] : this.queue,
        order: big ? [0] : this.order,
        qi: big ? 0 : this.qi,
        folderPath: this.folderPath,
        pos: (this.last && this.last.pos) || 0,
        dur: (this.last && this.last.dur) || null,
      }));
    } catch (e) { /* storage full or blocked */ }
  }

  pos(st) {
    if (!st) return null;
    const a = st.attributes;
    if (a.media_position == null) return null;
    let p = a.media_position;
    if (st.state === "playing" && a.media_position_updated_at) p += (Date.now() - Date.parse(a.media_position_updated_at)) / 1000;
    return a.media_duration ? Math.min(p, a.media_duration) : p;
  }

  advance(dir, auto) {
    this.resumeAt = 0;
    if (!this.queue.length) {
      if (dir > 0 && this.supports(F.NEXT)) this.call("media_next_track");
      else if (dir < 0 && this.supports(F.PREV)) this.call("media_previous_track");
      return;
    }
    if (dir < 0 && !auto) {
      const p = this.pos(this.state());
      if (p != null && p > 3 && this.supports(F.SEEK)) { this.call("media_seek", { seek_position: 0 }); return; }
    }
    const mode = this.settings.repeat;
    if (auto && mode === "one") { this.playCurrent(); return; } // loop this song
    let n = this.qi + dir;
    const len = this.queue.length;
    if (n >= len) {
      if (mode === "all") n = 0;
      else if (mode === "shuffle") { this.reshuffleAll(); n = 0; }
      else if (this.settings.autoDir && this.folderPath) { this.nextFolder(); return; }
      else { if (!auto) this.toast("End of list"); return; }
    }
    if (n < 0) n = mode === "all" || mode === "shuffle" ? len - 1 : 0;
    this.qi = n;
    this.playCurrent();
  }

  cycleRepeat() {
    const keys = Object.keys(REPEAT);
    this.settings.repeat = keys[(keys.indexOf(this.settings.repeat) + 1) % keys.length];
    lsSet("repeat", this.settings.repeat);
    this.emit("state");
  }

  setAutoDir(on) {
    this.settings.autoDir = on;
    lsSet("autodir", on ? "1" : "0");
  }

  // A fresh random order for the whole list (not starting with the song that just played).
  reshuffleAll() {
    const last = this.order[this.qi];
    const o = this.queue.map((_, i) => i);
    for (let i = o.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [o[i], o[j]] = [o[j], o[i]];
    }
    if (o.length > 1 && o[0] === last) [o[0], o[1]] = [o[1], o[0]];
    this.order = o;
  }

  // Auto-Change Directory: when a folder finishes, play the next folder that has music,
  // going through the library in order (into subfolders first, then the next folder over).
  async nextFolder() {
    if (this.changingDir || !this.hass) return;
    this.changingDir = true;
    const cache = new Map();
    const browse = async (id) => {
      if (!cache.has(id)) {
        let res = null;
        try { res = await this.hass.callWS({ type: "media_source/browse_media", media_content_id: id }); } catch (e) { /* unreadable */ }
        cache.set(id, res);
      }
      return cache.get(id);
    };
    const folders = async (id) => ((await browse(id)) || {}).children?.filter((c) => c.can_expand).map((c) => c.media_content_id) || [];
    const step = async (p) => {
      const kids = await folders(p[p.length - 1]);
      if (kids.length) return [...p, kids[0]];
      for (let k = p.length - 1; k > 0; k--) {
        const sib = await folders(p[k - 1]);
        const i = sib.indexOf(p[k]);
        if (i >= 0 && i + 1 < sib.length) return [...p.slice(0, k), sib[i + 1]];
      }
      return null;
    };
    try {
      let p = this.folderPath;
      for (let guard = 0; guard < 300 && p; guard++) {
        p = await step(p);
        if (!p) break;
        const res = await browse(p[p.length - 1]);
        const tracks = ((res && res.children) || []).filter((c) => !c.can_expand && c.can_play && isAudioItem(c, this.showAll))
          .map((c) => ({ label: c.title.replace(AUDIO_EXT, ""), kind: "track", id: c.media_content_id, type: c.media_content_type, thumb: c.thumbnail || res.thumbnail }));
        if (tracks.length) {
          this.playQueue(tracks, this.settings.shuffle ? -1 : 0, res.title, false, p);
          this.toast(`Now playing: ${res.title}`);
          return;
        }
      }
      this.toast("End of library");
    } finally {
      this.changingDir = false;
    }
  }

  // Turn shuffle on/off; a queue that's already playing is reshuffled (or put back in
  // order) around the current song.
  setShuffle(on) {
    this.settings.shuffle = on;
    lsSet("shuffle", on ? "1" : "0");
    if (!this.queue.length || this.qi < 0) return;
    const cur = this.order[this.qi];
    if (on) {
      const rest = this.queue.map((_, i) => i).filter((i) => i !== cur);
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
      }
      this.order = [cur, ...rest];
      this.qi = 0;
    } else {
      this.order = this.queue.map((_, i) => i);
      this.qi = cur;
    }
    this.emit("state");
  }

  playPause() {
    const st = this.state();
    if (!st) { this.toast("Choose a speaker first"); return; }
    if (st.state === "playing") {
      this.userStop = true;
      this.call(this.supports(F.PAUSE) ? "media_pause" : "media_stop");
    } else if (st.state === "paused") {
      this.call("media_play");
    } else if (this.current) {
      this.playCurrent();
    } else {
      this.toast("Pick a song in Music");
    }
  }

  command(cmd) {
    if (!this.hass) return;
    if (cmd === "playpause") this.playPause();
    else if (cmd === "next") this.advance(1, false);
    else if (cmd === "prev") this.advance(-1, false);
  }

  // Auto-advance for Home Assistant speakers (the browser uses the audio "ended" event).
  onHass(hass) {
    this.hass = hass;
    if (this.isBrowser()) return;
    const s = this.state()?.state;
    if (s === "playing") this.userStop = false;
    if (this.lastState === "playing" && s === "idle" && this.current && this.queue.length &&
        !this.userStop && Date.now() - this.playStarted > 8000) {
      this.advance(1, true);
    }
    if (s === "playing" && Date.now() - (this._savedAt || 0) > 10000) { this._savedAt = Date.now(); this.saveLast(); }
    this.lastState = s;
  }

  // Lock-screen / headphone controls on phones and Macs while playing in the browser.
  updateSession() {
    if (!("mediaSession" in navigator) || !this.isBrowser()) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: this.current?.label || "", artist: this.current?.folder || "", album: "Home Assistant",
      });
      if (!this.sessionBound) {
        this.sessionBound = true;
        const h = {
          play: () => this.isBrowser() && this.call("media_play"),
          pause: () => this.isBrowser() && this.call("media_pause"),
          nexttrack: () => this.advance(1, false),
          previoustrack: () => this.advance(-1, false),
          seekto: (d) => this.isBrowser() && this.call("media_seek", { seek_position: d.seekTime }),
        };
        for (const [k, f] of Object.entries(h)) {
          try { navigator.mediaSession.setActionHandler(k, f); } catch (e) { /* unsupported action */ }
        }
      }
    } catch (e) { /* ignore */ }
  }
}

const P = window.__pocketMedia instanceof PocketPlayer ? window.__pocketMedia : new PocketPlayer();
window.__pocketMedia = P;

/* ======================================================================
 * Hidden mini games (Flap, Copter, Runner). Each draws in the screen's text
 * color below a 14px score strip; the card runs the loop and handles input.
 * ==================================================================== */
const MINI = {
  flap: {
    reset(g) {
      Object.assign(g, { score: 0, by: (14 + g.H) / 2 - 3, vy: 0, pipes: [], spawn: 0.8 });
    },
    act(g) { g.vy = -135; },
    update(g, dt, over) {
      g.vy = Math.min(g.vy + 430 * dt, 220);
      g.by += g.vy * dt;
      g.spawn -= dt;
      if (g.spawn <= 0) {
        g.spawn = 1.5;
        const gap = 48;
        g.pipes.push({ x: g.W, top: 22 + Math.random() * (g.H - 30 - gap), gap, done: false });
      }
      for (const p of g.pipes) {
        p.x -= 62 * dt;
        if (!p.done && p.x + 14 < 36) { p.done = true; g.score++; }
      }
      g.pipes = g.pipes.filter((p) => p.x > -18);
      if (g.by < 14 || g.by + 6 > g.H) return over();
      for (const p of g.pipes) {
        if (36 + 8 > p.x && 36 < p.x + 14 && (g.by < p.top || g.by + 6 > p.top + p.gap)) return over();
      }
    },
    draw(c, g) {
      for (const p of g.pipes) {
        c.fillRect(p.x, 14, 14, p.top - 14);
        c.fillRect(p.x - 1, p.top - 3, 16, 3);
        c.fillRect(p.x, p.top + p.gap, 14, g.H - (p.top + p.gap));
        c.fillRect(p.x - 1, p.top + p.gap, 16, 3);
      }
      const y = Math.round(g.by);
      c.fillRect(36, y, 8, 6);                       // body
      c.clearRect(41, y + 1, 2, 2);                  // eye
      c.fillRect(44, y + 3, 2, 1);                   // beak
      c.fillRect(33, g.vy < 0 ? y : y + 3, 4, 2);    // wing
    },
  },

  copter: {
    reset(g) {
      Object.assign(g, { score: 0, cy: (14 + g.H) / 2 - 4, vy: 0, blocks: [], spawn: 2, ct: 24, cb: g.H - 10, cols: [] });
      for (let x = 0; x < g.W + 8; x += 4) g.cols.push({ x, top: 24, bot: g.H - 10 });
    },
    act() {},
    update(g, dt, over) {
      const speed = Math.min(70 + g.score * 0.15, 150);
      g.vy = clamp(g.vy + (g.hold ? -300 : 260) * dt, -140, 140);
      g.cy += g.vy * dt;
      g.score += (speed * dt) / 6;
      for (const col of g.cols) col.x -= speed * dt;
      while (g.cols.length && g.cols[0].x < -4) {
        g.cols.shift();
        const gap = Math.max(54, 96 - g.score / 25);
        g.ct = clamp(g.ct + (Math.random() * 8 - 4), 15, g.H - gap - 2);
        g.cols.push({ x: g.cols[g.cols.length - 1].x + 4, top: g.ct, bot: g.ct + gap });
      }
      g.spawn -= dt;
      if (g.spawn <= 0) {
        g.spawn = Math.max(1, 2.4 - g.score / 400);
        const last = g.cols[g.cols.length - 1];
        g.blocks.push({ x: g.W, y: last.top + 6 + Math.random() * Math.max(1, last.bot - last.top - 28), w: 6, h: 16 });
      }
      for (const b of g.blocks) b.x -= speed * dt;
      g.blocks = g.blocks.filter((b) => b.x > -8);
      const x0 = 30, x1 = 47, y0 = g.cy, y1 = g.cy + 8;
      for (const col of g.cols) {
        if (col.x + 4 < x0 || col.x > x1) continue;
        if (y0 < col.top || y1 > col.bot) return over();
      }
      for (const b of g.blocks) {
        if (b.x < x1 && b.x + b.w > x0 && b.y < y1 && b.y + b.h > y0) return over();
      }
    },
    draw(c, g) {
      for (const col of g.cols) {
        c.fillRect(col.x, 14, 4, col.top - 14);
        c.fillRect(col.x, col.bot, 4, g.H - col.bot);
      }
      for (const b of g.blocks) c.fillRect(b.x, b.y, b.w, b.h);
      const y = Math.round(g.cy);
      const spin = Math.floor(performance.now() / 60) % 2;
      c.fillRect(spin ? 33 : 36, y, spin ? 14 : 8, 1); // rotor
      c.fillRect(40, y + 1, 1, 1);                      // mast
      c.fillRect(36, y + 2, 9, 4);                      // cabin
      c.clearRect(42, y + 3, 2, 1);                     // window
      c.fillRect(30, y + 3, 6, 1);                      // tail
      c.fillRect(30, y + 2, 1, 3);                      // tail fin
      c.fillRect(36, y + 7, 9, 1);                      // skid
    },
  },

  runner: {
    reset(g) {
      Object.assign(g, { score: 0, ground: g.H - 12, vy: 0, obs: [], spawn: 1.2, t: 0 });
      g.ry = g.ground - 12;
    },
    act(g) { if (g.ry >= g.ground - 12 - 0.5) g.vy = -215; },
    update(g, dt, over) {
      const speed = Math.min(90 + g.score * 0.6, 200);
      g.t += dt;
      g.vy += 640 * dt;
      g.ry = Math.min(g.ry + g.vy * dt, g.ground - 12);
      if (g.ry >= g.ground - 12) g.vy = 0;
      g.score += dt * 10;
      g.spawn -= dt;
      if (g.spawn <= 0) {
        g.spawn = (0.8 + Math.random() * 0.9) * (120 / speed) + 0.35;
        g.obs.push({ x: g.W, w: [5, 8, 11][Math.floor(Math.random() * 3)], h: 7 + Math.floor(Math.random() * 8) });
      }
      for (const o of g.obs) o.x -= speed * dt;
      g.obs = g.obs.filter((o) => o.x > -14);
      for (const o of g.obs) {
        if (24 + 7 > o.x + 1 && 24 + 1 < o.x + o.w - 1 && g.ry + 12 > g.ground - o.h + 1) return over();
      }
      g.speed = speed;
    },
    draw(c, g) {
      const G = g.ground;
      c.fillRect(0, G, g.W, 1);
      const off = (g.t * (g.speed || 90)) % 23;
      for (let x = -off; x < g.W; x += 23) c.fillRect(x, G + 3, 6, 1);
      for (const o of g.obs) {
        c.fillRect(o.x, G - o.h, o.w, o.h);
        if (o.w > 6 && o.h > 8) c.clearRect(o.x + 2, G - o.h + 2, o.w - 4, 1);
      }
      const x = 24, y = Math.round(g.ry);
      c.fillRect(x + 3, y - 2, 1, 2);   // antenna
      c.fillRect(x + 1, y, 6, 5);       // head
      c.clearRect(x + 4, y + 1, 2, 2);  // visor
      c.fillRect(x, y + 5, 8, 4);       // body
      const air = y < G - 12 - 0.5, step = Math.floor(g.t * 10) % 2;
      c.fillRect(x + 1, y + 9, 2, air || step ? 3 : 2);
      c.fillRect(x + 5, y + 9, 2, air || !step ? 3 : 2);
    },
  },
};

// Themes the Settings > Theme item cycles through: [class name, label].
const THEMES = [["gen1", "1st gen"], ["ivory", "4th gen"], ["graphite", "iPod Video"]];

const STYLE = `
@font-face {
  font-family: "Chicago";
  src: url("https://john.kreitlow.rocks/stuff/ipod/font/chicago/chicago-webfont.woff") format("woff");
  font-style: normal;
  font-weight: normal;
}
@font-face {
  font-family: "ChicagoFont";
  src: url("https://dangasson.github.io/Resources/Fonts/ChicagoFLF.ttf") format("truetype");
  font-weight: normal;
  font-style: normal;
}

:host { display:block; }
ha-card { background:none; box-shadow:none; border:none; overflow:visible; padding:8px 0; }
.wrap { display:flex; justify-content:center; }

/* Base Chassis (4th gen CodePen Proportions: 300x525) */
.device {
  width:300px; height:525px; box-sizing:border-box; padding:30px 45px 0; border-radius:30px;
  position:relative; outline:none; user-select:none; -webkit-user-select:none;
  -webkit-tap-highlight-color:transparent; background:var(--body);
  box-shadow: inset -6px 0 18px rgba(64,64,64,0.2), inset 6px -9px 15px rgba(64,64,64,0.4),
              0 16px 28px -12px rgba(0,0,0,0.35);
}
.device::before, .device::after { display:none; }
.grille { display:none; }
.bezel, .wheel, .badge { position:relative; z-index:1; }
.device:focus, .device:focus-visible { outline: none; }

/* Flush LCD Screen (210px x 183.75px) */
.bezel { background:none; border-radius:0; padding:0; box-shadow:none; position:relative; }
.bezel::before { display:none; }
.screen {
  position:relative; width:210px; height:183.75px; border-radius:7.5px; overflow:hidden;
  background:var(--lcd-bg); color:var(--lcd-fg); font-family:var(--pmc-font);
  text-shadow:var(--lcd-glow);
  box-shadow: inset 0 0 1.5px 1.5px rgba(0,0,0,0.4), inset 0 0 4.5px 3px rgba(128,128,128,1);
  transition: background-color .3s;
}
.screen::before { display:none; }
/* Diagonal glossy reflection from the 4th-gen CodePen .screen::after */
.screen::after {
  content:""; display:block; position:absolute; pointer-events:none; z-index:3;
  background: linear-gradient(0deg, rgba(240,240,240,0.6), rgba(255,255,255,0));
  box-shadow: -3px 0 4.5px rgba(240,240,240,0.6);
  height: 120%;
  opacity: 0.5;
  left: 60%;
  top: -5%;
  transform: rotate(10deg);
  width: 50%;
}
.device.f-rb .screen { -webkit-font-smoothing:none; -moz-osx-font-smoothing:auto; font-smooth:never; }

/* Status Header Bar */
.status {
  height:27px; display:flex; align-items:center; gap:4px; padding:0 6px;
  background:var(--status-bg, none);
  font-size:var(--fs-status,15px); font-weight:var(--fw-status,400);
  letter-spacing:var(--ls-status,0); text-transform:var(--tt-status,none);
  position:relative; z-index:1;
}
.status::after {
  content:""; position:absolute; bottom:0; left:1%; width:98%;
  border-bottom:var(--status-border, 1px solid var(--lcd-line));
}
.status svg { fill:currentColor; display:block; }
.st-play { width:16px; color:var(--accent, inherit); } .st-play svg { width:10px; height:10px; }
.st-title { flex:1; text-align:center; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.st-batt { width:30px; color:var(--batt-color, var(--accent, inherit)); display:flex; justify-content:flex-end; }
.st-batt svg { width:28px; height:13px; }

.view { position:absolute; top:28px; left:0; right:0; bottom:0; overflow:hidden; }
.list { position:absolute; inset:0; padding:0 4.5px; }
.rows { position:relative; transition:transform .2s cubic-bezier(.2,.75,.3,1); will-change:transform; }
.bar { position:absolute; left:0; right:0; top:0; height:${ROW_H}px; background:var(--hl-bg);
  transition:transform .16s cubic-bezier(.2,.75,.3,1); }
.row { position:relative; z-index:1; height:${ROW_H}px; display:flex; align-items:center; gap:6px;
  padding:0 7.5px; font-size:var(--fs-row,15px); white-space:nowrap; cursor:pointer; transition:color .1s; }
.list.has-sb .row { padding-right:13px; }
.row .lbl { flex:1; overflow:hidden; text-overflow:ellipsis; }
.row .val { font-size:13px; opacity:.85; }
.row.sel { color:var(--hl-fg); text-shadow:none; }
.row.dim { opacity:.55; cursor:default; }
.row svg { fill:currentColor; flex:none; }
.chev { width:6px; height:10px; } .chk { width:10px; height:10px; }
.sb { position:absolute; right:3px; top:3px; bottom:3px; width:5px; border:1px solid var(--lcd-line); border-radius:3px; box-sizing:border-box; }
.sb i { position:absolute; left:0; right:0; background:var(--lcd-fg); border-radius:2px; transition:top .2s, height .2s; }

.info { position:absolute; inset:0; padding:0 10px; }
.game { position:absolute; inset:0; display:block; touch-action:none; }
.center { -webkit-touch-callout:none; }
.info-name { height:${ROW_H}px; line-height:${ROW_H}px; text-align:center; font-size:var(--fs-row,15px); }
.info-row { height:${ROW_H}px; display:flex; align-items:center; justify-content:space-between; gap:8px;
  font-size:var(--fs-row,15px); white-space:nowrap; }
.info-row span:first-child { overflow:hidden; text-overflow:ellipsis; }
.msg { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; gap:8px; font-size:14px; padding:0 14px; text-align:center; }
.spin { width:12px; height:12px; border:2px solid var(--lcd-line); border-top-color:var(--lcd-fg); border-radius:50%; animation:spin .8s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }

/* Powered off state */
.device.off .screen { background: #15171a; }
.device.off .screen > * { visibility: hidden; }
.device.off .screen::after { opacity: 0.08; }

/* Boot screen */
.boot { position:absolute; inset:0; z-index:2; display:flex; flex-direction:column; align-items:center; justify-content:center;
  gap:14px; background:var(--lcd-bg); color:var(--lcd-fg); transition:opacity .3s; }
.boot.done { opacity:0; }
.boot svg { width:42px; height:42px; fill:currentColor; animation:bootIn .6s ease-out both; }
.boot-bar { width:96px; height:6px; border:1px solid currentColor; border-radius:2px; padding:1px; box-sizing:border-box; }
.boot-bar i { display:block; height:100%; width:0; background:var(--accent, currentColor); animation:bootBar 1.4s .2s ease-in-out forwards; }
@keyframes bootIn { from { opacity:0; transform:scale(.8); } to { opacity:1; transform:none; } }
@keyframes bootBar { to { width:100%; } }
.toast { position:absolute; left:8px; right:8px; bottom:6px; z-index:5; padding:4px 8px; border-radius:3px;
  background:var(--hl-bg); color:var(--hl-fg); text-shadow:none; font-size:12px; text-align:center;
  opacity:0; transform:translateY(6px); transition:opacity .2s, transform .2s; pointer-events:none; }
.toast.on { opacity:1; transform:none; }

/* Now Playing */
.np { position:absolute; inset:0; padding:6px 10px 8px; display:flex; flex-direction:column; text-align:center; }
.np-idx { display:flex; justify-content:space-between; font-size:11px; opacity:.8; height:14px; }
.np-main { display:contents; }
.np-art { display:none; }
.np-meta { display:contents; }
.np-title { font-size:var(--fs-title,15px); font-weight:var(--fw-title,400); margin-top:10px; height:21px; line-height:21px; }
.np-sub { font-size:var(--fs-sub,13px); opacity:.85; height:18px; line-height:18px; margin-top:2px; }
.np-alb { display:none; }
.np-spk { font-size:11px; opacity:.65; margin-top:3px; height:14px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.mq { overflow:hidden; white-space:nowrap; }
.mq span { display:inline-block; }
.mq.run { text-align:left; }
.mq.run span { animation:mq var(--mqd,6s) ease-in-out 1.5s infinite alternate; }
@keyframes mq { 0%,12% { transform:translateX(0); } 88%,100% { transform:translateX(var(--mq,0)); } }
.np-meter { margin-top:auto; position:relative; height:28px; }
.prog, .vol { position:absolute; left:0; right:0; top:0; transition:opacity .2s; }
.vol { opacity:0; display:flex; align-items:center; gap:6px; top:4px; }
.vol svg { width:13px; height:13px; fill:currentColor; flex:none; }
.np-meter.show-vol .prog { opacity:0; }
.np-meter.show-vol .vol { opacity:1; }
.track { height:10px; border:1px solid var(--lcd-fg); border-radius:2px; padding:1px; box-sizing:border-box; flex:1; }
.track i { display:block; height:100%; width:0; background-color:var(--accent, var(--lcd-fg)); transition:width .5s linear; }
.np-meter.scrub .prog .track { outline:1px dashed var(--lcd-fg); outline-offset:2px; }
.times { display:flex; justify-content:space-between; font-size:11px; margin-top:4px; }

/* Base Click Wheel (210px x 210px, 45px below screen) */
.wheel { position:relative; width:210px; height:210px; margin:45px auto 0; border-radius:50%; touch-action:none; cursor:grab; }
.wheel:active { cursor:grabbing; }
.outer-ring { display:none; }
.ring {
  position:absolute; inset:0; border-radius:50%;
  background:var(--wheel-flat, var(--wheel));
  box-shadow: var(--wheel-shadow, inset 1.5px -1.5px 4.5px -1.5px #c0c0c0, inset -1.5px 1.5px 4.5px -1.5px #c0c0c0);
}
.notch { position:absolute; inset:12px; border-radius:50%; pointer-events:none; transition:transform .05s linear; }
.b { position:absolute; display:flex; align-items:center; justify-content:center; color:var(--wheel-ink);
  pointer-events:none; transition:transform .1s, opacity .1s; z-index:2; }
.b svg { fill:currentColor; }
.b.top { top:15px; left:50%; transform:translateX(-50%); }
.b.top .menu-lbl { font: 600 12px/1 Helvetica, Arial, sans-serif; letter-spacing: .04em; text-transform: uppercase; color: var(--wheel-ink); }
.b.top .menu-arc { display: none; }
.b.bot { bottom:18px; left:50%; transform:translateX(-50%); } .b.bot svg { width:20px; height:11px; }
.b.lft { left:16px; top:50%; transform:translateY(-50%); } .b.lft svg { width:18px; height:11px; }
.b.rgt { right:16px; top:50%; transform:translateY(-50%); } .b.rgt svg { width:18px; height:11px; }
.b.down { opacity:.45; }

/* Select Center Button (40% of wheel = 84px) */
.center {
  position:absolute; left:30%; top:30%; width:40%; height:40%; margin:0; border-radius:50%;
  border:none; padding:0; cursor:pointer; outline:none; z-index:2;
  background:var(--center-flat, var(--center));
  box-shadow: var(--center-shadow, 0 0 4.5px -1.5px #b0b0b0);
}
.center:active { filter: brightness(.96); }
.badge { display:none; }

/* ======================================================================
 * THEMES
 * ==================================================================== */

/* 1. 4th gen (Classic White CodePen, using 1st-gen ChicagoFont) */
.device.t-ivory {
  --body: #ffffff;
  --lcd-bg: #dbdbfe; --lcd-fg: #454560; --lcd-line: #454560;
  --hl-bg: #454560; --hl-fg: #dbdbfe;
  --lcd-glow: none;
  --wheel-flat: #dedede; --center-flat: #ffffff; --wheel-ink: #ffffff;
  --wheel-shadow: inset 1.5px -1.5px 4.5px -1.5px #c0c0c0, inset -1.5px 1.5px 4.5px -1.5px #c0c0c0;
  --center-shadow: 0 0 4.5px -1.5px #b0b0b0;
}
.device.t-ivory .screen {
  font-family: "ChicagoFont", "Chicago", "Arial", sans-serif;
}

/* 2. iPod Video (5th-Gen Black Classic) */
.device.t-graphite {
  width: 300px;
  height: 500px;
  padding: 23px 23px 0;
  border-radius: 26px;
  background: #050506;
  border: 2px solid #1e2024;
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.14),
    inset 0 2px 5px rgba(255, 255, 255, 0.12),
    0 18px 34px -12px rgba(0, 0, 0, 0.75);
  overflow: hidden;
  --lcd-bg: #ffffff;
  --lcd-fg: #111316;
  --lcd-line: #c6cdd6;
  --hl-bg: linear-gradient(180deg, #4b9cf3 0%, #1c6ed5 100%);
  --hl-fg: #ffffff;
  --accent: #2c7cd3;
  --status-bg: linear-gradient(180deg, #f3f7fb 0%, #dbe4ee 52%, #cad6e3 100%);
  --status-border: 1px solid #9da9b7;
  --lcd-glow: none;
  --wheel-flat: #26282b;
  --center-flat: #07080a;
  --wheel-ink: #f2f4f7;
  --wheel-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.08), 0 1px 2px rgba(0, 0, 0, 0.8);
  --center-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.9), 0 1px 1px rgba(255, 255, 255, 0.08);
}
/* Subtle diagonal glossy acrylic reflection on the right half */
.device.t-graphite::before {
  content: "";
  display: block;
  position: absolute;
  top: -40px;
  right: -95px;
  width: 245px;
  height: 600px;
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.06) 0%,
    rgba(255, 255, 255, 0.03) 45%,
    rgba(255, 255, 255, 0.005) 100%
  );
  transform: rotate(-27deg);
  pointer-events: none;
  z-index: 4;
}
.device.t-graphite::after {
  display: none;
}
.device.t-graphite .bezel {
  width: 254px;
  height: 194px;
  margin: 0 auto;
  background: #141518;
  border: 1px solid #35373c;
  border-radius: 6px;
  padding: 3px;
  box-sizing: border-box;
  position: relative;
}
.device.t-graphite .screen {
  width: 246px;
  height: 186px;
  border-radius: 3px;
  background: #ffffff;
  border: 1px solid #000000;
  box-sizing: border-box;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.12);
  font-family: "Myriad Pro", "Helvetica Neue", Helvetica, Arial, sans-serif;
}
.device.t-graphite .screen::after {
  display: none;
}
.device.t-graphite .status {
  height: 24px;
  padding: 0 7px;
  font-size: 13px;
  font-weight: 700;
  color: #16181b;
}
.device.t-graphite .st-play {
  color: #2b7cd3;
}
.device.t-graphite .view {
  top: 25px;
}
.device.t-graphite .row {
  height: 30px;
  font-size: 13.5px;
  font-weight: 600;
}
.device.t-graphite .bar {
  height: 30px;
}
/* Side-by-side Now Playing layout matching iPod Video reference */
.device.t-graphite .np {
  padding: 5px 11px 7px;
  text-align: left;
}
.device.t-graphite .np-idx {
  font-size: 11.5px;
  font-weight: 700;
  color: #1a1c1f;
  opacity: 1;
  height: 15px;
  margin-bottom: 5px;
}
.device.t-graphite .np-main {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 2px;
}
.device.t-graphite .np-art {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 66px;
  height: 66px;
  flex: none;
  background: linear-gradient(135deg, #2b3036 0%, #16191c 100%);
  border: 1px solid #4a4f55;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  overflow: hidden;
  position: relative;
}
.device.t-graphite .np-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.device.t-graphite .np-art svg {
  width: 28px;
  height: 28px;
  fill: rgba(255, 255, 255, 0.55);
}
.device.t-graphite .np-meta {
  display: flex;
  flex-direction: column;
  justify-content: center;
  flex: 1;
  min-width: 0;
}
.device.t-graphite .np-title {
  margin-top: 0;
  font-size: 13.5px;
  font-weight: 700;
  line-height: 18px;
  height: 18px;
  color: #111316;
}
.device.t-graphite .np-sub {
  margin-top: 2px;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 17px;
  height: 17px;
  color: #1d2024;
  opacity: 1;
}
.device.t-graphite .np-alb {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  font-weight: 600;
  line-height: 16px;
  height: 16px;
  color: #2c3036;
}
.device.t-graphite .np-spk {
  display: none;
}
/* Aqua segmented progress bar matching 6c18b0c1f022.png */
.device.t-graphite .np-meter {
  height: 31px;
}
.device.t-graphite .track {
  height: 10px;
  padding: 0;
  border: 1px solid #7c8896;
  border-radius: 2px;
  background: linear-gradient(180deg, #d3d9e2 0%, #fbfcfe 45%, #e9edf3 100%);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.25);
  overflow: hidden;
  position: relative;
}
.device.t-graphite .track i {
  border-radius: 1px 0 0 1px;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(255, 255, 255, 0.25) 0px,
      rgba(255, 255, 255, 0.25) 1px,
      transparent 1px,
      transparent 3px,
      rgba(11, 76, 150, 0.25) 3px,
      rgba(11, 76, 150, 0.25) 4px
    ),
    linear-gradient(
      180deg,
      #144e8c 0%,
      #4697df 12%,
      #8cc5f5 32%,
      #3a90e3 50%,
      #1c66b8 88%,
      #0e3e78 100%
    );
  box-shadow: 
    inset 0 1px 1px rgba(255, 255, 255, 0.4),
    inset 0 -1px 1px rgba(0, 0, 0, 0.2);
}
.device.t-graphite .times {
  font-size: 12px;
  font-weight: 700;
  color: #16181b;
  margin-top: 4px;
}
/* Click Wheel */
.device.t-graphite .wheel {
  width: 186px;
  height: 186px;
  margin: 42px auto 0;
}
.device.t-graphite .center {
  left: 50%;
  top: 50%;
  width: 66px;
  height: 66px;
  margin: -33px 0 0 -33px;
}
.device.t-graphite .b.top {
  top: 12px;
}
.device.t-graphite .b.top .menu-lbl {
  font: 700 11.5px/1 "Helvetica Neue", Helvetica, Arial, sans-serif;
  letter-spacing: 0.03em;
  color: #f2f4f7;
}
.device.t-graphite .b.lft { left: 12px; }
.device.t-graphite .b.rgt { right: 12px; }
.device.t-graphite .b.bot { bottom: 12px; }

/* 3. 1st gen (Original 2001 Mechanical Scroll Wheel - 415x692 scaled to 300x500) */
.device.t-gen1 {
  width: 300px;
  height: 500px;
  padding: 22px 0 0;
  border: 1px solid transparent;
  border-radius: 27px;
  background: linear-gradient(45deg, #E3E4E5, #FFFFFF);
  box-shadow: inset 3.5px -3.5px 11px 0px grey, 0 16px 28px -12px rgba(0,0,0,0.35);
  --lcd-bg: linear-gradient(135deg, #A5A59B, #D6D5D0);
  --lcd-fg: #484647;
  --lcd-line: #484647;
  --status-border: 1.5px solid #484647;
  --hl-bg: #484647;
  --hl-fg: #C1C1BA;
  --accent: #484647;
  --lcd-glow: none;
  --wheel-ink: #BABDC1;
}
.device.t-gen1 .screen {
  width: 205px;
  height: 166px;
  margin: 0 auto;
  border-radius: 7px;
  background: linear-gradient(135deg, #A5A59B, #D6D5D0);
  box-shadow: inset 0 0 7px 1.5px #4D4D4D;
  font-family: "RetroBoot System", "Chicago", "Pixelify Sans", ui-monospace, monospace;
  -webkit-font-smoothing: none;
  -moz-osx-font-smoothing: auto;
  font-smooth: never;
  color: #484647;
}
.device.t-gen1 .screen::after {
  display: none;
}
.device.t-gen1 .status {
  height: 25px;
}
.device.t-gen1 .view {
  top: 26px;
}
.device.t-gen1 .row {
  height: 28px;
  font-size: 14px;
}
.device.t-gen1 .bar {
  height: 28px;
}
/* Outer mechanical button ring (.outer-ring: 350px -> 253px) */
.device.t-gen1 .wheel {
  width: 253px;
  height: 253px;
  margin: 22px auto 0;
  border-radius: 50%;
}
.device.t-gen1 .outer-ring {
  display: block;
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background-color: #FFFFFF;
  box-shadow: inset 3.5px -3.5px 22px -5px #595959;
  overflow: hidden;
  pointer-events: none;
}
.device.t-gen1 .outer-ring::before,
.device.t-gen1 .outer-ring::after {
  content: "";
  position: absolute;
  top: 0;
  left: 50%;
  width: 0;
  height: 99%;
  border-left: 1px solid #4D4D4D;
}
.device.t-gen1 .outer-ring::before {
  transform: rotate(45deg);
}
.device.t-gen1 .outer-ring::after {
  transform: rotate(135deg);
}
/* Inner scroll wheel (.touch-wheel: 276px -> 200px) */
.device.t-gen1 .ring {
  inset: auto;
  top: 50%;
  left: 50%;
  width: 200px;
  height: 200px;
  transform: translate(-50%, -50%);
  border: 1.5px solid #4D4D4D;
  background: radial-gradient(farthest-side at 90% -70%, #999999, #F2F2F2);
  box-shadow: 3.5px -3.5px 22px -5px #595959;
  z-index: 1;
}
/* Center Select Button (.center-button: 100px -> 72px) */
.device.t-gen1 .center {
  left: 50%;
  top: 50%;
  width: 72px;
  height: 72px;
  margin: 0;
  transform: translate(-50%, -50%);
  border: 1.5px solid #BABDC1;
  background-color: #CBCCCE;
  background: radial-gradient(farthest-side at -90% 80%, #999999, #F2F2F2);
  box-shadow: none;
  z-index: 3;
}
/* Outer-ring buttons & curved MENU arc */
.device.t-gen1 .b.top {
  top: -4px;
  width: 145px;
  height: 50px;
}
.device.t-gen1 .b.top .menu-lbl {
  display: none;
}
.device.t-gen1 .b.top .menu-arc {
  display: block;
  width: 145px;
  height: 50px;
  overflow: visible;
}
.device.t-gen1 .b.top .menu-arc text {
  font-family: "Arial", sans-serif;
  font-size: 13px;
  font-weight: bold;
  fill: #BABDC1;
  letter-spacing: 0.06em;
}
.device.t-gen1 .b.lft { left: 7px; }
.device.t-gen1 .b.rgt { right: 7px; }
.device.t-gen1 .b.bot { bottom: 7px; }
`;

/* ======================================================================
 * Card
 * ==================================================================== */
class PocketMediaCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._stack = [];
    this._wheelMode = "volume";
    this._notchAngle = 0;
    this._keyCounter = 0;
  }

  static getStubConfig(hass) {
    const id = Object.keys(hass.states).find((e) => e.startsWith("media_player.") && hass.states[e].state !== "unavailable");
    return { entity: id || BROWSER };
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    if (config.entity && config.entity !== BROWSER && !String(config.entity).startsWith("media_player.")) {
      throw new Error("platinum-ipod-card: 'entity' must be a media_player entity or \"browser\"");
    }
    this._config = {
      root: "media-source://media_source/local/.",
      theme: "ivory",
      title: "iPod",
      menu_title: "Music",
      scale: 1,
      font: "chicago",
      click_sound: true,
      show_all_playable: false,
      show_unavailable: false,
      browser_player: true,
      browser_name: "This Device",
      ...config,
    };
    P.browserName = this._config.browser_name;
    if (this._built) this._applyConfig();
  }

  getCardSize() { return 10; }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    P.onHass(hass);
    if (!this._built) this._build();
    if (first) this._initState();
    this._refresh();
  }

  connectedCallback() {
    P.cards.add(this);
    if (this._built) {
      this._startTimer();
      this._refresh();
      const t = this._top();
      if (t && t.type === "game" && t.g) this._startGame(t);
    }
  }
  disconnectedCallback() { P.cards.delete(this); this._stopTimer(); }

  /* ---------------- setup ---------------- */

  _build() {
    if (this._config.font === "pixel" && !document.getElementById("pmc-font")) {
      const l = document.createElement("link");
      l.id = "pmc-font";
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600&display=swap";
      document.head.appendChild(l);
    }
    this.shadowRoot.innerHTML = `
      <style>${STYLE}</style>
      <ha-card>
        <div class="wrap">
          <div class="device" tabindex="0" role="application" aria-label="Media player">
            <div class="grille"><i></i></div>
            <div class="bezel"><div class="screen">
              <div class="status"><span class="st-play"></span><span class="st-title"></span><span class="st-batt"></span></div>
              <div class="view"></div>
              <div class="toast"></div>
            </div></div>
            <div class="wheel">
              <div class="outer-ring"></div>
              <div class="ring"></div>
              <div class="notch"></div>
              <span class="b top" data-b="menu">${ICON.menu}</span>
              <span class="b rgt" data-b="next">${ICON.next}</span>
              <span class="b bot" data-b="playpause">${ICON.pp}</span>
              <span class="b lft" data-b="prev">${ICON.prev}</span>
              <button class="center" aria-label="Select"></button>
            </div>
            <div class="badge"></div>
          </div>
        </div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._device = $(".device");
    this._screen = $(".screen");
    this._view = $(".view");
    this._stTitle = $(".st-title");
    this._stPlay = $(".st-play");
    this._stBatt = $(".st-batt");
    this._toastEl = $(".toast");
    this._wheel = $(".wheel");
    this._notch = $(".notch");
    this._center = $(".center");
    this._badge = $(".badge");
    this._bindInput();
    this._built = true;
    P.cards.add(this);
    this._applyConfig();
    this._startTimer();
  }

  _applyConfig() {
    const c = this._config;
    const themes = ["ivory", "graphite", "gen1"];
    const saved = lsGet("theme");
    const theme = themes.includes(saved) ? saved : themes.includes(c.theme) ? c.theme : "gen1";
    this._device.className = `device t-${theme}${c.font === "retroboot" ? " f-rb" : ""}`;
    this._theme = theme;
    this._battPct = null;
    if (c.accent) this._device.style.setProperty("--hl-bg", c.accent);
    if (c.accent_text) this._device.style.setProperty("--hl-fg", c.accent_text);
    const fonts = {
      chicago: "'Chicago', 'Pixelify Sans', ui-monospace, monospace",
      pixel: "'Pixelify Sans', ui-monospace, monospace",
      retroboot: "'RetroBoot System', 'Chicago', 'Pixelify Sans', ui-monospace, monospace",
      system: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    };
    this._device.style.setProperty("--pmc-font", fonts[c.font] || fonts.chicago);
    this._device.style.zoom = clamp(Number(c.scale) || 1, 0.5, 2);
    this._badge.textContent = c.title || "";
  }

  _initState() {
    if (!P.target || (P.target !== BROWSER && !this._hass.states[P.target])) {
      P.target = this._pickTarget();
      P.lastState = P.state()?.state;
    }
    this._stack = [this._mainScreen()];
    this._render();
  }

  _clickOn() {
    return P.settings.click != null ? P.settings.click === "1" : this._config.click_sound !== false;
  }

  _players() {
    const st = this._hass.states;
    const list = Array.isArray(this._config.entities)
      ? this._config.entities.map((e) => (typeof e === "string" ? { entity: e } : e)).filter((e) => e && e.entity)
      : Object.keys(st).filter((id) => id.startsWith("media_player.")).map((entity) => ({ entity }));
    const out = list
      .filter((p) => p.entity !== BROWSER && st[p.entity] && (this._config.show_unavailable || st[p.entity].state !== "unavailable"))
      .map((p) => ({ id: p.entity, name: p.name || st[p.entity].attributes.friendly_name || p.entity }));
    if (!Array.isArray(this._config.entities)) out.sort((a, b) => a.name.localeCompare(b.name));
    if (this._config.browser_player !== false) out.unshift({ id: BROWSER, name: this._config.browser_name });
    return out;
  }

  _pickTarget() {
    const st = this._hass.states;
    const browserOk = this._config.browser_player !== false;
    const saved = lsGet("target");
    if (saved === BROWSER && browserOk) return BROWSER;
    if (saved && st[saved]) return saved;
    const ent = this._config.entity;
    if (ent === BROWSER && browserOk) return BROWSER;
    if (ent && st[ent]) return ent;
    const p = this._players().find((x) => x.id !== BROWSER && (st[x.id].attributes.supported_features || 0) & F.PLAY_MEDIA);
    return p ? p.id : browserOk ? BROWSER : null;
  }

  _targetName() {
    if (P.target === BROWSER) return this._config.browser_name;
    const p = this._players().find((x) => x.id === P.target);
    return p ? p.name : P.state()?.attributes.friendly_name || "No speaker";
  }

  /* ---------------- screens ---------------- */

  _key(t) { return `${t}:${++this._keyCounter}`; }

  _mainScreen() {
    return {
      key: this._key("main"), type: "list", title: this._config.title || "iPod", sel: 0, top: 0,
      items: [
        { label: this._config.menu_title || "Music", kind: "nav", arrow: true, action: () => this._openFolder(this._config.root, this._config.menu_title || "Music") },
        { label: "Playlists", kind: "nav", arrow: true, action: () => this._push(this._playlistsScreen()) },
        { label: "Radio", kind: "nav", arrow: true, action: () => this._push(this._radioScreen()) },
        { label: "Now Playing", kind: "nav", arrow: true, action: () => this._push(this._npScreen()) },
        { label: "Settings", kind: "nav", arrow: true, action: () => this._push(this._settingsScreen()) },
      ],
    };
  }

  _npScreen() { return { key: this._key("np"), type: "np", title: "Now Playing" }; }

  _speakersScreen() {
    const players = this._players();
    const items = players.length
      ? players.map((p) => ({ label: p.name, kind: "speaker", id: p.id, check: p.id === P.target }))
      : [{ label: "No media players found", kind: "none" }];
    const sel = Math.max(0, items.findIndex((i) => i.check));
    return { key: this._key("spk"), type: "list", title: "Speakers", sel, top: 0, items };
  }

  _settingsScreen() {
    const s = P.settings;
    const scr = { key: this._key("set"), type: "list", title: "Settings", sel: 0, top: 0, items: [] };
    const build = () => {
      scr.items = [
        { label: "About", kind: "nav", arrow: true, action: () => {
          this._push({ key: this._key("about"), type: "info", title: "About" });
          this._countSongs();
        } },
        { label: "Speakers", kind: "nav", arrow: true, action: () => this._push(this._speakersScreen()) },
        { label: "Shuffle", kind: "toggle", value: s.shuffle ? "On" : "Off", toggle: () => P.setShuffle(!s.shuffle) },
        { label: "Repeat", kind: "toggle", value: REPEAT[s.repeat], toggle: () => P.cycleRepeat() },
        { label: "Auto-Change Directory", kind: "toggle", value: s.autoDir ? "On" : "Off", toggle: () => P.setAutoDir(!s.autoDir) },
        { label: "Clicker", kind: "toggle", value: this._clickOn() ? "On" : "Off", toggle: () => { s.click = this._clickOn() ? "0" : "1"; lsSet("click", s.click); } },
        { label: "Theme", kind: "toggle", value: (THEMES.find((t) => t[0] === this._theme) || THEMES[0])[1], toggle: () => {
          const i = THEMES.findIndex((t) => t[0] === this._theme);
          lsSet("theme", THEMES[(i + 1) % THEMES.length][0]);
          this._applyConfig();
        } },
        { label: "Wheel", kind: "toggle", value: this._wheelMode === "volume" ? "Volume" : "Scrub", toggle: () => { this._wheelMode = this._wheelMode === "volume" ? "scrub" : "volume"; } },
      ];
    };
    build();
    scr.rebuild = build;
    return scr;
  }

  async _openFolder(id, title) {
    const scr = { key: this._key("dir"), type: "list", title, sel: 0, top: 0, items: [], loading: true, id };
    this._push(scr);
    try {
      const res = await this._hass.callWS({ type: "media_source/browse_media", media_content_id: id });
      const folders = [], tracks = [];
      for (const c of res.children || []) {
        if (c.can_expand) {
          folders.push({ label: c.title, kind: "folder", id: c.media_content_id, arrow: true });
        } else if (c.can_play && this._isAudio(c)) {
          tracks.push({ label: c.title.replace(AUDIO_EXT, ""), kind: "track", id: c.media_content_id, type: c.media_content_type, thumb: c.thumbnail || res.thumbnail });
        }
      }
      const items = [...folders];
      if (tracks.length > 1) items.push({ label: "Shuffle Songs", kind: "nav", action: () => this._playQueue(tracks, -1, title, true) });
      items.push(...tracks);
      scr.tracks = tracks;
      scr.items = items.length ? items : [{ label: "No audio here", kind: "none" }];
    } catch (e) {
      scr.items = [{ label: `Error: ${e.message || e.code || "browse failed"}`, kind: "none" }];
    }
    scr.loading = false;
    scr.dirty = true;
    if (this._top() === scr) this._render();
  }

  // Count every audio file under the music folder (all subfolders), a few
  // folders at a time; the result is kept for 10 minutes.
  _countSongs() {
    const root = this._config.root;
    if (P.counting) return;
    if (P.songCount != null && P.songRoot === root && Date.now() - (P.songCountAt || 0) < 600000) return;
    P.counting = true;
    P.songCount = 0;
    P.songRoot = root;
    const queue = [root];
    let folders = 0, active = 0, painted = 0;
    const worker = async () => {
      for (;;) {
        if (!queue.length) {
          if (!active) return;
          await new Promise((r) => setTimeout(r, 40));
          continue;
        }
        if (folders >= 5000) return;
        const id = queue.shift();
        folders++;
        active++;
        try {
          const res = await this._hass.callWS({ type: "media_source/browse_media", media_content_id: id });
          for (const c of res.children || []) {
            if (c.can_expand) queue.push(c.media_content_id);
            else if (c.can_play && this._isAudio(c)) P.songCount++;
          }
        } catch (e) { /* skip a folder that can't be read */ }
        active--;
        if (Date.now() - painted > 400) { painted = Date.now(); this._paintInfo(); }
      }
    };
    Promise.all([worker(), worker(), worker(), worker()]).finally(() => {
      P.counting = false;
      P.songCountAt = Date.now();
      this._paintInfo();
    });
  }

  // Drive size from System Monitor sensors (or disk_free_entity / disk_use_entity), in GB.
  _diskGB(cfgId, re) {
    const st = this._hass.states;
    const id = cfgId && st[cfgId] ? cfgId : Object.keys(st).find((k) => re.test(k));
    const e = id && st[id];
    if (!e) return null;
    const v = parseFloat(e.state);
    if (!isFinite(v)) return null;
    const unit = String(e.attributes.unit_of_measurement || "GB");
    const f = { B: 1e-9, kB: 1e-6, KB: 1e-6, MB: 1e-3, GB: 1, TB: 1000,
      KiB: 1024 / 1e9, MiB: 1048576 / 1e9, GiB: 1.073741824, TiB: 1099.511627776 }[unit];
    return v * (f == null ? 1 : f);
  }

  _renderInfo(s) {
    this._viewKey = s.key;
    const free = this._diskGB(this._config.disk_free_entity, /^sensor\..*disk_free/);
    const used = this._diskGB(this._config.disk_use_entity, /^sensor\..*disk_use(?!age)/);
    const gb = (v) => (v == null ? "—" : `${v.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} GB`);
    const songs = P.songCount == null ? "…" : `${P.songCount.toLocaleString()}${P.counting ? "…" : ""}`;
    const rows = [
      ["Songs", songs],
      ["Capacity", gb(free != null && used != null ? free + used : null)],
      ["Available", gb(free)],
      ["Version", PMC_VERSION],
    ];
    this._view.innerHTML = `<div class="info">${
      rows.map(([k, v]) => `<div class="info-row"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join("")}</div>`;
  }

  /* ---------------- long-press actions ---------------- */

  _contextScreen() {
    const s = P.settings;
    const scr = { key: this._key("ctx"), type: "list", ctx: true, title: "Options", sel: 0, top: 0, items: [] };
    const build = () => {
      const cur = P.current;
      const isFav = !!cur && favLoad().some((f) => f.id === cur.id);
      scr.items = [
        cur
          ? { label: isFav ? "Remove Favorite" : "Add to Favorites", kind: "toggle", toggle: () => {
              const list = favLoad().filter((f) => f.id !== cur.id);
              if (!isFav) list.push({ id: cur.id, label: cur.label, type: cur.type, folder: cur.folder, thumb: cur.thumb });
              favSave(list);
              this._toast(isFav ? "Removed from Favorites" : "Added to Favorites");
            } }
          : { label: "Add to Favorites", kind: "none" },
        cur ? { label: "Add to Playlist", kind: "nav", arrow: true, action: () => this._push(this._addToPlaylistScreen(cur)) }
          : { label: "Add to Playlist", kind: "none" },
        ...(() => {
          const pl = cur && P.source && P.source !== "favorites" ? plLoad().find((x) => x.id === P.source) : null;
          if (!pl || !pl.tracks.some((t) => t.id === cur.id)) return [];
          return [{ label: `Remove from ${pl.name}`, kind: "toggle", toggle: () => {
            const list = plLoad();
            const x = list.find((y) => y.id === pl.id);
            if (x) { x.tracks = x.tracks.filter((t) => t.id !== cur.id); plSave(list); }
            this._toast(`Removed from ${pl.name}`);
          } }];
        })(),
        { label: "Shuffle", kind: "toggle", value: s.shuffle ? "On" : "Off", toggle: () => P.setShuffle(!s.shuffle) },
        { label: "Repeat", kind: "toggle", value: REPEAT[s.repeat], toggle: () => P.cycleRepeat() },
        { label: "Auto-Change Directory", kind: "toggle", value: s.autoDir ? "On" : "Off", toggle: () => P.setAutoDir(!s.autoDir) },
      ];
    };
    build();
    scr.rebuild = build;
    return scr;
  }

  _favoritesScreen() {
    const scr = { key: this._key("favs"), type: "list", title: "Favorites", sel: 0, top: 0, items: [], source: "favorites" };
    scr.reload = () => {
      const tracks = favLoad().map((f) => ({ ...f, kind: "track" }));
      scr.tracks = tracks;
      scr.items = tracks.length
        ? [...(tracks.length > 1 ? [{ label: "Shuffle Songs", kind: "nav", action: () => this._playQueue(tracks, -1, "Favorites", true) }] : []), ...tracks]
        : [{ label: "No favorites yet", kind: "none" }];
    };
    scr.reload();
    return scr;
  }

  _playlistsScreen() {
    const scr = { key: this._key("pls"), type: "list", title: "Playlists", sel: 0, top: 0, items: [] };
    scr.reload = () => {
      scr.items = [
        { label: "Favorites", kind: "nav", arrow: true, action: () => this._push(this._favoritesScreen()) },
        ...plLoad().map((pl) => ({ label: pl.name, kind: "nav", arrow: true, action: () => this._push(this._playlistScreen(pl.id)) })),
        { label: "New Playlist", kind: "nav", action: () => {
          if (this._newPlaylist()) { scr.reload(); scr.dirty = true; this._render(); }
        } },
      ];
    };
    scr.reload();
    return scr;
  }

  _playlistScreen(id) {
    const scr = { key: this._key("pl"), type: "list", title: "Playlist", sel: 0, top: 0, items: [], source: id };
    scr.reload = () => {
      const pl = plLoad().find((x) => x.id === id);
      if (!pl) { scr.tracks = []; scr.items = [{ label: "Playlist deleted", kind: "none" }]; return; }
      scr.title = pl.name;
      const tracks = pl.tracks.map((t) => ({ ...t, kind: "track" }));
      scr.tracks = tracks;
      scr.items = [
        ...(tracks.length > 1 ? [{ label: "Shuffle Songs", kind: "nav", action: () => this._playQueue(tracks, -1, pl.name, true) }] : []),
        ...(tracks.length ? tracks : [{ label: "No songs yet", kind: "none" }]),
        { label: "Delete Playlist", kind: "nav", action: () => {
          if (scr.confirm) {
            plSave(plLoad().filter((x) => x.id !== id));
            this._toast(`Deleted ${pl.name}`);
            this._pop();
          } else {
            scr.confirm = true;
            this._toast("Press again to delete");
            setTimeout(() => { scr.confirm = false; }, 3000);
          }
        } },
      ];
    };
    scr.reload();
    return scr;
  }

  // Ask for a name (a default is offered), optionally starting with one song.
  _newPlaylist(track) {
    const list = plLoad();
    let n = list.length + 1;
    while (list.some((x) => x.name === `Playlist ${n}`)) n++;
    let name = `Playlist ${n}`;
    try {
      const v = window.prompt("Name your playlist", name);
      if (v === null) return null;
      if (v.trim()) name = v.trim().slice(0, 40);
    } catch (e) { /* no text prompt here: keep the default name */ }
    const pl = { id: `pl${Date.now().toString(36)}`, name, tracks: track ? [trackRef(track)] : [] };
    list.push(pl);
    plSave(list);
    this._toast(track ? `Added to ${name}` : `Created ${name}`);
    return pl;
  }

  // Options > Add to Playlist: pick a playlist (or make a new one) for the current song.
  _addToPlaylistScreen(track) {
    const scr = { key: this._key("addpl"), type: "list", ctx: true, title: "Add to Playlist", sel: 0, top: 0, items: [] };
    scr.items = [
      ...plLoad().map((pl) => ({ label: pl.name, kind: "nav", action: () => {
        const list = plLoad();
        const x = list.find((y) => y.id === pl.id);
        if (!x) return;
        if (x.tracks.some((t) => t.id === track.id)) { this._toast(`Already in ${x.name}`); return; }
        x.tracks.push(trackRef(track));
        plSave(list);
        this._toast(`Added to ${x.name}`);
        this._pop();
      } })),
      { label: "New Playlist", kind: "nav", action: () => { if (this._newPlaylist(track)) this._pop(); } },
    ];
    return scr;
  }

  _radioScreen() {
    const groups = [...RADIO];
    const mine = radioStars();
    if (mine.length) groups.unshift({ label: "My Stations", stations: mine });
    return {
      key: this._key("radio"), type: "list", title: "Radio", sel: 0, top: 0,
      items: groups.map((g) => ({ label: g.label, kind: "nav", arrow: true, action: () => this._push(this._stationsScreen(g)) })),
    };
  }

  _stationsScreen(g) {
    const tracks = g.stations.map(([name, desc, url]) => ({ label: name, kind: "track", id: url, type: "music", radio: true, desc }));
    return { key: this._key("st"), type: "list", title: g.label, sel: 0, top: 0, tracks, items: tracks };
  }

  _goHome() {
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
    this._stack = [this._stack[0]];
    this._stack[0].dirty = true;
    this._render();
  }

  _powerOff() {
    if (this._off) return;
    const t = this._top();
    if (t && t.type === "game" && t.g && t.g.state === "play") t.g.state = "paused";
    const st = P.state();
    if (st && st.state === "playing") {
      P.userStop = true;
      P.call(P.supports(F.PAUSE) ? "media_pause" : "media_stop");
    }
    this._off = true;
    this._device.classList.add("off");
  }

  _powerOn() {
    this._off = false;
    this._device.classList.remove("off");
    this._click();
    this._boot();
  }

  // A short boot screen (music note + loading bar); buttons wait until it's done.
  _boot() {
    this._booting = true;
    const el = document.createElement("div");
    el.className = "boot";
    el.innerHTML = `<svg viewBox="0 0 24 24"><path d="M9 3v10.6A3.5 3.5 0 1 0 11 17V7h6V3z"/></svg><div class="boot-bar"><i></i></div>`;
    this._screen.appendChild(el);
    setTimeout(() => el.classList.add("done"), 1700);
    setTimeout(() => { el.remove(); this._booting = false; }, 2000);
  }

  /* ---------------- Bricks (hidden game) ---------------- */

  _gamesScreen() {
    return {
      key: this._key("games"), type: "list", title: "Games", sel: 0, top: 0,
      items: [["bricks", "Bricks"], ["flap", "Flap"], ["copter", "Copter"], ["runner", "Runner"]].map(([kind, label]) => ({
        label, kind: "nav", arrow: true,
        action: () => this._push({ key: this._key(kind), type: "game", game: kind, title: label }),
      })),
    };
  }

  _renderGame(s) {
    this._viewKey = s.key;
    this._view.innerHTML = `<canvas class="game"></canvas>`;
    const cv = this._view.querySelector("canvas");
    const W = this._view.clientWidth || 210, H = this._view.clientHeight || 156;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = `${W}px`;
    cv.style.height = `${H}px`;
    const ctx = cv.getContext("2d");
    ctx.scale(dpr, dpr);
    const g = s.g || (s.g = s.game && s.game !== "bricks" ? this._newMini(s.game, W, H) : this._newGame(W, H));
    const cs = getComputedStyle(this._view);
    Object.assign(g, { cv, ctx, fg: cs.color, font: cs.fontFamily });
    const toX = (e) => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) * (W / (r.width || W)); };
    if (g.mini) {
      cv.addEventListener("pointerdown", (e) => { e.preventDefault(); g.hold = true; this._miniAction(g); });
      ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => cv.addEventListener(ev, () => { g.hold = false; }));
    } else {
      cv.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.buttons) this._paddleTo(g, toX(e)); });
      cv.addEventListener("pointerdown", (e) => { e.preventDefault(); this._paddleTo(g, toX(e)); });
      cv.addEventListener("click", () => { if (g.stuck || g.state !== "play") this._gameAction(g); });
    }
    this._startGame(s);
  }

  _newGame(W, H) {
    const g = { W, H, hi: parseInt(lsGet("bricks_hi"), 10) || 0 };
    this._restartGame(g);
    return g;
  }

  _restartGame(g) {
    Object.assign(g, { score: 0, lives: 3, level: 1, state: "ready", px: null });
    this._layoutBricks(g);
    this._resetBall(g);
  }

  _layoutBricks(g) {
    const cols = 8, rows = 4, top = 18, gap = 2, side = 4, bh = 6;
    const bw = (g.W - side * 2 - gap * (cols - 1)) / cols;
    g.bricks = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) g.bricks.push({ x: side + c * (bw + gap), y: top + r * (bh + gap), w: bw, h: bh, on: true });
    }
  }

  _resetBall(g) {
    g.pw = 36; g.ph = 4; g.py = g.H - 10; g.r = 2;
    if (g.px == null) g.px = (g.W - g.pw) / 2;
    g.bx = g.px + g.pw / 2;
    g.by = g.py - g.r - 1;
    g.speed = 110 + (g.level - 1) * 15;
    g.vx = 0; g.vy = 0; g.stuck = true;
  }

  _paddleTo(g, x) {
    g.px = clamp(x - g.pw / 2, 0, g.W - g.pw);
    if (g.stuck) g.bx = g.px + g.pw / 2;
  }
  _paddleBy(g, d) { this._paddleTo(g, g.px + g.pw / 2 + d); }

  // Center / Enter / play: serve the ball, pause and resume, or start over after Game Over.
  _gameAction(g) {
    if (g.state === "over") { this._restartGame(g); return; }
    if (g.stuck) {
      const a = Math.random() * 0.6 - 0.3;
      g.vx = g.speed * Math.sin(a);
      g.vy = -g.speed * Math.cos(a);
      g.stuck = false;
      g.state = "play";
      return;
    }
    g.state = g.state === "paused" ? "play" : "paused";
  }

  _startGame(s) {
    const g = s.g;
    if (this._raf) cancelAnimationFrame(this._raf);
    let last = performance.now();
    const step = (now) => {
      if (this._top() !== s || !this.isConnected || !g.cv.isConnected) { this._raf = null; return; }
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (g.mini) {
        if (g.state === "play") MINI[g.mini].update(g, dt, () => this._miniOver(g));
        this._drawMini(g);
      } else {
        if (g.state === "play" && !g.stuck) this._gamePhysics(g, dt);
        this._drawGame(g);
      }
      this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  }

  _gamePhysics(g, dt) {
    const n = Math.max(1, Math.ceil((Math.hypot(g.vx, g.vy) * dt) / 2));
    const h = dt / n;
    for (let i = 0; i < n && !g.stuck; i++) {
      g.bx += g.vx * h;
      g.by += g.vy * h;
      if (g.bx < g.r) { g.bx = g.r; g.vx = Math.abs(g.vx); }
      if (g.bx > g.W - g.r) { g.bx = g.W - g.r; g.vx = -Math.abs(g.vx); }
      if (g.by < 14 + g.r) { g.by = 14 + g.r; g.vy = Math.abs(g.vy); }
      // Paddle: the further from its middle, the steeper the bounce.
      if (g.vy > 0 && g.by + g.r >= g.py && g.by + g.r <= g.py + g.ph + 3 &&
          g.bx >= g.px - g.r && g.bx <= g.px + g.pw + g.r) {
        const hit = clamp((g.bx - (g.px + g.pw / 2)) / (g.pw / 2), -1, 1);
        const sp = Math.hypot(g.vx, g.vy);
        g.vx = sp * Math.sin(hit * 1.05);
        g.vy = -sp * Math.cos(hit * 1.05);
        g.by = g.py - g.r;
      }
      for (const b of g.bricks) {
        if (!b.on || g.bx + g.r < b.x || g.bx - g.r > b.x + b.w || g.by + g.r < b.y || g.by - g.r > b.y + b.h) continue;
        b.on = false;
        g.score += 10;
        const ox = Math.min(g.bx + g.r - b.x, b.x + b.w - (g.bx - g.r));
        const oy = Math.min(g.by + g.r - b.y, b.y + b.h - (g.by - g.r));
        if (ox < oy) g.vx = -g.vx; else g.vy = -g.vy;
        const sp = Math.hypot(g.vx, g.vy), ns = Math.min(sp * 1.01, 260);
        g.vx *= ns / sp;
        g.vy *= ns / sp;
        if (g.score > g.hi) { g.hi = g.score; lsSet("bricks_hi", String(g.hi)); }
        this._click();
        break;
      }
      if (!g.bricks.some((b) => b.on)) {
        g.level++;
        this._layoutBricks(g);
        this._resetBall(g);
        g.state = "ready";
        return;
      }
      if (g.by - g.r > g.H) {
        g.lives--;
        if (g.lives <= 0) { g.state = "over"; g.stuck = true; g.vx = 0; g.vy = 0; return; }
        this._resetBall(g);
        g.state = "ready";
        return;
      }
    }
  }

  _drawGame(g) {
    const c = g.ctx, W = g.W, H = g.H;
    c.clearRect(0, 0, W, H);
    c.fillStyle = g.fg;
    c.textBaseline = "top";
    c.font = `10px ${g.font}`;
    c.textAlign = "left";
    c.fillText(String(g.score), 4, 2);
    c.textAlign = "center";
    c.fillText(`HI ${g.hi}`, W / 2, 2);
    for (let i = 0; i < g.lives; i++) c.fillRect(W - 8 - i * 7, 4, 4, 4);
    c.fillRect(0, 13, W, 1);
    for (const b of g.bricks) if (b.on) c.fillRect(b.x, b.y, b.w, b.h);
    c.fillRect(g.px, g.py, g.pw, g.ph);
    c.fillRect(g.bx - g.r, g.by - g.r, g.r * 2, g.r * 2);
    const msg = g.state === "over" ? "Game Over"
      : g.state === "paused" ? "Paused"
      : g.stuck ? (g.level > 1 && g.score > 0 ? `Level ${g.level}` : "Press center") : "";
    if (msg) {
      c.textAlign = "center";
      c.font = `12px ${g.font}`;
      c.fillText(msg, W / 2, H * 0.56);
    }
  }

  _newMini(kind, W, H) {
    const g = { mini: kind, W, H, hi: parseInt(lsGet(`${kind}_hi`), 10) || 0, state: "ready", hold: false };
    MINI[kind].reset(g);
    return g;
  }

  // Center / Enter / Space / tap: start, flap / jump, resume, or start over.
  _miniAction(g) {
    if (g.state === "over") { MINI[g.mini].reset(g); g.state = "ready"; return; }
    if (g.state === "paused") { g.state = "play"; return; }
    if (g.state === "ready") g.state = "play";
    MINI[g.mini].act(g);
  }

  _miniOver(g) {
    g.state = "over";
    g.hold = false;
    const sc = Math.floor(g.score);
    if (sc > g.hi) { g.hi = sc; lsSet(`${g.mini}_hi`, String(sc)); }
  }

  _drawMini(g) {
    const c = g.ctx, W = g.W, H = g.H;
    c.clearRect(0, 0, W, H);
    c.fillStyle = g.fg;
    c.textBaseline = "top";
    c.font = `10px ${g.font}`;
    c.textAlign = "left";
    c.fillText(String(Math.floor(g.score)), 4, 2);
    c.textAlign = "center";
    c.fillText(`HI ${g.hi}`, W / 2, 2);
    c.fillRect(0, 13, W, 1);
    MINI[g.mini].draw(c, g);
    const hint = g.mini === "copter" ? "Hold center" : "Press center";
    const msg = g.state === "over" ? "Game Over" : g.state === "paused" ? "Paused" : g.state === "ready" ? hint : "";
    if (msg) {
      c.font = `12px ${g.font}`;
      const w = c.measureText(msg).width + 10;
      c.clearRect(W / 2 - w / 2, H * 0.56 - 3, w, 18);
      c.textAlign = "center";
      c.fillText(msg, W / 2, H * 0.56);
    }
  }

  _paintInfo() {
    const t = this._top();
    if (this._built && t && t.type === "info") this._renderInfo(t);
  }

  _isAudio(c) {
    P.showAll = !!this._config.show_all_playable;
    return isAudioItem(c, P.showAll);
  }

  _top() { return this._stack[this._stack.length - 1]; }
  _push(scr) { this._stack.push(scr); this._render(); }
  _pop() {
    if (this._stack.length > 1) {
      this._stack.pop();
      const t = this._top();
      if (t.reload) t.reload(); // lists that may have changed (playlists, favorites)
      t.dirty = true;
      this._render();
    }
  }

  /* ---------------- rendering ---------------- */

  _render() {
    const s = this._top();
    if (!s) return;
    this._stTitle.textContent = s.title;
    if (s.type === "np") this._renderNP(s);
    else if (s.type === "info") this._renderInfo(s);
    else if (s.type === "game") this._renderGame(s);
    else this._renderList(s);
    this._updateStatus();
  }

  _rowHeight() {
    if (this._theme === "gen1") return 28;
    if (this._theme === "graphite") return 30;
    return ROW_H;
  }

  _renderList(s) {
    const rowH = this._rowHeight();
    if (this._viewKey !== s.key || s.dirty) {
      this._viewKey = s.key;
      s.dirty = false;
      if (s.loading) {
        this._view.innerHTML = `<div class="msg"><span class="spin"></span>Loading…</div>`;
        this._viewKey = null;
        return;
      }
      const curId = P.current?.id;
      const scroll = s.items.length > VISIBLE;
      const rows = s.items.map((it, i) => {
        const right = it.value != null ? `<span class="val">${esc(it.value)}</span>` : "";
        const icon = it.arrow ? ICON.chev : it.check ? ICON.check : it.kind === "track" && it.id === curId ? ICON.note : "";
        return `<div class="row${it.kind === "none" ? " dim" : ""}" data-i="${i}"><span class="lbl">${esc(it.label)}</span>${right}${icon}</div>`;
      }).join("");
      this._view.innerHTML = `<div class="list${scroll ? " has-sb" : ""}"><div class="rows"><div class="bar"></div>${rows}</div>${scroll ? '<div class="sb"><i></i></div>' : ""}</div>`;
      this._view.querySelectorAll(".row").forEach((r) => r.addEventListener("click", () => {
        s.sel = Number(r.dataset.i);
        this._updateSel(s);
        this._activate();
      }));
    }
    this._updateSel(s, rowH);
  }

  _updateSel(s, rowH = this._rowHeight()) {
    const n = s.items.length;
    s.sel = clamp(s.sel, 0, Math.max(0, n - 1));
    if (s.sel < s.top) s.top = s.sel;
    if (s.sel >= s.top + VISIBLE) s.top = s.sel - VISIBLE + 1;
    s.top = clamp(s.top, 0, Math.max(0, n - VISIBLE));
    const rows = this._view.querySelector(".rows");
    if (!rows) return;
    rows.style.transform = `translateY(${-s.top * rowH}px)`;
    const bar = rows.querySelector(".bar");
    bar.style.transform = `translateY(${s.sel * rowH}px)`;
    bar.style.display = s.items[s.sel]?.kind === "none" && n === 1 ? "none" : "";
    rows.querySelectorAll(".row").forEach((r, i) => r.classList.toggle("sel", i === s.sel));
    const thumb = this._view.querySelector(".sb i");
    if (thumb) {
      thumb.style.height = `${(VISIBLE / n) * 100}%`;
      thumb.style.top = `${(s.top / n) * 100}%`;
    }
  }

  _renderNP(s) {
    this._viewKey = s.key;
    this._view.innerHTML = `
      <div class="np">
        <div class="np-idx"><span class="i-n"></span><span class="i-m"></span></div>
        <div class="np-main">
          <div class="np-art"></div>
          <div class="np-meta">
            <div class="mq np-title"><span></span></div>
            <div class="mq np-sub"><span></span></div>
            <div class="mq np-alb"><span></span></div>
          </div>
        </div>
        <div class="np-spk"></div>
        <div class="np-meter">
          <div class="prog"><div class="track"><i></i></div><div class="times"><span class="t-el"></span><span class="t-rem"></span></div></div>
          <div class="vol">${ICON.spk}<div class="track"><i></i></div></div>
        </div>
      </div>`;
    const q = (x) => this._view.querySelector(x);
    this._np = {
      root: q(".np"), idx: q(".i-n"), mode: q(".i-m"), art: q(".np-art"),
      title: q(".np-title"), sub: q(".np-sub"), alb: q(".np-alb"), spk: q(".np-spk"),
      meter: q(".np-meter"), fill: q(".prog .track i"), el: q(".t-el"), rem: q(".t-rem"), vol: q(".vol .track i"),
    };
    this._npText = {};
    this._npArtKey = undefined;
    this._updateNP();
  }

    _updateNP() {
    const n = this._np;
    if (!n || !n.root.isConnected) return;
    const st = P.state();
    const a = st?.attributes || {};
    const active = st && ["playing", "paused", "buffering", "on"].includes(st.state);
    // Not playing, but a song is remembered: show it (press play to pick up where you left off).
    const last = !active && P.current ? P.last || { pos: 0, dur: null } : null;
    const title = (active && a.media_title) || (active && P.current?.label) || (last && P.current.label) || "Nothing Playing";
    const sub = active ? a.media_artist || P.current?.folder || ""
      : last ? P.current.folder || "" : "Pick something from Music";
    const alb = active ? a.media_album_name || P.current?.folder || ""
      : last ? P.current.folder || "" : "";

    // --- START OF REPLACED BLOCK ---
    const rawArt = (active && a.entity_picture) || P.current?.thumb || "";
    const directArtUrl = rawArt
      ? (/^(https?:|data:|blob:)/i.test(rawArt) ? rawArt : this._hass?.hassUrl ? this._hass.hassUrl(rawArt) : rawArt)
      : "";
    const artKey = directArtUrl || P.current?.id || "";

    if (this._npArtKey !== artKey) {
      this._npArtKey = artKey;
      const setArt = (src) => {
        n.art.innerHTML = src ? `<img src="${esc(src)}" alt="" />` : ICON.art;
        const img = n.art.querySelector("img");
        if (img) img.onerror = () => { n.art.innerHTML = ICON.art; };
      };
      if (directArtUrl) {
        setArt(directArtUrl);
      } else if (P.current?.id && !P.current?.radio && this._hass) {
        setArt("");
        const trackId = P.current.id;
        (async () => {
          try {
            const mediaUrl = P.isBrowser() && P.audio?.src && !P.audio.src.startsWith("blob:")
              ? P.audio.src
              : await P.resolve(trackId).then((r) => (/^https?:/i.test(r.url) ? r.url : this._hass.hassUrl ? this._hass.hassUrl(r.url) : r.url));
            const embedded = await extractEmbeddedArt(mediaUrl);
            if (this._npArtKey === artKey && embedded) setArt(embedded);
          } catch (e) { /* fallback icon remains */ }
        })();
      } else {
        setArt("");
      }
    }
    // --- END OF REPLACED BLOCK ---

    this._setText(n.title, "title", title, true);
    this._setText(n.sub, "sub", sub, true);
    this._setText(n.alb, "alb", alb, true);
    this._setText(n.spk, "spk", `on ${this._targetName()}`);

    this._setText(n.title, "title", title, true);
    this._setText(n.sub, "sub", sub, true);
    this._setText(n.alb, "alb", alb, true);
    this._setText(n.spk, "spk", `on ${this._targetName()}`);
    this._setText(n.idx, "idx", P.current && P.queue.length ? `${P.qi + 1} of ${P.queue.length}` : "");
    this._setText(n.mode, "mode", this._wheelMode === "scrub" ? "Scrub" : P.settings.shuffle ? "Shuffle" : "");
    n.root.classList.toggle("playing", st?.state === "playing");

    const dur = last ? last.dur : a.media_duration;
    const pos = this._scrubPos != null ? this._scrubPos : last ? last.pos : P.pos(st);
    const pct = dur && pos != null ? clamp((pos / dur) * 100, 0, 100) : 0;
    n.fill.style.width = `${pct}%`;
    n.el.textContent = active || last ? fmt(pos) : "";
    n.rem.textContent = (active || last) && dur ? `-${fmt(dur - (pos || 0))}` : "";

    const showVol = Date.now() < (this._volShowUntil || 0);
    n.meter.classList.toggle("show-vol", showVol);
    n.meter.classList.toggle("scrub", this._wheelMode === "scrub");
    const vol = this._localVol != null ? this._localVol : a.volume_level || 0;
    n.vol.style.width = `${clamp(vol * 100, 0, 100)}%`;
  }

  _setText(el, k, text, marquee) {
    if (this._npText[k] === text) return;
    this._npText[k] = text;
    if (!marquee) { el.textContent = text; return; }
    el.firstChild.textContent = text;
    el.classList.remove("run");
    requestAnimationFrame(() => {
      const over = el.firstChild.scrollWidth - el.clientWidth;
      if (over > 4) {
        el.style.setProperty("--mq", `-${over + 6}px`);
        el.style.setProperty("--mqd", `${Math.max(3, over / 20)}s`);
        el.classList.add("run");
      }
    });
  }

  _updateStatus() {
    const s = P.state()?.state;
    this._stPlay.innerHTML = s === "playing" ? ICON.play : s === "paused" ? ICON.pause : "";
    let pct = 100;
    const be = this._config.battery_entity;
    if (be && this._hass.states[be]) {
      const v = parseFloat(this._hass.states[be].state);
      if (isFinite(v)) pct = clamp(v, 0, 100);
    }
    const fillW = Math.round((pct / 100) * 21);
    const key = `${this._theme}:${fillW}`;
    if (this._battPct !== key) {
      this._battPct = key;
      if (this._theme === "graphite") {
        const solid = fillW > 0 ? `<rect x="2" y="2" width="${fillW}" height="9" rx="1" fill="url(#pmc-batt-g)"/>` : "";
        this._stBatt.innerHTML = `<svg viewBox="0 0 28 13"><defs><linearGradient id="pmc-batt-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8be68f"/><stop offset="48%" stop-color="#3bc948"/><stop offset="52%" stop-color="#1ca62c"/><stop offset="100%" stop-color="#58d663"/></linearGradient></defs><rect x=".5" y=".5" width="24" height="12" rx="1.5" fill="#f7f9fb" stroke="#5b6673" stroke-width="1"/><rect x="25" y="3.5" width="2.2" height="6" rx=".7" fill="#5b6673"/>${solid}</svg>`;
      } else {
        const solid = fillW > 0 ? `<rect x="2" y="2" width="${fillW}" height="9" fill="currentColor"/>` : "";
        this._stBatt.innerHTML = `<svg viewBox="0 0 28 13"><rect x=".5" y=".5" width="24" height="12" fill="none" stroke="currentColor" stroke-width="1"/><rect x="25.5" y="3.5" width="2" height="6" fill="currentColor"/>${solid}</svg>`;
      }
    }
  }

  _toast(msg) {
    this._toastEl.textContent = msg;
    this._toastEl.classList.add("on");
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => this._toastEl.classList.remove("on"), 2200);
  }

  /* ---------------- live updates ---------------- */

  _refresh() {
    if (!this._built || !this._stack.length) return;
    this._updateStatus();
    if (this._top().type === "np") this._updateNP();
    else if (this._top().type === "info" && Date.now() - (this._infoPainted || 0) > 5000) {
      this._infoPainted = Date.now();
      this._paintInfo();
    }
  }

  // Called by the shared player.
  _onPlayer(kind, msg) {
    if (!this._built || !this._stack.length) return;
    if (kind === "toast") { this._toast(msg); return; }
    if (kind === "track") {
      this._npText = {};
      const t = this._top();
      if (t.type === "list" && t.tracks) { t.dirty = true; this._render(); return; }
    }
    this._refresh();
  }

  _startTimer() {
    this._stopTimer();
    this._timer = setInterval(() => {
      if (this._stack.length && this._top().type === "np") this._updateNP();
    }, 500);
  }
  _stopTimer() { if (this._timer) clearInterval(this._timer); this._timer = null; }

  /* ---------------- input ---------------- */

  _bindInput() {
    const wheel = this._wheel;
    const geo = (e) => {
      const r = wheel.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      return { ang: (Math.atan2(dx, -dy) * 180) / Math.PI, dist: Math.hypot(dx, dy), r: r.width / 2 };
    };

    // Any tap on the device counts as the user gesture browsers need for audio.
    this._device.addEventListener("pointerdown", () => this._unlockAudio(), true);

    wheel.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (e.target === this._center) return;
      const p = geo(e);
      if (p.dist > p.r) return;
      e.preventDefault();
      this._device.focus({ preventScroll: true });
      try { wheel.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      this._drag = { id: e.pointerId, last: p.ang, start: p.ang, acc: 0, ticks: 0, x0: e.clientX, y0: e.clientY, moved: 0 };
      // Hold MENU 2 s: main menu. Hold Play/Pause 2 s: power off.
      const d = this._drag, btn = this._btnAt(p.ang);
      const inOptions = !!(this._top() && this._top().ctx);
      if (!this._off && p.dist > p.r * 0.4 && (btn === "menu" || (btn === "playpause" && !inOptions))) {
        d.holdT = setTimeout(() => {
          if (this._drag !== d || d.ticks || d.moved > 10) return;
          d.held = true;
          this._flash(btn);
          this._click();
          if (btn === "menu") this._goHome(); else this._powerOff();
        }, 2000);
      }
    });

    wheel.addEventListener("pointermove", (e) => {
      const d = this._drag;
      if (!d || d.id !== e.pointerId) return;
      const p = geo(e);
      let delta = p.ang - d.last;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      d.last = p.ang;
      d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x0, e.clientY - d.y0));
      if (d.moved < 6 || p.dist < p.r * 0.2) return;
      d.acc += delta;
      this._notchAngle += delta;
      this._notch.style.transform = `rotate(${this._notchAngle}deg)`;
      while (d.acc >= TICK_DEG) { d.acc -= TICK_DEG; d.ticks++; this._scroll(1); }
      while (d.acc <= -TICK_DEG) { d.acc += TICK_DEG; d.ticks++; this._scroll(-1); }
    });

    const end = (e) => {
      const d = this._drag;
      if (!d || d.id !== e.pointerId) return;
      this._drag = null;
      clearTimeout(d.holdT);
      if (d.held) return;
      if (e.type === "pointerup" && d.ticks === 0 && d.moved < 10) this._button(this._btnAt(d.start));
    };
    wheel.addEventListener("pointerup", end);
    wheel.addEventListener("pointercancel", end);

    this._center.addEventListener("click", (e) => {
      e.stopPropagation();
      if (this._held) { this._held = false; return; }
      this._button("select");
    });

    // Hidden: on About, hold the center button (or Enter) for 5 seconds to open Games.
    const holdStart = () => {
      clearTimeout(this._holdT);
      const t = this._top();
      if (!t || this._off) return;
      if (t.type === "info") this._holdT = setTimeout(() => { this._held = true; this._click(); this._push(this._gamesScreen()); }, 5000);
      else if (t.type === "np") this._holdT = setTimeout(() => { this._held = true; this._click(); this._push(this._contextScreen()); }, 2000);
    };
    const holdEnd = () => clearTimeout(this._holdT);
    this._center.addEventListener("pointerdown", holdStart);
    ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => this._center.addEventListener(ev, holdEnd));
    this._center.addEventListener("contextmenu", (e) => e.preventDefault());
    // Mini games act the moment the center button goes down (Copter keeps climbing while held).
    this._center.addEventListener("pointerdown", () => {
      const t = this._top();
      if (this._off || !t || t.type !== "game" || !t.g || !t.g.mini) return;
      this._held = true;
      t.g.hold = true;
      this._miniAction(t.g);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => this._center.addEventListener(ev, () => {
      const t = this._top();
      if (t && t.g && t.g.mini) t.g.hold = false;
    }));

    const onWheel = (e) => {
      e.preventDefault();
      this._wheelAcc = (this._wheelAcc || 0) + (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX);
      const step = e.deltaMode === 1 ? 1 : 40;
      while (this._wheelAcc >= step) { this._wheelAcc -= step; this._scroll(1); }
      while (this._wheelAcc <= -step) { this._wheelAcc += step; this._scroll(-1); }
    };
    wheel.addEventListener("wheel", onWheel, { passive: false });
    this._screen.addEventListener("wheel", onWheel, { passive: false });

    this._device.addEventListener("keyup", (e) => {
      if (e.key === "Enter") { holdEnd(); this._held = false; }
      const t = this._top();
      if (t && t.g && t.g.mini && (e.key === " " || e.key === "Enter" || e.key === "ArrowUp")) t.g.hold = false;
    });
    this._device.addEventListener("keydown", (e) => {
      if (this._off) { e.preventDefault(); if (!e.repeat) this._powerOn(); return; }
      if (e.key === "Enter") {
        if (e.repeat) { e.preventDefault(); return; }
        holdStart();
      }
      const top = this._top();
      if (top && top.type === "game" && top.g && top.g.mini) {
        const k = e.key;
        if (k === " " || k === "Enter" || k === "ArrowUp") {
          e.preventDefault();
          if (!e.repeat) { top.g.hold = true; this._miniAction(top.g); }
          return;
        }
      }
      if (top && top.type === "game" && top.g && !top.g.mini) {
        const k = e.key;
        if (k === "ArrowLeft" || k === "ArrowUp") { e.preventDefault(); this._paddleBy(top.g, -12); return; }
        if (k === "ArrowRight" || k === "ArrowDown") { e.preventDefault(); this._paddleBy(top.g, 12); return; }
      }
      const map = { ArrowDown: () => this._scroll(1), ArrowUp: () => this._scroll(-1), Enter: () => this._button("select"),
        Escape: () => this._button("menu"), Backspace: () => this._button("menu"), " ": () => this._button("playpause"),
        ArrowRight: () => this._button("next"), ArrowLeft: () => this._button("prev") };
      if (map[e.key]) { e.preventDefault(); this._unlockAudio(); map[e.key](); }
    });
  }

  _btnAt(ang) {
    const a = (ang + 360) % 360;
    if (a >= 315 || a < 45) return "menu";
    if (a < 135) return "next";
    if (a < 225) return "playpause";
    return "prev";
  }

  _flash(b) {
    const el = this.shadowRoot.querySelector(`.b[data-b="${b}"]`);
    if (!el) return;
    el.classList.add("down");
    setTimeout(() => el.classList.remove("down"), 140);
  }

  _unlockAudio() {
    P.unlock();
    if (!this._clickOn()) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!this._ac && C) this._ac = new C();
      if (this._ac && this._ac.state === "suspended") this._ac.resume();
    } catch (_) { /* ignore */ }
  }

  _click() {
    if (!this._clickOn() || !this._ac) return;
    try {
      const ac = this._ac, t = ac.currentTime;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "square";
      o.frequency.value = 2200;
      g.gain.setValueAtTime(0.035, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.015);
    } catch (_) { /* ignore */ }
  }

  _scroll(dir) {
    if (this._off || this._booting) return;
    const s = this._top();
    if (s.type === "game") {
      const g = s.g;
      if (!g) return;
      if (!g.mini) { this._paddleBy(g, dir * 10); return; }
      if (g.mini === "copter") { if (g.state === "play") g.vy -= 45; else this._miniAction(g); return; }
      const now = Date.now();
      if (now - (this._wheelAct || 0) > 180) { this._wheelAct = now; this._miniAction(g); }
      return;
    }
    if (s.type === "np") { this._wheelAdjust(dir); return; }
    if (s.loading || !s.items.length) return;
    const nsel = clamp(s.sel + dir, 0, s.items.length - 1);
    if (nsel !== s.sel) {
      s.sel = nsel;
      this._updateSel(s);
      this._click();
    }
  }

  _button(b) {
    if (this._off) { this._powerOn(); return; } // any button turns it back on
    if (this._booting) return;
    // Options menu: playback buttons are paused while it's open (MENU and center still work).
    const t0 = this._top();
    if (t0 && t0.ctx) {
      if (b === "playpause") {
        // Back to Now Playing (closing Options and anything opened from it).
        this._click();
        while (this._stack.length > 1 && this._top().ctx) this._stack.pop();
        if (this._top().type !== "np") this._stack.push(this._npScreen());
        this._render();
        return;
      }
      if (b === "prev" || b === "next") return;
    }
    this._flash(b);
    this._click();
    const s = this._top();

    if (s.type === "game") {
      if (b === "menu") { if (this._raf) cancelAnimationFrame(this._raf); this._raf = null; this._pop(); }
      else if (s.g && s.g.mini) {
        if (b === "playpause" && s.g.state === "play") s.g.state = "paused";
        else this._miniAction(s.g);
      }
      else if (s.g && b === "prev") this._paddleBy(s.g, -24);
      else if (s.g && b === "next") this._paddleBy(s.g, 24);
      else if (s.g) this._gameAction(s.g);
      return;
    }
    switch (b) {
      case "menu": this._pop(); break;
      case "select":
        if (s.type === "np") {
          this._wheelMode = this._wheelMode === "volume" ? "scrub" : "volume";
          this._toast(this._wheelMode === "volume" ? "Wheel: Volume" : "Wheel: Scrub");
          this._updateNP();
        } else this._activate();
        break;
      case "playpause":
        // From any menu, Play/Pause jumps to Now Playing (MENU goes back to where you were);
        // on Now Playing it plays and pauses.
        if (s.type !== "np") this._push(this._npScreen());
        else P.playPause();
        break;
      case "next": P.advance(1, false); break;
      case "prev": P.advance(-1, false); break;
    }
  }

  _activate() {
    const s = this._top();
    if (s.type !== "list" || s.loading) return;
    const it = s.items[s.sel];
    if (!it) return;
    switch (it.kind) {
      case "nav": it.action(); break;
      case "folder": this._openFolder(it.id, it.label); break;
      case "track": {
        const tracks = s.tracks || s.items.filter((x) => x.kind === "track");
        this._playQueue(tracks, tracks.indexOf(it), s.title);
        break;
      }
      case "speaker":
        this._toast(P.switchTarget(it.id) ? `Now playing on ${it.label}` : `Speaker: ${it.label}`);
        this._pop();
        break;
      case "toggle":
        it.toggle();
        if (s.rebuild) s.rebuild();
        s.dirty = true;
        this._render();
        break;
      default: break;
    }
  }

  _playQueue(tracks, idx, folder, forceShuffle) {
    if (!P.target) { this._toast("Choose a speaker first"); this._push(this._speakersScreen()); return; }
    // The folder being played, as ids from the music root down (for Auto-Change Directory).
    const top = this._top();
    const path = top && top.id ? this._stack.filter((x) => x.id).map((x) => x.id) : null;
    if (!P.playQueue(tracks, idx, folder, forceShuffle, path)) return;
    P.source = (top && top.source) || null;
    if (this._top().type === "np") this._render();
    else this._push(this._npScreen());
  }

  _wheelAdjust(dir) {
    const st = P.state();
    if (!st) return;
    if (this._wheelMode === "volume") {
      if (!P.supports(F.VOLUME_SET)) { this._toast("Volume not supported"); return; }
      const base = this._localVol != null ? this._localVol : st.attributes.volume_level || 0;
      const v = Math.round(clamp(base + dir * 0.02, 0, 1) * 100) / 100;
      this._localVol = v;
      this._volShowUntil = Date.now() + 1600;
      this._click();
      this._updateNP();
      if (!this._volT) {
        this._volT = setTimeout(() => {
          this._volT = null;
          P.call("volume_set", { volume_level: this._localVol });
          clearTimeout(this._volClear);
          this._volClear = setTimeout(() => { this._localVol = null; }, 2000);
        }, P.isBrowser() ? 30 : 150);
      }
    } else {
      if (!P.supports(F.SEEK)) { this._toast("Seeking not supported"); return; }
      const dur = st.attributes.media_duration || 0;
      const base = this._scrubPos != null ? this._scrubPos : P.pos(st) || 0;
      this._scrubPos = clamp(base + dir * 3, 0, dur || base + 3);
      this._click();
      this._updateNP();
      clearTimeout(this._seekT);
      this._seekT = setTimeout(() => {
        P.call("media_seek", { seek_position: Math.round(this._scrubPos) });
        setTimeout(() => { this._scrubPos = null; }, 1500);
      }, 450);
    }
  }
}

if (!customElements.get("platinum-ipod-card")) {
  customElements.define("platinum-ipod-card", PocketMediaCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "platinum-ipod-card",
    name: "Platinum iPod Card",
    description: "Retro click-wheel player that browses /media and plays on any media_player or in this browser.",
    preview: true,
  });
  console.info(`%c PLATINUM-IPOD-CARD %c v${PMC_VERSION} `, "background:#dbdbfe;color:#454560;font-weight:700", "background:#454560;color:#dbdbfe");
}