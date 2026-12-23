# Playback and fullscreen measurements

The baseline used the same generated video at the same size without the userscript. All other rows ran the consolidated script. See the [method and limitations](../bench/README.md).

| Mode | Runs | Seconds | CPU % | GPU % | MiB | Frames | Drops | Enter ms | Exit ms | Worst gap ms | Switch drops |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Baseline | 2 | 16.75 | 0.27 | 5.94 | 647 | 503 | 0 | 6.53 | 6.45 | 10.30 | 0 |
| Solid | 2 | 16.67 | 0.37 | 6.26 | 711 | 499 | 0 | 6.10 | 6.20 | 12.80 | 0 |
| Ambient | 2 | 16.77 | 1.69 | 19.27 | 778 | 502 | 0 | 6.15 | 6.18 | 16.90 | 0 |
| Edge glow | 2 | 16.80 | 2.46 | 21.89 | 806 | 503 | 0 | 5.65 | 5.60 | 17.40 | 0 |
| Smart scene | 2 | 16.97 | 1.83 | 20.14 | 814 | 508 | 0 | 5.80 | 6.33 | 22.30 | 0 |
| Sunset | 2 | 16.86 | 0.35 | 5.90 | 769 | 506 | 0 | 6.20 | 4.95 | 24.00 | 0 |
| Ocean | 2 | 16.78 | 2.21 | 30.27 | 868 | 504 | 0 | 5.92 | 5.48 | 25.20 | 0 |
| Forest | 2 | 16.67 | 0.31 | 6.51 | 764 | 500 | 0 | 5.57 | 5.05 | 12.10 | 0 |
| Space | 2 | 16.58 | 0.33 | 6.63 | 717 | 497 | 0 | 6.07 | 7.13 | 11.90 | 0 |
| Fire | 2 | 16.95 | 3.34 | 37.61 | 986 | 508 | 0 | 6.90 | 4.97 | 24.00 | 0 |
| Maximum | 2 | 17.41 | 2.98 | 52.05 | 850 | 521 | 0 | 6.72 | 6.00 | 39.60 | 0 |

Raw runs: [laptop-01a](laptop-01a/trials.jsonl), [laptop-01b](laptop-01b/trials.jsonl).
