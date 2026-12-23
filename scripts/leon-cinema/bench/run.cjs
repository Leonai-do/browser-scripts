const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  crypto = require("crypto");
const { spawn, execFileSync } = require("child_process");
const pkg = process.env.LC_PLAYWRIGHT || "playwright";
const { chromium } = require(pkg);
const root = path.resolve(__dirname, ".."),
  source = fs
    .readFileSync(path.join(root, "leon-cinema.user.js"), "utf8")
    .replace(/\r\n/g, "\n");
const seconds = Number(process.env.LC_SECONDS || 8),
  repeats = Number(process.env.LC_REPEATS || 2);
const names = [
  "Baseline",
  "Solid",
  "Ambient",
  "Edge glow",
  "Smart scene",
  "Sunset",
  "Ocean",
  "Forest",
  "Space",
  "Fire",
  "Maximum",
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (data) => crypto.createHash("sha256").update(data).digest("hex");
const out = path.join(root, "results", process.env.LC_RUN || "local");
fs.mkdirSync(out, { recursive: true });
const file = path.join(out, "trials.jsonl");
if (fs.existsSync(file)) throw Error("Choose a fresh LC_RUN directory");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "leon-cinema-"));
const clip = path.join(work, "motion.mp4");
const stats = () => {
  const v = document.querySelector("video"),
    q = v.getVideoPlaybackQuality();
  return {
    t: performance.now(),
    media: v.currentTime,
    frames: q.totalVideoFrames,
    drops: q.droppedVideoFrames,
    paused: v.paused,
    visible: !document.hidden,
  };
};
const html = `<!doctype html><style>body{margin:0;background:repeating-linear-gradient(45deg,#364356,#131512 25px);height:170vh}#movie_player{width:80vw;aspect-ratio:16/9;background:black;margin:6vh auto;position:relative}video{width:100%;height:100%;object-fit:contain}#movie_player:fullscreen{width:100vw;height:100vh;margin:0}.html5-video-container{height:100%}</style>
<ytd-watch-flexy theater><div id="movie_player"><div class="html5-video-container"><video muted loop playsinline class="html5-main-video"></video></div></div><div id="below">Fixture title</div></ytd-watch-flexy>`;
async function instrument(page, ids) {
  const ps = spawn(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-File",
      path.join(__dirname, "counters.ps1"),
      ids.join(","),
      String(seconds),
    ],
    { windowsHide: true },
  );
  let text = "",
    err = "",
    start;
  ps.stderr.on("data", (b) => (err += b));
  ps.stdout.on("data", (b) => {
    text += b;
    if (!start && text.includes("READY")) start = page.evaluate(stats);
  });
  const code = await new Promise((r, j) => {
    ps.on("exit", r);
    ps.on("error", j);
  });
  if (code || !start) throw Error(err || text);
  const end = await page.evaluate(stats),
    begin = await start,
    rows = JSON.parse(text.trim().split("\n").pop());
  if (
    !begin.visible ||
    !end.visible ||
    end.paused ||
    end.frames === begin.frames
  )
    throw Error("Inactive playback");
  return {
    rows,
    elapsed: (end.t - begin.t) / 1000,
    frames: end.frames - begin.frames,
    drops: end.drops - begin.drops,
    media: end.media - begin.media,
  };
}
async function transition(page, enter) {
  const value = await page.evaluate(async (enter) => {
    const p = document.querySelector("#movie_player"),
      v = document.querySelector("video");
    const at = performance.now(),
      q = v.getVideoPlaybackQuality();
    let last = at,
      maxGap = 0,
      running = true;
    function frame() {
      const t = performance.now();
      maxGap = Math.max(maxGap, t - last);
      last = t;
      if (running) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    const changed = new Promise((resolve) =>
      document.addEventListener(
        "fullscreenchange",
        () => resolve(performance.now()),
        { once: true },
      ),
    );
    if (enter) await p.requestFullscreen();
    else await document.exitFullscreen();
    const eventMs = (await changed) - at;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const twoFramesMs = performance.now() - at;
    await new Promise((resolve) => setTimeout(resolve, 500));
    running = false;
    const after = v.getVideoPlaybackQuality();
    return {
      enter,
      eventMs,
      twoFramesMs,
      maxGap,
      frames: after.totalVideoFrames - q.totalVideoFrames,
      drops: after.droppedVideoFrames - q.droppedVideoFrames,
      fullscreen: !!document.fullscreenElement,
      lighting: p.hasAttribute("lc-active"),
    };
  }, enter);
  if (value.fullscreen !== enter) throw Error("Fullscreen failed");
  return value;
}
async function main() {
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=1920x1080:rate=30",
    "-t",
    "20",
    "-c:v",
    "libx264",
    "-threads",
    "6",
    "-preset",
    "veryfast",
    "-crf",
    "20",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    clip,
  ]);
  const body = fs.readFileSync(clip);
  const b = await chromium.launch({
    executablePath:
      process.env.LC_CHROME ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const cdp = await b.newBrowserCDPSession(),
      { gpu } = await cdp.send("SystemInfo.getInfo");
    const meta = {
      utc: new Date().toISOString(),
      browser: b.version(),
      node: process.version,
      playwright: require(pkg + "/package.json").version,
      cpu: os.cpus()[0].model,
      logical: os.cpus().length,
      ramGiB: os.totalmem() / 2 ** 30,
      renderer: gpu.auxAttributes.glRenderer,
      decode: gpu.featureStatus.video_decode,
      seconds,
      repeats,
      clipSha256: hash(body),
      scriptSha256: hash(source),
      ffmpeg: execFileSync("ffmpeg", ["-version"], { encoding: "utf8" })
        .split("\n")[0]
        .split(" Copyright")[0],
    };
    fs.writeFileSync(
      path.join(out, "environment.json"),
      JSON.stringify(meta, null, 2) + "\n",
    );
    for (let round = Number(process.env.LC_START || 0); round < repeats; round++)
      for (const name of process.env.LC_SMOKE
        ? ["Baseline", "Ambient", "Maximum"]
        : round % 2
          ? [...names].reverse()
          : names) {
        const page = await b.newPage({
          viewport: { width: 1600, height: 900 },
        });
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.route("**/*", (route) =>
          route.request().url().endsWith("motion.mp4")
            ? route.fulfill({ body, contentType: "video/mp4" })
            : route.fulfill({ body: html, contentType: "text/html" }),
        );
        await page.goto("http://127.0.0.1/watch?v=fixture");
        const cfg = {
          center: true,
          size: 80,
          mode: name === "Maximum" ? "Edge glow" : name,
        };
        if (name === "Maximum")
          Object.assign(cfg, {
            fps: 15,
            blur: 30,
            darkness: 85,
            spread: 100,
            intensity: 100,
            saturation: 200,
            radius: 40,
            autoCrop: true,
          });
        if (name !== "Baseline") {
          await page.evaluate((c) => {
            window.GM_getValue = (k, f) => c[k] ?? f;
            window.GM_setValue = (k, v) => (c[k] = v);
          }, cfg);
          await page.addScriptTag({ content: source });
        }
        await page.evaluate(async () => {
          const v = document.querySelector("video");
          v.src = URL.createObjectURL(
            await (await fetch("/motion.mp4")).blob(),
          );
          await v.play();
        });
        await sleep(2800);
        if (errors.length) throw Error(errors.join(","));
        const state = await page.evaluate(() => {
          const p = document.querySelector("#movie_player"),
            r = p.getBoundingClientRect(),
            s = document.querySelector("#leon-cinema")?.shadowRoot;
          return {
            width: Math.round(r.width),
            height: Math.round(r.height),
            mode: s?.querySelector("select").value,
            active: p.hasAttribute("lc-active"),
            base: s?.querySelector("#veil div").style.backgroundColor,
            edges: s
              ? [...s.querySelectorAll("#veil div")]
                  .slice(1)
                  .map((e) => e.style.backgroundColor)
              : [],
          };
        });
        if (
          state.width !== 1280 ||
          state.height !== 720 ||
          state.active !== (name !== "Baseline") ||
          (name !== "Baseline" && state.mode !== cfg.mode)
        )
          throw Error(JSON.stringify(state));
        const ids = (
          await cdp.send("SystemInfo.getProcessInfo")
        ).processInfo.map((p) => p.id);
        const data = await instrument(page, ids);
        const transitions = [];
        for (let i = 0; i < 2; i++)
          for (const enter of [true, false]) {
            const result = await transition(page, enter);
            if (result.lighting !== (!enter && name !== "Baseline"))
              throw Error(
                "Unexpected lighting state " + JSON.stringify(result),
              );
            transitions.push(result);
          }
        if (errors.length) throw Error(errors.join(","));
        fs.appendFileSync(
          file,
          JSON.stringify({
            round: round + 1,
            name,
            state,
            ...data,
            transitions,
          }) + "\n",
        );
        console.log(round + 1, name, data.frames, data.drops);
        await page.close();
      }
  } finally {
    await b.close();
  }
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => fs.rmSync(work, { recursive: true, force: true }));
