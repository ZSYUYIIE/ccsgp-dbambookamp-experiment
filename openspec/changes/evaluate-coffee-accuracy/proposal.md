# Proposal

## Why

Nobody knows how accurate Cek Daun is on coffee leaves. The only numbers come from 16 coffee photos in a 41-photo starter set, and the margins were tuned on half of those photos. The team needs a measured answer before showing the app to the farm owner, and before deciding whether to switch from CLIP to SigLIP (open question in `docs/decisions.md`, D-14).

## What Changes

- Add a coffee benchmark: about 1,500 public field photos of Robusta coffee leaves (RoCoLe), taken with a smartphone. It excludes the 16 photos already in the starter set. The photos are downloaded by a script and are not committed.
- Measure accuracy on the benchmark **with the app's current settings**: the photo-quality check first, then the model and its margins, exactly as a phone would. This is the headline number. It is measured on photos the settings were never tuned on.
- Report results for CLIP (the app's model) and SigLIP (the candidate), split by true label (healthy / damaged) and by damage type (rust, red spider mite), with counts and 95% uncertainty ranges.
- Report how well each model separates healthy from damaged leaves regardless of margins, as a single score (AUC).
- Report what coffee-tuned margins could reach: tune on one part of the benchmark and measure on the other. This is for information only and does not change the app.
- Check that the browser gives the same answers as the laptop script on a sample of benchmark photos, so the numbers apply to the app.
- Write the results to a committed report and record the outcome in the decision log.

The app's behaviour and settings do not change in this change.

## Capabilities

### New Capabilities
- `model-evaluation`: how the project measures and reports the leaf checker's accuracy: benchmark photo sets, which settings are measured, the metrics reported, and how tuning is kept apart from testing.

### Modified Capabilities
(none)

## Impact

- New scripts under `eval/` and two new npm scripts. The existing `eval/run-eval.mjs` and starter set are unchanged.
- New gitignored folder `data/coffee-benchmark/` (about 400 MB of photos).
- New report `docs/results/coffee-accuracy.md`. Updates to `docs/decisions.md` (new decision, D-14 open question updated), `README.md` and `data/ATTRIBUTION.md`.
- Downloads from the Hugging Face dataset viewer API at run time. Nothing changes in the deployed app, and the ongoing cost stays $0.
- Limitation that stays: the farm may grow Arabica, and no suitable public whole-leaf Arabica field set was found. Farm photos are still needed for a real answer.
