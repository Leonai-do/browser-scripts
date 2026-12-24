# Live YouTube fullscreen checks, 6.5.0

Tested on the Windows laptop in isolated Chrome profiles using [the original video](https://www.youtube.com/watch?v=77ic4RhdwFQ). Pressed F with the player focused. The scripted condition used centered playback and fullscreen lighting. The control loaded no script. No Tampermonkey installation was changed.

Largest consecutive animation callback gap in milliseconds during each switch window, including about one second after the fullscreen event. Drops are cumulative video counters at each checkpoint, including startup and resizing. They cannot be attributed to the switch alone.

| Chrome | Mode | Enter gap | Exit gap | Drops entry / exit | Upper pixel RGB |
|---|---|---:|---:|---:|---|
| Headless | Native | 524.1 | 451.8 | 0 / 0 | 3 4 5 |
| Headless | Ambient | 324.1 | 387.7 | 1 / 2 | 138 146 113 |
| Headless | Edge glow | 396.0 | 475.9 | 0 / 1 | 31 31 30 |
| Visible | Native | 216.0 | 167.9 | 0 / 0 | 4 4 5 |
| Visible | Ambient | 144.0 | 240.0 | 0 / 5 | 155 161 135 |

Visible runs decoded 1280 by 720. Ambient showed a longer worst exit gap in the visible resize test. Five frames were lost between entry and the end of that run. The following direct check separates resize from fullscreen.

## Visible Chrome without resize

Set LC_DIRECT=1. All direct runs were 720p. Counts below subtract the cumulative counter immediately before each switch from the reading about one second later.

| Mode | Entry gap ms | Exit gap ms | Entry drops | Exit drops |
|---|---:|---:|---:|---:|
| Native | 168 | 236 | 0 | 0 |
| Ambient centered | 216 | 160 | 0 | 2 |
| Experimental longer delay | 152 | 304 | 1 | 3 |
| Ambient with native layout | 335.9 | 355.8 | 0 | 1 |

LC_NATIVE_LAYOUT=1 disables centering. The experimental build restored framing after 400 ms and held sampling for up to 650 ms after exit. It did worse in this trial and was reverted. Keep the new option off if smoothness takes priority. No performance parity claim is supported.

Each resize trial used a 1440 by 900 CSS viewport, resized to 1440 by 810 and back before exiting. The 1440 by 810 video had 45 px above and below at entry. The layer count fell to zero in the matching aspect ratio and no strips remained after exit. The upper margin sample at (720,22) matched the requested RGB in the lit trials. The centered view returned at 88% width. The initial headless preflight without the resize measured 415.9/419.9 ms native and 396/439.9 ms Ambient, both with zero drops.

One trial per configuration is a functional check. Headless trials decoded 854 by 480. Network variability, layout differences, automatic quality and page load affect measurements. Callback gaps cannot establish how many frames reached the physical display or how the transition felt. The earlier local playback fixture excludes YouTube layout and streaming. Do not compare those timings directly.

From the script directory, set LC_PLAYWRIGHT to an absolute playwright-core package directory with its utilsBundle PNG decoder. Run node bench/live.cjs for the control, node bench/live.cjs Ambient for illumination or node bench/live.cjs "Edge glow". Set LC_VISIBLE=1 for visible Chrome. The script only reads a single screenshot pixel in memory. No media is saved.

Still open in [issue #1](https://github.com/Leonai-do/browser-scripts/issues/1) are repeated matched-resolution tests at 1080p and 4K, hardware counters, F11, monitor changes, encoded bars, captions and other aspect ratios.
