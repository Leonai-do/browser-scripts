# Pending work

## Native player fullscreen

See [issue #1](https://github.com/Leonai-do/browser-scripts/issues/1) and [the 6.6 verification record](results/v66/README.md). Future testing should include long HDR sessions, uncommon subtitle placements and more hardware.

## Real-world smoothness validation

- Compare the released userscript with an extension-disabled control on the same live YouTube video, codec, playback resolution and network state. Capture both F11 and player fullscreen separately.
- Exercise at least 20 transitions after warm-up. Compare frame intervals, dropped frames and restoration at native display scale and a second monitor. Repeat with 4K60, HDR where available and a 4:3 or vertical source.
- Verify manual A–B seeking, captions, native speed changes, ad transitions, playlist navigation, real wheel hardware, end-card hover and native controls in each layout.
- Investigate compositor cost for blur and dynamic lighting. Evaluate frame callbacks and adaptive sampling only if measurements justify the complexity.
