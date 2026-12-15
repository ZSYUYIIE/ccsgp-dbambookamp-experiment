# General leaf condition study

[Comparison tables](general-other-plants.md) · [Predictions CSV](general-other-plants.csv)

## Decision

SigLIP is the stronger experimental Other plants model on this sample. Keep the six existing crop options. The new general models are local candidates and have not been added to GitHub Pages. The original deployed MobileNetV2 and SigLIP bundles, camera UI, app manifests and worker files are preserved in results/general-backup. SHA256.json records the original bytes. The new candidates add one other head and retain every existing crop head and the separate leaf classifier exactly.

The SigLIP head adds 14,928 bytes of JSON and MobileNetV2 adds 24,913 bytes. The existing encoders can be reused. This does not require a new image encoder or a species-recognition model.

## Fitting

We reuse the fixed 6,975-photo, six-crop [multiple-source manifest](multi-source-method.md). Encoders stay frozen. We fit one L2 logistic condition classifier to pooled visual features across chili, coffee, tomato, mango, guava and citrus. Each crop/condition cell has equal total loss weight, with equal source weight within each cell. Standardisation uses training rows only.

Original test rows are reserved. Other rows use a deterministic source-block hash assigning 60% to fitting, 20% to validation and 20% to testing. Some sources have small or imbalanced samples and plant identities are unavailable. Validation chooses an L2 penalty from 0.1 and 1 and a temperature from 1, 2 and 4, using the same crop and class weighting. Those choices are fixed before reading the new-species scores. No additional calibration is fitted using the excluded species.

A second experiment fits six variants, each excluding one entire crop from both fitting and validation. These are compared with the current conservative crop-specific head, which has already trained on that crop and therefore has an information advantage. The final general candidate trains on all six crops. Its reserved-block comparison has the same photos for the current crop-specific and general heads. The current crop-specific models may have previously seen some rows reserved under this newer partition, so these comparisons remain descriptive.

## New-species evaluation

The final general condition model sees none of the eight test species during fitting or hyperparameter selection. The 555-photo sample includes 275 healthy and 280 damaged examples. A cap of 35 per class is applied using a fixed hash of source row numbers. Only 30 healthy potatoes are present in the metadata sample.

Seven species come from [PlantVillage](https://huggingface.co/datasets/GVJahnavi/PlantVillage_dataset) and beans from [the Makerere bean collection](https://huggingface.co/datasets/AI-Lab-Makerere/beans). Species are apple, cherry, corn, grape, peach, potato, strawberry and bean. Bell pepper is excluded because it can be the same species as chili. PlantVillage tomato is present in the six-crop training collection, so PlantVillage test species do not represent an entirely new photographic domain. Beans provide a different field collection, with both disease and healthy labels. Some bean images were previously used to evaluate the separate leaf detector, but no bean condition labels fitted the general condition head.

Images are byte-checked against training photos and screened by grayscale difference hashes and mean thumbnail pixel error. No duplicates or similar matches were flagged among the retained test images and training sample. This screen can miss edited copies and repeated plants. Labels are inherited from the source and have not been independently reviewed by an agronomist. Metadata URLs required refresh because the cached signed links had expired. Unavailable cassava collections were excluded from the plan before evaluation.

The image encoders were pretrained on other large datasets. We cannot establish that these species or images were absent from encoder pretraining. Exclusion here means absence from our condition-classifier training. This is a study of transfer across selected species, not evidence for performance on any plant.

## Results and limits

Both models rank many new-species examples well, with SigLIP performing better overall. MobileNetV2 gives 176 of 275 healthy leaves less than 50% healthy. SigLIP does that for 7, but gives 8 of 280 damaged leaves at least 80% healthy. Four of those are apple leaves and four are cherry leaves. AUC measures ranking and cannot establish reliable probability calibration.

We inspected all eight high-healthy errors and seven false-damaged examples in a labelled contact sheet. The former include small apple lesions and subtle cherry surface changes. Some leaves labelled healthy also have visible marks. We retained the publisher's labels and did not remove or relabel examples based on scores or this review. The review neither confirms diagnoses nor establishes annotation correctness.

The 95% interval in the report comes from 2,000 paired resamples of row blocks within species. It describes uncertainty for this sample. It excludes uncertainty about labels, encoder pretraining, unrepresented species and new farms. The majority-class baseline on the sampled near-balanced test is about 50%. The constant 50% probability baseline has Brier 0.25 and AUC 0.5. There is no existing general model in the deployed app.

Leaf rejection is reported separately. General condition metrics use all photos regardless of the leaf classifier or image-quality check, so they isolate the condition model. They are not end-to-end app accuracy. The scores have not been calibrated using the eight excluded species. Physical phone and local plantation validation remain outstanding.

## Reproduction

Raw photos remain in ignored results/general/photos. Human-readable copies and labelled previews are in data/organized/Other plants study. The exact sample manifest is eval/general-other-plants-sample.json.

Use the existing frozen encoders and earlier feature caches.

```sh
node eval/general-train.mjs
node eval/round-features.mjs v2,sig results/general/outside-clean.json
node eval/general-evaluate.mjs
node eval/general-errors.mjs
node eval/general-library.mjs
```

general-data.mjs draws the new sample, and general-screen.mjs checks similarities. Drawing a new sample can depend on data availability. The general export scorer is verified against the same JavaScript function used by the app. Every earlier crop head and leaf head must match exactly before evaluation completes.

