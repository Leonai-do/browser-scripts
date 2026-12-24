const { chromium } = require(process.env.LC_PLAYWRIGHT),
  fs = require("fs"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    headless: false,
    args: ["--mute-audio"],
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  });
  try {
    const p = await b.newPage({ viewport: null });
    p.setDefaultTimeout(10000);
    const cd = await p.context().newCDPSession(p),
      { windowId } = await cd.send("Browser.getWindowForTarget");
    const move = async (bounds) => {
      await cd.send("Browser.setWindowBounds", { windowId, bounds });
      await p.waitForTimeout(1000);
    };
    const log = async (name) => {
      await p.waitForTimeout(1000);
      const { bounds } = await cd.send("Browser.getWindowBounds", { windowId });
      const data = await p.evaluate(() => {
        const m = document.querySelector("#movie_player"),
          v = m.querySelector("video"),
          box = v.getBoundingClientRect();
        return {
          x: screenX,
          width: innerWidth,
          height: innerHeight,
          dpr: devicePixelRatio,
          display: screen.width,
          full: !!document.fullscreenElement,
          center: m.hasAttribute("lc-center"),
          layers: m.querySelectorAll("[data-lc-bands] div").length,
          scroll: scrollY,
          aspect: box.width / box.height,
          expected: v.videoWidth / v.videoHeight,
          paused: v.paused,
          time: v.currentTime,
          ad: m.matches(".ad-showing"),
        };
      });
      console.log(name, bounds.windowState, JSON.stringify(data));
      assert.ok(!data.ad && Math.abs(data.aspect - data.expected) < 0.02);
      return data;
    };
    await p.goto("https://www.youtube.com/watch?v=LXb3EKWsInQ", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    await p.waitForSelector("#movie_player video");
    await p.evaluate(() => {
      window.GM_getValue = (k, v) =>
        ({ fullMode: "Ambient", center: true })[k] ?? v;
      window.GM_setValue = () => {};
      const v = document.querySelector("#movie_player video");
      v.muted = true;
      v.play();
    });
    await p.evaluate(fs.readFileSync("leon-cinema.user.js", "utf8"));
    await p.waitForSelector("#movie_player[lc-center]");
    await move({ windowState: "normal" });
    await move({ left: 40, top: 60, width: 1060, height: 720 });
    const a = await log("primary");
    await move({ left: 2680, top: 600, width: 980, height: 660 });
    const d = await log("secondary");
    await move({ left: 40, top: 60, width: 1060, height: 720 });
    const session = await b.newBrowserCDPSession(),
      id = (await session.send("SystemInfo.getProcessInfo")).processInfo.find(
        (x) => x.type === "browser",
      ).id;
    const key = (k) =>
      require("child_process").execFileSync(
        "powershell.exe",
        ["-NoProfile", "-File", "bench/window-key.ps1", String(id), k],
        { timeout: 12000 },
      );
    await p.bringToFront();
    key("F11");
    await p.waitForTimeout(800);
    let state = (await cd.send("Browser.getWindowBounds", { windowId })).bounds
      .windowState;
    console.log("F11", state);
    if (state !== "fullscreen") await move({ windowState: "fullscreen" });
    await log("browser");
    const toggle = async () => {
      await p.mouse.move(350, 250);
      await p
        .locator("#movie_player .ytp-fullscreen-button")
        .first()
        .click({ force: true });
    };
    await toggle();
    await p.waitForFunction(() => !!document.fullscreenElement);
    await log("player button");
    await p.evaluate(() => {
      let v = document.querySelector("#movie_player video");
      v.pause();
      v.currentTime += 3;
    });
    await log("paused seek");
    await p.evaluate(() =>
      document.querySelector("#movie_player video").play(),
    );
    key("Escape");
    await p.waitForTimeout(800);
    if (await p.evaluate(() => !!document.fullscreenElement)) {
      console.log("Escape did not exit");
      await p.evaluate(() => document.exitFullscreen());
    }
    const e = await log("restored");
    assert.ok(e.center && !e.layers && !e.full);
    await move({ windowState: "normal" });
    console.log(
      "Monitor change",
      a.display !== d.display,
      "DPI change",
      a.dpr !== d.dpr,
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
