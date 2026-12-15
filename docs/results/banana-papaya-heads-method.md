# Banana and papaya heads: confirmation method

OpenSpec change `add-banana-papaya-heads`, tasks 4.2 and 5.1. Results: [banana-papaya-heads.md](banana-papaya-heads.md). Development fit: [banana-papaya-heads-fit.md](banana-papaya-heads-fit.md).

## Order of work

Each step was committed before the next one ran, so the git history shows the order:

1. **Lock** (task 3.3): the config and the four candidate heads, `lab/bp2/locked.json`.
2. **Feature parity**: `eval/bp2-parity.mjs` → `lab/bp2/feature-parity.json`.
3. **Label review**: `eval/bp2-label-review.mjs` → `lab/bp2/confirm-excluded.json`, added to the lock (`confirmation`).
4. **Blocks** (task 4.2): `eval/bp2-blocks.mjs` → `lab/bp2/confirm-blocks.json`, added to the lock.
5. **Confirmation script** (task 5.1): `eval/bp2-confirm.mjs`, committed before its first run, then run once.

No head, setting, threshold or exclusion was changed after the confirmation scores were seen.

## Confirmation photos

- **Banana:** Banana_Leaf_Disease_Dataset_Bangladesh, [Mendeley `wfzpdmc5vx`](https://data.mendeley.com/datasets/wfzpdmc5vx/1), CC BY 4.0. Labels: `fresh` → healthy; Cordana, Sigatoka and Pestalotiopsis → damaged. Downloaded to `data/bp2-confirm/banana-bd/` (gitignored, D-12), and screened against every earlier photo in task 4.1 (`lab/bp2/confirmation-candidates.md`).
- **Papaya:** none. Every public papaya collection found contains development photos. Papaya is reported as "confirmation missing; not testable".

## Feature parity

The pack's MobileNetV2 features came from `results/v2-features.onnx`, which is only on the user's machine. Before scoring, the confirmation pipeline (`eval/bp2-features.mjs`: the `eval/round-features.mjs` preprocessing, MobileNetV2 from `mobile-test/models/mobilenet-v2.onnx`, SigLIP `Xenova/siglip-base-patch16-224` q8 at the pinned revision) was run on the 19 downloaded photos that are byte-identical to BDPapayaLeaf development rows. Both models reproduced the pack features exactly (cosine 1, largest difference 0; required ≥ 0.999), so both are scored.

## Label review

Contact sheets of all 421 screened photos (`eval/bp2-review-sheets.mjs`, sorted by class and capture time) were looked at before scoring, the healthy ones closely.

- **No camera EXIF (64 damaged photos excluded).** The collection describes phone photos from one Xiaomi M2006C3MG. Every photo without that camera's EXIF and capture time was excluded. On the sheets these are web images, some with burnt-in text ("Cordana leaf spot") or image-library ID numbers. The rest are cropped, mirrored or rotated copies of other photos in the collection with the EXIF stripped; the 4.1 screen missed them because it compared rotations only with earlier photos and doesn't catch crops. 17 copies were confirmed side by side. The rule removes 49 of 98 Cordana, 12 of 99 Sigatoka and 3 of 117 Pestalotiopsis photos, and no healthy photo.
- **Ambiguous healthy (3 excluded):** `fresh26` (red-brown patch on the margin), `fresh50` (small brown lesion with a hole), `fresh89` (brown spot near the tip). They are omitted, not relabelled, as in the earlier blinded review.
- **Duplicates (3)** from the 4.1 screen stay out.
- **Kept:** 104 healthy, 250 damaged (49 Cordana, 87 Sigatoka, 114 Pestalotiopsis), above the minimum of 30 + 30.

## Blocks

- **Rule.** Sort the reviewed photos by EXIF capture time across all classes, and start a new block when the gap to the previous photo is more than 60 s. Repeat shots of one leaf are seconds apart: the median gap between consecutive photos is 10 s and the 90th percentile 42 s. The 60 s gap also chains neighbouring plants of the same walk, which errs towards larger blocks.
- **Copies merged.** Two photos also share a block if they match under the screen measures (equal SHA-256, or 9×8 dHash Hamming ≤ 6 and mean thumbnail difference < 14) in any of the eight rotations/mirrors. They also share a block if one correlates ≥ 0.95 with a crop of the other: 12×12 normalised thumbnails, crops at 50–100% of each side on a 3×3 grid of positions (`eval/bp2-crop-match.mjs`).
- **Result.** 20 healthy blocks (largest 16 photos) and 13 damaged blocks (largest 54).
- **Check.** Mirrored, 180°-rotated and 90%-cropped copies of 12 reviewed photos, made in memory without a capture time, all land in their original's block (12/12 each). No screen-measure pair remains among the reviewed photos, and the 6 crop-correlation pairs share a block. The one looser dHash pair across blocks (`pestalotiopsis23`/`pestalotiopsis45`) was looked at: different leaves.
- **Limits.** The same plant photographed on another day can't be detected (17, 22 and 25 Oct 2023). The crop correlation only catches clear crops: it scored 0.58–0.96 on the 17 known copies, and unrelated photos reach 0.93.

## Scoring and gate

- **Heads.** The locked banana heads (`lab/bp2/candidates/{v2,sig}-banana.json`), scored with `trained/trained-score.js` `trainedScores`.
- **Baseline.** The Other plants head on the page (`mobile-test/trained-heads.json`): SigLIP `other`. The page has no MobileNetV2 `other` head, so the MobileNetV2 Brier-difference condition is **not testable**. A model can't pass with a condition untested.
  - design.md (decision 4) names an offline MobileNetV2 `other` head (`lab/banana-papaya/backups/results__general-v2__v2-raw.json`). It is reported beside the gate for information only.
- **Gate** (`config/crop-promotion.json`, provisional). A head passes for a model only if all three hold:
  - the lower end of the AUC range is ≥ 0.80;
  - the upper end of the paired Brier difference (head − Other plants) is < 0;
  - at most 5% of damaged leaves get 80% healthy or more.
- **Ties at exactly 80%.** The config doesn't settle them, so the spec's wording "80% healthy or more" was followed: a damaged leaf at exactly 0.80 counts as high. The 5% limit is inclusive and is judged on the estimate, as in the spec scenario; its range is shown. The D-19 reading (borderline when only the estimate is within the limit) is shown for information.
- **Ranges.** 95% percentile ranges of a paired, class-stratified block bootstrap (`eval/stats.mjs` `blockResamples`): 2,000 resamples, seed 1, strata healthy/damaged. The same draws are used for every model and head.
- **Information only.** For each confirmation photo, the SigLIP cosine to its nearest development photo, compared with the same measure between development banana sources. This looks for copies that the screen missed.

## Checks

- `node eval/bp2-parity.mjs`: both models pass.
- `node eval/bp2-label-review.mjs`: ≥ 30 healthy and ≥ 30 damaged remain.
- `node eval/bp2-blocks.mjs`: the self-test and the pair checks above.
- `node eval/bp2-lock.mjs --check`: a one-byte change to a candidate, the label review or the blocks is refused.
- `node eval/bp2-confirm.mjs --check`: the report contains every locked hash, the photo counts, every condition with its range and the verdicts. It also shows that a one-byte change to the config, each candidate, the label review or the blocks makes `eval/bp2-confirm.mjs` exit with "refusing to run".
