# Confirmation candidates: banana and papaya (task 4.1, search only)

OpenSpec change `add-banana-papaya-heads`. Searched 15 Dec 2026. **Nothing was scored**: no candidate photo went through MobileNetV2, SigLIP or any head. Photos were downloaded only to compute screening thumbnails and to look at backgrounds. They stay in `data/bp2-confirm/` (gitignored, D-12); the per-photo provenance and screen result are in the local `data/bp2-confirm/manifest.json`. Counts are in `lab/bp2/confirmation-screen.json`.

**Farm photos are still the preferred confirmation source.** Only the owner can supply them: staff photograph banana and papaya leaves on the farm, and the supervisor labels each one healthy or damaged (≥ 30 of each per crop).

## Requirements (spec `crop-head-promotion`)

- Never used in any fit, calibration, selection, diagnostic or earlier study here.
- Natural backgrounds.
- At least 30 healthy and 30 damaged leaves.
- For papaya, prefer sources outside Bangladesh (all papaya development sources are Bangladeshi).

## Similarity screen

`node eval/bp2-screen.mjs` compares each candidate photo with the 10,031 earlier photos in `lab/bp2/known-thumbs.json` (every photo of earlier rounds, all crops). Thresholds are those of `eval/bp-screen.mjs`: equal SHA-256, or a 9×8 dHash within 6 of 64 bits **and** a mean thumbnail difference below 14 grey levels. One addition: a photo that is not matched as it is gets compared again rotated 90°/180°/270° and mirrored, because the Rajasthan papaya sets turned out to contain rotated copies of BDPapayaLeaf. Accepted photos join the known set, so duplicates inside and across candidates are also removed.

