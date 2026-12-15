# Proposal

## Why

The banana and papaya diversity round (`docs/results/banana-papaya-method.md`) showed that retuning the shared "Other plants" head can't help banana and papaya without hurting other crops. The gains on banana and papaya were small on the fresh outside photos, and taro, cucumber and sugarcane got worse.

Recomputing AUC from `banana-papaya.csv` showed two different problems:
- **SigLIP:** it ranks leaves well on the outside photos (AUC 0.87 banana, 0.90 papaya), but healthy leaves get scores that are too low. A crop-specific head can correct that.
- **MobileNetV2 on papaya:** it can't separate healthy from damaged at all (AUC 0.56). That collection's backgrounds were removed, so the failure may come from the photos, not from papaya.

## What Changes

- **Background check first.** Before any training, run a diagnostic on the fresh papaya photos (and the banana ones) to see whether MobileNetV2's papaya failure is caused by the removed backgrounds:
  - natural-background composites;
  - leaf crops.

  The decision rule is written down before the diagnostic runs.
- **New crop heads.** Fit separate `banana` and `papaya` condition heads for both image models (MobileNetV2 Quick check and SigLIP Detailed check), the same way as the six existing named crop heads. Image encoders and preprocessing stay frozen.
- **Source-held-out selection.** Choose each head's settings by holding out one photo source at a time and keeping the settings whose worst held-out source scores best. A pooled validation score is no longer used.
- **Promotion gate.** Fix the gate before the untouched confirmation photos are scored. The limits are provisional. Each crop is checked separately with each model.
- **Confirmation photos.** Collect at least one untouched confirmation collection per crop, with natural backgrounds. BLADE, Agri-Vision4 and the Bintan banana/papaya photos have already informed decisions, so from now on they count only as development and regression data.
- **App options.** Add "Banana / Pisang" and "Papaya / Pepaya" to `/mobile-test/`, but only for each model that passes the gate for that crop. A crop that passes only with SigLIP is offered in Detailed check only, the same pattern Other plants already uses.
- **No effect on other crops.** The image encoders, the leaf head, the six named crop heads and the `other` head must stay byte-identical. This is checked by hash, so "other crops not worse" holds by construction.
- **Records.** Write the result to a new decision in `docs/decisions.md` and a results page under `docs/results/`.

## Capabilities

### New Capabilities

- `crop-condition-heads`: which crops the leaf checker offers in each check mode, how a crop is scored, and the rule that adding a crop leaves every existing crop's scoring unchanged.
- `crop-head-promotion`: how a new crop head is fitted, selected and confirmed before it appears in the app:
  - source-held-out selection;
  - an untouched confirmation collection;
  - a promotion gate fixed in advance;
  - a background diagnostic.

### Modified Capabilities

None. `model-selection` (in the open change `decide-coffee-model`) covers choosing between CLIP and SigLIP for coffee and is not affected.

## Impact

- **Code:**
  - new `eval/bp2-*.mjs` scripts (diagnostic, source-held-out fit, confirmation scoring and report);
  - reuses `eval/general-v2-background.mjs` (u2 foreground masks) and `eval/stats.mjs` (block bootstrap);
  - `mobile-test/trained-heads.json` gains `banana` and `papaya` heads, only for models that pass;
  - `mobile-test/index.html` gains crop options, and the Indonesian labels are added to the page's texts.
- **Data:**
  - new public confirmation downloads, kept local and never committed (D-12);
  - optional farm photos stay private.
- **Unchanged:**
  - `/app/` (the CLIP/SigLIP zero-shot app) and `lab/`;
  - the published Other plants behaviour;
  - model downloads: each head adds a few KB of JSON.
- **Owner:** approval of the Indonesian crop labels; the gate limits are provisional until the owner confirms them.
