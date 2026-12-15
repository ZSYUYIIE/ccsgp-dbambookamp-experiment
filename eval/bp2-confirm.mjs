// Confirmation and promotion gate for add-banana-papaya-heads (task 5.1).
// 1. verifyLocked(): refuses to run if the config, a candidate head, the label
//    review or the bootstrap blocks differ from lab/bp2/locked.json. Nothing is
//    read from the confirmation photos before this.
// 2. Scores the reviewed banana confirmation photos (Mendeley wfzpdmc5vx, after
//    lab/bp2/confirm-excluded.json) with the locked banana heads and the Other plants
//    baselines from mobile-test/trained-heads.json (each model's `other` head where
//    it exists), on features from eval/bp2-features.mjs (parity: lab/bp2/feature-parity.json).
// 3. Applies the gate of config/crop-promotion.json per model, with the paired,
//    class-stratified block bootstrap (lab/bp2/confirm-blocks.json; 2,000 resamples,
//    seed 1, the same draws for every model and head).
// No refitting, reselection or threshold change: the heads and the gate are read
// as locked. Writes docs/results/banana-papaya-heads.md and per-photo scores to
// results/bp2/confirm-scores.json (gitignored).
//   node eval/bp2-confirm.mjs            run
//   node eval/bp2-confirm.mjs --check    check the report, and that a one-byte change
//                                        to each locked file makes the script refuse
//   (internal) --lock-root <dir>         verify the lock under <dir> instead of '.'
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {verifyLocked, lockFile, configFile, candidateFiles, hashFile} from './bp2-lock.mjs';

const reviewFile = 'lab/bp2/confirm-excluded.json', blocksFile = 'lab/bp2/confirm-blocks.json';
const reportFile = 'docs/results/banana-papaya-heads.md';
const models = {v2: {name: 'MobileNetV2', mode: 'Quick check', pageKey: 'mobile'}, sig: {name: 'SigLIP', mode: 'Detailed check', pageKey: 'siglip'}};

if (process.argv.includes('--check')) { check(); process.exit(0); }

const rootAt = process.argv.indexOf('--lock-root');
const lock = verifyLocked(rootAt > 0 ? process.argv[rootAt + 1] : '.', {require: [reviewFile, blocksFile]});
if (rootAt > 0) { console.log('lock verified under', process.argv[rootAt + 1]); process.exit(0); }

const {openEncoders} = await import('./bp2-features.mjs');
const {trainedScores} = await import('../trained/trained-score.js');
const {auc, blockResamples, range95, judge} = await import('./stats.mjs');
const read = p => JSON.parse(fs.readFileSync(p));
const config = read(configFile), gate = config.gate, boot = config.bootstrap;
const review = read(reviewFile), blocks = read(blocksFile), parity = read('lab/bp2/feature-parity.json');
const page = read('mobile-test/trained-heads.json');

// Reviewed photos, in the block file's order; each must still be the downloaded file.
const manifest = new Map(read('data/bp2-confirm/manifest.json').filter(r => r.collection === review.collection).map(r => [r.sha256, r]));
const photos = blocks.photos.map(p => ({...p, path: 'data/bp2-confirm/' + manifest.get(p.sha256).path}));
const excluded = new Set(review.excluded.map(x => x.sha256));
assert(photos.every(p => !excluded.has(p.sha256)), 'an excluded photo is in the block file');
for (const p of photos) assert.equal(createHash('sha256').update(fs.readFileSync(p.path)).digest('hex'), p.sha256, 'photo changed: ' + p.path);
const counts = {healthy: photos.filter(p => p.label === 'healthy').length, damaged: photos.filter(p => p.label === 'damaged').length};
assert.deepEqual(counts, {healthy: review.kept.healthy, damaged: review.kept.damaged});
assert(counts.healthy >= config.confirmation.minHealthy && counts.damaged >= config.confirmation.minDamaged);

// Models whose feature pipeline matched the pack are scored.
const scored = Object.keys(models).filter(m => parity.models[m]?.pass);
const enc = await openEncoders(scored);
for (const p of photos) { const f = await enc.embed(p.path); for (const m of scored) p[m] = f[m]; }
await enc.release();

