# Banana and papaya diversity round

[Method, data and limitations](banana-papaya-method.md) · [Per-image predictions](banana-papaya.csv)

Current = earlier Other plants baseline (SigLIP is published; MobileNetV2 remains offline). Parent = expanded SigLIP softened / expanded MobileNetV2 raw. New = residual classifier selected on development validation before this retest. Lower Brier means better probability error. All named crop classifiers and app versions remain unchanged.

## SigLIP

### Bintan regression

| Crop | Healthy / damaged | Current Brier | Parent Brier | New Brier | New − parent 95% block interval | Parent / new damaged ≥50% healthy | Parent / new damaged ≥80% healthy | Parent / new healthy misses |
|---|---:|---:|---:|---:|---|---:|---:|---:|
| banana | 25 / 25 | 0.243 | 0.133 | 0.124 | -0.016 to -0.002 | 7 / 6 | 3 / 3 | 2 / 2 |
| papaya | 12 / 24 | 0.319 | 0.150 | 0.124 | -0.039 to -0.016 | 8 / 6 | 1 / 1 | 0 / 0 |
| cucumber | 25 / 25 | 0.064 | 0.049 | 0.054 | -0.002 to 0.013 | 0 / 0 | 0 / 0 | 4 / 5 |
| chili | 25 / 25 | 0.045 | 0.059 | 0.058 | -0.006 to 0.003 | 5 / 5 | 0 / 0 | 0 / 0 |
| guava | 11 / 24 | 0.044 | 0.063 | 0.063 | -0.005 to 0.006 | 1 / 1 | 1 / 1 | 0 / 0 |
| mango | 21 / 24 | 0.006 | 0.013 | 0.011 | -0.004 to 0.000 | 0 / 0 | 0 / 0 | 0 / 0 |
| cassava | 25 / 25 | 0.102 | 0.024 | 0.016 | -0.017 to -0.002 | 1 / 1 | 0 / 0 | 0 / 0 |
| pineapple | 24 / 25 | 0.063 | 0.083 | 0.077 | -0.013 to 0.001 | 0 / 0 | 0 / 0 | 7 / 6 |

### Fresh collection

| Crop | Healthy / damaged | Current Brier | Parent Brier | New Brier | New − parent 95% block interval | Parent / new damaged ≥50% healthy | Parent / new damaged ≥80% healthy | Parent / new healthy misses |
|---|---:|---:|---:|---:|---|---:|---:|---:|
| banana | 80 / 80 | 0.156 | 0.176 | 0.177 | -0.005 to 0.007 | 11 / 8 | 2 / 3 | 32 / 36 |
| papaya | 78 / 77 | 0.145 | 0.132 | 0.138 | -0.007 to 0.019 | 16 / 11 | 4 / 2 | 16 / 19 |

### Prior fresh-species regression

| Crop | Healthy / damaged | Current Brier | Parent Brier | New Brier | New − parent 95% block interval | Parent / new damaged ≥50% healthy | Parent / new damaged ≥80% healthy | Parent / new healthy misses |
|---|---:|---:|---:|---:|---|---:|---:|---:|
| sugarcane | 36 / 39 | 0.136 | 0.148 | 0.155 | -0.002 to 0.016 | 19 / 17 | 5 / 6 | 0 / 0 |
| betel | 40 / 40 | 0.114 | 0.043 | 0.045 | -0.002 to 0.006 | 0 / 0 | 0 / 0 | 1 / 2 |
| groundnut | 40 / 40 | 0.082 | 0.057 | 0.058 | -0.004 to 0.006 | 5 / 5 | 4 / 4 | 0 / 0 |
| taro | 26 / 26 | 0.183 | 0.156 | 0.172 | -0.001 to 0.038 | 13 / 14 | 1 / 2 | 0 / 0 |

## MobileNetV2

### Bintan regression

| Crop | Healthy / damaged | Current Brier | Parent Brier | New Brier | New − parent 95% block interval | Parent / new damaged ≥50% healthy | Parent / new damaged ≥80% healthy | Parent / new healthy misses |
|---|---:|---:|---:|---:|---|---:|---:|---:|
| banana | 25 / 25 | 0.241 | 0.150 | 0.137 | -0.023 to -0.005 | 5 / 5 | 2 / 2 | 6 / 5 |
| papaya | 12 / 24 | 0.178 | 0.125 | 0.122 | -0.012 to 0.005 | 7 / 7 | 3 / 2 | 0 / 0 |
| cucumber | 25 / 25 | 0.144 | 0.070 | 0.080 | 0.004 to 0.017 | 1 / 2 | 0 / 0 | 4 / 4 |
| chili | 25 / 25 | 0.068 | 0.104 | 0.101 | -0.011 to 0.004 | 7 / 6 | 0 / 0 | 2 / 2 |
| guava | 11 / 24 | 0.082 | 0.121 | 0.117 | -0.008 to 0.000 | 5 / 5 | 3 / 3 | 0 / 0 |
| mango | 21 / 24 | 0.015 | 0.037 | 0.038 | -0.003 to 0.004 | 1 / 1 | 0 / 0 | 1 / 1 |
| cassava | 25 / 25 | 0.049 | 0.079 | 0.071 | -0.012 to -0.004 | 5 / 4 | 2 / 2 | 0 / 0 |
| pineapple | 24 / 25 | 0.242 | 0.086 | 0.088 | -0.003 to 0.007 | 0 / 0 | 0 / 0 | 5 / 5 |

### Fresh collection

| Crop | Healthy / damaged | Current Brier | Parent Brier | New Brier | New − parent 95% block interval | Parent / new damaged ≥50% healthy | Parent / new damaged ≥80% healthy | Parent / new healthy misses |
|---|---:|---:|---:|---:|---|---:|---:|---:|
| banana | 80 / 80 | 0.111 | 0.141 | 0.144 | -0.001 to 0.007 | 13 / 12 | 2 / 3 | 20 / 21 |
| papaya | 78 / 77 | 0.426 | 0.370 | 0.322 | -0.072 to -0.020 | 8 / 14 | 1 / 1 | 69 / 62 |

### Prior fresh-species regression

| Crop | Healthy / damaged | Current Brier | Parent Brier | New Brier | New − parent 95% block interval | Parent / new damaged ≥50% healthy | Parent / new damaged ≥80% healthy | Parent / new healthy misses |
|---|---:|---:|---:|---:|---|---:|---:|---:|
| sugarcane | 36 / 39 | 0.201 | 0.149 | 0.140 | -0.017 to -0.001 | 8 / 8 | 2 / 2 | 6 / 5 |
| betel | 40 / 40 | 0.184 | 0.135 | 0.139 | -0.000 to 0.009 | 1 / 1 | 0 / 0 | 12 / 15 |
| groundnut | 40 / 40 | 0.111 | 0.078 | 0.076 | -0.010 to 0.006 | 6 / 4 | 2 / 2 | 0 / 1 |
| taro | 26 / 26 | 0.159 | 0.194 | 0.202 | -0.009 to 0.026 | 16 / 17 | 5 / 6 | 1 / 1 |

