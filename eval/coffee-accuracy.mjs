// Coffee accuracy (OpenSpec change evaluate-coffee-accuracy, capability
// model-evaluation). Runs every photo in the coffee benchmark through the
// same steps as the app: the photo-quality check first, then the model with
// the margins the app (CLIP) or the test page (SigLIP) uses today.
//
// Writes:
//   docs/results/coffee-accuracy.md   the report (committed)
//   results/coffee-<model>.csv        one row per photo (not committed)
//   results/cache/                    image embeddings + quality measurements,
//                                     so a re-run after a settings change is fast
//
// Usage: npm run eval-coffee [-- --models clip,siglip] [--labels data/coffee-benchmark/labels.csv]

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RawImage } from '@huggingface/transformers';
import { loadClip } from '../src/clip.js';
import { loadSiglip } from '../src/siglip.js';
import { buildPrompts, scoreImage, decide } from '../src/verdict.js';
import { measureQuality, checkQuality } from '../src/quality.js';
import { parseCsv, csvCell } from './csv.mjs';
import { auc, blockResamples, range95, judge, switchDecision } from './stats.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : dflt;
};
const labelsPath = path.resolve(ROOT, arg('labels', 'data/coffee-benchmark/labels.csv'));
const photoDir = path.join(path.dirname(labelsPath), 'photos');
const CACHE = path.join(ROOT, 'results', 'cache');
const REPORT = path.join(ROOT, 'docs', 'results', 'coffee-accuracy.md');
const config = JSON.parse(await readFile(path.join(ROOT, 'config', 'prompts.json'), 'utf8'));
// Pass conditions, switch rule and bootstrap settings (decide-coffee-model).
const evalConfig = JSON.parse(await readFile(path.join(ROOT, 'config', 'evaluation.json'), 'utf8'));
const BLOCK = evalConfig.bootstrap.blockSize;

const MODELS = {
  clip: { ...config.model, name: 'CLIP', role: 'in the app', verdict: config.verdict, load: loadClip },
  siglip: {
    ...config.compareModels.siglip,
    name: 'SigLIP',
    role: 'candidate',
    verdict: { ...config.verdict, ...config.compareModels.siglip.verdict },
    load: loadSiglip,
  },
};
const modelKeys = arg('models', 'clip,siglip').split(',');
for (const k of modelKeys) if (!MODELS[k]) throw new Error(`Unknown model "${k}"`);

// ---------- photos ----------
const photos = parseCsv(await readFile(labelsPath, 'utf8')).filter((p) => p.label === 'healthy' || p.label === 'stressed');
for (const p of photos) p.row = Number(p.source.match(/row (\d+)/)?.[1] ?? NaN);
const DAMAGE = { coffee___rust: 'rust', coffee___red_spider_mite: 'red spider mite', coffee___healthy: 'healthy' };
const damageType = (p) => DAMAGE[p.source_class] ?? p.source_class;
console.log(`${photos.length} photos (${photos.filter((p) => p.label === 'healthy').length} healthy, ${photos.filter((p) => p.label === 'stressed').length} damaged)`);

// ---------- cache ----------
await mkdir(CACHE, { recursive: true });
const cacheFile = (name) => path.join(CACHE, `${name.replace(/[^a-z0-9.-]+/gi, '_')}.json`);
async function loadCache(name) {
  return existsSync(cacheFile(name)) ? JSON.parse(await readFile(cacheFile(name), 'utf8')) : {};
}
const toB64 = (f32) => Buffer.from(f32.buffer, f32.byteOffset, f32.byteLength).toString('base64');
const fromB64 = (s) => {
  const b = Buffer.from(s, 'base64');
  return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
};

const qualityCache = await loadCache('quality-' + path.relative(ROOT, labelsPath));
const embCache = {};
const modelKey = (m) => `${m.id}@${m.revision}-${m.dtype}`;
for (const k of modelKeys) embCache[k] = await loadCache(`emb-${modelKey(MODELS[k])}`);

