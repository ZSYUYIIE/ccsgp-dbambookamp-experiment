# Six crops on unfamiliar public photos

[Detailed rankings, probability errors and leaf detection](round-scores.md)

## Decision

Keep the existing live app intact. The local lab compares trained CLIP and SigLIP using a separate leaf classifier per encoder. MobileNetV2 with pooled features is the strongest lightweight candidate here. It remains a benchmark model. The tested quantised V3 Large export performed poorly. That result applies to this checkpoint and extraction method.

SigLIP ranked the two classes best overall, but its probabilities shifted substantially between sources. Of 345 healthy leaves it put 176 below 50% healthy, including 44 of 50 tomatoes and 39 of 50 guavas. Of 345 damaged leaves, 3 got at least 80% healthy. Both figures matter. A high AUC can coexist with misleading percentages. The 50% and 80% cutoffs are diagnostics only. They are absent from the app.

The next priority is a separate calibration set spanning multiple sources per crop, including more healthy tomatoes. Preserve the independent tests for evaluation. Field performance in Bintan remains unknown.

## Size and speed

| Image encoder | Encoder MB | Median desktop ms | 95th percentile ms |
|---|---:|---:|---:|
| CLIP q8 | 89.12 | 34.70 | 41.28 |
| SigLIP q8 | 99.50 | 135.68 | 169.43 |
| Original V2 | 3.66 | 3.03 | 4.00 |
| Pooled V2 | 2.37 | 2.94 | 3.81 |
| V3 Large | 4.40 | 25.77 | 31.02 |

Decimal sizes exclude browser runtime and app files. The lab stores 0.174 MB of classification weights shared between its two modes. V2 with all six heads and leaf detector totals 2.54 MB. Timing uses two CPU threads, five warmups and 50 forward passes with a fixed synthetic tensor. It excludes camera decoding, input preparation, loading and UI. These measurements are not phone timings.

The original SigLIP package included 111.48 MB of text weights plus the tokenizer. Saved prompt scores agreed exactly across 1,138 original held-out photos. The direct image pipeline also matched one full-loader image embedding per crop in Node. The lab needs no prompt embeddings because the condition and leaf heads both run on one image embedding. It loads only the pinned image weights and processor configs.

A clean 390-pixel Chrome test seeded both vision encoders and their two config files, reloaded offline, switched models and processed five photos per crop in both modes. Both produced three scores on 29 of 30 photos. One tomato did not produce scores in each mode. No text weights or tokenizer were requested. This tests the cached flow, not a first download or physical phone.

## Design

The [prior split](six-crops.md) contains 4,933 labelled photos and 1,138 held-out tests. The five frozen encoders share the same split. Logistic heads use training-only standardisation. L2 and temperature selection use validation log loss only. The baseline V2 uses ImageNet logits, improved V2 uses 1,280 pooled features, and [V3 Large](https://huggingface.co/onnx-community/mobilenetv3_large_100.ra_in1k) uses 1,280 features before the final classifier. The ONNX trimming script verifies the checkpoint hashes and removes unreachable weights. MobileNet inputs are ImageNet-normalised 224-pixel crops after resizing to cover 256 pixels.

For the dedicated detector, each encoder used 360 training leaves and 315 negatives plus 120 validation leaves and 124 negatives. Detector negatives came from guava fruits, [Food-101](https://huggingface.co/datasets/ethz/food101) and [Stanford Cars](https://huggingface.co/datasets/tanganke/stanford_cars). The 1,138 original test leaves and 121 held-out negatives were excluded from fitting. The positive class is leaf. The UI displays its complement separately from the conditional healthy and damaged percentages.

## Independent samples

The public crop test has 345 healthy and 345 damaged examples. No images from this test fitted or tuned the crop heads. The score table weights each crop equally, pooling the two citrus sources within citrus. AUC measures ranking. Lower Brier means smaller squared probability error. AUC values rounded to 1.000 can still include mistakes.

- [BRACOL](https://huggingface.co/datasets/InriaXagriscienceFM/bracol_brazilian_arabica_coffee_leaf_ima_classification) supplies 100 Arabica leaves compared with Robusta training.
- [PlantVillage](https://huggingface.co/datasets/GVJahnavi/PlantVillage_dataset) supplies 100 tomatoes.
- [Chili leaf curl](https://huggingface.co/datasets/Project-AgML/chili_leaf_curl_detection) supplies 100 single-category frames. Whole images inherit the annotated category.
- [MangoLeafDS2025](https://www.kaggle.com/datasets/pankajsthakre/mangoleafds2025) supplies 90 original photos. The 4,000-image MangoLeafBD mirror was excluded to avoid reusing the training collection.
- [Guava fruits and leaves](https://huggingface.co/datasets/Project-AgML/guava_disease_classification) supplies 100 raw leaves. Only its fruit images contribute to detector negatives. This source is therefore not wholly unseen by the detector.
- [CitrusUAT](https://huggingface.co/datasets/Project-AgML/citrusuat_disease_classification) and [Citrus fruit and leaf](https://huggingface.co/datasets/Project-AgML/citrus_fruit_leaf_disease_classification) supply 100 leaves each.

External detector tests add 100 [bean leaves](https://huggingface.co/datasets/AI-Lab-Makerere/beans) to those 690 leaves and compare with 120 citrus fruits and 160 [Tiny ImageNet](https://huggingface.co/datasets/zh-plus/tiny-imagenet) objects. These are proxy negatives based on subject labels. They do not establish rejection rates for plantation backgrounds, hands or photographs with multiple subjects.

Network errors excluded some sampling pages, including four CitrusUAT blocks and one Food-101 block. The manifest fixes exactly which records were scored. Byte hashes and matching 16 by 16 RGB thumbnail hashes were checked against original records and among added records. No matches were found. Different edits of the same image, unknown plant identity, pretraining exposure and source-specific backgrounds remain possible. No local farm photos were used.

## Reproduction

Run from the repo root with the earlier six-crop data and feature caches in place. The SigLIP coffee cache comes from the prior coffee benchmark. The scripts use the pinned model configs and sample manifest. The original sampling scripts and raw photos are unnecessary for replay.

```sh
npm install --prefix results/graph --ignore-scripts onnx-proto@8.0.1
node eval/fetch-backbones.mjs
node eval/sig-opt.mjs
node eval/trim-mobile.mjs
node eval/round-features.mjs sig,v2,v3
node eval/sig-parity.mjs
node eval/round-train.mjs internal
node eval/restore-round.mjs
node eval/round-features.mjs v2,v3,mobile,vision,sig results/public-checked.json
node eval/round-train.mjs external
node eval/round-export.mjs
node eval/round-report.mjs
node eval/round-timing.mjs
node eval/lab-browser.cjs
```

The browser test requires Playwright and Chrome. Preview the lab with the repository server at /lab/. The original and trained GitHub Pages apps have not been changed.