// Information only: how close each confirmation photo is to its nearest development
// photo (SigLIP cosine), next to the same measure between development banana sources.
const {loadDevPack} = await import('./bp2-pack-load.mjs');
const {cosine} = await import('./bp2-features.mjs');
const dev = loadDevPack().rows;
const nearest = {};
if (scored.includes('sig')) {
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const conf = photos.map(p => Math.max(...dev.map(r => cosine(p.sig, r.sig))));
  const devBanana = dev.filter(r => r.species === 'banana').map(a => Math.max(...dev.filter(r => r.dataset !== a.dataset).map(r => cosine(a.sig, r.sig))));
  nearest.confirmation = {median: med(conf), max: Math.max(...conf), atLeast095: conf.filter(c => c >= 0.95).length};
  nearest.devBananaOtherSource = {median: med(devBanana), max: Math.max(...devBanana), atLeast095: devBanana.filter(c => c >= 0.95).length, of: devBanana.length};
}

const heads = {};
for (const m of scored) {
  heads[m] = {candidate: read('lab/bp2/candidates/' + m + '-banana.json'), other: page[models[m].pageKey]?.heads?.other ?? null};
  for (const p of photos) {
    p[m + 'Head'] = trainedScores(p[m], heads[m].candidate).healthy;
    if (heads[m].other) p[m + 'Other'] = trainedScores(p[m], heads[m].other).healthy;
  }
}
// Information only, not the gate baseline: the offline MobileNetV2 Other plants head
// named in design.md (decision 4), never published on the page.
const offlineFile = 'lab/banana-papaya/backups/results__general-v2__v2-raw.json';
const offlineSha = createHash('sha256').update(fs.readFileSync(offlineFile)).digest('hex');
const offlineOther = read(offlineFile).heads.other;
if (scored.includes('v2')) for (const p of photos) p.v2Offline = trainedScores(p.v2, offlineOther).healthy;

const y = p => +(p.label === 'healthy');
const brier = (idx, key) => idx.reduce((s, i) => s + (photos[i][key] - y(photos[i])) ** 2, 0) / idx.length;
const aucOf = (idx, key) => auc(idx.filter(i => photos[i].label === 'healthy').map(i => photos[i][key]), idx.filter(i => photos[i].label === 'damaged').map(i => photos[i][key]));
// Ties: a damaged leaf at exactly highHealthy counts as "80% healthy or more".
const highOf = (idx, key) => { const d = idx.filter(i => photos[i].label === 'damaged'); return d.filter(i => photos[i][key] >= gate.highHealthy).length / d.length; };
const all = photos.map((_, i) => i);
const draws = blockResamples(photos, {stratumOf: p => p.label, blockOf: p => p.block, resamples: boot.resamples, seed: boot.seed});
const rangeOf = f => range95(draws.map(f));

const results = {};
for (const m of Object.keys(models)) {
  if (!scored.includes(m)) { results[m] = {scored: false, verdict: 'fail', why: 'feature parity failed; not scored'}; continue; }
  const k = m + 'Head', o = m + 'Other';
  const r = {scored: true, brierHead: brier(all, k)};
  r.auc = {estimate: aucOf(all, k), ...rangeOf(d => aucOf(d, k))};
  r.auc.pass = r.auc.lo >= gate.aucLowerBoundMin;
  if (heads[m].other) {
    r.brierOther = brier(all, o);
    r.aucOther = aucOf(all, o);
    r.brierDiff = {estimate: r.brierHead - r.brierOther, ...rangeOf(d => brier(d, k) - brier(d, o))};
    r.brierDiff.pass = r.brierDiff.hi < gate.brierDiffVsOtherUpperBoundBelow;
  } else r.brierDiff = {testable: false, pass: false};
  const nD = all.filter(i => photos[i].label === 'damaged').length;
  r.damagedHigh = {estimate: highOf(all, k), count: Math.round(highOf(all, k) * nD), of: nD, ...rangeOf(d => highOf(d, k))};
  r.damagedHigh.pass = r.damagedHigh.estimate <= gate.damagedAtHighHealthyMax;
  r.damagedHigh.d19 = judge(r.damagedHigh.estimate, r.damagedHigh.hi, gate.damagedAtHighHealthyMax);
  r.healthyHigh = all.filter(i => photos[i].label === 'healthy' && photos[i][k] >= gate.highHealthy).length;
  r.verdict = r.auc.pass && r.brierDiff.pass && r.damagedHigh.pass ? 'pass' : 'fail';
  if (m === 'v2') {
    r.offline = {brier: brier(all, 'v2Offline'), auc: aucOf(all, 'v2Offline'), brierDiff: {estimate: r.brierHead - brier(all, 'v2Offline'), ...rangeOf(d => brier(d, k) - brier(d, 'v2Offline'))}};
  }
  results[m] = r;
  console.log(m, JSON.stringify({auc: r.auc, brierDiff: r.brierDiff, damagedHigh: r.damagedHigh, verdict: r.verdict}));
}

