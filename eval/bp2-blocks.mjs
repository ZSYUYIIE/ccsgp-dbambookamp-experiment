// Bootstrap blocks for the banana confirmation collection (Mendeley wfzpdmc5vx),
// task 4.2 of add-banana-papaya-heads. No model sees the photos.
// Rule (fixed before any confirmation photo is scored):
//   1. Sessions: the reviewed photos, all from one phone, are sorted by EXIF
//      capture time across the whole collection (every class). A new block starts
//      when the gap to the previous photo is more than 60 s, so repeat shots of one
//      leaf or plant share a block. A block can hold several classes; the
//      class-stratified bootstrap splits it by healthy/damaged.
//   2. Copies: two reviewed photos are merged into one block if they match under
//      the screen's measures (equal sha256, or 9x8 dHash Hamming <= 6 AND mean
//      thumbnail difference < 14) in any of the eight rotations/mirrors, or if one
//      correlates >= 0.95 with a crop of the other (eval/bp2-crop-match.mjs).
// Checks: every matching pair shares a block; mirrored, rotated and 90%-cropped
// copies made in memory land in their original's block; looser dHash pairs
// (Hamming <= 10 and difference < 20) across blocks are listed; prints the
// block-size distribution.
//   node eval/bp2-blocks.mjs   writes lab/bp2/confirm-blocks.json
import fs from 'node:fs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {verifyLocked} from './bp2-lock.mjs';
import {exifInfo} from './bp2-exif.mjs';
import {collectionThumbs, thumbsOf, nearDuplicatePairs} from './bp2-near-dups.mjs';
import {cropThumbs, bestCrop} from './bp2-crop-match.mjs';

export const gapSeconds = 60, cropMin = 0.95;
verifyLocked('.', {require: ['lab/bp2/confirm-excluded.json']});
const review = JSON.parse(fs.readFileSync('lab/bp2/confirm-excluded.json'));
const excluded = new Set(review.excluded.map(x => x.sha256));
const rows = (await collectionThumbs()).filter(r => !excluded.has(r.sha256));
assert.equal(rows.length, review.kept.healthy + review.kept.damaged);
for (const r of rows) {
  const buf = fs.readFileSync('data/bp2-confirm/' + r.path);
  r.time = exifInfo((await sharp(buf).metadata()).exif).time;
  assert(r.time, 'reviewed photo without capture time: ' + r.path);
  r.sec = Date.parse(r.time.replace(' ', 'T') + 'Z') / 1000;
  r.c = await cropThumbs(buf);
}
rows.sort((a, b) => a.sec - b.sec || a.path.localeCompare(b.path));
const name = r => r.path.split('/')[1];

function cropPairsOf(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = bestCrop(list[i].c, list[j].c), b = bestCrop(list[j].c, list[i].c), m = a.score >= b.score ? a : b;
    if (m.score >= cropMin) out.push([i, j, m]);
  }
  return out;
}

// Photos without a time (only the self-test copies below) start their own session.
function assignBlocks(list) {
  const parent = list.map((_, i) => i);
  const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  for (let i = 1; i < list.length; i++) if (list[i].sec != null && list[i - 1].sec != null && list[i].sec - list[i - 1].sec <= gapSeconds) parent[find(i)] = find(i - 1);
  const pairs = nearDuplicatePairs(list), crops = cropPairsOf(list);
  let merged = 0;
  for (const [i, j] of [...pairs, ...crops]) if (find(i) !== find(j)) { parent[find(j)] = find(i); merged++; }
  // Block id: capture time of the block's first photo.
  const blockOf = list.map((_, i) => 'bd/' + (list[find(i)].time ?? 'copy').replace(' ', 'T'));
  for (const [i, j] of [...pairs, ...crops]) assert.equal(blockOf[i], blockOf[j], 'matching photos in different blocks: ' + list[i].path + ' ' + list[j].path);
  return {blockOf, pairs, crops, merged};
}
const {blockOf, pairs, crops, merged} = assignBlocks(rows);

// Self-test of "patches from one original photo share a block": for 12 reviewed
// photos (the first by sha256), add mirrored, rotated and 90%-centre-cropped
// copies made in memory, with no capture time, and check where they land.
const probes = rows.slice().sort((a, b) => a.sha256.localeCompare(b.sha256)).slice(0, 12);
const copyOps = {
  mirror: s => s.flop(),
  rotate180: s => s.rotate(180),
  crop90: (s, m) => s.extract({left: Math.round(m.width * 0.05), top: Math.round(m.height * 0.05), width: Math.round(m.width * 0.9), height: Math.round(m.height * 0.9)}),
};
const copies = [];
for (const r of probes) for (const [op, f] of Object.entries(copyOps)) {
  const upright = await sharp('data/bp2-confirm/' + r.path).rotate().toBuffer();
  const buf = await f(sharp(upright), await sharp(upright).metadata()).jpeg({quality: 90}).toBuffer();
  copies.push({path: 'copy/' + op + '/' + r.path, sha256: 'copy:' + op + ':' + r.sha256, t: await thumbsOf(buf), c: await cropThumbs(buf), sec: null, time: null, of: r.sha256, op});
}
const test = assignBlocks([...rows, ...copies]);
const selfTest = {};
for (const op of Object.keys(copyOps)) {
  const ks = copies.map((c, k) => k).filter(k => copies[k].op === op);
  const same = ks.filter(k => test.blockOf[rows.length + k] === test.blockOf[rows.findIndex(r => r.sha256 === copies[k].of)]).length;
  selfTest[op] = {copies: ks.length, inOriginalBlock: same};
  console.log('self-test', op + ':', same, 'of', ks.length, "copies share the original photo's block");
  assert.equal(same, ks.length, 'a ' + op + ' copy left its original block');
}

