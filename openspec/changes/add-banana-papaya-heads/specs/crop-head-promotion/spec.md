# Spec Delta

## Purpose

Defines how a new crop condition head is fitted, selected and confirmed on photos it has never seen before it may appear in the app, so that gains measured on development photos aren't mistaken for gains on outside photos.

## ADDED Requirements

### Requirement: Rules are fixed before confirmation scoring
The gate limits, the diagnostic decision rule and the selected head settings SHALL be committed to a config file and hashed before any confirmation photo is scored. Nothing SHALL be refitted, recalibrated or reselected after confirmation scores are seen.

#### Scenario: Scoring a locked candidate
- **WHEN** the confirmation report runs
- **THEN** it checks the locked hashes of the config and of each candidate head, and stops if any differ

#### Scenario: Result is disappointing
- **WHEN** a head fails the gate
- **THEN** it is reported as failed; it is not refitted against the confirmation photos

### Requirement: Settings are chosen on held-out sources
For each crop and model, the head's settings SHALL be chosen by leave-one-source-out validation over the development sources. The chosen settings SHALL have the lowest worst-source Brier score.

#### Scenario: Banana with four development sources
- **WHEN** banana has four development sources
- **THEN** each candidate setting is fitted four times, each time scored on the one source left out, and the setting with the lowest maximum held-out Brier is chosen

#### Scenario: Only one source for a crop
- **WHEN** a crop has fewer than two development sources
- **THEN** that crop's head is not eligible for promotion

### Requirement: Confirmation photos are untouched
Each crop SHALL have at least one confirmation collection that no fit, calibration, selection, diagnostic or earlier study has used. It SHALL have natural backgrounds and at least 30 healthy and 30 damaged leaves. Collections used in earlier rounds SHALL count only as development or regression data.

#### Scenario: Reusing an earlier final set
- **WHEN** BLADE, Agri-Vision4 or the Bintan banana/papaya photos are available
- **THEN** they are used only as development sources, never as confirmation

#### Scenario: No untouched collection found
- **WHEN** no qualifying confirmation collection exists for a crop
- **THEN** that crop is not promoted, and the report says confirmation is missing

### Requirement: Promotion gate
A crop head SHALL pass for a model only if, on its confirmation photos: the AUC's 95% lower bound is at least 0.80; the upper bound of its paired Brier difference against the Other plants head is below 0; and at most 5% of damaged leaves get 80% healthy or more. The limits are provisional.

#### Scenario: Better than Other plants and well separated
- **WHEN** the papaya SigLIP head has AUC 0.91 (0.86–0.95), Brier difference −0.04 (−0.07 to −0.01) and 2% of damaged leaves at 80% healthy or more
- **THEN** it passes for SigLIP

#### Scenario: Uncertain Brier improvement
- **WHEN** the Brier difference range includes 0
- **THEN** the head fails for that model

### Requirement: Ranges respect related photos
All 95% ranges SHALL come from a paired, class-stratified block bootstrap. Blocks SHALL group photos that are likely from the same plant or original photo, using the same seed for every model.

#### Scenario: Patches from one photo
- **WHEN** a confirmation collection contains several patches cut from one original photo
- **THEN** those patches are resampled together as one block

### Requirement: Background diagnostic runs before fitting
Before fitting, the MobileNetV2 and SigLIP papaya and banana scores on the earlier fresh collections SHALL be compared across three versions of each photo: original, natural-background composites and leaf crops. The decision rule SHALL be fixed in advance. The diagnostic SHALL NOT be used to train or select heads.

#### Scenario: Backgrounds explain the failure
- **WHEN** MobileNetV2 papaya AUC on natural-background composites is at least 0.75 while the original is below 0.60
- **THEN** the report records the background as the main cause, and the leaf-crop question is raised as a separate change for all crops

#### Scenario: Backgrounds don't explain it
- **WHEN** AUC stays below 0.75 for every variant
- **THEN** the report records that MobileNetV2 features don't separate papaya condition on that collection
