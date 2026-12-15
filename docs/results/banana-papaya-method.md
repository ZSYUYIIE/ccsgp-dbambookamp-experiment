# Banana and papaya diversity round: method and decision

[Results for every crop](banana-papaya.md) · [Per-image predictions](banana-papaya.csv) · [Saved model packages and backups](../../lab/banana-papaya/README.md) · [Sample manifest](../../eval/bp-study-manifest.json)

## Decision

Keep the published version and earlier expanded versions available. Save the new models as experiments. Neither candidate meets the requested combination of broader banana/papaya improvement and no regressions elsewhere.

Both candidates improve banana and papaya probability error on the earlier 365-photo Bintan-crop batch. SigLIP Brier decreases from 0.133 to 0.124 for banana and 0.150 to 0.124 for papaya. MobileNetV2 decreases from 0.150 to 0.137 and 0.125 to 0.122. These comparisons use the earlier expanded parents: softened SigLIP and raw MobileNetV2. The result tables also retain the earlier deployed/offline baselines.

On the other six Bintan crop categories, SigLIP improves chili, mango, cassava and pineapple, is nearly unchanged but slightly worse on guava, and worsens cucumber from 0.049 to 0.054. MobileNetV2 improves chili, guava and cassava, but worsens cucumber from 0.070 to 0.080, mango from 0.037 to 0.038 and pineapple from 0.086 to 0.088. All six named crop classifiers are unchanged; these differences concern the general Other plants head.

Fresh collections reveal the limitation. SigLIP banana Brier changes from 0.176 to 0.177 and papaya from 0.132 to 0.138, with resampling intervals spanning zero. It gives fewer damaged leaves a healthy majority, but misses more healthy leaves. MobileNetV2 banana changes from 0.141 to 0.144; papaya improves from 0.370 to 0.322 but still places 62/78 source-labelled healthy leaves below 50% healthy. Its papaya damaged leaves receiving at least 50% healthy increase from 8/77 to 14/77. The average-score improvement does not resolve the condition-specific failure.

Additional regression checks retain the former sugarcane, betel, groundnut and taro test. SigLIP worsens probability error on all four in this round; MobileNetV2 improves sugarcane and groundnut and worsens betel and taro. Thus validation protection did not guarantee transfer protection. The new models are not deployed or selected as universal replacements.

## Data and public sources

The new draw contains 1,040 images. Blinded visual review omits 23 ambiguous healthy references and exact/similarity screening removes 41 more records. The retained 976 images comprise 499 additional fitting photos, 162 validation photos and 315 fresh final photos. Training also reuses 154 prior banana/papaya fitting photos and 4,296 prior fitting photos from other crops. Validation adds the prior 1,260 development validation photos, for 1,422 in total. Fitting never uses the 365 Bintan regression photos, the 315 fresh final photos or the prior four-species final test.

