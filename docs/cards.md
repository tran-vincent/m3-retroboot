# Cards and options

Every card below sits inside a Platinum window (title bar, close, zoom and collapse boxes) from `retro-title-bars.js`. The full working layout is in [`examples/mac-os-9-dashboard.yaml`](../examples/mac-os-9-dashboard.yaml).

## Retro Stickies — `custom:retro-stickies-card`
Shows a to-do list as Mac OS 9 Stickies notes.
```yaml
type: custom:retro-stickies-card
entity: todo.stickies      # required: any to-do list
height: 300                # optional
font: retroboot            # optional
title_font: retroboot      # optional
font_size: 14              # optional
```

## About This Computer — `custom:retro-about-card`
The classic "About This Computer" window. Every option is an optional sensor; leave out what you don't have.
```yaml
type: custom:retro-about-card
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

## Home Assistant HD — `custom:retro-hd-card`
A hard-drive window. By default it shows Applications, Control Panels, Documents, a folder for each of your areas, and the Trash.
```yaml
type: custom:retro-hd-card
title: Home Assistant HD   # optional
free: sensor.system_monitor_disk_free   # optional, for "x GB available"
storage: sensor.system_monitor_disk_usage
storage_used: sensor.system_monitor_disk_use
folders:                   # optional: your own folder list
  - name: Living Room
    open: living_room      # an area id
```
Double-click a folder to open a Finder window. Inside room folders, double-clicking a light, switch or scene **controls the real device**; on anything else it opens Get Info.

## Desktop Pictures — `custom:retro-desktop-card`
Pick a desktop picture or pattern; it changes the dashboard background live.
```yaml
type: custom:retro-desktop-card
title: Desktop Pictures    # optional
icon: mdi:image            # optional
```
Needs your own pictures in `/config/www/wallpapers/` — see [assets.md](assets.md).

## Screen Saver — `custom:retro-screensaver-card`
Live desktop effects (snow, Christmas lights, fireworks, scenes) and the idle screen saver (digital rain). The idle delay is set in Control Panels → Energy Saver or the Control Strip.
```yaml
type: custom:retro-screensaver-card
title: Screen Saver        # optional
icon: mdi:monitor-star     # optional
```

## Games — `custom:retro-games-card` and `custom:retro-console-card`
A Launcher-style game picker, plus a retro computer that plays the chosen game. The console card stays hidden until a game starts.
```yaml
- type: custom:retro-games-card
- type: custom:retro-console-card
```

## iTunes radio — `custom:retro-itunes-2-card`
A brushed-metal internet radio with SomaFM and other stations, search, favorites and visualizers. Audio plays only in the browser, not on your speakers.
```yaml
type: custom:retro-itunes-2-card
title: iTunes              # optional
```

## iPod — `custom:retro-ipod-card`
An iPod-style player for a speaker or the browser itself.
```yaml
type: custom:retro-ipod-card
entity: media_player.living_room_speaker   # or "browser"
font: retroboot            # optional
theme: ivory               # optional
title: ""                  # optional
```
With a `media_player`, its controls **change the real speaker**.

## Internet Explorer view — `custom:retro-browser-view-card`
Internet Explorer as a full dashboard view (the app also lives in the HD's Applications folder).
```yaml
type: custom:retro-browser-view-card
auto_open: true            # optional
```

## Alerts — `m3-popup-card` + `retro-popup-dialog.js`
`retro-popup-dialog.js` restyles M3 Cards' own `m3-popup-card` as a Mac OS 9 alert. Open one by linking to its `hash`.
```yaml
type: custom:m3-popup-card
hash: "#prerelease"
title: "Pre-Release Build: Some features are still under construction."
message: "M3 RetroBoot (Mac OS 9) for Home Assistant — preview build."
cards: []
```
For a Who's Home alert, add `person`, `home_message`, `away_message` and `auto_open`.

## Effects with no card
These load from Resources and apply themselves:

| File | What it adds |
|---|---|
| `retro-menu-bar.js` | Menu bar: Apple, Home Assistant (Quit All, Show Finder Only…), File, Edit, View, Special (Sleep, Empty Trash), Help |
| `retro-control-strip.js` | Control Strip with screen saver, desktop, sound and iPod modules |
| `retro-finder.js` | Finder windows, Get Info (⌘I), Trash |
| `retro-apps.js` | SimpleText, Scrapbook, Calculator, Alarm Clock, System Profiler, Sherlock, Network Browser, QuickTime Player, Puzzle, Control Panels |
| `retro-browser.js` | Internet Explorer app |
| `retro-title-bars.js`, `retro-square-corners.js`, `retro-details.js` | Platinum window chrome and small OS 9 details |
| `digital-rain.js`, `retro-terminal-text.js` | Matrix rain and terminal text effects |

SimpleText documents and Alarm Clock settings are saved to your Home Assistant user profile. Most other settings (favorites, volume, screen saver delay) are saved per browser.
