# Spec Delta

## Purpose

Defines how the project measures, for information only, a small classifier fitted on the models' cached image embeddings, so the team can see whether it separates healthy from damaged leaves better than the text prompts without changing the app.

## ADDED Requirements

### Requirement: Classifier on cached image embeddings
The evaluation SHALL fit a small classifier that tells healthy from damaged leaves using only each model's image embeddings of the benchmark photos. It MUST NOT change the model, its download or the app, and the fitted classifier MUST be small enough to ship as a JSON file of at most a few tens of KB.

#### Scenario: Evaluation runs with cached embeddings
- **WHEN** the coffee evaluation runs and the image embeddings are already cached
- **THEN** the classifier results are produced without loading any image model again, and the report gives the size the classifier would have as JSON

### Requirement: Scored only on photos it did not see
Every classifier result in the report SHALL come from photos whose 20-row block, and the blocks directly next to it in the same class, were not used to fit that classifier.

#### Scenario: Every reported photo is held out
- **WHEN** the classifier's result for a photo is reported
- **THEN** that photo's block and its neighbouring blocks were left out when that classifier was fitted

### Requirement: Cut-offs chosen without test photos
The classifier's "healthy" and "damaged" cut-offs, and any other setting it uses, SHALL be chosen using its training blocks only, with a rule written in the configuration before the results were seen.

#### Scenario: Cut-offs for a test fold
- **WHEN** cut-offs are chosen for the classifier that scores one group of test blocks
- **THEN** no photo from those test blocks, or from the blocks next to them, influenced the cut-offs

### Requirement: Same checks before the classifier as in the app
Photos that fail the photo-quality check, or that the model's prompts call "not a leaf", SHALL count as "can't tell" for the classifier, as they do for the prompts.

#### Scenario: Photo fails the quality check
- **WHEN** a photo fails the photo-quality check
- **THEN** the classifier's verdict for it is "can't tell"

### Requirement: Comparison on the same photos
The report SHALL show the classifier and each model's text prompts on the same photos, with the pass conditions, the paired class-stratified block bootstrap and the pass / borderline / fail judgement defined by `model-selection`, plus healthy called healthy and the AUC.

#### Scenario: Comparison table
- **WHEN** the report is produced
- **THEN** it shows, for the prompts and the classifier of each model, each pass condition's estimate, 95% range and result, healthy called healthy and the AUC, all from the same resamples

#### Scenario: AUC gain
- **WHEN** the classifier and the same model's prompts are compared
- **THEN** the report gives the AUC difference (classifier minus prompts) with its 95% range from the same resamples

### Requirement: Starter-photo neighbours left out
The comparison SHALL leave out, for every method, each photo in a 20-row block that contains a starter photo, because the starter photos helped tune the prompt margins. The report SHALL state how many photos this removes and that the other sections still include them.

#### Scenario: Overlap stated
- **WHEN** the report is produced
- **THEN** it gives the number of starter blocks and photos left out of the comparison, and says the other sections include them

### Requirement: Baseline without fitting
The report SHALL show a baseline on the same embeddings, folds and cut-off rule that involves no fitting beyond averaging the training photos of each label, so readers can see what the fitted classifier adds.

#### Scenario: Baseline shown next to the classifier
- **WHEN** the report is produced
- **THEN** the baseline's AUC and pass-condition results appear next to the classifier's

### Requirement: Farm-check rule fixed in advance
The report SHALL say the classifier is worth re-checking on farm photos only when it meets the pass conditions and the lower end of the 95% range of its AUC gain over the same model's prompts is above 0. The rule MUST be kept in configuration.

#### Scenario: Rule met
- **WHEN** both parts of the rule hold
- **THEN** the report says the classifier is worth re-checking on farm photos, and says it is not ready for the app

#### Scenario: Rule not met
- **WHEN** either part does not hold
- **THEN** the report names the part that does not hold

### Requirement: Information only, with the caveat first
The classifier section SHALL be marked information only and SHALL state, before any numbers, that the classifier learned from public Ecuadorian Robusta photos, may have learned backgrounds or the camera rather than leaves, that a split within the benchmark can't detect this, and that it must be re-checked on farm photos before it could go into the app. The result MUST NOT change the app or its configuration.

#### Scenario: Caveat precedes results
- **WHEN** the report is produced
- **THEN** the caveat appears in the classifier section above its first table

#### Scenario: App unchanged
- **WHEN** the evaluation runs and the app is rebuilt
- **THEN** the app's files and its configuration are unchanged
