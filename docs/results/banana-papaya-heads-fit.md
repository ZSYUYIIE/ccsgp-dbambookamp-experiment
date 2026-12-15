# Banana and papaya heads: source-held-out fit

OpenSpec change `add-banana-papaya-heads`, tasks 3.1–3.3. **Development data only.** No confirmation photo has been chosen or scored, so nothing here says whether a head passes the gate. Written by `eval/bp2-fit-report.mjs` from `lab/bp2/fit.json`.

## Method

- **Data.** 1,175 development photos from the handoff pack (`lab/bp2/dev.json`); 41 photos listed in `lab/banana-papaya/excluded.json` are dropped. Banana has 4 sources and papaya 3.
- **Heads.** Plain L2 logistic regression on the frozen features (MobileNetV2 1,280, SigLIP 768), in plain JavaScript (`eval/bp2-heads.mjs`). Output `{w, b, temperature}`, scored by `trained/trained-score.js`. No existing head, encoder or app file changes.
- **Selection.** Leave one source out over L2 {0.01, 0.1, 1, 10} × weighting {per photo, per source}. The chosen setting has the lowest worst held-out Brier. Temperature is fitted on that setting's pooled out-of-fold logits, then the head is refitted on every development source.
- **Agri-Vision4.** Its papaya fold is held out and shown below, but it does not drive the papaya choice or the temperature. Its photos are cut-outs that both models saw on black, which is not phone-like (`docs/results/banana-papaya-background.md`). Its photos are trained on as they are; the background-test composites are never used.
- **Brier** is the mean squared error of the healthy probability per photo (lower is better; 0.25 = always 50%). **AUC** is the chance that a healthy leaf scores above a damaged one (0.5 = guessing).

## Banana, MobileNetV2 (Quick check)

Chosen: **L2 0.1, per photo**, worst held-out Brier 0.216; temperature 1.250. Pooled Brier would have chosen the same setting.

| Held-out source | Role | Healthy / damaged | Brier | AUC | Brier after temperature |
|---|---|---|---|---|---|
| BananaLSD | decides | 56 / 120 | 0.051 | 0.983 | 0.052 |
| Tanzania | decides | 120 / 120 | 0.047 | 0.988 | 0.047 |
| BLADE | decides | 80 / 80 | 0.138 | 0.891 | 0.136 |
| AgML banana (incl. Bintan banana) | decides | 65 / 65 | 0.216 | 0.795 | 0.205 |

Worst held-out Brier for every setting (deciding folds):

| L2 | Per photo | Per source |
|---|---|---|
| 0.01 | 0.229 | 0.232 |
| 0.1 | **0.216** | 0.220 |
| 1 | 0.231 | 0.235 |
| 10 | 0.248 | 0.250 |

## Papaya, MobileNetV2 (Quick check)

Chosen: **L2 10, per photo**, worst held-out Brier 0.231; temperature 1.298. Pooled Brier would have chosen L2 0.1, per photo (worst 0.264).

| Held-out source | Role | Healthy / damaged | Brier | AUC | Brier after temperature |
|---|---|---|---|---|---|
| BDPapayaLeaf | decides | 86 / 120 | 0.231 | 0.695 | 0.226 |
| Agri-Vision4 | information only | 76 / 77 | 0.236 | 0.757 | 0.234 |
| AgML Bangladesh papaya (orchard, incl. Bintan papaya) | decides | 46 / 64 | 0.214 | 0.794 | 0.214 |

Worst held-out Brier for every setting (deciding folds):

| L2 | Per photo | Per source |
|---|---|---|
| 0.01 | 0.281 | 0.283 |
| 0.1 | 0.264 | 0.268 |
| 1 | 0.250 | 0.257 |
| 10 | **0.231** | 0.235 |

## Banana, SigLIP (Detailed check)

Chosen: **L2 1, per photo**, worst held-out Brier 0.143; temperature 0.621. Pooled Brier would have chosen L2 0.1, per photo (worst 0.151).

| Held-out source | Role | Healthy / damaged | Brier | AUC | Brier after temperature |
|---|---|---|---|---|---|
| BananaLSD | decides | 56 / 120 | 0.040 | 0.997 | 0.032 |
| Tanzania | decides | 120 / 120 | 0.023 | 1.000 | 0.019 |
| BLADE | decides | 80 / 80 | 0.143 | 0.904 | 0.139 |
| AgML banana (incl. Bintan banana) | decides | 65 / 65 | 0.143 | 0.884 | 0.144 |

Worst held-out Brier for every setting (deciding folds):

| L2 | Per photo | Per source |
|---|---|---|
| 0.01 | 0.165 | 0.167 |
| 0.1 | 0.151 | 0.153 |
| 1 | **0.143** | 0.144 |
| 10 | 0.189 | 0.189 |

## Papaya, SigLIP (Detailed check)

Chosen: **L2 0.1, per photo**, worst held-out Brier 0.179; temperature 2.031. Pooled Brier would have chosen the same setting.

| Held-out source | Role | Healthy / damaged | Brier | AUC | Brier after temperature |
|---|---|---|---|---|---|
| BDPapayaLeaf | decides | 86 / 120 | 0.165 | 0.880 | 0.154 |
| Agri-Vision4 | information only | 76 / 77 | 0.384 | 0.756 | 0.312 |
| AgML Bangladesh papaya (orchard, incl. Bintan papaya) | decides | 46 / 64 | 0.179 | 0.803 | 0.179 |

Worst held-out Brier for every setting (deciding folds):

| L2 | Per photo | Per source |
|---|---|---|
| 0.01 | 0.210 | 0.212 |
| 0.1 | **0.179** | 0.181 |
| 1 | 0.193 | 0.200 |
| 10 | 0.191 | 0.196 |

## Locked

`lab/bp2/locked.json` (2026-12-15), SHA-256 with line endings normalised:

- `config/crop-promotion.json`: `c3b1c9209413800b7e94bc2a97ae80a54ac268c9e8a290338039871804224002`
- `lab/bp2/candidates/v2-banana.json`: `e1b0a1c6627245b71659d0264b84389b5e8342b07523a00412e03998120af579`
- `lab/bp2/candidates/v2-papaya.json`: `db615bbd86b33bb263271e3b9bbb6324efca3a2101fd2581c6d396d6d1fbc858`
- `lab/bp2/candidates/sig-banana.json`: `e132612d1c9374a9a9075e880c9d893c0c3c0784a5e1cfaff93f698f43060fcb`
- `lab/bp2/candidates/sig-papaya.json`: `02c42ddc17b00561699c8728843e6d68768f824eb1ae3358a38ada8aff2c28fc`

The confirmation script (task 5.1) must call `verifyLocked()` from `eval/bp2-lock.mjs` first; `node eval/bp2-lock.mjs --check` shows that a one-byte change to a candidate is refused.

## Reading this

- These are held-out-source numbers on development data that has already informed earlier decisions. They are not the gate. The gate is applied once, on untouched confirmation photos (tasks 4.1–5.1).
- All papaya sources are from Bangladesh, and the deciding papaya choice rests on two folds.
- MobileNetV2 papaya is chosen at the strongest penalty in the grid, which keeps its probabilities near the middle. Its held-out papaya AUCs (0.757, 0.695, 0.794) are all below the 0.80 that the gate asks of the lower end of the confirmation AUC range.
