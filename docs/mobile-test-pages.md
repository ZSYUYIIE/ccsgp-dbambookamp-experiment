# Conservative mobile test app

The installable test lives at /mobile-test/. Quick check uses the earlier frozen pooled MobileNetV2 INT8 image features with conservative calibration for all six crops. Detailed check uses the earlier frozen q8 SigLIP image encoder and conservative crop heads. These are the files under results/cal/soft, preceding the multiple-source experiment. The dedicated leaf heads are unchanged. Condition probabilities sum to one given the selected crop and a leaf. Not a leaf is scored separately.

The previous app remains at /trained/ and the original at /test-page/. These paths and their service workers are untouched by this deployment. The test has its own manifest identity, scope and shell cache. It links to the backup in its footer.

MobileNet weights are pinned by SHA-256 and served with the app. Its 2.37 MB encoder and classifier data require approximately 2.6 MB, excluding JavaScript and inference runtime downloads. SigLIP's image weights require 99.5 MB. It reuses the pinned model cache where already downloaded. No text model or tokenizer is required. The test asks before downloading an uncached selection, and a cached selection opens automatically. Cached models can be reused offline. Browser storage eviction can require a later download.

The MobileNet crop uses a high-quality browser canvas resize to cover 256 pixels followed by a central 224-pixel crop with ImageNet normalisation, matching the benchmark geometry. Browser interpolation differs numerically from Sharp's training resize. In one sampled photo per crop, healthy scores differed by 0 to 3.7 percentage points. This small check does not bound differences on other photos. Offline browser testing and score comparisons are recorded in results/mobile-test.log and results/mobile-test-parity.json. No physical phone has been measured in this release.

To rebuild from frozen candidates, copy lab/ to mobile-test/ as the starting UI and apply the mobile-specific loader and setup changes. scripts/prepare-mobile-test.mjs prepares the exact conservative classifier bundle and model fingerprint. The file should be run against a fresh lab UI. Repeated execution on an already modified UI is unnecessary.

The external ONNX browser runtime and Transformers.js are pinned to the same versions used locally. The service worker caches downloaded runtime files. eval/mobile-test-browser.cjs tests real runtime downloads, an uncached MobileNet model, both model switches, all six crops, Indonesian labels and offline scoring. The large pinned SigLIP weights are seeded from the local cache for this test.

A general plant condition model is not included. Training it requires coverage across species, evaluation with entire species excluded and calibration on an independent species sample.
