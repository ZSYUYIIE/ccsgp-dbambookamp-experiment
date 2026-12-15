// Load the add-banana-papaya-heads handoff pack (lab/bp2/). Checks every file's
// SHA-256 against pack.json, then returns rows with their frozen features:
//   const {rows} = loadDevPack();  // rows[k].v2 (1280 floats), rows[k].sig (768 floats)
// and the screening thumbnails of every earlier photo:
//   const known = loadKnownThumbs(); // [{sha256, species, dataset, p: Buffer}]
import fs from 'node:fs';
import {createHash} from 'node:crypto';

const dir = new URL('../lab/bp2/', import.meta.url);
const hash = b => createHash('sha256').update(b).digest('hex');

function readChecked(name, pack) {
  const buf = fs.readFileSync(new URL(name, dir));
  const want = pack.files[name]?.sha256;
  if (!want || hash(buf) !== want) throw new Error('lab/bp2/' + name + ' does not match pack.json');
  return buf;
}

export function loadDevPack() {
  const pack = JSON.parse(fs.readFileSync(new URL('pack.json', dir)));
  const rows = JSON.parse(readChecked('dev-rows.json', pack));
  for (const m of ['v2', 'sig']) {
    const info = pack.files['features-' + m + '.f32'];
    const buf = readChecked('features-' + m + '.f32', pack);
    const mat = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    if (mat.length !== info.rows * info.dim || info.rows !== rows.length) throw new Error('features-' + m + ' has the wrong shape');
    rows.forEach((r, k) => { r[m] = mat.subarray(k * info.dim, (k + 1) * info.dim); });
  }
  return {pack, rows};
}

export function loadKnownThumbs() {
  const pack = JSON.parse(fs.readFileSync(new URL('pack.json', dir)));
  return JSON.parse(readChecked('known-thumbs.json', pack)).map(([sha256, species, dataset, b64]) => ({sha256, species, dataset, p: Buffer.from(b64, 'base64')}));
}
