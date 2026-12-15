# Papaya background test

OpenSpec change `add-banana-papaya-heads`, tasks 2.1–2.3. Information only: nothing here was used to fit, calibrate or select a model. Rules in `config/crop-promotion.json`, locked before scoring (`results/bp2/locked-diagnostic.json`).

**Photos.** The 155 fresh Agri-Vision4 papaya photos (78 healthy, 77 damaged). They are PNG files whose background was made transparent. Both models drop the transparency, so they saw every leaf on **black**: 122 of the 155 photos are more than 20% black. Each photo was scored in four versions, built from its own transparency mask: as before (black), on a blurred photo of another crop, cropped to the leaf, and on white.

**Banana is not tested.** The BLADE banana photos are full-frame close-ups with almost no background: 147 of 160 fail the 15–85% foreground rule, and the foreground masks of the rest were unreliable when reviewed before scoring (`results/bp2/mask-review.json`).

**Heads.** The current Other plants heads: MobileNetV2 offline expanded raw, and the published SigLIP. Ranges: block bootstrap, 2000 resamples, the collection’s existing blocks (80 across both classes), seed 1.

## MobileNetV2 (Quick check features)

| Version | AUC (95% range) | Change vs original (95% range) | Median healthy score: healthy / damaged leaves | Healthy leaves ≥ 50% healthy | Damaged leaves ≥ 80% healthy |
|---|---|---|---|---|---|
| Original (background black, as scored before) | 0.51 (0.39–0.62) | – | 0.14 / 0.17 | 12% | 1% |
| Natural blurred background | 0.74 (0.64–0.82) | +0.23 (0.13 to 0.33) | 0.27 / 0.10 | 26% | 0% |
| Cropped to the leaf | 0.61 (0.51–0.71) | +0.11 (0.04 to 0.18) | 0.23 / 0.18 | 18% | 1% |
| White background | 0.81 (0.73–0.88) | +0.30 (0.20 to 0.42) | 0.44 / 0.14 | 38% | 0% |

## SigLIP (Detailed check, published Other plants)

| Version | AUC (95% range) | Change vs original (95% range) | Median healthy score: healthy / damaged leaves | Healthy leaves ≥ 50% healthy | Damaged leaves ≥ 80% healthy |
|---|---|---|---|---|---|
| Original (background black, as scored before) | 0.88 (0.81–0.94) | – | 0.72 / 0.08 | 73% | 6% |
| Natural blurred background | 0.87 (0.81–0.92) | -0.01 (-0.04 to 0.02) | 0.68 / 0.08 | 74% | 5% |
| Cropped to the leaf | 0.87 (0.81–0.93) | -0.00 (-0.02 to 0.01) | 0.72 / 0.08 | 76% | 6% |
| White background | 0.87 (0.80–0.93) | -0.00 (-0.03 to 0.02) | 0.86 / 0.16 | 86% | 8% |

## Result of the fixed rule

Rule: the background is the main cause if MobileNetV2 AUC on natural backgrounds is at least 0.75 while the original is below 0.6.

**Features (by the fixed rule).** MobileNetV2 AUC is 0.51 on the original and 0.74 on natural backgrounds, which does not reach 0.75. The background still matters a lot: moving off black changes AUC by +0.23 (95% range 0.13 to 0.33) on natural backgrounds and +0.30 (0.20 to 0.42) on white. So the black backgrounds explain much of the near-chance result, but even on natural backgrounds MobileNetV2 separates papaya condition less well than SigLIP (0.87). The threshold is not moved after the fact.

**Leaf crop.** MobileNetV2 AUC cropped to the leaf: 0.61 (change +0.11, 95% range 0.04 to 0.18). This does not reach 0.75. The crop keeps the black corners inside the box, so most of its gain is simply less black; it says little about cropping real phone photos, and no app change is proposed from it.

**Limits.** One collection, from Bangladesh, with labels inherited from the source. Composites are a stand-in for real field photos: blurred backgrounds come from other crops’ photos, and leaf edges come from the collection’s own cut-outs.
