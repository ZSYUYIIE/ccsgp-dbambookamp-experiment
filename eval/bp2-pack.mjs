// Handoff pack for OpenSpec change add-banana-papaya-heads (tasks 3.x-4.1), so an
// agent without the local photos can fit and screen. No photos are included (D-12):
// only metadata, frozen image features and 9x8 greyscale screening thumbnails.
//
//   node eval/bp2-pack.mjs           build lab/bp2/
//   node eval/bp2-pack.mjs --check   confirm the pack matches results/ exactly
import fs from 'node:fs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loadDevPack} from './bp2-pack-load.mjs';

const read = p => JSON.parse(fs.readFileSync(p));
const hash = b => createHash('sha256').update(b).digest('hex');
const dir = 'lab/bp2/';
const isTarget = r => r.species === 'banana' || r.species === 'papaya';
const cohorts = {
  'banana-papaya': read('results/banana-papaya/manifest.json'),
  'general-v2': read('results/general-v2/manifest.json'),
  bintan: read('results/bintan/manifest.json'),
};
const dev = Object.entries(cohorts).flatMap(([cohort, rows]) => rows.filter(isTarget).map(r => ({
  sha256: r.sha256, species: r.species, label: r.label, dataset: r.dataset,
  sourceLabel: r.sourceLabel ?? r.source ?? null, block: r.block ?? r.sha256, cohort, part: r.part ?? null,
})));
assert.equal(new Set(dev.map(r => r.sha256)).size, dev.length, 'a photo appears twice');

if (process.argv.includes('--check')) {
  const pack = loadDevPack();
  assert.equal(pack.rows.length, dev.length);
  for (const r of pack.rows) for (const m of ['v2', 'sig']) {
    const want = read('results/' + m + '/' + r.sha256).emb;
    assert.equal(r[m].length, want.length);
    for (let i = 0; i < want.length; i++) assert.equal(r[m][i], Math.fround(want[i]), r.sha256 + ' ' + m);
  }
  console.log('pack matches results/ for', pack.rows.length, 'rows x 2 models');
  process.exit(0);
}

fs.mkdirSync(dir, {recursive: true});
const files = {};
for (const m of ['v2', 'sig']) {
  const dim = read('results/' + m + '/' + dev[0].sha256).emb.length;
  const mat = new Float32Array(dev.length * dim);
  dev.forEach((r, k) => { const e = read('results/' + m + '/' + r.sha256).emb; assert.equal(e.length, dim); mat.set(e, k * dim); });
  const buf = Buffer.from(mat.buffer);
  fs.writeFileSync(dir + 'features-' + m + '.f32', buf);
  files['features-' + m + '.f32'] = {sha256: hash(buf), rows: dev.length, dim, dtype: 'float32 little-endian, row-major, rows in dev-rows.json order'};
}
const rowsText = JSON.stringify(dev);
fs.writeFileSync(dir + 'dev-rows.json', rowsText);
files['dev-rows.json'] = {sha256: hash(rowsText), rows: dev.length};

// Screening thumbnails, made exactly as eval/bp-screen.mjs makes them.
const prior = Object.values(cohorts).flat();
const thumbs = [];
for (const r of prior) {
  const cache = 'results/cal/thumb/' + r.sha256;
  const p = fs.existsSync(cache) ? fs.readFileSync(cache) : await sharp(r.local).rotate().greyscale().resize(9, 8, {fit: 'fill'}).raw().toBuffer();
  thumbs.push([r.sha256, r.species, r.dataset, p.toString('base64')]);
}
const thumbText = JSON.stringify(thumbs);
fs.writeFileSync(dir + 'known-thumbs.json', thumbText);
files['known-thumbs.json'] = {sha256: hash(thumbText), rows: thumbs.length, format: '[sha256, species, dataset, base64 of the raw 9x8 greyscale thumbnail used by eval/bp-screen.mjs]'};

fs.writeFileSync(dir + 'pack.json', JSON.stringify({
  _readme: 'Handoff pack for add-banana-papaya-heads. Load with eval/bp2-pack-load.mjs. Features are frozen image embeddings (already L2-normalised), not photos. MobileNetV2 = results/v2-features.onnx pooled features (key v2); SigLIP = Xenova/siglip-base-patch16-224 rev 4649052661e53c7000355844105f8a1792088239 q8 pooler_output (key sig).',
  builtFrom: ['results/banana-papaya/manifest.json', 'results/general-v2/manifest.json (banana, papaya rows)', 'results/bintan/manifest.json (banana, papaya rows)'],
  counts: Object.fromEntries(Object.entries(Object.groupBy(dev, r => r.species + ' | ' + r.dataset + ' | ' + r.label)).map(([k, v]) => [k, v.length])),
  files,
}, null, 2));
console.log('dev rows', dev.length, '| thumbnails', thumbs.length, '|', Object.entries(files).map(([k, v]) => k + ' ' + (fs.statSync(dir + k).size / 1e6).toFixed(1) + ' MB').join(', '));