const missing = photos.filter((p) => !qualityCache[p.file] || modelKeys.some((k) => !embCache[k][p.file]));
if (missing.length) {
  const loaded = {};
  for (const k of modelKeys) {
    if (photos.every((p) => embCache[k][p.file])) continue;
    const m = MODELS[k];
    console.log(`Loading ${m.id} (${m.dtype})…`);
    loaded[k] = await m.load({ modelId: m.id, revision: m.revision, device: 'cpu', dtype: m.dtype });
  }
  console.log(`Measuring ${missing.length} photos…`);
  for (const [i, p] of missing.entries()) {
    const image = await RawImage.read(path.join(photoDir, p.file));
    qualityCache[p.file] ??= measureQuality(image);
    for (const [k, model] of Object.entries(loaded)) {
      if (embCache[k][p.file]) continue;
      const { emb, ms } = await model.embedImage(image);
      embCache[k][p.file] = { emb: toB64(emb), ms: Math.round(ms) };
    }
    if (i % 50 === 49 || i === missing.length - 1) {
      process.stdout.write(` ${i + 1}`);
      await writeFile(cacheFile('quality-' + path.relative(ROOT, labelsPath)), JSON.stringify(qualityCache));
      for (const k of Object.keys(loaded)) await writeFile(cacheFile(`emb-${modelKey(MODELS[k])}`), JSON.stringify(embCache[k]));
    }
  }
  console.log();
} else {
  console.log('All embeddings and quality measurements come from the cache.');
}

// Text embeddings are cheap; recompute so prompt edits always take effect.
const promptsBy = {};
{
  for (const k of modelKeys) {
    const m = MODELS[k];
    const model = await m.load({ modelId: m.id, revision: m.revision, device: 'cpu', dtype: m.dtype });
    const list = buildPrompts(config, 'coffee');
    const embs = await model.embedTexts(list.map((p) => p.text));
    promptsBy[k] = list.map((p, i) => ({ ...p, emb: embs[i] }));
  }
}

// ---------- scoring ----------
function score(k) {
  const m = MODELS[k];
  return photos.map((p) => {
    const quality = checkQuality(qualityCache[p.file], config.quality);
    const { emb, ms } = embCache[k][p.file];
    const { groupProbs, promptScores } = scoreImage(fromB64(emb), promptsBy[k], {
      logitScale: m.logitScale,
      logitBias: m.logitBias,
      scoring: m.scoring,
      groupMethod: config.verdict.groupMethod,
    });
    return { ...p, ms, quality, groupProbs, topPrompt: promptScores[0].text };
  });
}

function apply(rows, margins) {
  return rows.map((r) => {
    const d = decide(r.groupProbs, margins);
    return r.quality.ok ? { ...r, ...d } : { ...r, verdict: 'unsure', reason: r.quality.reason, gap: d.gap };
  });
}

// 95% Wilson interval.
function wilson(k, n) {
  if (!n) return null;
  const z = 1.96, p = k / n;
  const den = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return { k, n, p, lo: Math.max(0, mid - half), hi: Math.min(1, mid + half) };
}

// AUC of the gap (healthy positive) is auc() in eval/stats.mjs.

