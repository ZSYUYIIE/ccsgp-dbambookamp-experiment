// Browser check for the coffee benchmark: do the app's code in a browser and
// the laptop evaluation give the same verdicts?
//
// 1. npm run compare-browser -- --sample
//      copies a fixed sample of 100 benchmark photos (50 healthy, 25 rust,
//      25 red spider mite) to results/browser-sample/
// 2. Open the test page, pick the model and species "Kopi", load the model,
//    tap "Pick several photos", select every photo in results/browser-sample/,
//    then tap "Download CSV".
// 3. npm run compare-browser -- --csv <downloaded file> [--model clip] [--browser "Chrome on Redmi 9A"]
//      compares with results/coffee-<model>.csv (from npm run eval-coffee) and
//      writes docs/results/browser-agreement.json (committed, so the report
//      keeps its browser check on any checkout); re-run npm run eval-coffee to
//      put the result in docs/results/coffee-accuracy.md.

import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './csv.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BENCH = path.join(ROOT, 'data', 'coffee-benchmark');
const SAMPLE_DIR = path.join(ROOT, 'results', 'browser-sample');
const has = (name) => process.argv.includes(`--${name}`);
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : dflt;
};

const labels = parseCsv(await readFile(path.join(BENCH, 'labels.csv'), 'utf8'));
const evenly = (list, n) => Array.from({ length: n }, (_, i) => list[Math.floor(((i + 0.5) * list.length) / n)]);
const sample = [
  ...evenly(labels.filter((r) => r.source_class === 'coffee___healthy'), 50),
  ...evenly(labels.filter((r) => r.source_class === 'coffee___rust'), 25),
  ...evenly(labels.filter((r) => r.source_class === 'coffee___red_spider_mite'), 25),
];

if (has('sample')) {
  await rm(SAMPLE_DIR, { recursive: true, force: true });
  await mkdir(SAMPLE_DIR, { recursive: true });
  for (const r of sample) await copyFile(path.join(BENCH, 'photos', r.file), path.join(SAMPLE_DIR, r.file));
  console.log(`${sample.length} photos in ${path.relative(ROOT, SAMPLE_DIR)}/. Run them through the test page (species "Kopi"), then --csv <file>.`);
} else if (arg('csv')) {
  const model = arg('model', 'clip');
  const node = Object.fromEntries(parseCsv(await readFile(path.join(ROOT, 'results', `coffee-${model}.csv`), 'utf8')).map((r) => [r.file, r]));
  const browserRows = parseCsv(await readFile(path.resolve(arg('csv')), 'utf8'));
  const wanted = new Set(sample.map((r) => r.file));
  const rows = browserRows.filter((r) => wanted.has(r.file));
  if (!rows.length) throw new Error('No sample photos found in the CSV. Did you pick the photos in results/browser-sample/?');
  const different = rows.filter((r) => r.verdict !== node[r.file]?.verdict).map((r) => ({ file: r.file, node: node[r.file]?.verdict, browser: r.verdict }));
  const tally = (get) => {
    const c = { damagedCalledHealthy: 0, damagedCalledDamaged: 0, healthyCalledHealthy: 0, healthyCalledDamaged: 0, cantTell: 0, damaged: 0, healthy: 0 };
    for (const r of rows) {
      const label = node[r.file]?.label, v = get(r);
      if (label === 'stressed') { c.damaged++; if (v === 'healthy') c.damagedCalledHealthy++; if (v === 'stressed') c.damagedCalledDamaged++; }
      if (label === 'healthy') { c.healthy++; if (v === 'healthy') c.healthyCalledHealthy++; if (v === 'stressed') c.healthyCalledDamaged++; }
      if (v === 'unsure') c.cantTell++;
    }
    return c;
  };
  const result = {
    laptop: tally((r) => node[r.file]?.verdict),
    inBrowser: tally((r) => r.verdict),
    date: new Date().toISOString().slice(0, 10),
    model,
    browser: arg('browser', 'Chrome'),
    n: rows.length,
    same: rows.length - different.length,
    missing: sample.length - rows.length,
    different,
  };
  // One entry per model, so CLIP and SigLIP can both be checked.
  const file = path.join(ROOT, 'docs', 'results', 'browser-agreement.json');
  const all = existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : {};
  all[model] = result;
  await writeFile(file, JSON.stringify(all, null, 1) + '\n');
  console.log(`${result.same}/${result.n} same verdict (${result.missing} sample photos missing from the CSV). Now re-run: npm run eval-coffee`);
} else {
  console.log('Usage: npm run compare-browser -- --sample   |   npm run compare-browser -- --csv <test-page CSV> [--model clip] [--browser "<name>"]');
}
