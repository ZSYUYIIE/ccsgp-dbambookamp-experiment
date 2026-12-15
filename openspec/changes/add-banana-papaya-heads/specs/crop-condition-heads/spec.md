# Spec Delta

## Purpose

Defines which crops the leaf checker offers in each check mode and how a chosen crop is scored. Adding a crop must never change how any existing crop is scored.

## ADDED Requirements

### Requirement: Banana and papaya are offered only where they passed
The leaf-check page SHALL offer Banana (Pisang) and Papaya (Pepaya) in a check mode only when that crop's head for that mode's image model passed the promotion gate. A crop that fails in both modes SHALL NOT be offered.

#### Scenario: Passes in Detailed check only
- **WHEN** the papaya head passes with SigLIP but fails with MobileNetV2
- **THEN** choosing Papaya selects Detailed check and disables Quick check, as Other plants does

#### Scenario: Fails with both models
- **WHEN** the banana head fails the gate with both models
- **THEN** the page shows no Banana option, and the result is recorded in the decision log

### Requirement: A named crop is scored by its own head
When the user picks Banana or Papaya, the checker SHALL score the photo with that crop's own condition head and SHALL NOT use the Other plants head.

#### Scenario: Banana photo
- **WHEN** the user picks Banana and checks a photo in a mode where Banana is offered
- **THEN** the healthy probability comes from the banana head for that mode's model

### Requirement: Existing crops are unchanged
Adding a crop SHALL leave the image encoders, preprocessing, leaf head, six existing named crop heads and the Other plants head byte-identical to the versions before the change.

#### Scenario: Hash check after adding heads
- **WHEN** the new heads are written into the model package
- **THEN** the SHA-256 of every pre-existing head and of the encoder settings equals its value before the change, and the build fails otherwise

#### Scenario: Same verdict for an existing crop
- **WHEN** a photo is checked as Coffee, Chili or Other plants before and after the change
- **THEN** the healthy probability shown is identical

### Requirement: Crop labels use approved wording
New crop labels SHALL use prewritten Indonesian text that the owner has approved. The model SHALL NOT generate the text.

#### Scenario: Label not yet approved
- **WHEN** the owner has not yet approved "Pisang" or "Pepaya"
- **THEN** the label is marked provisional in the open-questions table and the page uses the prewritten text