function metrics(rows) {
  const healthy = rows.filter((r) => r.label === 'healthy');
  const damaged = rows.filter((r) => r.label === 'stressed');
  const said = (list, v) => list.filter((r) => r.verdict === v).length;
  const saidHealthy = rows.filter((r) => r.verdict === 'healthy');
  const saidDamaged = rows.filter((r) => r.verdict === 'stressed');
  const passed = rows.filter((r) => r.quality.ok);
  const types = {};
  for (const r of damaged) (types[damageType(r)] ??= []).push(r);
  return {
    n: rows.length,
    healthyN: healthy.length,
    damagedN: damaged.length,
    damagedCalledHealthy: wilson(said(damaged, 'healthy'), damaged.length),
    damagedCalledDamaged: wilson(said(damaged, 'stressed'), damaged.length),
    damagedCantTell: wilson(said(damaged, 'unsure'), damaged.length),
    healthyCalledHealthy: wilson(said(healthy, 'healthy'), healthy.length),
    healthyCalledDamaged: wilson(said(healthy, 'stressed'), healthy.length),
    healthyCantTell: wilson(said(healthy, 'unsure'), healthy.length),
    cantTell: wilson(said(rows, 'unsure'), rows.length),
    healthyAnswerRight: wilson(saidHealthy.filter((r) => r.label === 'healthy').length, saidHealthy.length),
    damagedAnswerRight: wilson(saidDamaged.filter((r) => r.label === 'stressed').length, saidDamaged.length),
    qualityRejected: rows.filter((r) => !r.quality.ok).length,
    cantTellReasons: Object.fromEntries(
      [...new Set(rows.filter((r) => r.verdict === 'unsure').map((r) => r.reason))].map((x) => [x, rows.filter((r) => r.verdict === 'unsure' && r.reason === x).length]),
    ),
    auc: auc(passed.filter((r) => r.label === 'healthy').map((r) => r.gap), passed.filter((r) => r.label === 'stressed').map((r) => r.gap)),
    byType: Object.fromEntries(
      Object.entries(types).map(([t, list]) => [t, { n: list.length, healthy: said(list, 'healthy'), damaged: said(list, 'stressed'), unsure: said(list, 'unsure') }]),
    ),
    medianMs: [...rows.map((r) => r.ms)].sort((a, b) => a - b)[rows.length >> 1],
  };
}

// ---------- coffee-tuned margins (information only) ----------
// Blocks of BLOCK (20) consecutive rows within each class; even blocks tune,
// odd blocks test. The bootstrap below uses the same blocks.
const classStart = {};
for (const p of photos) classStart[p.source_class] = Math.min(classStart[p.source_class] ?? Infinity, p.row);
for (const p of photos) p.block = Math.floor((p.row - classStart[p.source_class]) / BLOCK);
for (const p of photos) p.part = p.block % 2 === 0 ? 'tune' : 'test';

function tune(rows, base) {
  const w = config.tuning.cost;
  let best = null;
  for (const hm of config.tuning.healthyMargins) {
    for (const sm of config.tuning.stressedMargins) {
      if (sm > hm) continue;
      const r = apply(rows, { ...base, healthyMargin: hm, stressedMargin: sm });
      const fh = r.filter((x) => x.label === 'stressed' && x.verdict === 'healthy').length;
      const fs = r.filter((x) => x.label === 'healthy' && x.verdict === 'stressed').length;
      const ct = r.filter((x) => x.verdict === 'unsure').length;
      const key = [w.falseHealthy * fh + w.falseStressed * fs + w.cantTell * ct, fh, ct];
      if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && (key[1] < best.key[1] || (key[1] === best.key[1] && key[2] < best.key[2])))) {
        best = { key, margins: { ...base, healthyMargin: hm, stressedMargin: sm } };
      }
    }
  }
  return best.margins;
}

// ---------- run ----------
const out = {};
const appRows = {};
await mkdir(path.join(ROOT, 'results'), { recursive: true });
for (const k of modelKeys) {
  const m = MODELS[k];
  const scored = score(k);
  const app = apply(scored, m.verdict);
  appRows[k] = app;
  const tuned = tune(scored.filter((r) => r.part === 'tune'), m.verdict);
  const testPart = scored.filter((r) => r.part === 'test');
  out[k] = {
    app: metrics(app),
    tuned: { margins: tuned, result: metrics(apply(testPart, tuned)), appOnSamePart: metrics(apply(testPart, m.verdict)) },
  };
  const cols = ['file', 'label', 'source_class', 'verdict', 'reason', 'gap', 'healthy', 'stressed', 'not_leaf', 'topPrompt', 'part', 'ms'];
  await writeFile(
    path.join(ROOT, 'results', `coffee-${k}.csv`),
    [cols.join(','), ...app.map((r) => cols.map((c) => csvCell(r[c] ?? r.groupProbs?.[c])).join(','))].join('\n') + '\n',
  );
}
const tuneN = photos.filter((p) => p.part === 'tune').length;

