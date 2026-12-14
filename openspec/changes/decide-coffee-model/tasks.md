# Tasks

## 1. Configuration

- [x] 1.1 Add `config/evaluation.json` with `passConditions` (damaged called healthy ≤ 0.05, can't tell ≤ 0.40, healthy called damaged ≤ 0.20, `provisional: true`), `switchRule` (AUC-difference lower bound > 0, phone ≤ 3 s), `bootstrap` (block 20, 2,000 resamples, seed 1) and `phoneTiming` (null for both models), each with a `_readme`. Verify `npm run build` leaves `app/` unchanged.

## 2. Bootstrap, pass check and switch rule

- [x] 2.1 Add `eval/stats.mjs` (moving `auc` there) with a seeded, paired, class-stratified block bootstrap, a percentile helper, the pass/borderline/fail judge and the switch rule. Verify on a toy input that two runs with the same seed give identical output, and that every resample keeps the class counts in whole blocks.
- [x] 2.2 Add the pass check: bootstrap 95% ranges for the three gated rates, and pass / borderline / fail per condition and overall. Verify by hand: a rate of 0.19 with an upper bound of 0.22 against a 0.20 limit gives borderline.
- [x] 2.3 Add the switch rule: the bootstrap range of SigLIP AUC − CLIP AUC on the same resamples, the pass result at SigLIP's margins, and phone timing from the config. Verify that `phoneTiming` null gives "pending phone timing", and that a range including 0 gives "keep CLIP".
- [x] 2.4 Add the "Pass conditions and model decision" section to `docs/results/coffee-accuracy.md` and a line to the console summary. Verify `npm run eval-coffee` regenerates the report from the cache and the section shows the provisional note, the block size, the AUC difference with its range, and the recommendation.

## 3. Record the outcome

- [x] 3.1 Add decision D-19 to `docs/decisions.md` with the pass results and the switch recommendation, update the open-questions table (pass/fail target now has provisional values; phone timing feeds the switch rule), and summarise in `README.md`, including how to record phone timing. Verify the numbers match `docs/results/coffee-accuracy.md`.
- [x] 3.2 Check nothing else changed: `npm run build` gives no diff in `app/`, and `openspec validate decide-coffee-model --strict` passes.

## Workflow follow-up

- After review, archive `evaluate-coffee-accuracy` first, then this change, so `openspec/specs/model-evaluation/` and `openspec/specs/model-selection/` are both created.
- Once a low-end staff phone has been timed, fill in `phoneTiming` in `config/evaluation.json` and re-run `npm run eval-coffee`.
