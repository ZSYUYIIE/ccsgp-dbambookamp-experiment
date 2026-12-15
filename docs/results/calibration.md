# Probability calibration results

Each pair shows the existing score followed by the calibrated score on the same photos. Lower Brier scores and log losses are better. Intervals show the change in Brier score. A negative change favours calibration.

| Crop | New fit photos | New test photos | Healthy in new test | Damaged in new test |
|---|---:|---:|---:|---:|
| guava | 102 | 83 | 42 | 41 |
| citrus | 80 | 64 | 32 | 32 |
| mango | 89 | 72 | 36 | 36 |
| coffee | 79 | 64 | 28 | 36 |
| tomato | 100 | 200 | 100 | 100 |
| chili | 105 | 85 | 43 | 42 |

## SigLIP

| Test | Brier | Change 95% interval | Log loss | Calibration error |
|---|---:|---:|---:|---:|
| New test photos | 0.193 → 0.126 | -0.097 to -0.032 | 0.957 → 0.400 | 0.215 → 0.109 |
| Previous outside benchmark | 0.201 → 0.106 | -0.119 to -0.067 | 0.783 → 0.343 | 0.235 → 0.114 |
| Original held-out tests | 0.036 → 0.050 | -0.005 to 0.033 | 0.120 → 0.176 | 0.029 → 0.070 |

### New test photos

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| guava | 0.271 → 0.136 | -0.200 to -0.076 | 26 → 12 / 42 | 1 → 3 / 41 | 0 → 1 / 41 |
| tomato | 0.220 → 0.205 | -0.089 to 0.065 | 44 → 14 / 100 | 18 → 40 / 100 | 6 → 27 / 100 |
| citrus | 0.412 → 0.252 | -0.297 to -0.002 | 26 → 19 / 32 | 3 → 8 / 32 | 1 → 1 / 32 |
| coffee | 0.057 → 0.026 | -0.050 to -0.016 | 6 → 2 / 28 | 0 → 0 / 36 | 0 → 0 / 36 |
| mango | 0.034 → 0.032 | -0.010 to 0.006 | 2 → 0 / 36 | 2 → 2 / 36 | 1 → 1 / 36 |
| chili | 0.162 → 0.108 | -0.118 to 0.020 | 21 → 1 / 43 | 3 → 12 / 42 | 0 → 4 / 42 |
| Overall | 0.193 → 0.126 | -0.097 to -0.032 | 125 → 48 / 281 | 27 → 65 / 287 | 8 → 34 / 287 |

Reweighting this test to 20% healthy gives Brier 0.105 → 0.127. At 80% healthy it gives 0.281 → 0.127.

### Previous outside benchmark

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| citrus | 0.233 → 0.110 | -0.207 to -0.034 | 51 → 24 / 100 | 1 → 5 / 100 | 1 → 1 / 100 |
| coffee | 0.087 → 0.052 | -0.051 to -0.020 | 11 → 4 / 50 | 1 → 1 / 50 | 0 → 1 / 50 |
| guava | 0.332 → 0.135 | -0.258 to -0.140 | 39 → 18 / 50 | 0 → 2 / 50 | 0 → 0 / 50 |
| mango | 0.060 → 0.049 | -0.020 to -0.003 | 6 → 3 / 45 | 1 → 2 / 45 | 1 → 1 / 45 |
| chili | 0.181 → 0.130 | -0.102 to 0.002 | 25 → 5 / 50 | 6 → 14 / 50 | 1 → 6 / 50 |
| tomato | 0.315 → 0.161 | -0.239 to -0.040 | 44 → 17 / 50 | 1 → 11 / 50 | 0 → 1 / 50 |
| Overall | 0.201 → 0.106 | -0.119 to -0.067 | 176 → 71 / 345 | 10 → 35 / 345 | 3 → 10 / 345 |

Reweighting this test to 20% healthy gives Brier 0.094 → 0.087. At 80% healthy it gives 0.308 → 0.125.

