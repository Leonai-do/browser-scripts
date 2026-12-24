// ==UserScript==
// @name         YouTube Lights Out
// @namespace    LeonAI
// @version      6.6.0
// @description  Leon Cinema: adaptive YouTube lighting, framing, playback and profiles.
// @match        https://www.youtube.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @noframes
// ==/UserScript==
(() => {
  "use strict";
  if (document.getElementById("leon-cinema")) return;
  const defaults = {
    darkness: 100,
    color: "#000000",
    mode: "Solid",
    intensity: 70,
    saturation: 120,
    spread: 55,
    smoothing: 80,
    blur: 0,
    fps: 5,
    center: false,
    size: 88,
    radius: 0,
    windowed: false,
    fullBands: false,
    fullMode: "Original",
    autoCrop: false,
    cropBars: false,
    cropAmount: 0,
    cropSides: 0,
    play: true,
    pause: true,
    scroll: true,
    outside: true,
    hideCards: true,
    revealCards: true,
    hoverDelay: 1500,
    hideWatermark: true,
    hideInfo: true,
    hideOverlays: true,
    wheelVolume: true,
    wheelSpeed: true,
    rememberSpeed: true,
    volumeStep: 5,
    speedStep: 0.1,
    savedSpeed: 1,
    bulbOpacity: 35,
    idleDelay: 2500,
  };
  const palettes = {
    Sunset: [
      [255, 104, 36],
      [188, 45, 27],
      [95, 24, 60],
      [255, 143, 48],
    ],
    Ocean: [
      [0, 97, 175],
      [0, 180, 185],
      [0, 31, 82],
      [0, 125, 168],
    ],
    Forest: [
      [32, 120, 65],
      [63, 145, 80],
      [6, 39, 27],
      [18, 88, 49],
    ],
    Space: [
      [38, 12, 86],
      [21, 16, 72],
      [4, 3, 14],
      [60, 20, 100],
    ],
    Fire: [
      [255, 122, 15],
      [220, 56, 0],
      [110, 16, 0],
      [255, 160, 23],
    ],
  };
  const modes = [
    "Solid",
    "Ambient",
    "Edge glow",
    "Smart scene",
    ...Object.keys(palettes),
  ];
  const get = GM_getValue,
    put = GM_setValue,
    clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const cfg = Object.fromEntries(
    Object.entries(defaults).map(([k, v]) => [k, get(k, v)]),
  );
  const fullModes = [
    "Original",
    "Ambient",
    "Edge glow",
    "Smart crop",
    "Follow lighting",
  ];
  if (get("fullMode", null) === null && cfg.fullBands)
    cfg.fullMode = "Follow lighting";
  function save(k, v) {
    cfg[k] = v;
    put(k, v);
  }
  function create(tag, parent, props = {}) {
    const el = Object.assign(document.createElement(tag), props);
    parent.append(el);
    return el;
  }
  function button(parent, textContent, onclick, id = "") {
    return create("button", parent, {
      textContent,
      onclick,
      id,
      className: id ? "" : "action",
    });
  }
  let player,
    video,
    active = false,
    expanded = false,
    away = false,
    origin = 0,
    frame,
    fade,
    idle,
    hover,
    sampler,
    toastTimer,
    blocked = false,
    loopA = null,
    loopB = null,
    looping = false,
    lastId,
    abort;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  create("style", document.head, {
    textContent: `
video[data-lc-zoom]{scale:var(--lc-zoom)!important;transform-origin:center!important}
html[lc-framed]{scrollbar-width:none!important;scrollbar-gutter:auto!important}
html[lc-framed] body :is(#below,#secondary,#masthead-container,ytd-mini-guide-renderer,#chat-container):not(:has(#movie_player)){visibility:hidden!important;pointer-events:none!important}
html[lc-framed] body :is(#full-bleed-container,#player-full-bleed-container){overflow:visible!important}
#movie_player[lc-active]{border-radius:var(--lc-radius)!important;overflow:hidden!important}
#movie_player[lc-center]{position:fixed!important;inset:50vh auto auto 50vw!important;transform:translate(-50%,-50%)!important;width:var(--lc-w)!important;height:var(--lc-h)!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;padding:0!important;margin:0!important;z-index:2147483644!important;background:#000!important}
#movie_player:is([lc-center],[lc-fit]) .html5-video-container{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;overflow:hidden!important;transform:none!important}
#movie_player:is([lc-center],[lc-fit]) video.html5-main-video{position:absolute!important;left:50%!important;top:50%!important;width:var(--lc-vw,100%)!important;height:var(--lc-vh,100%)!important;transform:translate(-50%,-50%)!important;object-fit:contain!important;max-width:none!important;max-height:none!important}
#movie_player:is([lc-center],[lc-fit]) .ytp-chrome-bottom{left:var(--lc-pad,12px)!important;width:calc(100% - 2 * var(--lc-pad,12px))!important;bottom:var(--lc-safe,0px)!important}
#movie_player[lc-cards]:not([lc-reveal]) :is(.ytp-ce-element,.ytp-endscreen-content,.ytp-videowall-still,.ytp-suggestion-set,.ytp-ce-covering-overlay),
#movie_player[lc-watermark] :is(.branding-img-container,.ytp-watermark,.ytp-branding-logo),
#movie_player[lc-info] :is(.ytp-cards-teaser,.ytp-cards-button,.ytp-cards-teaser-text),
#movie_player[lc-overlays] :is(.ytp-title,.ytp-chrome-top-buttons,.ytp-gradient-top){visibility:hidden!important;pointer-events:none!important}
`,
  });
  const host = create("div", document.body, { id: "leon-cinema" });
  host.style.cssText =
    "all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647";
  const root = host.attachShadow({ mode: "open" });
  create("style", root, {
    textContent: `
*{box-sizing:border-box}[hidden]{display:none!important}
#veil{position:absolute;inset:0;opacity:0;visibility:hidden;pointer-events:auto;transition:opacity .45s}
#veil div{position:absolute;inset:0;pointer-events:none;}
#dock,#toast{position:fixed;pointer-events:auto;user-select:none}
#panel{display:flex;flex-direction:column;overflow:hidden}
#panel main{overflow-y:auto;min-height:0;overscroll-behavior:contain;scrollbar-width:thin}
header,nav,label,footer,.row{display:flex;align-items:center;justify-content:space-between;gap:5px}
header,#bulb{cursor:grab;touch-action:none}
button,select,input{font:inherit;cursor:pointer;color:inherit;background:none;border:0;margin:0;min-width:0}
nav button,.row button{flex:1}
#close{font-size:17px;width:28px;height:28px}
#panel label.range{display:grid}
.range input{width:100%}
.action,select,input[type=text]{padding:7px 9px}
.row,.action{margin:4px 0}
input[type=text],#profiles{width:100%;border:1px solid #586260;border-radius:6px;user-select:text}
input[type=color]{width:46px;height:28px}
input[type=checkbox]{appearance:none;width:34px;height:19px;background:#505654;border-radius:12px;flex:none}
input[type=checkbox]:before{content:'';display:block;background:white;width:13px;height:13px;border-radius:50%;margin:3px}
input[type=checkbox]:checked:before{transform:translateX(15px)}
small{display:block;font-size:11px;margin:6px 0;line-height:1.5}
footer{font-size:10px;border-top:1px solid #353938}
#bulb{display:grid;place-items:center;padding:0;transition:opacity .25s}
#bulb:hover,#bulb:focus-visible{opacity:1!important}
#bulb.sleep{opacity:0!important;pointer-events:none}
#toast{top:10%;left:50%;transform:translateX(-50%);background:#161a19ee;color:white;padding:10px 16px;font:14px system-ui;pointer-events:none;border-radius:8px}
@media(max-height:460px){#panel footer{display:none}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}


#dock{font:13px "Segoe UI Variable","Segoe UI",system-ui;color:#eceeeb;--a:#9ee2c4}
#panel{width:min(364px,calc(100vw - 16px));max-height:min(508px,calc(100dvh - 16px));background:#191c1c;border:1px solid #424746;border-radius:13px;box-shadow:0 10px 36px #0006;animation:none}
#panel header{padding:10px 12px 9px 16px;gap:8px}
#brand{font-size:16px;color:#f2f3ef;font-weight:600;letter-spacing:-.45px;flex:1}
#brand:before{content:"";display:inline-block;width:12px;height:12px;border:2px solid var(--a);border-radius:50%;box-shadow:inset 4px 0 var(--a);vertical-align:-2px;margin-right:9px}
#panel #power{margin:0;padding:6px 9px;display:flex;gap:7px;align-items:center;font-size:12px;color:#e5e8e6;background:#292e2d;border-radius:6px}
#power:before{content:"";width:7px;height:7px;background:#999;border-radius:50%}
#panel #power.active{color:var(--a)}
#power.active:before{background:var(--a)}
#panel nav{background:none;margin:0;padding:0 10px;gap:0;border-radius:0;border-bottom:1px solid #383c3b}
#panel nav button{color:#b5bfba;background:none;padding:9px 1px;font-size:12px;border-radius:0;border-bottom:2px solid transparent}
#panel nav button.selected{border-color:var(--a);color:var(--a)}
#panel main{padding:3px 14px 6px 16px;scrollbar-color:#57605d transparent;overflow-anchor:none}
#panel details{border-color:#343938}
#panel details:last-child{border:0}
#panel details>summary{padding:8px 0;font-size:13px;letter-spacing:0;color:#d3dad7;font-weight:600}
#panel details[open]>summary{color:#fff}
#panel details>summary::after{content:"";width:6px;height:6px;border-right:1.5px solid #a8b2af;border-bottom:1.5px solid #a8b2af;transform:rotate(-45deg);margin-right:5px}
#panel details[open]>summary::after{content:"";transform:rotate(45deg)}
#panel section,#panel details[open]>*{animation:none}
#panel label{font-size:13px;color:#d5dcd9;min-height:33px}
#panel label.range{display:grid;grid-template-columns:40% 1fr 54px;align-items:center;gap:6px;margin:2px 0}
#panel label.range input{min-width:0;grid-column:2;grid-row:1;appearance:none;height:22px;background:transparent}
#panel label.range output{grid-column:3;text-align:right;color:var(--a);font:12px Consolas,monospace}
#panel input[type=range]::-webkit-slider-runnable-track{height:3px;border-radius:2px;background:linear-gradient(to right,var(--a) var(--fill),#47504e var(--fill))}
#panel input[type=range]::-webkit-slider-thumb{appearance:none;width:12px;height:12px;border-radius:50%;background:#e7eeeb;margin-top:-4.5px}
#panel input[type=checkbox]:checked{background:var(--a)}
#panel input[type=checkbox]:checked:before{background:#132822}
#panel label:has(:disabled){opacity:.6}
#panel :disabled{opacity:.8}
#panel select,#panel .action{background:#2b302f!important;border:1px solid #424947!important;border-radius:6px!important;color:#e7ebe9!important}
#panel .action:hover,#panel nav button:hover,#panel #power:hover{background:#363d3b!important}
#panel button:active,#close:hover{transform:none}
#panel :focus-visible{outline:2px solid var(--a)!important}
#panel small,#panel footer{color:#aab5b1}
#panel footer{padding:7px 16px;letter-spacing:.5px}
#bulb{background:#1d2221;width:42px;height:42px;border:1px solid #74807c;box-shadow:0 2px 8px #0004}
#bulb:before{content:"";width:16px;height:16px;border-radius:50%;border:2px solid #eee}
#bulb.lit:before{border-color:var(--a);box-shadow:inset 6px -2px var(--a)}
#veil.idle{cursor:none!important}
@media(max-width:350px){#panel nav button{font-size:10px}#panel label.range{grid-template-columns:1fr 60px}#panel label.range input{grid-row:2;grid-column:1/-1}#panel label.range output{grid-column:2}}

`,
  });
  const veil = create("div", root, { id: "veil" }),
    base = create("div", veil),
    edges = ["top", "right", "bottom", "left"].map((d) => {
      const e = create("div", veil);
      e.style.maskImage = "linear-gradient(to " + d + ",black,transparent)";
      return e;
    });
  const dock = create("div", root, { id: "dock", hidden: true }),
    bulb = button(
      dock,
      "",
      () => {
        if (!suppress) open(true);
      },
      "bulb",
    ),
    panel = create("div", dock, { id: "panel", hidden: true }),
    header = create("header", panel);
  create("span", header, { id: "brand", textContent: "Leon Cinema" });
  const power = button(header, "Lights on", toggle, "power");
  button(header, "×", () => open(false), "close").title = "Close settings";
  bulb.title = "Click for settings · Right-click for lights · Drag to move";
  bulb.setAttribute("aria-label", "Cinema settings");
  bulb.oncontextmenu = (e) => {
    e.preventDefault();
    toggle();
  };
  const nav = create("nav", panel),
    main = create("main", panel),
    footer = create("footer", panel);
  for (const textContent of ["ALT + L · LIGHTS", "ALT + H · SETTINGS", "v6.6"])
    create("span", footer, { textContent });
  const toast = create("div", root, { id: "toast", hidden: true });
  function notify(s) {
    toast.textContent = s;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), 1200);
  }
  let ax = get("dockX", 0.97),
    ay = get("dockY", 0.95),
    dragging = false,
    suppress = false;
  function position(reset = false) {
    if (dock.hidden) return;
    const dx = Math.max(0, innerWidth - dock.offsetWidth - 16),
      dy = Math.max(0, innerHeight - dock.offsetHeight - 16);
    let x = 8 + ax * dx,
      y = 8 + ay * dy;
    if (expanded && !reset) {
      x = clamp(dock.offsetLeft, 8, dx + 8);
      y = clamp(dock.offsetTop, 8, dy + 8);
    }
    if (!expanded && active && !dragging && player) {
      const r = player.getBoundingClientRect();
      if (
        x + 42 > r.left &&
        x < r.right &&
        y + 42 > r.bottom - 80 &&
        y < r.bottom
      )
        y = Math.max(8, r.bottom - 130);
    }
    dock.style.left = x + "px";
    dock.style.top = y + "px";
  }
  function open(v) {
    expanded = v;
    panel.hidden = !v;
    bulb.hidden = v;
    position(true);
    wake();
  }
  for (const handle of [header, bulb])
    handle.onpointerdown = (e) => {
      if (e.button || (handle === header && e.target.closest("button"))) return;
      const x = dock.offsetLeft,
        y = dock.offsetTop;
      handle.setPointerCapture(e.pointerId);
      handle.onpointermove = (m) => {
        const dx = m.clientX - e.clientX,
          dy = m.clientY - e.clientY;
        if (!dragging && Math.hypot(dx, dy) < 5) return;
        dragging = true;
        ax = clamp(
          (x + dx - 8) / Math.max(1, innerWidth - dock.offsetWidth - 16),
          0,
          1,
        );
        ay = clamp(
          (y + dy - 8) / Math.max(1, innerHeight - dock.offsetHeight - 16),
          0,
          1,
        );
        position(true);
      };
      handle.onlostpointercapture = () => {
        handle.onpointermove = null;
        if (dragging) {
          put("dockX", ax);
          put("dockY", ay);
          dragging = false;
          suppress = true;
          setTimeout(() => (suppress = false), 120);
        }
        wake();
      };
    };
  function wake() {
    clearTimeout(idle);
    bulb.classList.remove("sleep");
    veil.classList.remove("idle");
    idle = setTimeout(() => {
      if (active) veil.classList.add("idle");
      if (!expanded && !dragging && !bulb.matches(":hover,:focus-visible"))
        bulb.classList.add("sleep");
    }, cfg.idleDelay);
  }
  bulb.onpointerleave = wake;
  for (const n of ["pointermove", "pointerdown", "wheel", "keydown"])
    window.addEventListener(n, wake, { passive: true, capture: true });
  const tabs = {},
    fields = {},
    groups = [],
    folds = get("lcFold62", {});
  let tabName, section, group;
  function select(name) {
    for (const [k, t] of Object.entries(tabs)) {
      t.section.hidden = k !== name;
      t.btn.classList.toggle("selected", k === name);
    }
    main.scrollTop = 0;
    put("lastTab", name);
    position();
  }
  function tab(name) {
    tabName = name;
    section = create("section", main, { hidden: true });
    tabs[name] = { section, btn: button(nav, name, () => select(name)) };
    tabs[name].btn.className = "";
  }
  function heading(name) {
    const id = tabName + "/" + name.toUpperCase(),
      first = !section.children.length;
    const g = (group = create("details", section, {
      open: folds[id] ?? first,
    }));
    create("summary", g, { textContent: name });
    groups.push({ id, g, first });
    g.ontoggle = () => {
      folds[id] = g.open;
      put("lcFold62", folds);
    };
  }
  function field(k, title, min, max, unit = "", step = 1) {
    const label = create("label", group);
    create("span", label, { textContent: title });
    const type =
      k === "mode" || k === "fullMode"
        ? "select"
        : k === "color"
          ? "color"
          : min === undefined
            ? "checkbox"
            : "range";
    const e = (fields[k] = create(
      type === "select" ? "select" : "input",
      label,
      { title },
    ));
    if (type === "select")
      for (const m of k === "fullMode" ? fullModes : modes)
        e.add(new Option(m, m));
    else e.type = type;
    let output;
    if (type === "range") {
      Object.assign(e, { min, max, step });
      label.className = "range";
      output = create("output", label);
      e.ondblclick = () => {
        e.value = defaults[k];
        e.oninput();
      };
    }
    e.refresh = () => {
      if (type === "checkbox") e.checked = cfg[k];
      else e.value = cfg[k];
      if (output) {
        output.textContent = cfg[k] + unit;
        e.style.setProperty(
          "--fill",
          (100 * (cfg[k] - min)) / (max - min) + "%",
        );
      }
    };
    e.oninput = () => {
      save(
        k,
        type === "checkbox" ? e.checked : type === "range" ? +e.value : e.value,
      );
      if (k === "autoCrop" || k === "cropBars") {
        if (cfg[k]) save(k === "autoCrop" ? "cropBars" : "autoCrop", false);
        resetCrop();
      }
      if (k === "windowed" && cfg.windowed) save("center", true);
      if (k === "center" && !cfg.center) save("windowed", false);
      apply();
    };
  }
  function reset(keys) {
    for (const k of keys) save(k, defaults[k]);
    resetCrop();
    apply();
  }
  tab("Lighting");
  heading("Background");
  field("mode", "Lighting mode");
  field("color", "Background color");
  field("darkness", "Opacity", 0, 100, "%");
  field("blur", "Background blur", 0, 30, " px");
  const hint = create("small", group, {
    textContent: "Lower opacity to reveal background blur.",
  });
  heading("Ambient effects");
  field("intensity", "Intensity", 0, 100, "%");
  field("saturation", "Saturation", 0, 200, "%");
  field("spread", "Light spread", 10, 100, "%");
  field("smoothing", "Anti-flicker", 0, 95, "%");
  heading("Performance");
  field("fps", "Sampling rate", 2, 15, " FPS");
  const scene = create("small", group);
  button(group, "Reset lighting", () =>
    reset([
      "mode",
      "color",
      "darkness",
      "blur",
      "intensity",
      "saturation",
      "spread",
      "smoothing",
      "fps",
    ]),
  );
  tab("Cinema");
  heading("Player");
  field("center", "Center player");
  field("windowed", "Windowed fullscreen");
  field("fullMode", "Video fullscreen");
  create("small", group, {
    textContent:
      "Smart crop checks embedded bars. Follow lighting uses your current color or scene.",
  });
  field("size", "Player size", 30, 100, "%");
  field("radius", "Rounded corners", 0, 40, " px");
  const dims = create("small", group);
  heading("Black bands");
  field("autoCrop", "Automatic detection");
  field("cropBars", "Manual cropping");
  field("cropAmount", "Top / bottom", 0, 25, "%", 0.5);
  field("cropSides", "Left / right", 0, 25, "%", 0.5);
  const cropInfo = create("small", group);
  button(group, "Restore original framing", () =>
    reset([
      "center",
      "windowed",
      "size",
      "radius",
      "autoCrop",
      "cropBars",
      "cropAmount",
      "cropSides",
    ]),
  );
  heading("Distraction free");
  field("hideCards", "Hide end cards");
  field("revealCards", "Reveal on intentional hover");
  field("hoverDelay", "Hover delay", 500, 5000, " ms", 100);
  field("hideWatermark", "Hide watermark");
  field("hideInfo", "Hide information cards");
  field("hideOverlays", "Hide unnecessary overlays");
  tab("Playback");
  heading("Mouse controls");
  field("wheelVolume", "Wheel controls volume");
  field("volumeStep", "Volume step", 1, 15, "%");
  field("wheelSpeed", "Shift + wheel speed");
  field("speedStep", "Speed step", 0.05, 0.5, "×", 0.05);
  field("rememberSpeed", "Remember playback speed");
  const rateInfo = create("small", group),
    row = () => create("div", group, { className: "row" }),
    speeds = row();
  for (const v of [0.5, 1, 1.5, 2]) button(speeds, v + "×", () => rate(v));
  heading("A–B loop");
  const loopInfo = create("small", group),
    buttons = row();
  button(buttons, "Set A", () => {
    loopA = video.currentTime;
    loopB = null;
    looping = false;
    showLoop();
  });
  button(buttons, "Set B", () => {
    if (loopA === null || video.currentTime <= loopA + 0.1)
      return notify("Set A before B");
    loopB = video.currentTime;
    looping = true;
    video.currentTime = loopA;
    showLoop();
  });
  const loopButton = button(buttons, "Loop", () => {
    if (loopB === null) return notify("Set both points first");
    looping = !looping;
    if (looping) video.currentTime = loopA;
    showLoop();
  });
  button(buttons, "Clear", clearLoop);
  function clearLoop() {
    loopA = loopB = null;
    looping = false;
    showLoop();
  }
  function showLoop() {
    const stamp = (t) =>
      t === null
        ? "--:--"
        : Math.floor(t / 60) +
          ":" +
          String(Math.floor(t % 60)).padStart(2, "0");
    loopInfo.textContent = "A " + stamp(loopA) + " → B " + stamp(loopB);
    loopButton.textContent = looping ? "Stop" : "Loop";
  }
  tab("Auto");
  heading("Smart lighting");
  field("play", "Dim when playing");
  field("pause", "Restore when paused");
  field("scroll", "Restore when scrolling");
  field("outside", "Click outside to restore");
  heading("Interface");
  field("bulbOpacity", "Bulb opacity", 10, 90, "%");
  field("idleDelay", "Auto-hide delay", 500, 10000, " ms", 250);
  function moveDock(x, y) {
    put("dockX", (ax = x));
    put("dockY", (ay = y));
    position(true);
  }
  button(group, "Reset toolbar position", () => moveDock(0.97, 0.95));
  heading("Shortcuts");
  create("small", group, {
    textContent:
      "Alt + L toggles lighting. Alt + H opens settings. Esc closes settings or restores lighting. Drag the header or bulb to move. Double-click sliders to reset.",
  });
  tab("Profiles");
  heading("Saved profiles");
  const profileKey = "leonCinemaProfilesV1",
    backup = "leonCinemaResetBackup",
    profiles = get(profileKey, []),
    list = create("select", group, { id: "profiles", title: "Profiles" }),
    profileInfo = create("small", group),
    actions = row();
  const selected = () => profiles.find((p) => p.name === list.value);
  function snapshot() {
    return {
      version: 1,
      settings: { ...cfg },
      position: { x: ax, y: ay },
      timestamp: Date.now(),
      sections: Object.fromEntries(groups.map(({ g, id }) => [id, g.open])),
    };
  }
  function load(p) {
    if (!p) return notify("Choose a saved profile");
    for (const [k, v] of Object.entries(defaults))
      save(k, typeof p.settings?.[k] === typeof v ? p.settings[k] : v);
    if (p.settings?.fullMode == null && p.settings?.fullBands)
      save("fullMode", "Follow lighting");
    for (const { id, g, first } of groups) g.open = p.sections?.[id] ?? first;
    moveDock(p.position?.x ?? 0.97, p.position?.y ?? 0.95);
    clearLoop();
    resetCrop();
    apply();
    if (cfg.rememberSpeed) rate(cfg.savedSpeed);
  }
  list.onchange = () => {
    const p = selected();
    profileInfo.textContent = p
      ? p.settings.mode + " · " + p.settings.size + "% size"
      : profiles.length + " saved profiles";
  };
  function refresh(name = "") {
    list.replaceChildren(new Option("Choose a profile", ""));
    for (const p of profiles) list.add(new Option(p.name, p.name));
    list.value = name;
    list.onchange();
  }
  button(actions, "Load", () => load(selected()));
  button(actions, "Update", () => {
    const p = selected();
    if (p && confirm("Overwrite " + p.name + "?")) {
      Object.assign(p, snapshot());
      put(profileKey, profiles);
      refresh(p.name);
    }
  });
  button(actions, "Delete", () => {
    const p = selected();
    if (p && confirm("Delete " + p.name + "?")) {
      profiles.splice(profiles.indexOf(p), 1);
      put(profileKey, profiles);
      refresh();
    }
  });
  heading("Create profile");
  const input = create("input", group, {
    type: "text",
    placeholder: "Profile name",
    maxLength: 50,
  });
  function addProfile() {
    const name = input.value.trim();
    if (
      !name ||
      profiles.some((p) => p.name.toLowerCase() === name.toLowerCase())
    )
      return notify("Choose a new profile name");
    profiles.push({ name, ...snapshot() });
    put(profileKey, profiles);
    refresh(name);
    input.value = "";
    notify("Profile saved");
  }
  button(group, "Save current settings", addProfile);
  input.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Enter") addProfile();
  };
  heading("Recovery");
  button(group, "Reset all settings", () => {
    if (confirm("Back up current settings and reset? Profiles are kept.")) {
      put(backup, snapshot());
      away = false;
      off(true);
      load({ settings: defaults });
      select("Lighting");
    }
  });
  button(group, "Restore previous settings", () => load(get(backup, null)));
  heading("Display information");
  const display = create("small", group);
  refresh();

  // Lighting reads only small frames, and only while there is work to do.
  const canvas = document.createElement("canvas"),
    W = 96,
    H = 54;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", {
      willReadFrequently: true,
      alpha: false,
    }),
    history = [];
  let autoX = 0,
    autoY = 0,
    candidate = "",
    votes = 0,
    checkAt = 0,
    current = "",
    pending = "",
    streak = 0;
  function resetCrop() {
    autoX = autoY = votes = checkAt = 0;
    candidate = "";
  }
  function detect(data) {
    const dark = (x, y) => {
      const i = 4 * (y * W + x);
      return Math.max(data[i], data[i + 1], data[i + 2]) < 19;
    };
    let bright = 0;
    for (let y = 16; y < 38; y += 2)
      for (let x = 24; x < 72; x += 2) if (!dark(x, y)) bright++;
    if (bright < 70) {
      votes = 0;
      return;
    }
    function count(horizontal, reverse) {
      const depth = horizontal ? H : W,
        length = horizontal ? W : H;
      for (let n = 0; n < Math.floor(depth / 4); n++) {
        const j = reverse ? depth - 1 - n : n;
        let lit = 0;
        for (let i = 4; i < length - 4; i += 2)
          if (!(horizontal ? dark(i, j) : dark(j, i))) lit++;
        if (lit > Math.floor((length - 8) * 0.025)) return n;
      }
      return 0;
    }
    const a = count(true, false),
      b = count(true, true),
      c = count(false, false),
      d = count(false, true);
    if (Math.abs(a - b) > 1 || Math.abs(c - d) > 2) {
      votes = 0;
      return;
    }
    const y = Math.min(a, b),
      x = Math.min(c, d),
      sig = x + "," + y;
    votes = candidate === sig ? votes + 1 : 1;
    candidate = sig;
    if (votes === 4) {
      autoX = x >= 2 ? (x - 0.5) / W : 0;
      autoY = y >= 2 ? (y - 0.5) / H : 0;
      schedule();
    }
  }
  function mean(data, x, y, w, h) {
    const sum = [0, 0, 0];
    let n = 0;
    for (let j = y; j < y + h; j += 2)
      for (let i = x; i < x + w; i += 2) {
        const k = (j * W + i) * 4;
        if (Math.max(data[k], data[k + 1], data[k + 2]) < 9) continue;
        for (let c = 0; c < 3; c++) sum[c] += data[k + c];
        n++;
      }
    return sum.map((v) => v / (n || 1));
  }
  function classify([r, g, b]) {
    const label =
      r * 0.2126 + g * 0.7152 + b * 0.0722 < 40
        ? "Space"
        : r > 145 && r > g * 1.65 && b < 70
          ? "Fire"
          : r > g * 1.15 && r > b * 1.35
            ? "Sunset"
            : g > r * 1.12 && g > b * 1.08
              ? "Forest"
              : b > r * 1.15 && b >= g * 0.9
                ? "Ocean"
                : "Ambient";
    streak = label === pending ? streak + 1 : 1;
    pending = label;
    if (!current || streak >= 5) current = label;
    return current;
  }
  // Smooth at the requested sample rate. CSS color transitions would repaint
  // the viewport between samples at the browser refresh rate.
  function paint(el, rgb, i, factor = 1) {
    const gray = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    const weight = history[i] && !video.paused ? cfg.smoothing / 100 : 0;
    const out = rgb.map(
      (v, c) =>
        clamp(
          ((gray + ((v - gray) * cfg.saturation) / 100) *
            cfg.intensity *
            factor) /
            100,
          0,
          255,
        ) *
          (1 - weight) +
        (history[i]?.[c] || 0) * weight,
    );
    history[i] = out;
    el.style.backgroundColor = "rgb(" + out.map(Math.round).join(",") + ")";
  }
  const lighting = () =>
    document.fullscreenElement &&
    ["Ambient", "Edge glow"].includes(cfg.fullMode)
      ? cfg.fullMode
      : cfg.mode;
  const dynamic = () =>
    ["Ambient", "Edge glow", "Smart scene"].includes(lighting());
  const framed = () => cfg.center || cfg.windowed;
  let resumeTimer,
    resumeVideo,
    quietUntil = 0;
  // Avoid copying video surfaces during compositor changes.
  function quiet(ms) {
    quietUntil = Math.max(quietUntil, performance.now() + ms);
    clearTimeout(sampler);
    if (active || bands)
      sampler = setTimeout(sample, quietUntil - performance.now() + 10);
  }
  // Keep native video sizing. Only paint outside the video element's bounds.
  let bands,
    bandKey = "";
  function removeBands() {
    bands?.remove();
    bands = null;
    bandKey = "";
  }
  let zoomTarget,
    evidence = "",
    matches = 0,
    scanTimer;
  function unzoom() {
    zoomTarget?.removeAttribute("data-lc-zoom");
    zoomTarget?.style.removeProperty("--lc-zoom");
    zoomTarget = null;
    evidence = "";
    matches = 0;
  }
  function stopScan() {
    clearTimeout(scanTimer);
    scanTimer = null;
    unzoom();
  }
  // Refuse asymmetric bars, dark fades and visible marks inside a proposed crop.
  function inspectBars(data) {
    const level = (x, y) => {
      const i = (y * W + x) * 4;
      return Math.max(data[i], data[i + 1], data[i + 2]);
    };
    let bright = 0;
    for (let y = H >> 2; y < (3 * H) / 4; y += 2)
      for (let x = W >> 2; x < (3 * W) / 4; x += 2)
        if (level(x, y) > 42) bright++;
    if (bright < 55) return null;
    const depth = (vertical, reverse) => {
      const n = vertical ? W : H,
        length = vertical ? H : W;
      for (let i = 0; i < n * 0.31; i++) {
        const j = reverse ? n - i - 1 : i;
        for (let k = 0; k < length; k++)
          if ((vertical ? level(j, k) : level(k, j)) > 22) return i;
      }
      return 0;
    };
    const l = depth(true, false),
      r = depth(true, true),
      t = depth(false, false),
      b = depth(false, true);
    if (Math.abs(l - r) > 1 || Math.abs(t - b) > 1) return null;
    return [Math.max(0, Math.min(l, r) - 1), Math.max(0, Math.min(t, b) - 1)];
  }
  function scan() {
    scanTimer = null;
    if (
      !document.fullscreenElement?.contains(player) ||
      !video?.isConnected ||
      resumeVideo !== video ||
      cfg.fullMode !== "Smart crop" ||
      player.matches(".ad-showing") ||
      blocked ||
      document.hidden
    )
      return stopScan();
    const later = (ms) => {
      scanTimer = setTimeout(scan, ms);
    };
    const wait = quietUntil - performance.now();
    if (wait > 0) return later(wait + 15);
    if (video.readyState < 2 || video.seeking) {
      unzoom();
      return later(400);
    }
    const w = video.offsetWidth,
      h = video.offsetHeight,
      pw = player.clientWidth,
      ph = player.clientHeight;
    if (
      !w ||
      !h ||
      !video.videoWidth ||
      Math.abs(w / h - video.videoWidth / video.videoHeight) > 0.02 ||
      Math.abs(video.offsetLeft * 2 + w - pw) > 4 ||
      Math.abs(video.offsetTop * 2 + h - ph) > 4 ||
      (pw - w < 4 && ph - h < 4)
    ) {
      unzoom();
      return;
    }
    let bars;
    try {
      ctx.drawImage(video, 0, 0, W, H);
      bars = inspectBars(ctx.getImageData(0, 0, W, H).data);
    } catch {
      blocked = true;
      canvas.width = W;
      return stopScan();
    }
    const [x, y] = bars || [0, 0];
    const scale = Math.min(
      1.5,
      pw / (w * (1 - (2 * x) / W)),
      ph / (h * (1 - (2 * y) / H)),
    );
    const key = [x, y, w, h, pw, ph].join(",");
    if (scale < 1.015) unzoom();
    else {
      if (key !== evidence) {
        unzoom();
        evidence = key;
      }
      if (++matches >= 3) {
        zoomTarget = video;
        video.style.setProperty("--lc-zoom", String(scale));
        video.setAttribute("data-lc-zoom", "");
      }
    }
    if (!video.paused) later(500);
  }
  function syncBands() {
    if (cfg.fullMode === "Smart crop") {
      removeBands();
      if (!scanTimer) scan();
      return;
    }
    stopScan();
    const root = document.fullscreenElement;
    if (
      cfg.fullMode === "Original" ||
      !root ||
      !root.contains(player) ||
      !video?.isConnected ||
      !player.contains(video) ||
      !resumeVideo ||
      resumeVideo !== video ||
      player.matches(".ad-showing") ||
      !cfg.darkness
    )
      return removeBands();
    const p = player.getBoundingClientRect(),
      v = video.getBoundingClientRect();
    if (
      !v.width ||
      !v.height ||
      !video.videoWidth ||
      p.width < innerWidth - 3 ||
      p.height < innerHeight - 3
    )
      return removeBands();
    const top = Math.floor(v.top - p.top),
      left = Math.floor(v.left - p.left);
    const bottom = Math.floor(p.bottom - v.bottom),
      right = Math.floor(p.right - v.right);
    const sizes = [top, right, bottom, left];
    if (
      Math.max(...sizes) < 3 ||
      Math.min(...sizes) < -2 ||
      Math.abs(top - bottom) > 3 ||
      Math.abs(left - right) > 3
    )
      return removeBands();
    const key = sizes.join(",") + "/" + cfg.darkness + "/" + lighting();
    if (bands?.isConnected && key === bandKey) return;
    removeBands();
    bandKey = key;
    bands = document.createElement("div");
    bands.dataset.lcBands = "";
    bands.setAttribute("aria-hidden", "true");
    bands.style.cssText =
      "position:absolute;inset:0;pointer-events:none;overflow:hidden";
    bands.style.opacity = cfg.darkness / 100;
    sizes.forEach((size, i) => {
      if (size < 3) return;
      const strip = document.createElement("div");
      strip.dataset.side = i;
      strip.style.cssText =
        "position:absolute;pointer-events:none;background:black";
      strip.style[["top", "right", "bottom", "left"][i]] = "0";
      strip.style[i % 2 ? "width" : "height"] = size + "px";
      strip.style[i % 2 ? "height" : "width"] = "100%";
      strip.style[i % 2 ? "top" : "left"] = "0";
      if (dynamic())
        strip.style.backgroundColor =
          (lighting() === "Ambient" ? base : edges[i]).style.backgroundColor ||
          "black";
      bands.append(strip);
    });
    const container = video.closest(".html5-video-container");
    if (container?.parentElement === player) container.after(bands);
    else player.append(bands);
    sample();
  }
  // Leave time between expensive video copies on high-resolution streams.
  let copyCost = 0;
  function sample() {
    clearTimeout(sampler);
    const full = !!document.fullscreenElement;
    if (document.hidden || !video || (full ? !bands?.isConnected : !active))
      return;
    const left = quietUntil - performance.now();
    if (left > 0) {
      sampler = setTimeout(sample, left + 10);
      return;
    }
    const t = performance.now(),
      crop = !full && cfg.autoCrop && framed() && !blocked,
      read = dynamic() && !blocked;
    let mode = lighting(),
      data;
    if ((read || (crop && t >= checkAt)) && video.readyState >= 2) {
      try {
        const start = performance.now();
        ctx.drawImage(video, 0, 0, W, H);
        data = ctx.getImageData(0, 0, W, H).data;
        copyCost = Math.max(performance.now() - start, copyCost * 0.8);
      } catch {
        blocked = true;
        canvas.width = W;
        resetCrop();
        schedule();
        scene.textContent = "Frame unavailable · using fallback";
        if (dynamic()) clearPaint();
        return;
      }
      if (crop && t >= checkAt) {
        checkAt = t + 1000;
        detect(data);
      }
    }
    if (read && data) {
      if (mode === "Edge glow") {
        const x = Math.floor(autoX * W),
          y = Math.floor(autoY * H);
        [
          [0, y, W, 12],
          [W - 20 - x, 0, 20, H],
          [0, H - 12 - y, W, 12],
          [x, 0, 20, H],
        ].forEach((a, i) => paint(edges[i], mean(data, ...a), i));
      } else {
        const rgb = mean(data, 0, 0, W, H);
        if (mode === "Smart scene") {
          mode = classify(rgb);
          if (scene.textContent !== mode) scene.textContent = mode;
        }
        if (mode === "Ambient") {
          paint(base, rgb, 4);
          for (const e of edges) e.style.backgroundColor = "transparent";
        }
      }
    }
    const animated = !reduced.matches && ["Fire", "Ocean"].includes(mode);
    if (palettes[mode]) {
      base.style.backgroundColor = "black";
      edges.forEach((e, i) =>
        paint(
          e,
          palettes[mode][i],
          i,
          !animated
            ? 1
            : mode === "Fire"
              ? 0.88 +
                0.08 * Math.sin(t / 650 + i) +
                0.04 * Math.sin(t / 320 + i)
              : 0.94 + 0.06 * Math.sin(t / 2400 + i),
        ),
      );
    }
    if (full) {
      for (const strip of bands.children) {
        const edge = edges[Number(strip.dataset.side)];
        strip.style.backgroundColor =
          blocked && dynamic()
            ? "black"
            : mode === "Solid"
              ? cfg.color
              : mode === "Ambient"
                ? base.style.backgroundColor
                : edge.style.backgroundColor;
      }
    }
    if (!video.paused && (read || animated || crop))
      sampler = setTimeout(
        sample,
        read || animated
          ? Math.max(1000 / cfg.fps, read ? Math.min(750, 12 * copyCost) : 0)
          : 1010,
      );
  }
  function clearPaint() {
    history.length = 0;
    base.style.backgroundColor = cfg.color;
    for (const e of edges) e.style.backgroundColor = "transparent";
  }
  // Geometry is event-driven. Never move the video element between DOM parents.
  function restore() {
    document.documentElement.removeAttribute("lc-framed");
    if (!player) return;
    player.removeAttribute("lc-center");
    player.removeAttribute("lc-active");
    for (const k of ["w", "h", "vw", "vh", "radius", "pad", "safe"])
      player.style.removeProperty("--lc-" + k);
  }
  function nativeFit() {
    if (player?.hasAttribute("lc-center") || document.fullscreenElement) {
      player?.removeAttribute("lc-fit");
      return;
    }
    if (!player || !video) return;
    const w = player.clientWidth,
      h = player.clientHeight,
      r = video.videoWidth / video.videoHeight;
    const vw = parseFloat(video.style.width),
      vh = parseFloat(video.style.height);
    const bad =
      !document.fullscreenElement &&
      !player.hasAttribute("lc-center") &&
      player.closest("ytd-watch-flexy[theater]") &&
      !player.matches(".ytp-player-minimized,.ad-showing") &&
      r &&
      w &&
      h &&
      vw &&
      vh &&
      (Math.abs(vw - Math.min(w, h * r)) > 3 ||
        Math.abs(vh - Math.min(h, w / r)) > 3 ||
        Math.abs((parseFloat(video.style.left) || 0) * 2 + vw - w) > 5);
    player.toggleAttribute("lc-fit", !!bad);
  }
  function layout() {
    frame = 0;
    if (document.fullscreenElement) return syncBands();
    if (expanded)
      display.textContent =
        innerWidth + " × " + innerHeight + " · DPR " + devicePixelRatio;
    if (!active) {
      nativeFit();
      position();
      return;
    }
    if (document.fullscreenElement) return;
    if (!player?.isConnected) {
      off(true);
      return;
    }
    const set = (k, v) => player.style.setProperty("--lc-" + k, v);
    if (!framed() && player.hasAttribute("lc-center")) restore();
    player.setAttribute("lc-active", "");
    set("radius", cfg.radius + "px");
    if (framed()) {
      const x = cfg.autoCrop ? autoX : cfg.cropBars ? cfg.cropSides / 100 : 0,
        y = cfg.autoCrop ? autoY : cfg.cropBars ? cfg.cropAmount / 100 : 0;
      const ratio =
        ((video.videoWidth / video.videoHeight || 16 / 9) * (1 - 2 * x)) /
        (1 - 2 * y);
      const width =
        Math.min(innerWidth, innerHeight * ratio) *
        (cfg.windowed ? 1 : cfg.size / 100);
      set("w", width + "px");
      set("h", width / ratio + "px");
      set("vw", 100 / (1 - 2 * x) + "%");
      set("vh", 100 / (1 - 2 * y) + "%");
      set(
        "pad",
        Math.max(12, Math.min(32, width * 0.022), cfg.radius * 0.65) + "px",
      );
      set("safe", Math.max(4, cfg.radius * 0.35) + "px");
      player.toggleAttribute("lc-center", true);
      document.documentElement.toggleAttribute("lc-framed", true);
      cropInfo.textContent =
        blocked && cfg.autoCrop
          ? "Use manual crop · frames unavailable"
          : "Vertical " +
            (100 * y).toFixed(1) +
            "% · horizontal " +
            (100 * x).toFixed(1) +
            "%";
    }
    nativeFit();
    const {
      left: l,
      top: t,
      right: r,
      bottom: b,
      width: w,
      height: h,
    } = player.getBoundingClientRect();
    if (!w || !h) {
      off(true);
      return;
    }
    dims.textContent = Math.round(w) + " × " + Math.round(h);
    const a = Math.min(cfg.radius, w / 2, h / 2);
    const path = [
      "M0 0 H",
      innerWidth,
      "V",
      innerHeight,
      "H0 Z M",
      l + a,
      t,
      "H",
      r - a,
      "Q",
      r,
      t,
      r,
      t + a,
      "V",
      b - a,
      "Q",
      r,
      b,
      r - a,
      b,
      "H",
      l + a,
      "Q",
      l,
      b,
      l,
      b - a,
      "V",
      t + a,
      "Q",
      l,
      t,
      l + a,
      t,
      "Z",
    ].join(" ");
    veil.style.clipPath = 'path(evenodd,"' + path + '")';
    const k = cfg.spread / 100;
    [
      [0, t * (1 - k), innerWidth, t * k],
      [r, 0, (innerWidth - r) * k, innerHeight],
      [0, b, innerWidth, (innerHeight - b) * k],
      [l * (1 - k), 0, l * k, innerHeight],
    ].forEach(([x, y, w, h], i) =>
      Object.assign(edges[i].style, {
        inset: "auto",
        top: y + "px",
        left: x + "px",
        width: Math.max(0, w) + "px",
        height: Math.max(0, h) + "px",
      }),
    );
    position();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(layout);
  }
  function update() {
    const lit = document.fullscreenElement ? !!resumeVideo : active;
    power.textContent = lit ? "Lights off" : "Lights on";
    power.setAttribute("aria-pressed", String(lit));
    power.classList.toggle("active", lit);
    bulb.classList.toggle("lit", lit);
    bulb.style.opacity = cfg.bulbOpacity / 100;
    veil.style.opacity = active ? cfg.darkness / 100 : 0;
    if (!active) dims.textContent = "Turn the lights off to preview framing.";
    wake();
  }
  function apply() {
    if (!fullModes.includes(cfg.fullMode)) cfg.fullMode = "Original";
    if (document.fullscreenElement) {
      stopScan();
      removeBands();
    }
    for (const f of Object.values(fields)) f.refresh();
    fields.size.disabled = !cfg.center || cfg.windowed;
    fields.autoCrop.disabled = fields.cropBars.disabled = !framed();
    fields.cropAmount.disabled = fields.cropSides.disabled =
      !framed() || !cfg.cropBars;
    fields.hoverDelay.disabled = !cfg.hideCards || !cfg.revealCards;
    fields.revealCards.disabled = !cfg.hideCards;
    fields.intensity.disabled = fields.saturation.disabled =
      cfg.mode === "Solid";
    fields.spread.disabled = ["Solid", "Ambient"].includes(cfg.mode);
    fields.fps.disabled = fields.smoothing.disabled =
      !dynamic() && !["Fire", "Ocean"].includes(cfg.mode);
    fields.color.disabled =
      !["Solid", "Edge glow"].includes(cfg.mode) && !blocked;
    fields.blur.disabled = cfg.darkness === 100;
    hint.hidden = !fields.blur.disabled;
    veil.style.backdropFilter =
      cfg.blur && !fields.blur.disabled ? "blur(" + cfg.blur + "px)" : "none";

    if (!framed()) cropInfo.textContent = "Enable centered playback to crop.";
    scene.textContent = fields.fps.disabled
      ? "Static light"
      : cfg.mode + " · " + cfg.fps + " FPS";
    if (player) {
      for (const [suffix, k] of Object.entries({
        cards: "hideCards",
        watermark: "hideWatermark",
        info: "hideInfo",
        overlays: "hideOverlays",
      }))
        player.toggleAttribute("lc-" + suffix, cfg[k]);
      leave();
    }
    if (!cfg.scroll) away = false;
    current = pending = "";
    streak = 0;
    clearPaint();
    update();
    schedule();
    sample();
  }
  function on() {
    if (active || !player || !video || document.fullscreenElement) return;
    clearTimeout(resumeTimer);
    resumeVideo = null;
    clearTimeout(fade);
    away = false;
    active = true;
    origin = scrollY;
    veil.style.visibility = "visible";
    cancelAnimationFrame(frame);
    layout();
    if (active) {
      update();
      sample();
    }
  }
  function off(now = false) {
    clearTimeout(fade);
    clearTimeout(sampler);
    active = false;
    update();
    const done = () => {
      veil.style.visibility = "hidden";
      restore();
      schedule();
    };
    if (now || reduced.matches) done();
    else fade = setTimeout(done, 470);
  }
  function toggle() {
    away = false;
    if (document.fullscreenElement) {
      stopScan();
      resumeVideo = resumeVideo ? null : video;
      syncBands();
      update();
      return;
    }
    if (active) off();
    else on();
  }
  function visible() {
    const r = player.getBoundingClientRect();
    return (
      Math.min(innerHeight, r.bottom) - Math.max(0, r.top) >
      0.55 * Math.min(innerHeight, r.height)
    );
  }
  function play() {
    if (document.fullscreenElement) {
      if (cfg.play) resumeVideo = video;
      update();
      schedule();
      sample();
      return;
    }
    if (away && Math.abs(scrollY - origin) < 55) away = false;
    if (!active && cfg.play && !away && visible()) on();
    else sample();
  }
  function rate(n) {
    if (video) video.playbackRate = clamp(Math.round(n * 100) / 100, 0.25, 4);
  }
  function leave() {
    clearTimeout(hover);
    player?.removeAttribute("lc-reveal");
  }
  function ready() {
    stopScan();
    copyCost = 0;
    clearLoop();
    resetCrop();
    blocked = false;
    canvas.width = W;
    clearPaint();
    if (cfg.rememberSpeed && !player.matches(".ad-showing"))
      rate(cfg.savedSpeed);
    rateInfo.textContent = "Current speed · " + video.playbackRate + "×";
    schedule();
    sample();
  }
  const sizes = new ResizeObserver(schedule),
    styles = new MutationObserver(() => {
      // YouTube writes inline video geometry repeatedly during a switch.
      if (
        document.fullscreenElement
          ? cfg.fullMode !== "Original"
          : !player?.hasAttribute("lc-center")
      )
        schedule();
    });
  new ResizeObserver(() => position()).observe(dock);
  function bind() {
    const id =
      location.pathname === "/watch"
        ? new URL(location.href).searchParams.get("v")
        : null;
    const p = id ? document.querySelector("#movie_player") : null,
      v = p?.querySelector("video.html5-main-video,video");
    if (p === player && video === v && lastId === id) return;
    stopScan();
    removeBands();

    abort?.abort();
    sizes.disconnect();
    styles.disconnect();
    leave();
    off(true);
    if (player)
      for (const key of ["cards", "info", "overlays", "watermark", "fit"])
        player.removeAttribute("lc-" + key);
    player = p;
    video = v;
    lastId = id;
    away = false;
    dock.hidden = !v;
    if (!v) return;
    abort = new AbortController();
    const listen = (el, event, fn) =>
      el.addEventListener(event, fn, { signal: abort.signal });
    listen(v, "play", play);
    listen(v, "pause", () => {
      if (cfg.pause && active) off();
      clearTimeout(sampler);
    });
    listen(v, "loadedmetadata", ready);
    listen(v, "loadeddata", sample);
    listen(v, "seeking", stopScan);
    listen(v, "seeked", () => {
      schedule();
      sample();
    });
    listen(v, "resize", stopScan);
    listen(v, "resize", schedule);
    listen(v, "ratechange", () => {
      rateInfo.textContent = "Current speed · " + v.playbackRate + "×";
      if (cfg.rememberSpeed && !p.matches(".ad-showing"))
        save("savedSpeed", v.playbackRate);
    });
    listen(v, "timeupdate", () => {
      if (looping && v.currentTime >= loopB) v.currentTime = loopA;
    });
    listen(p, "pointerdown", (e) => {
      if ((active || bands) && e.target.closest?.(".ytp-fullscreen-button"))
        quiet(350);
    });
    listen(p, "pointerleave", leave);
    listen(p, "pointermove", () => {
      if (!cfg.hideCards || !cfg.revealCards || p.hasAttribute("lc-reveal"))
        return;
      clearTimeout(hover);
      hover = setTimeout(() => {
        if (p.matches(":hover")) p.setAttribute("lc-reveal", "");
      }, cfg.hoverDelay);
    });
    sizes.observe(p);
    sizes.observe(v);
    let adShowing = p.matches(".ad-showing");
    const ads = new MutationObserver(() => {
      const next = p.matches(".ad-showing");
      if (
        next !== adShowing &&
        document.fullscreenElement &&
        cfg.fullMode !== "Original"
      )
        schedule();
      adShowing = next;
    });
    ads.observe(p, { attributes: true, attributeFilter: ["class"] });
    abort.signal.addEventListener("abort", () => ads.disconnect());
    styles.observe(v, { attributes: true, attributeFilter: ["style"] });
    ready();
    apply();
    position(true);
    if (!v.paused) play();
  }
  window.addEventListener(
    "wheel",
    (e) => {
      if (
        !player ||
        !video ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.defaultPrevented
      )
        return;
      const path = e.composedPath();
      if (
        !path.includes(player) ||
        path.some((n) =>
          n.matches?.(
            ".ytp-popup,.ytp-settings-menu,.ytp-panel,.ytp-chapter-container",
          ),
        )
      )
        return;
      const delta = e.deltaY || (e.shiftKey ? e.deltaX : 0);
      if (!delta || !(e.shiftKey ? cfg.wheelSpeed : cfg.wheelVolume)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const sign = -Math.sign(delta);
      if (e.shiftKey) {
        rate(video.playbackRate + sign * cfg.speedStep);
        notify(video.playbackRate + "×");
        return;
      }
      const n = clamp(
        Math.round(video.volume * 100) + sign * cfg.volumeStep,
        0,
        100,
      );
      video.volume = n / 100;
      video.muted = !n;
      notify("Volume · " + n + "%");
    },
    { capture: true, passive: false },
  );
  for (const type of [
    "pointerdown",
    "pointerup",
    "mousedown",
    "mouseup",
    "click",
    "dblclick",
    "auxclick",
    "contextmenu",
  ])
    window.addEventListener(
      type,
      (e) => {
        const path = e.composedPath();
        if (
          path.includes(dock) ||
          (!path.includes(veil) && (!active || path.includes(player)))
        )
          return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (type === "click" && active && cfg.outside) {
          away = false;
          off();
        }
      },
      true,
    );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.repeat || !video || e.composedPath().includes(input)) return;
      if (
        e.code === "KeyF" &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        (active || bands)
      )
        quiet(350);
      if (e.altKey && ["KeyL", "KeyH"].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.code === "KeyL") toggle();
        else open(!expanded);
      } else if (e.key === "Escape") {
        if (expanded) open(false);
        else if (active) off();
      }
    },
    true,
  );
  window.addEventListener(
    "scroll",
    () => {
      if (!video) return;
      const delta = Math.abs(scrollY - origin);
      if (cfg.scroll && active && delta > Math.min(180, innerHeight * 0.22)) {
        away = true;
        off();
      } else if (cfg.scroll && away && delta < 55) {
        away = false;
        if (!video.paused || !cfg.pause) on();
      }
      if (active) schedule();
    },
    { passive: true },
  );
  window.addEventListener("resize", () => {
    quiet(180);
    schedule();
  });
  window.visualViewport?.addEventListener("resize", schedule);
  document.addEventListener("visibilitychange", () => {
    sample();
    schedule();
  });
  // Release fixed sizing before YouTube measures the fullscreen player.
  window.addEventListener(
    "fullscreenchange",
    () => {
      clearTimeout(resumeTimer);
      stopScan();
      removeBands();
      quiet(
        cfg.fullMode === "Smart crop" || dynamic() || cfg.autoCrop ? 950 : 0,
      );
      if (document.fullscreenElement) {
        if (active) resumeVideo = video;
        away = false;
        player?.removeAttribute("lc-fit");
        off(true);
      } else {
        update();
        schedule();
        // Let the player complete its own fullscreen layout before restoring framing.
        resumeTimer = setTimeout(() => {
          if (
            video &&
            video === resumeVideo &&
            (!video.paused || !cfg.pause) &&
            visible()
          )
            on();
          resumeVideo = null;
        }, 180);
      }
    },
    true,
  );
  document.addEventListener("yt-navigate-start", () => {
    clearTimeout(resumeTimer);
    resumeVideo = null;
    stopScan();
    removeBands();
    away = false;
    off(true);
    clearLoop();
  });
  document.addEventListener("yt-navigate-finish", bind);
  setInterval(() => {
    if (!document.hidden) bind();
  }, 2000);
  const last = get("lastTab", "Lighting");
  select(Object.hasOwn(tabs, last) ? last : "Lighting");
  bind();
})();
