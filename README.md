# Plant health checker: D1 test tools

The AI checker (solution #2) for D'Bamboo Kamp. It is separate from the experiment website.

This folder holds the **D1 test tools**, not the final app:

| Path | What it is |
|---|---|
| `test-page/` | A browser page for team phones. It loads CLIP, checks one photo or many, shows the scores and exports a CSV. |
| `eval/run-eval.mjs` | Runs the labelled photo set through CLIP on a laptop and prints the results and a margin sweep. |
| `eval/fetch-photos.mjs` | Downloads the public starter photos (42 photos: coffee, tomato, bell pepper). |
| `config/prompts.json` | The prompts for each species and the verdict settings. **Edit this file to change prompts.** |
| `src/verdict.js` | Scoring and verdict logic, plus the draft Indonesian text. The test page, the evaluation script and the future app all share it. |
| `src/clip.js` | Loads CLIP's vision and text parts and turns images and text into embeddings. |
| `data/labels.csv` | One row per photo: species and label (`healthy`, `stressed` or `unsure`). |

## Setup

```bash
npm install
node eval/fetch-photos.mjs   # downloads data/photos/ (not committed, see data/ATTRIBUTION.md)
node eval/run-eval.mjs       # first run downloads the CLIP files (~155 MB at q8)
```

To open the test page on a laptop, run `node scripts/serve.mjs` and go to http://localhost:8765/test-page/.

To test on phones, publish the repo with GitHub Pages and open `https://<user>.github.io/<repo>/test-page/`. WebGPU only works over HTTPS. The page works without the sample photos: use "Pick several photos" with the team's own photos.

## How the verdict works

1. Each species has 5 "healthy" prompts and 5 "stressed" prompts. All species share 5 "not a leaf" prompts.
2. CLIP scores the photo against every prompt. Each group takes its best-matching prompt (`groupMethod: "max"`), so a group can't win just by having more prompts. A softmax over the three group scores then gives probabilities for healthy, stressed and not a leaf.
3. `gap = (healthy - stressed) / (healthy + stressed)`. The verdict is:
   - **Terlihat sehat** if `gap >= healthyMargin`
   - **Ada tanda stres/kerusakan** if `gap <= -stressedMargin`
   - **Tidak dapat dipastikan** otherwise, or if not-a-leaf is at least `notLeafMax`

   `healthyMargin` is set higher on purpose, because calling a damaged leaf healthy is the worst mistake.

## D1 results (11 Dec 2026, starter public photos, settings in prompts.json)

41 labelled photos. One photo is marked `unsure` and left out: PlantDoc labels it healthy, but the leaf shows yellow mottling. The model and prompts are the same in both runs.

| Run | Agreement* | Damaged called healthy | Healthy called damaged | Can't tell | Time per photo |
|---|---|---|---|---|---|
| Node (laptop, q8) | 80% | 2 / 21 | 4 / 20 | 27% | 45 ms |
| Browser (headless Chrome, WASM q8) | 78% | 2 / 21 | 4 / 20 | 34% | ~200 ms |

\*Agreement only counts photos where the tool gave an answer.

What this does and doesn't show:
- **These numbers say little about real farm photos.** The set is tiny, and the margins were set on the same photos they are measured on. The photos come from Ecuador (coffee) and the web (tomato, pepper), not from the farm.
- **The browser and Node results differ** because they resize images slightly differently. Tune the margins (D3) on CSVs exported from the test page on a real phone, not on the Node output.
- **The worst errors to look at:**
  - `coffee-red-spider-mite-895.jpg` was called healthy. The mite damage is small and the photo is mostly ground and healthy leaves. This is why we ask for one leaf close-up.
  - The yellow-mottled pepper leaf was also called healthy, so CLIP may miss diffuse yellowing.
- **Several "healthy" tomato photos were called stressed.** At least one is a studio photo on a white background. The farm's photos will look different.

## Next steps (D1/D2)

1. Open the test page on every team phone. Note the load time (first time and cached), the time per photo, and whether WebGPU is available.
2. Photograph real coffee, chili and tomato leaves at the farm: healthy and damaged, in sun and shade. Add them to `data/photos/` and `data/labels.csv`. Where the team isn't sure, use the `unsure` label instead of guessing.
3. Agree the pass/fail target with the owner before tuning. For example: at most X% of damaged leaves called healthy, and at most Y% "can't tell".
4. D2: add SigLIP and the Gemini baseline to the comparison. SigLIP needs its own scoring (sigmoid, not softmax).

## Known D1 shortcuts, to fix in the real app (D4)

- Transformers.js and the ONNX Runtime `.wasm` files load from the jsDelivr CDN, so the page does **not** work offline. The app must bundle the library and host the `.wasm` files itself.
- The text model is downloaded so prompts can be edited live. The app will ship precomputed text embeddings and only the vision model (89 MB at q8).
