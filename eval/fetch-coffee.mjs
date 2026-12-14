// Downloads the coffee benchmark: every photo in the RoCoLe Robusta coffee
// leaf set except the 16 already in the starter set (data/labels.csv).
// Photos go to data/coffee-benchmark/photos/ (gitignored) and the labels to
// data/coffee-benchmark/labels.csv, in the same format as data/labels.csv.
// Running it again only downloads photos that are missing.
//
// Source: RoCoLe (Parraga-Alava et al. 2019, CC BY 4.0), via the Hugging Face
// copy below. See data/ATTRIBUTION.md.
//
// Usage: npm run fetch-coffee

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, csvCell } from './csv.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'coffee-benchmark');
const PHOTOS = path.join(OUT, 'photos');
const DATASET = 'InriaXagriscienceFM/rocole_robusta_coffee_leaf_kaggle_classification';
const CLASSES = [
  { id: 0, name: 'coffee___healthy', label: 'healthy', short: 'healthy' },
  { id: 1, name: 'coffee___red_spider_mite', label: 'stressed', short: 'red-spider-mite' },
  { id: 2, name: 'coffee___rust', label: 'stressed', short: 'rust' },
];
const PAGE = 100;
const PARALLEL = 6;

async function getJson(url, tries = 5) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      return await res.json();
    } catch (e) {
      if (i >= tries) throw new Error(`${e.message} for ${url}`);
      await new Promise((r) => setTimeout(r, 1000 * i));
    }
  }
}

async function download(url, file, tries = 5) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status}`);
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
      return;
    } catch (e) {
      if (i >= tries) throw new Error(`${e.message} downloading ${path.basename(file)}`);
      await new Promise((r) => setTimeout(r, 1000 * i));
    }
  }
}

// Rows already used in the starter set must not be in the benchmark.
const starter = parseCsv(await readFile(path.join(ROOT, 'data', 'labels.csv'), 'utf8'));
const excluded = new Set(starter.map((r) => r.source.match(/^RoCoLe row (\d+)$/)?.[1]).filter(Boolean).map(Number));

await mkdir(PHOTOS, { recursive: true });
const rows = [];
let downloaded = 0;
for (const c of CLASSES) {
  const where = encodeURIComponent(`"label"=${c.id}`);
  const page = (offset) =>
    `https://datasets-server.huggingface.co/filter?dataset=${encodeURIComponent(DATASET)}&config=default&split=train&where=${where}&offset=${offset}&length=${PAGE}`;
  const total = (await getJson(page(0).replace(`length=${PAGE}`, 'length=1'))).num_rows_total;
  process.stdout.write(`${c.short}: ${total} rows `);
  for (let offset = 0; offset < total; offset += PAGE) {
    // Image URLs in the response expire, so each page is downloaded right away.
    const todo = (await getJson(page(offset))).rows.filter((r) => !excluded.has(r.row_idx));
    for (let i = 0; i < todo.length; i += PARALLEL) {
      await Promise.all(
        todo.slice(i, i + PARALLEL).map(async (r) => {
          const file = `coffee-${c.short}-${String(r.row_idx).padStart(4, '0')}.jpg`;
          if (!existsSync(path.join(PHOTOS, file))) {
            await download(r.row.image.src, path.join(PHOTOS, file));
            downloaded++;
          }
          rows.push({ file, species: 'coffee', label: c.label, source_class: c.name, source: `RoCoLe row ${r.row_idx}`, row: r.row_idx });
        }),
      );
    }
    process.stdout.write('.');
  }
  console.log();
}

rows.sort((a, b) => a.row - b.row);
const header = ['file', 'species', 'label', 'source_class', 'source', 'note'];
await writeFile(
  path.join(OUT, 'labels.csv'),
  [header.join(','), ...rows.map((r) => header.map((h) => csvCell(r[h] ?? '')).join(','))].join('\n') + '\n',
);
const by = (k) => rows.filter((r) => r.source_class === k).length;
console.log(
  `${rows.length} photos (${CLASSES.map((c) => `${by(c.name)} ${c.short}`).join(', ')}), ` +
    `${excluded.size} starter rows excluded, ${downloaded} downloaded now.\n` +
    `Labels: ${path.relative(ROOT, path.join(OUT, 'labels.csv'))}`,
);
