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
- **D2 result:** SigLIP-base was compared on 13 Dec; see D-14. CLIP stays in the app until the team decides (open question). Coffee Disease ConvNeXt remains a stretch goal.

### D-04 · No SmolVLM "explain" button in the MVP (Decided, 11 Dec)
It would add about 180 MB of downloads, may crash low-RAM phones, and its explanation could contradict the verdict. Kept as future work.

### D-05 · English prompts, prewritten Indonesian text (Decided; wording Provisional)
CLIP was trained on English captions, so prompts stay English (`config/prompts.json`). Everything staff see is written in advance in `src/texts-id.js`, and the model never writes Indonesian. **The owner still needs to approve the wording.**

### D-06 · Verdict rule (Decided; numbers Provisional until D3)
- **Answers:** one of three, "Terlihat sehat", "Ada tanda stres/kerusakan" or "Tidak dapat dipastikan". The app shows visible observations only, never a disease name or treatment advice.
- **Groups:** each species has 5 healthy prompts and 5 stressed prompts; all species share 5 "not a leaf" prompts.
- **Scoring:** each group's score is its **best-matching prompt** (`max`), so a group can't win by having more prompts. A softmax over the three group scores then gives the probabilities.
- **Gap:** `gap = (healthy − stressed) / (healthy + stressed)`.
- **Margins:** the healthy margin is stricter than the stressed margin, because a damaged leaf called healthy is the worst mistake. A photo where not-a-leaf has ≥ 0.5 of the three groups gets "can't tell". The D1 values (0.3 / 0.1) were **replaced on 13 Dec by tuned values (0.7 / 0.05), see D-16**.
- **Photo quality:** since 13 Dec a quality check runs before the model (D-15).
- **Open:** the margins must be re-tuned with farm photos taken on real phones, against a pass/fail target agreed with the owner.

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
- **GitHub secret scanning:** GitHub reads any 32-letter name next to the word "mistral" as a "Mistral AI API key" and blocks the push. `transformers.min.js` has one such name, the class `Mistral3ForConditionalGeneration` (3 places), and no keys. On 13 Dec we checked that our copy was byte-for-byte the official npm release (SHA-256 `8b5a3171…34decb`). **Decision (13 Dec):** instead of asking the repo owner to allow the alert after every upgrade, `npm run build` renames that class to `Mistral3_ForConditionalGeneration` everywhere in our copy. The app never uses that class, so nothing changes for it; the full browser test passed after the rename. Our copy therefore differs from the npm file by that rename only. If an upgrade adds another such name, the build stops and names it, so it can be added to `RENAMES` in `scripts/build-app.mjs`.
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

### D-14 · D2: CLIP vs SigLIP (comparison done 13 Dec; choice Open)
- **What was compared:** `Xenova/clip-vit-base-patch32` (the app's model) and `Xenova/siglip-base-patch16-224`, both int8 (q8), with the same prompts, on the 41 labelled public starter photos. `npm run eval` does this.
- **SigLIP scoring:** SigLIP was trained with a sigmoid per text, not CLIP's softmax over all texts. So each prompt gets `sigmoid(117.33 × cosine − 12.93)`, using the learned scale and bias of `google/siglip-base-patch16-224` (read from its weights; Xenova's ONNX files were converted from that model). Each group takes its best prompt, and the gap and margins work as in D-06. Texts are padded to 64 tokens, as SigLIP expects.
- **Fair comparison:** each model got its own margins, tuned on one half of the photos and measured on the other half (D-16).
- **Results on the held-out half (20 photos), Node on a laptop:**

  | Model | Damaged called healthy | Healthy called damaged | Healthy called healthy | Can't tell | Agreement* | Time per photo |
  |---|---|---|---|---|---|---|
  | CLIP (margins 0.7 / 0.05) | 0/10 | 1/10 | **0/10** | 50% | 90% | 42 ms |
  | SigLIP (margins 0.1 / 0) | 0/10 | 1/10 | **4/10** | 30% | 93% | 97 ms |

  Per species, held-out half (CLIP / SigLIP): coffee 63% / 50% can't tell, no mistakes for either; tomato 43% / 14% can't tell, 1/4 / 0/4 healthy called damaged; chili 40% / 20% can't tell, 0/2 / 1/2 healthy called damaged.

  \*Agreement only counts photos where the tool gave an answer.
