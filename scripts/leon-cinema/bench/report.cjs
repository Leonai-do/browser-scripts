const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const root = path.join(__dirname, ".."),
  result = path.join(root, "results");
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
const dirs = process.argv.slice(2);
if (!dirs.length) throw Error("Pass result subdirectory names as arguments");
const digest = crypto
  .createHash("sha256")
  .update(
    fs
      .readFileSync(path.join(root, "leon-cinema.user.js"), "utf8")
      .replace(/\r\n/g, "\n"),
  )
  .digest("hex");
let clip;
const data = dirs.flatMap((d) => {
  const base = path.join(result, d),
    meta = JSON.parse(
      fs.readFileSync(path.join(base, "environment.json"), "utf8"),
    );
  assert.equal(meta.scriptSha256, digest, "Different script revision");
  clip ??= meta.clipSha256;
  assert.equal(meta.clipSha256, clip, "Different fixture");
  return fs
    .readFileSync(path.join(base, "trials.jsonl"), "utf8")
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
});
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const fmt = (x) => x.toFixed(2);
const records = names.map((name) => {
  const trials = data.filter((t) => t.name === name);
  assert(trials.length > 0, name);
  const tr = trials.flatMap((t) => t.transitions);
  const rows = trials.flatMap((t) => t.rows);
  for (const t of trials) {
    assert(
      t.state.width === 1280 &&
        t.state.height === 720 &&
        t.frames > 0 &&
        t.media > 0,
    );
    assert(
      t.transitions.length === 4 &&
        t.transitions.every(
          (v) =>
            v.fullscreen === v.enter &&
            v.lighting === (!v.enter && name !== "Baseline"),
        ),
    );
  }
  assert(
    rows.every(
      (r) =>
        r.cpuPct >= 0 &&
        r.busyEnginePct !== null &&
        r.gpuCounters > 0 &&
        r.workingMiB > 0,
    ),
  );
  const total = (k) => trials.reduce((n, t) => n + t[k], 0);
  const weighted = (k) =>
    mean(rows.map((r) => r[k] * r.seconds)) / mean(rows.map((r) => r.seconds));
  const time = (enter) =>
    mean(tr.filter((t) => t.enter === enter).map((t) => t.twoFramesMs));
  return {
    name,
    runs: trials.length,
    seconds: fmt(total("elapsed")),
    cpu: fmt(weighted("cpuPct")),
    gpu: fmt(weighted("busyEnginePct")),
    MiB: Math.round(weighted("workingMiB")),
    frames: total("frames"),
    drops: total("drops"),
    enter: fmt(time(true)),
    exit: fmt(time(false)),
    worstGap: fmt(Math.max(...tr.map((t) => t.maxGap))),
    transitionDrops: tr.reduce((a, t) => a + t.drops, 0),
  };
});
const columns = Object.keys(records[0]);
fs.writeFileSync(
  path.join(result, "summary.csv"),
  [columns.join(","), ...records.map((r) => Object.values(r).join(","))].join(
    "\n",
  ) + "\n",
);
const md = [
  "# Playback and fullscreen measurements",
  "",
  "The baseline used the same generated video at the same size without the userscript. All other rows ran the consolidated script. See the [method and limitations](../bench/README.md).",
  "",
  "| Mode | Runs | Seconds | CPU % | GPU % | MiB | Frames | Drops | Enter ms | Exit ms | Worst gap ms | Switch drops |",
  "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
  ...records.map((r) => "| " + Object.values(r).join(" | ") + " |"),
  "",
  "Raw runs: " +
    dirs.map((d) => "[" + d + "](" + d + "/trials.jsonl)").join(", ") +
    ".",
  "",
].join("\n");
fs.writeFileSync(path.join(result, "README.md"), md);
console.log(md);
