# M3 RetroBoot

![M3 RetroBoot UI](docs/images/dashboard-ui.png)

**What if Home Assistant ran on Mac OS 9?**

M3 RetroBoot is a theme and custom card collection that transforms your Home Assistant dashboard into a late-90s Mac OS 9 "Platinum" desktop. Inspired by the [M3 Cards](https://github.com/j0sp0r/m3-cards) and [RetroBoot](https://github.com/amcchord/RetroBoot) projects, it features a functional menu bar, Control Strip, Finder windows with WindowShade, a "Home Assistant HD" drive, Stickies, an iTunes-style radio, an iPod player, screen savers, games, and a mini Internet Explorer–style browser.

> ⚠️ Beta: This project is in active development, and config options may change between releases. Please file an issue if you run into any bugs!.

Fan project, not affiliated with Apple or Microsoft. No Apple artwork is included in this repo.

![Preview](screenshots/preview.gif)

---

## Features

- **Menu bar** with Apple, File, Edit, View, Special, Help and Application menus that actually work (switch views, Quit All, Show Finder Only, Sleep…). Special and Help are laid out like Mac OS 9, keyboard shortcuts included.
- **Control Strip** flush along the bottom of the screen, drawn pixel for pixel like Mac OS 9, with pop-up modules (security, energy saver, desktop, sound, iPod).
- **Platinum title bars** on every card, with close, zoom and WindowShade collapse boxes.
- **Finder windows**: draggable, resizable windows for folders, apps and Get Info.
- **Home Assistant HD**: browse your rooms, devices, Applications, Control Panels, Documents and Trash like a classic Mac hard drive.
- **Apps**: SimpleText, Scrapbook, Calculator, Alarm Clock, System Profiler ("Home Assistant System Profiler" in the Apple menu), Sherlock 2, Network Browser, QuickTime Player, Puzzle and Internet Explorer.
- **Help Center**: Help → Help Center and Help → Documentation open a Mac OS 9-style help browser window with Back / Forward / Home and Search.
- **Startup screen**: opening the dashboard plays a Mac OS 9-style startup (happy computer, then an "HA OS 9" box with the Home Assistant logo, "Welcome to HA OS 9" and Starting Up… with a progress bar and extension icons). Click or press a key to skip.
- **Desktop extras**: the classic arrow and wristwatch cursors; Mac OS 9 right-click menus on the desktop, cards, windows and icons (the desktop menu has Clean Up for the icons and Reload for a hard refresh); File → Add To Favorites with a working Apple → Favorites submenu; Apple → Recent Applications; ⌘O ⌘W ⌘I ⌘F ⌘? shortcuts.
- **Pop-up windows**: drag a Finder window's title bar to the bottom of the screen and it becomes a tab you click to slide it open.
- **Desktop icons** down the right edge like Mac OS 9: Home Assistant HD at the top with Newsstand below it, Trash at the bottom, and aliases to Internet Explorer, Mail, QuickTime Player and Sherlock in between. Click to select, double-click to open, drag to move.
- **Desk accessories**: Chooser (pick the speaker iTunes, QuickTime Player and the Control Strip's Sound module play to), Note Pad (8 pages, saved to your Home Assistant user) and Key Caps, in the Applications folder (Chooser and Key Caps also in the Apple menu, with Recent Documents for SimpleText).
- **Control panels**: Extensions Manager turns effects on or off for each browser; Appearance sets the highlight color, the system font and the desktop picture.
- **Notification alerts**: new Home Assistant notifications and available updates pop up as Mac OS 9 alert boxes with a beep.
- **Menu bar clock**: click it to see the date.
- **Newsstand**: a Google News and RSS reader app with curated topics (Today's News, National, World, Technology, Sports, Interests, Business, Entertainment, Science, Gaming, Health), a Location menu for 13 Google News regions, and your own RSS feeds. Needs the small `m3_newsstand` integration (see install guide).
- **Scroll bars**: windows that can scroll get the lavender Platinum scroll thumb with grip lines, a shaded track and working arrows, all drawn in code.
- **Balloon Help**: Help → Show Balloons describes whatever the mouse rests on; add `balloon:` to any card to write its text.
- **Cards**: About This Computer, Stickies, Desktop Pictures, Screen Saver (Matrix rain, snow, lights, fireworks), Games, iTunes radio with visualizers, iPod player, classic alert popups.

## Requirements

| Needed | Why |
|---|---|
| Home Assistant 2026.x | Built and tested on 2026.12 (Sections views). |
| [M3 Cards](https://github.com/j0sp0r/m3-cards) via HACS | The base the theme and windows build on. |
| **System Monitor** integration | About This Computer and the HD card's free-space readout (`sensor.system_monitor_*`). Optional. |
| **Local To-do** list named `Stickies` | Gives `todo.stickies` for the Stickies card. Optional. |
| A `person` entity | For the Who's Home popup. Optional. |


## Install

1. **Install M3 Cards** from HACS.
2. **Copy the cards:** copy everything in `dist/` to `/config/www/m3-retroboot/` (Samba, File Editor or VS Code add-on).
3. **Add the resources:** go to **Settings → Dashboards → ⋮ → Resources → Add resource** and add each file as:
   - URL `/local/m3-retroboot/<file>?v=1`
   - Type **JavaScript module** (use **Stylesheet** for `platinum-fonts.css`)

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
| `platinum-fonts.css` | Loads the retro fonts (stylesheet) | — |
| `platinum-square-corners.js` | Square Platinum corners everywhere | — |
| `digital-rain.js` | Matrix-style digital rain effect | — |
| `platinum-terminal-text.js` | Terminal-style text effect | — |
| `platinum-title-bars.js` | Platinum title bars with close / zoom / collapse boxes | — |
| `platinum-details.js` | Small Mac OS 9 touches (scrollbars, checkboxes, disclosure triangles) | — |
| `platinum-menu-bar.js` | The top menu bar (click the clock for the date) | — |
| `platinum-control-strip.js` | The bottom Control Strip | — |
| `platinum-stickies-card.js` | Stickies notes from a to-do list | `custom:platinum-stickies-card` |
| `platinum-screensaver-card.js` | Screen saver and live desktop effects | `custom:platinum-screensaver-card` |
| `platinum-about-card.js` | About This Computer | `custom:platinum-about-card` |
| `platinum-desktop-card.js` | Desktop Pictures picker | `custom:platinum-desktop-card` |
| `platinum-games-card.js` | Games (plus a console card) | `custom:platinum-games-card`, `custom:platinum-console-card` |
| `platinum-itunes-2-card.js` | iTunes-style internet radio with visualizers | `custom:platinum-itunes-2-card` |
| `platinum-popup-dialog.js` | Styles M3 popups as Mac OS 9 alerts | (styles `m3-popup-card`) |
| `platinum-hd-card.js` | Home Assistant HD | `custom:platinum-hd-card` |
| `platinum-browser-view-card.js` | Internet Explorer as a full view | `custom:platinum-browser-view-card` |
| `platinum-ipod-card.js` | iPod-style media player | `custom:platinum-ipod-card` |
| `platinum-finder.js` | Finder window engine (windows, Get Info, Trash, Control Panels) | — |
| `platinum-apps.js` | The Applications folder apps | — |
| `platinum-browser.js` | Internet Explorer app | — |
| `platinum-help-center.js` | Help Center window for Help → Help Center / Documentation | — |
| `platinum-balloons.js` | Balloon help: Help → Show Balloons describes what you point at | — |
| `platinum-startup.js` | Mac OS 9 startup sequence when you open the dashboard | — |
| `platinum-accessories.js` | Chooser, Note Pad, Key Caps; Extensions Manager and Appearance control panels | — |
| `platinum-newsstand.js` | Newsstand: Google News and RSS reader app | needs `custom_components/m3_newsstand` |
| `platinum-scrollbars.js` | Mac OS 9 scroll bars (lavender thumb, shaded track, arrows) for Finder windows and the HD card | — |
| `platinum-alerts.js` | Home Assistant notifications and available updates as Mac OS 9 alerts | — |
| `platinum-desktop-extras.js` | Classic cursors, right-click contextual menus (incl. Clean Up and Reload), Favorites, ⌘? / ⌘F shortcuts | — |
| `platinum-desktop-icons.js` | Desktop icons down the right edge: Home Assistant HD, Newsstand, Browse the Internet, Mail, QuickTime Player, Sherlock 2, Trash | — |

Card options: [docs/cards.md](docs/cards.md).

## Heads-up: some controls are real

Most of this is just on-screen fun, but a few things control real devices:

- Double-clicking a device inside a room folder toggles that light or switch, or activates that scene.
- Control Panels → Monitors & Sound, QuickTime Player, the iPod card, and the Control Strip's Sound module change your speakers' volume and playback.
- When the Chooser is set to a speaker, pressing Play in iTunes plays the station on that speaker (Stop stops it). Picking a speaker in the Chooser by itself changes nothing.
- **Dismiss** in a notification alert removes that notification from Home Assistant.

## Security notes

- Everything runs in your browser except the optional `m3_newsstand` integration, which only answers signed-in users and only fetches public web addresses (see the install guide).
- Text from integrations, feeds and stations is shown as plain text, never as HTML, and links from devices and feeds open only if they are ordinary `http`/`https` links.
- Files in `/config/www/` (served as `/local/`) can be downloaded without signing in, so don't put anything private there.

## Credits

- Built by [@tran-vincent](https://github.com/tran-vincent), vibe-coded with **Claude** by Anthropic.
- Built on [M3 Cards](https://github.com/j0sp0r/m3-cards) for Home Assistant.
- Radio stations from [SomaFM](https://somafm.com) and other public streams.
- Inspired by Apple's Mac OS 9 and Microsoft's Internet Explorer 5. All trademarks belong to their owners.

## License

[MIT](LICENSE) for the code in this repo. Icons, desktop pictures and fonts you add yourself keep their own licenses.
