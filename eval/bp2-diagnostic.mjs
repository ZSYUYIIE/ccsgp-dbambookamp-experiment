// Background diagnostic, step 2: score the papaya variants with the current
// Other plants heads and apply the rule fixed in config/crop-promotion.json.
// Information only (OpenSpec change add-banana-papaya-heads, tasks 2.2-2.3).
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {trainedScores} from '../trained/trained-score.js';
import {auc, blockResamples, range95} from './stats.mjs';

const read = p => JSON.parse(fs.readFileSync(p));
const hash = b => createHash('sha256').update(b).digest('hex');
const config = read('config/crop-promotion.json'), cfg = config.diagnostic;
// Line endings are normalised so a Windows checkout gives the same hash; amendments are listed in the lock file.
const lock = read('lab/bp2/locked-diagnostic.json');
assert([lock.config, ...(lock.amendments ?? []).map(a => a.config)].includes(hash(fs.readFileSync('config/crop-promotion.json', 'utf8').replace(/\r\n/g, '\n'))), 'config changed after locking, without a recorded amendment');
assert(read('lab/bp2/mask-review.json').reviewedBeforeScoring);

const heads = {
  v2: read('results/banana-papaya/backup/results__general-v2__v2-raw.json').heads.other,
  sig: read('mobile-test/trained-heads.json').siglip.heads.other,
};
const names = {v2: 'MobileNetV2 (Quick check features)', sig: 'SigLIP (Detailed check, published Other plants)'};
const order = ['original', 'natural', 'crop', 'white'];
const label = {original: 'Original (background black, as scored before)', natural: 'Natural blurred background', crop: 'Cropped to the leaf', white: 'White background'};

const photos = read('results/banana-papaya/manifest.json').filter(r => r.part === 'final' && r.species === 'papaya');
const variants = Object.groupBy(read('results/bp2/variants.json').filter(r => r.species === 'papaya'), r => r.original);
const score = (model, sha) => trainedScores(read('results/' + model + '/' + sha).emb, heads[model]).healthy;

const report = {};
for (const model of ['v2', 'sig']) {
  const items = photos.map(p => {
    const s = {original: score(model, p.sha256)};
    for (const v of variants[p.sha256] ?? []) s[v.variant] = score(model, v.sha256);
    return {healthy: p.label === 'healthy', block: p.block ?? p.sha256, s};
  });
  assert(items.every(it => order.every(v => Number.isFinite(it.s[v]))), 'missing variant score');
  const aucOf = (idx, v) => auc(idx.filter(i => items[i].healthy).map(i => items[i].s[v]), idx.filter(i => !items[i].healthy).map(i => items[i].s[v]));
  const all = items.map((_, i) => i);
  const draws = blockResamples(items, {stratumOf: it => it.healthy, blockOf: it => it.block, resamples: config.bootstrap.resamples, seed: config.bootstrap.seed});
  const boot = Object.fromEntries(order.map(v => [v, draws.map(idx => aucOf(idx, v))]));
  const median = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  report[model] = Object.fromEntries(order.map(v => {
    const h = items.filter(it => it.healthy).map(it => it.s[v]), d = items.filter(it => !it.healthy).map(it => it.s[v]);
    return [v, {
      auc: aucOf(all, v), aucRange: range95(boot[v]),
      diffVsOriginal: v === 'original' ? null : {estimate: aucOf(all, v) - aucOf(all, 'original'), range: range95(boot[v].map((x, k) => x - boot.original[k]))},
      medianHealthy: median(h), medianDamaged: median(d),
      healthyAtLeastHalf: h.filter(x => x >= .5).length / h.length, damagedAtHigh: d.filter(x => x >= config.gate.highHealthy).length / d.length,
      n: {healthy: h.length, damaged: d.length, blocks: new Set(items.map(it => it.healthy + '|' + it.block)).size},
    }];
  }));
}

const v2 = report.v2;
const scenario = v2.natural.auc >= cfg.recoveredAuc && v2.original.auc < cfg.failingAuc ? 'background' : 'features';
fs.writeFileSync('lab/bp2/diagnostic.json', JSON.stringify({scenario, rule: {recoveredAuc: cfg.recoveredAuc, failingAuc: cfg.failingAuc}, report}, null, 2));

