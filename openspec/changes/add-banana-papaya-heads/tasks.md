# Tasks

## 1. Fix the rules before any new scoring

- [x] 1.1 Add `config/crop-promotion.json`. It holds:
  - the gate: AUC lower bound ≥ 0.80, Brier-difference upper bound < 0 against Other plants, ≤ 5% of damaged leaves at 80% healthy or more; marked `provisional: true`;
  - the diagnostic thresholds (0.75 / 0.60);
  - the development sources per crop and the selection grid;
  - the bootstrap settings (2,000 resamples, seed 1) and the confirmation minimums (30 / 30);
  - a `_readme` for each block.

  Verify the file parses, and that `eval/stats.mjs` `judge` reproduces the borderline example from D-19.

## 2. Background diagnostic (no training)

- [x] 2.1 Add `eval/bp2-background.mjs`. For the BLADE and Agri-Vision4 photos, it makes natural-background composites and leaf crops using the u2 masks, with the same mask filters as `general-v2-background.mjs`. Verify the composites are deterministic (same hashes on a second run) and look right on a contact sheet.
- [x] 2.2 Score the original, composite and crop versions with the current MobileNetV2 and SigLIP Other plants heads. Report AUC per crop, model and version with block-bootstrap ranges. Apply the fixed rule and verify the report states which scenario applied.
- [x] 2.3 If leaf crops recover MobileNetV2 papaya, record it as a proposed follow-up change for all crops; nothing changes here. Verify the note is in the report.

> Done 15 Dec. Report: `docs/results/banana-papaya-background.md`. Changes from the plan, decided before scoring and recorded in `config/crop-promotion.json` and `lab/bp2/mask-review.json`:
> - Papaya masks come from each photo's own transparency, which turned out to be black to both models.
> - Banana was excluded because BLADE close-ups have no usable background.
> - Natural backgrounds are blurred whole photos of other crops, because irregular background cut-outs can't fill a frame.
> - Rule result: "features" (MobileNetV2 natural AUC 0.74 < 0.75), although moving off black adds +0.23 (95% 0.13 to 0.33). No leaf-crop follow-up is proposed (crop AUC 0.61).

## 3. Development data and source-held-out fitting

> Handoff pack (15 Dec): `lab/bp2/` holds the development rows, their frozen MobileNetV2 and SigLIP features and the screening thumbnails of every earlier photo (no photos). Load it with `eval/bp2-pack-load.mjs`; `node eval/bp2-pack.mjs --check` confirms it matches the local cache. Write the outputs of tasks 3.x and 4.1 to `lab/bp2/`.

- [x] 3.1 Build the development table:
  - banana: AgML, BananaLSD, Tanzania, BLADE, Bintan banana;
  - papaya: orchard, BDPapayaLeaf, Agri-Vision4, Bintan papaya;
  - reuse the cached embeddings and the earlier visual-review exclusions.

  Verify the counts per crop, source and label, and that no image hash appears in two sources.
- [x] 3.2 Add `eval/bp2-fit.mjs`:
  - leave-one-source-out over the grid; choose by worst held-out Brier;
  - fit temperature on the out-of-fold predictions, then refit on all development sources;
  - output banana and papaya heads per model in the existing `{w, b, temperature}` form.

  Verify on a toy example with two sources that the minimax choice differs from the pooled choice, and that the chosen setting is the one printed in `lab/bp2/fit.json`.
- [x] 3.3 Lock the candidates. Write `lab/bp2/locked.json` with the SHA-256 of the config and each candidate head. Verify the confirmation script refuses to run after a deliberate one-byte change.

