// Platinum Alerts: Home Assistant notifications as Mac OS 9 alert boxes.
//   - Every new persistent notification (the ones in Home Assistant's notification drawer,
//     e.g. from an automation's persistent_notification.create) pops up once, with a beep.
//     OK keeps it in Home Assistant; Dismiss removes it there too.
//   - An available update (any update.* entity turning on) pops up once per new version.
// Alerts only appear on dashboards that use the M3 RetroBoot theme and menu bar, one at a
// time; anything that arrives elsewhere waits until you come back. "Seen" is per browser.
// Needs platinum-finder.js and platinum-apps.js. Original artwork, code and beep.
// To undo: delete this resource (or turn off "Notification Alerts" in Extensions Manager).
(() => {
  if (window.__m3Alerts) return;
  window.__m3Alerts = true;
  try { if ((localStorage.getItem("m3-extensions-off") || "").split(",").includes("alerts")) return; } catch (e) { /* ignore */ }

  const F = () => window.__m3Finder;
  const A = () => window.__m3AppsApi;
  const H = () => (F() && F().hass && F().hass()) || (document.querySelector("home-assistant") || {}).hass;
  const KEY = "m3-alert";
  const SEEN_KEY = "m3-alerts-seen";
  const MAX_FIRST = 3; // on first run, only the newest few existing notifications pop up

  let seen;
  try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || "null"); } catch (e) { seen = null; }
  const firstRun = !Array.isArray(seen);
  seen = new Set(firstRun ? [] : seen);
  const saveSeen = () => { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-300))); } catch (e) { /* ignore */ } };
  const queue = [];
  const queued = new Set();
  const enqueue = (item) => { if (seen.has(item.id) || queued.has(item.id)) return; queued.add(item.id); queue.push(item); };

  function findDeep(sel, node = document, depth = 0) {
    if (depth > 9 || !node) return null;
    const d = node.querySelector && node.querySelector(sel); if (d) return d;
    for (const el of node.querySelectorAll ? node.querySelectorAll("*") : []) if (el.shadowRoot) { const r = findDeep(sel, el.shadowRoot, depth + 1); if (r) return r; }
    return null;
  }
  const ready = () => {
    if (!F() || !A() || !H() || document.hidden) return false;
    if (getComputedStyle(document.documentElement).getPropertyValue("--m3-titlebar").trim() !== "1") return false;
    return !!findDeep(".m3mb");
  };
  // Markdown to plain text, short enough for an alert box.
  const plain = (s) => String(s || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>]+/g, "").replace(/\s+\n/g, "\n").trim().slice(0, 320);

  function show(item) {
    const api = A();
    seen.add(item.id); queued.delete(item.id); saveSeen();
    try { api.beep(1); } catch (e) { /* no sound */ }
    F().window({
      key: KEY, title: "", w: 400, h: 170, noSize: true,
      build(c) {
        c.innerHTML = `<div class="face alertf"><div class="arow"><div class="aic">${item.note ? api.NOTE : api.CAUTION}</div><div class="atx"><b></b><p style="white-space:pre-line;max-height:64px;overflow:auto"></p></div></div><div class="abtns"></div></div>`;
        c.querySelector(".atx b").textContent = item.title;
        c.querySelector(".atx p").textContent = item.text;
        const box = c.querySelector(".abtns");
        for (const b of item.buttons) {
          const el = document.createElement("span");
          el.className = "btn" + (b.def ? " def" : ""); el.textContent = b.label;
          el.addEventListener("click", () => { F().close(KEY); if (b.go) b.go(); });
          box.appendChild(el);
        }
        return null;
      },
    });
  }
  function pump() {
    if (!queue.length || !ready() || F().isOpen(KEY)) return;
    show(queue.shift());
  }

  // ---- Persistent notifications ----------------------------------------------------------------------
  let subscribed = null;
  function subscribe() {
    const h = H();
    if (!h || !h.connection || subscribed === h.connection) return;
    subscribed = h.connection;
    let first = true;
    h.connection.subscribeMessage((msg) => {
      if (!msg || !msg.notifications || msg.type === "removed") {
        if (msg && msg.type === "removed") for (const n of Object.values(msg.notifications || {})) {
          const id = `pn:${n.notification_id}:${n.created_at}`;
          const i = queue.findIndex((q) => q.id === id); if (i >= 0) { queue.splice(i, 1); queued.delete(id); }
        }
        return;
      }
      let list = Object.values(msg.notifications).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      if (first && firstRun && list.length > MAX_FIRST) {
        for (const n of list.slice(0, -MAX_FIRST)) seen.add(`pn:${n.notification_id}:${n.created_at}`);
        saveSeen(); list = list.slice(-MAX_FIRST);
      }
      first = false;
      for (const n of list) {
        const id = `pn:${n.notification_id}:${n.created_at}`;
        enqueue({
          id, title: plain(n.title) || "Home Assistant", text: plain(n.message),
          buttons: [
            { label: "Dismiss", go: () => { const hh = H(); if (hh) hh.callService("persistent_notification", "dismiss", { notification_id: n.notification_id }).catch(() => {}); } },
            { label: "OK", def: true },
          ],
        });
      }
    }, { type: "persistent_notification/subscribe" }).catch(() => { subscribed = null; });
  }

  // ---- Updates --------------------------------------------------------------------------------------
  let updatesPrimed = false;
  function scanUpdates() {
    const h = H(); if (!h) return;
    for (const [id, s] of Object.entries(h.states)) {
      if (!id.startsWith("update.") || s.state !== "on") continue;
      const a = s.attributes, key = `up:${id}:${a.latest_version}`;
      if (a.skipped_version && a.skipped_version === a.latest_version) continue;
      // On first run, updates already waiting are shown too (once).
      enqueue({
        id: key, note: true, title: "Software Update",
        text: `${a.title || a.friendly_name || id} ${a.latest_version || ""} is available${a.installed_version ? ` (you have ${a.installed_version})` : ""}.`,
        buttons: [
          { label: "Show Updates", go: () => { history.pushState(null, "", "/config/updates"); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); } },
          { label: "OK", def: true },
        ],
      });
    }
    updatesPrimed = true;
  }

  // Start after the startup screen has had time to finish; then check every few seconds.
  setTimeout(() => {
    const loop = () => { try { subscribe(); scanUpdates(); pump(); } catch (e) { /* keep going */ } };
    loop();
    setInterval(loop, 4000);
  }, 7000);
  window.__m3AlertsApi = { queue: () => queue.map((q) => q.title), primed: () => updatesPrimed };
})();