// ---------- pass conditions and switch rule (decide-coffee-model) ----------
// Paired, class-stratified block bootstrap: every resample draws whole blocks
// of neighbouring rows (likely the same plant), and the same draw is used for
// every model.
const PASS = evalConfig.passConditions;
const CONDITIONS = [
  { key: 'damagedCalledHealthy', limit: PASS.damagedCalledHealthyMax, label: 'Damaged called healthy' },
  { key: 'cantTell', limit: PASS.cantTellMax, label: "Can't tell (all photos)" },
  { key: 'healthyCalledDamaged', limit: PASS.healthyCalledDamagedMax, label: 'Healthy called damaged' },
];
function rates(rows) {
  let dmg = 0, hl = 0, dmgHealthy = 0, hlDamaged = 0, hlHealthy = 0, unsure = 0;
  const pos = [], neg = [];
  for (const r of rows) {
    if (r.verdict === 'unsure') unsure++;
    if (r.label === 'stressed') {
      dmg++;
      if (r.verdict === 'healthy') dmgHealthy++;
      if (r.quality.ok) neg.push(r.gap);
    } else {
      hl++;
      if (r.verdict === 'stressed') hlDamaged++;
      if (r.verdict === 'healthy') hlHealthy++;
      if (r.quality.ok) pos.push(r.gap);
    }
  }
  return {
    damagedCalledHealthy: dmgHealthy / dmg,
    cantTell: unsure / rows.length,
    healthyCalledDamaged: hlDamaged / hl,
    healthyCalledHealthy: hlHealthy / hl,
    auc: auc(pos, neg),
  };
}
const t0 = Date.now();
const draws = blockResamples(photos, {
  stratumOf: (p) => p.source_class,
  blockOf: (p) => p.block,
  resamples: evalConfig.bootstrap.resamples,
  seed: evalConfig.bootstrap.seed,
});
const boot = {};
for (const k of modelKeys) boot[k] = draws.map((idx) => rates(idx.map((i) => appRows[k][i])));
const nBlocks = new Set(photos.map((p) => `${p.source_class}/${p.block}`)).size;

