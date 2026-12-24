# Leon Cinema for YouTube

A compact, draggable set of playback and lighting controls for desktop YouTube watch pages. The distribution is one self-contained Tampermonkey userscript. It does not import remote code or send frame samples anywhere.

[Install](https://raw.githubusercontent.com/Leonai-do/browser-scripts/main/scripts/leon-cinema/leon-cinema.user.js) · [Source](leon-cinema.user.js) · [Laptop results](results/README.md) · [Benchmark methods](bench/README.md) · [Pending work](ROADMAP.md)

## Getting started

Use Tampermonkey on www.youtube.com. For upgrades, back up the current version and replace all contents of YouTube Lights Out with the linked source. Keep only one copy active. Save and reload the video. The existing LeonAI namespace and settings keys preserve the earlier configuration when upgrading in place.

## Controls

- Alt + L or right-click the bulb to toggle lighting. Alt + H opens settings. Esc closes the panel or restores lighting.
- Drag the header or bulb to move it. Double-click a slider to restore its default.
- Wheel over the video for volume. Shift and wheel change playback speed.
- Select Set A, advance, then Set B to repeat a clip. Stop pauses looping and Clear removes both points.
- Click the covered area to restore lighting or scroll to the comments.

### Lighting

Solid fills the surrounding area with the chosen color. Ambient averages the video frame. Edge glow estimates colors from four border regions. Smart scene uses approximate RGB rules and consecutive votes to choose a palette. It is not a trained classifier. Sunset, Forest and Space are static palettes. Ocean and Fire use gently varying colors unless the browser requests reduced motion.

Start with Solid at 100% for the lowest processing overhead. For responsive lighting try Ambient or Edge glow at 5 samples per second. The anti-flicker setting is a smoothing weight. Increase it for slower color changes. Spread affects directional lighting. Blur is disabled behind an opaque background. If the player occupies the entire viewport there may be no visible space for lighting. Frame access can fail on protected or restricted videos. A solid fallback remains available.

### Cinema

Use Center player for an independent size from 30–100%. Windowed fullscreen fits the largest uncropped rectangle in the browser viewport. A 16:9 movie on a 16:10 display still has space above and below. F11 changes the browser window, while the player's own fullscreen button enters native video fullscreen. When the lights are off, **Cinema ? Video fullscreen** controls what happens after pressing F or the fullscreen button. The prior layout returns on exit.

| Setting | Behavior |
|---|---|
| Original (default) | Leaves YouTube's picture and margins alone. |
| Ambient | Uses the average image color in unused player space. |
| Edge glow | Samples each edge separately for the adjacent margin. |
| Smart crop | Enlarges the image uniformly when stable embedded bars and spare screen space allow it. |
| Follow lighting | Keeps the Lighting tab's solid color, scene or preset. Older enabled profiles use this setting. |

Smart crop checks a 96 ? 54 image about twice a second. Three agreeing samples are required. It keeps a small safety margin, caps enlargement at 1.5? and backs off on dark frames, asymmetric bars, unavailable pixels or detected text in the margins. Native caption controls are outside the scaled video. Thin or brief burned-in text can be missed or temporarily clipped between samples. Choose Original when every source pixel matters. Manual crop controls apply to centered or windowed playback.

[6.6 fullscreen tests and hardware results](results/v66/README.md)

Cropping is off by default. Manual percentages apply **per edge**. Auto-detection samples once per second and needs four consistent, approximately symmetric observations before changing the crop. Fades and very dark footage can still confuse it. Turn it off to preserve every pixel. Hiding end cards, channel branding, information cards and nonessential controls is configurable. The script leaves YouTube's paid promotion disclosures alone.

### Automation and profiles

The Auto tab controls play, pause, scroll and outside clicks separately. The idle delay controls both the floating button and the cursor over the cinema mask. The player controls its own cursor. Settings sections collapse independently. Profiles store preferences, toolbar position and expanded sections using Tampermonkey storage. Reset keeps named profiles and saves a single recovery snapshot. A later reset replaces that snapshot. Loop timestamps belong to the current video and are cleared on navigation.

## Troubleshooting

Try Restore original framing if the player looks wrong. Compare Solid with the current lighting and turn off blur or automatic cropping if playback is choppy. Report the browser version, display scaling, source dimensions, theater setting and the precise fullscreen command used.

See [the roadmap](ROADMAP.md) for limits and future testing. Version 6.4 combines the 6.0 source and 6.1–6.3 revisions from the development conversation into one script. It uses event-driven geometry and a shared sampling timer.

See the [performance comparison](results/comparison.md) and [fullscreen timings](results/README.md).

## Fullscreen performance in 6.5.1

Dynamic lighting holds its last color for about a second during a fullscreen switch. The sampling rate is an upper limit and slows automatically when copying frames is expensive. See [live 1080p and 4K measurements](results/fullscreen.md).
