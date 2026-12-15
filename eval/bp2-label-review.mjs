// Label review of the banana confirmation collection (Mendeley wfzpdmc5vx,
// add-banana-papaya-heads, before task 5.1). Recorded before any confirmation
// photo is scored; no model sees the photos here. The decisions come from looking
// at the contact sheets of eval/bp2-review-sheets.mjs (results/bp2/review/):
//   1. Rule: every photo without the collection's camera EXIF (Xiaomi M2006C3MG
//      with a capture time) is excluded. On the sheets these are web images (some
//      with burnt-in text or image-library ID numbers) and cropped, mirrored or
//      rotated copies of other photos in the collection, with the EXIF stripped.
//      The copies the review confirmed side by side are named in `evidence`.
//   2. Healthy ('fresh') photos with visible brown or necrotic tissue are excluded
//      as ambiguous healthy references (as in the earlier blinded review,
//      eval/bp-screen.mjs), not relabelled.
// Photos the 4.1 screen marked as duplicates stay out as well.
//   node eval/bp2-label-review.mjs   writes lab/bp2/confirm-excluded.json
import fs from 'node:fs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {exifInfo} from './bp2-exif.mjs';

const root = 'data/bp2-confirm/', camera = 'Xiaomi M2006C3MG';
const minimum = JSON.parse(fs.readFileSync('config/crop-promotion.json')).confirmation;
const ambiguousHealthy = {
  'fresh26.jpg': 'red-brown discoloured patch on the right margin near the tip',
  'fresh50.jpg': 'small brown lesion with a hole in the blade',
  'fresh89.jpg': 'brown spot near the leaf tip',
};
// Seen on the sheets: burnt-in text or ID numbers, and copies confirmed side by side.
const evidence = {
  'cordana36.jpeg': 'burnt-in text "Cordana leaf spot"; web image', 'cordana89.jpg': 'mirrored copy of cordana36.jpeg (mirrored burnt-in text)',
  'cordana37.jpeg': 'burnt-in image-library ID number; web image', 'cordana90.jpg': 'copy of cordana37.jpeg with its ID number',
  'cordana32.jpeg': 'web image (427x223, no camera EXIF)', 'cordana85.jpg': 'copy of cordana32.jpeg', 'cordana91.jpg': 'cropped copy of cordana32.jpeg',
  'cordana34.jpeg': 'web image (427x293, no camera EXIF)', 'cordana87.jpg': 'copy of cordana34.jpeg',
  'cordana35.jpeg': 'web image (427x319, no camera EXIF)', 'cordana88.jpg': 'cropped copy of cordana35.jpeg',
  'cordana44.jpeg': 'web image (427x285, no camera EXIF)', 'cordana98.jpg': 'copy of cordana44.jpeg',
  'cordana61.jpg': 'cropped copy of cordana22.jpg', 'cordana62.jpg': 'mirrored copy of cordana11.jpg', 'cordana64.jpg': 'mirrored copy of cordana24.jpg',
  'cordana68.jpg': 'cropped copy of cordana18.jpg', 'cordana70.jpg': 'mirrored crop of cordana19.jpg', 'cordana73.jpg': 'cropped copy of cordana21.jpg',
  'cordana74.jpg': 'cropped copy of cordana23.jpg', 'cordana75.jpg': 'cropped copy of cordana17.jpg', 'cordana82.jpg': 'crop of cordana70.jpg',
  'cordana95.jpg': 'crop of cordana77.jpg', 'cordana97.jpg': 'rotated crop of cordana67.jpg',
  'sigatoka89.jpg': 'burnt-in image-library ID number; web image', 'sigatoka99.jpg': 'burnt-in image-library ID number; web image',
  'pestalotiopsis39.jpg': 'burnt-in white text marks on the leaf; web image',
};

const rows = JSON.parse(fs.readFileSync(root + 'manifest.json')).filter(r => r.collection === 'mendeley:wfzpdmc5vx');
assert.equal(rows.length, 424);
const excluded = [], kept = {healthy: 0, damaged: 0}, keptBy = {};
for (const r of rows) {
  const file = r.path.split('/')[1];
  const e = exifInfo((await sharp(root + r.path).metadata()).exif);
  const base = {file, sha256: r.sha256, sourceLabel: r.sourceLabel, label: r.label};
  if (r.screen !== 'clean') excluded.push({...base, reason: 'duplicate', detail: '4.1 screen: same photo as ' + rows.find(x => x.sha256 === r.screen.match)?.path.split('/')[1]});
  else if ([e.make, e.model].join(' ') !== camera || !e.time) excluded.push({...base, reason: 'noCameraExif', detail: evidence[file] ?? 'no camera EXIF; web image or edited copy (crop, mirror or rotation) of another photo'});
  else if (ambiguousHealthy[file]) { assert.equal(r.label, 'healthy'); excluded.push({...base, reason: 'ambiguousHealthy', detail: ambiguousHealthy[file]}); }
  else { kept[r.label]++; keptBy[r.sourceLabel] = (keptBy[r.sourceLabel] ?? 0) + 1; }
}
for (const f of [...Object.keys(evidence), ...Object.keys(ambiguousHealthy)]) assert(excluded.some(x => x.file === f), f + ' is listed but was not excluded');
const counts = Object.fromEntries(Object.entries(Object.groupBy(excluded, x => x.reason + ' | ' + x.sourceLabel)).map(([k, v]) => [k, v.length]));
console.log('excluded', excluded.length, counts);
console.log('kept', kept, keptBy);
assert(kept.healthy >= minimum.minHealthy && kept.damaged >= minimum.minDamaged, 'fewer than the confirmation minimum remain after the review');

fs.writeFileSync('lab/bp2/confirm-excluded.json', JSON.stringify({
  _readme: 'Label review of the banana confirmation collection (Mendeley wfzpdmc5vx), written by eval/bp2-label-review.mjs from the contact sheets of eval/bp2-review-sheets.mjs, before any confirmation photo was scored. Its SHA-256 is locked in lab/bp2/locked.json (confirmation); eval/bp2-confirm.mjs refuses to run if it changes. Reasons: duplicate = removed by the 4.1 screen; noCameraExif = no Xiaomi M2006C3MG EXIF with a capture time (web images, some with burnt-in text or ID numbers, and cropped/mirrored/rotated copies of other photos in the collection; confirmed examples in detail); ambiguousHealthy = healthy photo with visible brown or necrotic tissue, omitted rather than relabelled.',
  collection: 'mendeley:wfzpdmc5vx',
  reviewed: rows.length,
  kept: {...kept, bySourceLabel: keptBy},
  excludedCounts: counts,
  excluded,
}, null, 2) + '\n');
console.log('wrote lab/bp2/confirm-excluded.json');
