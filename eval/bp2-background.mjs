// Background diagnostic, step 1: build paired test variants of the earlier fresh
// banana (BLADE) and papaya (Agri-Vision4) photos. Information only: nothing here
// is used to fit, calibrate or select a head (OpenSpec change add-banana-papaya-heads).
//
//   node eval/bp2-background.mjs          build variants + review sheet
//   node eval/bp2-background.mjs --check  rebuild in memory, confirm identical hashes
import fs from 'node:fs';
import sharp from 'sharp';
import ort from 'onnxruntime-node';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const read = p => JSON.parse(fs.readFileSync(p));
const hash = b => createHash('sha256').update(b).digest('hex');
const cfg = read('config/crop-promotion.json').diagnostic;
const out = 'results/bp2/', dest = out + 'variants/';
fs.mkdirSync('lab/bp2', {recursive: true});
const check = process.argv.includes('--check');
fs.mkdirSync(dest, {recursive: true});

// The rules must be locked before any variant is scored.
const lockFile = 'lab/bp2/locked-diagnostic.json';
// Line endings are normalised so a Windows checkout gives the same hash.
const configHash = hash(fs.readFileSync('config/crop-promotion.json', 'utf8').replace(/\r\n/g, '\n'));
const allowed = l => [l.config, ...(l.amendments ?? []).map(a => a.config)];
if (!fs.existsSync(lockFile)) fs.writeFileSync(lockFile, JSON.stringify({config: configHash, lockedAt: new Date().toISOString()}, null, 2));
assert(allowed(read(lockFile)).includes(configHash), 'config/crop-promotion.json changed after it was locked, without a recorded amendment');

const photos = read('results/banana-papaya/manifest.json').filter(r => r.part === 'final');
const plates = read('results/bintan/manifest.json')
  .filter(r => ['cassava', 'cucumber', 'pineapple', 'chili', 'guava', 'mango'].includes(r.species))
  .sort((a, b) => a.sha256.localeCompare(b.sha256));
const pickPlate = sha => plates[parseInt(hash('plate' + sha).slice(0, 8), 16) % plates.length];

assert.equal(hash(fs.readFileSync('results/multi/u2.onnx')), '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8');
const net = await ort.InferenceSession.create('results/multi/u2.onnx', {intraOpNumThreads: 3});

// u2 salient-object mask for a photo without alpha, as soft values 0..1 at the photo's size.
async function u2Mask(rgb, w, h) {
  const {data: small, info} = await sharp(rgb, {raw: {width: w, height: h, channels: 3}})
    .resize(320, 320, {fit: 'inside'}).raw().toBuffer({resolveWithObject: true});
  const N = 320 * 320, x = new Float32Array(3 * N), dx = (320 - info.width) >> 1, dy = (320 - info.height) >> 1;
  const mean = [.485, .456, .406], sd = [.229, .224, .225];
  for (let j = 0; j < info.height; j++) for (let i = 0; i < info.width; i++) for (let c = 0; c < 3; c++)
    x[c * N + (j + dy) * 320 + i + dx] = (small[3 * (j * info.width + i) + c] / 255 - mean[c]) / sd[c];
  const res = await net.run({[net.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, 320, 320])});
  const m = res[net.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j < info.height; j++) for (let i = 0; i < info.width; i++) { const v = m[(j + dy) * 320 + i + dx]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const crop = Buffer.alloc(info.width * info.height);
  for (let j = 0; j < info.height; j++) for (let i = 0; i < info.width; i++)
    crop[j * info.width + i] = Math.round(255 * (m[(j + dy) * 320 + i + dx] - lo) / Math.max(hi - lo, 1e-6));
  const full = await sharp(crop, {raw: {width: info.width, height: info.height, channels: 1}}).resize(w, h, {fit: 'fill'}).raw().toBuffer();
  return Float32Array.from(full, v => v / 255);
}

function bbox(mask, w, h, t) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (mask[j * w + i] >= t) { x0 = Math.min(x0, i); y0 = Math.min(y0, j); x1 = Math.max(x1, i); y1 = Math.max(y1, j); }
  if (x1 < 0) return null;
  const mx = Math.round((x1 - x0 + 1) * cfg.cropMargin), my = Math.round((y1 - y0 + 1) * cfg.cropMargin);
  const left = Math.max(0, x0 - mx), top = Math.max(0, y0 - my);
  return {left, top, width: Math.min(w, x1 + mx + 1) - left, height: Math.min(h, y1 + my + 1) - top};
}

const blend = (fg, bg, a) => { const o = Buffer.alloc(fg.length); for (let p = 0; p < a.length; p++) for (let c = 0; c < 3; c++) o[3 * p + c] = Math.round(a[p] * fg[3 * p + c] + (1 - a[p]) * bg[3 * p + c]); return o; };