> Done 15 Dec (3.1–3.3). Results: `docs/results/banana-papaya-heads-fit.md`. Changes from the plan:
> - **Pack, not the local cache.** Features come from the handoff pack (`eval/bp2-pack-load.mjs` checks its hashes). `node eval/bp2-pack.mjs --check` needs the local `results/` cache, so it was not run in the sandbox where this was fitted.
> - **Output paths.** `dev.json`, `fit.json`, `candidates/`, `locked.json` and `confirmation-candidates.md` are in `lab/bp2/`, not `results/bp2/` (gitignored).
> - **Sources.** "Orchard" and "Bintan papaya" are the same collection (Project-AgML/papaya_leaf_disease_classification_bangladesh), so papaya has 3 sources and banana 4 (Bintan banana is AgML banana), not 5 and 4 as in design.md. The placeholder was removed from `config/crop-promotion.json` before fitting. The amendment, with its new hash, is in `lab/bp2/locked-diagnostic.json`; `eval/bp2-diagnostic.mjs` accepts it.
> - **Exclusions.** Every sha256 in `lab/banana-papaya/excluded.json` is dropped (41 rows), including the kept first copy of 38 within-source exact duplicates, plus 3 BDPapayaLeaf healthy photos whose duplicate the blinded visual review flagged: BananaLSD healthy 88 → 56, BDPapayaLeaf healthy 93 → 86, Agri-Vision4 healthy 78 → 76. 1,175 rows remain.
> - **Agri-Vision4** (papaya) gets its own fold, but only reports: the papaya choice and temperature use the other two papaya folds, because its photos were seen on black. Its photos are trained on as they are; no background-test composite is used.
> - **Definitions** (written into the config before fitting): perSource gives each source left in a fold's training set the same total weight; held-out Brier is per photo, at temperature 1; temperature minimises log-loss on the chosen cell's pooled out-of-fold logits from the deciding folds. The weighted fit is `eval/bp2-heads.mjs`, because `eval/trained-layer.mjs` `fitLogistic` ignores sample weights.
> - **Checks.** 3.1: `node eval/bp2-data.mjs`. 3.2: `node eval/bp2-fit-check.mjs` (toy case, chosen cell, byte-identical refit, finite `trainedScores`). 3.3: `node eval/bp2-lock.mjs --check`. Task 5.1 must call `verifyLocked()` from `eval/bp2-lock.mjs` before it reads any confirmation photo.

## 4. Confirmation collection

- [x] 4.1 Collect the confirmation photos for each crop (farm photos preferred; otherwise public collections that meet the spec). Run the similarity screen against every earlier photo and record the provenance in a local manifest, with no photos committed. Verify each crop has ≥ 30 healthy and ≥ 30 damaged photos with natural backgrounds, or record that confirmation is missing.

> Done 15 Dec, search and screen only (nothing scored). List: `lab/bp2/confirmation-candidates.md`; counts: `lab/bp2/confirmation-screen.json`; local manifest: `data/bp2-confirm/manifest.json` (gitignored, added to `.gitignore`).
> - **Banana:** Banana_Leaf_Disease_Dataset_Bangladesh (Mendeley `wfzpdmc5vx`, CC BY 4.0, phone photos in the field) qualifies with 107 healthy and 314 damaged after the screen. Three other banana collections were rejected: Tamil Nadu (contains BananaLSD, BLADE and Tanzania photos), Kaggle Banana Disease Recognition (augmented) and nutrient deficiency (black backgrounds).
> - **Papaya: confirmation missing.** Every public collection found contains earlier development photos. The Rajasthan sets (PSMCMD, Chilli-Papaya MCMD, TriCrop-Field) hold rotated BDPapayaLeaf copies, the Dhaka combined set holds Agri-Vision4 photos, and AgML papaya Bd holds BDPapayaLeaf photos. Farm photos from the owner are needed.
> - **Changes from the plan:** `eval/bp2-screen.mjs` uses the `eval/bp-screen.mjs` thresholds against `lab/bp2/known-thumbs.json`, and also checks rotated and mirrored versions, because the Rajasthan sets rotate their copies. Large collections were screened on deterministic samples; task 4.2 or 5.1 must screen any further photos it adds.
- [x] 4.2 Define the bootstrap blocks (same plant or original photo) for each confirmation collection. Verify that patches from one original photo share a block.

