# Other plants general classifiers

## New species excluded from condition training

| Plant | Healthy / damaged | MobileNetV2 AUC | SigLIP AUC | MobileNetV2 Brier | SigLIP Brier | Damaged ≥80% healthy V2 / SigLIP |
|---|---:|---:|---:|---:|---:|---:|
| apple | 35 / 35 | 0.913 | 0.998 | 0.217 | 0.072 | 0 / 4 |
| cherry | 35 / 35 | 0.940 | 0.996 | 0.147 | 0.110 | 0 / 4 |
| corn | 35 / 35 | 0.996 | 0.998 | 0.095 | 0.022 | 0 / 0 |
| grape | 35 / 35 | 0.976 | 1.000 | 0.191 | 0.012 | 0 / 0 |
| peach | 35 / 35 | 0.907 | 0.999 | 0.314 | 0.029 | 0 / 0 |
| potato | 30 / 35 | 0.981 | 1.000 | 0.336 | 0.001 | 0 / 0 |
| strawberry | 35 / 35 | 1.000 | 1.000 | 0.323 | 0.002 | 0 / 0 |
| bean | 35 / 35 | 0.893 | 0.998 | 0.178 | 0.046 | 0 / 0 |
| Equal plant average | 275 / 280 | 0.951 | 0.999 | 0.225 | 0.037 | 0 / 8 |

Brier for an always-50% reference is 0.250. Lower is better. Its AUC is 0.500. Macro values weight plants equally. The paired block bootstrap 95% range for SigLIP minus MobileNetV2 Brier is -0.233 to -0.127.

| Model | Healthy leaves below 50% healthy | Damaged leaves ≥50% healthy | Leaf detector below 50% leaf |
|---|---:|---:|---:|
| v2 | 176/275 | 3/280 | 0/555 |
| sig | 7/275 | 22/280 | 4/555 |

## MobileNetV2 on existing crops

### Entire crop excluded

The general classifier fits five crops. The crop-specific reference has previously trained on the sixth crop, so it has a knowledge advantage.

| Crop | N | General AUC | Current crop AUC | General Brier | Current crop Brier | General / current damaged ≥80% healthy |
|---|---:|---:|---:|---:|---:|---:|
| chili | 962 | 0.841 | 0.913 | 0.161 | 0.137 | 5 / 1 |
| coffee | 1807 | 0.864 | 0.967 | 0.150 | 0.072 | 101 / 37 |
| tomato | 1201 | 0.803 | 0.778 | 0.155 | 0.173 | 31 / 0 |
| mango | 835 | 0.986 | 0.996 | 0.072 | 0.034 | 18 / 0 |
| guava | 1148 | 0.955 | 0.983 | 0.086 | 0.052 | 17 / 11 |
| citrus | 1022 | 0.912 | 0.890 | 0.154 | 0.128 | 78 / 0 |

### Reserved blocks within the six training crops

| Crop | N | General AUC | Current crop AUC | General Brier | Current crop Brier | General / current damaged ≥80% healthy |
|---|---:|---:|---:|---:|---:|---:|
| chili | 278 | 0.935 | 0.940 | 0.094 | 0.102 | 5 / 0 |
| coffee | 613 | 0.919 | 0.954 | 0.109 | 0.081 | 16 / 15 |
| tomato | 477 | 0.796 | 0.683 | 0.186 | 0.200 | 5 / 0 |
| mango | 245 | 0.993 | 0.996 | 0.034 | 0.028 | 4 / 0 |
| guava | 510 | 0.989 | 0.995 | 0.045 | 0.026 | 3 / 2 |
| citrus | 322 | 0.976 | 0.875 | 0.063 | 0.131 | 2 / 0 |

## SigLIP on existing crops

### Entire crop excluded

The general classifier fits five crops. The crop-specific reference has previously trained on the sixth crop, so it has a knowledge advantage.

| Crop | N | General AUC | Current crop AUC | General Brier | Current crop Brier | General / current damaged ≥80% healthy |
|---|---:|---:|---:|---:|---:|---:|
| chili | 962 | 0.941 | 0.956 | 0.083 | 0.104 | 9 / 0 |
| coffee | 1807 | 0.927 | 0.975 | 0.108 | 0.056 | 113 / 26 |
| tomato | 1201 | 0.958 | 0.947 | 0.071 | 0.098 | 32 / 1 |
| mango | 835 | 0.997 | 0.997 | 0.022 | 0.023 | 2 / 4 |
| guava | 1148 | 0.990 | 0.981 | 0.047 | 0.078 | 1 / 0 |
| citrus | 1022 | 0.940 | 0.969 | 0.125 | 0.083 | 90 / 0 |

### Reserved blocks within the six training crops

| Crop | N | General AUC | Current crop AUC | General Brier | Current crop Brier | General / current damaged ≥80% healthy |
|---|---:|---:|---:|---:|---:|---:|
| chili | 278 | 0.929 | 0.946 | 0.102 | 0.086 | 13 / 0 |
| coffee | 613 | 0.951 | 0.965 | 0.073 | 0.060 | 22 / 13 |
| tomato | 477 | 0.972 | 0.934 | 0.060 | 0.138 | 8 / 0 |
| mango | 245 | 0.995 | 0.996 | 0.019 | 0.021 | 2 / 2 |
| guava | 510 | 0.997 | 0.990 | 0.025 | 0.043 | 2 / 0 |
| citrus | 322 | 0.983 | 0.977 | 0.046 | 0.078 | 1 / 0 |
