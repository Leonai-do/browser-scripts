# Leon Cinema 6.6 fullscreen verification

[Benchmark table](benchmark.md) · [Issue #1](https://github.com/Leonai-do/browser-scripts/issues/1)

## Results

All 40 switch records passed validation. Two cycles per configuration and resolution yielded 100 hardware samples. The table averages the two worst callback gaps per direction. In the second pass several modes experienced longer stalls. At 2160p, native dropped 0 of 1448 frames while the script dropped 2 to 9 across 1420 to 1439 frames per mode. Ambient recorded the largest mean 4K exit gap (286 ms versus 206 ms native). Edge glow had the highest drop rate (0.63%). These short trials show a remaining cost and do not prove native performance parity.

The [final fixture](fixture4.txt) verified rendered text inside a previously cropped band restored the picture, no crop toggles during a dark interval, and focus and hit testing on the caption control. It also verified the lighting shortcut, unavailable-frame fallback and migration of a saved profile. Manual crop changed the video height within the player and reset to fit. Smart crop detected the generated bars and applied 1.3125? uniformly. The fixture provides controlled cases rather than a general subtitle detector.

## What was measured

Visible Chrome on Windows played [a live YouTube 60 fps clip](https://www.youtube.com/watch?v=LXb3EKWsInQ) in temporary profiles, muted. The source was decoded at 1080p and 2160p in a 1920 × 1200 CSS viewport. This tests 4K decoding and compositing into a smaller viewport. The physical displays were tested separately. The control used no userscript. The four script modes used the same centered, 88% layout with Ambient outside fullscreen. The harness supplies in-memory settings in place of Tampermonkey.

Each mode used F to enter and exit player fullscreen. Both endpoints must match the requested decoded height, with no ad, the expected fullscreen state, at least 90% playback progress and at least 50 frames per second of wall time. The verifier checks geometry, presence of margin layers, restoration, color and sampling. The clip has no embedded bars, so Smart crop measures the cost of looking for bars without zooming. Its zoom path was exercised separately on generated frames.

After a 2.2 second settling period, Windows counters sampled the test Chrome process tree five times per fullscreen trial. CPU is a percentage of total logical CPU capacity. GPU is the busiest engine percentage among the tracked processes per interval, averaged across intervals. MiB sums working sets and can double-count shared memory. Counters cover settled fullscreen playback. Entry gap is the longest animation callback interval from the key through the end of the resource samples. Exit gap covers the key and about 1.65 seconds after the event. These unequal windows capture stalls, not exact transition durations. Drops are total dropped frames divided by all frames in both windows. Timing instrumentation and background load affect every run.

## Evidence

- [First run](first.jsonl) and [second run](second.jsonl) cover native, Original, Ambient, Edge glow and Smart crop. [Reverse order](reverse.jsonl) repeats conditions with the legacy profile migration added. No profile was loaded by the benchmark. Source hashes distinguish the builds.
- [Display check](display3.txt) moved the isolated browser from 125% to 100% scaling and back. Windows key messages went to the test Chrome handle only. F11 entered browser fullscreen, the player button entered video fullscreen, pause and seek preserved the layers, and Escape returned to browser fullscreen with the script framing restored and zero scroll. [Initial synthetic keys](display1.txt) needed CDP fallback. [First Windows attempt](display2.txt) stopped on a focus check. The final test addresses the temporary browser directly.
- [Playlist check](playlist1.txt) used Shift+N in a live YouTube playlist. Columns are video ID, fullscreen, bands, centered, paused, scroll position, script root count, margin layer count and ad flag.
- [Fixture matrix](fixture3.txt) covers 4:3, portrait, 16:9 and 2.39:1 videos in 16:9, 16:10 and ultrawide viewports. The fixture verifies aspect ratio and pointer-transparent strips outside the picture. It also checks solid color, five presets, Smart scene, unavailable pixels, navigation, mode changes, zoom, fade, manual crop and reset. [First fixture](fixture1.txt) timed out because the canvas capture source stopped producing updates. [Continuous redraw](fixture2.txt) passed.
- Treat these as functional checks and short performance samples. Dark footage, unusual subtitles, codecs, ads and future YouTube layout experiments can differ. No claim of universal subtitle recognition or identical performance.

## Reproduce

From scripts/leon-cinema in PowerShell with Chrome, Node and the Windows GPU Engine performance counters available, set LC_PLAYWRIGHT to your installed playwright-core path. Use unique run IDs. The display check assumes this laptop's two-screen layout and uses an isolated window.

```powershell
$env:BANDS = '1'
node bench/modes.cjs trialA native original ambient
node bench/modes.cjs trialB edge smart
node bench/modes.cjs trialC smart edge ambient original native
node bench/report66.cjs trialA trialB trialC
node bench/fixtures66.cjs
node bench/displays66.cjs
node bench/playlist66.cjs
```
