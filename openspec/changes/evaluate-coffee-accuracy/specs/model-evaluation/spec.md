# Spec Delta

## Purpose

Defines how the project measures and reports the leaf checker's accuracy, so the team and the farm owner get honest numbers measured on photos the settings were not tuned on.

## ADDED Requirements

### Requirement: Coffee benchmark photo set
The project SHALL provide a command that downloads a coffee benchmark of public field photos of coffee leaves with known labels, mapped to "healthy" or "damaged" and keeping the original damage type. The set MUST exclude every photo in the starter set. The photos MUST NOT be committed to the repository.

#### Scenario: Download the benchmark
- **WHEN** a team member runs the benchmark download command with internet access
- **THEN** the photos are saved in a gitignored folder with a labels file listing each photo's label, damage type and source

#### Scenario: No overlap with the starter set
- **WHEN** the benchmark labels file is compared with the starter set's sources
- **THEN** no source photo appears in both

#### Scenario: Download is repeatable
- **WHEN** the command is run again
- **THEN** the same photos are selected and photos already on disk are not downloaded again

### Requirement: Accuracy with the app's settings
The evaluation SHALL measure each benchmark photo the way the app does: the photo-quality check first, then the model with the margins the app or test page currently uses. These results MUST be labelled as the headline accuracy, since none of these photos were used to set the margins.

#### Scenario: Photo fails the quality check
- **WHEN** a benchmark photo fails the photo-quality check
- **THEN** it counts as "can't tell" and the report gives the number of such photos

#### Scenario: Settings change
- **WHEN** the margins or quality thresholds in the project configuration change and the evaluation runs again
- **THEN** the results reflect the new settings without editing the evaluation itself

### Requirement: Reported metrics
For each model, the report SHALL give, with counts: damaged leaves called healthy, healthy leaves called healthy, healthy leaves called damaged, "can't tell" by true label, how often a "healthy" answer is right and how often a "damaged" answer is right. Rates MUST include a 95% uncertainty range.

#### Scenario: Results by damage type
- **WHEN** the report is produced
- **THEN** damaged leaves are also broken down by damage type (e.g. rust, red spider mite)

#### Scenario: No answers of one kind
- **WHEN** a model never gives a "healthy" answer
- **THEN** the report says so instead of showing a rate computed from zero answers

### Requirement: Separation independent of margins
The report SHALL give, for each model, one score for how well its healthy-versus-damaged score separates the two labels regardless of margins, where 0.5 means no better than chance and 1.0 means perfect.

#### Scenario: Comparing models
- **WHEN** two models are evaluated on the same photos
- **THEN** the report shows the separation score for each next to its headline accuracy

### Requirement: Coffee-tuned margins kept apart from testing
Any margins tuned on the benchmark SHALL be tuned on one part and reported on a different part. Photos likely to show the same plant MUST stay in the same part. The tuned margins MUST be reported as information only and MUST NOT change the app's configuration.

#### Scenario: Tuned result is reported
- **WHEN** the evaluation tunes margins on the benchmark
- **THEN** the report gives the chosen margins and the results on the part not used for tuning, marked as not applied to the app

### Requirement: Browser agreement check
The project SHALL provide a way to check, on a sample of benchmark photos, that the app's code in a browser gives the same verdicts as the laptop evaluation, and the report SHALL state the share of photos where they agree.

#### Scenario: Browser and laptop disagree on some photos
- **WHEN** the browser check finds photos with different verdicts
- **THEN** the report gives the number of disagreements so readers know how far the laptop numbers carry over to phones

### Requirement: Committed results report
The evaluation SHALL write a human-readable report that is committed to the repository, stating the date, models and revisions, settings, benchmark size and source, the results, and the limitations of the benchmark.

#### Scenario: Report states its limits
- **WHEN** the report is written
- **THEN** it states that the photos are public photos of Robusta coffee from outside the farm, and that farm photos are still needed