### Original held-out tests

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| chili | 0.088 → 0.131 | -0.042 to 0.130 | 12 → 2 / 20 | 6 → 18 / 100 | 0 → 7 / 100 |
| coffee | 0.078 → 0.091 | -0.003 to 0.029 | 5 → 3 / 157 | 25 → 34 / 144 | 13 → 19 / 144 |
| tomato | 0.040 → 0.048 | -0.061 to 0.065 | 3 → 1 / 8 | 1 → 3 / 61 | 0 → 2 / 61 |
| mango | 0.004 → 0.006 | 0.000 to 0.005 | 0 → 0 / 37 | 1 → 1 / 69 | 0 → 0 / 69 |
| guava | 0.003 → 0.015 | 0.003 to 0.023 | 0 → 0 / 192 | 1 → 6 / 202 | 1 → 1 / 202 |
| citrus | 0.000 → 0.010 | 0.005 to 0.018 | 0 → 0 / 40 | 0 → 1 / 108 | 0 → 0 / 108 |
| Overall | 0.036 → 0.050 | -0.005 to 0.033 | 20 → 6 / 454 | 34 → 63 / 684 | 14 → 29 / 684 |

Reweighting this test to 20% healthy gives Brier 0.046 → 0.060. At 80% healthy it gives 0.092 → 0.039.

### Tomato transfer to new collections

| Source | Photos | Brier | Damaged scored ≥80% healthy |
|---|---:|---:|---:|
| AD greenhouse | 100 | 0.301 → 0.166 | 0 → 5 / 50 |
| Nigeria field | 100 | 0.138 → 0.244 | 6 → 22 / 50 |
| Kasaisa | 36 | 0.060 → 0.186 | 0 → 6 / 21 |
| Kukareta | 30 | 0.132 → 0.207 | 1 → 5 / 15 |
| Dikumari | 34 | 0.227 → 0.339 | 5 → 11 / 14 |

### Citrus transfer to existing outside collections

| Source | Photos | Brier | Damaged scored ≥80% healthy |
|---|---:|---:|---:|
| CitrusUAT | 100 | 0.066 → 0.071 | 1 → 1 / 50 |
| Citrus fruit and leaf | 100 | 0.400 → 0.150 | 0 → 0 / 50 |

## MobileNetV2 pooled

| Test | Brier | Change 95% interval | Log loss | Calibration error |
|---|---:|---:|---:|---:|
| New test photos | 0.238 → 0.154 | -0.119 to -0.044 | 1.820 → 0.460 | 0.238 → 0.115 |
| Previous outside benchmark | 0.255 → 0.143 | -0.143 to -0.076 | 1.398 → 0.440 | 0.266 → 0.114 |
| Original held-out tests | 0.042 → 0.084 | 0.012 to 0.067 | 0.135 → 0.268 | 0.031 → 0.141 |

### New test photos

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| guava | 0.160 → 0.118 | -0.083 to -0.006 | 12 → 9 / 42 | 4 → 6 / 41 | 2 → 2 / 41 |
| tomato | 0.342 → 0.224 | -0.226 to -0.005 | 80 → 15 / 100 | 9 → 51 / 100 | 3 → 10 / 100 |
| citrus | 0.499 → 0.247 | -0.422 to -0.062 | 32 → 22 / 32 | 0 → 2 / 32 | 0 → 0 / 32 |
| coffee | 0.162 → 0.151 | -0.030 to 0.009 | 7 → 7 / 28 | 12 → 7 / 36 | 3 → 2 / 36 |
| mango | 0.083 → 0.053 | -0.063 to -0.004 | 5 → 4 / 36 | 2 → 2 / 36 | 1 → 1 / 36 |
| chili | 0.181 → 0.133 | -0.106 to 0.016 | 22 → 0 / 43 | 3 → 13 / 42 | 1 → 4 / 42 |
| Overall | 0.238 → 0.154 | -0.119 to -0.044 | 158 → 57 / 281 | 30 → 81 / 287 | 10 → 19 / 287 |

