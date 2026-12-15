# SigLIP Other plants phone test

The app at /mobile-test/ adds Other plants to the six existing crop options. Selecting Other plants chooses Detailed check, disables Quick check for that selection and shows Experimental · Detailed check. Returning to a named crop enables Quick check again. The six named crops keep their original conservative MobileNetV2 and SigLIP classifiers.

Only the earlier general SigLIP condition head from results/general/sig-candidate.json is added. It has no extra calibration on the excluded test species. The six crop heads and leaf head remain byte-identical. The general head adds about 15 KB of JSON and uses the already downloaded SigLIP image encoder. Model scores continue to show healthy and stressed/damaged condition percentages with a separate not-a-leaf score.

The previous six-crop mobile app is preserved at /mobile-backup/. Its model and application files are copied from the main commit preceding this update, with only its worker cache prefix and manifest name changed to keep the backup independently installable. The older /trained/ and /test-page/ versions are also retained.

The test app keeps its installed-app identity. Its shell cache, HTML references and classifier JSON query are versioned to refresh the new interface and weights while keeping model downloads. The backup has its own scope and cache prefix. The new footer links to the six-crop backup.

Browser verification covers selecting Other plants from Quick check, automatic switching, a batch of excluded-species photos, both original model modes and all six named crops, offline reopening and scoring, Indonesian labels and the disabled/enabled Quick check control. This uses desktop Chrome at a 390-pixel viewport. A physical phone is still required to assess speed and camera behavior on that device.

See docs/results/general-other-plants-method.md for training and limitations. This is an experimental general leaf condition classifier. It does not identify the species or determine a disease cause.
