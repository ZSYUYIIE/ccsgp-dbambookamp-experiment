// Scores every photo in data/labels.csv with the app's model (CLIP) and the
// comparison models (SigLIP), and reports for each model and species:
//   - agreement with the labels (on photos where the tool gave an answer)
//   - damaged called healthy: damaged leaves the tool called healthy (worst mistake)
//   - healthy called damaged
//   - healthy called healthy (a tool that never says "healthy" is safe but not useful)
//   - "can't tell" rate
//   - time per photo on this machine (not a phone)
// The photo-quality check (D5) runs first, as in the app.
//
// D3 margin tuning: the labelled photos are split in two halves (alternating
// within each species and label, in file-name order). Margins are tuned on
// the tuning half (cost weights in config/prompts.json, "tuning") and the
// results are reported on the held-out half, so the numbers are not measured
// on the photos the margins were picked on.
//
// Photos labelled "unsure" are not scored. Photos labelled "bad" (with a
// species) are reported separately: they should get "can't tell".
//
// Usage: node eval/run-eval.mjs [--models clip,siglip] [--labels data/labels.csv] [--photos data/photos]

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RawImage } from '@huggingface/transformers';
import { loadClip } from '../src/clip.js';
import { loadSiglip } from '../src/siglip.js';
import { buildPrompts, scoreImage, decide } from '../src/verdict.js';
import { measureQuality, checkQuality } from '../src/quality.js';
import { parseCsv, csvCell } from './csv.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : dflt;
};
const labelsPath = path.resolve(ROOT, arg('labels', 'data/labels.csv'));
const photoDir = path.resolve(ROOT, arg('photos', path.join(path.dirname(labelsPath), 'photos')));
const config = JSON.parse(await readFile(path.join(ROOT, 'config', 'prompts.json'), 'utf8'));

const MODELS = {
  clip: { ...config.model, load: loadClip },
  siglip: { ...config.compareModels.siglip, load: loadSiglip },
};
const modelKeys = arg('models', 'clip,siglip').split(',');

// ---------- photos ----------
const all = parseCsv(await readFile(labelsPath, 'utf8'));
const isLabelled = (p) => p.label === 'healthy' || p.label === 'stressed';
const photos = all.filter((p) => (isLabelled(p) || p.label === 'bad') && config.species[p.species]);
const skipped = all.length - photos.length;
const species = [...new Set(photos.map((p) => p.species))];

// Split: alternate within each species + label, in file-name order.
const strata = {};
for (const p of [...photos].sort((a, b) => a.file.localeCompare(b.file))) (strata[`${p.species}/${p.label}`] ??= []).push(p);
for (const list of Object.values(strata)) list.forEach((p, i) => (p.split = p.label === 'bad' ? 'bad' : i % 2 === 0 ? 'tune' : 'test'));

const nBad = photos.filter((p) => p.split === 'bad').length;
console.log(`${photos.length - nBad} labelled photos (${photos.filter((p) => p.split === 'tune').length} tuning, ` +
  `${photos.filter((p) => p.split === 'test').length} held-out)${nBad ? `, ${nBad} "bad" photos` : ''}` +
  `${skipped ? `; ${skipped} rows skipped (label unsure, or no known species)` : ''}\n`);

const images = [];
for (const p of photos) {
  const image = await RawImage.read(path.join(photoDir, p.file));
  images.push(image);
  p.quality = checkQuality(measureQuality(image), config.quality);
}
const rejected = photos.filter((p) => isLabelled(p) && !p.quality.ok);
console.log(`Photo-quality check: ${photos.length - nBad - rejected.length} / ${photos.length - nBad} labelled photos pass` +
  (rejected.length ? ` (rejected: ${rejected.map((p) => `${p.file} ${p.quality.reason}`).join(', ')})` : '') + '\n');

// ---------- scoring ----------
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '-');
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? Math.round(s[s.length >> 1]) : 0;
};