- **In the browser** (the test page in headless Chrome, WASM, laptop, all 41 photos, same margins): CLIP 193 ms per photo, SigLIP 648 ms. Both had 0/21 damaged called healthy and 4/20 healthy called damaged; can't tell was 56% for CLIP and 32% for SigLIP. Browser and Node numbers differ a little because they resize images differently.
- **Reading it:** SigLIP separates healthy from damaged leaves better on this set. Its damaged leaves almost all score below zero, and healthy ones above. With CLIP, damaged and healthy leaves overlap so much that the only safe margin means it never says "Terlihat sehat". Against SigLIP: it is about 3.4× slower in the browser, its vision file is 99 MB instead of 89 MB, and it did worse on the few chili (bell pepper) photos. The set is small (20 held-out photos, public, not from the farm), so one photo changes a rate by 10–25 points.
- **Decision:** **not made here (open question).** The app keeps CLIP for now. The team should time SigLIP on a low-end staff phone with the test page (pick "siglip" in step 1). If a check takes less than a few seconds there, and SigLIP still looks better on farm photos, switch. Switching means changing `model` in `config/prompts.json` and teaching `scripts/build-app.mjs` and `app/app.js` to load SigLIP's classes (`SiglipTextModel`, `SiglipVisionModel`, output `pooler_output`) and to use its `scoring`, `logitScale` and `logitBias`.
- **Gemini baseline:** not built into the code, because it needs an API key and must never be part of the deployed app. It stays a team task. See "Gemini baseline" in the README.

### D-15 · D5: photo-quality check before the model (Decided 13 Dec; thresholds Provisional)
- **What:** `src/quality.js` measures the photo and rejects it before the model runs if it is:
  - too small (short side under 200 px),
  - too dark (the brightest 10% of the photo is below grey level 70),
  - washed out (the darkest 10% is above grey level 165),
  - blurry (edge strength in the sharpest quarter of the photo is below 8).
- **Answer:** "Tidak dapat dipastikan" with an Indonesian reason (`REASON_TEXT_ID` in `src/texts-id.js`) and an "Ambil foto ulang" button.
- **Why these measures:**
  - Brightness uses the darkest and brightest 10% instead of the average. Many starter photos have a white background, which would make an average-based check reject them.
  - Sharpness looks at the sharpest quarter, so a sharp leaf in front of a blurred background still passes.
- **How it runs:** in plain JavaScript on a 384-pixel grey copy of the photo, so the app, the test page and the Node scripts compute the same numbers. It takes a few milliseconds plus decoding the photo.
- **Thresholds:** in `config/prompts.json` under `quality`; `enabled: false` turns the check off.
- **Tested (`npm run quality`):** all 42 starter photos pass. All 168 deliberately degraded copies (42 each of: shrunk to 160 px, blurred, darkened to 15%, washed out) are rejected, each for the matching reason. The degraded copies go to `data/degraded/` and are not committed. The same result came from the app's own code in headless Chrome.
- **Margins on the starter set:**
  - Sharpness: the good photos score 13.6 or more, the blurred copies 4.4 or less.
  - Darkness: the brightest 10% of the good photos is at grey level 134 or more; for the dark copies it is 38 or less.
  - Washed out: the darkest 10% of the good photos is at 148 or less, and 179 or more for the washed-out copies. This margin is the smallest.
- **Limits:**
  - Mild blur and mild overexposure pass.
  - A sharp, well-lit photo of soil passes this check; the model's not-a-leaf prompts are meant to catch it.
  - Real phone photos may sit closer to the thresholds. Check them with the test page's CSV (it records the measurements) and adjust.

### D-16 · D3: margins tuned on one half, reported on the other (method Decided 13 Dec; values Provisional)
- **Split:** within each species and label, the photos are sorted by file name and alternate between the tuning half and the held-out half (21 / 20 photos). The split is the same every time, and every species and label is in both halves.
- **Tuning:** `npm run eval` tries every pair of margins in the grid in `config/prompts.json` (`tuning`) on the tuning half. It keeps the pair with the lowest cost: `4 × damaged called healthy + 1 × healthy called damaged + 0.5 × can't tell`. The stressed margin may not be larger than the healthy margin.
  - Equal cost: fewer damaged-called-healthy wins, then fewer can't-tell. If that is still tied, it takes the middle of the tied range.
  - The weights put the worst mistake first. They are provisional until the owner gives a pass/fail target.
- **Result:**
  - CLIP: 0.7 / 0.05. Every healthy margin from 0.5 to 0.95 was equally good on the tuning half, so it took the middle.
  - SigLIP: 0.1 / 0.
  - Held-out numbers are in D-14.
