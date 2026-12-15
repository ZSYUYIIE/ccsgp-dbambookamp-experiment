# Five model comparison

## Original held-out tests

| Encoder | Coffee | Tomato | Chili | Mango | Guava | Citrus | Mean AUC | Mean Brier |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| CLIP | 0.947 | 0.982 | 0.863 | 1.000 | 1.000 | 1.000 | 0.965 | 0.037 |
| SigLIP | 0.950 | 0.980 | 0.899 | 1.000 | 1.000 | 1.000 | 0.972 | 0.036 |
| V2 original | 0.942 | 0.928 | 0.882 | 1.000 | 1.000 | 1.000 | 0.959 | 0.046 |
| V2 pooled | 0.946 | 0.936 | 0.898 | 1.000 | 1.000 | 1.000 | 0.964 | 0.042 |
| V3 Large | 0.733 | 0.746 | 0.656 | 0.997 | 0.992 | 0.982 | 0.851 | 0.088 |

## Independent public tests

| Encoder | Coffee | Tomato | Chili | Mango | Guava | Citrus | Mean AUC | Mean Brier |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| CLIP | 0.982 | 0.752 | 0.888 | 0.975 | 0.955 | 0.862 | 0.902 | 0.213 |
| SigLIP | 0.989 | 0.858 | 0.883 | 0.976 | 0.958 | 0.945 | 0.935 | 0.201 |
| V2 original | 0.914 | 0.614 | 0.862 | 0.958 | 0.907 | 0.870 | 0.854 | 0.264 |
| V2 pooled | 0.908 | 0.620 | 0.883 | 0.980 | 0.910 | 0.935 | 0.872 | 0.255 |
| V3 Large | 0.734 | 0.307 | 0.546 | 0.720 | 0.752 | 0.604 | 0.611 | 0.362 |

## Leaf detection and high healthy scores

| Encoder | Held-out leaf AUC | External leaf AUC | Leaves scored below 50% | Non-leaves scored as leaf ≥50% | Damaged leaves ≥80% healthy |
|---|---:|---:|---:|---:|---:|
| CLIP | 1.000 | 1.000 | 0/790 | 31/280 | 3/345 |
| SigLIP | 1.000 | 1.000 | 3/790 | 3/280 | 3/345 |
| V2 original | 1.000 | 0.996 | 2/790 | 47/280 | 22/345 |
| V2 pooled | 1.000 | 0.998 | 1/790 | 33/280 | 11/345 |
| V3 Large | 0.992 | 0.918 | 29/790 | 84/280 | 24/345 |

## Independent AUC by source

| Source | Healthy | Damaged | CLIP | SigLIP | V2 original | V2 pooled | V3 Large |
|---|---:|---:|---:|---:|---:|---:|---:|
| Project-AgML/guava_disease_classification | 50 | 50 | 0.955 | 0.958 | 0.907 | 0.910 | 0.752 |
| Project-AgML/citrusuat_disease_classification | 50 | 50 | 0.962 | 0.990 | 0.893 | 0.966 | 0.588 |
| Project-AgML/citrus_fruit_leaf_disease_classification | 50 | 50 | 0.896 | 0.965 | 0.839 | 0.897 | 0.622 |
| Project-AgML/chili_leaf_curl_detection | 50 | 50 | 0.888 | 0.883 | 0.862 | 0.883 | 0.546 |
| GVJahnavi/PlantVillage_dataset | 50 | 50 | 0.752 | 0.858 | 0.614 | 0.620 | 0.307 |
| InriaXagriscienceFM/bracol_brazilian_arabica_coffee_leaf_ima_classification | 50 | 50 | 0.982 | 0.989 | 0.914 | 0.908 | 0.734 |
| pankajsthakre/mangoleafds2025 | 45 | 45 | 0.975 | 0.976 | 0.958 | 0.980 | 0.720 |
