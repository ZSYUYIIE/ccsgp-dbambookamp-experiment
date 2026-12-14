# Spec Delta

## Purpose

Defines how the project decides whether the leaf checker is good enough to release and which model it ships, using written pass conditions and a fixed rule for switching models instead of judgement by eye.

## ADDED Requirements

### Requirement: Written pass conditions
The project SHALL keep its pass conditions in configuration, outside the app: damaged leaves called healthy at most 5%, "can't tell" at most 40% of all photos, and healthy leaves called damaged at most 20%. The conditions MUST be marked provisional until the farm owner confirms them, and changing them MUST NOT change the app.

#### Scenario: Owner changes a limit
- **WHEN** a limit in the configuration is changed and the evaluation runs again
- **THEN** the report uses the new limit, and the app's files are unchanged

#### Scenario: Provisional status is shown
- **WHEN** the conditions have not been confirmed by the owner
- **THEN** the report says they are provisional

### Requirement: Healthy-called-healthy is reported, not gated
The evaluation SHALL keep reporting how often healthy leaves are called healthy, but MUST NOT use it as a pass condition, because the tool is used as a "possible damage" flag.

#### Scenario: A model rarely says healthy
- **WHEN** a model calls almost no healthy leaves healthy but meets the three pass conditions
- **THEN** the report shows it as passing, and shows the healthy-called-healthy rate next to the result

### Requirement: Pass, borderline or fail per condition
For each model and each pass condition, the evaluation SHALL report one of: pass (the estimate and the worse end of its 95% range both meet the limit), borderline (the estimate meets the limit but the worse end does not), or fail (the estimate does not meet the limit).

#### Scenario: Estimate just under the limit
- **WHEN** a rate's estimate meets its limit but the upper end of its 95% range is above it
- **THEN** the condition is reported as borderline, not pass

#### Scenario: Overall result
- **WHEN** every condition of a model is pass or borderline
- **THEN** the model is reported as meeting the pass conditions, with the borderline ones named

### Requirement: Uncertainty that respects repeated plants
The 95% ranges used for pass conditions and model comparison SHALL come from resampling groups of neighbouring photos, which likely show the same plant, rather than single photos. The resampling MUST be repeatable: the same settings give the same ranges.

#### Scenario: Re-running gives the same ranges
- **WHEN** the evaluation runs twice with the same photos and settings
- **THEN** the reported ranges are identical

#### Scenario: Both models resampled together
- **WHEN** the two models are compared
- **THEN** each resample uses the same photos for both models

### Requirement: Rule for switching to SigLIP
The evaluation SHALL recommend switching the app from CLIP to SigLIP only when all of these hold: the lower end of the 95% range of SigLIP's AUC minus CLIP's AUC is above 0; SigLIP meets the pass conditions at its configured margins; and SigLIP's median time per check on a low-end staff phone is at most 3 seconds.

#### Scenario: Phone timing not measured yet
- **WHEN** no phone timing has been recorded and the other two checks hold
- **THEN** the report gives the result of the other two checks and says the recommendation is pending phone timing

#### Scenario: SigLIP fails a pass condition
- **WHEN** the AUC difference is clearly above zero but SigLIP fails a pass condition at its configured margins
- **THEN** the report recommends keeping CLIP and names the failed condition, whether or not phone timing has been recorded

#### Scenario: AUC difference not clearly above zero
- **WHEN** the 95% range of the AUC difference includes 0
- **THEN** the report recommends keeping CLIP and says SigLIP is not clearly better at separating leaves

#### Scenario: Recommendation does not change the app
- **WHEN** the rule recommends switching
- **THEN** the app's configuration is unchanged; switching is a separate change that the team makes on purpose

### Requirement: Decision section in the report
The committed coffee report SHALL include a section with each model's pass-condition results, the AUC difference with its 95% range, the phone timing used (or that it is missing) and the switch recommendation.

#### Scenario: Report regenerated
- **WHEN** the coffee evaluation runs
- **THEN** the decision section is regenerated from the current configuration and data, with no hand edits needed