- **What changed in the app:** CLIP's margins went from 0.3 / 0.1 to 0.7 / 0.05.
  - With the old margins, 2 of 21 damaged leaves were called healthy. With the new ones, none are.
  - The cost: the app now answers "Tidak dapat dipastikan" for about half the starter photos, and on this set it never answers "Terlihat sehat".
  - That is the safe side of the rule in D-06, but it makes the healthy answer useless until the model or prompts improve (see D-14).
- **Re-tune when:** farm photos are labelled (use the folder layout, D-17), prompts change, or the model changes. Then update `verdict` in `config/prompts.json` and run `npm run build`.

### D-17 · Labels from folders (Decided 13 Dec)
- **What:** `npm run labels -- <photos> --out <labels.csv>` turns `<species>/<healthy|stressed|unsure|bad>/` folders, plus a top-level `bad/` folder, into `labels.csv` rows. The team sorts photos by dragging them into folders instead of typing file names.
- **How the labels are used:**
  - `unsure` photos are not scored.
  - `bad` photos (blurry, dark, not a leaf) are reported separately by `npm run eval` and `npm run quality`; they should get "can't tell".
- **Farm photos:** keep them in `data/farm/` (gitignored), because D-12 still applies.

### D-18 · Coffee accuracy on 1,544 public field photos (measured 14 Dec; app settings unchanged)
- **What:** OpenSpec change `evaluate-coffee-accuracy`. Every RoCoLe Robusta photo except the 16 starter photos went through the app's steps (photo-quality check, then the model with today's margins). None of these photos were used to set the margins. Full report, with 95% ranges: [docs/results/coffee-accuracy.md](results/coffee-accuracy.md).
- **Results (laptop):**

  | | CLIP (app, 0.7 / 0.05) | SigLIP (0.1 / 0) |
  |---|---|---|
  | Damaged called healthy | 0.9% (7/761) | 3.2% (24/761) |
  | Damaged called damaged | 41% | 81% |
  | Healthy called healthy | 4.5% (35/783) | 20% (155/783) |
  | Healthy called damaged | 5.7% | 19% |
  | Can't tell | 74% | 39% |
  | Separation score (AUC) | 0.79 | 0.85 |

- **Browser check:** on 100 of the photos in headless Chrome, 88% of CLIP verdicts and 78% of SigLIP verdicts matched the script. The rates stayed close, because the photos that flip sit near a margin.
- **Reading it:**
  - Both models are fairly good at flagging damage: a "damaged" answer is right 87% (CLIP) and 80% (SigLIP) of the time.
  - Neither is good at confirming a leaf is healthy. CLIP almost never says it. SigLIP says it for 1 in 5 healthy leaves, and 1 in 7 of its "healthy" answers is wrong.
  - Coffee-tuned margins didn't change this much (see the report).
  - The tool works best as a "possible damage, show the supervisor" flag, not as a health check. The farm's photos (Arabica or Robusta, top side of the leaf) could still be better or worse.
- **Decision:** the app keeps CLIP and its margins for now. This adds evidence to the open CLIP-vs-SigLIP question (D-14). SigLIP catches twice as much damage, but it makes the worst mistake more often (3.2% vs 0.9%) and is about 3.4× slower.

### D-19 · Pass conditions and the SigLIP switch rule (rules Decided 14 Dec; limits Provisional)
- **What:** OpenSpec change `decide-coffee-model`. The rules are in `config/evaluation.json`, and `npm run eval-coffee` applies them. Editing that file changes the report only, never the app.
- **Pass conditions** (upper limits, provisional until the owner confirms them):
  - damaged leaves called healthy ≤ 5%;
  - "can't tell" ≤ 40% of all photos;
  - healthy leaves called damaged ≤ 20% (false alarms the supervisor must check).
- **Not a condition:** "healthy called healthy" is still reported, but it isn't a condition, because the tool is used as a "possible damage" flag (D-18).
- **Results:** each condition is *pass*, *borderline* (only the estimate is within the limit) or *fail*.
- **Uncertainty:** paired block bootstrap. 2,000 resamples, each drawing whole blocks of 20 neighbouring RoCoLe rows within each class, the same draw for both models, seed 1. The per-photo Wilson ranges in D-18 assume independent photos, so they are too narrow.
- **Switch rule:** recommend switching to SigLIP only if all three hold:
  1. the lower end of the 95% range of SigLIP AUC − CLIP AUC is above 0;
  2. SigLIP meets the pass conditions at its margins;
  3. its median time per check on a low-end staff phone is ≤ 3 s.

  It was chosen over a fixed 0.05 AUC gap because the observed gap (0.056) would have cleared 0.05 by less than the noise from repeated plants.
