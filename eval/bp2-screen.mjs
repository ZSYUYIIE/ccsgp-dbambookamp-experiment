// Similarity screen of candidate confirmation photos (OpenSpec change
// add-banana-papaya-heads, task 4.1). Search and screen only: nothing is scored.
// Same thumbnails and thresholds as eval/bp-screen.mjs: a photo matches an earlier
// one if its sha256 is equal, or its 9x8 greyscale dHash differs in <= 6 of 64
// bits AND the mean absolute thumbnail difference is < 14 grey levels. Earlier
// photos = lab/bp2/known-thumbs.json (every photo of earlier rounds). Accepted
// photos join the known set, so duplicates inside or across candidates are also
// caught (as in bp-screen.mjs). Added here: a photo that is not matched as is
// is also compared, rotated by 90/180/270 degrees and mirrored both ways, with the
// earlier photos, because some re-published collections rotate the originals.
//   node eval/bp2-screen.mjs   reads data/bp2-confirm/ (local downloads, gitignored)
//   writes data/bp2-confirm/manifest.json (local: per-photo provenance and result)
//   and lab/bp2/confirmation-screen.json (counts only, no photos)
import fs from 'node:fs';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {loadKnownThumbs} from './bp2-pack-load.mjs';

const root = 'data/bp2-confirm/';
const read = p => JSON.parse(fs.readFileSync(root + p));
const sha = b => createHash('sha256').update(b).digest('hex');
const collections = [
  {id: 'mendeley:wfzpdmc5vx', crop: 'banana', photos: () => read('banana-bd/_files.json').map(f => ({path: 'banana-bd/' + f.file, sourceLabel: f.file.replace(/\d+\..*$/, ''), url: f.url}))
    .map(p => ({...p, label: p.sourceLabel === 'fresh' ? 'healthy' : 'damaged'}))},
  {id: 'hf:as-cle-bert/banana-disease-classification', crop: 'banana', photos: () => ['banana-kaggle-sujay', 'banana-kaggle-sujay-test'].flatMap(d => read(d + '/_rows.json').map(r => ({path: d + '/' + r.file, sourceLabel: r.label, row: d.endsWith('test') ? 'test/' + r.row_idx : 'train/' + r.row_idx})))
    .map(p => ({...p, label: p.sourceLabel === 'banana_healthy_leaf' ? 'healthy' : 'damaged'}))},
  {id: 'mendeley:6243z8r6t6 (banana classes, sample)', crop: 'banana', photos: () => read('banana-tn/_sample.json').filter(r => fs.existsSync(root + 'banana-tn/' + r.file)).map(r => ({path: 'banana-tn/' + r.file, sourceLabel: 'yolo class ' + r.cls, split: r.split, label: r.group === 'healthy' ? 'healthy' : 'damaged'}))},
  {id: 'hf:Project-AgML/banana_leaf_nutrient_classification (raw, sample)', crop: 'banana', photos: () => ['banana-nutrient', 'banana-nutrient-def'].flatMap(d => read(d + '/_rows.json').map(r => ({path: d + '/' + r.file, sourceLabel: r.label, row: r.row_idx, label: r.label === 'Healthy' ? 'healthy' : 'damaged'})))},
  {id: 'mendeley:5555cvmmgb (PSMCMD papaya)', crop: 'papaya', photos: () => fs.readdirSync(root + 'psmcmd/Papaya-sugarcane dataset').flatMap(c => fs.readdirSync(root + 'psmcmd/Papaya-sugarcane dataset/' + c).sort().map(f => ({path: 'psmcmd/Papaya-sugarcane dataset/' + c + '/' + f, sourceLabel: c, label: c === 'Papaya Healthy' ? 'healthy' : 'damaged'})))},
  {id: 'mendeley:c34t55y9gj (Dhaka combined, papaya)', crop: 'papaya', photos: () => fs.readdirSync(root + 'dhk/combine dataset(papaya, Zucchini,Bottle Gourd)/papaya').flatMap(c => fs.readdirSync(root + 'dhk/combine dataset(papaya, Zucchini,Bottle Gourd)/papaya/' + c).sort().map(f => ({path: 'dhk/combine dataset(papaya, Zucchini,Bottle Gourd)/papaya/' + c + '/' + f, sourceLabel: c, label: c === 'healthy_leaf' ? 'healthy' : 'damaged'})))},
  {id: 'hf:Project-AgML/papaya_leaf_disease_classification_bd (sample)', crop: 'papaya', photos: () => ['papaya-agml-bd', 'papaya-agml-bd-h', 'papaya-agml-bd-d', 'papaya-agml-bd-d2', 'papaya-agml-bd-d3'].flatMap(d => read(d + '/_rows.json').map(r => ({path: d + '/' + r.file, sourceLabel: r.label, row: r.row_idx ?? r.shard + '#' + r.index, label: r.label === 'Healthy Leaf' ? 'healthy' : 'damaged'})))},
  {id: 'mendeley:m4m6j2tjfj (TriCrop-Field papaya leaves)', crop: 'papaya', photos: () => fs.readdirSync(root + 'tcp/3 Fruit and Leaf Crops-Disease').flatMap(c => fs.readdirSync(root + 'tcp/3 Fruit and Leaf Crops-Disease/' + c).sort().map(f => ({path: 'tcp/3 Fruit and Leaf Crops-Disease/' + c + '/' + f, sourceLabel: c, label: c === 'Papaya Healthy leaf' ? 'healthy' : 'damaged'})))},
];

