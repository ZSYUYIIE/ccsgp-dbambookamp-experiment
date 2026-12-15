# Calibration study for SigLIP and pooled MobileNetV2

[Original experiment](calibration.md) · [Conservative follow-up](calibration-soft.md) · [Frozen comparison](calibration-confirm.md)

## Decision

Retain the current app. Use softening as the candidate for another independent evaluation. Full calibration gave lower mean probability error but increased the number of damaged leaves given a majority healthy score. In the frozen Nigerian tomato sample, full calibration pushed this count from 1 to 10 of 20 for SigLIP and from 1 to 15 of 20 for MobileNetV2. Softening kept both at 1. It reduced extreme errors but could not rescue healthy leaves assigned a majority damaged score.

The final check kept 331 of 380 photos. Coffee accounted for 38 of the 49 duplicate or similarity flags. Only four healthy and 18 damaged coffee photos remained. Treat those results as inconclusive. Excluding coffee entirely, mean Brier still improved with softening from 0.209 to 0.176 for SigLIP and 0.259 to 0.189 for MobileNetV2. Both approaches made mean Brier worse on the original 1,138-photo regression set. This is evidence that a single mapping can behave differently across image sources.

Use a separate, plant-identified collection for the next trial. Capture different phones and lighting conditions and reserve entire farms or days for a future test. Keep the final comparison frozen. No local farm performance is implied.

## What changed

The two frozen encoders, the six original condition classifiers per model, and the separate photo-match classifiers are the baseline from the [previous experiment](round-method.md). Each calibration adjusts only the healthy-versus-damaged output for a selected crop. The leaf score remains byte-identical. The live app and existing model files are unchanged.

The full version fits a positive slope and an offset to the existing log odds for each crop. Its logistic loss weights the original validation set and new fitting set equally. Within each set healthy and damaged leaves have equal total weight. A penalty of 0.01 times the squared departure of the slope from one and 0.005 times the squared offset pulls the fit toward the baseline. The slope is bounded between 0.08 and 4 and the offset between −4 and 4. These choices were fixed before scoring the first new test batch. They assume a balanced reference population. Farm prevalence is unknown.

The follow-up fixes the offset at zero and limits the slope to 0.08 through 1. It pulls scores toward 50% or leaves them unchanged. It cannot change which condition ranks higher or create a new high-confidence error. Both approaches preserve within-crop AUC. Each can be folded into the classifier without a new encoder download. The candidate exports retain the original leaf head. Tests compare the folded JavaScript scorer with the mathematical transformation.

## How the photos were separated

The original 929 validation photos were already used for hyperparameter selection. We added 555 photos for fitting. The 1,138 original test photos and all 690 previously benchmarked external photos stayed out of both fits. Those benchmarks have been inspected before and serve as regression checks.

The first new draw comprised 1,176 public photos. We excluded 53 exact or visually similar candidates to leave 555 for fitting and 568 for testing. The check compares file hashes and 64-bit difference hashes of grayscale thumbnails in normal and mirrored orientations. A match requires at most six bit differences and average absolute thumbnail error at most 14 on a 0–255 scale. This heuristic can exclude distinct but similar photos and can miss different crops or views of the same leaf. No images were removed based on a predicted probability.

For each crop with a shared collection, blocks of ten adjacent row numbers or numbered filenames stayed together in the new fit and test split. We targeted a 55% fit proportion in each class using only counts. Tomato fitting used PlantVillage. Testing used two whole unseen sources. Previously published test rows are immutable, and their neighbours can occur in new samples from the same public collection. The new test photos include the following sources.

- Coffee, chili, guava and mango used additional BRACOL, Indian chili, raw guava leaf and MangoLeafDS2025 images, respectively. These are new photos from familiar collections.
- Citrus used [orange HLB](https://huggingface.co/datasets/Project-AgML/orange_leaf_HLB_classification) for the new fit and blocked test. The earlier CitrusUAT and citrus fruit/leaf tests remain outside this fit.
- Tomato testing used [greenhouse photos from Abu Dhabi](https://huggingface.co/datasets/InriaXagriscienceFM/ad_greenhouse_tomato_leaf_diseas_classification) and [field photos from three Nigerian farms](https://huggingface.co/datasets/Project-AgML/tuta_absoluta_tomato_leaf_classification). The Nigerian set is specific to leaf-miner damage.

Two metadata pages were unavailable during sampling. Manifest hashes fix the actual photos used. All labels come from the datasets. We have not independently established label correctness, plant identity or field prevalence.

## Reading the results

The main metric is the Brier score, the mean squared error of healthy probabilities against binary labels. Lower is better. Equal crop averages prevent crops with more photos dominating the result. Counts are pooled. Calibration error uses ten equal-width bins and is sensitive to small samples. The 50% and 80% cutoffs are diagnostic, with no thresholds added to the app. The alternative class-mix results reweight the same photos, without collecting new data. The 95% ranges use 2,000 paired resamples of source blocks within crop. They quantify sample instability, not uncertainty about new farms or label quality.

The conservative approach was designed after seeing the first results. Its initial test numbers are exploratory. A separate final check locked all four candidate files by SHA-256 before requesting more photos. Source IDs used previously were excluded within each collection, and the duplicate screen was repeated against earlier images. The final batch uses new photos from known sources plus a [coffee collection](https://huggingface.co/datasets/brainer-fp66/coffee-leaf-diseases) whose underlying Kaggle provenance may overlap other coffee data. A new file does not guarantee a new plant or farm.

## Replay

Use the feature caches from the previous comparison. Run the following from the project root after restoring the archived sample manifests and files. The manifest and evaluation code require local data only for extraction. Test scores are kept under results/cal. The original drawing scripts are cal-collect.mjs, cal-new.mjs and cal-confirm-collect.mjs. A new draw depends on data availability.

```sh
node eval/cal-restore.mjs
node eval/test-probability-scale.mjs
node eval/cal-split.mjs
node eval/round-features.mjs v2,sig results/cal/split.json
node eval/calibrate.mjs
node eval/cal-report.mjs
node eval/calibrate.mjs --soften
node eval/cal-report.mjs --soften
node eval/cal-split.mjs --confirm
node eval/round-features.mjs v2,sig results/cal/confirm.json
node eval/cal-confirm.mjs
```