const decision = {};
for (const k of modelKeys) {
  const est = rates(appRows[k]);
  const conditions = CONDITIONS.map((c) => {
    const r = range95(boot[k].map((b) => b[c.key]));
    return { ...c, estimate: est[c.key], ...r, result: judge(est[c.key], r.hi, c.limit) };
  });
  decision[k] = {
    conditions,
    healthyCalledHealthy: { estimate: est.healthyCalledHealthy, ...range95(boot[k].map((b) => b.healthyCalledHealthy)) },
    auc: { estimate: est.auc, ...range95(boot[k].map((b) => b.auc)) },
    passes: conditions.every((c) => c.result !== 'fail'),
  };
}
let aucDiff = null, recommendation = null;
if (decision.clip && decision.siglip) {
  aucDiff = { estimate: decision.siglip.auc.estimate - decision.clip.auc.estimate, ...range95(draws.map((_, i) => boot.siglip[i].auc - boot.clip[i].auc)) };
  recommendation = switchDecision({
    aucDiffLo: aucDiff.lo,
    candidatePasses: decision.siglip.passes,
    phoneSeconds: evalConfig.phoneTiming.siglip?.medianSeconds ?? null,
    rule: evalConfig.switchRule,
  });
}
console.log(`Bootstrap: ${draws.length} resamples of ${nBlocks} blocks in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// ---------- console summary ----------
const pc = (x) => (x == null ? 'n/a' : `${(100 * x.p).toFixed(1)}%`);
console.table(
  Object.fromEntries(
    modelKeys.map((k) => [
      MODELS[k].name,
      {
        'damaged→healthy': pc(out[k].app.damagedCalledHealthy),
        'healthy→healthy': pc(out[k].app.healthyCalledHealthy),
        'healthy→damaged': pc(out[k].app.healthyCalledDamaged),
        'damaged→damaged': pc(out[k].app.damagedCalledDamaged),
        "can't tell": pc(out[k].app.cantTell),
        AUC: out[k].app.auc?.toFixed(3),
      },
    ]),
  ),
);

for (const k of modelKeys)
  console.log(`${MODELS[k].name}: ${decision[k].conditions.map((c) => `${c.key} ${c.result}`).join(', ')} → ${decision[k].passes ? 'meets' : 'does not meet'} the pass conditions`);
if (recommendation)
  console.log(`SigLIP − CLIP AUC ${aucDiff.estimate.toFixed(3)} (95% ${aucDiff.lo.toFixed(3)} to ${aucDiff.hi.toFixed(3)}); switch rule: ${recommendation.recommendation}${recommendation.because ? ` (${recommendation.because})` : ''}`);

// ---------- report ----------
// Committed (docs/results/), so a fresh checkout keeps the browser check.
const BROWSER = path.join(ROOT, 'docs', 'results', 'browser-agreement.json');
const browser = existsSync(BROWSER) ? JSON.parse(await readFile(BROWSER, 'utf8')) : null;
const rate = (x) => (x == null ? '–' : `${x.k}/${x.n} (${(100 * x.p).toFixed(1)}%, 95% range ${(100 * x.lo).toFixed(1)}–${(100 * x.hi).toFixed(1)}%)`);
const answer = (x, what) => (x == null ? `no ${what} answers` : rate(x));
const short = (x) => (x == null ? '–' : `${(100 * x.p).toFixed(0)}%`);
const date = new Date().toISOString().slice(0, 10);
const q = config.quality;

let md = `# Coffee accuracy

Generated by \`npm run eval-coffee\` on ${date}. Don't edit by hand; re-run the command instead.
OpenSpec change: \`evaluate-coffee-accuracy\` (capability \`model-evaluation\`).

## Read this first

- These are **public photos of Robusta coffee from Ecuador** (RoCoLe), not photos from D'Bamboo Kamp. They include wide shots and leaf undersides, while the app asks for one leaf's top side. **Farm photos are still needed** before quoting any accuracy to the owner.
- No Arabica photos were tested. The only large public Arabica set has small crops of leaf patches that don't look like whole-leaf photos.
- Numbers come from the laptop script, not a phone. The browser check below shows how closely the browser agrees.
- "95% range" is the range the true rate probably lies in, given the number of photos.

## Benchmark

- ${photos.length} photos: ${out[modelKeys[0]].app.healthyN} healthy, ${out[modelKeys[0]].app.damagedN} damaged (${Object.entries(out[modelKeys[0]].app.byType).map(([t, v]) => `${v.n} ${t}`).join(', ')}).
- Source: RoCoLe (Parraga-Alava et al. 2019, CC BY 4.0), all rows except the 16 in the starter set. **None of these photos were used to set the margins.** See \`data/ATTRIBUTION.md\`.
- Settings: photo-quality check ${q.enabled === false ? 'off' : `on (short side ≥ ${q.minShortSide} px, brightest 10% ≥ ${q.minBrightTenth}, darkest 10% ≤ ${q.maxDarkTenth}, sharpness ≥ ${q.minSharpness})`}; ${modelKeys
  .map((k) => `${MODELS[k].name} \`${MODELS[k].id}@${MODELS[k].revision.slice(0, 7)}\` ${MODELS[k].dtype}, margins ${MODELS[k].verdict.healthyMargin} / ${MODELS[k].verdict.stressedMargin}, not-a-leaf ${MODELS[k].verdict.notLeafMax}`)
  .join('; ')}.

## Headline: the app's current settings

