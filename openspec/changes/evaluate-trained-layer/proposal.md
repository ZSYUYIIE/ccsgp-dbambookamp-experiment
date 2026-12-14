# Proposal

## Why

With text prompts, CLIP almost never calls a coffee leaf healthy (4.5% of healthy leaves, "can't tell" 74%, D-18/D-19), because healthy and damaged leaves get almost the same prompt score. The image embeddings for all 1,544 benchmark photos are already cached, so a small classifier fitted on them (a "trained layer") can be measured in seconds. If it separates healthy from damaged leaves much better than the prompts, it is a realistic way to get a working "healthy" answer with the same model, the same ~89 MB download and $0 cost. This change measures that, for information only.

Two weaknesses in the current comparison are fixed or stated at the same time:
- The 16 starter photos helped tune the prompt margins, and photos of the same plants sit next to them in RoCoLe.
- `results/browser-agreement.json` is gitignored, so regenerating the report on another machine silently drops the "Browser check" section.

## What Changes

- Fit a **logistic regression on each model's cached image embeddings** (CLIP 512 numbers, SigLIP 768 numbers per photo) to tell healthy from damaged leaves. It is fitted with **block cross-validation**: the 20-row RoCoLe blocks are split into 5 folds, and every reported photo is scored by a classifier that never saw its block or the blocks next to it.
- Choose the classifier's "can't tell" cut-offs only on its training blocks, with a rule fixed before the results are seen.
- Report a **no-fitting baseline** (nearest class average) on the same embeddings and folds, so it is clear what the fitting adds.
- Judge the trained layers with `decide-coffee-model`'s pass conditions and paired, class-stratified block bootstrap, next to the CLIP and SigLIP text prompts **on the same photos**, with healthy called healthy and the AUC. Report the AUC difference (layer − prompts) with its 95% range.
- Leave out of this comparison every photo in a 20-row block that contains a starter photo, for all methods. State the overlap in the report's benchmark section, since the existing sections still include those blocks.
- Fix a "worth a farm check" rule in advance: the layer meets the pass conditions, and the lower end of the 95% range of its AUC gain over the same model's prompts is above 0. Meeting it never changes the app.
- State the caveat at the top of the new section: the classifier learns from Ecuadorian Robusta photos and could pick up backgrounds or the camera rather than leaves (the PlantVillage problem, 99% → 31% on outside photos). A split within RoCoLe can't detect this, so it must be re-checked on farm photos before it could go into the app.
- Keep the browser-check result in the repo (`docs/results/browser-agreement.json`), so the report keeps its "Browser check" section after a fresh clone.
- Record the result in `docs/decisions.md` (new decision, open questions) and the README, including whether a trained layer counts as "training a model" as a question for the owner.

The app, `config/prompts.json` and the app's model, margins and quality thresholds do not change.

## Capabilities

### New Capabilities
- `trained-layer-evaluation`: how the project measures, for information only, a small classifier fitted on the models' image embeddings: how it is fitted and kept apart from its test photos, how its cut-offs are chosen, what it is compared with, and how the result is judged and caveated.

### Modified Capabilities
(none in `openspec/specs/`, which is still empty.) The browser-check fix adds one requirement to `model-evaluation`, the capability introduced by the unarchived change `evaluate-coffee-accuracy`.

## Impact

- `eval/trained-layer.mjs` (new, pure: fitting, folds, cut-offs) and a new section in `eval/coffee-accuracy.mjs`'s report. `npm run eval-coffee` gains a few seconds of fitting. No new dependencies.
- `config/evaluation.json` gains a `trainedLayer` block (folds, regularisation, cut-off targets, farm-check rule).
- `eval/compare-browser.mjs` writes the agreement file to `docs/results/`; the existing local result is moved there and committed.
- `docs/results/coffee-accuracy.md` regenerated; `docs/decisions.md` and `README.md` updated.
- `app/` and `config/prompts.json` are unchanged (`npm run build` gives no diff). Cost stays $0.
- Depends on `decide-coffee-model` and `evaluate-coffee-accuracy` (same branch history, benchmark and cache). Archive after both.