| Collection | Use | Provenance and limits |
|---|---|---|
| [BananaLSD](https://data.mendeley.com/datasets/9tb7k297ff/1), [AgML raw mirror](https://huggingface.co/datasets/Project-AgML/BananaLSD_leaf_disease_classification) | Additional banana fitting/validation | Smartphone leaf images from Gazipur, Bangladesh. Raw configuration only; not the augmented version. Images are standardized to 224 pixels, so this collection does not test phone photo-quality acceptance. |
| [Tanzania banana collection](https://doi.org/10.7910/DVN/LQUWXW), [AgML mirror](https://huggingface.co/datasets/Project-AgML/banana_disease_classification_tanzania) | Additional banana fitting/validation | Northern/southern Tanzanian field collection with healthy, black sigatoka and fusarium wilt labels. This is the 16,092-image collection, not the later 11,767-image seasonal extension. |
| [BDPapayaLeaf](https://data.mendeley.com/datasets/p997fvf526/2), [AgML detection mirror](https://huggingface.co/datasets/Project-AgML/papaya_leaf_disease_detection) | Additional papaya fitting/validation | Separate Changao/Ashulia, Bangladesh collection. Retain whole frames only when all annotated objects agree on the healthy/damaged condition and match the frame label. Do not interpret detection boxes as independent photos. |
| [BLADE](https://data.mendeley.com/datasets/w7ytz3twjv/2), [author's Kaggle mirror](https://www.kaggle.com/datasets/raajshekhar/blade-banana-leaf-agricultural-disease-evaluation) | Fresh banana final test, 160 images | Indian field-photo patches from Uttar Pradesh/Bihar; healthy, Cordana, Pestalotiopsis and Sigatoka. All patches from this source stay outside training and validation. |
| [Agri-Vision4](https://www.kaggle.com/datasets/atkiyamaisha/multi-crop-leaf-disease-dataset) | Fresh papaya final test, 155 images | Only the Orginal_Dataset/papaya_main_dataset branch is eligible. Omit the augmented branch and all other crops. These release images include removed backgrounds and processing, despite their original-folder designation; they are not unprocessed phone scenes. |

The earlier papaya fitting collection remains the 1,400-image Bangladeshi orchard source used in the previous study. This round adds one independent papaya fitting collection and two banana fitting collections. It does not establish broad geographical coverage for papaya, whose sampled collections are all Bangladeshi.

The planned Al Banna raw papaya archive could not be retrieved from its public download endpoint. That source was omitted before feature extraction/fitting or new-photo predictions; no augmented copy was silently substituted. BLADE and Agri-Vision4 were accessed through their public Kaggle releases. ZIP range reads download selected originals and preserve file identifiers and image hashes. The fixed protocol and availability amendments are saved beside the models.

## Visual review and separation

Review covers 237 distinct photo hashes: class-stratified contact sheets from all five collections plus all 120 drawn BDPapaya healthy references. Twenty-three healthy-labelled references with visibly yellow/brown tissue or ambiguous condition are omitted before fitting. Original labels remain in the audit and are not replaced with guessed diagnoses. Natural papaya leaf lobes are not treated as damage. Review checks tissue and obvious reference ambiguity; it does not certify pathogen identities or absence of disease. Retained condition labels are inherited from their sources.

The similarity check compares incoming images with all 8,690 previous expanded-study photos, the 365 Bintan regression photos and already accepted new photos. Byte-identical files are rejected. A 9 by 8 grayscale difference hash flags images with at most six differing bits and mean thumbnail difference below 14. Fresh final images take priority over incoming fitting images when they match each other. The heuristic can miss rotations, augmentations and repeated plants, or exclude distinct but similar leaves. Encoder pretraining overlap is unknown.

New training-source rows are grouped in blocks of 20. A deterministic hash chooses approximately 20% of blocks within each original source label for validation; the union of chosen blocks is kept whole across class boundaries. This stratification was fixed before fitting after an initial split had no BananaLSD healthy validation examples. Plant IDs are not available, so row grouping reduces but does not eliminate repeated-plant leakage.

Both final collections remain wholly excluded from condition fitting and model selection. Candidate packages are hashed and locked before final scoring. The earlier Bintan set is already known from the preceding study and serves as a regression check, not a newly untouched test. Its banana/papaya sources also overlap development collections.

## Model fitting and protection of other crops

Image encoders and preprocessing remain frozen. The parent is the earlier expanded softened SigLIP or expanded raw MobileNetV2 model. A regularised logistic residual adds a small correction to the parent's logits. Banana/papaya fitting rows use source condition labels. Other-crop fitting rows use their frozen parent's probability as a preservation target. This encourages the new head to keep prior behaviour away from the target crops; it cannot guarantee identical outputs on unseen inputs.

Training cells give equal mass to crop, condition and source. The fixed grid compares L2 penalties 0.1/1, other-crop replay mass 2/8 and residual temperature 1/2: eight candidates per encoder. Validation Brier balances condition and source within a crop. A qualifying candidate must improve both banana and papaya validation Brier and keep every non-target validation crop within +0.01 Brier of its parent. The best mean target improvement among qualifiers is selected. This tolerance is a development rule, not a claim of zero degradation.

MobileNetV2 chooses penalty 0.1, replay mass 8 and residual temperature 2; two candidates qualify. SigLIP chooses 0.1, replay mass 2 and temperature 2; six qualify. Validation alone selects these packages. Neither fresh-final nor Bintan results are used to fit, calibrate, rank or choose another candidate afterward.

The residual folds algebraically into one condition head. Candidate JSON packages are 120,535 bytes for SigLIP and 203,596 for MobileNetV2, effectively unchanged from their parents. Image encoder downloads remain unchanged. The independent leaf detector and all six named crop heads are checked for exact equality. This round does not add automatic species routing or app crop options.

## Evaluation and verification

The same two selected packages score all 365 Bintan photos, 315 fresh photos and 287 prior excluded-species photos: 967 evaluation images per encoder. All versions use identical files and preprocessing within each encoder. Tables retain the old baseline, expanded parent and new candidate. Brier is mean squared healthy-probability error; lower is better. AUC is saved in report.json. Counts at 50% and 80% healthy are diagnostic summaries only; the app continues to display probabilities.

The 95% paired bootstrap intervals resample heuristic blocks 1,200 times. Banana BLADE patches share the original photo stem within class; papaya uses source filename-order blocks of ten, and earlier cohorts retain their existing blocks. These intervals omit label uncertainty, related plants, source selection and new-farm uncertainty. Small changes and intervals spanning zero should not be presented as established improvement or equivalence.

These are classifier tests before browser image-quality gates. They do not measure end-to-end success, inference speed, battery use or accuracy on a physical phone in Bintan. The final papaya background processing is a material domain difference. The MobileNetV2 papaya failure shows why source transfer needs independent testing.

Residual-fitting checks establish agreement with the previous fitting function when offsets are zero, zero residual at the frozen parent's own soft targets, and rejection of invalid offsets. All 976 retained images per model pass finite/complementary probability checks and agree between the app scorer and direct folded-logit calculation. All nine preserved model packages and the 13 app/baseline backup digests remain unchanged.

Local photos are organized under data/organized/Banana and papaya diversity study with plant, split and condition folders. Its index also compares all eight Bintan crops and fresh-source photos side by side, displaying current, parent and new probabilities for both models. Source photos have not been published by this work.

## Continuing from this result

The limiting problem is transfer across photo collections, rather than an absence of training-set accuracy. Before promoting another general model, add genuinely independent field sources with clear healthy/damaged definitions, retain more than one untouched confirmation collection per target crop, and extend preservation validation to crops such as taro and cucumber that regressed here. Keep the present final collections as known regression evidence if any future architecture or source selection is informed by these results. Reusing them does not create a fresh confirmation test.
