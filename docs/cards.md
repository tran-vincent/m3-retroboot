# Cards and options

Every card below sits inside a Platinum window (title bar, close, zoom and collapse boxes) from `platinum-title-bars.js`. The full working layout is in [`examples/mac-os-9-dashboard.yaml`](../examples/mac-os-9-dashboard.yaml).

## Platinum Stickies — `custom:platinum-stickies-card`
Shows a to-do list as Mac OS 9 Stickies notes.
```yaml
type: custom:platinum-stickies-card
entity: todo.stickies      # required: any to-do list
height: 300                # optional
font: retroboot            # optional
title_font: retroboot      # optional
font_size: 14              # optional
```

## About This Computer — `custom:platinum-about-card`
![About This Computer Card](images/platinum-about-card.png)
The classic "About This Computer" window. Every option is an optional sensor; leave out what you don't have.
```yaml
type: custom:platinum-about-card
temperature: sensor.system_monitor_processor_temperature
storage: sensor.system_monitor_disk_usage
storage_used: sensor.system_monitor_disk_use
memory: sensor.system_monitor_memory_usage
memory_used: sensor.system_monitor_memory_use
network_in: sensor.system_monitor_network_in_eth0
network_out: sensor.system_monitor_network_out_eth0
processor: sensor.system_monitor_processor_use
uptime: sensor.system_monitor_last_boot
```
Use your own System Monitor entity IDs; these are examples.

## Home Assistant HD — `custom:platinum-hd-card`
![About This Computer Card](images/platinum-hd-card.png)
A hard-drive window. By default it shows Applications, Control Panels, Documents, a folder for each of your areas, and the Trash.
```yaml
type: custom:platinum-hd-card
title: Home Assistant HD   # optional
free: sensor.system_monitor_disk_free   # optional, for "x GB available"
storage: sensor.system_monitor_disk_usage
storage_used: sensor.system_monitor_disk_use
folders:                   # optional: your own folder list
  - name: Living Room
    open: living_room      # an area id
```
Double-click a folder to open a Finder window. Inside room folders, double-clicking a light, switch or scene **controls the real device**; on anything else it opens Get Info.

## Desktop Pictures — `custom:platinum-desktop-card`
![About This Computer Card](images/platinum-desktop-card.png)
Pick a desktop picture or pattern; it changes the dashboard background live.
```yaml
type: custom:platinum-desktop-card
title: Desktop Pictures    # optional
icon: mdi:image            # optional
```
Needs your own pictures in `/config/www/wallpapers/` — see [assets.md](assets.md).

## Screen Saver — `custom:platinum-screensaver-card`
![About This Computer Card](images/platinum-screensaver-card.png)
Live desktop effects (snow, Christmas lights, fireworks, scenes) and the idle screen saver (digital rain). The idle delay is set in Control Panels → Energy Saver or the Control Strip.
```yaml
type: custom:platinum-screensaver-card
title: Screen Saver        # optional
icon: mdi:monitor-star     # optional
```

## Games — `custom:platinum-games-card` and `custom:platinum-console-card`
![About This Computer Card](images/platinum-games-card.png)
![About This Computer Card](images/platinum-console-card.png)
A Launcher-style game picker, plus a retro computer that plays the chosen game. The console card stays hidden until a game starts.
```yaml
- type: custom:platinum-games-card
- type: custom:platinum-console-card
```

## iTunes radio — `custom:platinum-itunes-2-card`
![About This Computer Card](images/platinum-itunes-2-card.png)
A brushed-metal internet radio with SomaFM and other stations, search, favorites and visualizers. Audio plays only in the browser, not on your speakers.
```yaml
type: custom:platinum-itunes-2-card
title: iTunes              # optional
```

## iPod — `custom:platinum-ipod-card`
An iPod-style player for a speaker or the browser itself.
```yaml
type: custom:platinum-ipod-card
entity: media_player.living_room_speaker   # or "browser"
font: retroboot            # optional
theme: ivory               # optional
title: ""                  # optional
```
With a `media_player`, its controls **change the real speaker**.

