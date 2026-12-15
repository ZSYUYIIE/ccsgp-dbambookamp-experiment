# Banana and papaya diversity trial

Experimental packages only. The published app continues to use its existing models. This trial does not satisfy a universal improvement or no-regression requirement.

- `siglip-candidate.json`: expanded softened SigLIP plus a fitted residual condition head.
- `mobilenetv2-candidate.json`: expanded raw MobileNetV2 plus a fitted residual condition head.
- `backups/`: unchanged source packages, including the app's deployed trained heads and all earlier expanded variants.
- `protocol.json`, `fit.json`, `locked-candidates.json`: source choices, amendments, validation selection and candidate digests fixed before this retest.
- `report.json`: comparisons on eight Bintan crop categories, fresh banana/papaya collections and four previous excluded-species categories.

Only `heads.other` changes. Image encoders, the independent leaf detector and all six named crop heads retain their existing values. Use the same encoder and preprocessing as the parent package. These files are not loaded by any app page.

[Readable results](../../docs/results/banana-papaya.md) · [Methods and sources](../../docs/results/banana-papaya-method.md)
