// Crop-tolerant copy detector for the banana confirmation collection (task 4.2 of
// add-banana-papaya-heads). The screen's 9x8 dHash catches exact, rotated and
// mirrored copies but not crops. Here every photo is compared with every crop of
// every other photo: crops at 100/90/80/70/60/50% of each side, at 3x3 positions,
// under all eight rotations/mirrors. Both sides become 12x12 greyscale thumbnails,
// normalised to zero mean and unit spread; the score is their correlation (1 =
// identical pattern). Visual comparison only: no model sees the photos.
import fs from 'node:fs';
import sharp from 'sharp';

const N = 12;
const scales = [1, 0.9, 0.8, 0.7, 0.6, 0.5];
const pos = [0, 0.5, 1];

// Pixel (x, y) of the transformed image, read from the upright W x H greyscale array.
const transforms = {
  id: (W, H) => [W, H, (x, y) => [x, y]],
  r90: (W, H) => [H, W, (x, y) => [y, H - 1 - x]],
  r180: (W, H) => [W, H, (x, y) => [W - 1 - x, H - 1 - y]],
  r270: (W, H) => [H, W, (x, y) => [W - 1 - y, x]],
  flop: (W, H) => [W, H, (x, y) => [W - 1 - x, y]],
  flip: (W, H) => [W, H, (x, y) => [x, H - 1 - y]],
  transpose: (W, H) => [H, W, (x, y) => [y, x]],
  transverse: (W, H) => [H, W, (x, y) => [W - 1 - y, H - 1 - x]],
};

function thumb(g, W, H, map, left, top, w, h) {
  // Area average of an N x N grid over the crop, with every source pixel sampled.
  const sum = new Float64Array(N * N), cnt = new Float64Array(N * N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [sx, sy] = map(left + x, top + y);
    const k = Math.min(N - 1, Math.floor(y * N / h)) * N + Math.min(N - 1, Math.floor(x * N / w));
    sum[k] += g[sy * W + sx]; cnt[k]++;
  }
  const v = new Float32Array(N * N);
  let m = 0; for (let k = 0; k < N * N; k++) { v[k] = sum[k] / cnt[k]; m += v[k]; }
  m /= N * N;
  let s = 0; for (let k = 0; k < N * N; k++) { v[k] -= m; s += v[k] * v[k]; }
  s = Math.sqrt(s / (N * N)) || 1;
  for (let k = 0; k < N * N; k++) v[k] /= s;
  return v;
}

/** {full, crops} thumbnails of one photo buffer: full = as it is; crops = every crop under every transform. */
export async function cropThumbs(buf) {
  // Work at half size: 160 x 214 for the usual 320 x 427 photo.
  const {data: g, info} = await sharp(buf).rotate().greyscale().resize(160, 160, {fit: 'outside'}).raw().toBuffer({resolveWithObject: true});
  const W = info.width, H = info.height;
  const full = thumb(g, W, H, (x, y) => [x, y], 0, 0, W, H);
  const crops = [];
  for (const [op, t] of Object.entries(transforms)) {
    const [TW, TH, map] = t(W, H);
    for (const sc of scales) {
      const w = Math.round(TW * sc), h = Math.round(TH * sc);
      for (const fx of sc === 1 ? [0] : pos) for (const fy of sc === 1 ? [0] : pos)
        crops.push({op, scale: sc, v: thumb(g, W, H, map, Math.round((TW - w) * fx), Math.round((TH - h) * fy), w, h)});
    }
  }
  return {full, crops};
}

/** Best correlation of b (as it is) with any crop of a. */
export function bestCrop(a, b) {
  let best = {score: -1};
  for (const c of a.crops) {
    let d = 0; for (let k = 0; k < N * N; k++) d += c.v[k] * b.full[k];
    d /= N * N;
    if (d > best.score) best = {score: d, op: c.op, scale: c.scale};
  }
  return best;
}
