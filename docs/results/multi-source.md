# Multiple dataset training

## MobileNetV2

### Sources excluded from fitting

Each number averages source scores equally. Baseline comparison below excludes sources already seen by the original classifier.

| Crop | Sources tested | Photos | AUC before / after | Brier before / after | Damaged ≥80% healthy before / after |
|---|---:|---:|---:|---:|---:|
| chili | 2 | 433 | 0.934 / 0.925 | 0.329 / 0.311 | 3 / 42 |
| coffee | 3 | 363 | 0.934 / 0.968 | 0.126 / 0.124 | 13 / 1 |
| tomato | 3 | 480 | 0.735 / 0.720 | 0.383 / 0.305 | 4 / 8 |
| mango | 1 | 307 | 0.981 / 0.979 | 0.105 / 0.082 | 3 / 0 |
| guava | 1 | 341 | 0.897 / 0.872 | 0.173 / 0.150 | 16 / 18 |
| citrus | 3 | 379 | 0.876 / 0.902 | 0.439 / 0.290 | 0 / 0 |

### All source exclusions

The baseline already saw the original training collection when it is the excluded source. Its numbers on those folds are descriptive. The new model excludes that source entirely.

| Crop | Source | N | AUC before / after | Brier before / after |
|---|---|---:|---:|---:|
| chili | COLD-raw | 529 | 0.945 / 0.793 | 0.051 / 0.274 |
| chili | 7 | 350 | 0.905 / 0.894 | 0.183 / 0.160 |
| chili | new2 | 83 | 0.963 / 0.955 | 0.474 / 0.462 |
| coffee | RoCoLe | 1444 | 0.975 / 0.897 | 0.058 / 0.186 |
| coffee | 25 | 237 | 0.916 / 0.919 | 0.134 / 0.286 |
| coffee | 105 | 22 | 0.931 / 1.000 | 0.161 / 0.036 |
| coffee | new0 | 104 | 0.957 / 0.985 | 0.084 / 0.049 |
| tomato | PlantDoc | 721 | 0.993 / 0.830 | 0.019 / 0.154 |
| tomato | 12 | 200 | 0.648 / 0.568 | 0.480 / 0.406 |
| tomato | 103 | 140 | 0.784 / 0.801 | 0.428 / 0.321 |
| tomato | 106 | 140 | 0.773 / 0.793 | 0.240 / 0.187 |
| mango | mango-original | 528 | 1.000 / 0.999 | 0.002 / 0.037 |
| mango | 27 | 307 | 0.981 / 0.979 | 0.105 / 0.082 |
| guava | guava-original | 799 | 1.000 / 0.954 | 0.002 / 0.088 |
| guava | 0 | 341 | 0.897 / 0.872 | 0.173 / 0.150 |
| guava | new11 | 8 | — / — | 0.990 / 0.884 |
| citrus | citrus-original | 643 | 1.000 / 0.963 | 0.002 / 0.293 |
| citrus | 2 | 81 | 0.969 / 0.965 | 0.392 / 0.076 |
| citrus | 3 | 98 | 0.893 / 0.891 | 0.463 / 0.341 |
| citrus | 100 | 200 | 0.766 / 0.850 | 0.463 / 0.452 |

### Models trained across sources, held-out block test

| Crop | N | AUC before / after | Brier original / softened / multi | High healthy score on damaged before / after |
|---|---:|---:|---:|---:|
| chili | 306 | 0.887 / 0.943 | 0.134 / 0.138 / 0.093 | 1 / 10 |
| coffee | 597 | 0.952 / 0.962 | 0.083 / 0.083 / 0.074 | 20 / 12 |
| tomato | 527 | 0.636 / 0.669 | 0.247 / 0.196 / 0.216 | 3 / 11 |
| mango | 271 | 0.997 / 0.997 | 0.031 / 0.027 / 0.014 | 2 / 2 |
| guava | 496 | 0.993 / 0.995 | 0.027 / 0.026 / 0.032 | 6 / 7 |
| citrus | 319 | 0.927 / 0.986 | 0.135 / 0.112 / 0.043 | 0 / 5 |

### Changing the background

| Crop | Paired photos | Mean maximum probability shift before / after | Majority label changes before / after |
|---|---:|---:|---:|
| guava | 24 | 0.125 / 0.107 | 3 / 3 |
| tomato | 24 | 0.141 / 0.258 | 4 / 8 |
| citrus | 24 | 0.001 / 0.148 | 0 / 4 |
| coffee | 24 | 0.201 / 0.146 | 5 / 5 |
| mango | 24 | 0.300 / 0.059 | 8 / 2 |
| chili | 15 | 0.250 / 0.134 | 4 / 1 |
## SigLIP

