# Design

## Context

See proposal.md (Why). `eval/coffee-accuracy.mjs` already loads the cached CLIP and SigLIP image embeddings (L2-normalised) for all 1,544 benchmark photos, scores them with the prompts, groups photos into 20-row blocks within each RoCoLe class (`p.block`), and runs the paired, class-stratified block bootstrap and the pass judgement from `eval/stats.mjs` with the settings in `config/evaluation.json`. The classes are contiguous in RoCoLe: healthy rows 0–790 (40 blocks), red spider mite 791–957 (9 blocks), rust 958–1559 (31 blocks). The 16 starter rows fall in 16 different blocks (8 healthy, 4 mite, 4 rust).

`eval/compare-browser.mjs` writes `results/browser-agreement.json`, which `.gitignore` excludes (`/results/`), and the report reads it from there.

## Goals / Non-Goals

**Goals:**
- `npm run eval-coffee` reports the trained layer next to the prompts, from the cache, with only seconds of extra run time.
- Every number about the layer comes from photos it never saw, and every setting is fixed before the results are seen.

**Non-Goals:**
- Putting the layer in the app or the test page, or shipping its JSON.
- Tuning the regularisation or the number of folds to get a better result.
- Changing the existing report sections' numbers (they keep the starter blocks; the overlap is stated instead).

## Decisions

**1. Fit on CLIP and on SigLIP embeddings.**
- **Why:** CLIP is the app's model, so a CLIP layer keeps the same ~89 MB download; it is the result that matters. SigLIP's embeddings are cached too and cost seconds more, and SigLIP is the candidate model (D-19), so its layer is reported as well.

**2. Logistic regression, fixed settings.**
- Features: the embedding, standardised with the training photos' mean and spread. Loss: mean log-loss + (λ/2)·‖w‖², λ = 0.01, labels healthy = 1, damaged = 0. Solver: L-BFGS from zero weights until the gradient is below 10⁻⁶ (at most 500 steps), so the result is the same on every run. The loss is convex, so the solver only affects speed, not which classifier is found.
- *Changed during apply:* the first version used accelerated gradient descent. On SigLIP it had not converged after 500 steps (bias 3.47 against 4.34 at the minimum) and the run took about 36 s; L-BFGS converges in about 100 steps.
- λ is fixed in `config/evaluation.json` and not tuned. Tuning it needs a further inner loop and gives another setting to adjust after seeing results.
- **Rejected:** a small neural network (more settings, larger JSON, more room to learn the background); a support vector machine (no probability for cut-offs).
- Folding the standardisation into the weights leaves one weight per embedding number plus a bias (513 numbers for CLIP), so the shipped JSON would be a few KB. A fit on all photos is written to `results/trained-layer-<model>.json` (not committed) to measure that size.

**3. Block cross-validation with a buffer.**
- Within each class, the blocks are split in order into 5 contiguous groups; fold *g* is group *g* of every class. Contiguous groups keep long runs of rows, which likely share plants and capture sessions, on one side.
- The classifier for fold *g* is fitted on the other folds, **minus any block directly next to a fold-*g* block in the same class** (a 1-block buffer), since a plant can straddle a block boundary.
- **Rejected:** a single 50/50 split (every photo is scored once either way, but folds use 80% of the data for fitting); alternating blocks (every test block would sit next to training blocks).

**4. Cut-offs from inner cross-validation on the training blocks.**
- The layer gives p = chance the leaf is healthy. Verdict: healthy if p ≥ t_H, otherwise damaged if p ≤ t_D, otherwise "can't tell".
- To choose t_H and t_D for fold *g*, the same procedure (4 inner folds = the other groups, same buffer) gives out-of-fold scores for every training photo. t_H is the lowest cut-off at which at most **2.5%** of damaged training photos would be called healthy; t_D the highest at which at most **10%** of healthy training photos would be called damaged. These are half of the 5% and 20% limits, to leave room for the 95% range. Then the classifier is refitted on all training blocks of fold *g*, and t_H, t_D are applied to fold *g*.
- Scores fitted on the same photos they are scored on are too confident, so cut-offs set on them would be too loose; hence the inner loop.
- **Rejected:** the margin-tuning cost weights in `config/prompts.json` (`tuning`). They do not target the pass conditions, and the pass conditions are what the layer is judged on.
- Cost: 5 × (4 + 1) = 25 fits per model. Measured before committing; if it takes more than about 30 s, lower the step limit rather than the folds.

