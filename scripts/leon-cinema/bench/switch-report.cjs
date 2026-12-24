const fs = require("fs"),
  path = require("path");
const dir = path.resolve(__dirname, "../results");
const groups = {};
const median = (a) => {
  if (!a.length) return "-";
  a.sort((x, y) => x - y);
  return (
    (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) /
    2
  ).toFixed(1);
};
const sum = (a) => a.reduce((x, y) => x + y, 0);
for (const file of fs
  .readdirSync(dir)
  .filter((x) => x.endsWith(".jsonl"))
  .sort()) {
  if (file === "paired.jsonl") continue;
  for (const line of fs
    .readFileSync(path.join(dir, file), "utf8")
    .trim()
    .split(/\r?\n/)) {
    const r = JSON.parse(line);
    const key = [file.split(".")[0], r.name, r.h, r.full ? "in" : "out"].join(
      " ",
    );
    const g = (groups[key] ??= { rows: [], excluded: 0 });
    if (
      r.ad ||
      !r.event ||
      r.startHeight !== r.h ||
      r.height !== r.h ||
      r.progress < (r.elapsed / 1000) * 0.9 ||
      r.frames < r.elapsed * 0.05 ||
      r.full !== (r.i % 2 === 0)
    ) {
      g.excluded++;
      continue;
    }
    g.rows.push(r);
  }
}
const lines = [
  "| Run / mode / pixels / direction | N | Excluded | Gap ms | Drops | Frames | Drop % | Draw ms | Bands |",
  "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
];
for (const [key, { rows: r, excluded }] of Object.entries(groups)) {
  const d = sum(r.map((x) => x.drops)),
    n = sum(r.map((x) => x.frames));
  lines.push(
    "| " +
      [
        key,
        r.length,
        excluded,
        median(r.map((x) => x.gap)),
        d,
        n,
        n ? ((100 * d) / n).toFixed(2) : "-",
        median(r.flatMap((x) => x.draws || [])),
        r.filter((x) => x.bands).length,
      ].join(" | ") +
      " |",
  );
}
fs.writeFileSync(path.join(dir, "switches.md"), lines.join("\n") + "\n");
console.log(lines.slice(2).join("\n"));