fs.mkdirSync('results/bp2', {recursive: true});
fs.writeFileSync('results/bp2/confirm-scores.json', JSON.stringify({
  _readme: 'Per-photo healthy probabilities on the reviewed banana confirmation photos (eval/bp2-confirm.mjs). Local only (results/ is gitignored).',
  photos: photos.map(p => Object.fromEntries(Object.entries(p).filter(([k]) => !['v2', 'sig'].includes(k)))),
}, null, 1));
fs.writeFileSync('results/bp2/confirm-summary.json', JSON.stringify({counts, results, nearest, lock}, null, 2));

// Report.
const f3 = x => x.toFixed(3), pc = x => (100 * x).toFixed(1) + '%';
const blockN = l => blocks.sizes[l].blocks;
let md = `# Banana and papaya heads: confirmation

OpenSpec change \`add-banana-papaya-heads\`, task 5.1. Written by \`eval/bp2-confirm.mjs\`. [Method](banana-papaya-heads-method.md) · [development fit](banana-papaya-heads-fit.md)

**Banana:** ${Object.keys(models).map(m => models[m].name + ' (' + models[m].mode + ') **' + results[m].verdict + '**').join(', ')}. **Papaya: confirmation missing; not testable**, so not promoted.

The heads, the gate and the blocks were locked before any confirmation photo was scored. Nothing was refitted, reselected or re-thresholded after the scores were seen. The gate limits are provisional until the owner confirms them.

## Locked files

\`verifyLocked()\` (\`eval/bp2-lock.mjs\`) checked these SHA-256 values (line endings normalised) before any photo was read:

| File | SHA-256 |
|---|---|
| \`${configFile}\` | \`${lock.config}\` |
${candidateFiles.map(f => '| `' + f + '` | `' + lock.candidates[f] + '` |').join('\n')}
${lock.confirmation.map(c => '| `' + c.file + '` | `' + c.sha256 + '` |').join('\n')}

Other plants baseline: \`mobile-test/trained-heads.json\` (SHA-256 \`${createHash('sha256').update(fs.readFileSync('mobile-test/trained-heads.json')).digest('hex')}\`), \`siglip.heads.other\`. The page has no MobileNetV2 \`other\` head.

## Photos

Banana_Leaf_Disease_Dataset_Bangladesh (Mendeley \`wfzpdmc5vx\`, CC BY 4.0): ${review.reviewed} photos screened, ${review.excluded.length} excluded in the screen and the label review (\`${reviewFile}\`), **${counts.healthy} healthy and ${counts.damaged} damaged** scored (${Object.entries(review.kept.bySourceLabel).filter(([k]) => k !== 'fresh').map(([k, v]) => v + ' ' + k[0].toUpperCase() + k.slice(1)).join(', ')}).

| Excluded | Healthy | Damaged |
|---|---|---|
${['duplicate', 'noCameraExif', 'ambiguousHealthy'].map(reason => '| ' + {duplicate: 'Duplicate inside the collection (4.1 screen)', noCameraExif: 'No camera EXIF: web image or cropped/mirrored copy', ambiguousHealthy: 'Ambiguous healthy (visible brown tissue)'}[reason] + ' | ' + review.excluded.filter(x => x.reason === reason && x.label === 'healthy').length + ' | ' + review.excluded.filter(x => x.reason === reason && x.label === 'damaged').length + ' |').join('\n')}

Blocks (\`${blocksFile}\`): ${blockN('healthy')} healthy blocks and ${blockN('damaged')} damaged blocks (largest ${blocks.sizes.healthy.largest} and ${blocks.sizes.damaged.largest} photos). Ranges are 95% percentile ranges of a paired, class-stratified block bootstrap (${boot.resamples} resamples, seed ${boot.seed}, the same draws for every model and head).

Feature parity before scoring (\`lab/bp2/feature-parity.json\`, ${parity.photos} photos byte-identical to development rows): ${Object.keys(models).map(m => models[m].name + ' lowest cosine ' + parity.models[m].min.toFixed(6) + ' (' + (parity.models[m].pass ? 'pass' : 'fail') + ')').join(', ')}; required ≥ ${parity.minCosine}.

## Gate, banana

| Condition (limit) | ${Object.keys(models).map(m => models[m].name + ' (' + models[m].mode + ')').join(' | ')} |
|---|${Object.keys(models).map(() => '---|').join('')}
| AUC, lower end of range ≥ ${gate.aucLowerBoundMin.toFixed(2)} | ${Object.keys(models).map(m => { const r = results[m]; return r.scored ? f3(r.auc.estimate) + ' (' + f3(r.auc.lo) + '–' + f3(r.auc.hi) + '), **' + (r.auc.pass ? 'pass' : 'fail') + '**' : 'not scored'; }).join(' | ')} |
| Brier difference vs Other plants, upper end < ${gate.brierDiffVsOtherUpperBoundBelow} | ${Object.keys(models).map(m => { const r = results[m]; if (!r.scored) return 'not scored'; if (r.brierDiff.testable === false) return '**not testable**: no Other plants head for this model on the page'; return (r.brierDiff.estimate >= 0 ? '+' : '') + f3(r.brierDiff.estimate) + ' (' + f3(r.brierDiff.lo) + ' to ' + f3(r.brierDiff.hi) + '), **' + (r.brierDiff.pass ? 'pass' : 'fail') + '**'; }).join(' | ')} |
| Damaged leaves at ≥ ${pc(gate.highHealthy).replace('.0', '')} healthy ≤ ${pc(gate.damagedAtHighHealthyMax).replace('.0', '')} | ${Object.keys(models).map(m => { const r = results[m]; return r.scored ? pc(r.damagedHigh.estimate) + ' (' + r.damagedHigh.count + ' of ' + r.damagedHigh.of + '; ' + pc(r.damagedHigh.lo) + '–' + pc(r.damagedHigh.hi) + '), **' + (r.damagedHigh.pass ? 'pass' : 'fail') + '**' : 'not scored'; }).join(' | ')} |
| **Result** | ${Object.keys(models).map(m => '**' + results[m].verdict + '**' + (results[m].scored && results[m].brierDiff.testable === false ? ' (a condition is not testable, so it cannot pass)' : '')).join(' | ')} |

Also measured (not conditions):

| | ${Object.keys(models).map(m => models[m].name).join(' | ')} |
|---|${Object.keys(models).map(() => '---|').join('')}
| Brier, banana head | ${Object.keys(models).map(m => results[m].scored ? f3(results[m].brierHead) : '–').join(' | ')} |
| Brier / AUC, Other plants head on the page | ${Object.keys(models).map(m => results[m].brierOther != null ? f3(results[m].brierOther) + ' / ' + f3(results[m].aucOther) : 'no head').join(' | ')} |
| Healthy leaves at ≥ 80% healthy, banana head | ${Object.keys(models).map(m => results[m].scored ? results[m].healthyHigh + ' of ' + counts.healthy : '–').join(' | ')} |
| Damaged-at-80% condition, D-19 reading (borderline = only the estimate is within the limit) | ${Object.keys(models).map(m => results[m].scored ? results[m].damagedHigh.d19 : '–').join(' | ')} |
`;
if (results.v2?.offline) {
  const o = results.v2.offline;
  md += `
**MobileNetV2, offline Other plants head (information only, not the gate).** design.md (decision 4) names the offline expanded raw MobileNetV2 \`other\` head (\`${offlineFile}\`, SHA-256 \`${offlineSha}\`) as the MobileNetV2 baseline. It is not on the page, so this run's gate treats the MobileNetV2 Brier condition as not testable. Against that offline head: Brier ${f3(o.brier)}, AUC ${f3(o.auc)}; banana head minus offline head ${(o.brierDiff.estimate >= 0 ? '+' : '') + f3(o.brierDiff.estimate)} (${f3(o.brierDiff.lo)} to ${f3(o.brierDiff.hi)}). With that baseline the condition would not pass either, because its range includes 0. Which baseline the gate should use for MobileNetV2 is for decision 5.2.
`;
}
md += `
## Papaya

**Confirmation missing; not testable.** Every public papaya collection found in task 4.1 contains earlier development photos (\`lab/bp2/confirmation-candidates.md\`). The papaya heads stay locked and unscored. Papaya needs farm photos from the owner: at least ${config.confirmation.minHealthy} healthy and ${config.confirmation.minDamaged} damaged leaves, natural backgrounds, labelled by the supervisor.

## Reading this

- A pass here means the banana head may be offered for that mode (task 6.x); the limits are provisional.
- **This collection is easy.** Both banana heads${results.sig?.aucOther != null ? ' and the published SigLIP Other plants head (AUC ' + f3(results.sig.aucOther) + ')' : ''} separate it almost perfectly: the healthy leaves are clean and the damaged ones are heavily spotted. So the AUC and damaged-at-80% conditions say little here. The Brier difference is the condition that tells the heads apart, and it rests on calibration on easy photos. This was not adjusted for; it is reported as it came out.
${nearest.confirmation ? '- No sign of copied development photos in feature space: the nearest development photo has SigLIP cosine median ' + f3(nearest.confirmation.median) + ', highest ' + f3(nearest.confirmation.max) + ' (' + nearest.confirmation.atLeast095 + ' photos ≥ 0.95). Between development banana sources the same measure is median ' + f3(nearest.devBananaOtherSource.median) + ', highest ' + f3(nearest.devBananaOtherSource.max) + ' (' + nearest.devBananaOtherSource.atLeast095 + ' of ' + nearest.devBananaOtherSource.of + ' ≥ 0.95).\n' : ''}- The confirmation photos come from one phone in three districts of Chittagong division, Bangladesh, over three days (17, 22 and 25 Oct 2023), and BananaLSD (a development source) is also Bangladeshi with the same disease classes. The result says how the heads transfer to that collection, not to the farm.
- Blocks group photos taken less than a minute apart. Leaves photographed again on another day can't be detected, so the ranges may still be somewhat too narrow.
- Per-photo scores are in \`results/bp2/confirm-scores.json\` (local, not committed).
`;
fs.writeFileSync(reportFile, md);
console.log('wrote', reportFile);

