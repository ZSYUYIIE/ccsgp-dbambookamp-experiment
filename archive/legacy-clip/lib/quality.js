// Photo-quality check (D5). Runs before the model, so a photo that is too
// small, too dark, too bright or blurry gets "Tidak dapat dipastikan" with a
// reason, instead of a verdict the model can't back up.
//
// Pure JavaScript, no canvas: the app, the test page and the Node scripts
// all get the same numbers from the same decoded pixels.
// Thresholds live in config/prompts.json under "quality".

const ANALYSIS_SIDE = 384; // longest side of the grey copy that is measured
const TILES = 4; // sharpness is measured in a 4 × 4 grid of tiles

/**
 * image: { data, width, height, channels } (a Transformers.js RawImage works).
 * Returns the numbers the check uses:
 *   brightness  mean grey level, 0 (black) to 255 (white); for information
 *   brightTenth grey level that 10% of the photo is brighter than. If even
 *               the brightest parts are dark, the photo is too dark.
 *   darkTenth   grey level that 10% of the photo is darker than. If even the
 *               darkest parts are bright, the photo is washed out (too bright).
 *               A white background alone doesn't trigger this, because the
 *               leaf itself still has darker parts.
 *   sharpness   edge strength (standard deviation of the Laplacian) in the
 *               sharpest quarter of the tiles, so a sharp leaf in front of a
 *               blurred background still counts as sharp
 */
export function measureQuality(image) {
  const { data, width, height, channels } = image;
  const scale = Math.min(1, ANALYSIS_SIDE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));

  // Box-average the photo down to w × h grey pixels (Rec. 601 luma).
  const sum = new Float64Array(w * h);
  const count = new Uint32Array(w * h);
  const gx = Uint32Array.from({ length: width }, (_, x) => Math.min(w - 1, Math.floor((x * w) / width)));
  for (let y = 0; y < height; y++) {
    const row = Math.min(h - 1, Math.floor((y * h) / height)) * w;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      const luma = channels >= 3 ? 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] : data[i];
      const g = row + gx[x];
      sum[g] += luma;
      count[g]++;
    }
  }
  const grey = new Float32Array(w * h);
  const hist = new Uint32Array(256);
  let total = 0;
  for (let g = 0; g < grey.length; g++) {
    grey[g] = sum[g] / (count[g] || 1);
    total += grey[g];
    hist[Math.min(255, Math.round(grey[g]))]++;
  }
  const percentile = (p) => {
    let seen = 0;
    for (let v = 0; v < 256; v++) if ((seen += hist[v]) >= p * grey.length) return v;
    return 255;
  };

  // Laplacian per tile.
  const tiles = [];
  for (let ty = 0; ty < TILES; ty++) {
    for (let tx = 0; tx < TILES; tx++) {
      const x0 = Math.max(1, Math.floor((tx * w) / TILES)), x1 = Math.min(w - 1, Math.floor(((tx + 1) * w) / TILES));
      const y0 = Math.max(1, Math.floor((ty * h) / TILES)), y1 = Math.min(h - 1, Math.floor(((ty + 1) * h) / TILES));
      let s = 0, s2 = 0, n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = y * w + x;
          const lap = grey[i - 1] + grey[i + 1] + grey[i - w] + grey[i + w] - 4 * grey[i];
          s += lap;
          s2 += lap * lap;
          n++;
        }
      }
      if (n) tiles.push(Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)));
    }
  }
  tiles.sort((a, b) => b - a);
  const top = tiles.slice(0, Math.max(1, Math.round(tiles.length / 4)));
  const sharpness = top.reduce((a, b) => a + b, 0) / top.length;

  return {
    width,
    height,
    brightness: total / grey.length,
    darkTenth: percentile(0.1),
    brightTenth: percentile(0.9),
    sharpness,
  };
}

/**
 * stats: from measureQuality. cfg: config.quality.
 * Returns { ok: true } or { ok: false, reason } where reason is one of
 * too_small, too_dark, too_bright, blurry (texts in texts-id.js).
 * Checked in this order, so a dark photo is called dark, not blurry.
 */
export function checkQuality(stats, cfg) {
  if (!cfg || cfg.enabled === false) return { ok: true, reason: null };
  if (Math.min(stats.width, stats.height) < cfg.minShortSide) return { ok: false, reason: 'too_small' };
  if (stats.brightTenth < cfg.minBrightTenth) return { ok: false, reason: 'too_dark' };
  if (stats.darkTenth > cfg.maxDarkTenth) return { ok: false, reason: 'too_bright' };
  if (stats.sharpness < cfg.minSharpness) return { ok: false, reason: 'blurry' };
  return { ok: true, reason: null };
}