const bits = new Uint8Array(256);
for (let i = 1; i < 256; i++) bits[i] = bits[i >> 1] + (i & 1);
const dhash = p => { const d = Buffer.alloc(8); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (p[y * 9 + x] > p[y * 9 + x + 1]) d[y] |= 1 << x; return d; };
const known = loadKnownThumbs().map(k => ({sha: k.sha256, p: k.p, d: dhash(k.p), from: 'earlier: ' + k.species + ' ' + k.dataset}));
const earlierCount = known.length;
const matchOf = (a, list = known) => list.find(b => {
  if (a.sha === b.sha) return true;
  let n = 0; for (let i = 0; i < 8; i++) if ((n += bits[a.d[i] ^ b.d[i]]) > 6) return false;
  let e = 0; for (let i = 0; i < 72; i++) e += Math.abs(a.p[i] - b.p[i]);
  return e < 14 * 72;
});

const transforms = ['r90', 'r180', 'r270', 'flop', 'flip'];
const thumbOf = async (buf, op) => {
  let s = sharp(buf).rotate();
  if (op) s = sharp(await (op === 'flop' ? s.flop() : op === 'flip' ? s.flip() : s.rotate(+op.slice(1))).toBuffer());
  return s.greyscale().resize(9, 8, {fit: 'fill'}).raw().toBuffer();
};
const manifest = [], summary = {};
for (const c of collections) {
  const s = summary[c.id] = {crop: c.crop, screened: {healthy: 0, damaged: 0}, clean: {healthy: 0, damaged: 0}, matchEarlier: {}, matchEarlierTransformed: {}, matchWithinCandidates: 0};
  for (const ph of c.photos()) {
    const buf = fs.readFileSync(root + ph.path);
    const p = await thumbOf(buf);
    const a = {sha: sha(buf), p, d: dhash(p), from: 'candidate: ' + c.id};
    let m = matchOf(a), op = null;
    for (const o of m ? [] : transforms) {
      const q = await thumbOf(buf, o);
      m = matchOf({sha: null, p: q, d: dhash(q)}, known.slice(0, earlierCount));
      if (m) { op = o; break; }
    }
    s.screened[ph.label]++;
    if (m && op) s.matchEarlierTransformed[m.from] = (s.matchEarlierTransformed[m.from] ?? 0) + 1;
    else if (m && m.from.startsWith('earlier')) s.matchEarlier[m.from] = (s.matchEarlier[m.from] ?? 0) + 1;
    else if (m) s.matchWithinCandidates++;
    else { s.clean[ph.label]++; known.push(a); }
    manifest.push({collection: c.id, crop: c.crop, ...ph, sha256: a.sha, screen: m ? {match: m.sha, from: m.from, transform: op} : 'clean'});
  }
  console.log(c.id, JSON.stringify(s));
}
fs.writeFileSync(root + 'manifest.json', JSON.stringify(manifest));
fs.writeFileSync('lab/bp2/confirmation-screen.json', JSON.stringify({
  _readme: 'Similarity screen of candidate confirmation photos (eval/bp2-screen.mjs), counts only. No photo was scored by any model. Thresholds as eval/bp-screen.mjs: equal sha256, or dHash Hamming <= 6/64 and mean absolute 9x8 thumbnail difference < 14; unmatched photos are also checked rotated 90/180/270 and mirrored against the earlier photos. Accepted photos join the known set, so later duplicates count as matchWithinCandidates. Photos stay local in data/bp2-confirm/ (D-12).',
  earlierPhotos: earlierCount, knownThumbs: 'lab/bp2/known-thumbs.json', collections: summary,
}, null, 2));
