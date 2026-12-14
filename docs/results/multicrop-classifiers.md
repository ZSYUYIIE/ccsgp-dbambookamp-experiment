# Experimental classifiers for coffee, tomato and chili

Generated 2026-12-14T07:31:27.853Z. The live app is unchanged.

| Plant | Train / validation / test | Baseline AUC | Trained AUC | Baseline Brier | Trained Brier |
|---|---|---|---|---|---|
| coffee | 886 / 291 / 301 | 0.813 | 0.947 | 0.191 | 0.083 |
| tomato | 541 / 133 / 69 | 0.664 | 0.982 | 0.176 | 0.029 |
| chili | 298 / 113 / 120 | 0.660 | 0.863 | 0.239 | 0.104 |

| Plant | Test healthy | Test damaged |
|---|---|---|
| coffee | 157 | 144 |
| tomato | 8 | 61 |
| chili | 20 | 100 |

Higher AUC and lower Brier are better. Scores compare healthy against damaged, conditional on a leaf. The not-a-leaf detector is unchanged and is not evaluated here. Baseline is the current CLIP prompt score, renormalised over healthy and damaged.

The regularisation and temperature were chosen using validation only. Tomato keeps the official PlantDoc test split. Coffee and chili use deterministic blocks within source classes. Exact duplicates are removed, but plant identities and near-duplicate groups are unavailable. This is an exploratory comparison, with residual leakage risk. Public datasets do not establish accuracy on farm photos.

Sources and licences are recorded in docs/multicrop-data.md. Candidate weights and detailed predictions remain in gitignored results/multicrop/.

