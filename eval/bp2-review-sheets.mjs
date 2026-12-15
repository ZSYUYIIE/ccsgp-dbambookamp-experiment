// Contact sheets for the label review of the banana confirmation collection
// (Mendeley wfzpdmc5vx, add-banana-papaya-heads, before task 5.1). Visual review
// only: no model sees the photos. Sheets go to results/bp2/review/ (gitignored),
// 30 photos each, sorted by source class and then by EXIF capture time, each
// captioned with its file name and capture time.
//   node eval/bp2-review-sheets.mjs [class ...]
import fs from 'node:fs';
import sharp from 'sharp';
import {exifTime} from './bp2-exif.mjs';

const root = 'data/bp2-confirm/', out = 'results/bp2/review/';
fs.mkdirSync(out, {recursive: true});
const want = process.argv.slice(2);
const rows = JSON.parse(fs.readFileSync(root + 'manifest.json'))
  .filter(r => r.collection === 'mendeley:wfzpdmc5vx' && r.screen === 'clean' && (!want.length || want.includes(r.sourceLabel)));
for (const r of rows) r.time = exifTime((await sharp(root + r.path).metadata()).exif);
const num = p => +p.match(/(\d+)\.\w+$/)[1];
rows.sort((a, b) => a.sourceLabel.localeCompare(b.sourceLabel) || (a.time ?? '~').localeCompare(b.time ?? '~') || num(a.path) - num(b.path));

const W = 240, H = 300, cols = 6, per = 30;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
for (const [cls, list] of Object.entries(Object.groupBy(rows, r => r.sourceLabel))) {
  for (let s = 0; s * per < list.length; s++) {
    const page = list.slice(s * per, (s + 1) * per), rowsN = Math.ceil(page.length / cols);
    const tiles = await Promise.all(page.map(async (r, k) => {
      const img = await sharp(root + r.path).rotate().resize(W - 8, H - 34, {fit: 'contain', background: '#222'}).toBuffer();
      const cap = Buffer.from(`<svg width="${W}" height="30"><rect width="100%" height="100%" fill="#fff"/><text x="4" y="13" font-size="12" font-family="sans-serif">${esc(r.path.split('/')[1])}</text><text x="4" y="27" font-size="11" font-family="sans-serif" fill="#555">${esc(r.time ?? 'no EXIF time')}</text></svg>`);
      const x = (k % cols) * W, y = Math.floor(k / cols) * H;
      return [{input: img, left: x + 4, top: y + 2}, {input: cap, left: x, top: y + H - 31}];
    }));
    const file = out + cls + '-' + (s + 1) + '.jpg';
    await sharp({create: {width: cols * W, height: rowsN * H, channels: 3, background: '#ddd'}}).composite(tiles.flat()).jpeg({quality: 85}).toFile(file);
    console.log(file, page.length);
  }
}