function verdicts(rows, margins) {
  return rows.map((r) => (r.quality.ok ? { ...r, ...decide(r.groupProbs, margins) } : { ...r, verdict: 'unsure', reason: r.quality.reason, gap: NaN }));
}

function counts(all) {
  const rows = all.filter(isLabelled);
  const damaged = rows.filter((r) => r.label === 'stressed');
  const healthy = rows.filter((r) => r.label === 'healthy');
  return {
    n: rows.length,
    answered: rows.filter((r) => r.verdict !== 'unsure').length,
    agree: rows.filter((r) => r.verdict === r.label).length,
    falseHealthy: damaged.filter((r) => r.verdict === 'healthy').length,
    damaged: damaged.length,
    falseStressed: healthy.filter((r) => r.verdict === 'stressed').length,
    trueHealthy: healthy.filter((r) => r.verdict === 'healthy').length,
    healthy: healthy.length,
    cantTell: rows.filter((r) => r.verdict === 'unsure').length,
  };
}

function summary(rows) {
  const c = counts(rows);
  return {
    photos: c.n,
    agreement: pct(c.agree, c.answered),
    'damaged called healthy': `${c.falseHealthy}/${c.damaged}`,
    'healthy called damaged': `${c.falseStressed}/${c.healthy}`,
    'healthy called healthy': `${c.trueHealthy}/${c.healthy}`,
    "can't tell": pct(c.cantTell, c.n),
    'ms/photo': median(rows.map((r) => r.ms)),
  };
}

// Compares two lists element by element (first difference decides).
function lessThan(a, b) {
  const i = a.findIndex((x, j) => x !== b[j]);
  return i > -1 && a[i] < b[i];
}

function tune(rows) {
  const w = config.tuning.cost;
  const tried = [];
  for (const hm of config.tuning.healthyMargins) {
    for (const sm of config.tuning.stressedMargins) {
      if (sm > hm) continue;
      const c = counts(verdicts(rows, { ...config.verdict, healthyMargin: hm, stressedMargin: sm }));
      const cost = w.falseHealthy * c.falseHealthy + w.falseStressed * c.falseStressed + w.cantTell * c.cantTell;
      // Equal cost: fewer damaged-called-healthy wins, then fewer "can't tell".
      tried.push({ hm, sm, key: [cost, c.falseHealthy, c.cantTell] });
    }
  }
  const bestKey = tried.reduce((b, t) => (lessThan(t.key, b) ? t.key : b), tried[0].key);
  const ties = tried.filter((t) => !lessThan(t.key, bestKey) && !lessThan(bestKey, t.key));
  // Still tied: take the middle of the tied range, so a margin doesn't sit
  // right next to a tuning photo's score.
  const middle = (xs) => [...new Set(xs)].sort((a, b) => a - b)[(new Set(xs).size - 1) >> 1];
  const hm = middle(ties.map((t) => t.hm));
  const sm = middle(ties.filter((t) => t.hm === hm).map((t) => t.sm));
  return { margins: { ...config.verdict, healthyMargin: hm, stressedMargin: sm }, cost: bestKey[0], tiedHealthy: [...new Set(ties.map((t) => t.hm))] };
}

const results = {};
for (const key of modelKeys) {
  const m = MODELS[key];
  if (!m) throw new Error(`Unknown model "${key}". Choose from: ${Object.keys(MODELS).join(', ')}`);
  console.log(`Loading ${m.id} (${m.dtype})…`);
  const model = await m.load({ modelId: m.id, revision: m.revision, device: 'cpu', dtype: m.dtype });
  console.log(`Loaded in ${(model.loadMs / 1000).toFixed(1)} s`);
  const prompts = {};
  for (const sp of species) {
    const list = buildPrompts(config, sp);
    const embs = await model.embedTexts(list.map((p) => p.text));
    prompts[sp] = list.map((p, i) => ({ ...p, emb: embs[i] }));
  }
  const rows = [];
  for (const [i, p] of photos.entries()) {
    const { emb, ms } = await model.embedImage(images[i]);
    const { groupProbs, promptScores } = scoreImage(emb, prompts[p.species], {
      logitScale: m.logitScale,
      logitBias: m.logitBias,
      scoring: m.scoring,
      groupMethod: config.verdict.groupMethod,
    });
    rows.push({ ...p, ms, groupProbs, ...groupProbs, topPrompt: promptScores[0].text });
    process.stdout.write('.');
  }
  console.log('\n');
  results[key] = rows;
}

