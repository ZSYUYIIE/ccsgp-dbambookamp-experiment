# Bintan crop photo test

[Results by crop](bintan-crops.md) · [Individual predictions](bintan-crops.csv) · [Published app browser evidence](bintan-browser.json)

## What was tested

365 newly collected public leaf photos cover banana (50), papaya (36), cucumber (50), chili (50), guava (35), mango (45), cassava (50) and pineapple (49). These are crop categories recorded in Bintan, but the images are from public collections elsewhere. They do not measure accuracy on Bintan farms, local cultivars, seasons or phone cameras. Source condition labels have not been independently verified by an agronomist.

The current and expanded Other plants classifiers were frozen before this test. Both MobileNetV2 and SigLIP score exactly the same images, using the app's trainedScores function. No classifier, calibration, threshold or app file was changed. The current MobileNetV2 general classifier is an offline baseline; the published Other plants option uses SigLIP. Six named crop classifiers remain available, and their chili, guava and mango results are reported separately.

## Why these crops

Official [BPS annual fruit production records](https://bintankab.bps.go.id/id/statistics-table/3/WXpSVU5uUTBOSEl5WVhGQmVESTVSVnBSVlhWeVVUMDkjMw%3D%3D/production-of-annual-fruits-and-vegetables-by-kind-of-plant-in-bintan-regency--2020.html) record local fruit crops. Bintan's government documents a [chili, cucumber and long-bean harvest in Sebong Pereh](https://www.bintankab.go.id/berita/read/bersama-kelompok-tani-sekda-bintan-panen-cabai-timun-dan-kacang-panjang). The agriculture ministry describes [cassava cultivation in Bintan Timur](https://kepri.brmp.pertanian.go.id/berita/budidaya-ubi-kayu-dan-ubi-jalar-di-pulau-bintan-saatnya-terstandar). BPS Mantang district records also document pineapple production. These establish crop relevance, not the location of our test photos. Long bean and locally important leafy vegetables are not covered by this sample.

## Photo sources and labels

| Crop | Source | Retained labels |
|---|---|---|
| Banana | [Project AgML banana](https://huggingface.co/datasets/Project-AgML/banana_leaf_disease_classification) | Healthy, segatoka, xamthomonas |
| Papaya | [Project AgML Bangladesh papaya](https://huggingface.co/datasets/Project-AgML/papaya_leaf_disease_classification_bangladesh) | Healthy versus source-labelled leaf conditions; raw configuration |
| Cucumber | [Project AgML cucumber](https://huggingface.co/datasets/Project-AgML/cucumber_disease_classification) | Fresh_Leaf versus leaf disease classes; fruit and stem categories excluded |
| Chili | [Project AgML chili](https://huggingface.co/datasets/Project-AgML/chili_leaf_curl_detection) | Healthy, Mites, Virus; single-category frames |
| Guava | [Project AgML guava](https://huggingface.co/datasets/Project-AgML/guava_disease_classification) | Healthy versus affected leaf classes; fruit records excluded; raw configuration |
| Mango | [MangoLeafDS2025](https://www.kaggle.com/datasets/pankajsthakre/mangoleafds2025) | Original dataset photos only |
| Cassava | [Tamil Nadu cassava](https://huggingface.co/datasets/InriaXagriscienceFM/cassava_tapioca_cassava_leaf_disease_tamil_nadu_classificati) | Cassava Healthy leaf, Cassava CB (Cassava Blight), Cassava CM (Cassava Mosaic) |
| Pineapple | [Pineapple leaf disease dataset](https://www.kaggle.com/datasets/renshuddd/pineapple-leaf-disease-dataset) | Original images only: healthy, leaf blight, fusarium, mealybug wilt |

The binary damaged group includes each source's retained non-healthy leaf classes. It is not restricted to infectious disease. The local manifest preserves original labels, source row/file identifiers and SHA256 hashes.

## Separation and limits

Previously used source rows and byte hashes are excluded during collection. Similarity screening compares all retained images with the 8,690-image expanded study and with earlier accepted images in this draw. It removes 16 exact or similar matches. Screening uses a 9 by 8 grayscale thumbnail difference hash (at most six differing bits) plus mean pixel difference below 14. This heuristic can miss rotations, repeated views, augmentations or photos of the same plant, and can reject different but similar leaves. Plant or farm identifiers are unavailable. Encoder pretraining overlap is unknown.

Sampling caps each condition at 25 per crop before similarity removal. Network rate limits, source availability and exclusions leave unequal counts. Sampling did not use model predictions. These are fresh images, but banana, papaya and cucumber come from collections also used in expanded classifier training. Chili, guava and mango collections also overlap development sources. Cassava and pineapple are excluded from condition-classifier training in both versions and provide the clearest new-crop test here. No crop is represented by multiple independent test collections, so source effects remain a major limitation.

Named crop classifiers and general classifiers have different source exposure. Their head-to-head numbers on this small sample do not establish that the general option is always preferable.

## Interpreting the results

Brier is mean squared error of the healthy probability against the source's binary label; lower is better. AUC measures ranking. A diagnostic 50% healthy cutoff counts healthy misses and damaged leaves receiving a healthy majority. An 80% cutoff counts especially high healthy scores on damaged leaves. These diagnostic cutoffs do not replace the probability display in the app. This report describes the sample and does not establish statistical significance for small differences or a population accuracy rate.

Classifier benchmark results score every retained image, before browser photo-quality gates. They must not be presented as end-to-end phone success rates.

For SigLIP, expanded softening improves Brier on banana, papaya, cucumber and cassava, while chili, guava, mango and pineapple worsen. Banana damaged leaves receiving at least 50% healthy decrease from 17/25 to 7/25; papaya rises from 6/24 to 8/24 even as all 12 healthy papaya examples stop being missed. Thus better average probability error does not mean fewer errors in every condition group.

For MobileNetV2, the expanded raw candidate improves Brier on banana, papaya, cucumber and pineapple, while chili, guava, mango and cassava worsen. Its softened alternative is reported too. These mixed results do not support replacing every existing classifier.

## Published app check

A real Chrome session downloaded the published SigLIP package and batch-uploaded the first retained healthy and first retained damaged photo for each crop, without choosing by prediction. The public Other plants option produced probability cards for 14 of 16 images; both banana photos were rejected by its low-resolution quality check. The app correctly remained a probability display, including the separate Not a leaf score.

The current app gave the source-labelled healthy papaya 19.2% healthy and the damaged papaya 11.5% healthy. Its mango pair received 97.7% and 3.8% healthy, and cucumber received 99.4% and 0.1%. These are individual examples, not aggregate performance estimates. This was desktop Chrome, not a physical phone or farm camera test. The expanded candidate was evaluated offline and was not injected into the published app.

The sample and its preview sheets are organized locally under data/organized/Bintan crop photo test, with plant folders and Healthy / Stressed or damaged subfolders. Original photos are not published by this test. App and baseline backup verification still passes for all 13 tracked files.
