// Source-held-out fit of the banana and papaya heads (OpenSpec change
// add-banana-papaya-heads, task 3.2). Rules: config/crop-promotion.json
// selection. Data: lab/bp2/dev.json (eval/bp2-data.mjs) and the pack features.
//   node eval/bp2-fit.mjs   writes lab/bp2/fit.json and lab/bp2/candidates/{v2,sig}-{banana,papaya}.json
// Each candidate is {w, b, temperature}, the form trained/trained-score.js trainedScores takes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadDevPack} from './bp2-pack-load.mjs';
import {leaveOneSourceOut, summarise, chooseMinimax, choosePooled, fitTemperature, fitWeightedLogistic, sampleWeights, scoreFold} from './bp2-heads.mjs';

const read = p => JSON.parse(fs.readFileSync(p));
const sel = read('config/crop-promotion.json').selection;
const dev = read('lab/bp2/dev.json');
const {pack, rows: packRows} = loadDevPack();
for (const [k, v] of Object.entries(dev.pack)) assert.equal(pack.files[k].sha256, v, 'dev.json was built from another pack');
const models = {v2: 'MobileNetV2 (Quick check)', sig: 'SigLIP (Detailed check)'};
const out = {
  _readme: 'Leave-one-source-out fit for add-banana-papaya-heads (eval/bp2-fit.mjs). Per crop and model: every grid cell with each held-out source\'s Brier and AUC at temperature 1, the chosen cell (lowest worst-source Brier over the deciding folds), the pooled-Brier choice for comparison only, the temperature fitted on the chosen cell\'s pooled out-of-fold logits, and the final refit on all development sources.',
  rules: {l2: sel.l2, weighting: sel.weighting, weightingDefinition: sel._weighting, scoring: sel._scoring, reportOnly: sel.reportOnly},
  agriVision4: 'Papaya fold atkiyamaisha/multi-crop-leaf-disease-dataset (Agri-Vision4) is held out and reported but does not drive the choice or the temperature: its photos are cut-outs both models saw on black, not phone-like (docs/results/banana-papaya-background.md). Its photos are used as they are in the other folds\' training and in the final refit; the background-test composites are never used.',
  heads: {},
};
fs.mkdirSync('lab/bp2/candidates', {recursive: true});

for (const model of Object.keys(models)) for (const crop of Object.keys(sel.sources)) {
  const t0 = Date.now();
  const rows = dev.rows.filter(r => r.species === crop).map(r => {
    assert.equal(packRows[r.packIndex].sha256, r.sha256);
    return {x: packRows[r.packIndex][model], y: +(r.label === 'healthy'), source: r.source};
  });
  const sources = sel.sources[crop], reportOnly = sel.reportOnly[crop] ?? [];
  const deciding = sources.filter(s => !reportOnly.includes(s));
  assert(deciding.length >= 2, crop + ' has fewer than two deciding sources: not eligible');
  const cells = leaveOneSourceOut(rows, sel);
  const ci = chooseMinimax(cells, deciding), pi = choosePooled(cells, deciding), chosen = cells[ci];

  // Temperature on the chosen cell's pooled out-of-fold logits from the deciding folds.
  const oofZ = deciding.flatMap(s => chosen.folds[s].oof), oofY = deciding.flatMap(s => rows.filter(r => r.source === s).map(r => r.y));
  const temperature = fitTemperature(oofZ, oofY);
  const atTemperature = Object.fromEntries(sources.map(s => [s, scoreFold(chosen.folds[s].oof, rows.filter(r => r.source === s).map(r => r.y), temperature)]));

  // Refit on every development source with the chosen setting.
  const fit = fitWeightedLogistic(rows.map(r => r.x), rows.map(r => r.y), sampleWeights(rows, chosen.weighting), {l2: chosen.l2});
  const head = {w: fit.w, b: fit.b, temperature};
  const file = 'lab/bp2/candidates/' + model + '-' + crop + '.json';
  fs.writeFileSync(file, JSON.stringify(head));

  const strip = c => ({l2: c.l2, weighting: c.weighting, ...summarise(c, deciding), folds: Object.fromEntries(Object.entries(c.folds).map(([s, f]) => [s, {n: f.n, healthy: f.healthy, damaged: f.damaged, brier: f.brier, auc: f.auc, steps: f.steps, gradNorm: f.gradNorm}]))});
  out.heads[model + '-' + crop] = {
    model: models[model], crop, sources, deciding, reportOnly,
    n: {photos: rows.length, healthy: rows.filter(r => r.y).length, damaged: rows.filter(r => !r.y).length},
    grid: cells.map(strip),
    chosen: {cell: ci, l2: chosen.l2, weighting: chosen.weighting, ...summarise(chosen, deciding)},
    pooledChoice: {cell: pi, l2: cells[pi].l2, weighting: cells[pi].weighting, ...summarise(cells[pi], deciding), sameAsChosen: pi === ci},
    temperature, chosenFoldsAtTemperature: atTemperature,
    final: {file, photos: rows.length, steps: fit.steps, gradNorm: fit.gradNorm},
  };
  const f2 = x => x.toFixed(3);
  console.log(model, crop, 'chosen l2', chosen.l2, chosen.weighting, 'max Brier', f2(summarise(chosen, deciding).maxBrier), '| pooled choice l2', cells[pi].l2, cells[pi].weighting, '| T', temperature.toFixed(3), '| folds', sources.map(s => s.split('/').pop() + ' B' + f2(chosen.folds[s].brier) + ' A' + f2(chosen.folds[s].auc)).join(', '), '|', ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
fs.writeFileSync('lab/bp2/fit.json', JSON.stringify(out, null, 2));
console.log('wrote lab/bp2/fit.json and', Object.keys(out.heads).length, 'candidates');
