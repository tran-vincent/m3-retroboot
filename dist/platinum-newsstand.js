// Platinum Newsstand: a Mac OS 9-style Google News and RSS reader, as a Finder app.
//   Curated topics (Today's News, National, World, Technology, Sports, Interests, Business,
//   Entertainment, Science, Gaming, Health) come from Google News for the chosen Location;
//   "RSS Feeds" holds your own feeds (Add Feed… / Remove), saved to your Home Assistant user.
//   Double-click a folder to open its stories in a window; double-click a story to read it.
// Feeds are fetched by Home Assistant through the M3 Newsstand integration
// (custom_components/m3_newsstand), because browsers block dashboards from reading them.
// Needs platinum-finder.js and platinum-apps.js. Pixel art copied from Newsstand screenshots.
// To undo: delete this resource.
//
// ── DEVELOPER NOTES ─────────────────────────────────────────────────────────────────────────
//
// How it loads: a dashboard resource (JavaScript module) at /local/m3-retroboot/platinum-newsstand.js?v=N.
// Depends on: platinum-finder.js, platinum-apps.js, and the m3_newsstand custom integration
//     (feed fetcher).
// Provides (window globals): window.__m3Newsstand.
// Uses (from other files): window.__m3AppsApi, window.__m3Finder.
// Listens for events: m3-finder-ready.
// Saved settings (localStorage / Home Assistant user data): m3-news-location, m3-newsstand.
//
// Code map (in file order):
//   loadFeeds — Reads your RSS feed list from Home Assistant user data.
//   saveFeeds — Saves your RSS feed list.
//   fetchFeed — Fetches a feed through the m3_newsstand integration.
//   parseFeed — Parses RSS/Atom into plain-text items (never HTML).
//   coverage — Formats Google News coverage lines as "headline — source".
//   plainText — Strips markup from feed text.
//   itemRow — One story row.
//   folderRow — One folder row.
//   showItems — Fills the right pane with stories or folders.
//   openFeed — Opens a feed's stories in their own window.
//   openArticle — Opens one story (Open Full Story = http(s) links only).
//   newsstand — The main Newsstand window (header, Location, topics).
//   addFeed — Add Feed…: asks for an address and checks it is a feed.
//   removeFeed — Removes the selected feed.
//   setup — Registers the app with the Finder.
//
// Debugging:
//   • Feeds come from /api/m3_newsstand/feed; a 401/404 means the integration isn't installed
//     or loaded.
//   • Your feed list is frontend user data key m3-newsstand; Location is localStorage
//     m3-news-location.
//   • Edit this file, then bump its ?v= number under Settings > Dashboards > Resources and hard
//     refresh (Shift+Reload, or right-click the desktop > Reload).
//   • Browser console (F12 / Cmd+Option+I): errors from this file name it in the stack trace.
// ──────────────────────────────────────────────────────────────────────────────────────────────