| | ${modelKeys.map((k) => `${MODELS[k].name} (${MODELS[k].role})`).join(' | ')} |
|---|${modelKeys.map(() => '---').join('|')}|
| **Damaged leaf called healthy** (worst mistake) | ${modelKeys.map((k) => short(out[k].app.damagedCalledHealthy)).join(' | ')} |
| Damaged leaf called damaged | ${modelKeys.map((k) => short(out[k].app.damagedCalledDamaged)).join(' | ')} |
| Healthy leaf called healthy | ${modelKeys.map((k) => short(out[k].app.healthyCalledHealthy)).join(' | ')} |
| Healthy leaf called damaged | ${modelKeys.map((k) => short(out[k].app.healthyCalledDamaged)).join(' | ')} |
| "Can't tell", all photos | ${modelKeys.map((k) => short(out[k].app.cantTell)).join(' | ')} |
| A "healthy" answer is right | ${modelKeys.map((k) => (out[k].app.healthyAnswerRight ? short(out[k].app.healthyAnswerRight) : 'never says healthy')).join(' | ')} |
| A "damaged" answer is right | ${modelKeys.map((k) => (out[k].app.damagedAnswerRight ? short(out[k].app.damagedAnswerRight) : 'never says damaged')).join(' | ')} |
| Separation score (AUC, 0.5 = guessing, 1.0 = perfect) | ${modelKeys.map((k) => out[k].app.auc?.toFixed(2) ?? '–').join(' | ')} |
| Time per photo (laptop, Node) | ${modelKeys.map((k) => `${out[k].app.medianMs} ms`).join(' | ')} |

`;
for (const k of modelKeys) {
  const a = out[k].app;
  md += `### ${MODELS[k].name}: counts and 95% ranges

- Damaged called healthy: ${rate(a.damagedCalledHealthy)}
- Damaged called damaged: ${rate(a.damagedCalledDamaged)}
- Damaged, can't tell: ${rate(a.damagedCantTell)}
- Healthy called healthy: ${rate(a.healthyCalledHealthy)}
- Healthy called damaged: ${rate(a.healthyCalledDamaged)}
- Healthy, can't tell: ${rate(a.healthyCantTell)}
- "Healthy" answers that were right: ${answer(a.healthyAnswerRight, '"healthy"')}
- "Damaged" answers that were right: ${answer(a.damagedAnswerRight, '"damaged"')}
- Why "can't tell": ${Object.entries(a.cantTellReasons).map(([r, n]) => `${n} ${r === 'close' ? 'scores too close' : r === 'not_leaf' ? 'not a leaf' : `photo ${r.replace('_', ' ')}`}`).join(', ') || 'none'}. ${a.qualityRejected} photos failed the photo-quality check.

| Damage type | Photos | Called healthy | Called damaged | Can't tell |
|---|---|---|---|---|
${Object.entries(a.byType).map(([t, v]) => `| ${t} | ${v.n} | ${v.healthy} | ${v.damaged} | ${v.unsure} |`).join('\n')}

`;
}

// ---------- report: pass conditions and model decision ----------
const pct1 = (x) => (x == null ? '–' : `${(100 * x).toFixed(1)}%`);
const rangePct = (x) => `${pct1(x.estimate)} (${pct1(x.lo)}–${pct1(x.hi)})`;
const RESULT = { pass: 'pass', borderline: '**borderline**', fail: '**fail**' };
const phone = (k) => evalConfig.phoneTiming[k]?.medianSeconds;
const phoneText = (k) =>
  phone(k) == null ? 'not measured' : `${phone(k)} s on ${evalConfig.phoneTiming[k].device ?? 'unnamed phone'} (${evalConfig.phoneTiming[k].date ?? 'no date'})`;
const WHY = {
  auc: `the 95% range of the AUC difference does not lie above ${evalConfig.switchRule.aucDiffLowerBoundAbove}, so SigLIP is not clearly better at separating healthy from damaged leaves`,
  pass: `SigLIP fails a pass condition at its margins (${decision.siglip?.conditions.filter((c) => c.result === 'fail').map((c) => c.label.toLowerCase()).join(', ')})`,
  phone: 'the AUC and pass checks hold, but no phone timing has been recorded in `config/evaluation.json`',
  slow: `SigLIP takes ${phone('siglip')} s per check on the phone, over the ${evalConfig.switchRule.maxPhoneSeconds} s limit`,
};
md += `## Pass conditions and model decision

