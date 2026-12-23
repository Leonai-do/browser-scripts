# Playback and fullscreen measurements

The baseline used the same generated video at the same size without the userscript. All other rows ran the consolidated script. See the [method and limitations](../bench/README.md).

| Mode | Runs | Seconds | CPU % | GPU % | MiB | Frames | Drops | Enter ms | Exit ms | Worst gap ms | Switch drops |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Baseline | 2 | 16.66 | 0.34 | 5.00 | 685 | 500 | 0 | 6.93 | 5.00 | 9.40 | 0 |
| Solid | 2 | 16.67 | 0.32 | 5.56 | 731 | 500 | 0 | 6.30 | 5.50 | 9.50 | 0 |
| Ambient | 2 | 16.72 | 0.42 | 5.58 | 795 | 501 | 0 | 6.37 | 5.00 | 9.60 | 0 |
| Edge glow | 2 | 16.71 | 0.45 | 5.14 | 803 | 501 | 0 | 6.08 | 6.02 | 8.10 | 0 |
| Smart scene | 2 | 16.65 | 0.36 | 4.71 | 794 | 500 | 0 | 6.37 | 6.28 | 8.10 | 0 |
| Sunset | 2 | 16.56 | 0.35 | 4.87 | 735 | 496 | 0 | 6.00 | 5.40 | 8.90 | 0 |
| Ocean | 2 | 16.62 | 0.30 | 4.88 | 742 | 499 | 0 | 7.03 | 7.02 | 8.80 | 0 |
| Forest | 2 | 16.58 | 0.31 | 5.27 | 736 | 497 | 0 | 6.65 | 5.92 | 10.60 | 0 |
| Space | 2 | 16.65 | 0.28 | 5.20 | 737 | 500 | 0 | 6.70 | 6.85 | 8.80 | 0 |
| Fire | 2 | 16.63 | 0.35 | 4.93 | 753 | 499 | 0 | 5.43 | 5.73 | 8.10 | 0 |
| Maximum | 2 | 16.65 | 0.70 | 11.14 | 796 | 499 | 0 | 6.37 | 6.40 | 14.40 | 0 |

[Per-transition timings](transitions.csv) · [CSV summary](summary.csv)

Raw runs: [laptop-02a](laptop-02a/trials.jsonl), [laptop-02b](laptop-02b/trials.jsonl).
