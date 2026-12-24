const fs = require("fs"),
  assert = require("node:assert/strict"),
  crypto = require("crypto");
const dir = "results/v66/";
const data = process.argv.slice(2).flatMap((n) =>
  fs
    .readFileSync(dir + n + ".jsonl", "utf8")
    .trim()
    .split("\n")
    .map(JSON.parse),
);
const hash = crypto
  .createHash("sha256")
  .update(fs.readFileSync("leon-cinema.user.js", "utf8").replace(/\r\n/g, "\n"))
  .digest("hex");
const mean = (a, key) => a.reduce((s, r) => s + r[key], 0) / a.length;
const earlier = crypto
  .createHash("sha256")
  .update(
    fs
      .readFileSync("leon-cinema.user.js", "utf8")
      .replace(/\r\n/g, "\n")
      .replace(
        '    if (p.settings?.fullMode == null && p.settings?.fullBands)\n      save("fullMode", "Follow lighting");\n',
        "",
      ),
  )
  .digest("hex");
const lines = [
  "| Stream | Mode | CPU % | GPU % | MiB | Drops / frames | Drop % | Entry gap ms | Exit gap ms |",
  "|---|---|---:|---:|---:|---:|---:|---:|---:|",
];
for (const h of [1080, 2160])
  for (const [name, title] of Object.entries({
    native: "Native",
    original: "Original",
    ambient: "Ambient",
    edge: "Edge glow",
    smart: "Smart crop",
  })) {
    const rows = data.filter((r) => r.name === name && r.h === h);
    assert.ok(rows.length && rows.length % 2 === 0, name + h);
    for (const r of rows) {
      assert.ok(
        r.event &&
          r.full === (r.i % 2 === 0) &&
          !r.ad &&
          r.height === h &&
          r.startHeight === h &&
          r.progress >= r.elapsed * 0.0009 &&
          r.frames >= r.elapsed * 0.05,
        JSON.stringify([name, h, r.i, r.frames, r.elapsed]),
      );
      if (name !== "native")
        assert.ok(r.revision === hash || r.revision === earlier);
      assert.equal(r.bands, r.full && ["ambient", "edge"].includes(name));
      assert.equal(r.center, !r.full && name !== "native");
      if (r.full) {
        assert.equal(r.resources.length, 5);
        assert.ok(
          r.resources.every(
            (x) => x.gpuCounters && x.cpuPct >= 0 && x.workingMiB > 0,
          ),
        );
        assert.equal(r.zoom, false);
        if (r.bands) assert.ok(r.color);
        assert.ok(
          r.rect[1].every((v, k) => Math.abs(v - [0, 60, 1920, 1080][k]) < 2),
        );
        if (name !== "native") assert.equal(r.reads > 0, name !== "original");
      }
    }
    const enter = rows.filter((r) => r.full),
      exit = rows.filter((r) => !r.full),
      metrics = enter.flatMap((r) => r.resources),
      d = rows.reduce((s, r) => s + r.drops, 0),
      n = rows.reduce((s, r) => s + r.frames, 0);
    lines.push(
      "| " +
        [
          h,
          title,
          mean(metrics, "cpuPct").toFixed(2),
          mean(metrics, "busyEnginePct").toFixed(1),
          Math.round(mean(metrics, "workingMiB")),
          d + " / " + n,
          ((100 * d) / n).toFixed(2),
          Math.round(mean(enter, "gap")),
          Math.round(mean(exit, "gap")),
        ].join(" | ") +
        " |",
    );
  }
console.log(lines.join("\n"));
fs.writeFileSync(dir + "benchmark.md", lines.join("\n") + "\n");
