// Near-duplicates inside the banana confirmation collection (Mendeley wfzpdmc5vx),
// for the label review and the bootstrap blocks of add-banana-papaya-heads.
// The 4.1 screen compared rotated and mirrored versions only with earlier photos;
// this compares every pair of photos in the collection under all eight
// rotations/mirrors, with the eval/bp-screen.mjs thresholds (equal sha256, or 9x8
// dHash Hamming <= 6 of 64 AND mean absolute thumbnail difference < 14).
// Visual comparison only: no model sees the photos.
//   import {nearDuplicatePairs} from './bp2-near-dups.mjs'
import fs from 'node:fs';
import sharp from 'sharp';

export const root = 'data/bp2-confirm/';
export const collection = 'mendeley:wfzpdmc5vx';
export const ops = ['id', 'r90', 'r180', 'r270', 'flop', 'flip', 'transpose', 'transverse'];
const bits = new Uint8Array(256);
for (let i = 1; i < 256; i++) bits[i] = bits[i >> 1] + (i & 1);
const dhash = p => { const d = Buffer.alloc(8); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (p[y * 9 + x] > p[y * 9 + x + 1]) d[y] |= 1 << x; return d; };

async function thumb(buf, op) {
  let s = sharp(buf).rotate();
  if (op !== 'id') {
    const b = await s.toBuffer();
    s = sharp(b);
    s = op === 'flop' ? s.flop() : op === 'flip' ? s.flip() : op === 'transpose' ? s.rotate(90).flop() : op === 'transverse' ? s.rotate(90).flip() : s.rotate(+op.slice(1));
    s = sharp(await s.toBuffer());
  }
  return s.greyscale().resize(9, 8, {fit: 'fill'}).raw().toBuffer();
}

export const distance = (a, b) => {
  let h = 0; for (let i = 0; i < 8; i++) h += bits[a.d[i] ^ b.d[i]];
  let e = 0; for (let i = 0; i < 72; i++) e += Math.abs(a.p[i] - b.p[i]);
  return {hamming: h, meanDiff: e / 72};
};
export const isMatch = d => d.hamming <= 6 && d.meanDiff < 14;

/** Every photo of the collection in the local manifest, with its thumbnails under all eight transforms. */
export async function collectionThumbs() {
  const rows = JSON.parse(fs.readFileSync(root + 'manifest.json')).filter(r => r.collection === collection);
  for (const r of rows) r.t = await thumbsOf(fs.readFileSync(root + r.path));
  return rows;
}

/** Thumbnails of one photo (a file buffer) under all eight transforms. */
export async function thumbsOf(buf) {
  const t = {};
  for (const op of ops) { const p = await thumb(buf, op); t[op] = {p, d: dhash(p)}; }
  return t;
}

/** Pairs [i, j, op, distance] where photo j under transform op matches photo i as it is. */
export function nearDuplicatePairs(rows, match = isMatch) {
  const pairs = [];
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    if (rows[i].sha256 === rows[j].sha256) { pairs.push([i, j, 'sha256', {hamming: 0, meanDiff: 0}]); continue; }
    let best = null;
    for (const op of ops) {
      const d = distance(rows[i].t.id, rows[j].t[op]);
      if (match(d) && (!best || d.hamming + d.meanDiff / 14 < best[3].hamming + best[3].meanDiff / 14)) best = [i, j, op, d];
    }
    if (best) pairs.push(best);
  }
  return pairs;
}
