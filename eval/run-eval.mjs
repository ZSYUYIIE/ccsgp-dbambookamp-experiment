// Runs every photo in data/labels.csv through CLIP and reports:
//   - agreement with the labels (on photos where the tool gave an answer)
//   - false "healthy": damaged leaves the tool called healthy (worst mistake)
//   - false "stressed": healthy leaves the tool called damaged
//   - "can't tell" rate
//   - time per photo on this machine
// It also prints a margin sweep for D3. Photos labelled "unsure" are skipped.
//
// Usage: node eval/run-eval.mjs [--dtype q8] [--labels data/labels.csv]

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadClip } from '../src/clip.js';
import { buildPrompts, scoreImage, decide } from '../src/verdict.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : dflt;
};
const dtype = arg('dtype', 'q8');
const labelsPath = path.resolve(ROOT, arg('labels', 'data/labels.csv'));
const photoDir = path.join(path.dirname(labelsPath), 'photos');

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

function summarise(rows) {
  const scored = rows.filter((r) => r.label === 'healthy' || r.label === 'stressed');
  const damaged = scored.filter((r) => r.label === 'stressed');
  const healthy = scored.filter((r) => r.label === 'healthy');
  const answered = scored.filter((r) => r.verdict !== 'unsure');
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '-');
  return {
    photos: scored.length,
    agreement: pct(answered.filter((r) => r.verdict === r.label).length, answered.length),
    falseHealthy: `${damaged.filter((r) => r.verdict === 'healthy').length}/${damaged.length}`,
    falseStressed: `${healthy.filter((r) => r.verdict === 'stressed').length}/${healthy.length}`,
    cantTell: pct(scored.filter((r) => r.verdict === 'unsure').length, scored.length),
  };
}

const config = JSON.parse(await readFile(path.join(ROOT, 'config', 'prompts.json'), 'utf8'));
const photos = parseCsv(await readFile(labelsPath, 'utf8'));
const species = [...new Set(photos.map((p) => p.species))];

console.log(`Loading ${config.model.id} (${dtype})…`);
const clip = await loadClip({ modelId: config.model.id, revision: config.model.revision, device: 'cpu', dtype });
console.log(`Loaded in ${(clip.loadMs / 1000).toFixed(1)} s\n`);

const promptsBySpecies = {};
for (const sp of species) {
  const prompts = buildPrompts(config, sp);
  const embs = await clip.embedTexts(prompts.map((p) => p.text));
  promptsBySpecies[sp] = prompts.map((p, i) => ({ ...p, emb: embs[i] }));
}

// Embed each photo once; scoring with different settings is cheap.
const embedded = [];
for (const p of photos) {
  const { emb, ms } = await clip.embedImage(path.join(photoDir, p.file));
  embedded.push({ ...p, emb, ms });
  process.stdout.write('.');
}
console.log('\n');

function run(groupMethod, verdictCfg) {
  return embedded.map((p) => {
    const { groupProbs, promptScores } = scoreImage(p.emb, promptsBySpecies[p.species], {
      logitScale: config.model.logitScale,
      groupMethod,
    });
    return { ...p, ...groupProbs, ...decide(groupProbs, verdictCfg), topPrompt: promptScores[0].text };
  });
}

const v = config.verdict;
const results = { max: run('max', v), mean: run('mean', v) };

for (const method of ['max', 'mean']) {
  const tag = method === v.groupMethod ? ' (current setting)' : '';
  console.log(`== groupMethod "${method}"${tag}, healthyMargin ${v.healthyMargin}, stressedMargin ${v.stressedMargin}, notLeafMax ${v.notLeafMax}`);
  const table = { all: summarise(results[method]) };
  for (const sp of species) table[sp] = summarise(results[method].filter((r) => r.species === sp));
  console.table(table);
}

const times = embedded.map((p) => p.ms).sort((a, b) => a - b);
console.log(`Time per photo on this machine (not a phone): median ${Math.round(times[times.length >> 1])} ms\n`);

console.log(`== Margin sweep, groupMethod "${v.groupMethod}", all species`);
console.log('   WARNING: tuned and measured on the same photos, so real results will be worse.');
const sweep = [];
for (const sm of [0, 0.1, 0.2, 0.3]) {
  for (const hm of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6]) {
    const s = summarise(run(v.groupMethod, { ...v, healthyMargin: hm, stressedMargin: sm }));
    sweep.push({ healthyMargin: hm, stressedMargin: sm, falseHealthy: s.falseHealthy, falseStressed: s.falseStressed, cantTell: s.cantTell });
  }
}
console.table(sweep);

// Per-photo CSV for the team to look through.
await mkdir(path.join(ROOT, 'results'), { recursive: true });
const cols = ['file', 'species', 'label', 'verdict', 'reason', 'gap', 'healthy', 'stressed', 'not_leaf', 'topPrompt', 'ms'];
const cell = (x) => (typeof x === 'number' ? x.toFixed(3) : /[",\n]/.test(String(x ?? '')) ? `"${String(x).replace(/"/g, '""')}"` : String(x ?? ''));
const out = path.join(ROOT, 'results', `clip-${dtype}-${v.groupMethod}.csv`);
await writeFile(out, [cols.join(','), ...results[v.groupMethod].map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n');
console.log(`Per-photo results: ${path.relative(ROOT, out)}`);