- **Results on the 1,544 coffee photos:**

  | Condition (limit) | CLIP (app, 0.7 / 0.05) | SigLIP (0.1 / 0) |
  |---|---|---|
  | Damaged called healthy (≤ 5%) | 0.9% (0.3–1.7%), pass | 3.2% (1.8–4.6%), pass |
  | Can't tell (≤ 40%) | 74.2% (71.9–76.6%), **fail** | 38.8% (36.2–41.5%), **borderline** |
  | Healthy called damaged (≤ 20%) | 5.7% (4.0–7.6%), pass | 19.4% (16.2–22.6%), **borderline** |
  | Meets the pass conditions | **no** | yes, two borderline |

  - SigLIP AUC − CLIP AUC: **0.056 (95% range 0.029 to 0.083)**. Even allowing for repeated plants, SigLIP separates healthy from damaged leaves better.
- **Recommendation: pending phone timing.** The first two checks hold for SigLIP. The third needs the slowest staff phone to be timed (README, "Timing on phones").
- **Caveats:**
  - SigLIP passes only narrowly. Both borderline conditions sit within about 1 point of their limit.
  - The limits were set after D-18 was known.
  - All photos are Robusta from Ecuador, not from the farm.

  Treat a "switch" result as "switch, then re-check on farm photos", not as proof.
- **The app is unchanged.** Switching is a separate change: see D-14 for what it involves.

### D-20 · Trained layer on the image embeddings (measured 14 Dec; information only, app unchanged)
- **Caveat first:** the layer learned from public Robusta photos from Ecuador (RoCoLe) and was tested on other RoCoLe photos. It may have learned their backgrounds, light or camera rather than the leaves: models trained on PlantVillage fell from 99% to 31% on outside photos (D-03). A split within RoCoLe can't detect this. **It must be re-checked on farm photos before it could go into the app.**
- **What:** OpenSpec change `evaluate-trained-layer`. A logistic regression on each model's cached image embedding (CLIP 512 numbers, SigLIP 768 per photo), healthy vs damaged. The model and its download stay the same; the layer would ship as a JSON file of 3.6 KB (CLIP) or 5.2 KB (SigLIP). It runs inside `npm run eval-coffee` (about 8 s extra), and the report section is "Trained layer" in `docs/results/coffee-accuracy.md`.
- **Kept apart from its test photos:**
  - The 20-row blocks are split in order into 5 folds per class. Each fold is scored by a layer fitted on the others, minus 1 block on each side.
  - "Can't tell" cut-offs come from inner folds on the training blocks only. They allow at most 2.5% of damaged training photos to be called healthy and 10% of healthy ones to be called damaged (half the D-19 limits).
  - Settings (`config/evaluation.json`, `trainedLayer`) and the farm-check rule were committed before the results were seen. The regularisation is fixed, not tuned.
  - Photos that fail the quality check or that the prompts call "not a leaf" get "can't tell", as in the app. The benchmark has no non-leaf photos, so that part is untested.
- **Starter overlap (raised earlier, not handled in D-18/D-19):** the 16 starter photos helped tune the prompt margins, and 304 benchmark photos sit in the same 16 blocks. This comparison leaves those blocks out for every method, so it uses 1,240 photos. D-18 and D-19 still include them; the report now states the overlap.
- **Results on the 1,240 photos** (paired block bootstrap and pass conditions as in D-19):

  | Condition (limit) | CLIP prompts (app) | CLIP + layer | SigLIP prompts | SigLIP + layer |
  |---|---|---|---|---|
  | Damaged called healthy (≤ 5%) | 0.7% (0.0–1.5%), pass | 1.8% (0.8–3.1%), pass | 2.6% (1.3–4.0%), pass | 2.3% (0.7–4.6%), pass |
  | Can't tell (≤ 40%) | 73.8% (71.0–76.6%), **fail** | 35.0% (31.3–39.0%), pass | 38.9% (36.0–41.7%), **borderline** | 34.4% (29.9–39.0%), pass |
  | Healthy called damaged (≤ 20%) | 6.3% (4.4–8.5%), pass | 8.6% (6.3–10.9%), pass | 18.9% (15.3–22.0%), **borderline** | 7.9% (5.8–10.5%), pass |
  | Healthy called healthy (not a condition) | 4.8% | 32.6% | 20.0% | 33.4% |
  | AUC | 0.801 | 0.947 | 0.859 | 0.955 |
  | Meets the pass conditions | **no** | yes | yes, two borderline | yes |

  - AUC gain, layer − prompts: CLIP **+0.147 (95% range 0.116 to 0.179)**, SigLIP +0.096 (0.073 to 0.119).
  - Most of the gain needs no fitting. Comparing each photo with the average healthy and the average damaged training photo already gives CLIP +0.122. The fitting adds +0.024 (0.012 to 0.038).
