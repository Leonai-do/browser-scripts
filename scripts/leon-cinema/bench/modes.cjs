const fs = require("fs"),
  { chromium } = require(process.env.LC_PLAYWRIGHT);
(async () => {
  const b = await chromium.launch({
    headless: false,
    args: ["--mute-audio", "--start-maximized"],
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  });
  try {
    const [label, ...cases] = process.argv.slice(2);
    if (!label || !/^[a-z0-9-]+$/.test(label) || !cases.length)
      throw Error("Use a new run ID and at least one mode");
    fs.closeSync(fs.openSync("results/v66/" + label + ".jsonl", "wx"));
    for (const [block, name] of cases.entries()) {
      const p = await b.newPage({
        viewport: process.env.BANDS ? { width: 1920, height: 1200 } : null,
      });
      try {
        console.log(name, "opening");
        await p.goto("https://www.youtube.com/watch?v=LXb3EKWsInQ", {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });
        await p.waitForSelector("#movie_player video");
        await p.evaluate(() => {
          let v = document.querySelector("video");
          v.muted = true;
          return Promise.race([
            v.play(),
            new Promise((_, reject) =>
              setTimeout(
                () => reject(Error("play timeout " + v.readyState)),
                12000,
              ),
            ),
          ]);
        });
        await p.waitForTimeout(3500);

        console.log(name, "playing");
        const script =
          name === "old"
            ? require("child_process").execFileSync(
                "git",
                ["show", "a9e090b:scripts/leon-cinema/leon-cinema.user.js"],
                { encoding: "utf8" },
              )
            : fs.readFileSync("leon-cinema.user.js", "utf8");
        if (name !== "native") {
          await p.evaluate((name) => {
            window.GM_getValue = (k, v) =>
              ({
                mode: name === "solid" ? "Solid" : "Ambient",
                center: name !== "layout",
                fullMode: {
                  original: "Original",
                  ambient: "Ambient",
                  edge: "Edge glow",
                  smart: "Smart crop",
                }[name],
              })[k] ?? v;
            window.GM_setValue = () => {};
          }, name);
          await p.evaluate(script);
        }
        await p.evaluate(() => {
          const m = document.querySelector("#movie_player"),
            v = m.querySelector("video");
          let a;
          if (
            PerformanceObserver.supportedEntryTypes.includes(
              "long-animation-frame",
            )
          )
            new PerformanceObserver((l) => {
              if (a)
                for (const e of l.getEntries())
                  a.loaf.push({
                    ms: Math.round(e.duration),
                    render: Math.round(
                      e.renderStart
                        ? e.startTime + e.duration - e.renderStart
                        : 0,
                    ),
                    scripts: e.scripts
                      .filter((s) => s.duration > 10)
                      .map((s) => [
                        s.sourceURL.includes("youtube")
                          ? "youtube"
                          : s.sourceURL
                            ? "other"
                            : "inline",
                        Math.round(s.duration),
                        Math.round(s.forcedStyleAndLayoutDuration),
                      ]),
                  });
            }).observe({ type: "long-animation-frame" });
          let draws = [];
          const draw = CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage = function (...args) {
            if (args[0] !== v) return draw.apply(this, args);
            const t = performance.now();
            try {
              return draw.apply(this, args);
            } finally {
              draws.push(performance.now() - t);
            }
          };
          let reads = 0,
            readTime = 0;
          const get = CanvasRenderingContext2D.prototype.getImageData;
          CanvasRenderingContext2D.prototype.getImageData = function (...args) {
            const t = performance.now();
            try {
              return get.apply(this, args);
            } finally {
              reads++;
              readTime += performance.now() - t;
            }
          };
          new PerformanceObserver((l) => {
            if (a)
              a.tasks.push(
                ...l.getEntries().map((e) => Math.round(e.duration)),
              );
          }).observe({ type: "longtask" });
          let prev, videoPrev;
          function tick(t) {
            if (a && prev) a.gap = Math.max(a.gap, t - prev);
            prev = t;
            requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
          function pic(t) {
            if (a && videoPrev)
              a.videoGap = Math.max(a.videoGap, t - videoPrev);
            videoPrev = t;
            v.requestVideoFrameCallback(pic);
          }
          v.requestVideoFrameCallback(pic);
          const q = () => v.getVideoPlaybackQuality();
          window.begin = () => {
            m.focus();
            prev = videoPrev = null;
            draws = [];
            reads = readTime = 0;
            a = {
              loaf: [],
              start: performance.now(),
              before: q().droppedVideoFrames,
              total: q().totalVideoFrames,
              gap: 0,
              videoGap: 0,
              tasks: [],
              startHeight: v.videoHeight,
              time: v.currentTime,
              buffer: v.buffered.length
                ? v.buffered.end(v.buffered.length - 1) - v.currentTime
                : 0,
            };
          };
          document.addEventListener("fullscreenchange", () => {
            if (a) a.event = performance.now() - a.start;
          });
          window.endTrial = () => {
            const row = {
              ...a,
              zoom: v.getAttribute("data-lc-zoom") !== null,
              color: m.querySelector("[data-lc-bands] div")?.style
                .backgroundColor,
              draws,
              rect: [m, v].map((x) => {
                let r = x.getBoundingClientRect();
                return [r.x, r.y, r.width, r.height];
              }),
              reads,
              readTime,
              drops: q().droppedVideoFrames - a.before,
              frames: q().totalVideoFrames - a.total,
              height: v.videoHeight,
              elapsed: performance.now() - a.start,
              progress: v.currentTime - a.time,
              full: !!document.fullscreenElement,
              bands: !!document.querySelector("[data-lc-bands]"),
              center: m.hasAttribute("lc-center"),
              width: innerWidth,
              screenHeight: innerHeight,
              scale: devicePixelRatio,
              ad: m.classList.contains("ad-showing"),
            };
            a = null;
            return row;
          };
        });
        for (const h of [1080, 2160]) {
          await p.evaluate((h) => {
            const m = document.querySelector("#movie_player");
            m.setPlaybackQualityRange("hd" + h, "hd" + h);
          }, h);
          await p.waitForFunction(
            (h) =>
              document.querySelector("#movie_player video").videoHeight === h,
            h,
            { timeout: 30000 },
          );
          await p.waitForTimeout(2400);
          for (let i = 0; i < Number(process.env.CYCLES || 1) * 2; i++) {
            await p.waitForFunction(
              () => {
                const v = document.querySelector("#movie_player video");
                return (
                  !v.paused &&
                  v.readyState >= 3 &&
                  v.buffered.length &&
                  v.buffered.end(v.buffered.length - 1) - v.currentTime > 2.5
                );
              },
              null,
              { timeout: 16000 },
            );
            await p.evaluate(() => begin());
            await p.keyboard.press("f");
            await p.waitForFunction(
              (f) => !!document.fullscreenElement === f,
              i % 2 === 0,
              { timeout: 4500 },
            );
            let resources;
            if (i % 2 === 0) {
              await p.waitForTimeout(2200);
              const c = await b.newBrowserCDPSession();
              const ids = (
                await c.send("SystemInfo.getProcessInfo")
              ).processInfo.map((x) => x.id);
              await c.detach();
              const raw = require("child_process").execFileSync(
                "powershell.exe",
                [
                  "-NoProfile",
                  "-NonInteractive",
                  "-File",
                  "bench/counters.ps1",
                  ids.join(","),
                  "5",
                ],
                { encoding: "utf8", timeout: 20000 },
              );
              resources = JSON.parse(raw.trim().split("\n").pop());
            } else await p.waitForTimeout(1650);
            let row = await p.evaluate(() => endTrial());
            Object.assign(row, {
              name,
              resources,
              block,
              h,
              i,
              chrome: b.version(),
              revision:
                name === "native"
                  ? null
                  : require("crypto")
                      .createHash("sha256")
                      .update(script.replace(/\r\n/g, "\n"))
                      .digest("hex"),
            });
            fs.appendFileSync(
              "results/v66/" + label + ".jsonl",
              JSON.stringify(row) + "\n",
            );
            console.log(
              name,
              h,
              i,
              row.drops,
              Math.round(row.gap),
              row.height,
              row.bands,
              row.center,
              Math.round(row.buffer),
            );
          }
        }
      } catch (e) {
        console.error(name, e.message);
      } finally {
        await p.close();
      }
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