Reweighting this test to 20% healthy gives Brier 0.137 → 0.150. At 80% healthy it gives 0.336 → 0.160.

### Previous outside benchmark

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| citrus | 0.436 → 0.138 | -0.413 to -0.131 | 91 → 17 / 100 | 0 → 12 / 100 | 0 → 0 / 100 |
| coffee | 0.142 → 0.128 | -0.027 to -0.003 | 4 → 5 / 50 | 17 → 14 / 50 | 4 → 3 / 50 |
| guava | 0.155 → 0.120 | -0.069 to -0.004 | 15 → 9 / 50 | 4 → 6 / 50 | 4 → 4 / 50 |
| mango | 0.127 → 0.075 | -0.086 to -0.020 | 12 → 6 / 45 | 2 → 2 / 45 | 1 → 1 / 45 |
| chili | 0.190 → 0.129 | -0.112 to -0.009 | 29 → 3 / 50 | 5 → 13 / 50 | 2 → 6 / 50 |
| tomato | 0.482 → 0.265 | -0.332 to -0.068 | 50 → 37 / 50 | 0 → 6 / 50 | 0 → 0 / 50 |
| Overall | 0.255 → 0.143 | -0.143 to -0.076 | 201 → 77 / 345 | 28 → 53 / 345 | 11 → 14 / 345 |

Reweighting this test to 20% healthy gives Brier 0.142 → 0.130. At 80% healthy it gives 0.369 → 0.155.

### Original held-out tests

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| chili | 0.088 → 0.150 | -0.027 to 0.143 | 12 → 3 / 20 | 1 → 25 / 100 | 0 → 3 / 100 |
| coffee | 0.091 → 0.092 | -0.013 to 0.015 | 12 → 18 / 157 | 25 → 22 / 144 | 11 → 6 / 144 |
| tomato | 0.068 → 0.168 | -0.058 to 0.202 | 5 → 0 / 8 | 1 → 16 / 61 | 0 → 1 / 61 |
| mango | 0.000 → 0.001 | 0.000 to 0.002 | 0 → 0 / 37 | 0 → 0 / 69 | 0 → 0 / 69 |
| guava | 0.003 → 0.008 | 0.001 to 0.010 | 0 → 0 / 192 | 1 → 2 / 202 | 1 → 1 / 202 |
| citrus | 0.000 → 0.085 | 0.067 to 0.107 | 0 → 0 / 40 | 0 → 11 / 108 | 0 → 0 / 108 |
| Overall | 0.042 → 0.084 | 0.012 to 0.067 | 29 → 21 / 454 | 28 → 76 / 684 | 12 → 11 / 684 |

Reweighting this test to 20% healthy gives Brier 0.053 → 0.084. At 80% healthy it gives 0.128 → 0.055.

### Tomato transfer to new collections

| Source | Photos | Brier | Damaged scored ≥80% healthy |
|---|---:|---:|---:|
| AD greenhouse | 100 | 0.430 → 0.194 | 0 → 0 / 50 |
| Nigeria field | 100 | 0.253 → 0.254 | 3 → 10 / 50 |
| Kasaisa | 36 | 0.204 → 0.256 | 0 → 2 / 21 |
| Kukareta | 30 | 0.303 → 0.202 | 0 → 0 / 15 |
| Dikumari | 34 | 0.260 → 0.299 | 3 → 8 / 14 |

### Citrus transfer to existing outside collections

| Source | Photos | Brier | Damaged scored ≥80% healthy |
|---|---:|---:|---:|
| CitrusUAT | 100 | 0.410 → 0.115 | 0 → 0 / 50 |
| Citrus fruit and leaf | 100 | 0.462 → 0.161 | 0 → 0 / 50 |
