# Public photo test of crops recorded in Bintan

[Methods, sources and limitations](bintan-crops-method.md) · [Published app browser evidence](bintan-browser.json)

These are new public dataset photos of crops grown in Bintan. They were taken elsewhere. This is a relevance test and does not establish Bintan farm accuracy. No classifier was fitted or changed for this test. Lower Brier is better. Counts use a diagnostic 50% healthy cutoff, with high-healthy errors counted at 80%. Classifier results include images rejected by browser quality gates; the separate live app check returned 14 probability cards and two low-resolution retakes from 16 uploads.

## SigLIP

| Crop | Healthy / damaged | Current Other Brier | Expanded | Expanded softened | Current / expanded softened high healthy errors |
|---|---:|---:|---:|---:|---:|
| banana | 25 / 25 | 0.243 | 0.132 | 0.133 | 9 / 3 |
| papaya | 12 / 24 | 0.319 | 0.151 | 0.150 | 2 / 1 |
| cucumber | 25 / 25 | 0.064 | 0.048 | 0.049 | 0 / 0 |
| chili | 25 / 25 | 0.045 | 0.055 | 0.059 | 0 / 0 |
| guava | 11 / 24 | 0.044 | 0.059 | 0.063 | 0 / 1 |
| mango | 21 / 24 | 0.006 | 0.010 | 0.013 | 0 / 0 |
| cassava | 25 / 25 | 0.102 | 0.022 | 0.024 | 0 / 0 |
| pineapple | 24 / 25 | 0.063 | 0.084 | 0.083 | 0 / 0 |

| Crop | Current Other healthy misses | Expanded softened healthy misses | Current Other damaged ≥50% healthy | Expanded softened damaged ≥50% healthy |
|---|---:|---:|---:|---:|
| banana | 1/25 | 2/25 | 17/25 | 7/25 |
| papaya | 12/12 | 0/12 | 6/24 | 8/24 |
| cucumber | 5/25 | 4/25 | 0/25 | 0/25 |
| chili | 0/25 | 0/25 | 3/25 | 5/25 |
| guava | 0/11 | 0/11 | 2/24 | 1/24 |
| mango | 0/21 | 0/21 | 0/24 | 0/24 |
| cassava | 0/25 | 0/25 | 11/25 | 1/25 |
| pineapple | 6/24 | 7/24 | 0/25 | 0/25 |

### Named crop checks in the app

| Crop | Current named crop Brier | Current Other Brier | Named / Other high healthy errors |
|---|---:|---:|---:|
| chili | 0.130 | 0.045 | 0 / 0 |
| guava | 0.105 | 0.044 | 0 / 0 |
| mango | 0.022 | 0.006 | 0 / 0 |
## MobileNetV2

| Crop | Healthy / damaged | Current Other Brier | Expanded | Expanded softened | Current / expanded softened high healthy errors |
|---|---:|---:|---:|---:|---:|
| banana | 25 / 25 | 0.241 | 0.150 | 0.175 | 3 / 0 |
| papaya | 12 / 24 | 0.178 | 0.125 | 0.160 | 1 / 0 |
| cucumber | 25 / 25 | 0.144 | 0.070 | 0.124 | 0 / 0 |
| chili | 25 / 25 | 0.068 | 0.104 | 0.164 | 0 / 0 |
| guava | 11 / 24 | 0.082 | 0.121 | 0.148 | 2 / 0 |
| mango | 21 / 24 | 0.015 | 0.037 | 0.105 | 0 / 0 |
| cassava | 25 / 25 | 0.049 | 0.079 | 0.151 | 0 / 0 |
| pineapple | 24 / 25 | 0.242 | 0.086 | 0.125 | 0 / 0 |

| Crop | Current Other healthy misses | Expanded softened healthy misses | Current Other damaged ≥50% healthy | Expanded softened damaged ≥50% healthy |
|---|---:|---:|---:|---:|
| banana | 12/25 | 6/25 | 4/25 | 5/25 |
| papaya | 8/12 | 0/12 | 3/24 | 7/24 |
| cucumber | 10/25 | 4/25 | 0/25 | 1/25 |
| chili | 1/25 | 2/25 | 2/25 | 7/25 |
| guava | 1/11 | 0/11 | 3/24 | 5/24 |
| mango | 0/21 | 1/21 | 0/24 | 1/24 |
| cassava | 0/25 | 0/25 | 2/25 | 5/25 |
| pineapple | 15/24 | 5/24 | 0/25 | 0/25 |

### Named crop checks in the app

| Crop | Current named crop Brier | Current Other Brier | Named / Other high healthy errors |
|---|---:|---:|---:|
| chili | 0.167 | 0.068 | 0 / 0 |
| guava | 0.092 | 0.082 | 2 / 2 |
| mango | 0.071 | 0.015 | 0 / 0 |
