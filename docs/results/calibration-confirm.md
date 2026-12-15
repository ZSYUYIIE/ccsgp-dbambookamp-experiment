# Frozen calibration check

All three columns use identical new photos. This check tests new images. Sources can overlap earlier samples. Each triple shows baseline / full calibration / softening only. A lower Brier score means smaller probability errors.

## SigLIP

| Crop | Healthy / damaged count | Brier | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| mango | 28 / 29 | 0.066 / 0.055 / 0.066 | 4 / 4 / 4 | 1 / 1 / 1 | 0 / 0 / 0 |
| coffee | 4 / 18 | 0.073 / 0.059 / 0.073 | 2 / 2 / 2 | 0 / 0 / 0 | 0 / 0 / 0 |
| guava | 28 / 28 | 0.347 / 0.172 / 0.263 | 23 / 14 / 23 | 0 / 2 / 0 | 0 / 1 / 0 |
| chili | 30 / 30 | 0.183 / 0.098 / 0.175 | 19 / 4 / 19 | 2 / 5 / 2 | 0 / 2 / 0 |
| tomato | 40 / 40 | 0.166 / 0.151 / 0.166 | 17 / 4 / 17 | 2 / 14 / 2 | 0 / 5 / 0 |
| citrus | 26 / 30 | 0.284 / 0.163 / 0.209 | 17 / 10 / 17 | 1 / 4 / 1 | 1 / 1 / 0 |
| Overall | 156 / 175 | 0.187 / 0.116 / 0.159 | 82 / 38 / 82 | 6 / 26 / 6 | 1 / 9 / 0 |
| Tomato UAE | 20 / 20 | 0.229 / 0.132 / 0.200 | 12 / 4 / 12 | 1 / 4 / 1 | 0 / 1 / 0 |
| Tomato Nigeria | 20 / 20 | 0.103 / 0.170 / 0.131 | 5 / 0 / 5 | 1 / 10 / 1 | 0 / 4 / 0 |

Overall Brier is the unweighted mean across crops. Counts are pooled. The 95% paired block bootstrap ranges for change in Brier are -0.097 to -0.040 for full calibration and -0.040 to -0.016 for softening.

## MobileNetV2 pooled

| Crop | Healthy / damaged count | Brier | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| mango | 28 / 29 | 0.118 / 0.056 / 0.096 | 8 / 3 / 8 | 0 / 1 / 0 | 0 / 0 / 0 |
| coffee | 4 / 18 | 0.161 / 0.131 / 0.159 | 0 / 0 / 0 | 5 / 4 / 5 | 1 / 1 / 1 |
| guava | 28 / 28 | 0.248 / 0.189 / 0.201 | 8 / 7 / 8 | 7 / 7 / 7 | 5 / 4 / 3 |
| chili | 30 / 30 | 0.161 / 0.110 / 0.162 | 12 / 3 / 12 | 1 / 7 / 1 | 0 / 2 / 0 |
| tomato | 40 / 40 | 0.314 / 0.213 / 0.230 | 31 / 8 / 31 | 1 / 21 / 1 | 1 / 1 / 0 |
| citrus | 26 / 30 | 0.455 / 0.191 / 0.259 | 26 / 18 / 26 | 0 / 1 / 0 | 0 / 0 / 0 |
| Overall | 156 / 175 | 0.243 / 0.148 / 0.184 | 85 / 39 / 85 | 14 / 41 / 14 | 7 / 8 / 4 |
| Tomato UAE | 20 / 20 | 0.421 / 0.198 / 0.242 | 20 / 7 / 20 | 0 / 6 / 0 | 0 / 0 / 0 |
| Tomato Nigeria | 20 / 20 | 0.206 / 0.228 / 0.217 | 11 / 1 / 11 | 1 / 15 / 1 | 1 / 1 / 0 |

Overall Brier is the unweighted mean across crops. Counts are pooled. The 95% paired block bootstrap ranges for change in Brier are -0.131 to -0.056 for full calibration and -0.082 to -0.034 for softening.