const list = [], skipped = [];
for (const r of photos) {
  const img = sharp(r.local).rotate();
  const meta = await sharp(r.local).metadata();
  const {data: rgba, info} = await img.clone().ensureAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject: true});
  const w = info.width, h = info.height, area = w * h;
  // What the models already saw: alpha dropped, RGB kept.
  const seen = Buffer.alloc(3 * area);
  for (let p = 0; p < area; p++) for (let c = 0; c < 3; c++) seen[3 * p + c] = rgba[4 * p + c];
  let mask, source;
  if (meta.hasAlpha) { mask = Float32Array.from({length: area}, (_, p) => rgba[4 * p + 3] / 255); source = 'alpha'; }
  else { mask = await u2Mask(seen, w, h); source = 'u2'; }
  const t = source === 'alpha' ? cfg.masks.alphaThreshold / 255 : cfg.masks.u2Foreground;
  const fg = mask.reduce((s, v) => s + (v >= t), 0) / area;
  if (!(fg > 0)) console.log('empty', r.species, source, fg, r.local);
  if (source === 'u2' && (fg < cfg.masks.u2MinForeground || fg > cfg.masks.u2MaxForeground)) { skipped.push({sha256: r.sha256, species: r.species, label: r.label, foreground: +fg.toFixed(3)}); continue; }
  const plate = pickPlate(r.sha256);
  const bg = await sharp(plate.local).rotate().removeAlpha().toColourspace('srgb').resize(w, h, {fit: 'cover'}).blur(cfg.blurSigma).raw().toBuffer();
  const variants = {natural: blend(seen, bg, mask)};
  const box = bbox(mask, w, h, t);
  if (!box) { skipped.push({sha256: r.sha256, species: r.species, label: r.label, foreground: +fg.toFixed(3), reason: 'empty mask'}); continue; }
  variants.crop = {box};
  if (source === 'alpha') variants.white = blend(seen, Buffer.alloc(3 * area, 255), mask);
  else variants.black = blend(seen, Buffer.alloc(3 * area, 0), mask);
  for (const [variant, data] of Object.entries(variants)) {
    const png = variant === 'crop'
      ? await sharp(seen, {raw: {width: w, height: h, channels: 3}}).extract(data.box).png().toBuffer()
      : await sharp(data, {raw: {width: w, height: h, channels: 3}}).png().toBuffer();
    const sha256 = hash(png), local = dest + r.sha256.slice(0, 16) + '-' + variant + '.png';
    if (!check) fs.writeFileSync(local, png);
    list.push({sha256, local, variant, original: r.sha256, species: r.species, label: r.label, block: r.block ?? r.sha256, dataset: r.dataset, mask: source, foreground: +fg.toFixed(3), plate: variant === 'natural' ? plate.sha256 : undefined});
  }
}
await net.release();

if (check) {
  const before = new Map(read(out + 'variants.json').map(r => [r.local, r.sha256]));
  const diff = list.filter(r => before.get(r.local) !== r.sha256);
  console.log(diff.length ? 'MISMATCH ' + diff.length : 'identical: ' + list.length + ' variant hashes match');
  process.exit(diff.length ? 1 : 0);
}
fs.writeFileSync(out + 'variants.json', JSON.stringify(list, null, 1));
fs.writeFileSync(out + 'variants-skipped.json', JSON.stringify(skipped, null, 1));

// Review sheet: 4 photos per crop and label, original then each variant.
const thumbs = [];
let row = 0;
for (const [cell, rows] of Object.entries(Object.groupBy(list, r => r.species + '-' + r.label))) {
  const originals = [...new Set(rows.map(r => r.original))].slice(0, 4);
  originals.forEach((o, k) => {
    const src = photos.find(p => p.sha256 === o).local;
    const items = [src, ...rows.filter(r => r.original === o).map(r => r.local)];
    items.forEach((f, v) => thumbs.push({f, left: k * 4 * 100 + v * 100, top: row * 100}));
  });
  row++;
}
const inputs = await Promise.all(thumbs.map(async t => ({input: await sharp(t.f).removeAlpha().resize(96, 96, {fit: 'contain', background: '#808080'}).png().toBuffer(), left: t.left, top: t.top})));
await sharp({create: {width: 1600, height: row * 100, channels: 3, background: '#ffffff'}}).composite(inputs).png().toFile(out + 'variants-review.png');
const counts = Object.entries(Object.groupBy(list, r => r.species + '/' + r.variant)).map(([k, v]) => k + ': ' + v.length);
console.log(counts.join('\n'), '\nskipped (mask outside 15-85%):', Object.entries(Object.groupBy(skipped, r => r.species + '/' + r.label)).map(([k, v]) => k + ' ' + v.length).join(', '));
