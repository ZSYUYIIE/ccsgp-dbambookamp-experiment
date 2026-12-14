# Proposal

## Why

`evaluate-coffee-accuracy` measured CLIP and SigLIP on 1,544 coffee photos (D-18), but nothing says what counts as good enough, or when SigLIP should replace CLIP. The open questions D-14 and "pass/fail target" are still decided by eye. In addition, the 95% ranges in that report treat every photo as independent, although many photos show the same plant, so they are too narrow. This change writes the decision rules down and computes them the same way every time, before farm photos arrive and the numbers move again.

## What Changes

- Add written pass conditions for the leaf checker, kept in a new `config/evaluation.json` so they can change without touching the app:
  1. damaged leaves called healthy ≤ 5%
  2. "can't tell" ≤ 40% of all photos
  3. healthy leaves called damaged ≤ 20% (false alarms the supervisor has to check)

  They are **provisional** until the owner confirms them. "Healthy called healthy" is still reported but is not a pass condition, because D-18 found the tool works as a "possible damage" flag, not a health check.
- For each pass condition, the evaluation reports **pass**, **borderline** (the estimate passes but the worse end of its 95% range does not) or **fail**.
- Add a **paired block bootstrap**: resample the same 20-row blocks of photos for both models, so photos of the same plant stay together. It gives 95% ranges for the rates and for the AUC difference between SigLIP and CLIP.
- Add the **SigLIP switch rule**. Recommend switching only if all three hold:
  1. the lower end of the 95% range of (SigLIP AUC − CLIP AUC) is above 0;
  2. SigLIP, at the margins it would ship with, meets all pass conditions;
  3. the median time per check on a low-end staff phone is at most 3 seconds.

  If 3 has not been measured, the rule reports "pending phone timing" instead of a recommendation.
- Add a "Pass conditions and model decision" section to `docs/results/coffee-accuracy.md`, and record the outcome in `docs/decisions.md`.

The app's model, margins, prompts and quality thresholds do not change.

## Capabilities

### New Capabilities
- `model-selection`: how the project decides whether the leaf checker is good enough to release and which model it ships: the pass conditions, the uncertainty method behind them, and the rule for switching models.

### Modified Capabilities
(none)

## Impact

- New `config/evaluation.json` (pass conditions, switch rule, bootstrap settings, phone timing filled in by the team).
- `eval/coffee-accuracy.mjs` gains the bootstrap, the pass-condition check and the switch rule; the report gains one section. No new dependencies.
- `docs/decisions.md`: new decision D-19; open questions updated. `README.md`: short summary.
- `app/` is unchanged (`npm run build` gives no diff). Cost stays $0.
- Depends on `evaluate-coffee-accuracy` (same branch history, same benchmark and cache).
