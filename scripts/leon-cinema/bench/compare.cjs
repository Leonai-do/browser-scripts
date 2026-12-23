// Run after generating summary.csv. Input files are fixed-schema outputs of report.cjs.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const dir = path.join(__dirname, "..", "results");
function table(file) {
  const [header, ...rows] = fs
    .readFileSync(path.join(dir, file), "utf8")
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(","));
  return rows.map((row) =>
    Object.fromEntries(
      header.map((key, i) => [key, i ? Number(row[i]) : row[i]]),
    ),
  );
}
const a = table("initial.csv"),
  b = table("summary.csv");
assert.deepEqual(
  a.map((x) => x.name),
  b.map((x) => x.name),
);
const columns = [
  ["cpu", "CPU · whole system %", 4],
  ["gpu", "GPU · busiest engine %", 60],
];
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 734" width="1040" height="734" role="img" aria-labelledby="title desc">',
  '<title id="title">Leon Cinema resource use by lighting mode</title>',
  '<desc id="desc">Initial 6.4.0 and optimized 6.4.1 trials on the same laptop. See tables for numbers.</desc>',
  '<rect width="1040" height="734" rx="14" fill="#141a1c"/>',
  '<g font-family="Segoe UI, Arial, sans-serif" fill="#edf3f0">',
];
function text(x, y, value, options = "") {
  svg.push(`<text x="${x}" y="${y}" ${options}>${value}</text>`);
}
text(
  28,
  42,
  "Leon Cinema  /  Playback load",
  'font-size="26" font-weight="600"',
);
text(
  28,
  71,
  "Chrome headless · Intel UHD · local 1080p30 video · two trials per condition",
  'fill="#b5c5c6" font-size="16"',
);
const colors = ["#a0afc2", "#70dfbb"];
colors.forEach((color, i) => {
  const x = 748 + i * 134;
  svg.push(`<rect x="${x}" y="33" width="20" height="9" fill="${color}"/>`);
  text(x + 28, 44, "6.4." + i, 'font-size="16"');
});
columns.forEach(([key, title, max], idx) => {
  const x = 180 + idx * 424;
  text(x, 114, title, 'font-size="18" font-weight="600"');
  for (let i = 0; i <= 4; i++) {
    const xx = x + i * 79;
    text(
      xx,
      141,
      (max * i) / 4,
      'fill="#a6babc" font-size="13" text-anchor="middle"',
    );
    svg.push(`<path d="M${xx} 151V676" stroke="#344042"/>`);
  }
  a.forEach((row, i) => {
    const y = 165 + i * 48;
    if (!idx) text(28, y + 11, row.name, 'font-size="17"');
    [row, b[i]].forEach((r, j) => {
      const width = (r[key] / max) * 316,
        yy = y + j * 16;
      svg.push(
        `<rect x="${x}" y="${yy - 7}" width="${width}" height="9" rx="2" fill="${colors[j]}"/>`,
      );
      text(
        x + width + 7,
        yy + 3,
        r[key].toFixed(2),
        `fill="${colors[j]}" font-size="13"`,
      );
    });
  });
});
text(
  28,
  710,
  "Baseline runs without the script. Maximum combines blur, auto crop and 15 Hz edge lighting. Lower is better.",
  'fill="#b5c5c6" font-size="15"',
);
svg.push("</g></svg>");
fs.writeFileSync(path.join(dir, "load.svg"), svg.join("\n") + "\n");
let md = [
  "# Effect of limiting repaints",
  "",
  "![CPU and busiest GPU engine comparison](load.svg)",
  "",
  "The initial build interpolated lighting colors with CSS between updates. The revision keeps the weighted RGB smoothing at the sampling rate and removes per-frame CSS color interpolation. Opacity fades remain. The tradeoff is more visible color steps at low sampling rates.",
  "",
  "[Initial measurements](initial.md) · [Optimized measurements](README.md) · [Method](../bench/README.md)",
  "",
  "| Mode | CPU change (pp) | GPU change (pp) | Working set change (MiB) | Worst gap before → after (ms) |",
  "|---|---:|---:|---:|---:|",
];
const delta = (x, y) => (y - x).toFixed(2);
a.forEach((r, i) => {
  const t = b[i];
  md.push(
    `| ${r.name} | ${delta(r.cpu, t.cpu)} | ${delta(r.gpu, t.gpu)} | ${t.MiB - r.MiB} | ${r.worstGap} → ${t.worstGap} |`,
  );
});
md.push(
  "",
  "Changes are revision minus initial, calculated from the rounded report values. Percentage points (pp) are absolute differences. The baseline ran independently with each build. Differences between baseline rows show background variation. Worst gaps are single maxima, not averages.",
  "",
);
fs.writeFileSync(path.join(dir, "comparison.md"), md.join("\n"));
