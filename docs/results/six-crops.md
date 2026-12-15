# Cek Daun six-crop comparison

## Results on 1,138 held-out leaves

The 4,933 photos include 2,181 retained orchard images from 2,297 requested samples. Both models were trained and tested on the same split for each crop. AUC measures ranking and is higher when healthy photos outrank damaged ones more consistently. Brier score measures squared probability error and is better when lower.

| Crop | Train / validation | Test healthy / damaged | CLIP AUC | MobileNet AUC | CLIP Brier | MobileNet Brier |
|---|---:|---:|---:|---:|---:|---:|
| Coffee | 886 / 291 | 157 / 144 | .9471 | .9416 | .08265 | .09193 |
| Tomato | 541 / 133 | 8 / 61 | .9816 | .9283 | .02894 | .07334 |
| Chili | 298 / 113 | 20 / 100 | .8625 | .8820 | .10381 | .10101 |
| Mango | 319 / 106 | 37 / 69 | 1.0000 | 1.0000 | .00251 | .00011 |
| Guava | 410 / 139 | 192 / 202 | .9998 | .9995 | .00411 | .00696 |
| Citrus | 412 / 147 | 40 / 108 | 1.0000 | 1.0000 | .00001 | .00093 |
| Equal crop average | | | .9652 | .9586 | .03701 | .04571 |

At an illustrative 80% healthy score, CLIP rated 14 of 144 damaged coffee leaves that highly and MobileNet rated 9 that highly. Both also did so for one damaged guava leaf. No threshold was added to the app. Paired source-block bootstrap intervals for the AUC difference included zero for every crop except tomato, which had only eight healthy test examples. These are exploratory findings.

**Field reliability remains unknown.** As a diagnostic, a separate logistic classifier using only average RGB from the four outer corners (about 4% of the frame) achieved AUC .882 on mango, .716 on guava and .710 on citrus. The corners may include leaf tissue, but the scores raise concern about lighting or background cues. Repeat with photos from different plants, days and phones before relying on the orchard results.

## Size and speed

The original CLIP files total 155.85 MB before the app and runtime. Quick check now needs 89.12 MB of vision weights, two small configs, 0.99 MB of saved prompt data and 0.06 MB of classifiers, about 90.17 MB in total. The MobileNet model and its six classifiers total 3.77 MB. The latter lacks photo-match scoring. Neither figure includes the browser inference runtime.

Two-thread desktop ONNX CPU forward passes took a median 28.47 ms for CLIP and 2.20 ms for MobileNet (95th percentiles 30.38 and 2.40 ms). These are 50 timed runs after five warmups with a fixed synthetic tensor. Real phone timing, memory and battery usage remain unmeasured. Offline Chrome processed five photos per orchard crop with all 15 yielding score rows.

Keep CLIP as the comparison model. Trial MobileNet with a separate leaf detector and local field photos before switching defaults.

The candidate lives in `six/`. Quick check loads the pinned CLIP vision encoder and saved prompt vectors. Detailed check remains the optional SigLIP prompt model. The previous three-crop app in `trained/` and original app in `test-page/` are unchanged. MobileNet is a separate benchmark candidate.

## Method

Both models use the same photos and split assignments within each crop. Frozen feature extractors feed separate binary logistic classifiers. Features are standardised on the training set. Validation log loss selects L2 strength (0.01, 0.1 or 1) and temperature (0.5, 1, 2 or 4). The saved weights fold standardisation into the linear coefficients. The previous three CLIP classifiers must match exactly.

CLIP uses the normalised 512-element image embedding from the q8 ViT-B/32 model. The benchmark uses frozen [MobileNetV2 INT8](https://github.com/onnx/models/tree/main/validated/vision/classification/mobilenet) outputs over 1,000 ImageNet classes as features, with a 224-pixel centre crop and ImageNet normalisation. This tests transfer from final outputs. A fine-tuned MobileNet or one using the hidden features could perform differently. Neither backbone was retrained.

These are leaf-condition comparisons given the selected crop. They do not measure species recognition, non-leaf rejection or the app's image quality checks. MobileNet has no separate photo-match classifier. The CLIP photo-match score uses saved prompt vectors computed with the Node CPU runtime. They reproduced all original Node prompt group scores on 490 held-out images. Browser numerics can differ.

## Data

Coffee, tomato and chili reuse the [previous sources and splits](../multicrop-data.md). Additional samples come from public copies of [MangoLeafBD](https://github.com/DevyanshMalhotra/MangoLeafDiseaseDetection/tree/6ce0a7e1a9a3702a220bf23d07bba4a89dd3535a/dataset), [BU Guava Leaf](https://github.com/MHR12/BU_Guava_Leaf-BUGL2018/tree/478c1eb0c07b768935d971d9a26adebafccc75c4) and [orange leaves](https://github.com/ai-agriculture-circuits-and-systems/orange_leaf_disease_classification/tree/648e771382c7fe5fed149122c9c9eca7d636a890). Citrus represents orange leaves only. No new raw photos are distributed with the candidate.

The sampling script groups consecutive filenames in blocks of ten within each folder, orders blocks deterministically by hash and subsamples within them. Guava retains the source test folder. Mango and citrus reserve one block in five for testing and another for validation. Downloaded bytes must match their source Git blob. Identical files are deduplicated, and conflicting labels are excluded. The saved manifest fixes the actual sample, including source paths, hashes and assignments. The comparison checks that no identical files or source groups span splits.

Blocks cannot establish plant identity. Augmented variants, similar backgrounds and repeated views can inflate results, especially on controlled datasets. Class proportions are sampled and may differ substantially from Bintan. Use locally labelled, plant-separated samples for field validation and recalibration before interpreting the percentages as local probabilities.

## Reproduction

From the repo root, first prepare the existing three-crop data and caches as described in the previous benchmark. Run the following with the repo dependencies installed. The original sampling script `eval/orchard.mjs` is for provenance. Prefer the fixed sample below to avoid network-dependent exclusions.

```sh
node eval/fetch-six.mjs
node eval/prepare-six.mjs
node eval/orchard-features.mjs
node eval/mobile-features.mjs
node eval/mobile-features.mjs results/orchard.json
node eval/compare-six.mjs
node eval/six-audit.mjs
node eval/six-corners.mjs
node eval/six-timing.mjs
node eval/six-browser.cjs
```

The last check uses Playwright with desktop Chrome and a 390-pixel viewport. It seeds only the pinned vision model and configs in a clean browser cache, serves local library copies, then reopens offline and processes batches. This does not test a cold network download or physical phone. Run `node scripts/serve.mjs 8765` to preview at `http://localhost:8765/six/`.


