# Pending work

## Native player fullscreen

Tracked in [issue #1](https://github.com/Leonai-do/browser-scripts/issues/1). Version 6.5 adds optional ambient, solid and directional illumination for empty letterbox and pillarbox regions **inside native video fullscreen**. Verify across screens and aspect ratios. Keep the actual image, controls and captions unobstructed. Do not crop unless the viewer chooses it. Distinguish empty player area from encoded pixels. Check dark scenes and inaccessible frames before attempting automatic detection.

## Real-world smoothness validation

- Compare the released userscript with an extension-disabled control on the same live YouTube video, codec, playback resolution and network state. Capture both F11 and player fullscreen separately.
- Exercise at least 20 transitions after warm-up. Compare frame intervals, dropped frames and restoration at native display scale and a second monitor. Repeat with 4K60, HDR where available and a 4:3 or vertical source.
- Verify manual A–B seeking, captions, native speed changes, ad transitions, playlist navigation, real wheel hardware, end-card hover and native controls in each layout.
- Investigate compositor cost for blur and dynamic lighting. Evaluate frame callbacks and adaptive sampling only if measurements justify the complexity.