**5. Before the layer: the same checks as the app.**
- A photo that fails the photo-quality check, or whose prompt score with the same model says "not a leaf" (share ≥ `notLeafMax`), gets "can't tell", as with the prompts. The layer itself only knows healthy and damaged, and the benchmark has no non-leaf photos, so its behaviour on non-leaf photos is not measured. If it were adopted, the not-a-leaf check would stay on the prompts.

**6. No-fitting baseline: nearest class average.**
- Score = cosine to the average healthy training embedding − cosine to the average damaged training embedding, with the same folds, buffer and cut-off rule. It shows how much of the layer's result comes from fitting rather than from the embeddings alone.
- **Rejected:** k-nearest neighbours. It needs a choice of k and keeps all training embeddings, which would not ship as a few KB.

**7. Comparison photos: leave out the starter blocks.**
- Every photo in a block (same 20-row grid) that contains a starter row is left out of the comparison for every method, because those neighbours may show the plants whose photos tuned the prompt margins. The starter blocks may still be used to fit the layer, since that does not touch the comparison photos.
- The existing sections keep all 1,544 photos; the benchmark section states the overlap (blocks and photos) and points to the comparison.

**8. Same bootstrap, paired over all methods.**
- `blockResamples` from `eval/stats.mjs` on the comparison photos with `config/evaluation.json`'s `bootstrap` settings. The same draws are used for the prompts, the layer and the baseline of both models, so differences are paired.
- The ranges cover which blocks were sampled, not the variation from refitting the layer on different blocks, so they are somewhat too narrow for the layer. The report says so.

**9. Farm-check rule, fixed in configuration.**
- "Worth re-checking on farm photos" when the layer meets the pass conditions (no condition fails) **and** the lower end of the 95% range of (layer AUC − same model's prompt AUC) is above 0 (`trainedLayer.farmCheckRule.aucGainLowerBoundAbove`). Otherwise the report names the part that fails. Neither outcome changes the app.

**10. Code layout.**
- New pure module `eval/trained-layer.mjs` (folds, fitting, centroid, cut-offs, cross-validation), with no file access, so it can be checked on toy inputs like `eval/stats.mjs`. `eval/coffee-accuracy.mjs` calls it and writes the report section, reusing its scoring, bootstrap and judgement code.
- **Rejected:** a separate npm script. It would duplicate cache loading and prompt scoring, and the comparison needs the prompts' results on the same draws.

**11. Browser check committed in `docs/results/browser-agreement.json`.**
- `compare-browser` writes there and `eval-coffee` reads there. The current local file is moved there. It holds verdict counts and file names only, no photos.
- **Rejected:** un-ignoring `results/browser-agreement.json`. `results/` is the "local output" folder; one tracked file in it would be surprising. The raw test-page CSVs stay local; the JSON is all the report needs.

## Risks / Trade-offs

- **[The layer learns RoCoLe's backgrounds, camera or lighting rather than leaves]** → Cannot be detected within RoCoLe. Stated first in the section; farm photos are required before any use.
- **[Healthy and damaged photos may have been taken in different sessions, so a background cue would separate them perfectly]** → The contiguous folds and buffer reduce, but do not remove, this. A very high AUC is treated as a warning sign, not a success.
- **[Removing starter blocks drops 4 of 9 mite blocks]** → The comparison still has 5 mite blocks; the per-class counts are given.
- **[Fixed λ may not be the best value]** → Accepted. A worse-than-possible layer understates the opportunity, which is the safer direction.
- **[Bootstrap ignores refit variation]** → Stated in the report.
