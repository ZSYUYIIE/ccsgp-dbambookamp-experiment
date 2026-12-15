// Checks for task 3.2 of add-banana-papaya-heads (run after eval/bp2-fit.mjs):
//   1. on a two-source toy case, the minimax choice differs from the pooled choice;
//   2. the chosen cell in lab/bp2/fit.json is the lowest worst-source Brier of its own grid;
//   3. refitting the chosen cell reproduces each candidate byte for byte;
//   4. trainedScores gives finite probabilities for every development row.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {trainedScores} from '../trained/trained-score.js';
import {mulberry32} from './stats.mjs';
import {loadDevPack} from './bp2-pack-load.mjs';
import {leaveOneSourceOut, chooseMinimax, choosePooled, summarise, fitWeightedLogistic, sampleWeights} from './bp2-heads.mjs';

const read = p => JSON.parse(fs.readFileSync(p));
const sel = read('config/crop-promotion.json').selection;

// 1. Toy: source A (200 photos) is separated by x2, which is constant in B (20 photos).
// Trained on A, a weakly penalised head leans on x2 and fails on B; pooled Brier hides that.
const rand = mulberry32(7), gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
const toy = [];
for (let i = 0; i < 200; i++) { const y = i % 2; toy.push({source: 'A', y, x: [y - .5 + gauss(), 2 * y - 1 + .1 * gauss()]}); }
for (let i = 0; i < 20; i++) { const y = i % 2; toy.push({source: 'B', y, x: [2 * (y - .5) + .5 * gauss(), 3]}); }
const cells = leaveOneSourceOut(toy, sel);
const mi = chooseMinimax(cells, ['A', 'B']), pi = choosePooled(cells, ['A', 'B']);
const show = i => 'l2 ' + cells[i].l2 + ' ' + cells[i].weighting + ' (Brier A ' + cells[i].folds.A.brier.toFixed(3) + ', B ' + cells[i].folds.B.brier.toFixed(3) + '; worst ' + summarise(cells[i], ['A', 'B']).maxBrier.toFixed(3) + ', pooled ' + summarise(cells[i], ['A', 'B']).pooledBrier.toFixed(3) + ')';
assert.notEqual(cells[mi].l2, cells[pi].l2, 'toy: minimax and pooled choices agree');
console.log('1. toy: minimax picks', show(mi), '| pooled picks', show(pi));

// 2-4 on the real fit.
const fit = read('lab/bp2/fit.json'), dev = read('lab/bp2/dev.json');
const {rows: packRows} = loadDevPack();
for (const [key, h] of Object.entries(fit.heads)) {
  const [model, crop] = key.split('-');
  const deciding = sel.sources[crop].filter(s => !(sel.reportOnly[crop] ?? []).includes(s));
  assert.deepEqual(h.deciding, deciding, key + ' deciding folds differ from config');
  const worst = h.grid.map(c => Math.max(...deciding.map(s => c.folds[s].brier)));
  worst.forEach((w, i) => assert(Math.abs(w - h.grid[i].maxBrier) < 1e-15, key + ' stored maxBrier differs'));
  const best = worst.indexOf(Math.min(...worst));
  assert.equal(h.chosen.cell, best, key + ' chosen cell is not the minimax cell');
  assert.equal(h.chosen.l2, h.grid[best].l2); assert.equal(h.chosen.weighting, h.grid[best].weighting);

  const text = fs.readFileSync(h.final.file, 'utf8'), head = JSON.parse(text);
  assert.deepEqual(Object.keys(head).sort(), ['b', 'temperature', 'w'], key + ' candidate is not {w, b, temperature}');
  assert.equal(head.temperature, h.temperature);
  const rows = dev.rows.filter(r => r.species === crop).map(r => ({x: packRows[r.packIndex][model], y: +(r.label === 'healthy'), source: r.source}));
  const refit = fitWeightedLogistic(rows.map(r => r.x), rows.map(r => r.y), sampleWeights(rows, h.chosen.weighting), {l2: h.chosen.l2});
  assert.equal(JSON.stringify({w: refit.w, b: refit.b, temperature: h.temperature}), text, key + ' refit does not reproduce the candidate');

  const p = dev.rows.map(r => trainedScores(packRows[r.packIndex][model], head).healthy);
  assert(p.every(v => Number.isFinite(v) && v >= 0 && v <= 1), key + ' non-finite probability');
  console.log('2-4.', key, '| chosen cell', best, 'l2', h.chosen.l2, h.chosen.weighting, 'worst Brier', h.chosen.maxBrier.toFixed(3), 'over', deciding.length, 'folds = fit.json | refit reproduces', h.final.file,
    '| trainedScores finite on all', p.length, 'development rows (min', Math.min(...p).toFixed(4) + ', max', Math.max(...p).toFixed(4) + ')');
}
console.log('all task 3.2 checks passed');