const f = x => x.toFixed(2), pct = x => Math.round(100 * x) + '%';
let md = '# Papaya background test\n\n';
md += 'OpenSpec change `add-banana-papaya-heads`, tasks 2.1–2.3. Information only: nothing here was used to fit, calibrate or select a model. Rules in `config/crop-promotion.json`, locked before scoring (`lab/bp2/locked-diagnostic.json`).\n\n';
md += '**Photos.** The 155 fresh Agri-Vision4 papaya photos (78 healthy, 77 damaged). They are PNG files whose background was made transparent. Both models drop the transparency, so they saw every leaf on **black**: 122 of the 155 photos are more than 20% black. Each photo was scored in four versions, built from its own transparency mask: as before (black), on a blurred photo of another crop, cropped to the leaf, and on white.\n\n';
md += '**Banana is not tested.** The BLADE banana photos are full-frame close-ups with almost no background: 147 of 160 fail the 15–85% foreground rule, and the foreground masks of the rest were unreliable when reviewed before scoring (`lab/bp2/mask-review.json`).\n\n';
md += '**Heads.** The current Other plants heads: MobileNetV2 offline expanded raw, and the published SigLIP. Ranges: block bootstrap, ' + config.bootstrap.resamples + ' resamples, the collection’s existing blocks (' + report?.v2?.original?.n?.blocks + ' across both classes), seed ' + config.bootstrap.seed + '.\n\n';
for (const model of ['v2', 'sig']) {
  md += '## ' + names[model] + '\n\n| Version | AUC (95% range) | Change vs original (95% range) | Median healthy score: healthy / damaged leaves | Healthy leaves ≥ 50% healthy | Damaged leaves ≥ 80% healthy |\n|---|---|---|---|---|---|\n';
  for (const v of order) {
    const r = report[model][v];
    md += '| ' + label[v] + ' | ' + f(r.auc) + ' (' + f(r.aucRange.lo) + '–' + f(r.aucRange.hi) + ') | ' + (r.diffVsOriginal ? (r.diffVsOriginal.estimate >= 0 ? '+' : '') + f(r.diffVsOriginal.estimate) + ' (' + f(r.diffVsOriginal.range.lo) + ' to ' + f(r.diffVsOriginal.range.hi) + ')' : '–') + ' | ' + f(r.medianHealthy) + ' / ' + f(r.medianDamaged) + ' | ' + pct(r.healthyAtLeastHalf) + ' | ' + pct(r.damagedAtHigh) + ' |\n';
  }
  md += '\n';
}
md += '## Result of the fixed rule\n\n';
md += 'Rule: the background is the main cause if MobileNetV2 AUC on natural backgrounds is at least ' + cfg.recoveredAuc + ' while the original is below ' + cfg.failingAuc + '.\n\n';
md += scenario === 'background'
  ? '**Background.** MobileNetV2 AUC goes from ' + f(v2.original.auc) + ' (black background) to ' + f(v2.natural.auc) + ' on natural backgrounds. Its papaya failure on this collection comes mainly from the black backgrounds, not from papaya. This collection is therefore weak evidence about real phone photos, and it stays a development source only.\n'
  : '**Features (by the fixed rule).** MobileNetV2 AUC is ' + f(v2.original.auc) + ' on the original and ' + f(v2.natural.auc) + ' on natural backgrounds, which does not reach ' + cfg.recoveredAuc + '. The background still matters a lot: moving off black changes AUC by ' + (v2.natural.diffVsOriginal.estimate >= 0 ? '+' : '') + f(v2.natural.diffVsOriginal.estimate) + ' (95% range ' + f(v2.natural.diffVsOriginal.range.lo) + ' to ' + f(v2.natural.diffVsOriginal.range.hi) + ') on natural backgrounds and ' + (v2.white.diffVsOriginal.estimate >= 0 ? '+' : '') + f(v2.white.diffVsOriginal.estimate) + ' (' + f(v2.white.diffVsOriginal.range.lo) + ' to ' + f(v2.white.diffVsOriginal.range.hi) + ') on white. So the black backgrounds explain much of the near-chance result, but even on natural backgrounds MobileNetV2 separates papaya condition less well than SigLIP (' + f(report.sig.natural.auc) + '). The threshold is not moved after the fact.\n';
md += '\n**Leaf crop.** MobileNetV2 AUC cropped to the leaf: ' + f(v2.crop.auc) + ' (change ' + (v2.crop.diffVsOriginal.estimate >= 0 ? '+' : '') + f(v2.crop.diffVsOriginal.estimate) + ', 95% range ' + f(v2.crop.diffVsOriginal.range.lo) + ' to ' + f(v2.crop.diffVsOriginal.range.hi) + '). ' + (v2.crop.auc >= cfg.recoveredAuc ? 'Cropping recovers MobileNetV2 on this collection; whether to crop to the leaf in the app is a separate change for every crop, not part of this one.' : 'This does not reach ' + cfg.recoveredAuc + '. The crop keeps the black corners inside the box, so most of its gain is simply less black; it says little about cropping real phone photos, and no app change is proposed from it.') + '\n';
md += '\n**Limits.** One collection, from Bangladesh, with labels inherited from the source. Composites are a stand-in for real field photos: blurred backgrounds come from other crops’ photos, and leaf edges come from the collection’s own cut-outs.\n';
fs.writeFileSync('docs/results/banana-papaya-background.md', md);
console.log('scenario:', scenario);
for (const m of ['v2', 'sig']) console.log(m, order.map(v => v + ' ' + f(report[m][v].auc) + ' [' + f(report[m][v].aucRange.lo) + '-' + f(report[m][v].aucRange.hi) + '] medH ' + f(report[m][v].medianHealthy) + ' medD ' + f(report[m][v].medianDamaged)).join(' | '));