// Looser pairs looked at side by side on a contact sheet.
const lookedAt = {'pestalotiopsis23.jpg~pestalotiopsis45.jpg': 'looked at side by side: different leaves (different lesion pattern)'};
const loose = nearDuplicatePairs(rows, d => d.hamming <= 10 && d.meanDiff < 20).filter(([i, j]) => blockOf[i] !== blockOf[j]);
const sizes = {};
for (const label of ['healthy', 'damaged']) {
  const per = Object.values(Object.groupBy(rows.map((r, i) => ({r, b: blockOf[i]})).filter(x => x.r.label === label), x => x.b)).map(v => v.length).sort((a, b) => b - a);
  const hist = Object.fromEntries(Object.entries(Object.groupBy(per, s => s)).map(([k, v]) => [k, v.length]));
  sizes[label] = {photos: per.reduce((a, b) => a + b, 0), blocks: per.length, largest: per[0], sizes: per, histogram: hist};
  console.log(label + ':', sizes[label].photos, 'photos in', per.length, 'blocks; sizes', per.join(','), '; size: count', JSON.stringify(hist));
}
console.log('screen-measure pairs (8 transforms):', pairs.length, '; crop pairs (>= ' + cropMin + '):', crops.length, '; all share a block; merges beyond sessions:', merged);
console.log('looser dHash pairs (Hamming <= 10, difference < 20) across blocks:', loose.length, loose.map(([i, j, op, d]) => name(rows[i]) + '~' + name(rows[j]) + ' ' + op + ' ' + d.hamming + '/' + d.meanDiff.toFixed(1)).join('; '));

fs.writeFileSync('lab/bp2/confirm-blocks.json', JSON.stringify({
  _readme: 'Bootstrap blocks (task 4.2) for the reviewed banana confirmation photos (Mendeley wfzpdmc5vx, after lab/bp2/confirm-excluded.json), written by eval/bp2-blocks.mjs before any confirmation photo was scored. Locked in lab/bp2/locked.json (confirmation).',
  rule: 'Sort the reviewed photos (one phone, Xiaomi M2006C3MG) by EXIF capture time across all classes; start a new block when the gap to the previous photo exceeds ' + gapSeconds + ' s. Then merge any two photos that match under the screen measures (equal sha256, or 9x8 dHash Hamming <= 6 and mean thumbnail difference < 14) in any rotation or mirror, or whose 12x12 crop correlation is >= ' + cropMin + '. Block id = bd/<capture time of its first photo>. The bootstrap is class-stratified, so a block holding healthy and damaged photos is resampled separately in each class.',
  why: 'Repeat shots of one leaf are seconds apart on the contact sheets (median gap between consecutive photos 10 s, 90th percentile 42 s); a 60 s gap chains them, and usually the neighbouring plants of the same walk too, which errs towards larger blocks. The crop and mirror copies the label review found (17 confirmed) had no camera EXIF and were removed; on them the crop correlation scored 0.58-0.96, and unrelated photos reach 0.93, so the crop merge only catches clear crops. Same plants revisited on another day (17, 22 and 25 Oct 2023) cannot be detected.',
  gapSeconds, cropMin,
  check: {
    selfTest,
    screenPairs: pairs.length,
    cropPairs: crops.map(([i, j, m]) => ({a: name(rows[i]), b: name(rows[j]), score: +m.score.toFixed(3), transform: m.op, scale: m.scale})),
    pairsInDifferentBlocks: 0,
    mergesBeyondSessions: merged,
    looserPairsAcrossBlocks: loose.map(([i, j, op, d]) => ({a: name(rows[i]), b: name(rows[j]), transform: op, hamming: d.hamming, meanDiff: +d.meanDiff.toFixed(1), note: lookedAt[name(rows[i]) + '~' + name(rows[j])] ?? 'not looked at'})),
  },
  sizes,
  photos: rows.map((r, i) => ({file: name(r), sha256: r.sha256, sourceLabel: r.sourceLabel, label: r.label, time: r.time, block: blockOf[i]})),
}, null, 2) + '\n');
console.log('wrote lab/bp2/confirm-blocks.json');
