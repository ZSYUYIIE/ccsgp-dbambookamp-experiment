# Banana and papaya heads: confirmation

OpenSpec change `add-banana-papaya-heads`, task 5.1. Written by `eval/bp2-confirm.mjs`. [Method](banana-papaya-heads-method.md) · [development fit](banana-papaya-heads-fit.md)

**Banana:** MobileNetV2 (Quick check) **fail**, SigLIP (Detailed check) **pass**. **Papaya: confirmation missing; not testable**, so not promoted.

The heads, the gate and the blocks were locked before any confirmation photo was scored. Nothing was refitted, reselected or re-thresholded after the scores were seen. The gate limits are provisional until the owner confirms them.

## Locked files

`verifyLocked()` (`eval/bp2-lock.mjs`) checked these SHA-256 values (line endings normalised) before any photo was read:

| File | SHA-256 |
|---|---|
| `config/crop-promotion.json` | `c3b1c9209413800b7e94bc2a97ae80a54ac268c9e8a290338039871804224002` |
| `lab/bp2/candidates/v2-banana.json` | `e1b0a1c6627245b71659d0264b84389b5e8342b07523a00412e03998120af579` |
| `lab/bp2/candidates/v2-papaya.json` | `db615bbd86b33bb263271e3b9bbb6324efca3a2101fd2581c6d396d6d1fbc858` |
| `lab/bp2/candidates/sig-banana.json` | `e132612d1c9374a9a9075e880c9d893c0c3c0784a5e1cfaff93f698f43060fcb` |
| `lab/bp2/candidates/sig-papaya.json` | `02c42ddc17b00561699c8728843e6d68768f824eb1ae3358a38ada8aff2c28fc` |
| `lab/bp2/confirm-excluded.json` | `efa8eb783517d1832e043dcf230e5cd3f2dafac8ccb665978d9dc3323c1a5827` |
| `lab/bp2/confirm-blocks.json` | `9dd375133c678073b7750dd0d2a4e16d24978dc8696f25cb25b262bfda6081e6` |

Other plants baseline: `mobile-test/trained-heads.json` (SHA-256 `372216e08128ba0f1e9a34b816eed6a32bb789b3cd5245bc460e1c7c361921d0`), `siglip.heads.other`. The page has no MobileNetV2 `other` head.

## Photos

Banana_Leaf_Disease_Dataset_Bangladesh (Mendeley `wfzpdmc5vx`, CC BY 4.0): 424 photos screened, 70 excluded in the screen and the label review (`lab/bp2/confirm-excluded.json`), **104 healthy and 250 damaged** scored (49 Cordana, 114 Pestalotiopsis, 87 Sigatoka).

| Excluded | Healthy | Damaged |
|---|---|---|
| Duplicate inside the collection (4.1 screen) | 0 | 3 |
| No camera EXIF: web image or cropped/mirrored copy | 0 | 64 |
| Ambiguous healthy (visible brown tissue) | 3 | 0 |

Blocks (`lab/bp2/confirm-blocks.json`): 20 healthy blocks and 13 damaged blocks (largest 16 and 54 photos). Ranges are 95% percentile ranges of a paired, class-stratified block bootstrap (2000 resamples, seed 1, the same draws for every model and head).

Feature parity before scoring (`lab/bp2/feature-parity.json`, 19 photos byte-identical to development rows): MobileNetV2 lowest cosine 1.000000 (pass), SigLIP lowest cosine 1.000000 (pass); required ≥ 0.999.

## Gate, banana

| Condition (limit) | MobileNetV2 (Quick check) | SigLIP (Detailed check) |
|---|---|---|
| AUC, lower end of range ≥ 0.80 | 1.000 (1.000–1.000), **pass** | 1.000 (1.000–1.000), **pass** |
| Brier difference vs Other plants, upper end < 0 | **not testable**: no Other plants head for this model on the page | -0.011 (-0.021 to -0.002), **pass** |
| Damaged leaves at ≥ 80% healthy ≤ 5% | 0.4% (1 of 250; 0.0%–1.2%), **pass** | 0.0% (0 of 250; 0.0%–0.0%), **pass** |
| **Result** | **fail** (a condition is not testable, so it cannot pass) | **pass** |

Also measured (not conditions):

| | MobileNetV2 | SigLIP |
|---|---|---|
| Brier, banana head | 0.022 | 0.005 |
| Brier / AUC, Other plants head on the page | no head | 0.016 / 1.000 |
| Healthy leaves at ≥ 80% healthy, banana head | 103 of 104 | 104 of 104 |
| Damaged-at-80% condition, D-19 reading (borderline = only the estimate is within the limit) | pass | pass |

**MobileNetV2, offline Other plants head (information only, not the gate).** design.md (decision 4) names the offline expanded raw MobileNetV2 `other` head (`lab/banana-papaya/backups/results__general-v2__v2-raw.json`, SHA-256 `fd693c87ca78f79efe25f3d6aee289c735281794ea74f78ec86511621105c2c8`) as the MobileNetV2 baseline. It is not on the page, so this run's gate treats the MobileNetV2 Brier condition as not testable. Against that offline head: Brier 0.030, AUC 0.995; banana head minus offline head -0.008 (-0.024 to 0.009). With that baseline the condition would not pass either, because its range includes 0. Which baseline the gate should use for MobileNetV2 is for decision 5.2.

## Papaya

**Confirmation missing; not testable.** Every public papaya collection found in task 4.1 contains earlier development photos (`lab/bp2/confirmation-candidates.md`). The papaya heads stay locked and unscored. Papaya needs farm photos from the owner: at least 30 healthy and 30 damaged leaves, natural backgrounds, labelled by the supervisor.

## Reading this

- A pass here means the banana head may be offered for that mode (task 6.x); the limits are provisional.
- **This collection is easy.** Both banana heads and the published SigLIP Other plants head (AUC 1.000) separate it almost perfectly: the healthy leaves are clean and the damaged ones are heavily spotted. So the AUC and damaged-at-80% conditions say little here. The Brier difference is the condition that tells the heads apart, and it rests on calibration on easy photos. This was not adjusted for; it is reported as it came out.
- No sign of copied development photos in feature space: the nearest development photo has SigLIP cosine median 0.915, highest 0.965 (15 photos ≥ 0.95). Between development banana sources the same measure is median 0.902, highest 0.964 (19 of 738 ≥ 0.95).
- The confirmation photos come from one phone in three districts of Chittagong division, Bangladesh, over three days (17, 22 and 25 Oct 2023), and BananaLSD (a development source) is also Bangladeshi with the same disease classes. The result says how the heads transfer to that collection, not to the farm.
- Blocks group photos taken less than a minute apart. Leaves photographed again on another day can't be detected, so the ranges may still be somewhat too narrow.
- Per-photo scores are in `results/bp2/confirm-scores.json` (local, not committed).
