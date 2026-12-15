# Multiple source experiment

[Comparison tables](multi-source.md) · [Machine-readable scores](multi-source.csv)

The current models and apps are backed up in results/before-multisource with SHA-256 verification for 76 files, including encoders, classifiers and calibrators. The new candidates are results/multi/v2-candidate.json and sig-candidate.json. Neither is deployed. Encoder weights are frozen, so this experiment trains the small condition classifiers. The leaf classifiers stay byte-identical.

## Dataset and fitting

The fixed sample has 6,975 unique photos following byte deduplication and 303 additional similarity exclusions. Normal-orientation 64-bit difference hashes and average thumbnail differences screen near copies across all sources. This heuristic misses some edits and repeated views. The original multi-crop collections, the later public and calibration samples, and valid newly downloaded photos contribute. The sample was frozen while some public downloads were failing. The recorded manifest fixes the exact files used.

Source IDs in the score tables map as follows.

| ID | Collection |
|---|---|
| RoCoLe | Robusta coffee, Ecuador |
| 25 | BRACOL Arabica, Brazil |
| 105 | Additional coffee collection, possible overlap with other collections |
| new0 | Ethiopian coffee leaf dataset |
| COLD-raw | Original chili disease collection |
| 7 | Indian chili leaf curl collection |
| new2 | Ponorogo, East Java chili |
| PlantDoc | Original tomato collection |
| 12 | PlantVillage tomato |
| 103 | Abu Dhabi greenhouse tomato |
| 106 | Nigerian field tomato |
| mango-original | MangoLeafBD |
| 27 | MangoLeafDS2025 |
| guava-original | BU Guava |
| 0 | Guava fruit and leaf dataset, leaf records only |
| new11 | Eight newly downloaded healthy guava leaves, incomplete source |
| citrus-original | Original orange disease collection |
| 2 | CitrusUAT |
| 3 | Citrus fruit and leaf collection, leaf records only |
| 100 | Orange HLB |

The new guava source has only healthy examples. It contributes to training when available but is excluded from AUC comparisons. Its standalone Brier is reported descriptively. Mango has only two distinct collections. Baseline models have seen the original training collections. Comparisons on those source exclusions are therefore unequal, and are marked in the CSV. The headline averages use only sources absent from baseline training, with both classes present.

For each outer fold, an entire source is absent from fitting and hyperparameter selection. Training and validation among remaining sources use deterministic filename or row blocks. Original test rows stay out of those fits. We choose between L2 penalties 0.1 and 1 and temperatures 1, 2 and 4 using validation log loss. Observation weights give each source and label cell equal total mass. Standardisation statistics use only training rows. The two penalties and three temperatures were fixed before reading the new results.

Separate export candidates train on multiple sources with a deterministic block test reserved from every source plus the original test records. They are evaluated on the same test photos as the frozen original and conservative calibration versions. These are within-source block tests. They are separate from the whole-source exclusion experiment. Earlier benchmark results have influenced this development, so a new untouched field collection is still needed.

The sample labels come from publishers. We did not independently establish disease labels or plant identities. Balanced source weights and temperature scaling do not establish calibration at farm prevalence. Coffee's additional 22-photo collection is small and contains only four healthy leaves. Equal source averages give that collection as much weight as much larger collections, so consult the per-source tables.

## Background sensitivity

A fixed [U2Netp checkpoint](https://huggingface.co/BritishWerewolf/U-2-Netp/tree/7112208dbac3a3642496c8d54e2f0f9bb3dc1dc8) identifies probable foreground on 320-pixel images. We replace only pixels with foreground score below 0.08, leaving all other RGB values unchanged. Green and sand backgrounds are paired with the same decoded original. We retain masks with plausible foreground and background coverage, independent of condition predictions.

There are 135 selected photos across six crops and 405 paired inputs. Selection uses fresh samples from the calibration experiment. Some can enter fitting for the final candidates. Consequently this measures sensitivity of those particular models and photos, not an independent generalisation score. Some chili masks contain several leaves or small foreground losses. The contact sheet was inspected and these limitations were retained in the analysis. The masks and substitutions are not training augmentation.

The reported shift is the maximum absolute healthy-probability change across the two substitutions, averaged over original photos. Label flips mean at least one substitution crossed 50%. This test cannot prove background invariance and does not mimic every plantation environment. The mask review image is under results/multi/mask-review.png.

## Decision

The new models improve some source tests and worsen others. In particular, the new MobileNetV2 chili classifiers produce many more high healthy scores on damaged leaves when a source is excluded. Both models still show source and background sensitivity. Retain the original app and use these candidates for further research. Any deployment decision should consider each crop's false healthy scores along with ranking and probability error.

## Replay

The fixed manifest is eval/multi-sample.json. Photos remain local and are also indexed in data/organized. Replaying training requires the existing image feature caches.

```sh
node eval/multi-backup.mjs
node eval/test-multi-weights.mjs
node eval/round-features.mjs v2,sig eval/multi-sample.json
node eval/multi-train.mjs
node eval/multi-background-score.mjs
node eval/multi-export.mjs
node eval/multi-report.mjs
node eval/organize-photos.mjs
```

Original acquisition scripts are multi-fetch-index.mjs and multi-photos.mjs. The segmentation test is multi-background.mjs. Dataset access failures and unsupported images are logged in results/multi. Existing source-fold JSON results are cached, so use a new results directory or archive the fold files before changing the fitting code.

