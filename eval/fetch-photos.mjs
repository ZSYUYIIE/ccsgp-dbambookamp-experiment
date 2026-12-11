// Downloads a small, public starter photo set for the D1/D2 tests and writes
// data/labels.csv. Photos are picked at evenly spaced positions (not
// hand-picked) so the set is not biased towards "easy" photos.
//
// Sources (both CC BY 4.0, see data/ATTRIBUTION.md):
//   - RoCoLe (Robusta coffee leaves, field photos, Ecuador), via the
//     Hugging Face copy InriaXagriscienceFM/rocole_robusta_coffee_leaf_kaggle_classification
//   - PlantDoc (tomato and bell pepper leaves, photos collected from the web)
//
// Usage: node eval/fetch-photos.mjs

import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PHOTO_DIR = path.join(ROOT, 'data', 'photos');

// label: what the dataset says, mapped to our two groups.
// "healthy" or "stressed". The team should still look at every photo and
// change a label to "unsure" if they disagree (see README).
const ROCOLE = 'InriaXagriscienceFM/rocole_robusta_coffee_leaf_kaggle_classification';
const COFFEE = [
  { classId: 0, name: 'coffee___healthy', label: 'healthy', count: 8 },
  { classId: 2, name: 'coffee___rust', label: 'stressed', count: 4 },
  { classId: 1, name: 'coffee___red_spider_mite', label: 'stressed', count: 4 },
];

const PLANTDOC_REPO = 'pratikkayal/PlantDoc-Dataset';
const PLANTDOC = [
  { species: 'tomato', folder: 'Tomato leaf', label: 'healthy', count: 8 },
  { species: 'tomato', folder: 'Tomato Early blight leaf', label: 'stressed', count: 2 },
  { species: 'tomato', folder: 'Tomato Septoria leaf spot', label: 'stressed', count: 2 },
  { species: 'tomato', folder: 'Tomato leaf bacterial spot', label: 'stressed', count: 1 },
  { species: 'tomato', folder: 'Tomato leaf late blight', label: 'stressed', count: 1 },
  { species: 'tomato', folder: 'Tomato leaf mosaic virus', label: 'stressed', count: 1 },
  { species: 'tomato', folder: 'Tomato leaf yellow virus', label: 'stressed', count: 1 },
  // Bell pepper is a stand-in for chili until the team photographs real chili plants.
  { species: 'chili', folder: 'Bell_pepper leaf', label: 'healthy', count: 6 },
  { species: 'chili', folder: 'Bell_pepper leaf spot', label: 'stressed', count: 6 },
];

function evenlySpaced(total, count) {
  if (count >= total) return [...Array(total).keys()];
  return Array.from({ length: count }, (_, i) => Math.floor(((i + 0.5) * total) / count));
}

async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'plant-health-checker-eval' } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.json();
}

async function download(url, file) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
}

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function fetchCoffee(rows) {
  const base = 'https://datasets-server.huggingface.co/filter';
  for (const c of COFFEE) {
    const q = (offset, length) =>
      `${base}?dataset=${encodeURIComponent(ROCOLE)}&config=default&split=train` +
      `&where=${encodeURIComponent(`"label"=${c.classId}`)}&offset=${offset}&length=${length}`;
    const total = (await getJson(q(0, 1))).num_rows_total;
    for (const idx of evenlySpaced(total, c.count)) {
      const { rows: r } = await getJson(q(idx, 1));
      const file = `coffee-${slug(c.name.replace('coffee___', ''))}-${r[0].row_idx}.jpg`;
      await download(r[0].row.image.src, path.join(PHOTO_DIR, file));
      rows.push({ file, species: 'coffee', label: c.label, source_class: c.name, source: `RoCoLe row ${r[0].row_idx}` });
      console.log('  ', file);
    }
  }
}

async function listPlantDoc(folder) {
  // Prefer the test split; use train if test has too few photos.
  const out = [];
  for (const split of ['test', 'train']) {
    const url = `https://api.github.com/repos/${PLANTDOC_REPO}/contents/${encodeURIComponent(split)}/${encodeURIComponent(folder)}`;
    try {
      const items = await getJson(url);
      out.push(...items.filter((i) => /\.(jpe?g|png)$/i.test(i.name)).map((i) => ({ ...i, split })));
    } catch (e) {
      console.warn('   could not list', split, folder, e.message);
    }
  }
  return out;
}

async function fetchPlantDoc(rows) {
  for (const c of PLANTDOC) {
    const items = (await listPlantDoc(c.folder)).sort((a, b) =>
      a.split === b.split ? a.name.localeCompare(b.name) : a.split === 'test' ? -1 : 1,
    );
    const testOnly = items.filter((i) => i.split === 'test');
    const pool = testOnly.length >= c.count ? testOnly : items;
    for (const idx of evenlySpaced(pool.length, c.count)) {
      const item = pool[idx];
      const ext = path.extname(item.name).toLowerCase() === '.png' ? '.png' : '.jpg';
      const file = `${c.species}-${slug(c.folder)}-${slug(path.parse(item.name).name).slice(0, 40)}${ext}`;
      try {
        await download(item.download_url, path.join(PHOTO_DIR, file));
      } catch (e) {
        console.warn('   skip', item.name, e.message);
        continue;
      }
      rows.push({ file, species: c.species, label: c.label, source_class: c.folder, source: `PlantDoc ${item.split}/${c.folder}/${item.name}` });
      console.log('  ', file);
    }
  }
}

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

await mkdir(PHOTO_DIR, { recursive: true });
const rows = [];
console.log('Coffee (RoCoLe)…');
await fetchCoffee(rows);
console.log('Tomato and pepper (PlantDoc)…');
await fetchPlantDoc(rows);

// Never overwrite labels the team has already reviewed.
const header = ['file', 'species', 'label', 'source_class', 'source', 'note'];
const csv = [header.join(','), ...rows.map((r) => header.map((h) => csvCell(r[h] ?? '')).join(','))].join('\n') + '\n';
const labelsFile = path.join(ROOT, 'data', existsSync(path.join(ROOT, 'data', 'labels.csv')) ? 'labels.fetched.csv' : 'labels.csv');
await writeFile(labelsFile, csv);
console.log(`\nWrote ${rows.length} photos and ${path.relative(ROOT, labelsFile)}`);