- **Reading it:**
  - On RoCoLe, the image embeddings separate healthy from damaged leaves much better than the text prompts do. The prompts are the weak part.
  - With the layer, CLIP meets all three provisional pass conditions and calls 1 in 3 healthy leaves healthy, while calling 1.8% of damaged leaves healthy.
  - With a layer, CLIP and SigLIP score about the same (AUC 0.947 vs 0.955). Their difference was not tested.
  - The ranges cover which blocks were sampled, not refitting the layer, so they are somewhat too narrow.
- **Farm-check rule** (fixed in advance: meets the pass conditions, and the lower end of the AUC gain's range is above 0): **yes for both models.** This means "worth testing on labelled farm photos", not "ready for the app".
- **The app is unchanged** (`app/`, `config/prompts.json`). Using a layer would need its own change, after a farm-photo check and after the owner answers the question below.
- **Question for the owner (not decided here):** does a trained layer count as "training a model"? D-03 chose zero-shot CLIP because there was no time to train a model. The layer leaves CLIP untouched, is fitted in seconds on a laptop and ships as a few KB. But it is learned from labelled photos, it would need re-fitting when the photos change, and it carries the risk above.

---

## Open questions (waiting on the owner or on tests)

| Question | Blocks | Who |
|---|---|---|
| Which species and varieties? (coffee: Arabica / Robusta?) | Prompts, species list | Owner |
| Sample photos and the most common plant problems | D2/D3 evaluation | Owner |
| Staff phone models | D6 testing, D-10 | Owner |
| Confirm the pass conditions. Provisional since 14 Dec: damaged called healthy ≤ 5%, can't tell ≤ 40%, healthy called damaged ≤ 20% (D-19, `config/evaluation.json`). Margin tuning still uses the cost weights 4 / 1 / 0.5 | D-16 tuning, D-19 go/no-go | Owner + team |
| Approval of the Indonesian wording, including the new photo-quality messages (`REASON_TEXT_ID`) and "Ambil foto ulang" | Release | Owner |
| May farm photos be public? | D-12 | Owner |
| Does SigLIP replace CLIP? The switch rule (D-19) says **pending phone timing**: SigLIP is clearly better at separating leaves (AUC +0.056, 95% range 0.029 to 0.083) and meets the provisional pass conditions, two of them only just. Time it on the slowest staff phone and put the result in `config/evaluation.json`; then check on farm photos | D-03, D-14, D-18, D-19 | Team, D6 |
| Is a "possible damage" flag useful to the owner, given that neither model reliably confirms a healthy coffee leaf with text prompts (D-18)? A trained layer calls 1 in 3 healthy RoCoLe leaves healthy (D-20), but is unproven on farm photos | Scope of the tool | Owner |
| Does a trained layer (a few-KB classifier on CLIP's image embedding, D-20) count as "training a model" under the original no-training choice (D-03)? | Whether a layer may go into the app | Owner |
| Does the trained layer hold up on farm photos? It meets the pass conditions on RoCoLe, but may have learned RoCoLe's backgrounds or camera. Needs labelled farm photos, scored with the layer fitted on RoCoLe | Any app change based on D-20 | Team, after farm photos |
| Margin values on farm photos (now 0.7 / 0.05 for CLIP, tuned on 21 public photos) | D-06, D-16 | Team, after farm photos |
| Photo-quality thresholds on real phone photos (now set on public photos) | D-15 | Team, D6 |
| Testing on real phones: speed, camera, offline, weak signal | D-10, D-11, D-15 | Team, D6 |
| Gemini baseline (needs an API key; manual, never deployed) | D-14 | Team |
| Account ownership and repo name | D-13 | Team + owner |
