const fs = require("fs"),
  crypto = require("crypto"),
  assert = require("node:assert/strict");
const src = crypto
  .createHash("sha256")
  .update(fs.readFileSync("leon-cinema.user.js", "utf8").replace(/\r\n/g, "\n"))
  .digest("hex");
const label = process.argv[2] || "clean";
const records = fs
  .readFileSync("results/" + label + ".jsonl", "utf8")
  .trim()
  .split("\n")
  .map(JSON.parse);
assert.equal(records.length, 48);
const lines = [
  "| Stream | Playback | Drops / frames | Drop rate | Entry gap | Exit gap |",
  "|---|---|---:|---:|---:|---:|",
];
for (const h of [1080, 2160]) {
  for (const [block, name] of [
    "native",
    "ambient",
    "ambient",
    "native",
  ].entries()) {
    const rows = records.filter((r) => r.block === block && r.h === h);
    assert.deepEqual(
      rows.map((r) => r.i),
      [0, 1, 2, 3, 4, 5],
    );
    for (const r of rows) {
      assert.equal(r.name, name);
      assert.equal(r.revision, name === "native" ? null : src);
      assert.ok(
        !r.ad &&
          r.event &&
          r.startHeight === h &&
          r.height === h &&
          r.full === (r.i % 2 === 0),
      );
      assert.ok(
        r.progress >= r.elapsed * 0.0009 && r.frames >= r.elapsed * 0.05,
      );
      assert.equal(r.bands, name === "ambient" && r.full);
      assert.equal(r.center, name === "ambient" && !r.full);
      if (r.full) {
        const rect = r.rect[1];
        assert.ok(
          rect.every((n, i) => Math.abs(n - [0, 60, 1920, 1080][i]) < 2),
        );
        if (name === "ambient") assert.ok(r.color && r.color !== "black");
      }
    }
  }
  for (const name of ["native", "ambient"]) {
    const rows = records.filter((r) => r.name === name && r.h === h);
    const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
    const gaps = [true, false]
      .map((f) =>
        rows
          .filter((r) => r.full === f)
          .map((r) => r.gap)
          .sort((a, b) => a - b),
      )
      .map((x) => Math.round((x[2] + x[3]) / 2) + " ms");
    lines.push(
      "| " +
        [
          h + "p",
          name,
          sum("drops") + " / " + sum("frames"),
          ((100 * sum("drops")) / sum("frames")).toFixed(2) + "%",
          ...gaps,
        ].join(" | ") +
        " |",
    );
  }
}
console.log(lines.join("\n"));
