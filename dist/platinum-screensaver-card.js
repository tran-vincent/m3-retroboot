// Retro Screen Saver: a Mac OS 9 Launcher-style window card,
// `custom:platinum-screensaver-card`, whose icons switch background effects on
// and off for every dashboard view: Snow, Christmas Lights, Gift Boxes, New Year,
// Thanksgiving, Halloween and Lunar New Year (garlands plus ambient animation),
// a Scenes category (Beach Vacation, Tokyo, San Francisco, Yosemite, Synthwave,
// Neon Noir, Digital Rain, The 90s, Retro Computer, Hi-Fi Stereo, Silicon Valley, Anime: garland, flyers and a scene along the bottom),
// Paper Airplanes and Desk Icons (original pixel art), plus a Windows 95
// category: Starfield, Mystify, 3D Pipes, Marquee, Curves and Colors, Flying
// Windows and Matrix (recreated effects, original art). Each browser
// remembers its own choices. The window frame, title bar (with icon) and collapse box come
// from the "M3 title bars" resource, the same as every M3 card.
// Card options: title (default "Screen Saver"), icon (default mdi:monitor).
// To undo: remove the card from the dashboard and delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-screensaver-card.js?v=N.
// Defines card types: custom:platinum-screensaver-card.
// Depends on: Nothing. Effects run on every dashboard view once switched on in the card.
// Provides (window globals): window.__m3ScreenSaver.
// Uses (from other files): window.__m3TitleBarsApply.
// Listens for events: m3-idle-changed, m3-sleep-now.
// Saved settings (localStorage / Home Assistant user data): m3-fx-, m3-idle-minutes,
//     m3-screensaver-changed, m3-screensaver-tab.
//
// Code map (in file order):
//   startSnow — Starts the Snow effect.
//   sizeSnow — Resizes the snow canvas.
//   stopSnow — Stops Snow.
//   startLights — Starts the Christmas Lights garland.
//   fillLights — Lays bulbs along the wire.
//   stopLights — Stops the lights.
//   sprite — Turns pixel art into an image.
//   newFlyer — Creates one flying sprite.
//   flyCount — How many flyers an effect uses.
//   drawFlyers — Animates flyers.
//   sizeFly — Resizes the flyer layer.
//   stopFly — Stops flyers.
//   syncFly — Starts/stops flyers to match the effects on.
//   cylinder — 3D Pipes drawing helper.
//   ball — 3D Pipes joint drawing helper.
//   bounce — Mystify bounce helper.
//   marqueeText — Text for the Marquee effect (time, weather).
//   cvSize — Resizes a canvas effect.
//   cvLoop — Animation loop for canvas effects.
//   cvStart — Starts a canvas effect.
//   cvStop — Stops a canvas effect.
//   cvStopAll — Stops every canvas effect.
//   cvSync — Starts/stops canvas effects to match the switches.
//   rainSize — Resizes the Matrix screen saver.
//   rainStep — Advances the code rain.
//   rainFrame — Draws one code-rain frame.
//   rainStart — Starts the Matrix screen saver.
//   rainStop — Stops it.
//   blankArm — Arms the idle timer.
//   blankShow — Shows the screen saver after the idle time.
//   blankHide — Hides it on any input.
//   blankActivity — Input handler that resets the idle timer.
//   blankEnable — Turns the idle screen saver on/off.
//   spriteURL — Pixel art as a data URL.
//   fillGarland — Lays sprites along a garland wire.
//   syncGarlands — Stacks the garlands that are on.
//   stopGarlands — Removes garlands.
//   findDeep — Searches open shadow roots.
//   placeFx — Positions the effect layers.
//   teardown — Removes every effect layer.
//   apply — Applies all saved effect switches.
//   setEffect — Turns one effect on or off.
//   iconURL — Draws a Launcher icon.
//   RetroScreenSaverCard — The Screen Saver launcher card.
//
// Debugging:
//   • window.__m3ScreenSaver; effects are localStorage m3-fx-<key>; idle time m3-idle-minutes.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3ScreenSaver) return;
  window.__m3ScreenSaver = true;
  // Only on these dashboards (by the address after the host). "Mac OS 9" is /mac-os-9;
  // add another url_path here to allow it there too.
  const RETRO_DASHBOARDS = ["mac-os-9"];
  const retroDash = () => RETRO_DASHBOARDS.includes(location.pathname.split("/").filter(Boolean)[0] || "");

  const EFFECTS = [
    { key: "snow", label: "Snow", group: "holiday" },
    { key: "lights", label: "Christmas Lights", group: "holiday" },
    { key: "gifts", label: "Gift Boxes", group: "holiday" },
    { key: "newyear", label: "New Year", group: "holiday", tip: "New Year: twinkling star garland and fireworks" },
    { key: "thanksgiving", label: "Thanksgiving", group: "holiday", tip: "Thanksgiving: autumn leaf garland and falling leaves" },
    { key: "halloween", label: "Halloween", group: "holiday", tip: "Halloween: jack-o'-lantern lights and flapping bats" },
    { key: "lunar", label: "Lunar New Year", group: "holiday", tip: "Lunar New Year: red lanterns, plum blossom petals and gold coins" },
    { key: "beach", label: "Beach Vacation", group: "scenes", tip: "Beach Vacation: beach ball, starfish and hibiscus garland, seagulls, and ocean waves with a sunset and a sailboat" },
    { key: "tokyo", label: "Tokyo", group: "scenes", tip: "Tokyo: paper lantern garland, carp streamers, and a night skyline with Mount Fuji, a lattice tower and a passing train" },
    { key: "sanfrancisco", label: "San Francisco", group: "scenes", tip: "San Francisco: cable car and poppy garland, jet airliners, and the Golden Gate Bridge in the fog with a cable car passing" },
    { key: "yosemite", label: "Yosemite", group: "scenes", tip: "Yosemite: pine garland, birds, and Half Dome with a waterfall, drifting clouds, redwoods and a wandering bear" },
    { key: "synthwave", label: "Synthwave", group: "scenes", tip: "Synthwave: neon shape garland, shooting stars, and a striped sunset over a scrolling neon grid" },
    { key: "neonnoir", label: "Neon Noir", group: "scenes", tip: "Neon Noir: flickering neon signs, hover cars, and a rainy city of towers with sweeping searchlights" },
    { key: "digitalrain", label: "Digital Rain", group: "scenes", tip: "Digital Rain: glowing code tiles, falling code streams, and green code pouring over a wireframe city" },
    { key: "nineties", label: "The 90s", group: "scenes", tip: "The 90s: Memphis-style shape garland, cassettes and CDs, and a scrolling 90s pattern strip" },
    { key: "retro", label: "Retro Computer", group: "scenes", tip: "Retro Computer: beige computer and floppy garland, drifting cursors, and a computer typing a BASIC program" },
    { key: "stereo", label: "Hi-Fi Stereo", group: "scenes", tip: "Hi-Fi Stereo: notes and records garland, floating notes, and a vintage stereo with glowing dial, bouncing VU meters, spinning reels and pulsing speakers" },
    { key: "siliconvalley", label: "Silicon Valley", group: "scenes", tip: "Silicon Valley: microchip and LED garland, delivery drones, and glass offices, a data center and a self-driving car over a glowing circuit board" },
    { key: "anime", label: "Anime", group: "scenes", tip: "Anime: sparkle and heart garland, sakura petals, and big summer clouds behind power lines" },
    { key: "planes", label: "Paper Airplanes", group: "classic" },
    { key: "icons", label: "Desk Icons", group: "classic" },
    { key: "starfield", label: "Starfield", group: "win95" },
    { key: "mystify", label: "Mystify", group: "win95" },
    { key: "pipes", label: "3D Pipes", group: "win95" },
    { key: "marquee", label: "Marquee", group: "win95" },
    { key: "curves", label: "Curves and Colors", group: "win95" },
    { key: "windows", label: "Flying Windows", group: "win95" },
    { key: "matrix", label: "Matrix", group: "win95", tip: "Matrix: green code rain fills the screen after 5 minutes without a touch, click or key" },
  ];
  const BULB_COLORS = ["#e03a3e", "#2fb34a", "#2d7fe0", "#fdc12a", "#f07ad0", "#f5821f"];
  // Pixel-art sprites for the flyers. K black, W white, G/S grays; B, R, Y are
  // recolored per flyer for variety.
  const PAL = { K: "#000000", W: "#ffffff", G: "#bbbbbb", S: "#d8d8d8", B: "#3d5fb0", R: "#e03a3e", Y: "#fdc12a", N: "#2fb34a", A: "#000080",
    // holiday decorations
    o: "#f07818", r: "#d0201c", f: "#ff7a6a", p: "#f49ac0", q: "#fcd3e2", b: "#6b4423",
    g: "#f0b400", k: "#2a1838", n: "#3d7a2a",
    // scenes
    c: "#19e6f0", m: "#ff3fb4", t: "#14b8a6", y: "#ffe14d", e: "#ded3b6", d: "#a89f86", s: "#263238",
    l: "#5cff7a", h: "#7fd3ff", i: "#1b1f3b", a: "#ffb000", x: "#ff8fc8", z: "#8a8a8a", u: "#8b5cf6",
    j: "#00ff41", v: "#0b3d1a", w: "#c0c4cc" };
  const SPRITES = {
    pinetree: [
      "....n....",
      "...nnn...",
      "..nnnnn..",
      "...nnn...",
      "..nnnnn..",
      ".nnnnnnn.",
      "..nnnnn..",
      ".nnnnnnn.",
      "nnnnnnnnn",
      "....b....",
      "....b....",
    ],
    pinecone: [
      ".bbb.",
      "bobob",
      ".bbb.",
      "bobob",
      ".bbb.",
      "bobob",
      "..b..",
    ],
    bearA: [
      "...........bb...",
      "..bbbbbbbbbbbb..",
      ".bbbbbbbbbbbbbbk",
      "bbbbbbbbbbbbbbb.",
      "bbbbbbbbbbbbb...",
      ".bb..bb...bb.bb.",
      ".bb..bb...bb.bb.",
    ],
    bearB: [
      "...........bb...",
      "..bbbbbbbbbbbb..",
      ".bbbbbbbbbbbbbbk",
      "bbbbbbbbbbbbbbb.",
      "bbbbbbbbbbbbb...",
      "..bb.bb..bb..bb.",
      "..bb..bb..bb.bb.",
    ],
    codeA: [
      "vvvvvvvv",
      "vKjjjjKv",
      "vKKjKKKv",
      "vKjjjjKv",
      "vKKKjKKv",
      "vKKjKKKv",
      "vKjKKKKv",
      "vvvvvvvv",
    ],
    codeB: [
      "vvvvvvvv",
      "vKjKKjKv",
      "vKjjjjKv",
      "vKKKKjKv",
      "vKKKjKKv",
      "vKKjKjKv",
      "vKjKKKjv",
      "vvvvvvvv",
    ],
    glyphdrop: [
      ".v.",
      ".v.",
      ".v.",
      ".j.",
      ".v.",
      ".j.",
      ".j.",
      ".j.",
      ".j.",
      "jWj",
      ".W.",
    ],
    note: [
      "...yy.",
      "...yyy",
      "...y.y",
      "...y..",
      "...y..",
      "...y..",
      ".yyy..",
      "yyyy..",
      ".yy...",
    ],
    record: [
      "..KKKK..",
      ".KKKKKK.",
      "KKKrrKKK",
      "KKrKKrKK",
      "KKrKKrKK",
      "KKKrrKKK",
      ".KKKKKK.",
      "..KKKK..",
    ],
    chip: [
      ".w.w.w.w.",
      "KKKKKKKKK",
      "KsssssssK",
      "KswwssssK",
      "KsssssssK",
      "KKKKKKKKK",
      ".w.w.w.w.",
    ],
    led: [
      ".cc.",
      "cccc",
      "cWcc",
      "cccc",
      "wwww",
      ".w.w",
    ],
    droneA: [
      "zzzz....zzzz",
      "..k......k..",
      "..kkkkkkkk..",
      "...kkhhkk...",
      "..kk....kk..",
    ],
    droneB: [
      ".zz......zz.",
      "..k......k..",
      "..kkkkkkkk..",
      "...kkhhkk...",
      "..kk....kk..",
    ],
    cablecar: [
      "kkkkkkkkkkk",
      "eeeeeeeeeee",
      "ehehehehehe",
      "rrrrrrrrrrr",
      "ryrrrrrrryr",
      "rrrrrrrrrrr",
      ".k.k...k.k.",
    ],
    poppy: [
      ".o.o.o.",
      "ooooooo",
      "oooyooo",
      "ooooooo",
      ".ooooo.",
      "...n...",
      "..nn...",
      "...n...",
    ],
    jet: [
      "BB................",
      "BBB......WW.......",
      ".BBWWWWWWWWWWWWWW.",
      "..WWhWhWhWhWhWWWWW",
      "..zzzzzzzzzzzzzzz.",
      ".........zzz......",
    ],
    chochin: [
      "..kkk..",
      ".WWWWW.",
      "WWWWWWW",
      "rrrrrrr",
      "WWWrWWW",
      "WWrrrWW",
      "WWWrWWW",
      "rrrrrrr",
      "WWWWWWW",
      ".WWWWW.",
      "..kkk..",
    ],
    koi: [
      "r.rrrrrrrrrrrr..",
      ".rrWrrWrrWrrrrr.",
      "rrWrrWrrWrrrWkWr",
      "rrrWrrWrrWrrrrrW",
      ".rrrrrrrrrrrrrr.",
      "r.rrrrrrrrrrrr..",
    ],
    tri: [
      "....m....",
      "...m.m...",
      "...m.m...",
      "..m...m..",
      "..m...m..",
      ".m.....m.",
      ".m.....m.",
      "mmmmmmmmm",
    ],
    diamond: [
      "...c...",
      "..c.c..",
      ".c...c.",
      "c.....c",
      ".c...c.",
      "..c.c..",
      "...c...",
    ],
    streak: [
      "m.........",
      ".mm.......",
      "...cc.....",
      ".....cy...",
      ".......yWW",
    ],
    sign: [
      "cccccccccc",
      "c........c",
      "c.cc.c.c.c",
      "c.c..cc..c",
      "c........c",
      "cccccccccc",
    ],
    hovercar: [
      "....iiiiii....",
      "..iihhhhhhii..",
      "iiiiiiiiiiiiiy",
      "rziiiiiiiiiiia",
      "..zz......zz..",
    ],
    memtri: [
      "....y....",
      "...yyy...",
      "...yyy...",
      "..yyyyy..",
      "..yyyyy..",
      ".yyyyyyy.",
      ".yyyyyyy.",
      "yyyyyyyyy",
    ],
    memdot: [
      "..mmmm..",
      ".mmmmmm.",
      "mmkmmkmm",
      "mmmmmmmm",
      "mmmkmmkm",
      "mmmmmmmm",
      ".mmmmmm.",
      "..mmmm..",
    ],
    squig: [
      "tt....tt..",
      "ttt..tttt.",
      ".tttttt.tt",
      "..tttt...t",
    ],
    cassette: [
      "kkkkkkkkkkkk",
      "kWWWWWWWWWWk",
      "kWmmmmmmmmWk",
      "kWkWkkkkWkWk",
      "kWmmmmmmmmWk",
      "kWWWWWWWWWWk",
      "kk.kkkkkk.kk",
      "kkkkkkkkkkkk",
    ],
    cd: [
      "..SSSSS..",
      ".SScyhSS.",
      "SSScyhSSS",
      "SSmSWSyhS",
      "SSmW.WSyS",
      "SSmSWSSSS",
      "SSSmmSSSS",
      ".SSSSSSS.",
      "..SSSSS..",
    ],
    computer: [
      ".eeeeeeee.",
      ".essssssd.",
      ".esllllsd.",
      ".essssssd.",
      ".eslllssd.",
      ".edddddddd",
      "....dd....",
      "eeeeeeeeee",
      "edddeddded",
      "dddddddddd",
    ],
    arrow: [
      "k......",
      "kk.....",
      "kWk....",
      "kWWk...",
      "kWWWk..",
      "kWWWWk.",
      "kWWWWWk",
      "kWWkkkk",
      "kWk....",
      "kk.....",
      "k......",
    ],
    hourglass: [
      "kkkkkkk",
      "kWWWWWk",
      ".kaaak.",
      "..kak..",
      "...k...",
      "..kWk..",
      ".kWaWk.",
      "kaaaaak",
      "kkkkkkk",
    ],
    sparkle: [
      "...W...",
      "...y...",
      "..yWy..",
      "WyWWWyW",
      "..yWy..",
      "...y...",
      "...W...",
    ],
    heart: [
      ".xx.xx.",
      "xxWxxxx",
      "xxxxxxx",
      ".xxxxx.",
      "..xxx..",
      "...x...",
    ],
    beachball: [
      "...WWW...",
      ".RRWWWBB.",
      ".RRRWBBB.",
      "RRRRWBBBB",
      "RRRRWBBBB",
      "YYYYWNNNN",
      ".YYYWNNN.",
      ".YYYWNNN.",
      "...YWN...",
    ],
    hibiscus: [
      ".pp...pp.",
      "pppp.pppp",
      "ppppYpppp",
      ".ppYYYpp.",
      "..pYrYp..",
      ".ppYYYpp.",
      "ppppYpppp",
      "pppp.pppp",
      ".pp...pp.",
    ],
    gullA: [
      "K..........K",
      ".SS......SS.",
      "..SSS..SSS..",
      "....SWWS....",
      ".....WWY....",
    ],
    gullB: [
      "............",
      "............",
      "KSSSSWWSSSSK",
      ".....WWY....",
      "............",
    ],
    sailboat: [
      "....K.....",
      "....KW....",
      "...RKWW...",
      "..RRKWWW..",
      ".RRRKWWWW.",
      "RRRRKWWWWW",
      "....K.....",
      "bbbbbbbbbb",
      ".bbbbbbbb.",
      "..bbbbbb..",
    ],
    pumpkin: [
      "....nn....",
      "..oooooo..",
      ".oooooooo.",
      "ooYooooYoo",
      "oYYYooYYYo",
      "oooooooooo",
      "oYYYYYYYYo",
      ".ooYoYoYo.",
      "..oooooo..",
    ],
    lantern: [
      "...bb...",
      "..gggg..",
      ".rrrrrr.",
      "rrfrrrrr",
      "rrfrrrrr",
      "rrfrrrrr",
      "rrfrrrrr",
      ".rrrrrr.",
      "..gggg..",
      "...gg...",
      "...gg...",
      "..g..g..",
      "..g..g..",
    ],
    star: [
      "....g....",
      "....g....",
      "...ggg...",
      "ggggggggg",
      ".ggggggg.",
      "..ggggg..",
      "..gg.gg..",
      ".gg...gg.",
      ".g.....g.",
    ],
    leaf: [
      "....o....",
      "..o.o.o..",
      "..ooooo..",
      "ooooooooo",
      ".ooooooo.",
      "..ooooo..",
      ".ooooooo.",
      "....b....",
      "....b....",
    ],
    batA: [
      "kk........kk",
      ".kk.k..k.kk.",
      "..kkkkkkkk..",
      "...kkkkkk...",
      "....kkkk....",
    ],
    batB: [
      "....k..k....",
      "...kkkkkk...",
      ".kkkkkkkkkk.",
      "kk..kkkk..kk",
      "k....kk....k",
    ],
    petal: [
      ".pp.",
      "pqqp",
      "pqqp",
      ".pp.",
    ],
    coin: [
      ".gggg.",
      "gggggg",
      "ggbbgg",
      "ggbbgg",
      "gggggg",
      ".gggg.",
    ],
    win: [
      "KKKKKKKKKKKKKK",
      "KAAAAAAAAASKSK",
      "KAAAAAAAAASSSK",
      "KSSSSSSSSSSSSK",
      "KSWWWWWWWWWWSK",
      "KSWWWWWWWWWWSK",
      "KSWWWWWWWWWWSK",
      "KSWWWWWWWWWWSK",
      "KSWWWWWWWWWWSK",
      "KSSSSSSSSSSSSK",
      "KKKKKKKKKKKKKK",
    ],
    plane: [
      "K...............",
      "KK..............",
      "KWK.............",
      "KWWKK...........",
      "KWWWWKK.........",
      "KWWWWWWKK.......",
      ".KWWWWWWWKKK....",
      ".KGGGGWWWWWWKKK.",
      "..KGGGGGGGGGGGGK",
      "...KGGGKKKKKKKK.",
      "....KKK.........",
    ],
    floppy: [
      "KKKKKKKKKKKKK.",
      "KBBKSSSSSKBBBK",
      "KBBKSSKSSKBBBK",
      "KBBKSSKSSKBBBK",
      "KBBKSSSSSKBBBK",
      "KBBBKKKKKBBBBK",
      "KBBBBBBBBBBBBK",
      "KBWWWWWWWWWWBK",
      "KBWKKKKKKKKWBK",
      "KBWWWWWWWWWWBK",
      "KBWKKKKKKKKWBK",
      "KBWWWWWWWWWWBK",
      "KBWWWWWWWWWWBK",
      "KKKKKKKKKKKKKK",
    ],
    mug: [
      "..S..S..S.....",
      ".S..S..S......",
      "..S..S..S.....",
      "KKKKKKKKKK....",
      "KWWWWWWWWKKK..",
      "KWRRRRRRWK.KK.",
      "KWRRRRRRWK..K.",
      "KWWWWWWWWK..K.",
      "KWWWWWWWWK.KK.",
      "KWWWWWWWWKKK..",
      ".KWWWWWWK.....",
      "..KKKKKK......",
    ],
    clock: [
      ".KKK......KKK.",
      "KRRK.KKKK.KRRK",
      "KRKKKWWWWKKKRK",
      ".KKWWWWKWWWKK.",
      ".KWWWWWKWWWWK.",
      "KWWWWWWKWWWWWK",
      "KWWWWWWKWWWWWK",
      "KWWWWWWKKKKWWK",
      "KWWWWWWWWWWWWK",
      ".KWWWWWWWWWWK.",
      ".KKWWWWWWWWKK.",
      "..KKKKKKKKKK..",
      ".KK........KK.",
    ],
    gift: [
      "...KK..KK...",
      "..KYYKKYYK..",
      "...KKYYKK...",
      "KKKKKYYKKKKK",
      "KRRRRYYRRRRK",
      "KKKKKYYKKKKK",
      ".KRRRYYRRRK.",
      ".KRRRYYRRRK.",
      ".KRRRYYRRRK.",
      ".KRRRYYRRRK.",
      ".KRRRYYRRRK.",
      ".KKKKKKKKKK.",
    ],
    sleigh: [
      "KK..........KK.KK...",
      "KRK........KNNKYYK..",
      "KRRK.......KNNKYYK..",
      "KRRRKKKKKKKKKKKKKKK.",
      "KRRRRRRRRRRRRRRRRRK.",
      ".KRRRRRYYYYRRRRRRK..",
      "..KRRRRRRRRRRRRRK...",
      "...KKKKKKKKKKKKK....",
      "...K....K....K....K.",
      "KK.KKKKKKKKKKKKKKKKK",
    ],
  };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const FLY_KINDS = {
    planes: { n: 6, speed: [1.3, 2.2], fall: [0.15, 0.5], bob: 5, tilt: 0.12,
      look: () => ["plane", {}] },
    icons: { n: 8, speed: [0.6, 1.2], fall: [0.4, 0.9], spin: 0.025,
      look: () => pick([
        ["floppy", { B: pick(["#3d5fb0", "#e03a3e", "#fdc12a", "#2fb34a", "#555555"]) }],
        ["mug", { R: pick(["#e03a3e", "#3d5fb0", "#2fb34a"]) }],
        ["clock", { R: pick(["#e03a3e", "#fdc12a"]) }],
      ]) },
    gifts: { n: 7, speed: [0.7, 1.3], fall: [0.15, 0.4], bob: 10, tilt: 0.1,
      look: () => Math.random() < 0.2 ? ["sleigh", {}] : ["gift", pick([
        { R: "#e03a3e", Y: "#fdc12a" }, { R: "#2fb34a", Y: "#e03a3e" },
        { R: "#3d5fb0", Y: "#ffffff" }, { R: "#fdc12a", Y: "#2fb34a" },
      ])] },
    // Ambient animations for the holiday garlands
    thanksgiving: { n: 12, speed: [0.2, 0.7], fall: [0.7, 1.3], bob: 12, spin: 0.04,
      look: () => ["leaf", { o: pick(["#e2711d", "#c0392b", "#f4a300", "#a0522d", "#d35400"]) }] },
    halloween: { n: 5, speed: [1.4, 2.4], fall: [-0.15, 0.15], bob: 16, tilt: 0.1, fromLeft: true,
      look: () => ["batA", {}], flap: "batB" },
    lunar: { n: 16, speed: [0.3, 0.8], fall: [0.5, 1.0], bob: 10, spin: 0.03,
      look: () => (Math.random() < 0.2 ? ["coin", {}] : ["petal", Math.random() < 0.5 ? {} : { p: "#f7b8cf", q: "#ffffff" }]) },
    beach: { n: 4, speed: [1.0, 1.8], fall: [-0.1, 0.1], bob: 14, tilt: 0.08, fromLeft: true,
      look: () => ["gullA", {}], flap: "gullB" },
    tokyo: { n: 3, speed: [0.8, 1.4], fall: [-0.08, 0.08], bob: 10, tilt: 0.12, fromLeft: true,
      look: () => ["koi", pick([{}, { r: "#2d6fd0" }, { r: "#222222" }])] },
    yosemite: { n: 5, speed: [0.9, 1.6], fall: [-0.1, 0.1], bob: 10, tilt: 0.06, fromLeft: true,
      look: () => ["gullA", { S: "#3a3a3a", W: "#4d4d4d", Y: "#c89a00", K: "#1e1e1e" }], flap: "gullB" },
    digitalrain: { n: 10, speed: [0, 0], fall: [3, 6], fromTop: true, look: () => ["glyphdrop", {}] },
    stereo: { n: 8, speed: [0.4, 0.9], fall: [-0.25, -0.05], bob: 12, tilt: 0.15, fromLeft: true,
      look: () => ["note", { y: pick(["#ffd23f", "#ff8fc8", "#7fd3ff", "#5cff7a", "#ffb000"]) }] },
    siliconvalley: { n: 3, speed: [1.0, 1.8], fall: [-0.06, 0.06], bob: 6, tilt: 0.04, fromLeft: true,
      look: () => ["droneA", {}], flap: "droneB" },
    sanfrancisco: { n: 3, speed: [1.2, 2.0], fall: [-0.25, -0.08], bob: 3, tilt: 0.02, fromLeft: true,
      look: () => ["jet", pick([{}, { B: "#e03a3e" }, { B: "#2fb34a" }, { B: "#f0b400" }])] },
    synthwave: { n: 3, speed: [4, 6], fall: [1.8, 2.6],
      look: () => ["streak", pick([{}, { m: "#19e6f0", c: "#ff3fb4" }])] },
    neonnoir: { n: 4, speed: [1.5, 2.6], fall: [-0.05, 0.05], bob: 4, tilt: 0.03, fromLeft: true,
      look: () => ["hovercar", pick([{}, { i: "#3a1030" }, { i: "#10303a" }])] },
    nineties: { n: 7, speed: [0.5, 1.1], fall: [0.3, 0.8], bob: 8, spin: 0.03,
      look: () => (Math.random() < 0.4 ? ["cd", {}] : ["cassette", { m: pick(["#14b8a6", "#ffe14d", "#8b5cf6", "#ff3fb4"]) }]) },
    retro: { n: 6, speed: [0.4, 0.9], fall: [0.1, 0.5], bob: 8, tilt: 0.1,
      look: () => (Math.random() < 0.3 ? ["hourglass", {}] : ["arrow", {}]) },
    anime: { n: 18, speed: [0.3, 0.9], fall: [0.5, 1.1], bob: 10, spin: 0.03,
      look: () => (Math.random() < 0.15 ? ["sparkle", {}] : ["petal", pick([{}, { p: "#ffb7d5", q: "#ffffff" }])]) },
  };

  // ---- Effect engine ---------------------------------------------------------
  // Light-string wire: a gentle scallop every 44px, bulbs hang at each low point.
  const WIRE = `url("data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='44' height='12'><path d='M0 2 Q22 12 44 2' fill='none' stroke='#2f4a24' stroke-width='1.5'/></svg>"
  )}")`;
  const fxSheet = new CSSStyleSheet();
  fxSheet.replaceSync(`
    /* Effects: snow and flyers sit behind the cards, lights hang along the top */
    hui-view { position: relative; z-index: 1; }
    .m3fx-snow, .m3fx-fly { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 0; }
    .m3fx-lights {
      position: fixed; left: var(--m3fx-left, 0px); right: 0; top: var(--m3fx-top, 0px);
      height: 30px; pointer-events: none; z-index: 3; overflow: hidden;
      background: ${WIRE} 0 0 / 44px 12px repeat-x;
    }
    .m3fx-lights i {
      position: absolute; top: 7px; width: 8px; height: 12px;
      border-radius: 45% 45% 50% 50% / 40% 40% 60% 60%;
      background: var(--c);
      box-shadow: 0 0 6px 2px var(--c);
      animation: m3fx-twinkle 1.6s steps(1, end) infinite;
      animation-delay: var(--d);
    }
    .m3fx-lights i::before {
      content: ""; position: absolute; left: 2px; top: -3px; width: 4px; height: 4px;
      background: #3d5a2e; border-radius: 1px;
    }
    @keyframes m3fx-twinkle {
      0%, 100% { opacity: 1; box-shadow: 0 0 7px 3px var(--c); }
      50% { opacity: 0.35; box-shadow: none; }
    }
    @media (prefers-reduced-motion: reduce) { .m3fx-lights i { animation: none; } }
    /* Holiday garlands: hang under the menu bar like the Christmas lights */
    .m3fx-garland {
      position: fixed; left: var(--m3fx-left, 0px); right: 0; top: var(--m3fx-top, 0px);
      height: 40px; pointer-events: none; z-index: 3; overflow: hidden;
      background: var(--wire) 0 0 / 44px 12px repeat-x;
    }
    .m3fx-garland i {
      position: absolute; top: 6px;
      background: center / contain no-repeat; image-rendering: pixelated;
      transform-origin: 50% 0;
      animation-duration: var(--dur, 2.4s); animation-iteration-count: infinite; animation-timing-function: ease-in-out;
      filter: drop-shadow(0 0 4px var(--glow, transparent));
    }
    @keyframes m3g-sway { 0%, 100% { transform: rotate(-7deg); } 50% { transform: rotate(7deg); } }
    @keyframes m3g-twinkle {
      0%, 100% { opacity: 1; filter: drop-shadow(0 0 5px #fff4b0) brightness(1.2); }
      50% { opacity: 0.5; filter: none; }
    }
    @keyframes m3g-flicker {
      0%, 100% { filter: drop-shadow(0 0 6px var(--glow)) brightness(1.15); }
      30% { filter: drop-shadow(0 0 2px var(--glow)) brightness(0.8); }
      34% { filter: drop-shadow(0 0 8px var(--glow)) brightness(1.25); }
      70% { filter: drop-shadow(0 0 4px var(--glow)) brightness(1); }
    }
    @media (prefers-reduced-motion: reduce) { .m3fx-garland i { animation: none !important; } }
    .m3fx-cv { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 0; opacity: 0.8; }
    .m3fx-band {
      position: fixed; left: var(--m3fx-left, 0px); right: 0; bottom: 34px; height: 56px;
      width: auto; pointer-events: none; z-index: 3;
    }
  `);
  // ---- Effects ---------------------------------------------------------------
  const fxOn = (k) => { try { return localStorage.getItem("m3-fx-" + k) === "1"; } catch (e) { return false; } };
  const fxSave = (k, v) => { try { localStorage.setItem("m3-fx-" + k, v ? "1" : "0"); } catch (e) { /* ignore */ } };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let fx = { snow: null, lights: null, raf: 0, flakes: [], last: 0 };

  // Starts the Snow effect.
  function startSnow(host) {
    if (fx.snow) return;
    const c = document.createElement("canvas");
    c.className = "m3fx-snow";
    const view = host.querySelector("hui-view");
    // Behind the cards (hui-view is lifted above it), above the desktop background.
    if (view && view.parentNode) view.parentNode.insertBefore(c, view); else host.appendChild(c);
    fx.snow = c;
    sizeSnow();
    const ctx = c.getContext("2d");
    const frame = (t) => {
      fx.raf = requestAnimationFrame(frame);
      if (document.hidden || t - fx.last < 33) return; // about 30 frames per second
      const dt = fx.last ? Math.min(3, (t - fx.last) / 33) : 1;
      fx.last = t;
      const w = innerWidth, h = innerHeight;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#ffffff";
      for (const f of fx.flakes) {
        f.y += f.v * dt;
        f.p += 0.02 * dt;
        const x = f.x + Math.sin(f.p) * f.a;
        if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        ctx.globalAlpha = f.o;
        ctx.fillRect(Math.round(x), Math.round(f.y), f.s, f.s); // little pixel flakes
      }
      ctx.globalAlpha = 1;
    };
    if (!reduceMotion.matches) fx.raf = requestAnimationFrame(frame);
    else { // reduced motion: a still snowfall
      ctx.fillStyle = "#ffffff";
      for (const f of fx.flakes) { ctx.globalAlpha = f.o; ctx.fillRect(f.x, f.y, f.s, f.s); }
    }
  }

  // Resizes the snow canvas.
  function sizeSnow() {
    const c = fx.snow;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
    if (c.width === w && c.height === h && fx.flakes.length) return; // unchanged: no flicker
    c.width = w;
    c.height = h;
    c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(220, (innerWidth * innerHeight) / 9000));
    while (fx.flakes.length < n) {
      fx.flakes.push({
        x: Math.random() * innerWidth, y: Math.random() * innerHeight,
        s: Math.random() < 0.6 ? 2 : 3, v: 0.6 + Math.random() * 1.2,
        a: 4 + Math.random() * 10, p: Math.random() * 6.28, o: 0.55 + Math.random() * 0.45,
      });
    }
    fx.flakes.length = n;
  }

  // Stops Snow.
  function stopSnow() {
    cancelAnimationFrame(fx.raf);
    fx.raf = 0; fx.last = 0;
    if (fx.snow) fx.snow.remove();
    fx.snow = null;
  }

  // Starts the Christmas Lights garland.
  function startLights(host) {
    if (fx.lights) return;
    const d = document.createElement("div");
    d.className = "m3fx-lights";
    host.appendChild(d);
    fx.lights = d;
    fillLights();
  }

  // Lays bulbs along the wire.
  function fillLights() {
    const d = fx.lights;
    if (!d) return;
    const count = Math.ceil(innerWidth / 44) + 1;
    if (d.childElementCount === count) return;
    d.textContent = "";
    for (let i = 0; i < count; i++) {
      const b = document.createElement("i");
      b.style.left = `${i * 44 + 18}px`;
      b.style.setProperty("--c", BULB_COLORS[i % BULB_COLORS.length]);
      b.style.setProperty("--d", `${-((i % 4) * 0.4)}s`); // chase pattern
      d.appendChild(b);
    }
  }

  // Stops the lights.
  function stopLights() {
    if (fx.lights) fx.lights.remove();
    fx.lights = null;
  }

  // ---- Flyers (paper airplanes, desk icons, gift boxes) ----------------------
  const spriteCache = new Map();
  // Turns pixel art into an image.
  function sprite(name, pal, P = 3) {
    const key = name + JSON.stringify(pal) + P;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const rows = SPRITES[name];
    const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
    const c = document.createElement("canvas");
    c.width = w * P; c.height = h * P;
    const x = c.getContext("2d");
    rows.forEach((r, yy) => [...r].forEach((ch, xx) => {
      const col = pal[ch] || PAL[ch];
      if (!col) return;
      x.fillStyle = col;
      x.fillRect(xx * P, yy * P, P, P);
    }));
    spriteCache.set(key, c);
    return c;
  }

  const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
  const fly = { canvas: null, raf: 0, last: 0, items: [] };

  // Creates one flying sprite.
  function newFlyer(kind, anywhere) {
    const k = FLY_KINDS[kind];
    const [name, pal] = k.look();
    const img = sprite(name, pal);
    const img2 = k.flap ? sprite(k.flap, pal) : null; // second frame (bat wings)
    const W = innerWidth, H = innerHeight;
    let x, y;
    if (anywhere) { x = Math.random() * W; y = Math.random() * H; }
    else if (!k.fromTop && (k.fromLeft || Math.random() < 0.5)) { x = -img.width; y = Math.random() * H * 0.7 - H * 0.1; }
    else { x = Math.random() * W * 0.8 - W * 0.1; y = -img.height; }
    return { kind, img, img2, x, y, vx: rnd(k.speed), vy: rnd(k.fall), p: Math.random() * 6.28,
      a: Math.random() * 6.28, spin: k.spin ? (Math.random() < 0.5 ? -1 : 1) * k.spin * (0.5 + Math.random()) : 0,
      lr: 0, loop: false };
  }

  // How many flyers an effect uses.
  function flyCount(kind) {
    return Math.max(3, Math.round(FLY_KINDS[kind].n * Math.min(1, innerWidth / 1400)));
  }

  // Animates flyers.
  function drawFlyers(dt) {
    const c = fly.canvas;
    const ctx = c.getContext("2d");
    const W = innerWidth, H = innerHeight;
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < fly.items.length; i++) {
      const f = fly.items[i];
      const k = FLY_KINDS[f.kind];
      f.p += 0.03 * dt;
      let angle = 0;
      if (f.kind === "planes") {
        if (!f.loop && Math.random() < 0.002 * dt) f.loop = true;
        if (f.loop) {
          f.lr += 0.06 * dt;
          if (f.lr >= Math.PI * 2) { f.loop = false; f.lr = 0; }
        }
        // Fly along the heading; during a loop the heading turns a full circle.
        f.x += f.vx * Math.cos(-f.lr) * dt;
        f.y += (f.vy + f.vx * Math.sin(-f.lr)) * dt;
        angle = f.loop ? -f.lr : Math.sin(f.p) * k.tilt;
      } else {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (k.spin) { f.a += f.spin * dt; angle = f.a; }
        else angle = Math.sin(f.p) * (k.tilt || 0);
      }
      const yy = f.y + (k.bob && !f.loop ? Math.sin(f.p) * k.bob : 0);
      if (f.x > W + 60 || yy > H + 60) { fly.items[i] = newFlyer(f.kind, false); continue; }
      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(yy));
      if (angle) ctx.rotate(angle);
      const im = f.img2 && Math.sin(f.p * 6) > 0 ? f.img2 : f.img;
      ctx.drawImage(im, -im.width / 2, -im.height / 2);
      ctx.restore();
    }
  }

  // Resizes the flyer layer.
  function sizeFly() {
    const c = fly.canvas;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
    if (c.width === w && c.height === h) return;
    c.width = w; c.height = h;
    c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduceMotion.matches) drawFlyers(0);
  }

  // Stops flyers.
  function stopFly() {
    cancelAnimationFrame(fly.raf);
    fly.raf = 0; fly.last = 0; fly.items = [];
    if (fly.canvas) fly.canvas.remove();
    fly.canvas = null;
  }

  // Starts/stops flyers to match the effects on.
  function syncFly(host, kinds) {
    if (!kinds.length) { stopFly(); return; }
    if (fly.canvas && !fly.canvas.isConnected) stopFly();
    if (!fly.canvas) {
      const c = document.createElement("canvas");
      c.className = "m3fx-fly";
      const view = host.querySelector("hui-view");
      if (view && view.parentNode) view.parentNode.insertBefore(c, view); else host.appendChild(c);
      fly.canvas = c;
      sizeFly();
      if (!reduceMotion.matches) {
        const frame = (t) => {
          fly.raf = requestAnimationFrame(frame);
          if (document.hidden || t - fly.last < 33) return; // about 30 frames per second
          const dt = fly.last ? Math.min(3, (t - fly.last) / 33) : 1;
          fly.last = t;
          drawFlyers(dt);
        };
        fly.raf = requestAnimationFrame(frame);
      }
    }
    const before = fly.items.length;
    fly.items = fly.items.filter((f) => kinds.includes(f.kind));
    let changed = fly.items.length !== before;
    for (const kind of kinds) {
      if (fly.items.some((f) => f.kind === kind)) continue;
      for (let i = 0; i < flyCount(kind); i++) fly.items.push(newFlyer(kind, true));
      changed = true;
    }
    if (changed && reduceMotion.matches) drawFlyers(0); // reduced motion: a still picture
  }

  // ---- Windows 95 effects: each draws on its own canvas behind the cards ----
  const rand = (a, b) => a + Math.random() * (b - a);
  const cv = { items: {}, raf: 0, last: 0 };

  // 3D Pipes drawing helper.
  function cylinder(ctx, x1, y1, x2, y2, r, h) {
    const horiz = y1 === y2;
    const g = horiz ? ctx.createLinearGradient(0, y1 - r, 0, y1 + r) : ctx.createLinearGradient(x1 - r, 0, x1 + r, 0);
    g.addColorStop(0, `hsl(${h},70%,22%)`);
    g.addColorStop(0.35, `hsl(${h},85%,72%)`);
    g.addColorStop(0.5, `hsl(${h},80%,58%)`);
    g.addColorStop(1, `hsl(${h},70%,18%)`);
    ctx.fillStyle = g;
    if (horiz) ctx.fillRect(Math.min(x1, x2), y1 - r, Math.abs(x2 - x1), 2 * r);
    else ctx.fillRect(x1 - r, Math.min(y1, y2), 2 * r, Math.abs(y2 - y1));
  }
  // 3D Pipes joint drawing helper.
  function ball(ctx, x, y, r, h) {
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r);
    g.addColorStop(0, `hsl(${h},90%,85%)`);
    g.addColorStop(0.5, `hsl(${h},80%,55%)`);
    g.addColorStop(1, `hsl(${h},70%,20%)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Moving points that bounce off the screen edges (Mystify, Curves and Colors).
  const bouncer = (W, H, sp) => ({ x: rand(0, W), y: rand(0, H), vx: rand(sp / 2, sp) * (Math.random() < 0.5 ? -1 : 1), vy: rand(sp / 2, sp) * (Math.random() < 0.5 ? -1 : 1) });
  // Mystify bounce helper.
  function bounce(p, W, H, dt) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < 0 || p.x > W) { p.vx = -p.vx; p.x = Math.max(0, Math.min(W, p.x)); }
    if (p.y < 0 || p.y > H) { p.vy = -p.vy; p.y = Math.max(0, Math.min(H, p.y)); }
  }
  // Text for the Marquee effect (time, weather).
  function marqueeText() {
    const ha = document.querySelector("home-assistant");
    const hass = ha && ha.hass;
    const parts = [new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })];
    if (hass) {
      const w = Object.keys(hass.states).find((id) => id.startsWith("weather."));
      const s = w && hass.states[w];
      if (s && s.attributes.temperature != null) {
        const cond = s.state.replace("partlycloudy", "partly cloudy").replace(/[-_]/g, " ");
        parts.push(`${cond.charAt(0).toUpperCase()}${cond.slice(1)}, ${Math.round(s.attributes.temperature)}°`);
      }
    }
    parts.push("Home Assistant");
    return parts.join("   ✦   ");
  }

  const CANVAS_FX = {
    // Tokyo: Mount Fuji, a red-and-white lattice tower, a twinkling night
    // skyline and a train on an elevated track.
    tokyo: {
      init(it) {
        const { W } = it, st = it.st;
        st.b = []; st.win = [];
        for (let x = 0; x < W;) {
          const w = 24 + Math.floor(rand(0, 4)) * 12, h = 40 + Math.floor(rand(0, 10)) * 10;
          st.b.push({ x, w, h });
          for (let wy = 8; wy < h - 6; wy += 10) for (let wx = 4; wx < w - 4; wx += 8)
            st.win.push({ x: x + wx, y: wy, on: Math.random() < 0.45 });
          x += w + 4;
        }
        st.train = rand(-0.5, 0.5); st.t = 0;
      },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        st.t += dt;
        const base = H - 34;
        // Mount Fuji
        const fx = W * 0.72, fw = 230, fh = 120;
        for (let x = -fw; x <= fw; x += 4) {
          const y = base - fh * (1 - Math.abs(x) / fw) ** 1.3;
          const yy = Math.min(y, base - fh + 8);
          ctx.fillStyle = "#6f7fb5"; ctx.fillRect(fx + x, y, 4, base - y);
          if (base - y > fh * 0.72) { ctx.fillStyle = "#ffffff"; ctx.fillRect(fx + x, y, 4, Math.max(4, (base - y) - fh * 0.72)); }
          void yy;
        }
        // Lattice tower
        const tx = W * 0.22, th = 190;
        for (let y = 0; y < th; y += 4) {
          const half = 4 + (y / th) ** 2 * 34;
          ctx.fillStyle = Math.floor(y / 20) % 2 ? "#ffffff" : "#e0442c";
          ctx.fillRect(Math.round(tx - half), base - th + y, Math.round(half * 2), 4);
          if (y % 8 === 0 && y > 20) { ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(Math.round(tx - half + 4), base - th + y, Math.max(0, Math.round(half * 2 - 8)), 2); }
        }
        ctx.fillStyle = "#e0442c"; ctx.fillRect(tx - 1, base - th - 24, 2, 24);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(tx - 14, base - th * 0.55, 28, 6);
        // Skyline with twinkling windows
        for (const b of st.b) { ctx.fillStyle = "#1e2240"; ctx.fillRect(b.x, base - b.h, b.w, b.h); }
        ctx.fillStyle = "#ffd86b";
        for (let i = 0; i < st.win.length; i++) {
          const w = st.win[i];
          if (Math.random() < 0.0015 * dt) w.on = !w.on;
          const b = st.b.find((bb) => w.x >= bb.x && w.x < bb.x + bb.w);
          if (w.on && b) ctx.fillRect(w.x, base - b.h + w.y, 4, 4);
        }
        // Elevated track and train
        ctx.fillStyle = "#3a3f5c"; ctx.fillRect(0, base, W, 34);
        ctx.fillStyle = "#8a90a8"; ctx.fillRect(0, base + 2, W, 3);
        for (let x = 10; x < W; x += 60) ctx.fillRect(x, base + 5, 6, 29);
        st.train += 0.0035 * dt;
        if (st.train > 1.4) st.train = -0.4;
        const tl = 180, trx = st.train * W;
        for (let c = 0; c < 3; c++) {
          const x = Math.round(trx - c * 62);
          ctx.fillStyle = "#f4f4f4"; ctx.fillRect(x - 58, base - 16, 58, 16);
          ctx.fillStyle = "#2d6fd0"; ctx.fillRect(x - 58, base - 7, 58, 3);
          ctx.fillStyle = "#1e2240";
          for (let wx = 6; wx < 54; wx += 10) ctx.fillRect(x - 58 + wx, base - 13, 6, 4);
        }
        void tl;
      },
    },
    // Yosemite: Half Dome, a cliff with a waterfall, drifting clouds, a pine
    // forest, giant redwoods in front and a bear wandering the meadow.
    yosemite: {
      init(it) {
        const { W } = it, st = it.st;
        st.t = 0;
        st.clouds = Array.from({ length: Math.max(3, Math.round(W / 380)) }, (_, i) =>
          ({ x: (i + rand(0, 0.7)) * W / Math.max(3, Math.round(W / 380)), y: rand(250, 300), s: rand(0.7, 1.2), v: rand(0.12, 0.25) }));
        st.bear = { x: W * rand(0.35, 0.6), dir: 1 };
        st.pines = [];
        for (let x = 0; x < W; x += rand(10, 18)) st.pines.push([x, rand(18, 34)]);
      },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        st.t += dt;
        const g = H - 34;
        // Half Dome: a rounded back and a sheer, shaded face
        const hx = W * 0.62;
        const rock = ctx.createLinearGradient(0, g - 210, 0, g);
        rock.addColorStop(0, "#c2c1b8"); rock.addColorStop(1, "#7e7d76");
        ctx.fillStyle = rock;
        ctx.beginPath(); ctx.moveTo(hx - 190, g);
        ctx.quadraticCurveTo(hx - 170, g - 215, hx + 6, g - 208);
        ctx.lineTo(hx + 26, g - 198); ctx.lineTo(hx + 30, g - 128); ctx.lineTo(hx + 62, g - 70); ctx.lineTo(hx + 140, g);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#67665f";
        ctx.beginPath(); ctx.moveTo(hx + 6, g - 208); ctx.lineTo(hx + 26, g - 198); ctx.lineTo(hx + 30, g - 128); ctx.lineTo(hx + 12, g - 140); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(60,60,55,0.35)"; ctx.lineWidth = 1; ctx.beginPath();
        for (let x = hx - 120; x < hx; x += 18) { ctx.moveTo(x, g - 150 + (hx - x) * 0.3); ctx.lineTo(x + 6, g - 20); }
        ctx.stroke();
        // Cliff with a waterfall
        const cx0 = W * 0.04, cx1 = W * 0.3, ct = g - 230;
        ctx.fillStyle = "#8c8a80";
        ctx.beginPath(); ctx.moveTo(cx0, g); ctx.lineTo(cx0, ct + 30); ctx.lineTo(cx0 + 40, ct + 8); ctx.lineTo(W * 0.17, ct);
        ctx.lineTo(W * 0.24, ct + 14); ctx.lineTo(cx1, ct + 40); ctx.lineTo(cx1 + 20, g); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#77756c"; ctx.fillRect(W * 0.2 - 10, ct + 6, 26, g - ct - 6);
        const wx = W * 0.2;
        for (let y = ct + 6; y < g - 30; y += 4) {
          const ph = ((y + st.t * 5) % 16) / 16;
          ctx.fillStyle = ph < 0.5 ? "rgba(255,255,255,0.92)" : "rgba(205,225,245,0.85)";
          ctx.fillRect(wx - 3 + Math.sin(y * 0.2) * 1.5, y, 8, 4);
        }
        for (let i = 0; i < 5; i++) {
          const r = 10 + i * 5 + Math.sin(st.t * 0.08 + i) * 3;
          ctx.fillStyle = "rgba(240,246,255,0.28)"; ctx.beginPath(); ctx.arc(wx + 1 + (i - 2) * 6, g - 30, r, 0, 6.283); ctx.fill();
        }
        // Clouds drifting past the cliffs
        for (const c of st.clouds) {
          c.x += c.v * dt; if (c.x - 120 * c.s > W) c.x = -120 * c.s;
          const cy = g - c.y * 0.9;
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          for (const [dx, dy, r] of [[-50, 4, 20], [-22, -8, 28], [10, -12, 32], [42, -2, 24], [66, 6, 16]]) {
            ctx.beginPath(); ctx.arc(c.x + dx * c.s, cy + dy * c.s, r * c.s, 0, 6.283); ctx.fill();
          }
          ctx.fillRect(c.x - 66 * c.s, cy + 4 * c.s, 148 * c.s, 14 * c.s);
        }
        // Pine forest on the valley floor
        ctx.fillStyle = "#2f5a2a";
        for (const [x, h] of st.pines) { ctx.beginPath(); ctx.moveTo(x - h * 0.3, g); ctx.lineTo(x, g - h); ctx.lineTo(x + h * 0.3, g); ctx.closePath(); ctx.fill(); }
        // Meadow
        ctx.fillStyle = "#6b8f3a"; ctx.fillRect(0, g, W, H - g);
        ctx.fillStyle = "#83a84a";
        for (let x = 3; x < W; x += 9) ctx.fillRect(x, g + 4 + (x % 5) * 4, 2, 4);
        // Bear wandering the meadow
        const b = st.bear;
        b.x += 0.35 * b.dir * dt;
        if (b.x > W * 0.78) b.dir = -1; else if (b.x < W * 0.34) b.dir = 1;
        const img = sprite(Math.floor(st.t / 14) % 2 ? "bearA" : "bearB", {}, 4);
        ctx.save(); ctx.translate(Math.round(b.x), g - img.height + 8);
        if (b.dir < 0) { ctx.scale(-1, 1); ctx.drawImage(img, -img.width, 0); } else ctx.drawImage(img, 0, 0);
        ctx.restore();
        // Giant redwoods at both edges
        for (const [x, h] of [[W * 0.015, 300], [W * 0.07, 250], [W * 0.93, 280], [W * 0.985, 320]]) {
          ctx.fillStyle = "#8b3a1e"; ctx.fillRect(x - 9, H - h, 18, h);
          ctx.fillStyle = "#6e2c15"; ctx.fillRect(x + 4, H - h, 5, h);
          ctx.fillStyle = "#24461f";
          for (let y = H - h; y < H - h * 0.45; y += 22) {
            const w = 22 + (y - (H - h)) * 0.12;
            ctx.beginPath(); ctx.ellipse(x - w * 0.4, y + 6, w * 0.7, 10, -0.2, 0, 6.283); ctx.fill();
            ctx.beginPath(); ctx.ellipse(x + w * 0.4, y + 14, w * 0.7, 10, 0.2, 0, 6.283); ctx.fill();
          }
        }
      },
    },
    // Digital Rain: green code pouring over a wireframe city with a grid floor.
    digitalrain: {
      init(it) {
        const { W, H } = it, st = it.st;
        const GL = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜ0123456789Z:.=*+<>|";
        st.gl = () => GL[(Math.random() * GL.length) | 0];
        st.cols = [];
        for (let x = 0; x < W; x += 16) st.cols.push({ x, y: rand(-H, 0), v: rand(2, 5), g: Array.from({ length: 14 }, st.gl) });
        st.tw = [];
        for (let x = 0; x < W;) { const w = 40 + Math.floor(rand(0, 4)) * 14, h = 70 + Math.floor(rand(0, 12)) * 12; st.tw.push({ x, w, h }); x += w + Math.floor(rand(6, 20)); }
        st.ph = 0;
      },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        const floor = H - 40;
        // Wireframe towers
        ctx.lineWidth = 1;
        for (const t of st.tw) {
          ctx.fillStyle = "rgba(0,20,8,0.85)"; ctx.fillRect(t.x, floor - t.h, t.w, t.h);
          ctx.strokeStyle = "#0f7a2e"; ctx.strokeRect(t.x + 0.5, floor - t.h + 0.5, t.w - 1, t.h - 1);
          ctx.fillStyle = "#00c838";
          for (let y = floor - t.h + 8; y < floor - 6; y += 12) for (let x = t.x + 6; x < t.x + t.w - 6; x += 10) if ((x * 7 + y * 3) % 5 === 0) ctx.fillRect(x, y, 3, 2);
        }
        // Grid floor
        ctx.fillStyle = "#000a03"; ctx.fillRect(0, floor, W, H - floor);
        ctx.strokeStyle = "#0f7a2e"; ctx.beginPath();
        st.ph = (st.ph + 0.01 * dt) % 1;
        for (let k = 0; k < 6; k++) { const y = floor + (H - floor) * ((k + st.ph) / 6) ** 2; ctx.moveTo(0, y); ctx.lineTo(W, y); }
        for (let x = -W; x < 2 * W; x += 60) { ctx.moveTo(W / 2 + (x - W / 2) * 0.35, floor); ctx.lineTo(x, H); }
        ctx.stroke();
        // Code rain, stronger toward the bottom of the screen
        ctx.font = "14px 'Share Tech Mono', 'MS Gothic', monospace"; ctx.textBaseline = "top";
        for (const c of st.cols) {
          c.y += c.v * dt;
          if (c.y - 14 * 16 > H) { c.y = rand(-200, 0); c.v = rand(2, 5); }
          if (Math.random() < 0.1 * dt) c.g[(Math.random() * c.g.length) | 0] = st.gl();
          for (let i = 0; i < c.g.length; i++) {
            const y = c.y - i * 16;
            if (y < -16 || y > H) continue;
            const depth = Math.max(0.4, Math.min(1, 0.25 + y / H));
            ctx.globalAlpha = depth * (1 - i / c.g.length);
            ctx.fillStyle = i === 0 ? "#c8ffd4" : "#00ff41";
            ctx.fillText(c.g[i], c.x, y);
          }
        }
        ctx.globalAlpha = 1;
      },
    },
    // Hi-Fi Stereo: speakers, a turntable, a receiver with an amber dial and VU
    // meters, a cassette deck with spinning reels and a bouncing equalizer.
    stereo: {
      init(it) { it.st.t = 0; it.st.lv = [0.3, 0.3]; it.st.eq = Array(12).fill(0.2); it.st.dial = 0.4; },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        st.t += dt;
        const beat = Math.max(0, Math.sin(st.t * 0.42)) ** 6;
        for (let c = 0; c < 2; c++) {
          const target = Math.min(1, 0.32 + 0.22 * Math.sin(st.t * (0.05 + c * 0.013)) + 0.45 * beat + rand(-0.08, 0.12));
          st.lv[c] += (target - st.lv[c]) * Math.min(1, 0.3 * dt);
        }
        st.eq = st.eq.map((v, i) => { const t = Math.min(1, Math.max(0.05, 0.25 + 0.35 * Math.sin(st.t * 0.07 + i * 0.7) + beat * (0.6 - i * 0.03) + rand(-0.1, 0.1))); return v + (t - v) * Math.min(1, 0.4 * dt); });
        st.dial = 0.5 + 0.35 * Math.sin(st.t * 0.004);
        const cx = W / 2, shelf = H - 12;
        // Shelf
        ctx.fillStyle = "#5a3418"; ctx.fillRect(0, shelf, W, 12);
        ctx.fillStyle = "#7a4a24"; ctx.fillRect(0, shelf, W, 3);
        // Speakers
        for (const [sx, lv] of [[cx - 330, st.lv[0]], [cx + 210, st.lv[1]]]) {
          const sy = shelf - 220;
          ctx.fillStyle = "#6b3e1f"; ctx.fillRect(sx, sy, 120, 220);
          ctx.fillStyle = "#8a5530"; ctx.fillRect(sx, sy, 120, 4); ctx.fillRect(sx, sy, 4, 220);
          ctx.fillStyle = "#2a2018"; ctx.fillRect(sx + 10, sy + 10, 100, 200);
          for (const [yy, r0] of [[sy + 40, 14], [sy + 128, 42]]) {
            const r = r0 + (r0 > 20 ? lv * 4 : lv * 1.5);
            const gr = ctx.createRadialGradient(sx + 60, yy, 2, sx + 60, yy, r);
            gr.addColorStop(0, "#5a5a5a"); gr.addColorStop(0.35, "#1c1c1c"); gr.addColorStop(0.9, "#333333"); gr.addColorStop(1, "#777777");
            ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx + 60, yy, r, 0, 6.283); ctx.fill();
          }
          ctx.fillStyle = "#3a2a1c"; ctx.fillRect(sx + 50, sy + 192, 20, 6);
        }
        // Rack
        const rx = cx - 170, rw = 340;
        // Cassette deck (bottom)
        let y = shelf - 56;
        const face = (yy, h) => {
          const fg = ctx.createLinearGradient(0, yy, 0, yy + h);
          fg.addColorStop(0, "#e6e0cf"); fg.addColorStop(1, "#bdb5a0");
          ctx.fillStyle = fg; ctx.fillRect(rx, yy, rw, h);
          ctx.fillStyle = "#2a2620"; ctx.fillRect(rx, yy + h - 2, rw, 2);
          ctx.fillStyle = "#fffaf0"; ctx.fillRect(rx, yy, rw, 1);
        };
        face(y, 56);
        ctx.fillStyle = "#1e1c18"; ctx.fillRect(rx + 14, y + 8, 120, 40);
        for (const ox of [rx + 46, rx + 102]) {
          ctx.save(); ctx.translate(ox, y + 28); ctx.rotate(st.t * 0.12);
          ctx.fillStyle = "#d9d2c0"; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 6.283); ctx.fill();
          ctx.fillStyle = "#1e1c18"; for (let k = 0; k < 6; k++) { ctx.rotate(Math.PI / 3); ctx.fillRect(-1.5, 3, 3, 7); }
          ctx.restore();
        }
        // Equalizer
        const ex = rx + 150, ew = 130;
        ctx.fillStyle = "#0e0d0b"; ctx.fillRect(ex, y + 8, ew, 40);
        st.eq.forEach((v, i) => {
          const segs = Math.round(v * 8);
          for (let s = 0; s < segs; s++) {
            ctx.fillStyle = s > 6 ? "#ff4a3a" : s > 4 ? "#ffb000" : "#3dd35a";
            ctx.fillRect(ex + 4 + i * 10.4, y + 44 - s * 4.6, 8, 3);
          }
        });
        ctx.fillStyle = "#3a3630";
        for (let k = 0; k < 4; k++) ctx.fillRect(rx + 292 + (k % 2) * 18, y + 12 + Math.floor(k / 2) * 18, 12, 10);
        // Receiver (middle)
        y -= 78; face(y, 78);
        ctx.fillStyle = "#170f04"; ctx.fillRect(rx + 12, y + 10, 196, 30);
        ctx.shadowColor = "#ffb347"; ctx.shadowBlur = 12;
        ctx.fillStyle = "#3a2508"; ctx.fillRect(rx + 14, y + 12, 192, 26);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffcf7a";
        for (let k = 0; k <= 16; k++) ctx.fillRect(rx + 20 + k * 11, y + 14, 1, k % 4 ? 4 : 7);
        ctx.font = "7px 'RetroBoot Small', Geneva, sans-serif"; ctx.textBaseline = "top";
        ["88", "92", "96", "100", "104", "108"].forEach((f, k) => ctx.fillText(f, rx + 18 + k * 35, y + 26));
        ctx.fillStyle = "#ff4a2a"; ctx.fillRect(rx + 20 + st.dial * 176, y + 12, 2, 26);
        for (let c = 0; c < 2; c++) {
          const mx = rx + 14 + c * 54, my = y + 46;
          ctx.fillStyle = "#ffcf7a"; ctx.shadowColor = "#ffb347"; ctx.shadowBlur = 8; ctx.fillRect(mx, my, 48, 26); ctx.shadowBlur = 0;
          ctx.strokeStyle = "#5a3a10"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(mx + 24, my + 30, 22, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
          ctx.fillStyle = "#d0201c"; ctx.fillRect(mx + 36, my + 6, 8, 2);
          const a = Math.PI * (1.2 + 0.6 * st.lv[c]);
          ctx.strokeStyle = "#1a1a1a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(mx + 24, my + 26); ctx.lineTo(mx + 24 + Math.cos(a) * 20, my + 30 + Math.sin(a) * 20); ctx.stroke();
        }
        for (const [kx, r] of [[rx + 250, 22], [rx + 306, 14], [rx + 140, 8], [rx + 166, 8], [rx + 192, 8]]) {
          const ky = r > 10 ? y + 40 : y + 60;
          const kg = ctx.createRadialGradient(kx - r * 0.3, ky - r * 0.3, 1, kx, ky, r);
          kg.addColorStop(0, "#ffffff"); kg.addColorStop(0.5, "#c9c3b2"); kg.addColorStop(1, "#7d7766");
          ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(kx, ky, r, 0, 6.283); ctx.fill();
          ctx.strokeStyle = "#5a5446"; ctx.lineWidth = 1; ctx.stroke();
        }
        for (let k = 0; k < 4; k++) {
          const on = Math.floor(st.t / 30 + k) % 4 === 0 || k === 0;
          ctx.fillStyle = on ? "#5ab8ff" : "#2a3a48"; ctx.shadowColor = "#5ab8ff"; ctx.shadowBlur = on ? 6 : 0;
          ctx.fillRect(rx + 226 + k * 12, y + 8, 6, 3);
        }
        ctx.shadowBlur = 0;
        // Turntable (top)
        y -= 34;
        ctx.fillStyle = "#6b3e1f"; ctx.fillRect(rx + 10, y, rw - 20, 34);
        ctx.fillStyle = "#8a5530"; ctx.fillRect(rx + 10, y, rw - 20, 3);
        const px = rx + 120, py = y - 2;
        ctx.fillStyle = "#9a9a9a"; ctx.beginPath(); ctx.ellipse(px, py + 3, 86, 15, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#111111"; ctx.beginPath(); ctx.ellipse(px, py, 82, 13, 0, 0, 6.283); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2;
        const a0 = st.t * 0.09;
        ctx.beginPath(); ctx.ellipse(px, py, 60, 9.5, 0, a0, a0 + 0.7); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(px, py, 60, 9.5, 0, a0 + Math.PI, a0 + Math.PI + 0.7); ctx.stroke();
        ctx.fillStyle = "#d0201c"; ctx.beginPath(); ctx.ellipse(px, py, 22, 4, 0, 0, 6.283); ctx.fill();
        ctx.strokeStyle = "#cfcfcf"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(rx + 270, y - 6); ctx.lineTo(px + 50, py - 2); ctx.stroke();
        ctx.fillStyle = "#cfcfcf"; ctx.beginPath(); ctx.arc(rx + 270, y - 6, 7, 0, 6.283); ctx.fill();
      },
    },
    // Silicon Valley: rolling foothills, glass offices, a data center with
    // blinking racks, a radio mast, a self-driving car and a glowing circuit board.
    siliconvalley: {
      init(it) {
        const { W, H } = it, st = it.st;
        st.t = 0; st.car = rand(0, 1);
        st.b = [];
        for (let x = 20; x < W;) {
          const w = 70 + Math.floor(rand(0, 5)) * 14, h = 60 + Math.floor(rand(0, 8)) * 12;
          st.b.push({ x, w, h, dc: Math.random() < 0.2, lit: Array.from({ length: 40 }, () => Math.random() < 0.35) });
          x += w + Math.floor(rand(16, 50));
        }
        const top = H - 30;
        st.traces = [];
        for (let i = 0; i < Math.max(5, Math.round(W / 160)); i++) {
          let x = rand(0, W), y = top + 6 + Math.floor(rand(0, 4)) * 6;
          const pts = [[x, y]];
          for (let k = 0; k < 4; k++) { x += rand(40, 140) * (Math.random() < 0.5 ? -1 : 1); pts.push([x, y]); y = top + 6 + Math.floor(rand(0, 4)) * 6; pts.push([x, y]); }
          st.traces.push({ pts, p: rand(0, 1), v: rand(0.004, 0.01) });
        }
      },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        st.t += dt;
        const road = H - 50, pcb = H - 30;
        // Foothills
        ctx.fillStyle = "#7f9b6e"; ctx.beginPath(); ctx.moveTo(0, road);
        for (let x = 0; x <= W; x += 20) ctx.lineTo(x, road - 120 - 30 * Math.sin(x * 0.006) - 14 * Math.sin(x * 0.019));
        ctx.lineTo(W, road); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#94ad80"; ctx.beginPath(); ctx.moveTo(0, road);
        for (let x = 0; x <= W; x += 20) ctx.lineTo(x, road - 70 - 20 * Math.sin(x * 0.009 + 1));
        ctx.lineTo(W, road); ctx.closePath(); ctx.fill();
        // Radio mast with a blinking light
        const mx = W * 0.82;
        ctx.strokeStyle = "#8a8f99"; ctx.lineWidth = 1; ctx.beginPath();
        ctx.moveTo(mx - 8, road); ctx.lineTo(mx, road - 190); ctx.lineTo(mx + 8, road);
        for (let y = road - 180; y < road; y += 14) { const w = (road - y) / 190 * 8; ctx.moveTo(mx - w, y); ctx.lineTo(mx + w, y + 14); }
        ctx.stroke();
        ctx.fillStyle = Math.floor(st.t / 30) % 2 ? "#ff2a2a" : "#5a1010"; ctx.fillRect(mx - 2, road - 194, 4, 4);
        // Glass offices and data centers
        for (const b of st.b) {
          const top = road - b.h;
          if (b.dc) {
            ctx.fillStyle = "#d9dde3"; ctx.fillRect(b.x, top + b.h * 0.4, b.w, b.h * 0.6);
            ctx.fillStyle = "#2a2f38";
            for (let x = b.x + 6; x < b.x + b.w - 8; x += 12) {
              ctx.fillRect(x, top + b.h * 0.4 + 6, 8, b.h * 0.6 - 12);
              for (let y = top + b.h * 0.4 + 9; y < road - 8; y += 5) {
                if (Math.random() < 0.02 * dt) continue;
                ctx.fillStyle = ((x + y + Math.floor(st.t / 6)) % 7 === 0) ? "#ffb000" : ((x * y) % 3 ? "#3dd35a" : "#5ab8ff");
                ctx.fillRect(x + 2, y, 2, 2);
                ctx.fillStyle = "#2a2f38";
              }
            }
            continue;
          }
          const gg = ctx.createLinearGradient(b.x, top, b.x + b.w, road);
          gg.addColorStop(0, "#5f95c8"); gg.addColorStop(1, "#2f5d8a");
          ctx.fillStyle = gg; ctx.fillRect(b.x, top, b.w, b.h);
          const sh = ((st.t * 0.4 + b.x) % (b.w + 80)) - 40;
          ctx.fillStyle = "rgba(255,255,255,0.18)";
          ctx.beginPath(); ctx.moveTo(b.x + sh, top); ctx.lineTo(b.x + sh + 24, top); ctx.lineTo(b.x + sh - 10, road); ctx.lineTo(b.x + sh - 34, road); ctx.closePath();
          ctx.save(); ctx.beginPath(); ctx.rect(b.x, top, b.w, b.h); ctx.clip();
          ctx.beginPath(); ctx.moveTo(b.x + sh, top); ctx.lineTo(b.x + sh + 24, top); ctx.lineTo(b.x + sh - 10, road); ctx.lineTo(b.x + sh - 34, road); ctx.closePath(); ctx.fill();
          ctx.restore();
          ctx.fillStyle = "rgba(20,40,70,0.55)";
          for (let y = top + 10; y < road; y += 12) ctx.fillRect(b.x, y, b.w, 1);
          for (let x = b.x + 14; x < b.x + b.w; x += 14) ctx.fillRect(x, top, 1, b.h);
          let k = 0;
          for (let y = top + 3; y < road - 6; y += 12) for (let x = b.x + 4; x < b.x + b.w - 8; x += 14) { if (b.lit[k++ % 40]) { ctx.fillStyle = "#ffe9a8"; ctx.fillRect(x, y, 8, 6); } }
          ctx.fillStyle = "#c9d6e3"; ctx.fillRect(b.x - 2, top - 3, b.w + 4, 3);
        }
        // Road and a self-driving car
        ctx.fillStyle = "#3a3d44"; ctx.fillRect(0, road, W, pcb - road);
        ctx.fillStyle = "#e8e8e8";
        for (let x = (-st.t * 0) % 40; x < W; x += 40) ctx.fillRect(x, road + 9, 18, 2);
        st.car += 0.0016 * dt; if (st.car > 1.1) st.car = -0.1;
        const vx = Math.round(st.car * W), vy = road + 1;
        ctx.fillStyle = "#f4f6f8"; ctx.beginPath(); ctx.moveTo(vx - 26, vy + 14); ctx.lineTo(vx - 24, vy + 4); ctx.quadraticCurveTo(vx - 6, vy - 6, vx + 18, vy + 3); ctx.lineTo(vx + 26, vy + 8); ctx.lineTo(vx + 26, vy + 14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#26303c"; ctx.fillRect(vx - 16, vy, 26, 5);
        ctx.fillStyle = "#1b1b1b"; ctx.beginPath(); ctx.arc(vx - 15, vy + 15, 4, 0, 6.283); ctx.arc(vx + 16, vy + 15, 4, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#26303c"; ctx.fillRect(vx - 4, vy - 7, 8, 4);
        ctx.fillStyle = Math.floor(st.t / 4) % 2 ? "#5ab8ff" : "#2a6aa8"; ctx.fillRect(vx - 2, vy - 9, 4, 2);
        ctx.fillStyle = "#fff3b0"; ctx.fillRect(vx + 24, vy + 8, 2, 3);
        // Circuit board with light pulses running along the traces
        ctx.fillStyle = "#0f5132"; ctx.fillRect(0, pcb, W, H - pcb);
        ctx.strokeStyle = "#c08a3a"; ctx.lineWidth = 2; ctx.beginPath();
        for (const tr of st.traces) { ctx.moveTo(tr.pts[0][0], tr.pts[0][1]); for (const [x, y] of tr.pts) ctx.lineTo(x, y); }
        ctx.stroke();
        ctx.fillStyle = "#d9a24a";
        for (const tr of st.traces) for (const [x, y] of [tr.pts[0], tr.pts[tr.pts.length - 1]]) { ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.283); ctx.fill(); }
        for (const tr of st.traces) {
          tr.p = (tr.p + tr.v * dt) % 1;
          const segs = []; let total = 0;
          for (let i = 1; i < tr.pts.length; i++) { const l = Math.hypot(tr.pts[i][0] - tr.pts[i - 1][0], tr.pts[i][1] - tr.pts[i - 1][1]); segs.push(l); total += l; }
          let d = tr.p * total, i = 0;
          while (i < segs.length - 1 && d > segs[i]) { d -= segs[i]; i++; }
          const [x0, y0] = tr.pts[i], [x1, y1] = tr.pts[i + 1], f = segs[i] ? d / segs[i] : 0;
          ctx.fillStyle = "#7cffb0"; ctx.shadowColor = "#7cffb0"; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, 2.5, 0, 6.283); ctx.fill();
          ctx.shadowBlur = 0;
        }
      },
    },
    // San Francisco: the Golden Gate Bridge over the bay with the Marin hills,
    // drifting fog, and a cable car on the street in front.
    sanfrancisco: {
      init(it) {
        const { W } = it, st = it.st;
        st.car = rand(0, 1); st.dir = 1;
        st.fog = Array.from({ length: Math.max(4, Math.round(W / 280)) }, (_, i) =>
          ({ x: (i + rand(0, 0.8)) * W / Math.max(4, Math.round(W / 280)), y: rand(-150, -60), rx: rand(90, 170), ry: rand(18, 32), v: rand(0.15, 0.35) }));
      },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        const street = H - 26, water = street - 34, deck = water - 26;
        const ORANGE = "#c0362c", DARK = "#8e2219";
        // Marin hills behind the right end
        ctx.fillStyle = "#4f6b4a";
        ctx.beginPath(); ctx.moveTo(W * 0.55, water);
        ctx.quadraticCurveTo(W * 0.7, water - 70, W * 0.82, water - 50);
        ctx.quadraticCurveTo(W * 0.92, water - 95, W + 10, water - 60);
        ctx.lineTo(W + 10, water); ctx.closePath(); ctx.fill();
        // Bay
        ctx.fillStyle = "#3a6d9a"; ctx.fillRect(0, water, W, street - water);
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        for (let x = (st.car * 400) % 40; x < W; x += 40) ctx.fillRect(x, water + 8 + (x % 3) * 7, 14, 2);
        // Bridge geometry
        const ax = W * 0.04, bx = W * 0.96, t1 = W * 0.3, t2 = W * 0.7, th = 150, top = deck - th;
        const mid = 2 * (deck - 8) - (top + 6); // control point so the main span dips to just above the deck
        const spans = [[ax, deck, t1, top + 6, (deck + top + 6) / 2 + 22], [t1, top + 6, t2, top + 6, mid], [t2, top + 6, bx, deck, (deck + top + 6) / 2 + 22]];
        // Suspenders
        ctx.strokeStyle = ORANGE; ctx.lineWidth = 1; ctx.beginPath();
        const yOn = (x) => {
          const [x0, y0, x1, y1, cy] = spans[x < t1 ? 0 : x < t2 ? 1 : 2], t = (x - x0) / (x1 - x0);
          return (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
        };
        for (let x = ax + 8; x < bx; x += 8) { const y = yOn(x); if (deck - y > 3) { ctx.moveTo(x, y); ctx.lineTo(x, deck); } }
        ctx.stroke();
        // Main cables
        ctx.lineWidth = 2.5; ctx.beginPath();
        for (const [x0, y0, x1, y1, cy] of spans) { ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, cy, x1, y1); }
        ctx.stroke();
        // Towers
        for (const tx of [t1, t2]) {
          for (const lx of [-9, 5]) {
            ctx.fillStyle = ORANGE; ctx.fillRect(tx + lx, top, 5, water - top);
            ctx.fillStyle = DARK; ctx.fillRect(tx + lx + 3, top, 2, water - top);
          }
          ctx.fillStyle = ORANGE;
          for (const py of [0, 0.28, 0.52, 0.74]) ctx.fillRect(tx - 9, top + py * th, 19, py ? 4 : 8);
          ctx.fillStyle = DARK; ctx.fillRect(tx - 12, water - 6, 25, 6);
        }
        // Deck with truss
        ctx.fillStyle = ORANGE; ctx.fillRect(ax, deck, bx - ax, 5);
        ctx.strokeStyle = DARK; ctx.lineWidth = 1; ctx.beginPath();
        for (let x = ax; x < bx - 6; x += 6) { ctx.moveTo(x, deck + 5); ctx.lineTo(x + 6, deck + 9); ctx.moveTo(x + 6, deck + 5); ctx.lineTo(x, deck + 9); }
        ctx.stroke();
        ctx.fillStyle = DARK; ctx.fillRect(ax, deck + 9, bx - ax, 1);
        // Fog drifting through
        for (const f of st.fog) {
          f.x += f.v * dt; if (f.x - f.rx > W) f.x = -f.rx;
          ctx.fillStyle = "rgba(240,244,248,0.45)";
          ctx.beginPath(); ctx.ellipse(f.x, deck + f.y * 0.5, f.rx, f.ry, 0, 0, 6.283); ctx.fill();
          ctx.beginPath(); ctx.ellipse(f.x + f.rx * 0.5, deck + f.y * 0.5 - f.ry * 0.5, f.rx * 0.6, f.ry * 0.8, 0, 0, 6.283); ctx.fill();
        }
        // Street with cable car slot and rails
        ctx.fillStyle = "#5a5a62"; ctx.fillRect(0, street, W, H - street);
        ctx.fillStyle = "#3a3a40"; ctx.fillRect(0, street + 14, W, 2);
        ctx.fillStyle = "#9a9aa4"; ctx.fillRect(0, street + 10, W, 1); ctx.fillRect(0, street + 19, W, 1);
        // Cable car
        st.car += 0.0012 * dt * st.dir;
        if (st.car > 1.08) { st.car = 1.08; st.dir = -1; } else if (st.car < -0.08) { st.car = -0.08; st.dir = 1; }
        const cx = Math.round(st.car * W), cy = street + 12;
        const L = 76, B = cy - 4;
        ctx.fillStyle = "#3b2a20"; ctx.fillRect(cx - L / 2 - 4, B - 40, L + 8, 4);
        ctx.fillStyle = "#f3e6c4"; ctx.fillRect(cx - L / 2, B - 36, L, 16);
        ctx.fillStyle = "#7fb7d8";
        for (let wx = cx - L / 2 + 14; wx < cx + L / 2 - 18; wx += 10) ctx.fillRect(wx, B - 33, 7, 9);
        ctx.fillStyle = "#3b2a20";
        for (const ex of [cx - L / 2, cx + L / 2 - 12]) for (let px = 0; px < 12; px += 4) ctx.fillRect(ex + px, B - 36, 1, 16);
        ctx.fillStyle = "#b3241c"; ctx.fillRect(cx - L / 2, B - 20, L, 14);
        ctx.fillStyle = "#f0b400"; ctx.fillRect(cx - L / 2, B - 20, L, 2); ctx.fillRect(cx - 12, B - 15, 24, 4);
        ctx.fillStyle = "#1e1e22"; ctx.fillRect(cx - L / 2 + 2, B - 6, L - 4, 3);
        for (const wx of [cx - L / 2 + 10, cx - L / 2 + 22, cx + L / 2 - 22, cx + L / 2 - 10]) ctx.fillRect(wx - 4, B - 3, 8, 6);
      },
    },
    // Synthwave: a striped setting sun, purple mountains and a neon grid
    // scrolling toward you.
    synthwave: {
      init(it) {
        const { W } = it, st = it.st;
        st.ph = 0; st.mt = [];
        for (let x = 0; x <= W + 40; x += 40) st.mt.push(rand(0.2, 1));
      },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        const hb = Math.min(200, H * 0.34), y0 = H - hb;
        // Sun
        const R = 80, cx = W / 2;
        const g = ctx.createLinearGradient(0, y0 - R, 0, y0);
        g.addColorStop(0, "#ffe14d"); g.addColorStop(0.55, "#ff8a3a"); g.addColorStop(1, "#ff3fb4");
        ctx.fillStyle = g;
        for (let y = -R; y < 0; y += 2) {
          const gap = y > -R * 0.55 && Math.floor((y + R) / 2) % (y > -R * 0.25 ? 3 : 5) === 0;
          if (gap) continue;
          const half = Math.sqrt(R * R - y * y);
          ctx.fillRect(cx - half, y0 + y, half * 2, 2);
        }
        // Mountains
        ctx.fillStyle = "#2b0f54"; ctx.strokeStyle = "#ff3fb4"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, y0);
        st.mt.forEach((m, i) => { const x = i * 40; if (Math.abs(x - cx) > R + 20) ctx.lineTo(x, y0 - m * 46); else ctx.lineTo(x, y0 - 4); });
        ctx.lineTo(W, y0); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Ground and grid
        ctx.fillStyle = "#14002e"; ctx.fillRect(0, y0, W, hb);
        st.ph = (st.ph + 0.012 * dt) % 1;
        ctx.strokeStyle = "#ff3fb4"; ctx.lineWidth = 2; ctx.shadowColor = "#ff3fb4"; ctx.shadowBlur = 6;
        ctx.beginPath();
        for (let k = 0; k < 12; k++) { const tt = (k + st.ph) / 12, y = y0 + hb * tt * tt; ctx.moveTo(0, y); ctx.lineTo(W, y); }
        for (let j = -24; j <= 24; j++) { ctx.moveTo(cx + j * 8, y0); ctx.lineTo(cx + j * 110, H); }
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#19e6f0"; ctx.fillRect(0, y0 - 1, W, 2);
      },
    },
    // Neon Noir: rain over a dark city of towers with flickering neon signs and
    // sweeping searchlights.
    neonnoir: {
      init(it) {
        const { W, H } = it, st = it.st;
        st.t = 0; st.tw = []; st.rain = [];
        for (let x = -10; x < W;) {
          const w = 30 + Math.floor(rand(0, 5)) * 10, h = 90 + Math.floor(rand(0, 18)) * 10;
          const signs = [];
          if (Math.random() < 0.6) signs.push({ x: Math.floor(rand(4, w - 14)), y: Math.floor(rand(16, h * 0.6)), w: 8, h: 20 + Math.floor(rand(0, 3)) * 10, c: pick(["#ff3fb4", "#19e6f0", "#ffb000", "#8b5cf6"]), on: true });
          st.tw.push({ x, w, h, signs, lit: Array.from({ length: 12 }, () => [rand(4, w - 6), rand(8, h - 8)]) });
          x += w + Math.floor(rand(2, 12));
        }
        const n = Math.round(W * H / 7000);
        for (let i = 0; i < n; i++) st.rain.push({ x: rand(0, W), y: rand(0, H), v: rand(10, 16), l: rand(10, 22) });
      },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        st.t += dt;
        // Searchlights
        for (const [bx, sp, ph] of [[W * 0.3, 0.012, 0], [W * 0.75, 0.009, 2]]) {
          const a = -Math.PI / 2 + Math.sin(st.t * sp + ph) * 0.5, L = H * 0.9;
          ctx.fillStyle = "rgba(220,235,255,0.10)";
          ctx.beginPath(); ctx.moveTo(bx, H);
          ctx.lineTo(bx + Math.cos(a - 0.07) * L, H + Math.sin(a - 0.07) * L);
          ctx.lineTo(bx + Math.cos(a + 0.07) * L, H + Math.sin(a + 0.07) * L);
          ctx.closePath(); ctx.fill();
        }
        // Towers
        for (const tw of st.tw) {
          const top = H - tw.h;
          ctx.fillStyle = "#0b0e1a"; ctx.fillRect(tw.x, top, tw.w, tw.h);
          ctx.fillStyle = "#c9a14a";
          for (const [lx, ly] of tw.lit) ctx.fillRect(Math.round(lx), Math.round(top + ly), 2, 2);
          for (const s of tw.signs) {
            if (Math.random() < 0.01 * dt) s.on = !s.on || Math.random() < 0.6;
            if (!s.on) continue;
            ctx.shadowColor = s.c; ctx.shadowBlur = 10; ctx.fillStyle = s.c;
            ctx.fillRect(tw.x + s.x, top + s.y, s.w, s.h);
            ctx.shadowBlur = 0; ctx.fillStyle = "#0b0e1a";
            for (let yy = 4; yy < s.h - 4; yy += 6) ctx.fillRect(tw.x + s.x + 2, top + s.y + yy, s.w - 4, 2);
          }
          ctx.fillStyle = "#ff2a2a";
          if (Math.floor(st.t / 20) % 2) ctx.fillRect(tw.x + tw.w / 2 - 1, top - 3, 2, 3);
        }
        // Rain
        ctx.strokeStyle = "rgba(170,200,255,0.45)"; ctx.lineWidth = 1;
        ctx.beginPath();
        for (const r of st.rain) {
          r.y += r.v * dt; r.x -= r.v * 0.15 * dt;
          if (r.y > H) { r.y = -r.l; r.x = rand(0, W + 60); }
          ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + r.l * 0.15, r.y - r.l);
        }
        ctx.stroke();
      },
    },
    // The 90s: a scrolling strip of teal, purple zigzags, yellow triangles,
    // pink squiggles and confetti dots.
    nineties: {
      init(it) { it.st.off = 0; },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        const hb = 70, y0 = H - hb;
        st.off = (st.off + 0.6 * dt) % 180;
        ctx.fillStyle = "#1a1a2e"; ctx.fillRect(0, y0, W, hb);
        ctx.fillStyle = "#14b8a6"; ctx.fillRect(0, y0, W, 6); ctx.fillRect(0, H - 6, W, 6);
        ctx.save(); ctx.translate(-st.off, 0);
        ctx.fillStyle = "#ffffff";
        for (let x = 0; x < W + 200; x += 14) for (let y = y0 + 12; y < H - 8; y += 14) ctx.fillRect(x + ((y / 14) % 2) * 7, y, 2, 2);
        ctx.strokeStyle = "#8b5cf6"; ctx.lineWidth = 6; ctx.lineJoin = "miter";
        ctx.beginPath();
        for (let x = 0, k = 0; x < W + 220; x += 30, k++) ctx.lineTo(x, k % 2 ? y0 + 18 : y0 + 40);
        ctx.stroke();
        ctx.strokeStyle = "#ff3fb4"; ctx.lineWidth = 5; ctx.lineCap = "round";
        for (let x = 40; x < W + 220; x += 180) {
          ctx.beginPath();
          for (let i = 0; i <= 40; i += 2) ctx.lineTo(x + i * 1.6, y0 + 52 + Math.sin(i / 4) * 6);
          ctx.stroke();
        }
        ctx.fillStyle = "#ffe14d"; ctx.strokeStyle = "#000000"; ctx.lineWidth = 2;
        for (let x = 110; x < W + 220; x += 180) {
          ctx.beginPath(); ctx.moveTo(x, y0 + 58); ctx.lineTo(x + 14, y0 + 30); ctx.lineTo(x + 28, y0 + 58); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      },
    },
    // Retro Computer: a beige monitor and desktop case typing a BASIC program.
    retro: {
      init(it) {
        it.st.lines = []; it.st.step = 0; it.st.cur = ""; it.st.wait = 20; it.st.t = 0; it.st.out = 0;
      },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        const SCRIPT = ["10 PRINT \"HELLO, WORLD\"", "20 GOTO 10", "RUN"];
        st.t += dt;
        if ((st.wait -= dt) <= 0) {
          if (st.step < SCRIPT.length) {
            const line = SCRIPT[st.step];
            if (st.cur.length < line.length) { st.cur = line.slice(0, st.cur.length + 1); st.wait = 3; }
            else { st.lines.push(st.cur); st.cur = ""; st.step++; st.wait = 18; }
          } else if (st.out < 14) { st.lines.push("HELLO, WORLD"); st.out++; st.wait = 4; }
          else if (st.out === 14) { st.lines.push("BREAK IN 10", "READY."); st.out++; st.wait = 120; }
          else { st.lines = []; st.step = 0; st.out = 0; st.wait = 30; }
          while (st.lines.length > 9) st.lines.shift();
        }
        ctx.clearRect(0, 0, W, H);
        // Desk
        ctx.fillStyle = "#8b5a2b"; ctx.fillRect(0, H - 22, W, 22);
        ctx.fillStyle = "#a8743f"; ctx.fillRect(0, H - 22, W, 4);
        // Monitor on a desktop case
        const cw = 240, x = Math.round(W - cw - 60), caseY = H - 22 - 44;
        ctx.fillStyle = "#ded3b6"; ctx.fillRect(x, caseY, cw, 44);
        ctx.fillStyle = "#f0e8d2"; ctx.fillRect(x, caseY, cw, 3);
        ctx.fillStyle = "#a89f86"; ctx.fillRect(x, caseY + 41, cw, 3);
        for (const dx of [16, 92]) { ctx.fillStyle = "#a89f86"; ctx.fillRect(x + dx, caseY + 12, 64, 18); ctx.fillStyle = "#3b382f"; ctx.fillRect(x + dx + 6, caseY + 19, 52, 3); }
        ctx.fillStyle = "#e03a3e"; ctx.fillRect(x + cw - 30, caseY + 18, 8, 6);
        const mw = 200, mh = 150, mx = x + (cw - mw) / 2, my = caseY - 8 - mh;
        ctx.fillStyle = "#a89f86"; ctx.fillRect(mx + mw / 2 - 30, caseY - 8, 60, 8);
        ctx.fillStyle = "#ded3b6"; ctx.fillRect(mx, my, mw, mh);
        ctx.fillStyle = "#f0e8d2"; ctx.fillRect(mx, my, mw, 3); ctx.fillRect(mx, my, 3, mh);
        ctx.fillStyle = "#a89f86"; ctx.fillRect(mx, my + mh - 3, mw, 3); ctx.fillRect(mx + mw - 3, my, 3, mh);
        const sx = mx + 14, sy = my + 12, sw = mw - 28, sh = mh - 30;
        ctx.fillStyle = "#0f1a12"; ctx.fillRect(sx, sy, sw, sh);
        ctx.fillStyle = "#5cff7a"; ctx.font = "9px 'Share Tech Mono', monospace"; ctx.textBaseline = "top";
        const shown = st.lines.concat(st.step < SCRIPT.length || st.out > 14 ? [st.cur] : []);
        const rows = shown.slice(-10);
        rows.forEach((ln, i) => ctx.fillText(ln, sx + 5, sy + 5 + i * 11));
        if (Math.floor(st.t / 12) % 2 && (st.step < SCRIPT.length || st.out > 14)) {
          const last = rows.length - 1;
          ctx.fillRect(sx + 5 + ctx.measureText(rows[last] || "").width, sy + 5 + last * 11, 6, 9);
        }
        ctx.fillStyle = "#5cff7a"; ctx.fillRect(mx + mw - 20, my + mh - 12, 5, 4);
        // Keyboard in front
        ctx.fillStyle = "#d2c7a8"; ctx.fillRect(x - 70, H - 16, 160, 10);
        ctx.fillStyle = "#a89f86";
        for (let kx = x - 66; kx < x + 86; kx += 10) ctx.fillRect(kx, H - 14, 8, 3);
      },
    },
    // Anime: big summer clouds drifting behind utility poles and sagging wires.
    anime: {
      init(it) {
        const { W } = it, st = it.st;
        st.cl = [];
        for (let i = 0; i < Math.max(3, Math.round(W / 360)); i++)
          st.cl.push({ x: (i + rand(0.1, 0.6)) * W / Math.max(3, Math.round(W / 360)), s: rand(0.8, 1.4), v: rand(0.12, 0.25),
            puffs: Array.from({ length: 6 }, (_, k) => [k * 26 - 70 + rand(-8, 8), -rand(10, 60) * (1 - Math.abs(k - 2.5) / 4), rand(28, 46)]) });
      },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        const base = H;
        for (const c of st.cl) {
          c.x += c.v * dt; if (c.x - 150 * c.s > W) c.x = -150 * c.s;
          const cy = base - 70 * c.s;
          for (const [px, py, r] of c.puffs) {
            ctx.fillStyle = "#cfe6ff"; ctx.beginPath(); ctx.arc(c.x + px * c.s, cy + py * c.s + 6, r * c.s, 0, 6.283); ctx.fill();
          }
          for (const [px, py, r] of c.puffs) {
            ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(c.x + px * c.s, cy + py * c.s, r * c.s * 0.92, 0, 6.283); ctx.fill();
          }
        }
        // Utility poles and wires
        ctx.fillStyle = "#2a2f45"; ctx.strokeStyle = "#2a2f45"; ctx.lineWidth = 1.5;
        const poles = [];
        for (let x = 60; x < W + 260; x += 260) poles.push(x);
        for (const x of poles) {
          ctx.fillRect(x - 3, base - 170, 6, 170);
          ctx.fillRect(x - 26, base - 160, 52, 4);
          ctx.fillRect(x - 18, base - 140, 36, 3);
          ctx.fillRect(x - 6, base - 128, 12, 14);
        }
        ctx.beginPath();
        for (let i = 0; i < poles.length - 1; i++) {
          const a = poles[i], b = poles[i + 1];
          for (const [dx, y] of [[-24, base - 158], [24, base - 158], [-16, base - 138], [16, base - 138]]) {
            ctx.moveTo(a + dx, y); ctx.quadraticCurveTo((a + b) / 2 + dx, y + 26, b + dx, y);
          }
        }
        ctx.stroke();
      },
    },
    // Beach Vacation: pixel ocean waves along the bottom, a setting sun and a
    // sailboat riding the far wave, foam lapping on the sand.
    beach: {
      init(it) { it.st.t = rand(0, 500); it.st.boat = rand(0.1, 0.7); },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        const S = 4;
        st.t += dt;
        ctx.clearRect(0, 0, W, H);
        ctx.imageSmoothingEnabled = false;
        const L = [
          { h: 100, amp: 6, k: 0.012, sp: 0.022, col: "#6cc4ee" },
          { h: 72, amp: 8, k: 0.018, sp: -0.03, col: "#2f93d4" },
          { h: 46, amp: 6, k: 0.027, sp: 0.045, col: "#1a6fb5", foam: true },
        ];
        const surf = (l, x) => H - l.h + l.amp * Math.sin(x * l.k + st.t * l.sp) +
          l.amp * 0.5 * Math.sin(x * l.k * 2.3 - st.t * l.sp * 1.7);
        // Sun half-sunk behind the far wave
        const sx = W * 0.78, sy = H - 112, r = 28;
        for (let y = -r; y <= r; y += S) for (let x = -r; x <= r; x += S) {
          if (x * x + y * y > r * r) continue;
          ctx.fillStyle = y < -r * 0.35 ? "#ffd54a" : y < r * 0.2 ? "#ffb43a" : "#ff8a3a";
          ctx.fillRect(Math.round((sx + x) / S) * S, Math.round((sy + y) / S) * S, S, S);
        }
        L.forEach((l, i) => {
          for (let x = 0; x < W; x += S) {
            const y = Math.round(surf(l, x) / S) * S;
            ctx.fillStyle = l.col; ctx.fillRect(x, y, S, H - y);
            if (l.foam) {
              const crest = Math.cos(x * l.k + st.t * l.sp) > 0.55;
              ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y, S, crest ? S * 2 : S);
            } else { ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(x, y, S, S); }
          }
          if (i === 0) { // the sailboat rides the far wave
            st.boat += 0.0007 * dt;
            if (st.boat > 1.1) st.boat = -0.1;
            const img = sprite("sailboat", {}, 3), bx = st.boat * W;
            ctx.drawImage(img, Math.round(bx - img.width / 2), Math.round(surf(l, bx) - img.height + 9));
          }
        });
        // Sand with foam lapping at its edge
        const top = H - 14;
        ctx.fillStyle = "#f3d79b"; ctx.fillRect(0, top, W, 14);
        ctx.fillStyle = "#e0bd78";
        for (let x = 6; x < W; x += 22) ctx.fillRect(x, top + 6 + ((x / 22) % 2) * 4, S / 2, S / 2);
        const reach = 3 + 3 * Math.sin(st.t * 0.03);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        for (let x = 0; x < W; x += S) {
          const d = Math.round((reach + 2 * Math.sin(x * 0.05 + st.t * 0.02)) / 2) * 2;
          if (d > 0) ctx.fillRect(x, top, S, d);
        }
      },
    },
    // New Year fireworks: rockets rise from the bottom and burst into sparks.
    newyear: {
      init(it) { it.st.rk = []; it.st.pt = []; it.st.next = 10; },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        if ((st.next -= dt) <= 0) {
          st.next = rand(25, 70);
          const h = H * rand(0.45, 0.8);
          st.rk.push({ x: rand(W * 0.12, W * 0.88), y: H, vy: -Math.sqrt(2 * 0.2 * h), hue: pick([0, 45, 120, 200, 300, 50]) });
        }
        st.rk = st.rk.filter((r) => {
          r.y += r.vy * dt; r.vy += 0.2 * dt;
          ctx.fillStyle = `hsl(${r.hue},100%,80%)`;
          ctx.fillRect(Math.round(r.x), Math.round(r.y), 2, 4);
          if (r.vy < 0) return true;
          const n = 70 + Math.floor(rand(0, 40));
          for (let i = 0; i < n; i++) {
            const a = rand(0, 6.283), s = rand(1.2, 4.4);
            st.pt.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(55, 95), hue: r.hue + rand(-15, 15) });
          }
          return false;
        });
        st.pt = st.pt.filter((p) => {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.04 * dt;
          p.vx *= Math.pow(0.985, dt); p.vy *= Math.pow(0.985, dt);
          if ((p.life -= dt) <= 0) return false;
          ctx.globalAlpha = Math.min(1, p.life / 40);
          ctx.fillStyle = `hsl(${p.hue},100%,${p.life % 6 < 3 ? 80 : 60}%)`;
          ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
          return true;
        });
        ctx.globalAlpha = 1;
      },
    },
    starfield: {
      init(it) {
        const n = Math.round(Math.min(260, (it.W * it.H) / 5000));
        it.st.stars = Array.from({ length: n }, () => ({ x: rand(-1, 1), y: rand(-1, 1), z: rand(0.05, 1) }));
      },
      frame(it, dt) {
        const { ctx, W, H } = it, cx = W / 2, cy = H / 2, k = Math.max(W, H) * 0.5;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = "#ffffff";
        for (const s of it.st.stars) {
          s.z -= 0.007 * dt;
          let px = cx + (s.x / s.z) * k * 0.5, py = cy + (s.y / s.z) * k * 0.5;
          if (s.z <= 0.03 || px < -4 || px > W + 4 || py < -4 || py > H + 4) {
            s.x = rand(-1, 1); s.y = rand(-1, 1); s.z = 1; continue;
          }
          const size = s.z < 0.25 ? 3 : s.z < 0.55 ? 2 : 1;
          ctx.globalAlpha = Math.min(1, (1 - s.z) * 1.5);
          ctx.fillRect(Math.round(px), Math.round(py), size, size);
        }
        ctx.globalAlpha = 1;
      },
    },
    windows: {
      init(it) {
        const pals = [{ A: "#000080" }, { A: "#008080" }, { A: "#800000" }, { A: "#808000" }];
        it.st.imgs = pals.map((p) => sprite("win", p));
        it.st.wins = Array.from({ length: 16 }, () => ({ x: rand(-1, 1), y: rand(-1, 1), z: rand(0.1, 1), img: pick(it.st.imgs) }));
      },
      frame(it, dt) {
        const { ctx, W, H } = it, cx = W / 2, cy = H / 2, k = Math.max(W, H) * 0.5;
        ctx.clearRect(0, 0, W, H);
        ctx.imageSmoothingEnabled = false;
        it.st.wins.sort((a, b) => b.z - a.z);
        for (const s of it.st.wins) {
          s.z -= 0.0045 * dt;
          const px = cx + (s.x / s.z) * k * 0.45, py = cy + (s.y / s.z) * k * 0.45;
          const sc = 0.2 + (1 - s.z) * 1.6, w = s.img.width * sc, h = s.img.height * sc;
          if (s.z <= 0.05 || px < -w || px > W + w || py < -h || py > H + h) {
            s.x = rand(-1, 1); s.y = rand(-1, 1); s.z = 1; s.img = pick(it.st.imgs); continue;
          }
          ctx.globalAlpha = Math.min(1, (1 - s.z) * 2);
          ctx.drawImage(s.img, Math.round(px - w / 2), Math.round(py - h / 2), Math.round(w), Math.round(h));
        }
        ctx.globalAlpha = 1;
      },
    },
    mystify: {
      init(it) {
        it.st.polys = [0, 180].map((hue) => ({ hue, pts: Array.from({ length: 4 }, () => bouncer(it.W, it.H, 4)), hist: [], tick: 0 }));
      },
      frame(it, dt) {
        const { ctx, W, H } = it;
        ctx.clearRect(0, 0, W, H);
        ctx.lineWidth = 1.5;
        for (const p of it.st.polys) {
          p.pts.forEach((q) => bounce(q, W, H, dt));
          p.hue = (p.hue + 0.5 * dt) % 360;
          if ((p.tick += dt) >= 3) { p.tick = 0; p.hist.push(p.pts.map((q) => [q.x, q.y])); if (p.hist.length > 7) p.hist.shift(); }
          p.hist.forEach((pts, i) => {
            ctx.globalAlpha = (i + 1) / p.hist.length;
            ctx.strokeStyle = `hsl(${p.hue},100%,62%)`;
            ctx.beginPath();
            pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.closePath(); ctx.stroke();
          });
        }
        ctx.globalAlpha = 1;
      },
    },
    curves: {
      init(it) {
        it.st.curves = [0, 1].map((i) => ({ hue: i * 140, pts: Array.from({ length: 4 }, () => bouncer(it.W, it.H, 3)), hist: [] }));
      },
      frame(it, dt) {
        const { ctx, W, H } = it;
        ctx.clearRect(0, 0, W, H);
        ctx.lineWidth = 2;
        for (const c of it.st.curves) {
          c.pts.forEach((q) => bounce(q, W, H, dt));
          c.hue = (c.hue + 1.2 * dt) % 360;
          c.hist.push({ hue: c.hue, p: c.pts.map((q) => [q.x, q.y]) });
          if (c.hist.length > 36) c.hist.shift();
          c.hist.forEach((h, i) => {
            ctx.globalAlpha = ((i + 1) / c.hist.length) * 0.9;
            ctx.strokeStyle = `hsl(${h.hue},95%,60%)`;
            const [a, b, d, e] = h.p;
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.bezierCurveTo(b[0], b[1], d[0], d[1], e[0], e[1]); ctx.stroke();
          });
        }
        ctx.globalAlpha = 1;
      },
    },
    pipes: {
      init(it) {
        const st = it.st, cell = 26;
        st.cell = cell; st.cols = Math.max(4, Math.floor(it.W / cell)); st.rows = Math.max(4, Math.floor(it.H / cell));
        st.grid = new Uint8Array(st.cols * st.rows); st.filled = 0; st.acc = 0; st.pipe = null;
        it.ctx.clearRect(0, 0, it.W, it.H);
      },
      frame(it, dt) {
        const st = it.st, ctx = it.ctx, c = st.cell, r = 6;
        const ox = (it.W - st.cols * c) / 2 + c / 2, oy = (it.H - st.rows * c) / 2 + c / 2;
        const at = (x, y) => [ox + x * c, oy + y * c];
        const free = (x, y) => x >= 0 && y >= 0 && x < st.cols && y < st.rows && !st.grid[y * st.cols + x];
        const take = (x, y) => { st.grid[y * st.cols + x] = 1; st.filled++; };
        const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        st.acc += dt * 33;
        while (st.acc >= 70) {
          st.acc -= 70;
          if (st.filled > st.grid.length * 0.5) { CANVAS_FX.pipes.init(it); return; }
          let p = st.pipe;
          if (!p) {
            let x, y, tries = 0;
            do { x = Math.floor(Math.random() * st.cols); y = Math.floor(Math.random() * st.rows); } while (!free(x, y) && ++tries < 60);
            if (!free(x, y)) { CANVAS_FX.pipes.init(it); return; }
            p = st.pipe = { x, y, d: pick(DIRS), h: Math.floor(rand(0, 360)), len: 0 };
            take(x, y);
            ball(ctx, ...at(x, y), r + 2, p.h);
          }
          const opts = DIRS.filter(([dx, dy]) => free(p.x + dx, p.y + dy));
          if (!opts.length || p.len > 40) { st.pipe = null; continue; }
          let d = p.d;
          if (!free(p.x + d[0], p.y + d[1]) || Math.random() < 0.22) d = pick(opts);
          const turned = d !== p.d;
          const [x1, y1] = at(p.x, p.y);
          p.x += d[0]; p.y += d[1];
          const [x2, y2] = at(p.x, p.y);
          cylinder(ctx, x1, y1, x2, y2, r, p.h);
          if (turned) ball(ctx, x1, y1, r + 2, p.h);
          p.d = d; p.len++;
          take(p.x, p.y);
        }
      },
    },
    marquee: {
      band: true,
      init(it) { it.st.x = it.W; it.st.text = marqueeText(); it.st.hue = rand(0, 360); },
      frame(it, dt) {
        const { ctx, W, H, st } = it;
        ctx.clearRect(0, 0, W, H);
        ctx.font = "bold 38px 'Times New Roman', Times, serif";
        ctx.textBaseline = "middle";
        const w = ctx.measureText(st.text).width;
        st.x -= 2.4 * dt;
        if (st.x < -w) { st.x = W; st.text = marqueeText(); st.hue = (st.hue + 75) % 360; }
        ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.85)";
        ctx.strokeText(st.text, st.x, H / 2);
        ctx.fillStyle = `hsl(${st.hue},100%,70%)`;
        ctx.fillText(st.text, st.x, H / 2);
      },
    },
  };

  // Resizes a canvas effect.
  function cvSize(it) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = it.canvas.getBoundingClientRect();
    const W = Math.max(1, Math.round(r.width || innerWidth)), H = Math.max(1, Math.round(r.height || innerHeight));
    if (it.W === W && it.H === H) return;
    it.W = W; it.H = H;
    it.canvas.width = Math.floor(W * dpr); it.canvas.height = Math.floor(H * dpr);
    it.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (it.st.ready) { it.st = { ready: true }; it.fx.init(it); }
  }
  // Animation loop for canvas effects.
  function cvLoop(t) {
    cv.raf = requestAnimationFrame(cvLoop);
    if (document.hidden || t - cv.last < 33) return;
    const dt = cv.last ? Math.min(3, (t - cv.last) / 33) : 1;
    cv.last = t;
    for (const it of Object.values(cv.items)) it.fx.frame(it, dt);
  }
  // Starts a canvas effect.
  function cvStart(key, host, top) {
    const fx = CANVAS_FX[key];
    const c = document.createElement("canvas");
    c.className = fx.band ? "m3fx-band" : "m3fx-cv";
    if (fx.band) top.appendChild(c);
    else {
      const view = host.querySelector("hui-view");
      if (view && view.parentNode) view.parentNode.insertBefore(c, view); else host.appendChild(c);
    }
    const it = { key, fx, canvas: c, ctx: c.getContext("2d"), st: {} };
    cv.items[key] = it;
    cvSize(it);
    fx.init(it);
    it.st.ready = true;
    if (reduceMotion.matches) { for (let i = 0; i < 90; i++) fx.frame(it, 1); return; } // a still picture
    if (!cv.raf) cv.raf = requestAnimationFrame(cvLoop);
  }
  // Stops a canvas effect.
  function cvStop(key) {
    const it = cv.items[key];
    if (!it) return;
    it.canvas.remove();
    delete cv.items[key];
    if (!Object.keys(cv.items).length) { cancelAnimationFrame(cv.raf); cv.raf = 0; cv.last = 0; }
  }
  // Stops every canvas effect.
  function cvStopAll() { Object.keys(cv.items).forEach(cvStop); }
  // Starts/stops canvas effects to match the switches.
  function cvSync(host, top, keys) {
    for (const key of Object.keys(CANVAS_FX)) {
      const it = cv.items[key];
      if (keys.includes(key)) {
        if (it && !it.canvas.isConnected) cvStop(key);
        if (!cv.items[key]) cvStart(key, host, top);
      } else if (it) cvStop(key);
    }
  }

  // Matrix: after 5 minutes without input, the whole screen fades to black and
  // fills with falling green code (the Digital Rain code rain); any touch,
  // click, mouse move or key brings the dashboard back.
  // Idle time comes from the Energy Saver control panel (localStorage m3-idle-minutes; 0 = Never).
  const idleMinutes = () => { try { const v = parseInt(localStorage.getItem("m3-idle-minutes"), 10); if (Number.isFinite(v) && v >= 0) return v; } catch (e) { /* default */ } return 5; };
  const GLYPHS = "ｦｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ" +
    "0123456789" + "Z:・.\"=*+-<>¦|╌çｸﾘ日";
  const rain = { canvas: null, ctx: null, drops: [], size: 18, raf: 0, last: 0 };
  const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
  // Resizes the Matrix screen saver.
  function rainSize() {
    const c = rain.canvas;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.floor(innerWidth * dpr); c.height = Math.floor(innerHeight * dpr);
    rain.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rain.size = innerWidth < 600 ? 14 : 18;
    const cols = Math.ceil(innerWidth / rain.size);
    rain.drops = Array.from({ length: cols }, (_, i) => rain.drops[i] ?? -Math.random() * 60);
  }
  // Advances the code rain.
  function rainStep() {
    const { ctx, size, drops } = rain;
    // Fade what is already drawn (the black backdrop shows through the trails).
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, 0.09)";
    ctx.fillRect(0, 0, innerWidth, innerHeight);
    ctx.globalCompositeOperation = "source-over";
    ctx.font = `${size}px 'Share Tech Mono', 'MS Gothic', monospace`;
    ctx.textBaseline = "top";
    for (let i = 0; i < drops.length; i++) {
      const y = drops[i] * size;
      if (y >= 0) {
        const x = i * size;
        // Green trail glyph, bright pale-green head glyph (sometimes mirrored).
        ctx.fillStyle = "#00ff41"; ctx.globalAlpha = 0.8;
        ctx.fillText(glyph(), x, y - size);
        ctx.fillStyle = "#b8f5c4"; ctx.globalAlpha = 1;
        if (Math.random() < 0.5) { ctx.save(); ctx.translate(x + size, y); ctx.scale(-1, 1); ctx.fillText(glyph(), 0, 0); ctx.restore(); }
        else ctx.fillText(glyph(), x, y);
      }
      if (y > innerHeight && Math.random() > 0.975) drops[i] = -Math.random() * 20;
      else drops[i] += 1;
    }
    ctx.globalAlpha = 1;
  }
  // Draws one code-rain frame.
  function rainFrame(t) {
    rain.raf = requestAnimationFrame(rainFrame);
    if (document.hidden || t - rain.last < 55) return; // about 18 frames per second
    rain.last = t;
    rainStep();
  }
  // Starts the Matrix screen saver.
  function rainStart() {
    rainSize();
    rain.ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (reduceMotion.matches) { for (let i = 0; i < 40; i++) rainStep(); return; } // a still picture
    cancelAnimationFrame(rain.raf);
    rain.last = 0;
    rain.raf = requestAnimationFrame(rainFrame);
  }
  // Stops it.
  function rainStop() { cancelAnimationFrame(rain.raf); rain.raf = 0; }
  window.addEventListener("resize", () => { if (blank.shown) rainSize(); });
  const blank = { on: false, el: null, timer: 0, shown: false };
  const blankEvents = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"];
  // Arms the idle timer.
  function blankArm() { clearTimeout(blank.timer); const m = idleMinutes(); if (m > 0) blank.timer = setTimeout(blankShow, m * 60 * 1000); }
  window.addEventListener("m3-idle-changed", () => blankArm());
  // Shows the screen saver after the idle time.
  function blankShow() {
    if (!blank.on) return;
    if (!blank.el) {
      const el = document.createElement("div");
      el.style.cssText = "position:fixed;inset:0;background:#000;z-index:2147483000;opacity:0;transition:opacity 1.5s;cursor:none";
      rain.canvas = document.createElement("canvas");
      rain.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
      rain.ctx = rain.canvas.getContext("2d");
      el.appendChild(rain.canvas);
      el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); }, true);
      el.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); }, true);
      blank.el = el;
    }
    document.body.appendChild(blank.el);
    rainStart();
    requestAnimationFrame(() => requestAnimationFrame(() => { if (blank.el) blank.el.style.opacity = "1"; }));
    blank.shown = true;
  }
  // Hides it on any input.
  function blankHide() {
    if (blank.el) { blank.el.style.opacity = "0"; const el = blank.el; setTimeout(() => { if (!blank.shown) { el.remove(); rainStop(); } }, 300); }
    blank.shown = false;
  }
  // Input handler that resets the idle timer.
  function blankActivity() {
    if (blank.shown && Date.now() < (blank.graceUntil || 0)) return; // just put to sleep
    if (blank.shown) { blankHide(); }
    blankArm();
  }
  // Sleep now (menu bar Special > Sleep, event "m3-sleep-now"): show the Matrix screen
  // right away, even if the Matrix idle screensaver is off; any input wakes it.
  let sleepWake = null;
  window.addEventListener("m3-sleep-now", () => {
    const wasOn = blank.on;
    blank.on = true; blankShow(); blank.on = wasOn;
    blank.graceUntil = Date.now() + 900; // the click that chose Sleep must not wake it
    clearTimeout(blank.sleepT);
    blank.sleepT = setTimeout(() => {
      if (sleepWake) blankEvents.forEach((e) => window.removeEventListener(e, sleepWake, { capture: true }));
      sleepWake = () => {
        blankEvents.forEach((e) => window.removeEventListener(e, sleepWake, { capture: true }));
        sleepWake = null;
        blankHide();
        if (blank.on) blankArm();
      };
      blankEvents.forEach((e) => window.addEventListener(e, sleepWake, { capture: true, passive: true }));
    }, 900);
  });
  // Turns the idle screen saver on/off.
  function blankEnable(on) {
    if (on === blank.on) return;
    blank.on = on;
    if (on) { blankEvents.forEach((e) => window.addEventListener(e, blankActivity, { capture: true, passive: true })); blankArm(); }
    else { blankEvents.forEach((e) => window.removeEventListener(e, blankActivity, { capture: true })); clearTimeout(blank.timer); blankHide(); }
  }

  // ---- Holiday garlands (hang under the menu bar, stacked under the lights) ----
  const GARLANDS = {
    newyear: { wire: "#c8ccd6", anim: "m3g-twinkle", dur: "1.6s", items: (i) => ["star", i % 2 ? { g: "#dfe3ec" } : {}] },
    thanksgiving: { wire: "#8a6a3a", anim: "m3g-sway", items: (i) => ["leaf", { o: ["#e2711d", "#c0392b", "#f4a300", "#a0522d"][i % 4] }] },
    halloween: { wire: "#2a1838", anim: "m3g-flicker", dur: "1.3s", glow: "#ff8a1c", items: () => ["pumpkin", {}] },
    lunar: { wire: "#c8a030", anim: "m3g-sway", dur: "3s", glow: "#ff5a3a", items: () => ["lantern", {}] },
    beach: { wire: "#c9a66b", anim: "m3g-sway", dur: "2.8s",
      items: (i) => [["beachball", {}], ["star", { g: "#f4845f" }], ["hibiscus", { p: "#ff4f7b" }]][i % 3] },
    tokyo: { wire: "#3a2a1a", anim: "m3g-sway", dur: "3.2s", glow: "#ffb070", items: () => ["chochin", {}] },
    yosemite: { wire: "#6b4423", anim: "m3g-sway", dur: "3s", items: (i) => (i % 2 ? ["pinecone", { o: "#a0662a" }] : ["pinetree", {}]) },
    digitalrain: { wire: "#0b3d1a", anim: "m3g-flicker", dur: "1.2s", glow: "#00ff41", items: (i) => [i % 2 ? "codeB" : "codeA", {}] },
    stereo: { wire: "#c8a030", anim: "m3g-sway", dur: "2.4s", items: (i) => (i % 2 ? ["record", {}] : ["note", { y: ["#ffd23f", "#ff8fc8", "#7fd3ff", "#5cff7a"][(i >> 1) % 4] }]) },
    siliconvalley: { wire: "#1f7a4a", anim: "m3g-twinkle", dur: "1.6s", items: (i) => (i % 2 ? ["led", { c: ["#5ab8ff", "#3dd35a", "#ff4a3a"][(i >> 1) % 3] }] : ["chip", {}]) },
    sanfrancisco: { wire: "#c0362c", anim: "m3g-sway", dur: "2.6s", items: (i) => (i % 2 ? ["poppy", {}] : ["cablecar", {}]) },
    synthwave: { wire: "#ff3fb4", anim: "m3g-flicker", dur: "1.8s", glow: "#ff3fb4", items: (i) => (i % 2 ? ["diamond", {}] : ["tri", {}]) },
    neonnoir: { wire: "#30344a", anim: "m3g-flicker", dur: "1.1s", glow: "#19e6f0",
      items: (i) => ["sign", { c: ["#ff3fb4", "#19e6f0", "#ffb000", "#8b5cf6"][i % 4] }] },
    nineties: { wire: "#000000", anim: "m3g-sway", dur: "2.2s", items: (i) => [["memtri", {}], ["memdot", {}], ["squig", {}]][i % 3] },
    retro: { wire: "#7a7466", anim: "m3g-sway", dur: "3s",
      items: (i) => (i % 2 ? ["floppy", { B: ["#3d5fb0", "#e03a3e", "#fdc12a", "#2fb34a"][(i >> 1) % 4] }] : ["computer", {}]) },
    anime: { wire: "#ffb7d5", anim: "m3g-twinkle", dur: "1.8s", items: (i) => (i % 2 ? ["heart", {}] : ["sparkle", {}]) },
  };
  const garlands = {};
  const urlCache = new Map();
  // Pixel art as a data URL.
  function spriteURL(name, pal) {
    const key = name + JSON.stringify(pal);
    if (!urlCache.has(key)) urlCache.set(key, sprite(name, pal, 2).toDataURL());
    return urlCache.get(key);
  }
  // Lays sprites along a garland wire.
  function fillGarland(key) {
    const d = garlands[key], g = GARLANDS[key];
    const count = Math.ceil(innerWidth / 44) + 1;
    if (d.childElementCount === count) return;
    d.textContent = "";
    for (let i = 0; i < count; i++) {
      const [name, pal] = g.items(i);
      const rows = SPRITES[name], w = Math.max(...rows.map((r) => r.length)) * 2, h = rows.length * 2;
      const b = document.createElement("i");
      b.style.cssText = `left:${i * 44 + 22 - w / 2}px;width:${w}px;height:${h}px;` +
        `background-image:url(${spriteURL(name, pal)});animation-name:${g.anim};animation-delay:${-((i % 5) * 0.37)}s`;
      if (g.dur) b.style.setProperty("--dur", g.dur);
      if (g.glow) b.style.setProperty("--glow", g.glow);
      d.appendChild(b);
    }
  }
  // Stacks the garlands that are on.
  function syncGarlands(top, keys) {
    for (const key of Object.keys(GARLANDS)) {
      const on = keys.includes(key);
      let d = garlands[key];
      if (d && (!on || !d.isConnected)) { d.remove(); delete garlands[key]; d = null; }
      if (on && !d) {
        d = document.createElement("div");
        d.className = "m3fx-garland";
        d.style.setProperty("--wire", `url("data:image/svg+xml,${encodeURIComponent(
          `<svg xmlns='http://www.w3.org/2000/svg' width='44' height='12'><path d='M0 2 Q22 12 44 2' fill='none' stroke='${GARLANDS[key].wire}' stroke-width='1.5'/></svg>`)}")`);
        top.appendChild(d);
        garlands[key] = d;
        fillGarland(key);
      }
    }
  }
  // Removes garlands.
  function stopGarlands() { for (const key of Object.keys(garlands)) { garlands[key].remove(); delete garlands[key]; } }

  let root = null; // the dashboard (hui-root) the effects are attached to

  // Searches open shadow roots.
  function findDeep(sel, node = document, depth = 0) {
    if (depth > 9 || !node) return null;
    const direct = node.querySelector && node.querySelector(sel);
    if (direct) return direct;
    for (const el of node.querySelectorAll ? node.querySelectorAll("*") : []) {
      if (el.shadowRoot) {
        const r = findDeep(sel, el.shadowRoot, depth + 1);
        if (r) return r;
      }
    }
    return null;
  }

  // Positions the effect layers.
  function placeFx() {
    if (!root) return;
    const header = root.shadowRoot && root.shadowRoot.querySelector(".header");
    const top = header ? Math.round(header.getBoundingClientRect().bottom) : 0;
    const left = Math.max(0, Math.round(root.getBoundingClientRect().left));
    // Christmas lights first, then each holiday garland 34px lower.
    [fx.lights, ...Object.values(garlands)].filter(Boolean).forEach((el, i) => {
      el.style.setProperty("--m3fx-top", top + i * 34 + "px");
      el.style.setProperty("--m3fx-left", left + "px");
    });
    if (fx.lights) fillLights();
    for (const key of Object.keys(garlands)) fillGarland(key);
    if (fx.snow) sizeSnow();
    if (fly.canvas) sizeFly();
    for (const it of Object.values(cv.items)) {
      if (it.fx.band) it.canvas.style.setProperty("--m3fx-left", left + "px");
      cvSize(it);
    }
  }

  // Removes every effect layer.
  function teardown() {
    stopSnow(); stopLights(); stopFly(); cvStopAll(); stopGarlands();
    if (root && root.shadowRoot) root.shadowRoot.adoptedStyleSheets = root.shadowRoot.adoptedStyleSheets.filter((s) => s !== fxSheet);
    root = null;
  }

  // Applies all saved effect switches.
  function apply() {
    const keys = retroDash() ? EFFECTS.map((e) => e.key).filter(fxOn) : []; // nothing on other dashboards
    blankEnable(keys.includes("matrix"));
    if (root && !root.isConnected) teardown();
    if (!keys.length) { teardown(); return; }
    if (!root) root = findDeep("hui-root");
    if (!root || !root.shadowRoot) { root = null; return; } // not on a dashboard page
    const sr = root.shadowRoot;
    if (!sr.adoptedStyleSheets.includes(fxSheet)) sr.adoptedStyleSheets = [...sr.adoptedStyleSheets, fxSheet];
    const container = sr.querySelector("hui-view-container");
    const host = container || sr;
    if (fxOn("snow")) {
      if (fx.snow && !fx.snow.isConnected) stopSnow();
      startSnow(host);
    } else stopSnow();
    if (fxOn("lights")) {
      if (fx.lights && !fx.lights.isConnected) stopLights();
      startLights(container ? container.parentNode : sr);
    } else stopLights();
    syncFly(host, keys.filter((k) => FLY_KINDS[k]));
    cvSync(host, container ? container.parentNode : sr, keys);
    syncGarlands(container ? container.parentNode : sr, keys);
    placeFx();
  }

  const CHANGED = "m3-screensaver-changed";
  // Turns one effect on or off.
  function setEffect(key, on) {
    fxSave(key, on);
    apply();
    window.dispatchEvent(new Event(CHANGED));
  }

  window.addEventListener("resize", placeFx);
  window.addEventListener("location-changed", () => setTimeout(apply, 200));
  window.addEventListener("popstate", () => setTimeout(apply, 200));
  window.addEventListener("storage", (e) => {
    if (e.key && e.key.startsWith("m3-fx-")) { apply(); window.dispatchEvent(new Event(CHANGED)); }
  });
  setInterval(apply, 3000);
  setTimeout(apply, 300);

  // ---- Launcher icons (colored pixel art, 16x16 drawn at 2x) -----------------
  const ICON_PAL = { ...PAL, D: "#1d2a6e", C: "#9fd0ff", E: "#8cc4f2", M: "#b5e8b5", Z: "#ffe98a", Q: "#7da35a", O: "#f5821f", V: "#5ee35e", P: "#f07ad0", L: "#2d7fe0", H: "#c9a0ff", T: "#00d8d8", U: "#e040e0", X: "#8a1010", F: "#ff9a9a", A: "#2f6fe0" };
  const FLAKE = [
    "......W......",
    "...W..W..W...",
    "....W.W.W....",
    ".W...CWC...W.",
    "..W..CWC..W..",
    "...WWCWCWW...",
    "WWWWWWWWWWWWW",
    "...WWCWCWW...",
    "..W..CWC..W..",
    ".W...CWC...W.",
    "....W.W.W....",
    "...W..W..W...",
    "......W......",
  ];
  const STRING = [
    "QQQQQQQQQQQQQQ",
    ".G...G...G...G",
    "RRR.YYY.LLL.PP",
    "RRR.YYY.LLL.PP",
    ".R...Y...L...P",
    "..............",
    "QQQQQQQQQQQQQQ",
    "...G...G...G..",
    "..OOO.VVV.HHH.",
    "..OOO.VVV.HHH.",
    "...O...V...H..",
  ];
  const SMALL_PLANE = [
    "K...........",
    "KK..........",
    "KWKK........",
    "KWWWKK......",
    ".KWWWWKKK...",
    ".KGGWWWWWKKK",
    "..KGGGGGGGGK",
    "...KGKKKKKK.",
    "....K.......",
  ];
  const STARS = [
    "..............", "..W.......S...", "......S.......", "...........W..", ".S....W.......",
    "..............", "......WW....S.", "......WW......", "..S...........", "..........S...",
    ".W....S.......", "............W.", "...S.....W....", "..............",
  ];
  const MYSTIFY = [
    "......T.......", ".....T.T......", "....T...T.....", "...T.....T....", "..T...U...T...",
    ".T...U.U...T..", "T...U...U...T.", ".T.U.....U.T..", "..U.T...T.U...", ".U...T.T...U..",
    "U.....T.....U.", ".U.........U..", "..U.......U...", "...UUUUUUU....",
  ];
  const PIPES = [
    "..............", "FFFFFFFFFF....", "RRRRRRRRRRR...", "XXXXXXXXXRRX..", ".........FRX..",
    ".........FRX..", ".........FRX..", "..QVQ....FRX..", "..QVQ....FRX..", "..QVQ....FRX..",
    "..QVQ....FRX..", "..QVQ....FRX..", "..QVQ....FRX..", "..QVQ....FRX..",
  ];
  const MARQUEE = [
    "..............", "..............", "..............", "DDDDDDDDDDDDDD", "DYDYDYYYDYDDDD",
    "DYDYDYDYDYDDDD", "DYYYDYYYDYDDDD", "DYDYDYDYDDDDDD", "DYDYDYDYDYDDDD", "DDDDDDDDDDDDDD",
    "..............", "..............", "..............", "..............",
  ];
  const CURVES = [
    "..............", "....RRRRR.....", "..RR.....RR...", ".R..OOOOO..R..", "R..O.....O..R.",
    "R.O..YYY..O.R.", "..O.Y...Y.O...", "....Y...Y.....", "...V.....V....", "..V.......V...",
    ".L.........L..", "L...........L.", "..............", "..............",
  ];
  const WINDOWS = [
    "......AAAA....", "......SSSS....", "......SSSS....", "..............", "AAAAAAAA......",
    "SWWWWWWS......", "SWWWWWWS......", "SWWWWWWS...AAA", "SWWWWWWS...SSS", "SSSSSSSS......",
    "..............", "...AAAAA......", "...SWWWS......", "...SSSSS......",
  ];
  const MATRIX = [
    "V...Q.....V...", "V...Q..V..V.Q.", "Q...V..V..Q.Q.", "Q.W.V..Q....V.", "..V.Q..Q..W.V.",
    "..V....V..V.Q.", "W.Q..W.V..V...", "V.Q..V.Q..Q.W.", "V....V....Q.V.", "Q.W..Q..W...V.",
    "Q.V..Q..V.W.Q.", "..V.....V.V...", "..Q..W..Q.V...", "..Q..V..Q.Q...",
  ];
  const ICON_ART = {
    starfield: { bg: "K", art: STARS },
    mystify: { bg: "K", art: MYSTIFY },
    pipes: { bg: "K", art: PIPES },
    marquee: { bg: "K", art: MARQUEE },
    curves: { bg: "K", art: CURVES },
    windows: { bg: "K", art: WINDOWS },
    matrix: { bg: "K", art: MATRIX },
    snow: { bg: "D", art: FLAKE },
    lights: { bg: "D", art: STRING },
    newyear: { bg: "D", art: SPRITES.star },
    thanksgiving: { bg: "M", art: SPRITES.leaf },
    halloween: { bg: "K", art: SPRITES.pumpkin },
    lunar: { bg: "Z", art: SPRITES.lantern },
    beach: { bg: "E", art: SPRITES.beachball },
    tokyo: { bg: "D", art: SPRITES.chochin },
    sanfrancisco: { bg: "C", art: SPRITES.cablecar },
    yosemite: { bg: "C", art: SPRITES.pinetree },
    digitalrain: { bg: "K", art: SPRITES.codeA },
    stereo: { bg: "D", art: SPRITES.note },
    siliconvalley: { bg: "M", art: SPRITES.chip },
    synthwave: { bg: "K", art: SPRITES.tri },
    neonnoir: { bg: "K", art: SPRITES.sign },
    nineties: { bg: "T", art: SPRITES.cassette },
    retro: { bg: "E", art: SPRITES.computer },
    anime: { bg: "H", art: SPRITES.heart },
    gifts: { bg: "M", art: SPRITES.gift },
    planes: { bg: "E", art: SMALL_PLANE },
    icons: { bg: "Z", art: SPRITES.floppy },
  };
  const iconCache = {};
  // Draws a Launcher icon.
  function iconURL(key) {
    if (iconCache[key]) return iconCache[key];
    const { bg, art } = ICON_ART[key];
    const N = 16, P = 2;
    const grid = Array.from({ length: N }, (_, y) =>
      Array.from({ length: N }, (_, x) => (x === 0 || y === 0 || x === N - 1 || y === N - 1 ? "K" : bg)));
    const w = Math.max(...art.map((r) => r.length)), h = art.length;
    const ox = Math.floor((N - w) / 2), oy = Math.floor((N - h) / 2);
    art.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ".") grid[oy + y][ox + x] = ch; }));
    const c = document.createElement("canvas");
    c.width = N * P; c.height = N * P;
    const g = c.getContext("2d");
    grid.forEach((row, y) => row.forEach((ch, x) => { g.fillStyle = ICON_PAL[ch]; g.fillRect(x * P, y * P, P, P); }));
    return (iconCache[key] = c.toDataURL());
  }

  // ---- The card ----------------------------------------------------------------
  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  const CARD_CSS = `
    :host { display: block; }
    ha-card { display: block; }
    .ss {
      color: #000000;
      font: var(--m3-large-font, 12px ${FONT}); line-height: 16px;
      font-synthesis: none;
      user-select: none; -webkit-user-select: none;
      cursor: default;
    }
    .frame {
      padding: 7px;
      background: repeating-conic-gradient(#d3d3a7 0 25%, #ededc3 0 50%) 0 0 / 2px 2px;
    }
    .cats { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 6px 12px; margin-bottom: 8px; }
    .cat {
      height: 20px; padding: 0 6px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
      border: 1px solid #111111; border-radius: 3px;
      background: #c8c8c8;
      box-shadow: inset 1px 1px 0 #afafaf, inset 2px 2px 0 #e4e4e4, inset -1px -1px 0 #777777, inset -2px -2px 0 #909090;
      font: inherit; font-size: 12px; line-height: 18px; color: #000000; text-align: center;
      cursor: pointer;
    }
    .cat.sel { background: #c8c89d; }
    .cat:active { background: #8c8c8c; color: #ffffff; box-shadow: inset 1px 1px 0 #555555, inset -1px -1px 0 #aaaaaa; }
    .pane {
      border: 1px solid #1f1f1a;
      box-shadow: inset 1px 1px 0 #d9d9b9;
      background: repeating-conic-gradient(#f8f8d7 0 25%, #f8f8ee 0 50%) 0 0 / 2px 2px;
      padding: 10px 4px 8px;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
      gap: 10px 4px;
      min-height: 86px;
    }
    .item { display: flex; flex-direction: column; align-items: center; gap: 5px; cursor: pointer; }
    .item[hidden] { display: none; }
    .ib {
      width: 48px; height: 48px; box-sizing: border-box;
      display: flex; align-items: center; justify-content: center;
      border: 1px solid #111111; border-radius: 2px;
      background: #c8c8c8;
      box-shadow: inset 1px 1px 0 #afafaf, inset 3px 3px 0 #e4e4e4, inset -1px -1px 0 #777777, inset -3px -3px 0 #909090;
    }
    .ib img { width: 32px; height: 32px; image-rendering: pixelated; pointer-events: none; }
    .item.on .ib {
      background: #9a9a9a;
      box-shadow: inset 1px 1px 0 #555555, inset 3px 3px 0 #7a7a7a, inset -1px -1px 0 #bbbbbb;
    }
    .item.on .ib img { transform: translate(1px, 1px); }
    .item .lbl {
      max-width: 92px; padding: 0 3px; text-align: center;
      font: var(--m3-text-font, 13px ${SMALL}); line-height: 15px; font-synthesis: none;
    }
    .item.on .lbl { background: #000000; color: #ffffff; }
  `;
  const TABS = [
    { key: "all", label: "All Effects" },
    { key: "holiday", label: "Holiday" },
    { key: "scenes", label: "Scenes" },
    { key: "classic", label: "Classic" },
    { key: "win95", label: "Windows 95" },
  ];
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };

  // The Screen Saver launcher card.
  class RetroScreenSaverCard extends HTMLElement {
    setConfig(config) {
      this._config = { title: "Screen Saver", icon: "mdi:monitor", ...(config || {}) };
      if (this._win && window.__m3TitleBarsApply) window.__m3TitleBarsApply(this);
    }
    set hass(h) { this._hass = h; }
    getCardSize() { return 4; }
    getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }
    static getStubConfig() { return {}; }

    connectedCallback() {
      if (!this._win) this._render();
      this._onChange = () => this._refresh();
      window.addEventListener(CHANGED, this._onChange);
      this._refresh();
    }
    disconnectedCallback() { window.removeEventListener(CHANGED, this._onChange); }

    _render() {
      const sr = this.shadowRoot || this.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = CARD_CSS;
      const card = document.createElement("ha-card");
      const win = document.createElement("div");
      win.className = "ss";
      win.innerHTML = `<div class="frame"><div class="cats"></div><div class="pane"></div></div>`;
      card.appendChild(win);

      const cats = win.querySelector(".cats");
      for (const t of TABS) {
        const b = document.createElement("div");
        b.className = "cat"; b.dataset.tab = t.key; b.textContent = t.label;
        b.addEventListener("click", () => { lsSet("m3-screensaver-tab", t.key); this._refresh(); });
        cats.appendChild(b);
      }
      const stop = document.createElement("div");
      stop.className = "cat stop"; stop.textContent = "Stop All";
      stop.addEventListener("click", () => { for (const e of EFFECTS) fxSave(e.key, false); setEffect(EFFECTS[0].key, false); });
      cats.appendChild(stop);

      const pane = win.querySelector(".pane");
      for (const e of EFFECTS) {
        const it = document.createElement("div");
        it.className = "item"; it.dataset.fx = e.key; it.dataset.group = e.group;
        it.title = e.tip || e.label;
        it.innerHTML = `<div class="ib"><img alt=""></div><div class="lbl"></div>`;
        it.querySelector("img").src = iconURL(e.key);
        it.querySelector(".lbl").textContent = e.label;
        it.addEventListener("click", () => setEffect(e.key, !fxOn(e.key)));
        pane.appendChild(it);
      }
      sr.append(style, card);
      this._win = win;
      // Platinum window chrome from the "M3 title bars" resource, when loaded.
      if (window.__m3TitleBarsApply) window.__m3TitleBarsApply(this);
    }

    _refresh() {
      if (!this._win) return;
      const tab = lsGet("m3-screensaver-tab", "all");
      this._win.querySelectorAll(".cat[data-tab]").forEach((b) => b.classList.toggle("sel", b.dataset.tab === tab));
      this._win.querySelectorAll(".item").forEach((it) => {
        it.classList.toggle("on", fxOn(it.dataset.fx));
        it.hidden = tab !== "all" && it.dataset.group !== tab;
      });
    }
  }

  if (!customElements.get("platinum-screensaver-card")) customElements.define("platinum-screensaver-card", RetroScreenSaverCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "platinum-screensaver-card",
    name: "Platinum Screen Saver",
    description: "Mac OS 9 Launcher-style window that switches background effects on and off.",
  });
})();
