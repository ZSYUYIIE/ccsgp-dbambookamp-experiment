# Tasks

## 1. Browser check kept in the repository

- [x] 1.1 Move the local `results/browser-agreement.json` to `docs/results/browser-agreement.json`, make `eval/compare-browser.mjs` write there (keeping other models' entries) and `eval/coffee-accuracy.mjs` read there, and update the README's "Browser check" steps. Verify `npm run eval-coffee` regenerates the report with the "Browser check" section showing 88/100 (CLIP) and 78/100 (SigLIP), and `git check-ignore docs/results/browser-agreement.json` reports nothing.

## 2. Configuration

- [x] 2.1 Add a `trainedLayer` block with a `_readme` to `config/evaluation.json`: 5 folds, 1-block buffer, λ = 0.01, at most 500 steps, cut-off targets 2.5% damaged called healthy and 10% healthy called damaged, and the farm-check rule (AUC-gain lower bound above 0). Verify `npm run build` leaves `app/` unchanged and `config/prompts.json` has no diff.

## 3. Trained layer and baseline

- [x] 3.1 Add the pure module `eval/trained-layer.mjs`: contiguous block folds with the buffer, standardised L2 logistic regression (L-BFGS), the nearest-class-average baseline, the cut-off rule, and cross-validation with inner folds for the cut-offs. Verify on toy inputs: no test block or its neighbour is in any training set (outer or inner), two runs give identical output, a separable toy set gets AUC 1, and the cut-off rule calls at most 2.5% of toy damaged items healthy.
- [x] 3.2 Call it from `eval/coffee-accuracy.mjs` for CLIP and SigLIP, with the quality and not-a-leaf checks before the layer, and write a fit on all photos to `results/trained-layer-<model>.json` (standardisation folded into the weights) to measure its size. Verify every photo gets exactly one held-out score per method, and the extra run time with the cache is under about 30 s.

## 4. Comparison and report

- [x] 4.1 Build the comparison set without the starter blocks, run the paired block bootstrap over prompts, layer and baseline of both models, judge the pass conditions, compute the AUC gain (layer − prompts) with its range, and apply the farm-check rule. Print a console summary. Verify the starter-block count is 16 and that the prompt-model rates on the comparison set are close to, but not the same as, the full-set rates.
- [x] 4.2 Add the section "Trained layer (information only, not in the app)" to the report, with the caveat above the first table, the comparison table, the AUC gains, the baseline, the cut-offs per fold, the JSON size, the bootstrap limitation and the farm-check result; and state the starter-block overlap in the benchmark section. Verify `npm run eval-coffee` writes it, the caveat precedes the first table, and every number in the section matches the console summary.

## 5. Record the outcome

- [x] 5.1 Add a decision to `docs/decisions.md` with the result, the caveat and the farm-check outcome; update the open-questions table, including "Does a trained layer count as training a model?" for the owner; and summarise in `README.md` how to run it and what it found. Verify the numbers match `docs/results/coffee-accuracy.md`.
- [x] 5.2 Check nothing else changed and the browser check survives a fresh clone: `npm run build` gives no diff in `app/`; `git diff origin/openspec-coffee-pass-criteria -- app/ config/prompts.json` is empty; `npm run eval` and `npm run quality` succeed; in a fresh `git clone` of the committed branch with no `results/` and the benchmark photos copied in, `npm run eval-coffee` gives a report identical to the committed one apart from the date and the measured laptop time per photo (a timing of that run, not cached in the repo); `openspec validate evaluate-trained-layer --strict` passes.

## Workflow follow-up

- After review, archive `evaluate-coffee-accuracy`, then `decide-coffee-model`, then this change, so `openspec/specs/model-evaluation/` exists before this change adds to it.
- Re-check any trained layer on labelled farm photos before proposing it for the app.