## Internet Explorer view — `custom:platinum-browser-view-card`
![About This Computer Card](images/platinum-browser-view-card.png)
Internet Explorer as a full dashboard view (the app also lives in the HD's Applications folder).
```yaml
type: custom:platinum-browser-view-card
auto_open: true            # optional
```

## Alerts — `m3-popup-card` + `platinum-popup-dialog.js`
`platinum-popup-dialog.js` restyles M3 Cards' own `m3-popup-card` as a Mac OS 9 alert. Open one by linking to its `hash`.
```yaml
type: custom:m3-popup-card
hash: "#hello"
title: "Welcome to M3 RetroBoot."
message: "This is a Mac OS 9-style alert. Open it by linking to #hello."
cards: []
```
For a Who's Home alert, add `person`, `home_message`, `away_message` and `auto_open`.

## Effects with no card
These load from Resources and apply themselves:

| File | What it adds |
|---|---|
| `platinum-menu-bar.js` | Menu bar: Apple (About This Computer, Home Assistant System Profiler, Calculator, Chooser, a Control Panels submenu, Favorites, Key Caps, Network Browser, Recent Applications, Recent Documents (SimpleText), Scrapbook, Sherlock 2, Stickies; other apps open from the HD's Applications folder), Home Assistant (Quit All, Show Finder Only…), File, Edit, View, Special (Empty Trash…, Eject ⌘E, Erase Disk…, Sleep, Restart, Shut Down), Help (Help Center, Show/Hide Balloons, Documentation ⌘?); click the clock to see the date |
| `platinum-control-strip.js` | Control Strip with screen saver, desktop, sound and iPod modules |
| `platinum-finder.js` | Finder windows, Get Info (⌘I), Trash, Control Panels (Date & Time, Energy Saver, Location Manager, Monitors & Sound; Appearance and Extensions Manager come from `platinum-accessories.js`) |
| `platinum-apps.js` | SimpleText, Scrapbook, Calculator, Alarm Clock, System Profiler, Sherlock 2, Network Browser, QuickTime Player, Puzzle, Control Panels |
| `platinum-browser.js` | Internet Explorer app |
| `platinum-help-center.js` | Help Center window (Help → Help Center / Documentation) |
| `platinum-balloons.js` | Balloon Help (Help → Show Balloons), see below |
| `platinum-title-bars.js`, `platinum-square-corners.js`, `platinum-details.js` | Platinum window chrome and small OS 9 details |
| `digital-rain.js`, `platinum-terminal-text.js` | Matrix rain and terminal text effects |

SimpleText documents and Alarm Clock settings are saved to your Home Assistant user profile. Most other settings (favorites, volume, screen saver delay) are saved per browser.

## Desk accessories and control panels — `platinum-accessories.js`
No card needed. Adds Chooser and Key Caps to the Apple menu, three apps to the HD's Applications folder (Chooser, Note Pad, Key Caps) and two control panels:
- **Chooser:** pick *This Computer* or one of your speakers. The choice is saved for this browser and used by iTunes (which then plays the station on that speaker instead of in the browser), QuickTime Player and the Control Strip's Sound module. Choosing only saves the setting; nothing plays until you press Play.
- **Note Pad:** 8 pages of notes. Click the folded corner (top half: previous page, bottom half: next page). Pages are saved to your Home Assistant user (`frontend` user data key `m3-notepad`), so they follow you to other devices.
- **Key Caps:** an on-screen keyboard; keys light up as you type, or click them. Hold Shift (or click it) to see the other characters.
- **Extensions Manager** (Control Panels): check or uncheck Startup Screen, Control Strip, Desktop Icons, Desktop Extras, Balloon Help, Scroll Bars, Notification Alerts, Title Bars, Square Corners, Platinum Details, Digital Rain and Terminal Text, then click **Restart**. Saved per browser (`m3-extensions-off`).
- **Appearance** (Control Panels): highlight color (menus and selections), a shortcut to Desktop Pictures, and Mac OS 9's three font settings: **Large System Font** (menus: Charcoal, Chicago or Geneva style), **Small System Font** (Balloon Help: Geneva 9 or 10) and **Views Font** (icon names, Finder lists and headers: Geneva, Monaco or New York at 9 or 10). The Mac OS 9 fonts are used only when their optional pixel font files are installed (see [assets](assets.md)); Window titles then use Charcoal 12 (or Chicago 12), Stickies notes Geneva 9, the Help Center start page Geneva 10 with Charcoal links, and SimpleText documents Geneva 12. Saved per browser.

Clicking the menu bar clock shows the date for a few seconds, like Mac OS 9.

## Newsstand — `platinum-newsstand.js` + `custom_components/m3_newsstand`
An app in the HD's Applications folder: a Mac OS 9-style Google News and RSS reader.
- **Topics:** Today's News, National News and World News list stories directly. Technology, Sports, Interests, Business, Entertainment, Science, Gaming and Health list folders (e.g. Apple, iPhone, Home Assistant, NFL, Space); double-click a folder to open its stories in a window.
- **Location:** picks the Google News region (United States, United Kingdom, Canada, Australia, India, Ireland, New Zealand, Germany, France, Spain, Mexico, Japan, Vietnam). Saved per browser.
- **Stories:** double-click one to open it. Google News stories list their coverage (headline — source); other feeds show the story's text when the feed includes it. **Open Full Story** opens it in a new browser tab.
- **RSS Feeds:** your own feeds, starting with 9to5Mac, AppleInsider, Ars Technica, Cult of Mac, Daring Fireball, Home Assistant Blog, MacRumors, The Verge and Wired. **Add Feed…** checks the address and names the feed from its title; **Remove** deletes the selected one. Saved to your Home Assistant user (`frontend` user data key `m3-newsstand`).
- Needs the **M3 Newsstand** integration (install guide, step 6); without it the app says so.

## Scroll bars — `platinum-scrollbars.js`
No card needed. Finder windows (folders, apps, SimpleText) and the Home Assistant HD card get Mac OS 9 scroll bars: when the contents can scroll, a lavender thumb with grip lines sits on a shaded gray track. Drag the thumb, click the track to move a page, or click and hold the arrows (both at the bottom, like Mac OS 9). Windows whose contents fit show the plain empty track. Everything is drawn in code; no image files.

## Notification alerts — `platinum-alerts.js`
No card needed. New Home Assistant notifications (anything in the notification drawer, e.g. an automation's `persistent_notification.create` for a door left open) and available updates (`update.*` entities) pop up one at a time as Mac OS 9 alerts with a beep. **OK** keeps a notification in Home Assistant; **Dismiss** removes it there too; **Show Updates** opens Settings → Updates. Each alert appears once per browser. Alerts wait until you're on a dashboard with the M3 RetroBoot theme.

## Desktop extras — `platinum-desktop-extras.js`
No card needed (M3 RetroBoot theme only).
- **Cursors:** the classic black arrow everywhere (text fields keep the I-beam) and a wristwatch while something starts.
- **Contextual menus:** right-click the desktop (Help, Change Desktop Background…, Show/Hide Balloons, Clean Up, Reload, About This Computer), a card (Help, Hide Window, …), a Finder window (Close Window, Get Info, Add To Favorites, Turn Into Pop-up Window) or a desktop icon (Open). Hold Shift for the browser's own menu.
  - **Clean Up** puts every desktop icon back in its default spot.
  - **Reload** is a hard refresh: it re-downloads the dashboard's files under `/local/` and `/hacsfiles/` past the browser cache, then reloads the page (about 1.5 seconds). After editing a card file, still bump its resource's `?v=` number.
  - The open desktop around the Stickies notes counts as the desktop; right-click a note itself for the Stickies window menu.
- **Favorites:** File → Add To Favorites adds the front window (a room, an app, Control Panels…); Apple → Favorites opens them. Apple → Recent Applications lists the last 10 apps you opened. Both are saved per browser.
- **Shortcuts:** ⌘/Ctrl-O Open, ⌘W Close Window, ⌘I Get Info, ⌘F Find (Sherlock 2), ⌘? Documentation.

## Pop-up windows — `platinum-finder.js`
Drag a Finder window by its title bar to the bottom edge of the screen and it turns into a tab there. Click the tab to slide the window up; click anywhere else to slide it back. Drag the tab up to make it a normal window again (or use its right-click menu).

## Startup screen — `platinum-startup.js`
No card needed. Opening the dashboard (page load, or arriving from another dashboard or page) plays a Mac OS 9-style startup: happy computer, the "HA OS 9" box with the Home Assistant logo and "Welcome to HA OS 9", then Starting Up… with a progress bar and extension icons. Changing views inside the dashboard doesn't replay it. Click or press a key to skip. Which dashboards play it is set by `DASHBOARDS` at the top of the file (default `mac-os-9`).

## Desktop icons — `platinum-desktop-icons.js`
No card needed. With the M3 RetroBoot theme (or `m3-desktop-icons: "1"` in a theme) and a screen at least 700px wide, icons appear down the right edge: Home Assistant HD, Newsstand, Browse the Internet (Internet Explorer), Mail (your mail app via `mailto:`), QuickTime Player, Sherlock 2 and the Trash. Click selects, double-click opens, drag moves (positions are remembered per browser; right-click the desktop and choose **Clean Up** to put them back). The dashboard keeps a 112px right margin for them.

## Balloon Help — `platinum-balloons.js`
**Help → Show Balloons** shows a Mac OS 9-style help balloon for whatever the mouse rests on (**Hide Balloons** turns it off). To write a card's balloon yourself, add a `balloon` line to that card:
```yaml
type: tile
entity: cover.garage_door
balloon: "This is the garage door. Click it to open or close it."
```
Cards without one are described automatically: M3 RetroBoot cards and M3 Cards have their own text; Home Assistant's built-in cards are described from their entity (e.g. "This shows Kitchen Light. Click it to turn it on or off.") or title.
