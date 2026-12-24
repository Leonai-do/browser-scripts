const { chromium } = require(process.env.LC_PLAYWRIGHT || "playwright-core");
(async () => {
  const b = await chromium.launch({
    headless: !process.env.LC_VISIBLE,
    args: ["--mute-audio"],
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.goto("https://www.youtube.com/watch?v=77ic4RhdwFQ", {
      waitUntil: "domcontentloaded",
      timeout: 13000,
    });
    const run = async (mode) => {
      if (mode) {
        await p.evaluate(
          (value) => (window.lcCenter = value),
          !process.env.LC_NATIVE_LAYOUT,
        );
        await p.evaluate((mode) => {
          window.GM_getValue = (k, v) =>
            ({ mode, fullBands: true, center: window.lcCenter })[k] ?? v;
          window.GM_setValue = () => {};
        }, mode);
        await p.evaluate(
          require("fs").readFileSync("leon-cinema.user.js", "utf8"),
        );
      }
      await p.waitForSelector("#movie_player video", { timeout: 5000 });
      await p.evaluate(async () => {
        const v = document.querySelector("video");
        v.muted = true;
        await v.play();
      });
      await p.waitForTimeout(4200);
      for (const enter of [true, false]) {
        console.log(
          "Pre-switch drops",
          await p.evaluate(
            () =>
              document.querySelector("video").getVideoPlaybackQuality()
                .droppedVideoFrames,
          ),
        );
        await p.evaluate(() => {
          let gaps = (window.gaps = []);
          let last;
          requestAnimationFrame(function tick(t) {
            if (last) gaps.push(t - last);
            last = t;
            if (gaps === window.gaps) requestAnimationFrame(tick);
          });
        });
        await p.evaluate(() => document.querySelector("#movie_player").focus());
        await p.keyboard.press("f");
        await p.waitForFunction(
          (enter) => !!document.fullscreenElement === enter,
          enter,
          { timeout: 3500 },
        );
        await p.waitForTimeout(1000);
        const result = await p.evaluate(() => {
          let v = document.querySelector("video"),
            f = document.fullscreenElement;
          return [
            !!f,
            v.currentTime,
            v.videoWidth,
            v.videoHeight,
            v.parentElement.className,
            JSON.stringify(v.getBoundingClientRect()),
            Math.max(...gaps),
            v.getVideoPlaybackQuality().droppedVideoFrames,
            document.querySelector("[data-lc-bands]")?.firstChild?.style
              .backgroundColor,
            document.querySelector(".ad-showing") != null,
          ];
        });
        console.log(mode, enter, result);
        if (result[0] !== enter || result[9] || !result[2])
          throw Error("Invalid playback trial");
        if (enter && !process.env.LC_DIRECT) {
          const image = await p.screenshot({
            clip: { x: 720, y: 22, width: 1, height: 1 },
          });
          const { PNG } = require(
            (process.env.LC_PLAYWRIGHT || "playwright-core") +
              "/lib/utilsBundle.js",
          );
          console.log(
            "Upper margin pixel",
            Array.from(PNG.sync.read(image).data),
          );
          await p.setViewportSize({ width: 1440, height: 810 });
          await p.waitForTimeout(650);
          console.log(
            "16:9 strip count",
            await p.locator("[data-lc-bands]").count(),
          );
          await p.setViewportSize({ width: 1440, height: 900 });
          await p.waitForTimeout(750);
        }
      }
    };
    await run(process.argv[2] || null);
  } finally {
    await b.close();
  }
})();
