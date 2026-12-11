# Install guide

## 1. M3 Cards
Install **M3 Cards** (`j0sp0r/m3-cards`) from HACS / the Marketplace. M3 RetroBoot was built on v2.16.0.

## 2. Copy the files
Copy everything in `dist/` to `/config/www/m3-retroboot/`. Anything in `/config/www/` is served as `/local/…`.

Don't put them in `/config/www/community/`; that folder belongs to HACS and can be rewritten by it.

## 3. Add the resources
**Settings → Dashboards → ⋮ → Resources → Add resource**, one per file, in this order:

| URL | Type |
|---|---|
| `/local/m3-retroboot/platinum-fonts.css?v=1` | Stylesheet |
| `/local/m3-retroboot/platinum-square-corners.js?v=1` | JavaScript module |
| `/local/m3-retroboot/digital-rain.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-terminal-text.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-title-bars.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-details.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-menu-bar.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-control-strip.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-stickies-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-screensaver-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-about-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-desktop-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-games-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-itunes-2-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-popup-dialog.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-hd-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-browser-view-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-ipod-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-finder.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-apps.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-browser.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-help-center.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-balloons.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-desktop-icons.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-startup.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-desktop-extras.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-accessories.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-alerts.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-scrollbars.js?v=1` | JavaScript module |
| `/local/m3-retroboot/platinum-newsstand.js?v=1` | JavaScript module |

The Resources page only shows up with **Advanced mode** on (your profile page).

## 4. Theme
1. Copy `themes/m3_retroboot.yaml` to `/config/themes/`.
2. Make sure `configuration.yaml` has:
   ```yaml
   frontend:
     themes: !include_dir_merge_named themes
   ```
3. Reload themes: **Developer tools → YAML → Themes** (or restart).
4. **Profile → Theme → M3 RetroBoot**.

## 5. Dashboard
1. **Settings → Dashboards → Add dashboard → New dashboard from scratch.** A URL like `mac-os-9` works; the Finder follows whatever URL you pick.
2. Open it, then **✏️ → ⋮ → Raw configuration editor**, and paste `examples/mac-os-9-dashboard.yaml`.
3. Replace the placeholders and example entity IDs with your own:
   - `person.your_name`
   - `calendar.your_calendar`
   - `sensor.your_work_time_sensor`
   - the lights, switches, speakers and scenes in the Rooms and Security views

   Cards pointing at entities you don't have show a warning until you fix or remove them.

## 6. Optional helpers
- **M3 Newsstand** integration (needed for the Newsstand app): browsers can't read Google News or most RSS feeds directly, so Home Assistant fetches them. Copy `custom_components/m3_newsstand/` to `/config/custom_components/m3_newsstand/`, restart Home Assistant, then add **M3 Newsstand** under **Settings → Devices & services → Add integration**. Only signed-in users can use it. It only fetches public web addresses and connects to exactly the addresses it checked (so DNS tricks can't point it at your local network), with a 15-second timeout, a 3 MB limit per feed, at most 30 new fetches per minute per user, and a 5-minute in-memory cache capped at 20 MB.
- **System Monitor** integration: memory, CPU, disk and network for About This Computer and the HD card.
- **Local To-do** integration with a list named **Stickies** → `todo.stickies`.

## 7. Refresh
Hard refresh each browser (Cmd/Ctrl + Shift + R). On the phone app: **Settings → Companion app → Debugging → Reset frontend cache**.

## Updating
Replace the file in `/config/www/m3-retroboot/`, then bump its `?v=` number in Resources (`?v=1` → `?v=2`).

## Uninstall
Delete the resources, the dashboard and `/config/www/m3-retroboot/`, and switch your profile back to another theme.