OpenSpec change \`decide-coffee-model\` (capability \`model-selection\`). Rules in \`config/evaluation.json\`.

- ${PASS.provisional ? '**The limits are provisional.** They were set on 14 Dec 2026, after the results above were known, and the farm owner has not confirmed them yet.' : 'The limits were confirmed by the farm owner.'}
- Ranges here come from a **block bootstrap**: ${draws.length} resamples of ${nBlocks} blocks of ${BLOCK} neighbouring photos (likely the same plant), drawn within each class, with the same draw for both models (seed ${evalConfig.bootstrap.seed}). They are wider than the per-photo ranges above, which treat every photo as independent.
- A condition is *pass* when the estimate and the upper end of its range are within the limit, **borderline** when only the estimate is, and **fail** otherwise.
- "Healthy called healthy" is shown but is not a condition: the tool is used as a "possible damage" flag (D-18).

| Condition (limit) | ${modelKeys.map((k) => `${MODELS[k].name}: estimate (95% range)`).join(' | ')} | ${modelKeys.map((k) => `${MODELS[k].name}: result`).join(' | ')} |
|---|${[...modelKeys, ...modelKeys].map(() => '---').join('|')}|
${CONDITIONS.map((c, i) => `| ${c.label} (≤ ${pct1(c.limit)}) | ${modelKeys.map((k) => rangePct(decision[k].conditions[i])).join(' | ')} | ${modelKeys.map((k) => RESULT[decision[k].conditions[i].result]).join(' | ')} |`).join('\n')}
| Healthy called healthy (not a condition) | ${modelKeys.map((k) => rangePct(decision[k].healthyCalledHealthy)).join(' | ')} | ${modelKeys.map(() => '–').join(' | ')} |
| AUC | ${modelKeys.map((k) => `${decision[k].auc.estimate?.toFixed(3)} (${decision[k].auc.lo?.toFixed(3)}–${decision[k].auc.hi?.toFixed(3)})`).join(' | ')} | ${modelKeys.map(() => '–').join(' | ')} |
| **Meets the pass conditions** | ${modelKeys.map(() => '').join(' | ')} | ${modelKeys.map((k) => (decision[k].passes ? (decision[k].conditions.some((c) => c.result === 'borderline') ? 'yes, with borderline' : 'yes') : '**no**')).join(' | ')} |

`;
if (recommendation) {
  const rec = { switch: '**Switch to SigLIP.**', keep: '**Keep CLIP.**', pending: '**Pending phone timing.**' }[recommendation.recommendation];
  md += `### SigLIP switch rule

| Check | Needed | Result |
|---|---|---|
| SigLIP AUC − CLIP AUC, 95% range | lower end > ${evalConfig.switchRule.aucDiffLowerBoundAbove} | ${aucDiff.estimate.toFixed(3)} (${aucDiff.lo.toFixed(3)} to ${aucDiff.hi.toFixed(3)}): ${aucDiff.lo > evalConfig.switchRule.aucDiffLowerBoundAbove ? 'holds' : '**does not hold**'} |
| SigLIP meets the pass conditions at its margins (${MODELS.siglip.verdict.healthyMargin} / ${MODELS.siglip.verdict.stressedMargin}) | yes | ${decision.siglip.passes ? 'yes' : '**no**'} |
| SigLIP median time per check, low-end staff phone | ≤ ${evalConfig.switchRule.maxPhoneSeconds} s | ${phoneText('siglip')} |

**Recommendation:** ${rec} ${recommendation.because ? `Because ${WHY[recommendation.because]}.` : 'All three checks hold.'} The app is not changed by this report; switching is a separate change the team makes on purpose.

`;
}