// --check: required items in the report, and refusal after a one-byte change to each locked file.
function check() {
  const lockNow = verifyLocked('.', {require: [reviewFile, blocksFile]});
  const md = fs.readFileSync(reportFile, 'utf8');
  const summary = JSON.parse(fs.readFileSync('results/bp2/confirm-summary.json'));
  const need = [
    lockNow.config, ...Object.values(lockNow.candidates), ...lockNow.confirmation.map(c => c.sha256),
    summary.counts.healthy + ' healthy and ' + summary.counts.damaged + ' damaged',
    'AUC, lower end of range', 'Brier difference vs Other plants', 'Damaged leaves at ≥ 80% healthy', '**Result**',
    'Confirmation missing; not testable',
  ];
  for (const m of Object.keys(models)) {
    const r = summary.results[m];
    need.push(models[m].name + ' (' + models[m].mode + ') **' + r.verdict + '**');
    if (r.scored) {
      need.push(r.auc.lo.toFixed(3) + '–' + r.auc.hi.toFixed(3));
      need.push((100 * r.damagedHigh.lo).toFixed(1) + '%–' + (100 * r.damagedHigh.hi).toFixed(1) + '%');
      if (r.brierDiff.testable !== false) need.push(r.brierDiff.lo.toFixed(3) + ' to ' + r.brierDiff.hi.toFixed(3));
      else need.push('**not testable**');
    }
  }
  const missing = need.filter(s => !md.includes(s));
  assert.deepEqual(missing, [], 'report lacks: ' + missing.join(' | '));
  console.log('report has all', need.length, 'required items');
  for (const target of [configFile, ...candidateFiles, ...lockNow.confirmation.map(c => c.file)]) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bp2-confirm-'));
    try {
      for (const f of [lockFile, configFile, ...candidateFiles, ...lockNow.confirmation.map(c => c.file)]) { fs.mkdirSync(path.join(tmp, path.dirname(f)), {recursive: true}); fs.copyFileSync(f, path.join(tmp, f)); }
      const ok = spawnSync(process.execPath, ['eval/bp2-confirm.mjs', '--lock-root', tmp], {encoding: 'utf8'});
      assert.equal(ok.status, 0, 'the unchanged copy was refused: ' + ok.stderr);
      const file = path.join(tmp, target), buf = fs.readFileSync(file);
      let k = buf.findIndex((b, i) => i > 100 && b >= 0x30 && b <= 0x39);
      buf[k] = buf[k] === 0x39 ? 0x38 : buf[k] + 1;
      fs.writeFileSync(file, buf);
      assert.notEqual(hashFile(target, tmp), hashFile(target));
      const res = spawnSync(process.execPath, ['eval/bp2-confirm.mjs', '--lock-root', tmp], {encoding: 'utf8'});
      assert.notEqual(res.status, 0, 'a one-byte change to ' + target + ' was not refused');
      assert.match(res.stderr, /refusing to run/);
      console.log('one-byte change to', target, '(byte ' + k + '): refused, exit', res.status);
    } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
  }
}
