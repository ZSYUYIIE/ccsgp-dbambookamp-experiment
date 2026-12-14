# Design

## Context

See proposal.md (Why). The relevant code already exists:

- `src/quality.js`, `src/verdict.js`, `src/clip.js` and `src/siglip.js` hold the photo-quality check, the scoring and the two model loaders. The app, the test page and `eval/run-eval.mjs` all share them.
- `config/prompts.json` holds the prompts, the margins (CLIP in `verdict`, SigLIP in `compareModels.siglip.verdict`), the quality thresholds and the tuning grid and cost weights.
- The starter set (`data/labels.csv`) uses 16 RoCoLe photos and records each one as `RoCoLe row <n>`.
- The test page's batch mode can already score many photos in the browser and export a CSV.

The RoCoLe copy on Hugging Face (`InriaXagriscienceFM/rocole_robusta_coffee_leaf_kaggle_classification`) has 1,560 rows sorted by class:

| Rows | Class | Count |
|---|---|---|
| 0–790 | healthy | 791 |
| 791–957 | red spider mite | 167 |
| 958–1559 | rust | 602 |

Its photos are 1920×1080 smartphone photos taken in the field. The copy has no original file names, so we can't tell which photos show the same plant or the underside of a leaf.

## Goals / Non-Goals

**Goals:**
- A headline accuracy for coffee, measured with the settings the app ships today, on photos the settings never saw.
- Numbers for CLIP and SigLIP side by side, so D-14 can be decided on more than 20 photos.
- Re-running after a settings change is fast and needs no new download.

**Non-Goals:**
- Changing the app's model, margins, prompts or quality thresholds. Any change is a separate decision after the team reads the report.
- Chili and tomato. The same scripts can take other sets later, but no suitable public field sets were checked for this change.
- Arabica. See Decision 1.

## Decisions

**1. Benchmark = all RoCoLe rows except the 16 starter photos (1,544 photos).**
- **Why all of them:** more photos give tighter uncertainty ranges. The smallest group, red spider mite, still has 163 photos.
- **Rejected: JMuBEN (Arabica).** Its photos are small crops of leaf patches, for example 256×99 px. The app's quality check rejects them (short side under 200 px), and they don't look like the whole-leaf photos staff will take.
- **Rejected: BRACOL and the other Hugging Face coffee sets.** Their licences are unclear, or their photos are lab photos on a white background.

**2. Download through the dataset viewer API, one photo per file.**
- **How:** the script asks the `filter` endpoint for one class at a time, in pages of 100 rows. It then downloads each photo from the URL in the response, 6 at a time, with retries, and skips files already on disk.
- **Labels:** it writes a CSV in the same format as `data/labels.csv`, with `species=coffee`, `label`, `source_class` and `source=RoCoLe row <n>`.
- **Rejected: downloading the 406 MB Parquet file.** It would need a Parquet reader dependency, and the photo URLs expire anyway, so neither option can be cached long-term.

**3. Reuse the shared modules; cache embeddings.**
- **How:** the evaluation loads photos with the same image class as the app, runs `measureQuality`/`checkQuality`, then the model loader and `scoreImage`/`decide`.
- **Cache:** image embeddings and quality measurements go into `results/` (gitignored), keyed by model id, revision, dtype and file. After changing margins or prompts, a re-run only re-scores, which takes seconds. After changing quality thresholds, it re-checks the cached measurements.
- **Rejected: extending `eval/run-eval.mjs`.** That script is built around the small mixed-species set and its tune/test halves. A separate script keeps both simple.

**4. Metrics.**
- **Rates:** with a 95% Wilson interval. It behaves well near 0% and 100%, where the plain ± formula breaks.
- **Separation score:** the AUC of the gap `(healthy − stressed)/(healthy + stressed)`, computed with the Mann-Whitney method over photos that pass the quality check. It is reported per model.
- **Answer precision:** if a model gives no "healthy" answers, the report prints "no healthy answers" instead of a rate.

**5. Coffee-tuned margins: split by blocks of 20 consecutive rows within each class.**
- **Why blocks:** the rows are probably in original file order, so neighbouring rows often show the same plant. Alternating blocks keeps likely near-duplicates on the same side of the split.
- **Tuning:** uses the grid and cost weights already in `config/prompts.json` (`tuning`).
- **Rejected: random or alternating single rows.** They would spread near-duplicates across both sides and inflate the tuned result.

**6. Browser check through the test page, not a new test dependency.**
- **How:** a fixed sample of 100 benchmark photos (50 healthy, 25 rust, 25 mite) goes through the test page's batch mode in Chrome. The exported CSV is compared with the laptop results by `eval/compare-browser.mjs`, which writes the agreement rate to `results/browser-agreement.json`.
- **Who runs it:** the team can repeat this by hand on a real phone. In the sandbox it is driven by headless Chrome.
- **Rejected: adding Playwright to `package.json`.** It's a heavy dependency for one check that the team can also do by hand.

**7. Report generated by the evaluation.**
- **Where:** `docs/results/coffee-accuracy.md` is written by the evaluation and committed. It includes the browser agreement when `results/browser-agreement.json` exists.
- **Per-photo CSVs:** they go to `results/` and are not committed.

**8. New npm scripts:** `fetch-coffee`, `eval-coffee` and `compare-browser`.

## Risks / Trade-offs

- **[Robusta from Ecuador, not the farm's plants]** The numbers may not carry over to the farm. → The report states this first. Farm photos remain the real test (D-12, D-17).
- **[RoCoLe includes underside photos and wide shots]** The app asks for one leaf's top side, so the benchmark may be harder or easier than real use. → Stated as a limitation. The per-photo CSV lets the team look at the errors.
- **[Block split may still leak near-duplicates]** → The tuned result is information only and doesn't change the app. The headline numbers involve no tuning.
- **[Laptop and browser resize images slightly differently]** → The browser check measures the difference and the report shows it.
- **[The dataset copy or API changes or disappears]** → The labels CSV records row numbers, so a later run can be compared. The report records the download date.
- **[About 400 MB of downloads and disk]** → It's a one-time download, it's gitignored, and the script skips files already on disk.
