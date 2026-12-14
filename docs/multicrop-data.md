# Public data experiment

The candidate uses frozen CLIP image features and a separate logistic classifier for each plant. It is evaluated separately from the deployed checker.

## Sources

- Coffee uses the 1,544-image RoCoLe benchmark already downloaded for this project. Parraga-Alava et al. (2019), [RoCoLe v2](https://doi.org/10.17632/c5yvn32dzg.2), CC BY 4.0. Robusta coffee, Ecuador.
- Tomato uses the tomato folders in [PlantDoc](https://github.com/pratikkayal/PlantDoc-Dataset), Singh et al. (2020), repository licence CC BY 4.0. The source train and test assignments are retained. Images include web photographs with uncertain third-party rights. They remain local and are not published.
- Chili uses the raw subset of [Project-AgML/COLD_chili_leaf_disease_classification](https://huggingface.co/datasets/Project-AgML/COLD_chili_leaf_disease_classification). The card identifies 532 original images and cites Aishwarya M P and Padmanabha Reddy, [chilli dataset v2](https://doi.org/10.17632/tf9dtfz9m6.2), CC BY 4.0. The raw images are resized to 256 pixels. Augmented copies are excluded. Healthy maps to healthy. Cercospora, mites and thrips, nutritional damage and powdery mildew map to stressed.

The earlier starter set used bell pepper as a chili proxy. That proxy is excluded from this experiment.

## Reproduction

Run these commands from the repository.

```sh
npm install
npm run fetch-coffee
node eval/fetch-multicrop.mjs
node eval/train-multicrop.mjs
```

The downloader reuses the local coffee benchmark, downloads tomato and chili originals, hashes the files, and removes exact duplicates within each species. Downloads remain in gitignored data/multicrop. Labels are inherited from the public sources and have not been independently reviewed.

Training uses source blocks to separate nearby filenames, plus PlantDoc's official test split. Plant identities are unavailable. Near duplicates may still span splits, so these are exploratory results. Validation selects regularisation and score temperature. Test photos are excluded from those choices.

Compare per-species AUC, Brier score and log loss against the current CLIP prompt baseline. The classifier scores healthy versus damaged leaves. It does not learn a not-a-leaf class. The existing rejection step remains separate.

The live app must only receive a candidate after reviewing all three species, phone performance, browser agreement and score behaviour on unrelated photos. No candidate is deployed by these scripts.

The logistic fitting implementation comes from the existing evaluate-trained-layer experiment on the repository's openspec-trained-layer branch. This experiment reuses that fitting code for all three plants.

