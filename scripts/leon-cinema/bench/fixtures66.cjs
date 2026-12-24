const fs = require("fs"),
  assert = require("node:assert/strict"),
  { chromium } = require(process.env.LC_PLAYWRIGHT);
(async () => {
  const b = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.route("**/*", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: '<style>body{margin:0}#movie_player{background:black;width:100vw;height:100vh;position:relative;overflow:hidden}video{position:absolute}#cc{position:absolute;bottom:10px}</style><div id="movie_player"><div class="html5-video-container"><video muted autoplay class="html5-main-video"></video></div><button id="cc">Captions</button></div>',
      }),
    );
    await p.goto("https://www.youtube.com/watch?v=fixture");
    await p.evaluate(async () => {
      window.GM_getValue = (k, d) =>
        ({
          leonCinemaProfilesV1: [
            {
              name: "Legacy",
              settings: { fullBands: true, mode: "Sunset", size: 88 },
            },
          ],
          fullMode: "Ambient",
          center: false,
          play: true,
        })[k] ?? d;
      window.GM_setValue = () => {};
      window.v = document.querySelector("video");
      window.m = document.querySelector("#movie_player");
      let c = document.createElement("canvas"),
        g = c.getContext("2d");
      let current = "plain";
      setInterval(() => paint(current), 80);
      window.paint = (kind = "plain") => {
        current = kind;
        g.fillStyle = "black";
        g.fillRect(0, 0, c.width, c.height);
        if (kind === "fade") return;
        let pad = kind === "plain" ? 0 : 60;
        g.fillStyle = "orange";
        g.fillRect(0, pad, c.width, c.height - 2 * pad);
        if (kind === "text") {
          g.fillStyle = "white";
          g.font = "bold 26px Arial";
          g.fillText("Subtitles stay visible", 130, c.height - 18);
        }
      };
      window.fit = () => {
        const a = Math.min(innerWidth / c.width, innerHeight / c.height),
          w = c.width * a,
          h = c.height * a;
        Object.assign(v.style, {
          width: w + "px",
          height: h + "px",
          left: (innerWidth - w) / 2 + "px",
          top: (innerHeight - h) / 2 + "px",
        });
      };
      window.change = async (w, h) => {
        c.width = w;
        c.height = h;
        paint();
        fit();
        v.srcObject?.getTracks().forEach((t) => t.stop());
        v.srcObject = c.captureStream(12);
        await v.play();
      };
      addEventListener("resize", fit);
      await change(640, 360);
    });
    await p.evaluate(fs.readFileSync("leon-cinema.user.js", "utf8"));
    await p.evaluate(() => {
      window.mode = (value) => {
        const el = document
          .getElementById("leon-cinema")
          .shadowRoot.querySelector('[title="Video fullscreen"]');
        el.value = value;
        el.dispatchEvent(new Event("input"));
      };
      window.layers = () =>
        Array.from(m.querySelectorAll("[data-lc-bands] div"));
      window.zoom = () => v.hasAttribute("data-lc-zoom");
    });
    await p.waitForFunction(() => m.hasAttribute("lc-active"));
    await p.evaluate(() => m.requestFullscreen());
    for (const [width, height] of [
      [1280, 720],
      [1280, 800],
      [1680, 720],
    ]) {
      await p.setViewportSize({ width, height });
      for (const [w, h] of [
        [480, 360],
        [270, 480],
        [640, 360],
        [956, 400],
      ]) {
        await p.evaluate(([w, h]) => change(w, h), [w, h]);
        await p.waitForFunction((w) => v.videoWidth === w, w);
        await p.waitForTimeout(350);
        const result = await p.evaluate(() => {
          const vbox = v.getBoundingClientRect();
          return [
            innerWidth,
            innerHeight,
            vbox.width,
            vbox.height,
            layers().length,
            layers().every((e) => {
              const r = e.getBoundingClientRect();
              return (
                getComputedStyle(e).pointerEvents === "none" &&
                (r.right <= vbox.left + 0.01 ||
                  r.left >= vbox.right - 0.01 ||
                  r.top >= vbox.bottom - 0.01 ||
                  r.bottom <= vbox.top + 0.01)
              );
            }),
            !!document.fullscreenElement,
          ];
        });
        console.log(width, height, w, h, result.join(","));
        assert.ok(
          result[5] &&
            result[6] &&
            Math.abs(result[2] / result[3] - w / h) < 0.001,
        );
        assert.equal(
          result[4],
          Math.abs(width / height - w / h) < 0.005 ? 0 : 2,
        );
      }
    }
    await p.evaluate(async () => {
      await change(640, 360);
      mode("Original");
    });
    await p.waitForFunction(() => layers().length === 0);
    await p.evaluate(() => mode("Edge glow"));
    await p.waitForFunction(
      () =>
        layers().length === 2 &&
        layers()[0].style.backgroundColor.startsWith("rgb"),
    );
    await p.evaluate(() => {
      window.changes = 0;
      new MutationObserver(() => changes++).observe(v, {
        attributes: true,
        attributeFilter: ["data-lc-zoom"],
      });
      mode("Smart crop");
      paint("bars");
    });
    await p.waitForFunction(() => zoom());
    console.log("crop", await p.evaluate(() => getComputedStyle(v).scale));
    await p.evaluate(() => paint("text"));
    await p.waitForFunction(() => !zoom());
    console.log("burned subtitles restored");
    const before = await p.evaluate(() => changes);
    await p.evaluate(() => paint("fade"));
    await p.waitForTimeout(1800);
    assert.ok(await p.evaluate((n) => !zoom() && changes === n, before));
    console.log("no crop changes in fade");
    await p.evaluate(() => paint("bars"));
    await p.waitForFunction(() => zoom());
    await p.evaluate(() => paint());
    await p.waitForFunction(() => !zoom());
    await p.evaluate(() => {
      m.querySelector("#cc").focus();
      mode("Ambient");
    });
    await p.waitForFunction(() => layers().length === 2);
    assert.ok(
      await p.evaluate(
        () =>
          document.activeElement.id === "cc" &&
          document.elementFromPoint(10, innerHeight - 18)?.id === "cc",
      ),
    );
    console.log("caption control focus and click target preserved");
    await p.keyboard.press("Alt+l");
    await p.waitForFunction(() => !layers().length);
    await p.keyboard.press("Alt+l");
    await p.waitForFunction(() => layers().length === 2);
    console.log("toggle passed");
    await p.evaluate(() => {
      window.setField = (title, value) => {
        let e = document
          .getElementById("leon-cinema")
          .shadowRoot.querySelector('[title="' + title + '"]');
        if (e.type === "checkbox") e.checked = value;
        else e.value = value;
        e.dispatchEvent(new Event("input"));
      };
      mode("Follow lighting");
    });
    for (const preset of [
      "Solid",
      "Sunset",
      "Ocean",
      "Forest",
      "Space",
      "Fire",
      "Smart scene",
    ]) {
      await p.evaluate((preset) => {
        setField("Lighting mode", preset);
        setField("Background color", "#cc0033");
      }, preset);
      await p.waitForTimeout(450);
      let colors = await p.evaluate(() =>
        layers().map((e) => e.style.backgroundColor),
      );
      console.log(preset, colors.join("/"));
      assert.equal(colors.length, 2);
      if (preset === "Solid") assert.equal(colors[0], "rgb(204, 0, 51)");
      else assert.ok(colors[0].startsWith("rgb"));
    }
    await p.evaluate(() => {
      window.oldRead = CanvasRenderingContext2D.prototype.getImageData;
      CanvasRenderingContext2D.prototype.getImageData = () => {
        throw Error("inaccessible");
      };
      mode("Smart crop");
      paint("bars");
    });
    await p.waitForTimeout(2000);
    assert.ok(await p.evaluate(() => !zoom() && !layers().length));
    console.log("blocked frames safe");
    await p.evaluate(() => {
      CanvasRenderingContext2D.prototype.getImageData = oldRead;
      document.dispatchEvent(new Event("yt-navigate-start"));
      history.replaceState(null, "", "/watch?v=second&list=playlist");
      document.dispatchEvent(new Event("yt-navigate-finish"));
      mode("Ambient");
    });
    await p.waitForFunction(() => layers().length === 2);
    console.log("playlist lifecycle restored");
    await p.evaluate(() => {
      v.pause();
      mode("Ambient");
    });
    await p.waitForFunction(() => layers().length === 2);
    await p.evaluate(() => v.play());
    await p.evaluate(() => document.exitFullscreen());
    await p.waitForFunction(
      () => !zoom() && !layers().length && m.hasAttribute("lc-active"),
    );
    await p.evaluate(() => {
      setField("Center player", true);
      setField("Manual cropping", true);
      setField("Top / bottom", 15);
    });
    await p.waitForTimeout(400);
    console.log(
      "manual",
      await p.evaluate(() => [
        m.clientWidth,
        m.clientHeight,
        v.getBoundingClientRect().height,
      ]),
    );
    assert.ok(
      await p.evaluate(
        () => v.getBoundingClientRect().height > m.clientHeight * 1.3,
      ),
    );
    await p.evaluate(() => {
      setField("Manual cropping", false);
      paint("plain");
    });
    await p.waitForTimeout(400);
    assert.ok(
      await p.evaluate(
        () => Math.abs(v.getBoundingClientRect().height - m.clientHeight) < 2,
      ),
    );
    console.log("manual reset passed");
    assert.equal(
      await p.evaluate(() => {
        const s = document.getElementById("leon-cinema").shadowRoot;
        s.querySelector("#profiles").value = "Legacy";
        [...s.querySelectorAll("button")]
          .find((b) => b.textContent === "Load")
          .click();
        return s.querySelector('[title="Video fullscreen"]').value;
      }),
      "Follow lighting",
    );
    console.log("legacy profile passed");
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
