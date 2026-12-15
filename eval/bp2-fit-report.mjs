// Writes docs/results/banana-papaya-heads-fit.md from lab/bp2/fit.json, dev.json
// and locked.json (add-banana-papaya-heads, tasks 3.1-3.3). Development data only.
import fs from 'node:fs';
import {verifyLocked} from './bp2-lock.mjs';

const read = p => JSON.parse(fs.readFileSync(p));
const fit = read('lab/bp2/fit.json'), dev = read('lab/bp2/dev.json'), lock = verifyLocked();
const short = {
  'Project-AgML/BananaLSD_leaf_disease_classification': 'BananaLSD',
  'Project-AgML/banana_disease_classification_tanzania': 'Tanzania',
  'raajshekhar/blade-banana-leaf-agricultural-disease-evaluation': 'BLADE',
  'Project-AgML/banana_leaf_disease_classification': 'AgML banana (incl. Bintan banana)',
  'Project-AgML/papaya_leaf_disease_detection': 'BDPapayaLeaf',
  'atkiyamaisha/multi-crop-leaf-disease-dataset': 'Agri-Vision4',
  'Project-AgML/papaya_leaf_disease_classification_bangladesh': 'AgML Bangladesh papaya (orchard, incl. Bintan papaya)',
};
const f = x => x == null ? '–' : x.toFixed(3);

let md = '# Banana and papaya heads: source-held-out fit\n\n';
md += 'OpenSpec change `add-banana-papaya-heads`, tasks 3.1–3.3. **Development data only.** No confirmation photo has been chosen or scored, so nothing here says whether a head passes the gate. Written by `eval/bp2-fit-report.mjs` from `lab/bp2/fit.json`.\n\n';
md += '## Method\n\n';
md += '- **Data.** ' + dev.rows.length.toLocaleString('en') + ' development photos from the handoff pack (`lab/bp2/dev.json`); ' + dev.dropped.total + ' photos listed in `lab/banana-papaya/excluded.json` are dropped. Banana has 4 sources and papaya 3.\n';
md += '- **Heads.** Plain L2 logistic regression on the frozen features (MobileNetV2 1,280, SigLIP 768), in plain JavaScript (`eval/bp2-heads.mjs`). Output `{w, b, temperature}`, scored by `trained/trained-score.js`. No existing head, encoder or app file changes.\n';
md += '- **Selection.** Leave one source out over L2 {' + fit.rules.l2.join(', ') + '} × weighting {per photo, per source}. The chosen setting has the lowest worst held-out Brier. Temperature is fitted on that setting\'s pooled out-of-fold logits, then the head is refitted on every development source.\n';
md += '- **Agri-Vision4.** Its papaya fold is held out and shown below, but it does not drive the papaya choice or the temperature. Its photos are cut-outs that both models saw on black, which is not phone-like (`docs/results/banana-papaya-background.md`). Its photos are trained on as they are; the background-test composites are never used.\n';
md += '- **Brier** is the mean squared error of the healthy probability per photo (lower is better; 0.25 = always 50%). **AUC** is the chance that a healthy leaf scores above a damaged one (0.5 = guessing).\n\n';

for (const [key, h] of Object.entries(fit.heads)) {
  md += '## ' + h.crop[0].toUpperCase() + h.crop.slice(1) + ', ' + h.model + '\n\n';
  md += 'Chosen: **L2 ' + h.chosen.l2 + ', ' + (h.chosen.weighting === 'perPhoto' ? 'per photo' : 'per source') + '**, worst held-out Brier ' + f(h.chosen.maxBrier) + '; temperature ' + h.temperature.toFixed(3) + '. ';
  md += h.pooledChoice.sameAsChosen ? 'Pooled Brier would have chosen the same setting.\n\n' : 'Pooled Brier would have chosen L2 ' + h.pooledChoice.l2 + ', ' + (h.pooledChoice.weighting === 'perPhoto' ? 'per photo' : 'per source') + ' (worst ' + f(h.pooledChoice.maxBrier) + ').\n\n';
  md += '| Held-out source | Role | Healthy / damaged | Brier | AUC | Brier after temperature |\n|---|---|---|---|---|---|\n';
  for (const s of h.sources) {
    const c = h.grid[h.chosen.cell].folds[s], t = h.chosenFoldsAtTemperature[s];
    md += '| ' + short[s] + ' | ' + (h.deciding.includes(s) ? 'decides' : 'information only') + ' | ' + c.healthy + ' / ' + c.damaged + ' | ' + f(c.brier) + ' | ' + f(c.auc) + ' | ' + f(t.brier) + ' |\n';
  }
  md += '\nWorst held-out Brier for every setting (deciding folds):\n\n| L2 | Per photo | Per source |\n|---|---|---|\n';
  for (const l2 of fit.rules.l2) md += '| ' + l2 + ' | ' + ['perPhoto', 'perSource'].map(w => { const c = h.grid.find(g => g.l2 === l2 && g.weighting === w); return (c === h.grid[h.chosen.cell] ? '**' + f(c.maxBrier) + '**' : f(c.maxBrier)); }).join(' | ') + ' |\n';
  md += '\n';
}
md += '## Locked\n\n`lab/bp2/locked.json` (' + lock.lockedAt.slice(0, 10) + '), SHA-256 with line endings normalised:\n\n';
md += '- `config/crop-promotion.json`: `' + lock.config + '`\n';
for (const [file, sha] of Object.entries(lock.candidates)) md += '- `' + file + '`: `' + sha + '`\n';
md += '\nThe confirmation script (task 5.1) must call `verifyLocked()` from `eval/bp2-lock.mjs` first; `node eval/bp2-lock.mjs --check` shows that a one-byte change to a candidate is refused.\n\n';
md += '## Reading this\n\n';
md += '- These are held-out-source numbers on development data that has already informed earlier decisions. They are not the gate. The gate is applied once, on untouched confirmation photos (tasks 4.1–5.1).\n';
md += '- All papaya sources are from Bangladesh, and the deciding papaya choice rests on two folds.\n';
md += '- MobileNetV2 papaya is chosen at the strongest penalty in the grid, which keeps its probabilities near the middle. Its held-out papaya AUCs (' + Object.values(fit.heads['v2-papaya'].grid[fit.heads['v2-papaya'].chosen.cell].folds).map(c => f(c.auc)).join(', ') + ') are all below the 0.80 that the gate asks of the lower end of the confirmation AUC range.\n';
fs.writeFileSync('docs/results/banana-papaya-heads-fit.md', md);
console.log('wrote docs/results/banana-papaya-heads-fit.md');
