# Expanded Other plants study

## Coverage

| Role | Crop categories | Photos |
|---|---:|---:|
| train | 23 | 8196 |
| calibration | 3 | 207 |
| final | 4 | 287 |

## Fresh final species

### MobileNetV2

| Version | Mean AUC | Mean Brier | Healthy below 50% healthy | Damaged ≥50% healthy | Damaged ≥80% healthy | Brier change 95% interval |
|---|---:|---:|---:|---:|---:|---:|
| Current | 0.902 | 0.164 | 47/142 | 26/145 | 6/145 | — |
| Expanded | 0.911 | 0.139 | 19/142 | 31/145 | 9/145 | -0.056 to 0.009 |
| Expanded + calibration | 0.911 | 0.173 | 3/142 | 70/145 | 11/145 | -0.040 to 0.067 |
| Expanded + softening | 0.911 | 0.170 | 19/142 | 31/145 | 0/145 | -0.026 to 0.039 |

| Species | Healthy / damaged | Current Brier | Expanded | Calibrated | Softened | Current / calibrated high healthy errors |
|---|---:|---:|---:|---:|---:|---:|
| sugarcane | 36 / 39 | 0.201 | 0.149 | 0.194 | 0.184 | 1 / 3 |
| betel | 40 / 40 | 0.184 | 0.135 | 0.109 | 0.158 | 0 / 0 |
| groundnut | 40 / 40 | 0.111 | 0.078 | 0.147 | 0.148 | 3 / 2 |
| taro | 26 / 26 | 0.159 | 0.194 | 0.244 | 0.190 | 2 / 6 |

### Background substitutions

| Species | Paired leaves | Mean probability shift, current / expanded / calibrated / softened | Majority flips, current / expanded / calibrated / softened |
|---|---:|---:|---:|
| sugarcane | 6 | 0.039 / 0.182 / 0.139 / 0.088 | 0 / 1 / 2 / 1 |
| betel | 12 | 0.129 / 0.090 / 0.080 / 0.058 | 3 / 2 / 1 / 2 |
| groundnut | 12 | 0.191 / 0.152 / 0.120 / 0.097 | 1 / 0 / 3 / 0 |
| taro | 12 | 0.181 / 0.194 / 0.106 / 0.091 | 2 / 5 / 1 / 5 |

### Development checks

These samples are not the fresh final test. Calibration metrics evaluate the fitting species.

| Set | Current Brier | Expanded | Calibrated | Softened |
|---|---:|---:|---:|---:|
| calibration | 0.309 | 0.306 | 0.208 | 0.242 |
| regression | 0.134 | 0.070 | 0.130 | 0.121 |
### SigLIP

| Version | Mean AUC | Mean Brier | Healthy below 50% healthy | Damaged ≥50% healthy | Damaged ≥80% healthy | Brier change 95% interval |
|---|---:|---:|---:|---:|---:|---:|
| Current | 0.982 | 0.129 | 15/142 | 38/145 | 15/145 | — |
| Expanded | 0.961 | 0.101 | 1/142 | 37/145 | 12/145 | -0.048 to -0.007 |
| Expanded + calibration | 0.961 | 0.107 | 1/142 | 40/145 | 12/145 | -0.042 to 0.000 |
| Expanded + softening | 0.961 | 0.101 | 1/142 | 37/145 | 10/145 | -0.050 to -0.005 |

| Species | Healthy / damaged | Current Brier | Expanded | Calibrated | Softened | Current / calibrated high healthy errors |
|---|---:|---:|---:|---:|---:|---:|
| sugarcane | 36 / 39 | 0.136 | 0.150 | 0.162 | 0.148 | 3 / 6 |
| betel | 40 / 40 | 0.114 | 0.038 | 0.039 | 0.043 | 0 / 0 |
| groundnut | 40 / 40 | 0.082 | 0.057 | 0.062 | 0.057 | 5 / 4 |
| taro | 26 / 26 | 0.183 | 0.157 | 0.166 | 0.156 | 7 / 2 |

### Background substitutions

| Species | Paired leaves | Mean probability shift, current / expanded / calibrated / softened | Majority flips, current / expanded / calibrated / softened |
|---|---:|---:|---:|
| sugarcane | 6 | 0.335 / 0.175 / 0.164 / 0.167 | 3 / 1 / 0 / 1 |
| betel | 12 | 0.106 / 0.131 / 0.121 / 0.125 | 1 / 1 / 0 / 1 |
| groundnut | 12 | 0.078 / 0.082 / 0.085 / 0.092 | 0 / 0 / 0 / 0 |
| taro | 12 | 0.155 / 0.194 / 0.178 / 0.187 | 2 / 3 / 3 / 3 |

### Development checks

These samples are not the fresh final test. Calibration metrics evaluate the fitting species.

| Set | Current Brier | Expanded | Calibrated | Softened |
|---|---:|---:|---:|---:|
| calibration | 0.158 | 0.134 | 0.129 | 0.134 |
| regression | 0.038 | 0.033 | 0.036 | 0.035 |
