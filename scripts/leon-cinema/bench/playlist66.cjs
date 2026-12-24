const fs = require("fs"),
  { chromium } = require(process.env.LC_PLAYWRIGHT),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    headless: false,
    args: ["--mute-audio"],
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    p.setDefaultTimeout(17000);
    await p.goto(
      "https://www.youtube.com/watch?v=kjBOesZCoqc&list=PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi",
      { waitUntil: "domcontentloaded" },
    );
    await p.waitForSelector("#movie_player video");
    await p.evaluate(() => {
      window.GM_getValue = (k, v) =>
        ({ fullMode: "Ambient", center: true })[k] ?? v;
      window.GM_setValue = () => {};
      let v = document.querySelector("#movie_player video");
      v.muted = true;
      v.play();
    });
    await p.evaluate(fs.readFileSync("leon-cinema.user.js", "utf8"));
    await p.waitForSelector("#movie_player[lc-center]");
    await p.waitForFunction(
      () =>
        document.querySelectorAll("ytd-playlist-panel-video-renderer").length >
        1,
    );
    const log = async () => {
      const row = await p.evaluate(() => {
        const m = document.querySelector("#movie_player"),
          v = m.querySelector("video");
        return [
          new URL(location.href).searchParams.get("v"),
          !!document.fullscreenElement,
          !!m.querySelector("[data-lc-bands]"),
          m.hasAttribute("lc-center"),
          v.paused,
          scrollY,
          document.querySelectorAll("#leon-cinema").length,
          document.querySelectorAll("[data-lc-bands]").length,
          m.matches(".ad-showing"),
        ];
      });
      console.log(JSON.stringify(row));
      return row;
    };
    await p.evaluate(() => document.querySelector("#movie_player").focus());
    await p.keyboard.press("f");
    await p.waitForFunction(
      () =>
        !!document.fullscreenElement &&
        !!document.querySelector("[data-lc-bands]"),
    );
    const old = await log();
    await p.keyboard.press("Shift+n");
    await p.waitForFunction(
      (id) => new URL(location.href).searchParams.get("v") !== id,
      old[0],
    );
    await p.waitForTimeout(4500);
    const next = await log();
    assert.ok(
      next[1] &&
        next[2] &&
        !next[3] &&
        !next[4] &&
        next[5] === 0 &&
        next[6] === 1 &&
        next[7] === 1 &&
        !next[8],
    );
    await p.evaluate(() => document.exitFullscreen());
    await p.waitForTimeout(1200);
    const back = await log();
    assert.ok(!back[1] && !back[2] && back[3] && back[5] === 0);
    console.log("PASS");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
