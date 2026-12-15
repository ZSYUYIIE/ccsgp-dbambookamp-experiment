# Broader Other plants study

[Results](general-expanded.md) · [Predictions](general-expanded.csv) · [Visual label audit](general-expanded-label-audit.csv)

## Purpose and preserved baselines

This study expands the condition classifier while reusing the frozen MobileNetV2 pooled encoder and SigLIP encoder. The prior Other plants heads, six crop-specific heads, leaf detectors and installed app files are preserved in results/general-v2. The public app is unchanged. general-v2-verify-backup.mjs checks app and baseline digests. Each new candidate retains the six named crop classifiers and leaf detector.

The baseline SigLIP general classifier is the version published in the app. The MobileNetV2 baseline is the earlier experimental general classifier, which has not been published as an Other plants option.

## Outcome

The fixed study contains 8,690 photos. Of these, 8,196 belong to the 23 development categories, with 4,450 fitting rows, 1,260 validation rows and 2,486 regression test rows. Calibration has 207 photos from three separate species. The final test has 287 photos from four fresh species, with 142 healthy and 145 damaged examples. There are 1,160 retained newly collected images beyond the earlier development collections. The review excludes 59 sampled images by class, the single-class okra sample is omitted and similarity screening excludes another 61 records.

Expanded SigLIP with softening is the strongest new trial candidate on mean probability error and high-healthy mistakes. Its final mean Brier decreases from 0.129 to 0.101, while damaged leaves at least 80% healthy decrease from 15 to 10. Ranking AUC decreases from 0.982 to 0.961. Sugarcane probability error is slightly worse even as three other species improve. This is a mixed improvement in transfer, not a uniform performance gain.

Expanded MobileNetV2 without extra calibration lowers final mean Brier from 0.164 to 0.139, but the bootstrap interval includes zero and high-healthy damaged leaves rise from 6 to 9. Full calibration transfers poorly. Softening eliminates the sampled high-healthy errors but worsens mean Brier to 0.170. There is no clear replacement winner for MobileNetV2.

Background sensitivity is also mixed. SigLIP becomes less sensitive on the accepted sugarcane pairs and more sensitive on betel, groundnut and taro. MobileNetV2 improves on betel and groundnut, while sensitivity increases on sugarcane and taro. Six sugarcane pairs are excluded by visual mask review because focal leaf preservation is ambiguous. The reviewed comparison retains 42 pairs, including six sugarcane pairs with unequal condition counts. The original condition test still uses all 287 photos.

All six expanded candidate variants are saved locally. No classifier or app has been deployed by this study.

## Coverage and separation

The original general head trained on six crop categories. The expanded study uses those crops, the eight former excluded-species development collections and nine additional training crop collections. These total 23 categories after okra was excluded because the accessible sample lacked usable healthy records. Calibration species are moringa, date palm and watermelon. Fresh final species are sugarcane, betel, groundnut and taro. Every record belonging to a calibration or final species is excluded from condition-classifier fitting. Final species are also excluded from hyperparameter selection and calibration.

All eight previously tested species become development species in this round. Their former 555-photo test is no longer an untouched evaluation for the expanded model. The new final species were fixed from dataset metadata and source-label availability before predictions. The original training protocol is results/general-v2/protocol.json, and data-quality amendments are recorded separately before fitting.

Additional training coverage includes rice, banana, papaya, cotton, tea, cucumber, eggplant, soybean and sunflower. The data contain controlled leaf photos and outdoor scenes with surrounding plants and varied framing. Each new crop has one additional collection in this round. Broader species coverage does not imply broad farm or season coverage within each species.

## Data acquisition and audit

