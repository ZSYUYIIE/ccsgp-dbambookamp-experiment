# Exploratory softening only

This follow-up was motivated by errors observed on the test sets. It needs a new independent test before use.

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
| New test photos | 0.193 → 0.160 | -0.047 to -0.017 | 0.957 → 0.470 | 0.215 → 0.174 |
| Previous outside benchmark | 0.201 → 0.164 | -0.049 to -0.024 | 0.783 → 0.474 | 0.235 → 0.204 |
| Original held-out tests | 0.036 → 0.039 | 0.002 to 0.006 | 0.120 → 0.152 | 0.029 → 0.061 |

### New test photos

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| guava | 0.271 → 0.220 | -0.080 to -0.025 | 26 → 26 / 42 | 1 → 1 / 41 | 0 → 0 / 41 |
| tomato | 0.220 → 0.198 | -0.047 to 0.003 | 44 → 44 / 100 | 18 → 18 / 100 | 6 → 1 / 100 |
| citrus | 0.412 → 0.293 | -0.196 to -0.035 | 26 → 26 / 32 | 3 → 3 / 32 | 1 → 0 / 32 |
| coffee | 0.057 → 0.057 | -0.000 to 0.000 | 6 → 6 / 28 | 0 → 0 / 36 | 0 → 0 / 36 |
| mango | 0.034 → 0.034 | -0.000 to 0.000 | 2 → 2 / 36 | 2 → 2 / 36 | 1 → 1 / 36 |
| chili | 0.162 → 0.160 | -0.010 to 0.007 | 21 → 21 / 43 | 3 → 3 / 42 | 0 → 0 / 42 |
| Overall | 0.193 → 0.160 | -0.047 to -0.017 | 125 → 125 / 281 | 27 → 27 / 287 | 8 → 2 / 287 |

Reweighting this test to 20% healthy gives Brier 0.105 → 0.094. At 80% healthy it gives 0.281 → 0.228.

### Previous outside benchmark

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| citrus | 0.233 → 0.174 | -0.118 to -0.002 | 51 → 51 / 100 | 1 → 1 / 100 | 1 → 0 / 100 |
| coffee | 0.087 → 0.087 | -0.000 to 0.000 | 11 → 11 / 50 | 1 → 1 / 50 | 0 → 0 / 50 |
| guava | 0.332 → 0.243 | -0.119 to -0.060 | 39 → 39 / 50 | 0 → 0 / 50 | 0 → 0 / 50 |
| mango | 0.060 → 0.060 | -0.000 to 0.000 | 6 → 6 / 45 | 1 → 1 / 45 | 1 → 1 / 45 |
| chili | 0.181 → 0.174 | -0.017 to 0.002 | 25 → 25 / 50 | 6 → 6 / 50 | 1 → 0 / 50 |
| tomato | 0.315 → 0.245 | -0.102 to -0.028 | 44 → 44 / 50 | 1 → 1 / 50 | 0 → 0 / 50 |
| Overall | 0.201 → 0.164 | -0.049 to -0.024 | 176 → 176 / 345 | 10 → 10 / 345 | 3 → 1 / 345 |

Reweighting this test to 20% healthy gives Brier 0.094 → 0.084. At 80% healthy it gives 0.308 → 0.244.

### Original held-out tests

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| chili | 0.088 → 0.092 | -0.006 to 0.011 | 12 → 12 / 20 | 6 → 6 / 100 | 0 → 0 / 100 |
| coffee | 0.078 → 0.078 | -0.000 to 0.000 | 5 → 5 / 157 | 25 → 25 / 144 | 13 → 13 / 144 |
| tomato | 0.040 → 0.044 | -0.004 to 0.010 | 3 → 3 / 8 | 1 → 1 / 61 | 0 → 0 / 61 |
| mango | 0.004 → 0.004 | -0.000 to 0.000 | 0 → 0 / 37 | 1 → 1 / 69 | 0 → 0 / 69 |
| guava | 0.003 → 0.011 | 0.004 to 0.011 | 0 → 0 / 192 | 1 → 1 / 202 | 1 → 0 / 202 |
| citrus | 0.000 → 0.007 | 0.004 to 0.010 | 0 → 0 / 40 | 0 → 0 / 108 | 0 → 0 / 108 |
| Overall | 0.036 → 0.039 | 0.002 to 0.006 | 20 → 20 / 454 | 34 → 34 / 684 | 14 → 13 / 684 |

Reweighting this test to 20% healthy gives Brier 0.046 → 0.049. At 80% healthy it gives 0.092 → 0.089.

### Tomato transfer to new collections

| Source | Photos | Brier | Damaged scored ≥80% healthy |
|---|---:|---:|---:|
| AD greenhouse | 100 | 0.301 → 0.240 | 0 → 0 / 50 |
| Nigeria field | 100 | 0.138 → 0.155 | 6 → 1 / 50 |
| Kasaisa | 36 | 0.060 → 0.101 | 0 → 0 / 21 |
| Kukareta | 30 | 0.132 → 0.151 | 1 → 0 / 15 |
| Dikumari | 34 | 0.227 → 0.215 | 5 → 1 / 14 |

### Citrus transfer to existing outside collections

| Source | Photos | Brier | Damaged scored ≥80% healthy |
|---|---:|---:|---:|
| CitrusUAT | 100 | 0.066 → 0.105 | 1 → 0 / 50 |
| Citrus fruit and leaf | 100 | 0.400 → 0.244 | 0 → 0 / 50 |

