# Measuring video playback and fullscreen switching

## What is being measured

The test runs the actual userscript in a new Chrome page for each trial. The script receives an in-memory equivalent of Tampermonkey's synchronous get/set calls. No extension is installed. Playwright intercepts all requests and serves a local player with YouTube-like selectors, a generated moving test pattern and a patterned background. No account, profile, cookies or YouTube media are used. Each process exits after a pass.

Chrome runs headless at 1600 × 900. Both the no-script control and scripted player occupy 1280 × 720 CSS pixels. FFmpeg creates a temporary 20 s H.264 testsrc2 clip at 1920 × 1080, 30 fps, CRF 20 and yuv420p. The clip loops if necessary. The player is muted. Warm-up is 2.8 seconds before the collector starts. Process discovery and Windows counter initialization can add time before measurement. The player is checked for size, mode, active state, progress and script exceptions.

- Baseline uses no script. It isolates extension logic from networking, YouTube experiments, ads and the rest of a signed-in page.
- Solid, Ambient, Edge glow, Smart scene, Sunset, Ocean, Forest, Space and Fire each use default settings except for centering and 80% sizing to match the control. Dynamic sampling targets 5 Hz. The actual rate can be lower.
- Maximum is a stress preset. It uses Edge glow at 15 Hz with 30 px blur, 85% opacity, 100% spread and intensity, 200% saturation, 40 px radius and automatic band detection. Opacity is below 100% so blur is active.
- Each pass uses one browser and a new context per condition. The second pass reverses the first order. The two orders reduce, but do not eliminate, thermal, scheduling, cache and background-load bias. The moving test pattern does not cover real-world color distributions or encoded black bands.

## Reproduce on Windows

Requirements include an installed Chrome browser, Node.js, Windows PowerShell 5.1 with English GPU Engine counters, and FFmpeg with libx264. Run from scripts/leon-cinema. Use a fresh LC_RUN name each time. Do not run two passes in parallel. Keep laptop power mode, other workloads and graphics selection consistent.

```powershell
npm install --no-save --package-lock=false playwright@1.65.2
$env:LC_RUN = 'my-machine'
$env:LC_SECONDS = '8'
$env:LC_REPEATS = '2'
node bench/run.cjs
node bench/report.cjs my-machine
```

If using existing tools, LC_PLAYWRIGHT can be the absolute path of an installed playwright package and LC_CHROME can point to chrome.exe. LC_SECONDS is the number of counter intervals, not an exact trial length. LC_START is the zero-based first round. LC_REPEATS is the exclusive upper bound. For the checked-in results, pass A used 0 and 1, pass B used 1 and 2. Separate passes fit the remote session time limit. LC_SMOKE=1 runs only three conditions for troubleshooting. The report requires the full set of modes.

The report verifies the script hash after normalizing line endings and compares fixture hashes. It writes results/summary.csv and results/README.md. Generate in a clean copy or back up any existing report first. Each run's environment.json and trials.jsonl contain the original observations. Each JSONL record groups one mode, its state, CPU/GPU/memory samples, frame totals and four transition observations. No process IDs or browsing history are exported. Use the git revision that produced a run when regenerating historical tables.

## Metrics and limitations

- CPU is the sum of Chrome process CPU deltas divided by elapsed wall time and logical processor count, times 100. A value of 1 is 1% of the entire logical machine. The harness and PowerShell collector are separate. Chrome process IDs are captured just before the sample window, so processes created or replaced later may be missed.
- Memory in MiB is summed Chrome working set divided by 1,048,576. It includes shared pages and may count them more than once. It is not private memory, a leak estimate or VRAM.
- GPU is a proxy for Chrome's busiest GPU engine. Windows GPU Engine utilization raw deltas use 100 ns ticks. The collector divides by elapsed seconds and 100,000, groups Chrome processes by adapter and engine, and takes the maximum group each interval. The Windows PowerShell Max overload uses whole percentage points for the per-process contributions. Interpret only broad differences. It is not board-wide utilization or an NVIDIA-only counter. The renderer string comes from Chrome. An enabled decode feature is not proof that every frame was hardware-decoded.
- CPU, working set and busiest-engine percentages are time-weighted over sample intervals. Frames and drops use deltas of getVideoPlaybackQuality() taken around the collector. Timing windows are close but not exactly identical. Frame drops during the switch test are counted separately.
- After steady playback the runner requests element fullscreen twice and exits twice. Enter/exit times are arithmetic means from request through the fullscreen event and two subsequent animation callbacks. Raw eventMs stores event time. Worst gap is the longest interval between animation callbacks, including the initial delay, from request through 500 ms after the two callbacks. It is a scheduling proxy, not display latency, input-to-photon time, or a guarantee that the screen looked smooth. The runner verifies that cinema lighting suspends and returns.
- These runs do not exercise the native Chrome F11 animation, OS display-mode switches, actual YouTube controls, DASH streaming, extensions, HDR or multiple physical displays. The small sample count does not support statistical significance claims. Confirm perceived smoothness interactively.

## Offline control regression test

Install Python Playwright, its Chromium runtime, and FFmpeg with libvpx. Run `python bench/smoke.py` or set LC_CHROME to an existing Chromium executable. The test intercepts the page request and plays generated WebM. It checks the nine mode selections, aspect ratio, crop exclusivity, viewport changes, cursor, outside-click guard, profile save/load/delete, reset and undo, scroll return, volume and playback rate. It does not assert every pixel or exercise live YouTube.

## Published runs

The laptop-01a and laptop-01b runs used 6.4.0 (1e9cc50). The laptop-02a and laptop-02b runs used 6.4.1 (6210bc8). Each pair reverses trial order. From the script directory run node bench/report.cjs laptop-02a laptop-02b followed by node bench/compare.cjs to rebuild the comparison against the archived initial.csv.
