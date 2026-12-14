# Spec Delta

## ADDED Requirements

### Requirement: Browser check kept in the repository
The browser agreement result SHALL be stored in a committed file, so the report regenerated on any checkout still contains the "Browser check" section with the same numbers, even where the browser check was never run.

#### Scenario: Report regenerated on a fresh clone
- **WHEN** the repository is cloned to a machine without the local results folder, the benchmark photos are added and the coffee evaluation runs
- **THEN** the report contains the "Browser check" section with the same agreement numbers as the committed report

#### Scenario: Browser check run again
- **WHEN** a team member runs the browser comparison on a new test-page export
- **THEN** the committed agreement file is updated for that model and the other model's entry is kept