> Done 15 Dec, banana only (papaya has no confirmation collection). Nothing scored. Steps added before the blocks, each committed before any scoring code:
> - **Feature parity** (`node eval/bp2-parity.mjs`, `lab/bp2/feature-parity.json`): 19 downloaded photos are byte-identical to BDPapayaLeaf development rows. Through `eval/bp2-features.mjs` (the `eval/round-features.mjs` preprocessing, MobileNetV2 from `mobile-test/models/mobilenet-v2.onnx`, SigLIP q8 from the Hugging Face cache) their features equal the pack's: cosine 1 and largest difference 0 for both models (required ≥ 0.999). So the committed MobileNetV2 file reproduces the pack's `results/v2-features.onnx` features, and both models are scored.
> - **Label review** (`node eval/bp2-review-sheets.mjs`, then `node eval/bp2-label-review.mjs`; `lab/bp2/confirm-excluded.json`, locked in `lab/bp2/locked.json` → `confirmation`): every photo without the collection's camera EXIF (Xiaomi M2006C3MG with a capture time) is excluded, 64 photos. On the contact sheets these are web images (some with burnt-in text or image-library ID numbers) and cropped or mirrored copies of other photos in the collection that the 4.1 screen missed (17 confirmed side by side). Also excluded: 3 healthy photos with visible brown tissue (ambiguous, not relabelled) and the 3 screen duplicates. Kept: 104 healthy, 250 damaged (49 Cordana, 87 Sigatoka, 114 Pestalotiopsis).
> - **Block rule** (`node eval/bp2-blocks.mjs`, `lab/bp2/confirm-blocks.json`, locked): sort by EXIF capture time across the collection and start a new block after a gap of more than 60 s (repeat shots of one leaf are seconds apart; 90th percentile gap 42 s). Then merge photos that match under the screen measures in any of the eight rotations/mirrors, or whose crop correlation (`eval/bp2-crop-match.mjs`) is ≥ 0.95. Result: 20 healthy blocks (largest 16) and 13 damaged blocks (largest 54).
> - **Check:** mirrored, 180°-rotated and 90%-cropped copies of 12 photos, made in memory, all land in their original's block (12/12 each). No screen-measure pair remains among the reviewed photos, and the 6 crop pairs share a block. The one looser dHash pair across blocks was looked at: different leaves. `verifyLocked()` now also checks `confirmation` records; `node eval/bp2-lock.mjs --check` shows a one-byte change to the label review or the blocks is refused.
> - **Not detectable:** the same plant photographed on another day (17, 22, 25 Oct 2023), and crops too loose for the crop correlation. On the 17 known copies it scored 0.58–0.96, while unrelated photos reach 0.93.

## 5. Confirmation and decision

- [x] 5.1 Add `eval/bp2-confirm.mjs`. It scores the locked heads and the Other plants baselines on the confirmation photos and applies the gate per crop and model. Write `docs/results/banana-papaya-heads.md` and a method page. Verify the report shows the locked hashes, every condition with its range, and pass or fail per crop and model.

> Done 15 Dec. Report: `docs/results/banana-papaya-heads.md`; method: `docs/results/banana-papaya-heads-method.md`. The script was committed before its first run, and nothing was changed after the scores were seen.
> - **Banana, SigLIP: pass.** AUC 1.000 (1.000–1.000); Brier difference against the published Other plants head −0.011 (−0.021 to −0.002); 0 of 250 damaged leaves at ≥ 80% healthy.
> - **Banana, MobileNetV2: fail, because the Brier condition is not testable.** The page has no MobileNetV2 `other` head. AUC 1.000 (1.000–1.000); 1 of 250 damaged leaves (0.4%) at ≥ 80% healthy. Against the offline `other` head named in design.md (information only), the difference is −0.008 (−0.024 to +0.009), so it would not pass with that baseline either.
> - **Papaya: confirmation missing; not testable.**
> - **Changes from the plan:**
>   - The baseline is the page's `other` head per model (the run brief), not design.md's offline MobileNetV2 head. That head is reported beside the gate.
>   - Ties at exactly 80% healthy count as "80% or more". The 5% limit is judged on the estimate, as in the spec scenario, and its range is shown.
> - **Worth knowing:** the collection is easy. The published SigLIP Other plants head also reaches AUC 1.000 on it, so only the Brier condition separates the heads. SigLIP nearest-development-photo cosines (median 0.915, highest 0.965) are like those between development sources (0.902, 0.964), so there is no sign of copied photos.
> - **Checks:** `node eval/bp2-confirm.mjs --check` (all 21 required report items; a one-byte change to the config, each candidate, the label review or the blocks makes the script exit with "refusing to run").
- [ ] 5.2 Record decision D-20 in `docs/decisions.md` with the results, and update the open questions (labels, provisional limits, papaya coverage). Verify the numbers match the report.

> Note (15 Dec, before 5.2): `docs/decisions.md` on `main` already has a D-20 (the trained layer). 5.2 should use the next free number (D-21 at the time of writing), not D-20. 5.2 should also settle the MobileNetV2 baseline question above (page `other` vs the offline head in design.md).

## 6. App, only for passing crop/model pairs

- [ ] 6.1 Add the passing heads to `mobile-test/trained-heads.json`. Verify by script that the encoder settings, the leaf head, the six named heads and `other` keep their earlier SHA-256.
- [ ] 6.2 Add Banana / Pisang and Papaya / Pepaya options to `mobile-test/index.html`, using the Other plants mode-restriction logic where only one model passed. Verify with `eval/mobile-test-browser.cjs` that:
  - existing crops give identical probabilities on a fixed photo set before and after;
  - the new options use their own head and only appear in modes that passed.
- [ ] 6.3 Update `docs/mobile-test-pages.md` and the README summary. Verify the documented steps match the page.

## Workflow follow-up

- Owner confirms the gate limits and the crop labels.
- Archive this change after review.
