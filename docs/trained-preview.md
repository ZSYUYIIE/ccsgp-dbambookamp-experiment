# Trained-layer phone preview

Only Quick check (CLIP) uses the trained per-plant classifiers. Detailed check (SigLIP) retains its prompt scoring, because no SigLIP heads were fitted in this experiment.

Healthy and damaged are conditional leaf-condition scores and sum to one. Not a leaf is displayed in a separate Photo match section and retains the base-model score. Do not interpret all three bars as one probability distribution.

The trained scoring function matches all 490 exported held-out predictions using the saved laptop embeddings. Browser image preprocessing can change the embeddings and scores. The public dataset results do not establish local farm accuracy.

The desktop camera uses getUserMedia, a live video preview and a Capture photo button. Phones also use that preview when supported. A file-input camera fallback is retained for browsers without getUserMedia.

The branch has its own service-worker cache prefix. The original non-trained app remains on main and GitHub Pages, with a snapshot at backup/non-trained-2026-12-14. Branch previews are served through raw.githack.com from a specific commit, with an external-content notice before opening the app. This service is a testing preview, not the production host.

The preview's origin is different from GitHub Pages. Its first model download is separate from the original app's browser storage.