Metadata and images come from public [Project AgML collections](https://huggingface.co/Project-AgML). Raw configurations are preferred where available. Fruit, root and stem categories identified from the source schema are excluded before sampling. Some default collections do not identify whether every image is original, so augmentation leakage cannot be ruled out.

The data server rejected some large row requests and rate-limited collection. Supported class filters and smaller requests recovered both classes. The sample caps each condition at 40 images per new source using a fixed hash, with no prediction-based selection. Exact hashes fix accepted files. Missing source pages can bias the collection, and numbered neighbours can still be repeated views of a plant.

A blinded visual review samples examples from every new source class. It checks whether the photographed tissue matches the leaf task and records obvious ambiguities. It does not verify disease diagnoses. Source labels remain unchanged for retained records. All watermelon Anthracnose records in this sample are excluded after the review showed fruits. Sunflower Gray_mold and Leaf_scars classes are excluded after flower-head or ambiguous tissue examples. Date-palm Black Scorch, Fusarium Wilt, Parlatoria Blanchardi and Rachis Blight classes are excluded after stem/rachis or mixed-tissue examples. These choices precede classifier fitting and final scoring.

Repeated-looking papaya views and marked leaves labelled healthy are documented. All new training collections stay wholly in classifier fitting during hyperparameter selection, reducing leakage from repeated new images into validation. Their new species still contribute to learning. Existing development images supply validation and regression test blocks, and are not a substitute for the fresh final species. No expert certification of plant identity or condition labels is implied.

Byte hashes and grayscale thumbnail difference hashes screen duplicates across the whole study. Similarity uses at most six differing bits and mean absolute thumbnail error at most 14. This heuristic misses rotations, crops, repeated plants and some augmented variants. It can also exclude different but similar leaves. Exclusions are logged. Entire final species remain outside training even when such cases are missed.

## Training and calibration

Source and condition weighting prevents the largest datasets dominating the loss. Each species/condition cell has equal mass. Within a cell, source mass is proportional to the square root of source sample count, reducing the influence of very small collections. Training-only means and variances standardise the frozen features. L2 strengths 0.1 and 1 and temperatures 1, 2 and 4 are compared by weighted validation log loss. Both models use identical records.

The uncalibrated expanded model is reported alongside two calibrations. Calibration uses only the three separate calibration species. One method fits a positive slope and offset to log odds with penalties toward identity. Slope bounds are 0.08 to 4 and offset bounds are −4 to 4. The other fixes the offset at zero and restricts slope to at most 1, softening confidence without changing the majority label. Neither method uses final species. All six candidate files are fingerprinted before final evaluation. Every variant is reported, avoiding selection hidden behind a single best final-test number.

The calibration species are sampled with class balance. Their mixture and growing conditions may differ from plantation usage. Calibration error on those fitting species is not an independent result.

## Final comparison and backgrounds

The final test reports equal-species mean AUC and Brier scores, together with healthy leaves below 50% healthy and damaged leaves at least 50% or 80% healthy. Diagnostic cutoffs are not inserted into the app. Paired block bootstrap intervals resample source row blocks within species. They do not account for uncertain labels, related plant families, encoder pretraining or new farms. The image encoders may have encountered these species or images in pretraining. Exclusion applies to the condition classifier.

Sugarcane shares a plant family with trained grasses, and groundnut with trained legumes. The final test therefore does not establish transfer to entirely new plant families. Each final species is represented by one collection. Local phone and farm performance remain unknown.

Background tests pair each retained photo with green and sand substitutions using a pinned U2Netp foreground mask. Pixels below 0.08 foreground probability change, while higher-confidence foreground pixels stay unchanged. Selection uses mask area rules only. We inspect a contact sheet for segmentation failures and report remaining limitations. Healthy and damaged leaves can have unequal accepted mask counts. These tests measure sensitivity to controlled image changes, not invariance in natural settings.

No background substitution is used in fitting. Each version scores the same transformed images. Reported changes are the mean of the maximum absolute probability shifts across the two backgrounds and counts of majority-label flips. The tests are interpreted together with condition errors and source coverage.

## Reproduction

The study manifests, candidate fingerprints, audit records and scripts are local. Raw images remain under ignored results/general-v2/photos. Human-readable copies use separate training, calibration and final-test plant folders in data/organized/Other plants expanded study.

The core pipeline is:

```sh
node eval/general-v2-finalize-data.mjs
node eval/general-v2-screen.mjs
node eval/general-v2-review.mjs
node eval/general-v2-audit.mjs
node eval/round-features.mjs v2,sig results/general-v2/manifest.json
node eval/general-v2-fit.mjs
node eval/general-v2-evaluate.mjs
node eval/general-v2-background.mjs
node eval/round-features.mjs v2,sig results/general-v2/swaps.json
node eval/general-v2-background-score.mjs
node eval/general-v2-report.mjs
node eval/general-v2-library.mjs
node eval/general-v2-verify-backup.mjs
```

Acquisition scripts are general-v2-probe.mjs, general-v2-collect.mjs and general-v2-fill.mjs. Redrawing samples can depend on server availability. Replay should use the saved sample manifests and verify image digests rather than silently substituting newer rows.

