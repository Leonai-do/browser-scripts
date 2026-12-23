# Effect of limiting repaints

![CPU and busiest GPU engine comparison](load.svg)

The initial build interpolated lighting colors with CSS between updates. The revision keeps the weighted RGB smoothing at the sampling rate and removes per-frame CSS color interpolation. Opacity fades remain. The tradeoff is more visible color steps at low sampling rates.

[Initial measurements](initial.md) · [Optimized measurements](README.md) · [Method](../bench/README.md)

| Mode | CPU change (pp) | GPU change (pp) | Working set change (MiB) | Worst gap before → after (ms) |
|---|---:|---:|---:|---:|
| Baseline | 0.07 | -0.94 | 38 | 10.3 → 9.4 |
| Solid | -0.05 | -0.70 | 20 | 12.8 → 9.5 |
| Ambient | -1.27 | -13.69 | 17 | 16.9 → 9.6 |
| Edge glow | -2.01 | -16.75 | -3 | 17.4 → 8.1 |
| Smart scene | -1.47 | -15.43 | -20 | 22.3 → 8.1 |
| Sunset | 0.00 | -1.03 | -34 | 24 → 8.9 |
| Ocean | -1.91 | -25.39 | -126 | 25.2 → 8.8 |
| Forest | 0.00 | -1.24 | -28 | 12.1 → 10.6 |
| Space | -0.05 | -1.43 | 20 | 11.9 → 8.8 |
| Fire | -2.99 | -32.68 | -233 | 24 → 8.1 |
| Maximum | -2.28 | -40.91 | -54 | 39.6 → 14.4 |

Changes are revision minus initial, calculated from the rounded report values. Percentage points (pp) are absolute differences. The baseline ran independently with each build. Differences between baseline rows show background variation. Worst gaps are single maxima, not averages.
