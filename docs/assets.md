# Icons, pictures and fonts (bring your own)

This repo doesn't include Apple's Mac OS 9 artwork or third-party fonts. Everything works without them: icons fall back to built-in ones, missing pictures show "Picture not found", and text falls back to a system font. Add your own copies to these folders if you have them.

## Mac OS 9 icons → `/config/www/os9-icons/`
Numbered PNGs (`1.png`, `2.png`, … up to `91.png`), served as `/local/os9-icons/<n>.png`.

Apple menu icons (16×16 PNGs, transparent background), used when present: `menu-system-profiler.png`, `menu-calculator.png`, `menu-quicktime.png`, `menu-recent-documents.png`, `menu-chooser.png`, `menu-control-panels.png`, `menu-favorites.png`, `menu-key-caps.png`, `menu-network-browser.png`, `menu-recent-applications.png`, `menu-scrapbook.png`, `menu-sherlock.png`, `menu-stickies.png`. Items without one keep a colored icon.

Application icons (32×32 PNGs, transparent background), shown in the Applications folder and Recent Applications when present: `app-calculator.png`, `app-chooser.png`, `app-keycaps.png`, `app-network.png`, `app-profiler.png`, `app-quicktime.png`, `app-scrapbook.png`, `app-sherlock.png`. Without them the apps show colored Material icons.

## Desktop icons → `/config/www/os9-icons/`
Optional 32×32 PNGs with transparent backgrounds: `desktop-hd.png`, `desktop-internet.png`, `desktop-mail.png`, `desktop-quicktime.png`, `desktop-sherlock.png`, `desktop-trash.png` (and `6.png` for a full Trash). Without them the desktop icons use Material icons.

## Startup screen → `/config/www/os9-icons/`
Optional: `boot-happy.png` (21×26 happy computer) and `boot-extensions.png` (292×26 row of extension icons). The startup box, Home Assistant logo, text and progress bar are drawn in code; without these two files only the box is shown.

## Desktop pictures → `/config/www/wallpapers/`
JPGs named after the picture, for example `ensemble-grape-mission.jpg`, `3d-capsule.jpg`, `photo-golden-poppy.jpg`.
- Thumbnails with the same names go in `/config/www/wallpapers/thumbs/`.
- Tiling patterns (PNG) go in `/config/www/wallpapers/patterns/`, for example `bossanova-bondi.png`, `ripple-azul.png`.

The Desktop Pictures card lists the exact filenames it looks for.

## Fonts → `/config/www/fonts/`
`platinum-fonts.css` looks for:
- `RetroBoot-System-12.ttf` (menu and title font)
- `Geneva-Pixel-9.ttf`, `Geneva-Pixel-10.ttf`, `Geneva-Pixel-10-Italic.ttf` (alias names), `Geneva-Pixel-12.ttf` (optional: pixel versions of Mac OS 9's Geneva bitmaps)
- `Chicago-Pixel-12.ttf`, `Monaco-Pixel-9/10/12.ttf`, `NewYork-Pixel-9/10/12/14/18/24.ttf` (optional: pixel versions of Mac OS 9's bitmap fonts)
- `Charcoal-Pixel-12.ttf` (optional: a 12px pixel version of Mac OS 9's Charcoal; when present the menu bar and its menus use it, so menu text sits on the same pixels as Mac OS 9)
- `RetroBoot-Small-10.ttf` (small labels)
- `ChicagoFLF.ttf`
- `matrix.ttf` (digital rain)

Only use fonts whose licenses you're OK with.

## Menu bar icon → `/config/www/images/system-menu.png`
A 16×16 icon for the left end of the menu bar. Then uncomment the `m3-menubar-icon` line in `themes/m3_retroboot.yaml`. Without it you get a built-in striped house.

## Internet Explorer (Retro Browser) artwork → `/config/www/os9-icons/ie/`
Optional PNGs, cropped at 1x from your own Internet Explorer 5 for Mac screenshots, served as `/local/os9-icons/ie/<name>.png`. The browser checks for `ie-tb-back-on.png`. If it's missing, the window uses Material icons for the toolbar and plain text tabs, address-bar ends, @ icons and Scrapbook label.
- Toolbar buttons, 56×26 (icon area of each 56px button, background stripes made transparent): `ie-tb-<button>-<state>.png` for each button `back`, `forward`, `stop`, `refresh`, `home`, `autofill`, `print`, `mail`, in each state `on` (enabled), `off` (greyed) and `hover`. 24 files.
- `ie-tb-menu.png` (6×4): the small menu triangle shown on Back and Forward while hovering.
- @ page icons, 14×14: `ie-at-bar.png` (favorites bar), `ie-at-addr.png` (address field), `ie-at-list.png` (Explorer bar lists).
- Address bar ends, 20px tall: `ie-addr-label.png` (68×20, "Address:") and `ie-addr-go.png` (49×20, "go").
- Explorer bar tab strip, 375px tall: `ie-tabs-closed.png` (22 wide, no tab chosen) and `ie-tabs-fav.png`, `ie-tabs-hist.png`, `ie-tabs-search.png`, `ie-tabs-scrap.png`, `ie-tabs-holder.png` (23 wide, one per chosen tab; the extra left column covers the panel's edge).
- Lists: `ie-disc-open.png` (12×7) and `ie-disc-closed.png` (7×12) disclosure triangles, `ie-folder.png` (15×9).
- `ie-globe.png` (12×12, status bar) and `ie-scrapbook-label.png` (56×21, the "Internet Scrapbook" heading).
- `ie-chevron.png` (13×9): the » button at the right end of the favorites bar when not every favorite fits.
- Collapsed view (the ◀||| button): `ie-cstrip-top.png` (22×117, top of the tab strip with the |||▶ button) and `ie-cs-<button>-<state>.png` (18×23) for `back`, `forward`, `stop`, `refresh`, each `on` and `off`. 8 files.
- List windows (Page Holder Favorites, Favorites): `ie-lw-head.png` (17×17, header icon) and `ie-lw-item.png` (15×15, row icon).

53 files in all. The scroll bars are drawn in code and need no files. The "e" logo isn't used: an animated globe drawn in code sits in its place.

## Help Center artwork → `/config/www/os9-icons/`
Optional. `help-center-bg.png` (380×380 start-page background) and `help-icon-1.png` … `help-icon-3.png` (16×16 link icons) make the Help Center start page look like the Mac OS 9 original. Without them it shows a simple drawn version.
