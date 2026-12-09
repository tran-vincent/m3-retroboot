# M3 RetroBoot

**What if Home Assistant ran on Mac OS 9?**

M3 RetroBoot is a theme plus a set of custom cards and effects that turn a Home Assistant dashboard into a late-90s Mac OS 9 "Platinum" desktop: a working menu bar, Control Strip, Finder windows with WindowShade, a "Home Assistant HD" hard drive, Stickies, an iTunes-style radio, an iPod player, screen savers, games, and even a little Internet Explorer–style browser.

> 🛠️ **Vibe-coded with Claude.** I designed, directed and tested it; Claude (Anthropic's AI) wrote the code. It's a pre-release preview and still a work in progress, so expect rough edges.

Fan project, not affiliated with Apple or Microsoft. No Apple artwork is included in this repo.

![Preview](screenshots/preview.png)

---

## Features

- **Menu bar** with Apple, File, Edit, View, Special, Help and Application menus that actually work (switch views, Quit All, Show Finder Only, Sleep…).
- **Control Strip** at the bottom with pop-up modules (screen saver, desktop pictures, sound, iPod).
- **Platinum title bars** on every card, with close, zoom and WindowShade collapse boxes.
- **Finder windows**: draggable, resizable windows for folders, apps and Get Info.
- **Home Assistant HD**: browse your rooms, devices, Applications, Control Panels, Documents and Trash like a classic Mac hard drive.
- **Apps**: SimpleText, Scrapbook, Calculator, Alarm Clock, System Profiler, Sherlock, Network Browser, QuickTime Player, Puzzle and Internet Explorer.
- **Cards**: About This Computer, Stickies, Desktop Pictures, Screen Saver (Matrix rain, snow, lights, fireworks), Games, iTunes radio with visualizers, iPod player, classic alert popups.

## Requirements

| Needed | Why |
|---|---|
| Home Assistant 2026.x | Built and tested on 2026.12 (Sections views). |
| [M3 Cards](https://github.com/j0sp0r/m3-cards) via HACS | The base the theme and windows build on. |
| **System Monitor** integration | About This Computer and the HD card's free-space readout (`sensor.system_monitor_*`). Optional. |
| **Local To-do** list named `Stickies` | Gives `todo.stickies` for the Stickies card. Optional. |
| A `person` entity | For the Who's Home popup. Optional. |

No card-mod or browser_mod needed.

## Install

1. **Install M3 Cards** from HACS.
2. **Copy the cards:** copy everything in `dist/` to `/config/www/m3-retroboot/` (Samba, File Editor or VS Code add-on).
3. **Add the resources:** go to **Settings → Dashboards → ⋮ → Resources → Add resource** and add each file as:
   - URL `/local/m3-retroboot/<file>?v=1`
   - Type **JavaScript module** (use **Stylesheet** for `retro-fonts.css`)

   Add them in the order shown in the [file table](#files) below.
4. **Copy the theme:** copy `themes/m3_retroboot.yaml` to `/config/themes/` (your `configuration.yaml` needs `frontend: themes: !include_dir_merge_named themes`). Then reload themes (Developer tools → YAML → Themes).
5. **Create the dashboard:** Settings → Dashboards → Add dashboard → New dashboard from scratch. Open it, then **✏️ → ⋮ → Raw configuration editor** and paste `examples/mac-os-9-dashboard.yaml`.
6. **Swap in your entities:** replace the placeholders (`person.your_name`, `calendar.your_calendar`, `sensor.your_work_time_sensor`) and the example light, speaker and scene IDs with your own.
7. **Pick the theme:** Profile → Theme → **M3 RetroBoot**.
8. **Hard refresh** the page (Cmd/Ctrl + Shift + R).
9. Optional: add [icons, desktop pictures and fonts](docs/assets.md).

Updating a file later? Replace it in `/config/www/m3-retroboot/` and bump its `?v=` number in Resources so browsers fetch the new copy.

More detail: [docs/install.md](docs/install.md).

## Files

| File | What it does | Card type |
|---|---|---|
| `retro-fonts.css` | Loads the retro fonts (stylesheet) | — |
| `retro-square-corners.js` | Square Platinum corners everywhere | — |
| `digital-rain.js` | Matrix-style digital rain effect | — |
| `retro-terminal-text.js` | Terminal-style text effect | — |
| `retro-title-bars.js` | Platinum title bars with close / zoom / collapse boxes | — |
| `retro-details.js` | Small Mac OS 9 touches (scrollbars, checkboxes, disclosure triangles) | — |
| `retro-menu-bar.js` | The top menu bar | — |
| `retro-control-strip.js` | The bottom Control Strip | — |
| `retro-stickies-card.js` | Stickies notes from a to-do list | `custom:retro-stickies-card` |
| `retro-screensaver-card.js` | Screen saver and live desktop effects | `custom:retro-screensaver-card` |
| `retro-about-card.js` | About This Computer | `custom:retro-about-card` |
| `retro-desktop-card.js` | Desktop Pictures picker | `custom:retro-desktop-card` |
| `retro-games-card.js` | Games (plus a console card) | `custom:retro-games-card`, `custom:retro-console-card` |
| `retro-itunes-2-card.js` | iTunes-style internet radio with visualizers | `custom:retro-itunes-2-card` |
| `retro-popup-dialog.js` | Styles M3 popups as Mac OS 9 alerts | (styles `m3-popup-card`) |
| `retro-hd-card.js` | Home Assistant HD | `custom:retro-hd-card` |
| `retro-browser-view-card.js` | Internet Explorer as a full view | `custom:retro-browser-view-card` |
| `retro-ipod-card.js` | iPod-style media player | `custom:retro-ipod-card` |
| `retro-finder.js` | Finder window engine (windows, Get Info, Trash) | — |
| `retro-apps.js` | The Applications folder apps | — |
| `retro-browser.js` | Internet Explorer app | — |

Card options: [docs/cards.md](docs/cards.md).

## Heads-up: some controls are real

Most of this is just on-screen fun, but a few things control real devices:

- Double-clicking a device inside a room folder toggles that light or switch, or activates that scene.
- Control Panels → Monitors & Sound, QuickTime Player, the iPod card, and the Control Strip's Sound module change your speakers' volume and playback.

## Credits

- Built by [@tran-vincent](https://github.com/tran-vincent), vibe-coded with **Claude** by Anthropic.
- Built on [M3 Cards](https://github.com/j0sp0r/m3-cards) for Home Assistant.
- Radio stations from [SomaFM](https://somafm.com) and other public streams.
- Inspired by Apple's Mac OS 9 and Microsoft's Internet Explorer 5. All trademarks belong to their owners.

## License

[MIT](LICENSE) for the code in this repo. Icons, desktop pictures and fonts you add yourself keep their own licenses.
