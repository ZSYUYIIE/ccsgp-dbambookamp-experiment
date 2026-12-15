// Feature parity for add-banana-papaya-heads (before task 5.1). Photos downloaded
// to data/bp2-confirm/ that are byte-identical (equal SHA-256) to a development row
// are run through eval/bp2-features.mjs, the pipeline used for the confirmation
// photos, and compared with their pack features (lab/bp2/features-{v2,sig}.f32).
// A model may be scored only if every photo has cosine >= 0.999. No head is applied.
//   node eval/bp2-parity.mjs   writes lab/bp2/feature-parity.json
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {loadDevPack} from './bp2-pack-load.mjs';
import {openEncoders, encoderFiles, cosine} from './bp2-features.mjs';

export const minCosine = 0.999;
const root = 'data/bp2-confirm/';
const {rows} = loadDevPack();
const dev = new Map(rows.map(r => [r.sha256, r]));
const seen = new Set(), photos = [];
for (const r of JSON.parse(fs.readFileSync(root + 'manifest.json'))) {
  if (!dev.has(r.sha256) || seen.has(r.sha256)) continue;
  // The manifest hash must still match the file on disk.
  if (createHash('sha256').update(fs.readFileSync(root + r.path)).digest('hex') !== r.sha256) throw new Error('hash changed: ' + r.path);
  seen.add(r.sha256);
  photos.push({path: r.path, collection: r.collection, sha256: r.sha256});
}
if (photos.length < 10) throw new Error('only ' + photos.length + ' byte-identical development photos found; need >= 10');

const enc = await openEncoders(['v2', 'sig']);
const fileSha = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const result = {
  _readme: 'Feature parity (eval/bp2-parity.mjs): photos in data/bp2-confirm/ byte-identical to development rows, re-encoded with eval/bp2-features.mjs and compared with the pack features. A model is scored on confirmation photos only if every cosine >= minCosine. Cosine only; no head was applied.',
  minCosine,
  photos: photos.length,
  models: {},
};
const per = {v2: [], sig: []};
for (const p of photos) {
  const f = await enc.embed(root + p.path), d = dev.get(p.sha256);
  for (const m of ['v2', 'sig']) per[m].push({sha256: p.sha256, dataset: d.dataset, label: d.label, from: p.collection, cosine: cosine(f[m], d[m]), maxAbsDiff: Math.max(...f[m].map((v, i) => Math.abs(v - d[m][i])))});
}
await enc.release();
for (const m of ['v2', 'sig']) {
  const c = per[m].map(x => x.cosine);
  result.models[m] = {
    encoder: encoderFiles[m], encoderSha256: fileSha(encoderFiles[m]),
    packEncoder: m === 'v2' ? 'results/v2-features.onnx (user machine only)' : encoderFiles[m],
    min: Math.min(...c), median: c.slice().sort((a, b) => a - b)[c.length >> 1], max: Math.max(...c),
    maxAbsDiff: Math.max(...per[m].map(x => x.maxAbsDiff)),
    pass: c.every(x => x >= minCosine),
    perPhoto: per[m],
  };
  console.log(m, 'min', result.models[m].min.toFixed(6), 'median', result.models[m].median.toFixed(6), 'max', result.models[m].max.toFixed(6), 'max |diff|', result.models[m].maxAbsDiff.toExponential(2), result.models[m].pass ? 'PASS' : 'FAIL');
}
fs.writeFileSync('lab/bp2/feature-parity.json', JSON.stringify(result, null, 2) + '\n');
console.log('wrote lab/bp2/feature-parity.json,', photos.length, 'photos');