### Sources excluded from fitting

Each number averages source scores equally. Baseline comparison below excludes sources already seen by the original classifier.

| Crop | Sources tested | Photos | AUC before / after | Brier before / after | Damaged ≥80% healthy before / after |
|---|---:|---:|---:|---:|---:|
| chili | 2 | 433 | 0.942 / 0.909 | 0.147 / 0.114 | 1 / 29 |
| coffee | 3 | 363 | 0.983 / 0.996 | 0.067 / 0.081 | 0 / 0 |
| tomato | 3 | 480 | 0.878 / 0.861 | 0.233 / 0.175 | 6 / 18 |
| mango | 1 | 307 | 0.980 / 0.973 | 0.057 / 0.066 | 4 / 4 |
| guava | 1 | 341 | 0.933 / 0.931 | 0.295 / 0.102 | 0 / 8 |
| citrus | 3 | 379 | 0.907 / 0.932 | 0.264 / 0.120 | 4 / 8 |

### All source exclusions

The baseline already saw the original training collection when it is the excluded source. Its numbers on those folds are descriptive. The new model excludes that source entirely.

| Crop | Source | N | AUC before / after | Brier before / after |
|---|---|---:|---:|---:|
| chili | COLD-raw | 529 | 0.963 / 0.881 | 0.049 / 0.128 |
| chili | 7 | 350 | 0.922 / 0.884 | 0.169 / 0.139 |
| chili | new2 | 83 | 0.962 / 0.935 | 0.125 / 0.090 |
| coffee | RoCoLe | 1444 | 0.977 / 0.940 | 0.053 / 0.119 |
| coffee | 25 | 237 | 0.995 / 0.995 | 0.071 / 0.187 |
| coffee | 105 | 22 | 0.958 / 1.000 | 0.073 / 0.013 |
| coffee | new0 | 104 | 0.994 / 0.992 | 0.057 / 0.042 |
| tomato | PlantDoc | 721 | 0.997 / 0.926 | 0.015 / 0.056 |
| tomato | 12 | 200 | 0.888 / 0.918 | 0.289 / 0.125 |
| tomato | 103 | 140 | 0.858 / 0.781 | 0.281 / 0.236 |
| tomato | 106 | 140 | 0.888 / 0.882 | 0.128 / 0.165 |
| mango | mango-original | 528 | 1.000 / 1.000 | 0.002 / 0.006 |
| mango | 27 | 307 | 0.980 / 0.973 | 0.057 / 0.066 |
| guava | guava-original | 799 | 1.000 / 0.993 | 0.003 / 0.029 |
| guava | 0 | 341 | 0.933 / 0.931 | 0.295 / 0.102 |
| guava | new11 | 8 | — / — | 0.710 / 0.501 |
| citrus | citrus-original | 643 | 1.000 / 0.987 | 0.000 / 0.134 |
| citrus | 2 | 81 | 0.988 / 0.982 | 0.067 / 0.103 |
| citrus | 3 | 98 | 0.964 / 0.977 | 0.403 / 0.073 |
| citrus | 100 | 200 | 0.770 / 0.839 | 0.320 / 0.184 |

### Models trained across sources, held-out block test

| Crop | N | AUC before / after | Brier original / softened / multi | High healthy score on damaged before / after |
|---|---:|---:|---:|---:|
| chili | 306 | 0.953 / 0.963 | 0.093 / 0.097 / 0.074 | 0 / 7 |
| coffee | 597 | 0.962 / 0.965 | 0.066 / 0.066 / 0.066 | 18 / 18 |
| tomato | 527 | 0.921 / 0.930 | 0.152 / 0.130 / 0.107 | 3 / 19 |
| mango | 271 | 0.996 / 0.997 | 0.019 / 0.019 / 0.010 | 2 / 2 |
| guava | 496 | 0.995 / 0.997 | 0.040 / 0.037 / 0.015 | 1 / 3 |
| citrus | 319 | 0.977 / 0.998 | 0.093 / 0.073 / 0.021 | 0 / 1 |

### Changing the background

| Crop | Paired photos | Mean maximum probability shift before / after | Majority label changes before / after |
|---|---:|---:|---:|
| guava | 24 | 0.073 / 0.085 | 1 / 1 |
| tomato | 24 | 0.185 / 0.155 | 4 / 4 |
| citrus | 24 | 0.056 / 0.082 | 1 / 1 |
| coffee | 24 | 0.064 / 0.123 | 1 / 2 |
| mango | 24 | 0.117 / 0.053 | 3 / 0 |
| chili | 15 | 0.157 / 0.156 | 3 / 3 |
