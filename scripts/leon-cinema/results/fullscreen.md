# Fullscreen performance on live YouTube

[All runs by direction](switches.md) · [Benchmark](../bench/switch.cjs) · [Report generator](../bench/switch-report.cjs)

## Verified comparison

[48 live switches](clean.jsonl), in native, Ambient, Ambient, native order. Six entries and six exits per mode and resolution. The median worst gaps and overall drop rates were close at 4K. 1080p showed no added median stall. This small sample does not establish equivalence. The first native 4K block dropped zero frames and the last dropped twelve. Ambient dropped two and ten respectively. Variation between blocks is larger than the aggregate difference. Chrome attributed long frames to YouTube code and layout even in native runs. Capturing frames also costs time, but counters cannot isolate the cause of any single drop.

| Stream | Playback | Drops / frames | Drop rate | Entry gap | Exit gap |
|---|---|---:|---:|---:|---:|
| 1080p | native | 5 / 1349 | 0.37% | 166 ms | 202 ms |
| 1080p | ambient | 4 / 1306 | 0.31% | 112 ms | 136 ms |
| 2160p | native | 12 / 1360 | 0.88% | 188 ms | 216 ms |
| 2160p | ambient | 12 / 1341 | 0.89% | 188 ms | 192 ms |

## Method

Visible, muted Windows Chrome on the laptop. A fresh context played [Costa Rica at 60 fps](https://www.youtube.com/watch?v=LXb3EKWsInQ) for each condition. The harness requested 1080p and then 2160p and checked the actual decoded height before and after each switch. These are source resolutions. A 1920 by 1200 CSS viewport provides 60 px margins above and below a 1920 by 1080 picture. This is not a physical 4K panel test.

The native condition has no injected code except instrumentation. Ambient runs the userscript with an in-memory settings adapter, centered at 88%, fullscreen margins enabled. The test uses the F key. This compares the complete feature to native playback. It does not measure Tampermonkey overhead, browser F11 or subjective smoothness.

Each row records one switch from just before the key until after the fullscreen event and a settling interval. Gap is the largest interval between consecutive requestAnimationFrame callbacks in that window, summarized as the median across runs. It is a main-thread stall indicator, not transition duration. Drops are differences in getVideoPlaybackQuality counters, divided by total frames including dropped frames. Video callback gaps, fullscreen event latency, long tasks, available buffer and playback progress are included separately. Long animation frame script categories use URL heuristics, so inline time cannot all be assigned to the userscript. Draw times count video drawImage calls on the main thread, including any page calls. Timing hooks add overhead to both conditions.

Exclude ads, missing events, wrong direction or resolution, playback advancing less than 90% of wall time, and windows delivering fewer than 50 total frames per second on this 60 fps clip. Raw records are retained. Inspect exclusions and avoid extrapolating to other machines. Streaming conditions, startup, page experiments, clock speeds and background load vary.

## Investigation log

- [before](before.jsonl) tested 6.5.0 in the maximized browser. Buffer ran out during Solid 4K. The next navigation timed out before layout and off could run.
- [margins](margins.jsonl) added the buffer gate and long animation frame attribution. The first native quality wait timed out. The old centered player failed to light the margins.
- [gpu](gpu.jsonl) compared a GPU-backed canvas and earlier restoration against native and 6.5.0. The old 4K exit median video draw took 82.3 ms. The experimental canvas reduced the draw call to 0.4 ms but moved the cost to synchronous pixel reads. Four reads took 211 ms in one 4K entry. The experiment was rejected. One old fullscreen measurement left a 1792 by 1008 video in a 2048 by 1146 player.
- [worker](worker.jsonl) and [check](check.jsonl) tested a worker and its fallback. YouTube blocked the blob worker under its content security policy. Zero worker replies confirmed that the synchronous fallback ran. The worker was removed.
- The initial investigations waited 1100 ms after the switch. The final comparison waits 1650 ms to include renewed lighting samples. Compare only like windows within each run. Earlier rows predate some instrumentation fields. Names such as ambient identify settings, not identical revisions. The revision field is a SHA-256 of the normalized source loaded by the harness.

## Changes

Release fixed sizing during event capture, before YouTube measures the player. Ignore redundant geometry notifications. Keep the prior color while dynamic sampling and automatic crop detection rest for 950 ms after the fullscreen event. A shorter resize timer cannot override this window. The FPS setting is a ceiling. After each copy the adaptive delay is the larger of the requested interval and 12 times the recent copy cost, with that extra delay capped at 750 ms. This can make scene changes less immediate on slow decoders. Static colors require no video copies.

## Reproduce

Use PowerShell in scripts/leon-cinema with Chrome and Node installed. Set LC_PLAYWRIGHT to the absolute path of the installed playwright-core package. Use a fresh run ID each time. The test opens temporary muted Chrome windows. Let them retain focus.

```powershell
$env:BANDS = '1'
$env:CYCLES = '3'
node bench/switch.cjs repeat1 native ambient ambient native
node bench/verify-switch.cjs repeat1
node bench/switch-report.cjs
```

The verifier expects the exact source hash and this four-block order. It checks resolution, progress, margin color presence, framing, screen geometry and counts. Use the release commit when verifying historical results. The exploratory [paired run](paired.jsonl) is excluded entirely. A stopped Cloud2Local wrapper left a child running, causing overlapping workloads. Both Node processes exited before the clean run. The harness now creates output files exclusively.