(() => {
  if (window.__m3Newsstand) return;
  window.__m3Newsstand = true;

  const FONT = "var(--m3-titlebar-font, 'RetroBoot System', 'Chicago', Charcoal, Geneva, Verdana, sans-serif)";
  const SMALL = "'RetroBoot Small', Geneva, Verdana, sans-serif";
  const F = () => window.__m3Finder;
  const H = () => (F() && F().hass && F().hass()) || (document.querySelector("home-assistant") || {}).hass;
  const lsGet = (k, d = "") => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };

  // ---- Pixel art (copied from the Newsstand screenshots at 1x) ---------------------------------------
  // Each piece: palette of hex colors and rows; a row character (or pair, when "wide") is a palette
  // index, "." is transparent. x/y place the 16px topic icons inside their 24px slot.
  const ALPHA = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ@$%&*+-=<>?!^~;:_|/";
  const ART = {
    today: { x: 5, y: 5, w: 15, wide: false, pal: "dfd8db,2b2b2b,272627,222222,373737,e0dade,dad5d9,302f2f,d5ced4,f1ebeb,e7e0e5,eee7ec,d0cbcf,4a494b,85434e,7b410f,460c09,cbc5c7,1c1c1c,fcf3f5,6e2e00,1c0000,141517,ecebed,eeeeee,ded5d4,efe9ee,434144,dddddd,f7eef0,fdf8fa,fffeff,b8b2b5,918b8f,edecee,d3d3d4,e6e6e7,1e1e1e,565555,f0eaee,bbbbbb,f3ecef,676667,101010,c5c1c0,999999,ebe5ea,f3f2f3,000000,ccc8cb,888888,080909,aea9ac,b2adb0,999497,827e7e",
      px: [
        ".012222345.....",
        "6789aaabcda....",
        "1cefgggfeh16...",
        "ijklllllg5d1...",
        "mnoegggephq6r..",
        "i5saaatuvwrx575",
        "i08yzAvojwBCDma",
        "i08aEhFojw3GaH5",
        "i58aIhDojwdJErK",
        "i08aIh5LDEwm2..",
        "MbaKIN5aKx2KK..",
        "1IIbczKcOGm....",
        ".3PQRSxTHmK....",
        "...1i312K......",
        "t..6ca.8.......",
      ] },
    national: { x: 4, y: 4, w: 16, wide: false, pal: "888888,080909,999497,827e7e,5e5d5e,fcfcfc,676667,797878,918b8f,999999,747374,eeeeee,1c1c1c,a9a5a8,fdfdfe,fefefe,aea9ac,fefcfe,c5c1c0,dddddd,716d6f,a7a09d,141517,fffeff,bbbbbb,a4a3a8,b8b2b5,e7e0e5,565555,b1b1b5,d3d3d4,d5ced4,777677,939293,ebe5ea,434144,4a494b,302f2f,101010,dfd8db,e0dade,ccc8cb,272627,000000,989698,f3ecef,0d0e12,373737,222222,cbc5c7",
      px: [
        "......012.......",
        ".....34567......",
        "....89aab30.....",
        "...878cdef30....",
        "..888cghbijka...",
        ".23lmgnbopqr72..",
        "s7bt0eb66uvw83xy",
        "iz6bbb6k7007kp33",
        "A4B6ba40377akbA3",
        "zxbC6bak33kkbi12",
        "AzDECkbakakbFG0.",
        "isHIJCkbk6biK2..",
        "4Lq40Jm7bJFM3...",
        ".pBiL8J17r12....",
        "..xH4LszzA0.....",
        "....NHKCH3......",
      ] },
    world: { x: 4, y: 4, w: 16, wide: false, pal: "e7e0e5,272627,101010,1c1c1c,1e1e1e,141517,2b2b2b,ebe5ea,00a100,9be4e8,b2f7f6,0d0e12,202020,565555,003906,006900,00d900,23f900,56afe9,e4fffe,00cb00,00d4ff,0093ff,302f2f,080909,002fe8,8eff00,92f0d4,92dbff,7acbfc,000000,0068fb,5b90be,00d2ff,1632a0,0051bd,009838,0082bc,373737,222222,006d3c,010c15,2e303b,2f2e3e",
      px: [
        "...0012345607...",
        "...65889aa9bc0..",
        ".0defghigajg8c..",
        ".6ffghhhk8almfn.",
        "7opkhqihgrsimhe7",
        "6ppgqqhgajatlhf4",
        "upp8hvwhsastxqfu",
        "bypz8zAklttxig82",
        "bpppz8Bmixlmmvyb",
        "uyppvvkhqqmmvvpu",
        "Cyypppvghhh8vppD",
        ".2yyppp8gghgEpFu",
        ".5yyyppp88g8yy3.",
        ".05yyyppf8fyyG0.",
        "..714yyyffyDCu..",
        ".....Cbb2bH7....",
      ] },
    tech: { x: 4, y: 4, w: 16, wide: true, pal: "f4e7e2,f8b88d,ff9f00,fae700,ffca84,ff8200,f9edde,ff8b43,fbe7c0,f4d8e4,b2f7f6,ffc8b1,ffc11a,bebcb1,95a4ab,56afe9,ff4000,ffe3a0,d4dbdb,5b90be,434144,4a494b,f5a000,fdae52,233e45,000000,080909,373737,777677,d7d032,f69a94,e3e2e2,dedae5,c5d484,ffcb4b,e3ddd3,0d0e12,141517,999999,ded5d4,e0dade,f0c9ca,ffaf00,dec7c5,010c15,101010,7c8b99,eb5f58,f1f0f2,bcb1a9,c8c8c7,d0cbcf,b1b1b5,d3d3d4,df955b,e0c0b4,efe9ee,ebe5ea,eee7ec,e7e0e5,bbbbbb,b8b2b5,c5c1c0,d7e6c6,f0eaee,f3ecef,dfeaf0,f1ebeb,f8f7ff,b8a5a1,cdaf9a,ebeaeb,fffbe9,fcf3f5,d1e5ec,d7d3fe,dc9700,c82600,fafcfe,ffdf74,d58000,d5b0c6,cc5500,de8b85",
      px: [
        "........000102030405............",
        "....0607050308090a0500..........",
        "..0b020c0b0d0e0f080g............",
        "0b020h0i0j0k0l0e0h0m............",
        "070n0a0o0p0q0r0s0b0t............",
        "0u0h0v0q0p0p0p0l0w0x............",
        "070y0z0A0p0p0B0C0D0E............",
        "0F0G0H0I0J0K0a0h0L0D............",
        "0M0N0O0j0i080u0L010P0Q0P0R......",
        "..0E0S0b0u0L070T0v0U0V0W0X0Y0Z0w",
        "....0L050S0@0$0v0%0&0X0*0+0-0M0H",
        "....0=0<060*090%0>0U0V0H0y0?0!05",
        "....0F0g0G0z0V0a0^0~040g050c0;0L",
        "......0b0:0204000_0M0|050/0L10..",
        "........090L1105090b0S0L0@......",
        "............0E120S0u0F..........",
      ] },
    sports: { x: 4, y: 4, w: 16, wide: false, pal: "ccc8cb,a4a3a8,827e7e,918b8f,aea9ac,e0dade,dad5d9,989698,999999,1c1c1c,000000,4a494b,aaaaaa,d3d3d4,888888,f7f6f7,eeeeee,e3e2e2,373737,676667,dddddd,777677,e7e0e5,e6e6e7,c5c1c0,dfd8db,5e5d5e,eaeaea,fbfafb,fefefe,080909,cccccc,adadae,565555,0d0e12,bbbbbb,939293,101010,747374,2b2b2b,302f2f,efeff0,f8f8f9,b9b7b8,f7f7f7,a7a09d,c8c8c7,e9e9ea,f5f5f6,434144,f4f4f4,ededed,b8b2b5,f3f3f3,fdfdfe,141517,b2adb0,716d6f,cbc5c7",
      px: [
        ".....012345.....",
        "...6789aabc8....",
        "..defghijggkl...",
        ".megfngopgngh3..",
        ".qqgrngo6sntnu0.",
        "puavgggj8gggjaq0",
        "4ai88wxayezAjaB3",
        "CCgg6qaDBa1znzEq",
        "AggngFBaajGoHIJ2",
        "HKgLMGbNDCnHzpe1",
        "m7gggeKgnj7OPKe6",
        ".QeHA1RoKoje8xm.",
        "..jaawdHHgqaao..",
        "...CabSkgduTU...",
        "....oVe38V25....",
        ".....W72eJ6.....",
      ] },
    interests: { x: 4, y: 4, w: 15, wide: false, pal: "f4d8e4,ebe5ea,e3ddd3,cee87b,dc9700,c82600,cc5500,e0c0b4,f7eef0,cdaf9a,ff4000,d58000,c5a800,a5aa6e,7c8b99,009838,afbdb3,d0cbcf,cbc5c7,816f4f,6e2e00,f20000,bc6967,c29d82,006d3c,434144,af0000,e3e2e2,eeeeee,a5ccd0,b8a5a1,e4fffe,8293bb,233e45,d5ced4,924a06,486cab,0068fb,7d6d87,ff8200,ba2a20,dad5d9,c5c1c0,827e7e,99581f,0093ff,0051bd,d7d5c7,f4e7e2,1632a0,ee8a5c,fae700,978411,9f5d96,4a494b,b0c1dd,939293,ffaf00,85434e,9ec0f7,d1d2e7,dfeaf0,fffbe9,dedae5,7b410f,d1e5ec,b1713f,fdae52,ff8b43,56afe9,e6e6e7",
      px: [
        ".......00......",
        "...12345678....",
        ".9aa66bccdefffg",
        "hijkllmndffopkq",
        "rstookuv8wx6ala",
        "hygffzlzABCDDEE",
        "FGHofIaEBJCazk6",
        "..yKoklEJJp5EaD",
        ".LMJBjbkNBpaaaO",
        ".AAKBdPQKJRlEST",
        ".JKUAjPVJJp5WBX",
        ".YKZ@IbQKKSDmB1",
        "..$hsOa%KJmam1.",
        "....&*aaJBW+...",
        ".....1-5K=<....",
        ".......ih......",
      ] },
    business: { x: 4, y: 3, w: 16, wide: false, pal: "f7eef0,f9edde,ffe3a0,ffcb4b,ffc11a,fbe7c0,fdae52,ffaf00,ffca84,f5a000,f18f00,ffdf74,ffc8b1",
      px: [
        ".....011110.....",
        "...2344433335...",
        "...67444444472..",
        "...899999999973.",
        "....59aa9999799.",
        "...17aaa9999965.",
        "...2aaaa977795..",
        "..874437aaaaa73.",
        ".b744b247aa97778",
        "1444442347a999ac",
        "2444443237a7798.",
        "2444443b47a99a8.",
        "2444444437aaa94.",
        "034444434a999991",
        ".133333499999621",
        "..5344685111....",
        "..0155100.......",
      ] },
    entertainment: { x: 5, y: 4, w: 14, wide: false, pal: "cbc5c7,a4a3a8,e0dade,d3d3d4,cacb74,a5aa6e,816f4f,999999,b1b1b5,72695e,fdfea7,5e5d5e,ebe5ea,ccc8cb,434144,4a494b,c5d484,d0cbcf,373737,827e7e,fffff7,ffffd1,dad5d9,2b2b2b,141517,b3ba94,9e8b62,c5c1c0,888888,302f2f,222222,918b8f,1e1e1e,272627,1c1c1c,dfd8db,0d0e12,080909,565555,101010,000000,676667,202020,aaaaaa,747374,797878,dddddd,a7a09d,777677,e7e0e5",
      px: [
        "......012.....",
        ".....34567....",
        "....89aaa5bc..",
        "...defaaaagfc.",
        "..hffijklaa4b.",
        ".mffbnopklaaqr",
        ".sebttuupkaaaj",
        ".vfintiuwsaaa5",
        "reintitixyejqz",
        "intiititttAB1.",
        "CoxiittienDf..",
        "hEuniitfjCni3.",
        ".7EuxunfFCfGF.",
        "..HAEEuCeeIJfK",
        "...mvsfGnyF...",
        "......zLsMbN..",
      ] },
    science: { x: 2, y: 4, w: 19, wide: false, pal: "c5cbdf,486cab,8293bb,dad5d9,d5b0c6,e0dade,f4d8e4,5b90be,d5ced4,b0c1dd,dedae5,f0c9ca,d03b7f,cc0067,9f5d96,e7e0e5,0051bd,b59bbc,79b7d8,dec7c5,85434e,7c8b99,918b8f,eeeeee,d1d2e7,fdfdfe,eb5f58,ebe5ea,bc6967,dfd8db",
      px: [
        ".............0.....",
        "............01.....",
        "............123....",
        "............1405...",
        "...........61789a6.",
        "........bcccdc14ecf",
        ".......4ce47ecdccf.",
        ".......c747b7g.....",
        "......6ehi47h1.....",
        "......jk9hi477.....",
        "...fi17cl9m71f.....",
        "..9171711171a......",
        "..8a1n1ceof........",
        ".....2p1q..........",
        "r.....2s4..........",
        "......be...........",
        "......4t...........",
      ] },
    gaming: { x: 4, y: 4, w: 16, wide: false, pal: "ebe5ea,0d0e12,2b2b2b,000000,373737,101010,302f2f,1e1e1e,141517,272627,222222,777677,676667,dddddd,080909,565555,e0dade,5e5d5e,434144,1c1c1c,e7e0e5,af0000,f20000,460c09,202020,999497,010c15,003906,1c0000,827e7e,888888,dad5d9",
      px: [
        "......0110......",
        ".......230......",
        ".......45.......",
        ".......67.......",
        ".......48.......",
        "......09a.......",
        "....00ba9c3.....",
        "...d82a28e8f30..",
        "ghij669a5ee776ck",
        "86lmn446o55j8aa8",
        "57nn99646o7aajee",
        "p8qr8jaoa7878est",
        ".3e8j8j8j855e3e.",
        ".41e5eej5e13e12.",
        "..0ko8j553e8k0..",
        "......u5jhvk....",
      ] },
    health: { x: 6, y: 4, w: 12, wide: false, pal: "cfdbb8,e7e0e5,00a100,006900,52ad37,827e7e,e9e9ea,c5c1c0,e0c0b4,bac993,9e8b62,ebe5ea,f0c9ca,eb5f58,f20000,d03b7f,f4d8e4,ff4000,f69a94,e9ada9,de8b85",
      px: [
        "..00...1....",
        "..234.15....",
        "..64247.....",
        "...89a1.b...",
        ".cdeeeeeef..",
        "ghieeeeeeee.",
        "deeeeeeeeeec",
        "eeeeeeeeeeej",
        "eeeeeeeeeeej",
        "deeeeeeeeeeg",
        "ceeeeeeeeee.",
        ".eeeeeeeeek.",
        ".ieeeeeeee..",
        "..eeeeeeei..",
        "...eeddej...",
      ] },
    rss: { x: 4, y: 4, w: 16, wide: false, pal: "efeefa,f6e5d2,f4ded2,f2e7e8,ffa521,fbc085,fe9000,fed1a4,ffc329,efedef,fcdfb7,f3edf0,f7eadf",
      px: [
        "..00000.........",
        "..1222300.......",
        "0144444520......",
        "0266666647.0....",
        "0284846666590...",
        "..1a21a86665b0..",
        "03844453566670..",
        "02666664c566430.",
        "024446664346670.",
        ".3221746657665..",
        "..74477664246430",
        "0246643464a46430",
        "0146642464a46430",
        "..744a244528453.",
        "...33.3333.333..",
        "...00..00...0...",
      ] },
    header: { x: 19, y: 0, w: 48, wide: true, pal: "d3d3d4,e9ada9,d7d3fe,e0c0b4,e0a273,e6b085,ded5d4,99581f,460c09,6e2e00,f8b88d,d8c8eb,b1713f,7b410f,9e8b62,a4a3a8,816f4f,924a06,eb5f58,af0000,a7a09d,7c8b99,d1e5ec,bebcb1,c5c1c0,999999,ba2a20,bc6967,f0c9ca,c98654,e4fffe,dfd8db,97958d,de8b85,777777,e6e6e7,d0cbcf,bbbbbb,b9b7b8,aea9ac,888888,a5ccd0,adadae,c3d5d3,feffff,e3ddd3,bcd1cf,c8c8c7,f4e7e2,e3e2e2,918b8f,b8b2b5,cdaf9a,f69a94,c29d82,bcb1a9,b1b1b5,9b6425,b8a5a1,dec7c5,dfeaf0,df955b,8ac6d4,dddddd,7acbfc,72695e,e8f1f0,9be4e8,9ad7e8,b7deed,79b7d8,56afe9,92dbff,cde29e,a6da48,cfdbb8,99c23d,5b90be,ffc8b1,9fcf43,a1e94a,d4dbdb,978411,89a433,c5d484,f4f4f4,cee87b,719021,beec4c,b6e639,b3ba94,e0dade,d7e6c6,bac993,d1d2e7,d7d5c7",
      px: [
        "..................................00............................................................",
        "....................................00........01................................................",
        "................................0002......0304040503............................................",
        "......................................0604050708090a0406..................0b....................",
        "....................................04050c0d0e0f0g080h0a04..............0i0j..06................",
        "................................05050c0k0l0m0n0o0p0f0d080c0a05......010j0j0j0q0r................",
        "............................0s040t0t0u080v08060o0n0n0w0p090804040s0j0j0j0j0q0j0x................",
        "........................0604050c0y0p0d0z0A060B0C0n0n0o0D0w0E0d0i0j0j0j0j0r0s0j0x................",
        "......................040a0c090F0G0E0E0A0o0C0B0B0n0n0n0n0H0i0j0j0j0j0j0I0I0J0j0x................",
        "..................03050t0d0c0K0G0G0B0L0C0B0B0B0n0n0n0o0x0j0j0j0j0j0v0j0M0j0N0j0x................",
        "..............0A05050d070o0p0O0P0G0G0C0B0B0B0n0n0o0o0q0j0j0j0j0Q0x0I0M0i0I0R0j0x................",
        "..............0S09040a030B0o0T0E0p0U0C0B0n0n0n0n0r0j0j0j0j0q0s0j0I010I0j0j0j0V0W................",
        "..............0e0d0d0d0a040n0B0o0D0D0n0n0n0n0n0n0r0j0j0j0I0j0I0j0I0i0j0j070V0V0t................",
        "................0d0d0d090c0a040n0n0n0n0n0n0n0n0L0i0j0I0M0X0q010R0j0j0q0V070V0d..................",
        "................0d0d090d0d090t0a040B0n0n0n0n0K0j0j0j0I010I0q0i0j0q0V070h0h0j07..................",
        "................0d0h0d090d0d0d0d04040Q0B0n0n0K0j0j0j0u0j0x0j0j0V07070h0F0Y0j0j..................",
        "................0d0h0d0d0d090d0d090h0a040n0B0K0j0j0j030j0j070V0V0h070j030z0i0j0s................",
        "................0d070d0d0d0d09090d0d090c0a040K0j0j0j0j0q0V070V0j0u0I0j0j0u0u0j0j................",
        "................0d0h0d0d0d0d0d0d090d0d0d090Z0a0j0j0q0V070V0V0r0j0i0N0x0j0i0N0r0q................",
        "................0d0h0Q090d0d0d0d0d0d090d0d0d0d0j070V070h0j0u0u0j0j0u0u0j0j0u0d..................",
        "................0d0h0Q0@0l090d0d0d0d0d0d090d0d0h07070w0$0j0j0u0z0j0j0Y0q0q0d0c..................",
        "................0d0d0Q0@0F0%0&0d0d0d0d0d0d0909070h0j010z0q0j0X0Y0q0j0*0+0T0d0V..................",
        "................0d0h0Q0H0K0F0F0d0d090d0d0d0d0d090q0j0j0u0u0j0j0Y070p0H0K0k0h0V..................",
        "................0d0d0Q0@0@060-0d090F090d0d0d0d0d0q0j0j0r0N0r0j0n0=000@0@0k0d0V..................",
        "................0d0h0Q0<0@0@0-0d090K0@0l090d0d0h0V0h0j0j0u0707070-0F0@0@0W0d0V..................",
        "................0d0h0Q0@000<0-0d09060@0K0<0&0d0h0V0V0j0j0c0h07070-0<060<0k0h0V..................",
        "................0d0d0Q0>0>000-0d090F00000@0-090d07070V0h0g0?0d070=0K0<0>0k0d07..................",
        "..............0!0d0h050>0>0<0%0d090K0@0F000+0907070h0h0-0<0=0d070>0<0>0%040d0V0^................",
        "..........0~0;0^0d0h090c0$0>0>0d09060<0F0@0+090d070:0>0K0F0Y0d070>0>0_07070d0V0^0|0!............",
        "......0J0|0|0|0^0d0h0d0d09040=0d090F0F060<0-090h0h0<0@0J0K0=0d070m0t0h07070d070^0|0|0;0~........",
        "....0^0|0|0|0|0/0d070d0d0d090h0d090F0<0@0F0-090h0h100K0H0F0=0d0V0h070707070h070^0|0|0|0|0|0J....",
        "0~0;0|0|0|0|0|110Z0c0d0d0d0d0d0d0d0s0>0@0>0%090d0h0F0F0K0F0Y0d0707070707070d0a120|0|0|0|0|0|13..",
        "0|0|0|0|0|0|0|110907040c090d0d0d0d090t0N0>0%090h0h0F0@0v0@0=0d0707070707070d0h110|0|0|0|0|0|0|0~",
        "0|0|0|0|0|0|0|12090d090c0407090d0d0d0d0d050?090d0h100@0K0@0-0d07070707070h0h0h0;0|0|0|0|0|0|0|13",
        "0^0|0|0|0|0|0|0|0/11090d0d0t0Z0d0d0d0d0d090h090d0h0@0<0F0F140d070707070V0^0^0^0|0|0|0|0|0|0|0|15",
        "120^0|0|0|0|0|0|0|0|0/0d09090h040t090d0d0d0d0d070h0<0<0M0N0*0d07070h0;0^0|0|0|0|0|0|0|0|0|0|0^15",
        "16160;0^0|0|0|0|0|0|0|0^0|090d090V040c090d0d0d0d0h0N0z0N0N0*0d0h120/0|0|0|0|0|0|0|0|0|0|0|1718..",
        "..1916160|0|0|0|0|0|0|0|0|0/12090d090t040h090d0h0d0z0N0N0N0Y070/0|0|0|0|0|0|0|0|0|0|0;171717....",
        "......1216120^0|0|0|0|0|0|0|0|170V090d0d0t0t0d0h0h0z0N1a0A0|0|0|0|0|0|0|0|0|0|0|0;0^171702......",
        "........061616120^0|0|0|0|0|0|0|0|0/0d0d090h0Z0d0t0J0b0|0|0|0|0|0|0|0|0|0|0|0|0^17181b..........",
        "............0o16160;0^0|0|0|0|0|0|0|0^0;090d090t0d1c0|0|0|0|0|0|0|0|0|0|0|0|17170!..............",
        "................1916120|0|0|0|0|0|0|0|0|0/12090h0h0^0|0|0|0|0|0|0|0|0|0|171715..................",
        "....................1216120^0|0|0|0|0|0|0|0|0/110/0|0|0|0|0|0|0|0|0;0^17181b....................",
        "......................061612120^0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0^17181b........................",
        "..........................1916120;0^0|0|0|0|0|0|0|0|0|0|0|0|0|171815............................",
        "..............................0;12120|0|0|0|0|0|0|0|0|0|0|0^1718................................",
        "..................................1212120|0|0|0|0|0|0|0^170^1d..................................",
        "....................................1e12120;0;0|0|0^0^0^0!......................................",
      ] },
    app: { x: 9, y: 7, w: 32, wide: true, pal: "f0ece9,eecbbd,f1e0d7,e8dbd0,d79d6d,945b24,ae825d,e7b997,fdf7f5,fefaf9,e0a87a,bd9c84,a2a09c,88715c,815f42,c9936d,e5adab,ba3831,e2857e,cd8851,97958d,918c85,c3c2c2,bbb6aa,999999,7b4a1e,884e19,c44f4a,b80000,e7bcb7,f6f6f6,7f7e81,bbbbbc,bfbdb3,b4b0a9,a08f78,b90000,dda47a,a16a33,afafaf,c6c8c5,bab8b6,d9a492,aaaaaa,b7b7b8,c76c69,a6290c,753e0f,d0b199,ad4a43,a04612,9e5b1b,d7cac3,d2c1ae,71390a,774110,9a5a30,e5e1d9,ab6f3e,e4ac81,c9b9a8,97561a,be2926,824612,daad8a,7a4314,9e5f23,7b3d07,fffbfb,dddddc,b2d4d6,a8cdd3,888888,b3caca,8d6846,9bccd4,8fc7d7,7ba9cb,a2500c,89c2d8,777777,9dcac9,79b8dd,eff9d9,9aaf5d,6bace2,c6d5d7,86b4c0,d2ed93,dbdbd2,bddb87,a3d044,93b63b,9fb9b5,8bbacd,9cbed1,a1d443,acd15a,d3eaab,9fd041,a0cf43,a5d148,9dce3f,9fce42,dfe8c5,8e7e22,c78048,9fc744,a1ce43,a9be61,98c13f,d4d5de,e5e4e5,abd948,7d9c32,9ac73e,8da835,bdea50,f9fdf0,dbd6d3,9eca43,dbf5a4,dedede,dbd4c7,ccd2c8,a1d04a,bbe944,c4ec6b,f4f6e5,becaa8,b4e148,ecf0e3,e5f7bc",
      px: [
        "................................................................",
        "................................................................",
        "............................000102..............................",
        "..........................030405060708............09............",
        "......................030a0b0b0c0d0e0f0109....0g0h0i02..........",
        "..................09070j0k0l0k0m0n0o0p0q0a020r0s0s0s0t..........",
        "..............0u0t0j0b0v0c0w0m0w0x0x0y0z0h0A0s0r0i0A0t..........",
        "............030B0C060D0w0E0F0w0F0x0x0i0s0s0s0r0G0G0r0t..........",
        "..........0604060y0H0c0D0I0w0x0x0f0h0s0A0J0g0t0i0r0K01..........",
        "..........0L0q0f0M0x0y0c0F0x0x0x0N0s0h0J0G0G0J0A0O0P0Q..........",
        "..........0R0S0T0U0f0M0x0x0x0x0b0A0J0t0J0i0A0O0P0O0U............",
        "..........0V0L0S0L0L0W0X0Y0x0x0J0s0J0J0h0K0P0Z0z0r0@............",
        "..........0V0T0T0L0L0L0$0W0%0Y0J0s0@0K0O0Z060r0r0Q0s0t..........",
        "..........0V0L0L0T0T0L0S0T0&0f0r0s0O0*0C0h0r0Q0s0g0J0g..........",
        "..........0V0q0c0e0+0T0T0L0S0&0O0P0C0N0r0Q0s0g0J0W0W0-..........",
        "..........0=0$0<0>0?0&0T0T0T0S0$0K0J0t0s0t0J0f0!0W0C............",
        "..........0V0q0>0<0>0e0^0&0T0&0L0K0s0t0J0J0I0m0~0d0C............",
        "..........0V0$0>0~0;0^060:0e0T0&0Z0A0J0f0_0>0~0;0W0C............",
        "..........0V0q0|0>0~0e060>0>0/0&0P0_0U0l0Z100>110d0C............",
        "........12130q0w0|140e060|150z0$0P0^16100Z11110|0C0*17..........",
        "....18191a1b0T0$061c0e060;0>0l0&0d1d0<0<0Z1e0z0C0Z0*1f1g1h0u....",
        "..1h1i1j1j1b0T0T0T0T0q06140>0l0$060<0>0>0Z0*0P0P0Z0*1f1j1j1k12..",
        "191l1m1j1a0q0C0W0$0T0T050o0;0v0&060~0>0>0Z0P0P0P0Z0C1b1j1j1i1k1n",
        "1g1j1i1j1a1o0L0q1p0q0T0T0T0C0z0&060>0;0~0Z0P0P0P0C0*1q1r1i1m1i19",
        "1s1i1i1j1j1i1t1o0$0U0W050T0T0&0&0d0;1u1v0Z0P1o1b1i1i1j1j1j1i1w17",
        "1s1x1y1i1m1m1i1m1b0p0&0W0C0L0T0&060V0V1v0Z1z1f1r1i1j1m1j1r1w1A1B",
        "..1n131z1y1j1j1j1j1i1z0q0q0W0C0&060V1C191D1j1i1j1i1i1j1w1A1E1B..",
        "....1F1G1x1b1i1j1i1j1i1f1o0L050W0f1H1I1j1i1i1j1j1i1a1J1K1B0u....",
        "........1L1M1z1b1i1j1i1i1f1t1o0&1z1i1j1j1j1j1r1k1N1K12..........",
        "............1O131z1D1i1j1j1i1f1t1j1j1r1j1j1j1w1J1P..............",
        "................1n131b1y1j1i1j1j1i1j1i1r1w1J1E1B................",
        "................................................................",
      ] },
    doc: { x: 2, y: 2, w: 12, wide: false, pal: "202020,fffeff,000000,ffffff,4a494b,b8b2b5,fcfcfc,fdfdfe,fbfafb,f9f9fa,f8f8f9,f7f6f7,f5f5f6,f3f2f3,000022,fefcfe,f4f3f4,f1f0f2,efeff0,fcfafc,f7f7f7,eeeeee,ecebed,ededed,ebeaeb,e9e9ea,1e1e1e,f3f3f3,e6e6e7,ededef,ebebec,e3e2e2,1c1c1c",
      px: [
        "000000000...",
        "0111111102..",
        "01111111032.",
        "011111110042",
        "011111111152",
        "011111111652",
        "011111178952",
        "01111168ab52",
        "011176abcd5e",
        "011f8abghi5e",
        "0fj9kcdhlm5e",
        "08acgdinop5e",
        "qbcrhlmpss5e",
        "qghitupssv5e",
        "qqqqwwwwwww2",
      ] },
    folder: { x: 2, y: 2, w: 15, wide: false, pal: "898989,0a0c1e,7a7679,000000,8286b0,aba6ff,49478f,0d0e10,787876,cec9ff,373837,676bba,101110,e8ddff,767578,d0cbff,8886ff,9a9aff,c3bdff,c8c3ff,827e7f,cbc9fd,d3ccff,767676,2d2d16,cdcbff,4d4c4d,2e2d68,243197,727171,f0ebed,b8b3b5,ece6ea,474552,6d6b6d,c5c1c1,cbc4c7,0a0a0a,424242,afaaad",
      px: [
        ".012...........",
        "345632.278.....",
        "39ab56c6de3e...",
        "39f4abgh5ij6k..",
        "3fflf4abg5m6n..",
        "39999994obi6e..",
        "399f9p9f9q6bn..",
        "399999999rr6e..",
        "39f999999rr6e..",
        "3f9999999rr6e..",
        "3g9p9f999rr6e..",
        "e3rg9f999rrstu.",
        "..e3rg99prrrovw",
        "....23rgixrsoyz",
        "......236rrroyA",
        "........e3BCkDw",
      ] },  };
  const artCache = {};
  const art = (id) => {
    if (artCache[id]) return artCache[id];
    const a = ART[id]; if (!a) return "";
    const pal = a.pal.split(","), step = a.wide ? 2 : 1;
    let r = "";
    a.px.forEach((row, y) => {
      const n = row.length / step;
      const at = (x) => row.substr(x * step, step);
      for (let x = 0; x < n;) {
        const c = at(x); let k = 1; while (x + k < n && at(x + k) === c) k++;
        if (!/^\.+$/.test(c)) {
          const i = step === 2 ? ALPHA.indexOf(c[0]) * ALPHA.length + ALPHA.indexOf(c[1]) : ALPHA.indexOf(c);
          r += `<rect x='${x}' y='${y}' width='${k}' height='1' fill='#${pal[i]}'/>`;
        }
        x += k;
      }
    });
    const w = a.w, h = a.px.length;
    return (artCache[id] = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' shape-rendering='crispEdges'>${r}</svg>`)}")`);
  };
  const artBox = (id, cls = "") => {
    const a = ART[id], d = document.createElement("i");
    d.className = "nsart " + cls;
    d.style.cssText = `width:${a.w}px;height:${a.px.length}px;background:${art(id)} 0 0 / ${a.w}px ${a.px.length}px no-repeat;`;
    return d;
  };

  // ---- Google News -----------------------------------------------------------------------------------
  const EDITIONS = [
    ["United States", "en-US", "US", "US:en"], ["United Kingdom", "en-GB", "GB", "GB:en"], ["Canada", "en-CA", "CA", "CA:en"],
    ["Australia", "en-AU", "AU", "AU:en"], ["India", "en-IN", "IN", "IN:en"], ["Ireland", "en-IE", "IE", "IE:en"],
    ["New Zealand", "en-NZ", "NZ", "NZ:en"], ["Deutschland", "de", "DE", "DE:de"], ["France", "fr", "FR", "FR:fr"],
    ["España", "es", "ES", "ES:es"], ["México", "es-419", "MX", "MX:es-419"], ["日本", "ja", "JP", "JP:ja"], ["Việt Nam", "vi", "VN", "VN:vi"],
  ];
  const edition = () => EDITIONS.find((e) => e[0] === lsGet("m3-news-location")) || EDITIONS[0];
  const qs = () => { const [, hl, gl, ceid] = edition(); return `hl=${hl}&gl=${gl}&ceid=${encodeURIComponent(ceid)}`; };
  const gTop = () => `https://news.google.com/rss?${qs()}`;
  const gTopic = (t) => `https://news.google.com/rss/headlines/section/topic/${t}?${qs()}`;
  const gSearch = (q) => `https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:7d")}&${qs()}`;
  const folders = (top, topic, list) => [{ name: top, url: () => (topic ? gTopic(topic) : gSearch(list[0])) }, ...list.slice(topic ? 0 : 1).map((q) => ({ name: q, url: () => gSearch(q) }))];
  const TOPICS = [
    { id: "today", name: "Today's News", url: gTop },
    { id: "national", name: "National News", url: () => gTopic("NATION") },
    { id: "world", name: "World News", url: () => gTopic("WORLD") },
    { id: "tech", name: "Technology", folders: () => folders("Top Technology News", "TECHNOLOGY", ["Amazon", "Apple", "Apple Watch", "Artificial Intelligence", "Cameras", "Cybersecurity", "Digital Privacy", "Drones", "Electronics", "Google", "Home Assistant", "iPad", "iPhone", "Mac", "macOS", "Microsoft", "Computers", "Samsung Galaxy", "Smart Home", "Smartphones", "Smartwatches"]) },
    { id: "sports", name: "Sports", folders: () => folders("Top Sports News", "SPORTS", ["NFL", "NBA", "MLB", "NHL", "Soccer", "College Football", "College Basketball", "Tennis", "Golf", "Formula 1", "Olympics"]) },
    { id: "interests", name: "Interests", folders: () => folders("Books", null, ["Books", "Cars", "Cooking", "Fashion", "Gardening", "Home Improvement", "Movies", "Outdoors", "Pets", "Photography", "Space", "Travel"]) },
    { id: "business", name: "Business", folders: () => folders("Top Business News", "BUSINESS", ["Economy", "Markets", "Personal Finance", "Real Estate", "Startups", "Jobs", "Cryptocurrency"]) },
    { id: "entertainment", name: "Entertainment", folders: () => folders("Top Entertainment News", "ENTERTAINMENT", ["Movies", "Music", "Television", "Streaming", "Celebrities", "Theater"]) },
    { id: "science", name: "Science", folders: () => folders("Top Science News", "SCIENCE", ["Space", "Environment", "Climate", "Physics", "Biology", "Archaeology", "Dinosaurs"]) },
    { id: "gaming", name: "Gaming", folders: () => folders("Top Gaming News", null, ["Video Games", "Nintendo", "PlayStation", "Xbox", "PC Gaming", "Esports", "Retro Gaming"]) },
    { id: "health", name: "Health", folders: () => folders("Top Health News", "HEALTH", ["Fitness", "Nutrition", "Mental Health", "Medicine", "Sleep"]) },
    { id: "rss", name: "RSS Feeds", rss: true },
  ];

  // ---- Your RSS feeds: saved to your Home Assistant user (frontend user data) ------------------------
  const KEY = "m3-newsstand";
  const DEFAULT_FEEDS = [
    { name: "9to5Mac", url: "https://9to5mac.com/feed/" },
    { name: "AppleInsider", url: "https://appleinsider.com/rss/news/" },
    { name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/index" },
    { name: "Cult of Mac", url: "https://www.cultofmac.com/feed/" },
    { name: "Daring Fireball", url: "https://daringfireball.net/feeds/main" },
    { name: "Home Assistant Blog", url: "https://www.home-assistant.io/atom.xml" },
    { name: "MacRumors", url: "https://feeds.macrumors.com/MacRumors-All" },
    { name: "The Verge", url: "https://www.theverge.com/rss/index.xml" },
    { name: "Wired", url: "https://www.wired.com/feed/rss" },
  ];
  let feeds = null;
  // Reads your RSS feed list from Home Assistant user data.
  async function loadFeeds() {
    if (feeds) return feeds;
    let v = null;
    try { const r = await H().callWS({ type: "frontend/get_user_data", key: KEY }); if (r && r.value) v = r.value; } catch (e) { /* fall back */ }
    if (!v) { try { v = JSON.parse(lsGet(KEY, "null")); } catch (e) { v = null; } }
    feeds = (v && Array.isArray(v.feeds)) ? v.feeds : DEFAULT_FEEDS.slice();
    return feeds;
  }
  // Saves your RSS feed list.
  function saveFeeds() {
    const value = { feeds };
    lsSet(KEY, JSON.stringify(value));
    try { H().callWS({ type: "frontend/set_user_data", key: KEY, value }).catch(() => {}); } catch (e) { /* local copy kept */ }
  }

  // ---- Fetching and parsing ----------------------------------------------------------------------------
  async function fetchFeed(url) {
    let r;
    try { r = await H().callApi("GET", `m3_newsstand/feed?url=${encodeURIComponent(url)}`); }
    catch (e) {
      const code = e && (e.status_code || e.status);
      if (code === 404) throw new Error("Newsstand needs the M3 Newsstand integration. Add it in Settings → Devices & services.");
      throw new Error((e && e.body && e.body.error) || (e && e.error) || "Couldn't load this feed.");
    }
    if (!r || r.error) throw new Error((r && r.error) || "Couldn't load this feed.");
    return parseFeed(r.text, r.url || url);
  }
  const txt = (el, sel) => { const n = el.querySelector(sel); return n ? n.textContent.trim() : ""; };
  // Parses RSS/Atom into plain-text items (never HTML).
  function parseFeed(xml, base) {
    const doc = new DOMParser().parseFromString(xml, "text/xml");
    if (doc.querySelector("parsererror")) throw new Error("This address isn't an RSS or Atom feed.");
    const atom = !!doc.querySelector("feed > entry, feed");
    const title = txt(doc, atom ? "feed > title" : "channel > title");
    const items = [...doc.querySelectorAll(atom ? "entry" : "item")].slice(0, 80).map((it) => {
      let link = "";
      if (atom) { const l = it.querySelector("link[rel='alternate']") || it.querySelector("link"); link = l ? l.getAttribute("href") || "" : ""; }
      else link = txt(it, "link") || txt(it, "guid");
      const enc = [...it.children].find((c) => c.localName === "encoded");
      const body = (enc && enc.textContent) || txt(it, atom ? "content" : "description") || txt(it, "summary");
      const when = txt(it, "pubDate") || txt(it, "published") || txt(it, "updated");
      const src = txt(it, "source");
      try { link = new URL(link, base).href; } catch (e) { /* keep as is */ }
      return { title: txt(it, "title").replace(/\s+/g, " ") || "(untitled)", link, body, when, source: src };
    });
    return { title, items };
  }
  // Google News items: an HTML list of "headline  source" links → "headline — source" lines.
  function coverage(html) {
    const d = new DOMParser().parseFromString(`<body>${html || ""}</body>`, "text/html");
    return [...d.querySelectorAll("li")].map((li) => {
      const a = li.querySelector("a"), f = li.querySelector("font");
      return [a && a.textContent.trim(), f && f.textContent.trim()].filter(Boolean).join(" — ");
    }).filter(Boolean).join("\n\n");
  }
  // HTML from a feed → plain text paragraphs (never inserted as HTML).
  function plainText(html) {
    const d = new DOMParser().parseFromString(`<body>${html || ""}</body>`, "text/html");
    d.querySelectorAll("script,style,iframe,object,embed").forEach((n) => n.remove());
    // Line breaks inside the feed's HTML are just spacing; real breaks come from tags below.
    const walk = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) n.nodeValue = n.nodeValue.replace(/\s+/g, " ");
    d.querySelectorAll("br").forEach((n) => n.replaceWith("\n"));
    d.querySelectorAll("p,div,li,h1,h2,h3,h4,h5,h6,blockquote,tr").forEach((n) => n.append("\n\n"));
    return d.body.textContent.replace(/[ \t]*\n[ \t]*/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  // ---- Styles --------------------------------------------------------------------------------------------
  const STYLE = `
    .nsart { display: inline-block; flex: none; }
    .nsw { display: flex; flex-direction: column; height: 100%; background: #dddddd; font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; color: #000; }
    .nsw .hd { flex: none; position: relative; height: 51px; border-bottom: 1px solid #aaa; box-shadow: 0 1px 0 #000;
      background: linear-gradient(90deg, #e0dade 0 95px, #cfcaff 240px, #cdc9ff); display: flex; align-items: center; }
    .nsw .hd .logo { position: absolute; left: 19px; top: 0; }
    .nsw .hd .ttl { position: absolute; left: 81px; top: 13px; font: 20px/24px ${FONT}; }
    .nsw .hd .loc { position: absolute; right: 40px; top: 14px; display: flex; align-items: center; gap: 7px; }
    .ns-pop { position: relative; display: inline-block; }
    .ns-pop select { appearance: none; -webkit-appearance: none; font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; color: #000; height: 20px; min-width: 144px; padding: 0 30px 0 6px;
      border: 1px solid #000; border-radius: 4px; background: linear-gradient(#f4f4f4, #dddddd); box-shadow: inset 1px 1px 0 #fff, 1px 1px 0 #888; cursor: pointer; }
    .ns-pop::after { content: ""; position: absolute; right: 1px; top: 1px; bottom: 1px; width: 21px; border-left: 1px solid #888; pointer-events: none;
      background: url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='7' height='11' shape-rendering='crispEdges'><path d='M3 0h1v1h1v1h1v1h1v1H0V3h1V2h1V1h1zM0 6h7v1H6v1H5v1H4v1H3V9H2V8H1V7H0z'/></svg>")}") center / 7px 11px no-repeat; }
    .nsw .bd { flex: 1; min-height: 0; display: flex; gap: 7px; padding: 1px 0 0; }
    .nsw .bd > .main { border: 1px solid #000; border-top: 0; background: #fff; }
    .nsw .bd > .main.left { flex: none; width: 167px; border-left: 0; }
    .nsw .bd > .main.left .pane { background: #eeeeee; }
    .nsw .bd > .main.right { flex: 1; min-width: 0; }
    .nsw .ft { flex: none; height: 15px; border-top: 1px solid #000; background: #dddddd; }
    .ns-list .row { position: relative; display: flex; align-items: center; height: 24px; border-bottom: 1px solid #fff; white-space: nowrap; cursor: default; }
    .ns-list .row .nsart { position: absolute; }
    .ns-list .row .nm { position: absolute; left: 46px; padding: 0 1px; }
    .ns-list .row.sel .nm { background: #000; color: #fff; }
    .ns-items .it { display: flex; align-items: center; gap: 7px; padding: 0 6px; height: 23px; white-space: nowrap; overflow: hidden; cursor: default; }
    .ns-items .it.fo { height: 20px; }
    .ns-items .it .t { overflow: hidden; text-overflow: ellipsis; }
    .ns-items .it.sel { background: #cdcdff; }
    .ns-items .msg { padding: 10px 12px; font: var(--m3-text-font, 12px ${SMALL}); line-height: 16px; color: #333; white-space: normal; }
    .ns-items .tools { display: flex; gap: 6px; padding: 6px; border-bottom: 1px solid #ccc; background: #f4f4f4; }
    .nsf { display: flex; flex-direction: column; height: 100%; background: #dddddd; font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; }
    .nsf .hd2 { flex: none; height: 49px; display: flex; align-items: center; padding: 0 16px; border-bottom: 1px solid #000; font: var(--m3-large-font, 12px ${FONT}); line-height: 16px; }
    .nsf > .main { flex: 1; min-height: 0; background: #fff; }
    .nsa > .main { flex: 1; min-height: 0; background: #fff; }
    .nsa .doc { padding: 6px 8px 14px; font: var(--m3-text-font, 12px ${SMALL}); line-height: 16px; white-space: pre-wrap; user-select: text; -webkit-user-select: text; cursor: text; }
    .nsa .doc b { display: block; font-weight: 400; margin-bottom: 14px; }
    .nsa .doc .meta { color: #555; margin: -8px 0 14px; }
    .nsa .doc .open { margin-top: 16px; }
  `;

  const isDbl = () => { let last = 0, k0 = null; return (k) => { const n = Date.now(); const y = k === k0 && n - last < 450; last = y ? 0 : n; k0 = k; return y; }; };
  const when = (s) => { const d = new Date(s); return isNaN(d) ? "" : d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
  const pane = (cls) => `<div class="main ${cls}"><div class="pane"></div><div class="vbar"></div></div>`;

  // One story row.
  function itemRow(it, onOpen, isSel, select) {
    const r = document.createElement("div"); r.className = "it" + (isSel ? " sel" : "");
    r.append(artBox("doc"));
    const t = document.createElement("span"); t.className = "t"; t.textContent = it.title; r.appendChild(t);
    r.title = [it.source, when(it.when)].filter(Boolean).join(" · ");
    r.addEventListener("click", (e) => { e.stopPropagation(); select(); });
    r.addEventListener("dblclick", (e) => { e.stopPropagation(); onOpen(); });
    return r;
  }
  // One folder row.
  function folderRow(name, onOpen, isSel, select) {
    const r = document.createElement("div"); r.className = "it fo" + (isSel ? " sel" : "");
    r.append(artBox("folder"));
    const t = document.createElement("span"); t.className = "t"; t.textContent = name; r.appendChild(t);
    r.addEventListener("click", (e) => { e.stopPropagation(); select(); });
    r.addEventListener("dblclick", (e) => { e.stopPropagation(); onOpen(); });
    return r;
  }
  // Fill a list pane with a feed's stories (loading message first).
  async function showItems(box, url, state) {
    box.innerHTML = `<div class="msg">Loading…</div>`;
    const token = (state.token = {});
    let feed;
    try { feed = await fetchFeed(url); } catch (e) { if (state.token === token) { box.innerHTML = `<div class="msg"></div>`; box.firstChild.textContent = e.message; } return null; }
    if (state.token !== token) return null;
    box.textContent = "";
    if (!feed.items.length) { box.innerHTML = `<div class="msg">No stories right now.</div>`; return feed; }
    const draw = () => {
      box.textContent = "";
      feed.items.forEach((it, i) => box.appendChild(itemRow(it, () => openArticle(it), state.sel === i, () => { state.sel = i; draw(); })));
    };
    state.sel = -1; draw();
    return feed;
  }

  // ---- Windows -------------------------------------------------------------------------------------------
  function openFeed(name, url, from) {
    F().window({
      key: `ns:feed:${url}`, title: name, w: 590, h: 360, minW: 320, os9: art("app"),
      build(c) {
        c.innerHTML = `<div class="nsf"><div class="hd2"></div>${pane("ns-items")}</div>`;
        c.querySelector(".hd2").textContent = name;
        showItems(c.querySelector(".pane"), url, {}).then((f) => { if (f && f.title && name === f.title) return; });
        return null;
      },
    }, from);
  }
  let artN = 0;
  // Opens one story (Open Full Story = http(s) links only).
  function openArticle(it, from) {
    F().window({
      key: `ns:art:${++artN}`, title: it.title.length > 60 ? it.title.slice(0, 58) + "…" : it.title, w: 450, h: 380, minW: 280, os9: art("doc"),
      build(c) {
        c.innerHTML = `<div class="nsa" style="display:flex;flex-direction:column;height:100%">${pane("")}</div>`;
        const doc = document.createElement("div"); doc.className = "doc";
        const b = document.createElement("b"); b.textContent = it.title; doc.appendChild(b);
        const meta = [it.source, when(it.when)].filter(Boolean).join(" · ");
        if (meta) { const m = document.createElement("div"); m.className = "meta"; m.textContent = meta; doc.appendChild(m); }
        const body = plainText(it.body);
        // Google News stories carry only a list of coverage (headline and source), not the text.
        const google = /news\.google\.com/.test(it.link);
        doc.appendChild(document.createTextNode(google
          ? `Coverage:\n\n${coverage(it.body) || body}`
          : (body || "This feed doesn't include the story's text.")));
        // Only ordinary web links (a feed could otherwise slip in a javascript: link).
        if (/^https?:\/\//i.test(it.link)) {
          const o = document.createElement("div"); o.className = "open";
          const btn = document.createElement("span"); btn.className = "btn sm"; btn.textContent = "Open Full Story";
          btn.addEventListener("click", () => window.open(it.link, "_blank", "noopener"));
          o.appendChild(btn); doc.appendChild(o);
        }
        c.querySelector(".pane").appendChild(doc);
        return null;
      },
    }, from);
  }

  // The main Newsstand window (header, Location, topics).
  function newsstand(from) {
    F().window({
      key: "app:newsstand", title: "Newsstand", w: 720, h: 470, minW: 520, os9: art("app"),
      build(c) {
        c.innerHTML = `<div class="nsw">
          <div class="hd"><span class="ttl">Newsstand</span><span class="loc"><span>Location:</span><span class="ns-pop"><select></select></span></span></div>
          <div class="bd">${pane("left ns-list")}${pane("right ns-items")}</div><div class="ft"></div></div>`;
        c.querySelector(".hd").prepend(artBox("header", "logo"));
        const sel = c.querySelector("select");
        for (const e of EDITIONS) { const o = document.createElement("option"); o.textContent = e[0]; sel.appendChild(o); }
        sel.value = edition()[0];
        sel.addEventListener("pointerdown", (e) => e.stopPropagation());
        const list = c.querySelector(".left .pane"), right = c.querySelector(".right .pane");
        let cur = TOPICS[0];
        const state = {};
        const drawList = () => {
          list.textContent = "";
          TOPICS.forEach((t) => {
            const r = document.createElement("div"); r.className = "row" + (t === cur ? " sel" : "");
            const a = artBox(t.id); a.style.left = `${22 + ART[t.id].x}px`; a.style.top = `${ART[t.id].y}px`; r.appendChild(a);
            const n = document.createElement("span"); n.className = "nm"; n.textContent = t.name; r.appendChild(n);
            r.addEventListener("click", (e) => { e.stopPropagation(); if (cur !== t) { cur = t; drawList(); show(); } });
            list.appendChild(r);
          });
        };
        const show = async () => {
          state.token = {}; right.scrollTop = 0;
          if (cur.url) { showItems(right, cur.url(), state); return; }
          let fs, sel2 = -1;
          if (cur.rss) fs = (await loadFeeds()).map((f) => ({ name: f.name, url: () => f.url, rss: f }));
          else fs = cur.folders();
          const draw = () => {
            right.textContent = "";
            if (cur.rss) {
              const tb = document.createElement("div"); tb.className = "tools";
              const add = document.createElement("span"); add.className = "btn sm"; add.textContent = "Add Feed…";
              const rm = document.createElement("span"); rm.className = "btn sm"; rm.textContent = "Remove";
              if (sel2 < 0) rm.style.opacity = ".5";
              add.addEventListener("click", (e) => { e.stopPropagation(); addFeed(() => show()); });
              rm.addEventListener("click", (e) => { e.stopPropagation(); if (sel2 >= 0) removeFeed(fs[sel2].rss, () => show()); });
              tb.append(add, rm); right.appendChild(tb);
              if (!fs.length) { const m = document.createElement("div"); m.className = "msg"; m.textContent = "No feeds yet. Click Add Feed… to add one."; right.appendChild(m); }
            }
            fs.forEach((f, i) => right.appendChild(folderRow(f.name, () => openFeed(f.name, f.url()), sel2 === i, () => { sel2 = i; draw(); })));
          };
          draw();
        };
        sel.addEventListener("change", () => { lsSet("m3-news-location", sel.value); show(); });
        drawList(); show();
        return null;
      },
    }, from);
  }

  // ---- Adding and removing your feeds ------------------------------------------------------------------
  function addFeed(done) {
    const A = window.__m3AppsApi;
    if (!A) return;
    A.alertBox({
      title: "Add an RSS Feed", text: "Type or paste the feed's address:", ic: A.NOTE, field: "https://",
      buttons: [{ label: "Cancel" }, { label: "Add", def: true, go: async (v) => {
        const url = String(v || "").trim();
        if (!/^https?:\/\/\S+\.\S+/.test(url)) { A.alertBox({ title: "That doesn't look like a web address.", text: "Feed addresses start with http:// or https://." }); return; }
        let name = url;
        try { const f = await fetchFeed(url); name = f.title || new URL(url).hostname; }
        catch (e) { A.alertBox({ title: "Couldn't add that feed.", text: e.message }); return; }
        await loadFeeds();
        if (!feeds.some((f) => f.url === url)) { feeds.push({ name, url }); feeds.sort((a, b) => a.name.localeCompare(b.name)); saveFeeds(); }
        done();
      } }],
    });
  }
  // Removes the selected feed.
  function removeFeed(f, done) {
    const A = window.__m3AppsApi;
    const go = () => { feeds = feeds.filter((x) => x !== f); saveFeeds(); done(); };
    if (!A) { go(); return; }
    A.alertBox({ title: `Remove "${f.name}"?`, text: "You can add it again later.", buttons: [{ label: "Cancel" }, { label: "Remove", def: true, go }] });
  }

  // ---- Register ----------------------------------------------------------------------------------------
  function setup() {
    const f = F();
    f.addStyle(STYLE);
    f.register({ id: "newsstand", name: "Newsstand", open: newsstand, icon: "mdi:newspaper-variant", color: "#c0392b", os9: art("app") });
  }
  if (window.__m3Finder) setup(); else window.addEventListener("m3-finder-ready", setup, { once: true });
})();
