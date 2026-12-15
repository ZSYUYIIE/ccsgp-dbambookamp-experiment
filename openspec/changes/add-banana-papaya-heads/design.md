# Design

## Context

- **The page.** `/mobile-test/` is the leaf-check page. It has two modes:
  - Quick check: frozen pooled MobileNetV2 INT8 features.
  - Detailed check: frozen SigLIP features.
- **The model package.** `mobile-test/trained-heads.json` holds, per model, a `heads` map of logistic condition heads (`w`, `b`, `temperature`), plus a `leaf` head.
  - MobileNetV2 has heads for six crops: coffee, tomato, chili, mango, guava, citrus.
  - SigLIP has the same six plus `other`.
- **Earlier rounds** only refitted the shared `other` head (`docs/results/banana-papaya-method.md`). Every round moved scores for crops that weren't the target.
- **Photo sources already on hand:**
  - Banana: AgML banana, BananaLSD, Tanzania, BLADE.
  - Papaya: the 1,400-photo Bangladesh orchard set, BDPapayaLeaf, Agri-Vision4 (backgrounds removed), AgML Bangladesh papaya (Bintan regression).
  - All papaya sources are from Bangladesh.
- **Reusable code:**
  - `eval/general-v2-background.mjs` already produces u2 foreground masks and recoloured backgrounds;
  - `eval/stats.mjs` has the seeded block bootstrap;
  - `eval/bp-*.mjs` has the feature cache, image hashing and similarity screening.

## Goals / Non-Goals

**Goals:**
- Two new heads per model, whose effect on every other crop is zero by construction.
- One evidence chain per crop and model: diagnostic, then source-held-out selection, then a locked candidate, then an untouched confirmation set, then the gate.

**Non-Goals:**
- Changing `other`, the encoders, the leaf head or preprocessing.
- Automatic species detection.
- Leaf cropping in the app. If the diagnostic shows it helps, it becomes its own change, because it would affect every crop.
- Disease names or treatment advice.

## Decisions

1. **Named heads instead of another `other` residual.**
   - Isolation is exact: the user picks the crop, so no other crop's weights move.
   - Rejected: a further `other` round. It was tried twice and moved taro, cucumber and sugarcane.
   - Rejected: automatic species routing. It adds a new way to fail and needs its own evaluation.
2. **Earlier final sets become development sources.**
   - BLADE, Agri-Vision4 and the Bintan banana/papaya photos have already shaped decisions, so they can't confirm anything any more.
   - They are more useful as extra held-out folds: they give banana five development sources and papaya four.
3. **Choose settings by the worst held-out source.**
   - The grid: L2 penalty in {0.01, 0.1, 1, 10} × source weighting {equal per photo, equal per source}.
   - Each setting is scored by its maximum held-out-source Brier, and the lowest wins.
   - Temperature is then fitted on the pooled out-of-fold predictions, and the head is refitted on all development sources.
   - Rejected: pooled validation, because it chose the last round's heads and those didn't transfer.
4. **The gate compares against what the user gets today.**
   - The baseline is the Other plants head that would score the photo now: the published SigLIP `other`.
   - For MobileNetV2 it is the offline expanded raw `other` kept in `lab/banana-papaya/backups/`.
   - A new head must beat that baseline (Brier) and separate leaves on its own (AUC, healthy calls on damaged leaves).
5. **Lock, then score.**
   - `config/crop-promotion.json` holds the gate, the diagnostic rule, the sources and the bootstrap settings.
   - `results/bp2/locked.json` stores the SHA-256 of that config and of each candidate head.
   - The confirmation script refuses to run if either hash differs.
6. **The diagnostic uses existing masks.**
   - Natural-background composites: paste the u2 foreground onto background regions cut from other-crop development photos (where mask < 0.08), chosen deterministically by hash.
   - Leaf crops: the mask's bounding box plus a 10% margin.
   - Only photos whose foreground covers 15–85% of the frame are kept, as in `general-v2-background.mjs`.
   - Thresholds (0.75 recovered, 0.60 failing) are in the config before running.
7. **Confirmation photos.** Preferred source: farm photos of banana and papaya.
   - Staff take them and the supervisor labels healthy or damaged.
   - They stay local and are never committed (D-12).
   - Public collections qualify only if they meet the spec: never used, natural backgrounds, ≥ 30 healthy and ≥ 30 damaged leaves. They go through the same similarity screen against every earlier photo.

## Risks / Trade-offs

- [Small confirmation sets give wide ranges, so honest heads may fail the gate] → Accept it. The gate is conservative on purpose. A failed crop stays out of the app, with the reason recorded.
- [Source labels are noisy, and "healthy" may include early symptoms] → Run a blinded visual review of the healthy references, as in the earlier round. Remove ambiguous photos before fitting and record them in the audit.
- [All papaya development photos are Bangladeshi] → Record the coverage. Farm photos are the strongest fix.
- [Users may pick the wrong crop] → Out of scope. This is the same as for the six existing crops.
- [Encoder pretraining may overlap public photos] → Unknown and recorded. Farm photos avoid it.

## Migration Plan

- Write the heads into `mobile-test/trained-heads.json` only for crop/model pairs that pass. The build step rehashes the service-worker version so phones pick up the change.
- Rollback: remove the two heads and their options. Existing heads are byte-identical, so nothing else needs restoring.

## Open Questions

- Will the owner supply 30+ healthy and 30+ damaged farm photos of each crop, or should the team look for public collections first? This only changes where confirmation photos come from, not the gate or the tasks.
- Owner approval of "Pisang" and "Pepaya", and of the provisional gate limits.