// ---------- report ----------
const byModelAndSpecies = (fn) => {
  const table = {};
  for (const key of modelKeys) {
    table[`${key} all`] = fn(key, () => true);
    for (const sp of species) table[`${key} ${sp}`] = fn(key, (r) => r.species === sp);
  }
  return table;
};

if (results.clip) {
  const v = config.verdict;
  console.log(`== 1. App settings now (CLIP, healthyMargin ${v.healthyMargin}, stressedMargin ${v.stressedMargin}, notLeafMax ${v.notLeafMax}), all photos`);
  const rows = verdicts(results.clip, v);
  const table = { all: summary(rows) };
  for (const sp of species) table[sp] = summary(rows.filter((r) => r.species === sp));
  console.table(table);
}

console.log('== 2. D3 tuning: margins picked on the tuning half');
const tuned = {};
const tuneTable = {};
for (const key of modelKeys) {
  const best = tune(results[key].filter((r) => r.split === 'tune'));
  tuned[key] = best.margins;
  tuneTable[key] = {
    healthyMargin: best.margins.healthyMargin,
    stressedMargin: best.margins.stressedMargin,
    cost: best.cost,
    'equally good healthyMargins': `${Math.min(...best.tiedHealthy)}–${Math.max(...best.tiedHealthy)}`,
    ...summary(verdicts(results[key].filter((r) => r.split === 'tune'), best.margins)),
  };
}
console.table(tuneTable);
const w = config.tuning.cost;
console.log(`   cost = ${w.falseHealthy} × damaged called healthy + ${w.falseStressed} × healthy called damaged + ${w.cantTell} × can't tell\n`);

console.log('== 3. CLIP vs SigLIP on the held-out half, each with its tuned margins');
console.log('   (photos the margins were NOT tuned on; small set, public photos, so treat as a rough comparison)');
console.table(byModelAndSpecies((key, f) => summary(verdicts(results[key].filter((r) => r.split === 'test' && f(r)), tuned[key]))));

console.log('== 4. Same, all photos (tuning + held-out), for reference');
console.table(byModelAndSpecies((key, f) => summary(verdicts(results[key].filter(f), tuned[key]))));
console.log('Time per photo is measured on this machine (Node, CPU), not on a phone.\n');

if (nBad) {
  console.log('== "bad" photos (should get "can\'t tell")');
  const table = {};
  for (const key of modelKeys) {
    const rows = verdicts(results[key].filter((r) => r.split === 'bad'), tuned[key]);
    table[key] = {
      photos: rows.length,
      "can't tell": rows.filter((r) => r.verdict === 'unsure').length,
      'by quality check': rows.filter((r) => !r.quality.ok).length,
      'by the model': rows.filter((r) => r.quality.ok && r.verdict === 'unsure').length,
    };
  }
  console.table(table);
}

// Per-photo CSVs for the team to look through.
await mkdir(path.join(ROOT, 'results'), { recursive: true });
const cols = ['file', 'species', 'label', 'split', 'verdict', 'reason', 'gap', 'healthy', 'stressed', 'not_leaf', 'topPrompt', 'ms'];
for (const key of modelKeys) {
  const m = MODELS[key];
  const rows = verdicts(results[key], tuned[key]);
  const out = path.join(ROOT, 'results', `${key}-${m.dtype}-tuned.csv`);
  const header = `# ${m.id} ${m.dtype}; tuned healthyMargin ${tuned[key].healthyMargin}, stressedMargin ${tuned[key].stressedMargin}`;
  await writeFile(out, [header, cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n');
  console.log(`Per-photo results: ${path.relative(ROOT, out)}`);
}
