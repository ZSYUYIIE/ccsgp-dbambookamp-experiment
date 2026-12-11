# Decision log: AI plant health checker ("Cek Daun")

Each entry records what was decided, why, and what was rejected. Add new entries at the bottom, and mark old ones **Replaced by D-xx** instead of deleting them.

Status: **Decided** = in effect, **Provisional** = in use but waiting on a test or on the owner, **Open** = not decided yet.

---

### D-01 · Two separate solutions (Decided, before 11 Dec 2026)
The farm owner agreed to two separate tools: (1) an experiment management website with no AI, and (2) this AI plant health checker. **This repo is solution #2 only.** It is not linked to the experiment scores.

### D-02 · Everything runs on the phone; no server, no database (Decided, 11 Dec)
- **Why:** it must cost $0 after the students leave, plantation internet is patchy, and there are no accounts or passwords for the farm to look after.
- **How:** the app is static files on GitHub Pages. The model runs in the browser (Transformers.js + ONNX Runtime). Photos never leave the phone, and nothing is stored on a server.
- **Rejected:**
  - Paid APIs (OpenAI, Gemini, Hugging Face Inference Providers), because of cost, and free tiers can change.
  - A model hosted on a farm computer (e.g. Qwen2.5-VL 3B via Ollama), because someone would have to keep that computer running.
- **Later, if asked:** a check history stored on each phone (IndexedDB) with a CSV export. That still needs no server.

### D-03 · Model: CLIP ViT-B/32, zero-shot (Provisional, 11 Dec)
- `Xenova/clip-vit-base-patch32`, int8 (q8). It scores a photo against text prompts, so it needs no training (one week is too short).
- **Rejected:**
  - PhenoVisionL: it only detects growth stages, and it was trained on deciduous woody plants.
  - PlantVillage models as the main model: in Mohanty et al. 2016, accuracy fell from 99.35% to 31.4% on photos from other sources.
  - Gemini's list (MobileNet, EfficientNet, ConvNeXt, YOLO, SegFormer, XGBoost): these are architectures without suitable trained weights.
- **Still to test:** SigLIP-base (D2). It needs its own scoring (sigmoid, not softmax). Coffee Disease ConvNeXt remains a stretch goal.

### D-04 · No SmolVLM "explain" button in the MVP (Decided, 11 Dec)
It would add about 180 MB of downloads, may crash low-RAM phones, and its explanation could contradict the verdict. Kept as future work.

### D-05 · English prompts, prewritten Indonesian text (Decided; wording Provisional)
CLIP was trained on English captions, so prompts stay English (`config/prompts.json`). Everything staff see is written in advance in `src/texts-id.js`, and the model never writes Indonesian. **The owner still needs to approve the wording.**

### D-06 · Verdict rule (Decided; numbers Provisional until D3)
- **Answers:** one of three, "Terlihat sehat", "Ada tanda stres/kerusakan" or "Tidak dapat dipastikan". The app shows visible observations only, never a disease name or treatment advice.
- **Groups:** each species has 5 healthy prompts and 5 stressed prompts; all species share 5 "not a leaf" prompts.
- **Scoring:** each group's score is its **best-matching prompt** (`max`), so a group can't win by having more prompts. A softmax over the three group scores then gives the probabilities.
- **Gap:** `gap = (healthy − stressed) / (healthy + stressed)`.
- **Margins:** the healthy margin (0.3) is stricter than the stressed margin (0.1), because a damaged leaf called healthy is the worst mistake. A photo with not-a-leaf ≥ 0.5 gets "can't tell".
- **Open:** the margins must be tuned on D3 with farm photos taken on real phones, against a pass/fail target agreed with the owner.

### D-07 · Phones download only CLIP's vision part (Decided, 11 Dec)
- **What:** the text embeddings for every prompt are computed on a laptop (`npm run build`) and shipped in `app/model-data.json` (about 200 KB).
- **Download:** about 89 MB for the model instead of 154 MB, and nothing is spent running the text model on the phone.
- **Cost:** after editing prompts, someone must run `npm run build` and commit. See the README.