## MobileNetV2 pooled

| Test | Brier | Change 95% interval | Log loss | Calibration error |
|---|---:|---:|---:|---:|
| New test photos | 0.238 → 0.180 | -0.082 to -0.032 | 1.820 → 0.518 | 0.238 → 0.166 |
| Previous outside benchmark | 0.255 → 0.175 | -0.103 to -0.053 | 1.398 → 0.509 | 0.266 → 0.174 |
| Original held-out tests | 0.042 → 0.067 | 0.011 to 0.035 | 0.135 → 0.237 | 0.031 → 0.120 |

### New test photos

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| guava | 0.160 → 0.130 | -0.060 to -0.003 | 12 → 12 / 42 | 4 → 4 / 41 | 2 → 1 / 41 |
| tomato | 0.342 → 0.234 | -0.179 to -0.034 | 80 → 80 / 100 | 9 → 9 / 100 | 3 → 0 / 100 |
| citrus | 0.499 → 0.307 | -0.310 to -0.060 | 32 → 32 / 32 | 0 → 0 / 32 | 0 → 0 / 32 |
| coffee | 0.162 → 0.157 | -0.009 to -0.001 | 7 → 7 / 28 | 12 → 12 / 36 | 3 → 3 / 36 |
| mango | 0.083 → 0.074 | -0.030 to 0.009 | 5 → 5 / 36 | 2 → 2 / 36 | 1 → 0 / 36 |
| chili | 0.181 → 0.176 | -0.024 to 0.012 | 22 → 22 / 43 | 3 → 3 / 42 | 1 → 0 / 42 |
| Overall | 0.238 → 0.180 | -0.082 to -0.032 | 158 → 158 / 281 | 30 → 30 / 287 | 10 → 4 / 287 |

Reweighting this test to 20% healthy gives Brier 0.137 → 0.127. At 80% healthy it gives 0.336 → 0.231.

### Previous outside benchmark

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| citrus | 0.436 → 0.219 | -0.292 to -0.110 | 91 → 91 / 100 | 0 → 0 / 100 | 0 → 0 / 100 |
| coffee | 0.142 → 0.140 | -0.006 to 0.001 | 4 → 4 / 50 | 17 → 17 / 50 | 4 → 4 / 50 |
| guava | 0.155 → 0.137 | -0.048 to 0.007 | 15 → 15 / 50 | 4 → 4 / 50 | 4 → 2 / 50 |
| mango | 0.127 → 0.102 | -0.046 to -0.006 | 12 → 12 / 45 | 2 → 2 / 45 | 1 → 0 / 45 |
| chili | 0.190 → 0.181 | -0.027 to 0.006 | 29 → 29 / 50 | 5 → 5 / 50 | 2 → 1 / 50 |
| tomato | 0.482 → 0.272 | -0.310 to -0.079 | 50 → 50 / 50 | 0 → 0 / 50 | 0 → 0 / 50 |
| Overall | 0.255 → 0.175 | -0.103 to -0.053 | 201 → 201 / 345 | 28 → 28 / 345 | 11 → 7 / 345 |

Reweighting this test to 20% healthy gives Brier 0.142 → 0.124. At 80% healthy it gives 0.369 → 0.226.

### Original held-out tests

| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| chili | 0.088 → 0.107 | 0.000 to 0.036 | 12 → 12 / 20 | 1 → 1 / 100 | 0 → 0 / 100 |
| coffee | 0.091 → 0.090 | -0.004 to 0.001 | 12 → 12 / 157 | 25 → 25 / 144 | 11 → 9 / 144 |
| tomato | 0.068 → 0.135 | -0.019 to 0.116 | 5 → 5 / 8 | 1 → 1 / 61 | 0 → 0 / 61 |
| mango | 0.000 → 0.000 | 0.000 to 0.001 | 0 → 0 / 37 | 0 → 0 / 69 | 0 → 0 / 69 |
| guava | 0.003 → 0.006 | 0.000 to 0.006 | 0 → 0 / 192 | 1 → 1 / 202 | 1 → 1 / 202 |
| citrus | 0.000 → 0.061 | 0.051 to 0.069 | 0 → 0 / 40 | 0 → 0 / 108 | 0 → 0 / 108 |
| Overall | 0.042 → 0.067 | 0.011 to 0.035 | 29 → 29 / 454 | 28 → 28 / 684 | 12 → 10 / 684 |

Reweighting this test to 20% healthy gives Brier 0.053 → 0.073. At 80% healthy it gives 0.128 → 0.112.

### Tomato transfer to new collections

| Source | Photos | Brier | Damaged scored ≥80% healthy |
|---|---:|---:|---:|
| AD greenhouse | 100 | 0.430 → 0.241 | 0 → 0 / 50 |
| Nigeria field | 100 | 0.253 → 0.227 | 3 → 0 / 50 |
| Kasaisa | 36 | 0.204 → 0.214 | 0 → 0 / 21 |
| Kukareta | 30 | 0.303 → 0.226 | 0 → 0 / 15 |
| Dikumari | 34 | 0.260 → 0.240 | 3 → 0 / 14 |

### Citrus transfer to existing outside collections

| Source | Photos | Brier | Damaged scored ≥80% healthy |
|---|---:|---:|---:|
| CitrusUAT | 100 | 0.410 → 0.200 | 0 → 0 / 50 |
| Citrus fruit and leaf | 100 | 0.462 → 0.238 | 0 → 0 / 50 |