md += `## Coffee-tuned margins (information only, not applied to the app)

Margins tuned on ${tuneN} photos (blocks of 20 consecutive rows within each class; even blocks) with the cost weights in \`config/prompts.json\` (\`tuning\`), then measured on the other ${photos.length - tuneN} photos. This shows what coffee-specific margins could reach. The blocks keep neighbouring rows, which often show the same plant, on one side, but some overlap between the parts may remain, so treat this as optimistic.

| | ${modelKeys.map((k) => `${MODELS[k].name}, app margins`).join(' | ')} | ${modelKeys.map((k) => `${MODELS[k].name}, coffee-tuned`).join(' | ')} |
|---|${[...modelKeys, ...modelKeys].map(() => '---').join('|')}|
| Margins (healthy / stressed) | ${modelKeys.map((k) => `${MODELS[k].verdict.healthyMargin} / ${MODELS[k].verdict.stressedMargin}`).join(' | ')} | ${modelKeys.map((k) => `${out[k].tuned.margins.healthyMargin} / ${out[k].tuned.margins.stressedMargin}`).join(' | ')} |
${[
  ['Damaged called healthy', 'damagedCalledHealthy'],
  ['Healthy called healthy', 'healthyCalledHealthy'],
  ['Healthy called damaged', 'healthyCalledDamaged'],
  ['Damaged called damaged', 'damagedCalledDamaged'],
  ["Can't tell", 'cantTell'],
]
  .map(([label, key]) => `| ${label} | ${modelKeys.map((k) => short(out[k].tuned.appOnSamePart[key])).join(' | ')} | ${modelKeys.map((k) => short(out[k].tuned.result[key])).join(' | ')} |`)
  .join('\n')}

## Browser check

`;
const checked = browser ? modelKeys.filter((k) => browser[k]) : [];
md += checked.length
  ? checked
      .map((k) => {
        const b = browser[k];
        const diff = b.different.length
          ? ` Different: ${b.different.slice(0, 8).map((d) => `${d.file} (script ${d.node}, browser ${d.browser})`).join('; ')}${b.different.length > 8 ? '; …' : ''}.`
          : '';
        return `- **${MODELS[k].name}:** on ${b.n} benchmark photos run through the test page in ${b.browser} (WASM), the browser gave the same verdict as this script for **${b.same}/${b.n} photos (${((100 * b.same) / b.n).toFixed(0)}%)**. Checked ${b.date}.${diff}`;
      })
      .join('\n') +
    `\n\nMost differences are photos whose score sits close to a margin, so a small difference in how the photo is resized moves them across it. What matters is whether the rates change. On the same sample:\n\n` +
    `| | ${checked.map((k) => `${MODELS[k].name}, script | ${MODELS[k].name}, browser`).join(' | ')} |\n|---|${checked.map(() => '---|---').join('|')}|\n` +
    [
      ['Damaged called healthy', 'damagedCalledHealthy', 'damaged'],
      ['Damaged called damaged', 'damagedCalledDamaged', 'damaged'],
      ['Healthy called healthy', 'healthyCalledHealthy', 'healthy'],
      ['Healthy called damaged', 'healthyCalledDamaged', 'healthy'],
      ["Can't tell", 'cantTell', null],
    ]
      .map(([label, key, of]) => `| ${label} | ${checked.map((k) => ['laptop', 'inBrowser'].map((w) => browser[k][w] ? `${browser[k][w][key]}/${of ? browser[k][w][of] : browser[k].n}` : '–').join(' | ')).join(' | ')} |`)
      .join('\n') + '\n'
  : 'Not run yet. See "Browser check" in the README (`npm run compare-browser`).\n';

await mkdir(path.dirname(REPORT), { recursive: true });
await writeFile(REPORT, md);
console.log(`Report: ${path.relative(ROOT, REPORT)}; per-photo CSVs: results/coffee-*.csv`);
