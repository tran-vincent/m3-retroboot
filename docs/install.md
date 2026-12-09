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
| `/local/m3-retroboot/retro-fonts.css?v=1` | Stylesheet |
| `/local/m3-retroboot/retro-square-corners.js?v=1` | JavaScript module |
| `/local/m3-retroboot/digital-rain.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-terminal-text.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-title-bars.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-details.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-menu-bar.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-control-strip.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-stickies-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-screensaver-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-about-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-desktop-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-games-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-itunes-2-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-popup-dialog.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-hd-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-browser-view-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-ipod-card.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-finder.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-apps.js?v=1` | JavaScript module |
| `/local/m3-retroboot/retro-browser.js?v=1` | JavaScript module |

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
   - the EmuPod view's `http://homeassistant.local:8797` (delete that view if you don't run EmuPod)

   Cards pointing at entities you don't have show a warning until you fix or remove them.

## 6. Optional helpers
- **System Monitor** integration: memory, CPU, disk and network for About This Computer and the HD card.
- **Local To-do** integration with a list named **Stickies** → `todo.stickies`.

## 7. Refresh
Hard refresh each browser (Cmd/Ctrl + Shift + R). On the phone app: **Settings → Companion app → Debugging → Reset frontend cache**.

## Updating
Replace the file in `/config/www/m3-retroboot/`, then bump its `?v=` number in Resources (`?v=1` → `?v=2`).

## Uninstall
Delete the resources, the dashboard and `/config/www/m3-retroboot/`, and switch your profile back to another theme.