`known-thumbs.json` holds only the photos actually used here, not the whole source collections (for example, 213 of BDPapayaLeaf's photos). A handful of matches therefore suggests that a candidate contains a large part of an earlier collection.

## Result

| Crop | Collection | Verdict | Healthy / damaged after screen |
|---|---|---|---|
| Banana | Banana_Leaf_Disease_Dataset_Bangladesh (Mendeley `wfzpdmc5vx`) | **Qualifies** | 107 / 314 |
| Banana | Multi-Crop Disease Dataset, Tamil Nadu (Mendeley `6243z8r6t6`) | Rejected: contains earlier photos | (sample) 100 / 186 |
| Banana | Banana Disease Recognition (Kaggle `sujaykapadnis`, HF mirror `as-cle-bert/banana-disease-classification`) | Rejected: augmented images | 110 / 660 |
| Banana | Images of Nutrient Deficient Banana Plant Leaves (Mendeley `7vpdrbdkd4`, HF `Project-AgML/banana_leaf_nutrient_classification`) | Rejected: black backgrounds | (sample) 198 / 199 |
| Papaya | PSMCMD (Mendeley `5555cvmmgb`); the same photos are in Chilli-Papaya MCMD (`z8mhg4hfpc`) | Rejected: contains BDPapayaLeaf | – |
| Papaya | TriCrop-Field (Mendeley `m4m6j2tjfj`) | Rejected: contains BDPapayaLeaf | – |
| Papaya | Combined Bottle Gourd, Zucchini and Papaya (Mendeley `c34t55y9gj`) | Rejected: contains Agri-Vision4; only 23 healthy left | 23 / 349 |
| Papaya | Papaya Leaf Disease Classification Bd (HF `Project-AgML/papaya_leaf_disease_classification_bd`) | Rejected: contains BDPapayaLeaf | (sample) 245 / 518 |

**Banana: one qualifying collection. Papaya: confirmation is missing.** No public papaya collection was found that is free of earlier development photos, inside or outside Bangladesh. Papaya can't be promoted until the owner supplies farm photos or an untouched collection turns up.

## Candidates

### Banana: Banana_Leaf_Disease_Dataset_Bangladesh (qualifies)

- **Where:** [Mendeley Data `wfzpdmc5vx` v1](https://data.mendeley.com/datasets/wfzpdmc5vx/1), published 27 Dec 2024. Licence: CC BY 4.0.
- **Provenance:** 424 photos of banana leaves taken in Noakhali, Rangamati and Bandarban (Chittagong), Bangladesh. They were shot with a Xiaomi M2006C3MG phone in natural light and resized by the authors to 320×427.
- **Labels (source):** `fresh` (healthy), Cordana, Sigatoka, Pestalotiopsis. Mapping: fresh → healthy; the three diseases → damaged.
- **Backgrounds:** phone photos in the field. Leaves are shown against plants, soil, trunks, sky or walls, and some are close-ups. There are no cut-outs or black backgrounds (checked on two contact sheets of 24 photos each). At least one photo carries a burnt-in text label ("Cordana leaf spot").
- **Screen:** all 424 screened. None matches an earlier photo, as it is or rotated. 3 are duplicates inside the collection (2 Cordana, 1 Sigatoka). That leaves 107 healthy and 314 damaged (98 Cordana, 99 Sigatoka, 117 Pestalotiopsis).
- **Caveats:**
  - The classes are the same as BananaLSD's (a development source, also from Bangladesh). However, 0 of 424 photos match the 208 BananaLSD photos in the earlier rounds. By comparison, the papaya sets below that contain earlier photos matched at 2–11% of their screened photos.
  - The healthy reference has not had a visual review yet.
  - Blocks (same plant or original photo) are not defined; that is task 4.2.

### Banana: Multi-Crop Disease Dataset, Tamil Nadu (rejected)

- **Where:** [Mendeley Data `6243z8r6t6` v1](https://data.mendeley.com/datasets/6243z8r6t6/1). Licence: CC BY 4.0.
- **Provenance:** described as 23,000 photos from Chengalpattu, Kanchipuram and Krishnagiri, Tamil Nadu, India. It is a Roboflow export with YOLO boxes at 640×640 and 30 classes, 9 of them banana (`banana_healthy`, `banana_cordana`, `banana_sigatoka`, `banana_pestalotiopsis`, `banana_yb_sigatoka`, `banana_panama`, `banana_moko`, `banana_bract_mosaic_virus`, `banana_insectpest`).
- **Screen:**
  - Method: label files were read to find single-class banana photos. A deterministic sample was screened: 146 healthy, 150 damaged from the non-BananaLSD classes, and 60 from the BananaLSD-named classes.
  - Matches with earlier photos: 16 BananaLSD and 1 Tanzania as they are; 10 BananaLSD, 5 BLADE, 2 Tanzania and 1 rice rotated or mirrored.
  - 35 are duplicates inside the collection.
- **Verdict:** it contains copies of three banana development sources, so it isn't untouched.

### Banana: Banana Disease Recognition Dataset (rejected)

- **Where:** Kaggle `sujaykapadnis/banana-disease-recognition-dataset`, mirrored on [Hugging Face `as-cle-bert/banana-disease-classification`](https://huggingface.co/datasets/as-cle-bert/banana-disease-classification). Licence: CC BY 4.0 (mirror). The original collector and location are not stated.
- **Labels:** healthy leaf, black Sigatoka, yellow Sigatoka, bract mosaic virus, insect pest, Moko, Panama; 111 per class.
- **Screen:** 777 screened, no earlier matches, 7 duplicates inside the collection.
- **Verdict:** rejected. Many images are augmented: they are shifted or zoomed with smeared edge-fill borders. Provenance is unknown.

### Banana: Images of Nutrient Deficient Banana Plant Leaves (rejected)

- **Where:** [Mendeley Data `7vpdrbdkd4` v2](https://data.mendeley.com/datasets/7vpdrbdkd4/2) (Sunitha et al., *Data in Brief* 48, 2023) and [HF `Project-AgML/banana_leaf_nutrient_classification`](https://huggingface.co/datasets/Project-AgML/banana_leaf_nutrient_classification). Licence: CC BY 4.0.
- **Labels:** healthy plus 8 nutrient deficiencies. These are deficiencies, not diseases.
- **Screen:** sample of 200 healthy and 200 sulphur-deficient photos; 1 matches Tanzania.
- **Verdict:** rejected. The leaves are cut out on black, the same problem as Agri-Vision4 papaya.

### Papaya: PSMCMD, Chilli-Papaya MCMD and TriCrop-Field (rejected)

- **Where:** [Mendeley `5555cvmmgb` v7](https://data.mendeley.com/datasets/5555cvmmgb/7) (PSMCMD), [`z8mhg4hfpc` v2](https://data.mendeley.com/datasets/z8mhg4hfpc/2) (Chilli-Papaya MCMD) and [`m4m6j2tjfj` v5](https://data.mendeley.com/datasets/m4m6j2tjfj/5) (TriCrop-Field). Licence: CC BY 4.0. All three come from MNIT Jaipur, with labels validated at RARI Durgapura, Rajasthan, India.
- **Labels:** Healthy, Anthracnose, Bacterial Spot, Curl, Ring Spot.
- **Backgrounds:** natural field backgrounds, from a contact sheet of PSMCMD.
- **Same photos across the three:** all 4,318 papaya files in Chilli-Papaya MCMD are byte-identical to PSMCMD's. Within PSMCMD, the files named `786 (n)` are the files named `Healthy(n)` rotated by 180°.
- **Screen:**
  - PSMCMD: 227 photos match BDPapayaLeaf as they are and 227 more rotated, including 106 of 228 `Healthy(n)` photos.
  - TriCrop-Field: 192 photos match BDPapayaLeaf rotated.
- **Verdict:** these collections re-publish BDPapayaLeaf photos (Bangladesh, a development source), rotated. They aren't untouched, and they aren't from outside Bangladesh.

### Papaya: Combined Bottle Gourd, Zucchini and Papaya (rejected)

- **Where:** [Mendeley `c34t55y9gj` v2](https://data.mendeley.com/datasets/c34t55y9gj/2), Daffodil International University, Dhaka, Bangladesh (the same institution as Agri-Vision4). Licence: CC BY 4.0.
- **Labels:** healthy leaf, Bacterial Blight, Carica Insect Hole, Curled Yellow Spot, Yellow Necrotic Spots/Holes, pathogen symptoms.
- **Screen:** 438 non-augmented papaya photos screened; 38 match Agri-Vision4 and 28 are duplicates inside the collection. Only 23 healthy photos remain.
- **Verdict:** rejected. It contains Agri-Vision4, and the clean healthy photos are below 30.

### Papaya: Papaya Leaf Disease Classification Bd (rejected)

- **Where:** [HF `Project-AgML/papaya_leaf_disease_classification_bd`](https://huggingface.co/datasets/Project-AgML/papaya_leaf_disease_classification_bd) (Dey et al., *Smart Agricultural Technology* 13, 2026), Bangladesh. Licence: Apache-2.0. 11,074 images in 8 classes.
- **Screen:** sample of 300 healthy and 518 damaged photos, fetched through the HF viewer API; 20 healthy photos match BDPapayaLeaf.
- **Verdict:** rejected. It contains BDPapayaLeaf.

### Papaya: also looked at, not eligible

- [Mendeley `42xmy5j64g`](https://data.mendeley.com/datasets/42xmy5j64g/1), common papaya diseases: no healthy class.
- [Mendeley `3f345tdg9v`](https://data.mendeley.com/datasets/3f345tdg9v/1), papaya leaf images: 140 nutrient images in total at 150×150, so fewer than 30 per class.

### Banana: also looked at, not eligible

- [HF `Project-AgML/PFSD_Musa_banana_disease_classification`](https://huggingface.co/datasets/Project-AgML/PFSD_Musa_banana_disease_classification): no healthy class.
- [HF `Project-AgML/image_safari_banana_iita_kampala`](https://huggingface.co/datasets/Project-AgML/image_safari_banana_iita_kampala) (and the Nambala subset): unlabelled.
- [Mendeley `s2sxywhtx5`](https://data.mendeley.com/datasets/s2sxywhtx5/1), ARTEN-enhanced: an enhanced copy of `6243z8r6t6`.
- Kaggle-only collections were not used: downloading them needs an account key.

## Next

- **Banana:** task 4.2 defines blocks for `wfzpdmc5vx` (for example by photo series), then a blinded visual review of its healthy photos. Its photos stay unscored until task 5.1, which must call `verifyLocked()` first.
- **Papaya:** ask the owner for farm photos (≥ 30 healthy, ≥ 30 damaged, natural backgrounds, supervisor-labelled). Without them, papaya is reported as "confirmation missing" and not promoted.