### D-08 · Pin the model revision; files load from Hugging Face (Decided, 11 Dec)
- **What:** the model is pinned to commit `6b7c523703ae26e39be4b03774966f8571c7f523`, so the model files can't change under the app.
- **Fallback if the Hugging Face repo ever disappears:** copy the 3 needed files (`config.json`, `preprocessor_config.json`, `onnx/vision_model_quantized.onnx`, 89 MB) into this repo or a farm-owned Hugging Face repo, and point the app there. GitHub's 100 MB per-file limit allows this; Cloudflare Pages' 25 MiB limit does not.

### D-09 · Self-host Transformers.js and the ONNX Runtime files (Decided, 11 Dec)
- **What:** `app/vendor/` holds `transformers.min.js` (0.6 MB), `ort-wasm-simd-threaded.asyncify.mjs` and the `.wasm` (27 MB), copied from `node_modules` by `npm run build` and committed to git.
- **Why:** by default these load from the jsDelivr CDN, which breaks offline use.
- **GitHub secret scanning:** it flags the class name `Mistral3ForConditionalGeneration` in `transformers.min.js` as a "Mistral AI API key" (32 characters next to the word "mistral"). This is a false positive: the file contains no keys. The repo owner allowed it once on 11 Dec 2026 via the link GitHub shows in the push error, choosing "It's a false positive". Expect the same block if the file changes (e.g. a Transformers.js upgrade), and check the flagged line before allowing it.
- **Rejected:** a GitHub Actions build step. It would keep binaries out of git, but it's one more thing to break after handover.

### D-10 · WASM only, no WebGPU, for now (Decided, 11 Dec)
- **Why:**
  - Results are the same on every phone, and they match the backend the margins were tuned on.
  - It works on older phones.
  - WebGPU can give slightly different numbers.
- **Threads:** ONNX Runtime runs single-threaded, because GitHub Pages can't send the headers needed for multi-threading (COOP/COEP).
- **Speed:** about 200–280 ms per photo in headless Chrome on a laptop. **Measure on low-end phones (D6)**, and revisit if it's slow.

### D-11 · Offline behaviour (Decided, 11 Dec)
- **App files:** the service worker caches them (about 1 MB) on first open.
- **Model and runtime:** the 116 MB download (model + `.wasm`) starts **only when the user taps "Unduh sekarang"**, with a Wi-Fi warning, so opening the app on mobile data costs little.
- **Storage:** the app asks the browser to keep its storage (`navigator.storage.persist()`).
- **Eviction:** if the browser deletes the model anyway, the app goes back to the download screen.
- **Tested:** in headless Chrome. After the server was removed and the network switched off, a reload still opened the app and checked photos.

### D-12 · Photos and the public repo (Decided, 11 Dec)
- **Public starter photos** (RoCoLe, PlantDoc) are **not committed**, because some PlantDoc photos carry stock-photo watermarks. `npm run fetch-photos` downloads them again.
- **Farm photos** are not committed to this public repo unless the owner agrees.

### D-13 · Hosting and accounts (Open)
- **Current setup:** the repo is public (free GitHub Pages) under the personal account `ZSYUYIIE`.
- **To decide:** before the team leaves, transfer it to an account the farm controls, and decide whether to rename it. The name `…-experiment` could be confused with solution #1. Renaming changes the Pages address.

---

## Open questions (waiting on the owner or on tests)

| Question | Blocks | Who |
|---|---|---|
| Which species and varieties? (coffee: Arabica / Robusta?) | Prompts, species list | Owner |
| Sample photos and the most common plant problems | D2/D3 evaluation | Owner |
| Staff phone models | D6 testing, D-10 | Owner |
| Pass/fail target (max % of damaged leaves called healthy, max % "can't tell") | D3 tuning, go/no-go | Owner + team |
| Approval of the Indonesian wording | Release | Owner |
| May farm photos be public? | D-12 | Owner |
| SigLIP vs CLIP | D-03 | Team, D2 |
| Margin values | D-06 | Team, D3 |
| Account ownership and repo name | D-13 | Team + owner |
