# Design

## Context

See proposal.md (Why). `eval/coffee-accuracy.mjs` already caches image embeddings, scores every benchmark photo with each model's configured margins, computes Wilson ranges and the AUC, and splits photos into 20-row blocks within each RoCoLe class for the coffee-tuned margins. `scripts/build-app.mjs` copies only `verdict` and `quality` from `config/prompts.json` into the app.

## Goals / Non-Goals

**Goals:**
- One command (`npm run eval-coffee`) gives the pass/fail result and the switch recommendation, from cached embeddings, in seconds.
- The team or the owner can change a limit by editing one JSON file.

**Non-Goals:**
- Changing the app, its model or its margins.
- Re-tuning margins to meet the pass conditions. A model that fails at its current margins fails; re-tuning is a separate change.
- Comparing the models at an equal worst-mistake rate. Useful later, not needed for the rule.

## Decisions

**1. New file `config/evaluation.json` instead of a block in `config/prompts.json`.**
- **Why:** `prompts.json` is the app's settings file, and its readme tells people to run `npm run build` after editing it. Evaluation rules are not app settings, so a separate file makes it obvious that editing them changes no phone.
- **Contents:** `passConditions` (three limits and `provisional: true`), `switchRule` (`aucDiffLowerBoundAbove: 0`, `maxPhoneSeconds: 3`), `bootstrap` (`blockSize: 20`, `resamples: 2000`, `seed: 1`), and `phoneTiming` (median seconds per check for each model, device name and date, `null` until measured).

**2. Paired, stratified block bootstrap.**
- **Blocks:** the same 20-row blocks within each RoCoLe class as the coffee-tuned split, because neighbouring rows often show the same plant.
- **Resample:** for each class, draw as many blocks as the class has, with replacement, and keep every photo in a drawn block. Stratifying by class keeps the healthy/damaged mix fixed, so rates stay comparable between resamples.
- **Paired:** one list of drawn blocks per resample is applied to both models, so the AUC difference is computed on the same photos.
- **Ranges:** the 2.5th and 97.5th percentiles over 2,000 resamples. A small seeded generator (mulberry32) makes the result repeatable without a dependency.
- **Rejected:** Wilson ranges for the pass check, because they treat photos as independent and come out too narrow. They stay in the existing report sections for continuity.
- **Rejected:** DeLong's test for the AUC difference. It also assumes independent photos.

**3. Pass, borderline or fail uses the bootstrap range.**
- All three limits are upper limits ("at most"), so the "worse end" is the upper end of the range.
- An overall pass needs no condition to fail. Borderline conditions are named in the report, so the owner sees what is close.

**4. The switch rule reads phone timing from `config/evaluation.json`.**
- **Why:** a laptop can't measure phone speed. The test page already shows the median time per photo, so a team member copies it into the file after timing a low-end staff phone.
- **If timing is `null`:** the report shows the other two checks and says "pending phone timing", so a missing measurement is never read as a pass.

**5. Pure helpers in `eval/stats.mjs`; the run stays in `eval/coffee-accuracy.mjs`.**
- `blockResamples`, `percentile`, `judge`, `switchDecision` and the existing `auc` move to a small module with no file access. Importing `coffee-accuracy.mjs` would run the whole evaluation, so its exports can't be checked on toy inputs.
- The switch rule checks in a fixed order: AUC difference, then pass conditions, then phone timing. A model that already fails one of the first two is "keep CLIP" even without phone timing.
- **Rejected:** a second evaluation script, because it would duplicate the scoring and cache loading.

## Risks / Trade-offs

- **[Limits are chosen after seeing D-18]** → They are marked provisional, and the report says so. The owner confirms or changes them.
- **[20-row blocks may not match real plant boundaries]** → The block size is a setting. The report states the block size used.
- **[With only ~40 blocks per class, extreme percentiles are rough]** → 95% ranges only. No claims are made beyond them.
- **[Bootstrap AUC is computed on photos that pass the quality check only]** → The same as the existing AUC. On this benchmark every photo passes.
