// Turns a folder of sorted photos into labels.csv rows, so nobody has to type
// file names. Sort the photos like this (species names as in config/prompts.json):
//
//   <photos>/coffee/healthy/IMG_0001.jpg
//   <photos>/coffee/stressed/IMG_0002.jpg
//   <photos>/coffee/unsure/IMG_0003.jpg   (the team can't agree: not scored)
//   <photos>/coffee/bad/IMG_0004.jpg      (blurry, dark, not a leaf: should get "can't tell")
//   <photos>/bad/IMG_0005.jpg             (bad photos without a species)
//
// Usage:
//   node eval/labels-from-folders.mjs <photos> [--out <labels.csv>] [--source "farm, Dec 2026"]
//
// Without --out the rows are printed. The "file" column is relative to
// <photos>, so run the evaluation with the same folder:
//   node eval/run-eval.mjs --labels <labels.csv> --photos <photos>
//   node eval/quality-check.mjs --labels <labels.csv> --photos <photos>

import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { csvCell } from './csv.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i > -1 ? args.splice(i, 2)[1] : undefined;
};
const out = opt('out');
const source = opt('source') ?? 'sorted into folders';
const dir = args[0];
if (!dir) {
  console.error('Usage: node eval/labels-from-folders.mjs <photos folder> [--out labels.csv] [--source "..."]');
  process.exit(1);
}
const photoDir = path.resolve(dir);
const config = JSON.parse(await readFile(path.join(ROOT, 'config', 'prompts.json'), 'utf8'));
const LABELS = ['healthy', 'stressed', 'unsure', 'bad'];
const IMAGE = /\.(jpe?g|png|webp)$/i;

const subdirs = async (p) => (await readdir(p, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort();
const images = async (p) => (await readdir(p, { withFileTypes: true })).filter((e) => e.isFile() && IMAGE.test(e.name)).map((e) => e.name).sort();

const rows = [];
const warnings = [];
for (const top of await subdirs(photoDir)) {
  if (top === 'bad') {
    for (const f of await images(path.join(photoDir, top))) rows.push({ file: `bad/${f}`, species: '', label: 'bad', source_class: 'bad' });
    continue;
  }
  if (!config.species[top]) {
    warnings.push(`skipped folder "${top}/": not a species in config/prompts.json (${Object.keys(config.species).join(', ')}) or "bad"`);
    continue;
  }
  for (const label of await subdirs(path.join(photoDir, top))) {
    if (!LABELS.includes(label)) {
      warnings.push(`skipped folder "${top}/${label}/": use one of ${LABELS.join(', ')}`);
      continue;
    }
    for (const f of await images(path.join(photoDir, top, label))) {
      rows.push({ file: `${top}/${label}/${f}`, species: top, label, source_class: `${top}/${label}` });
    }
  }
  const loose = await images(path.join(photoDir, top));
  if (loose.length) warnings.push(`skipped ${loose.length} photos directly in "${top}/": put them in ${top}/healthy, ${top}/stressed, ${top}/unsure or ${top}/bad`);
}

const header = ['file', 'species', 'label', 'source_class', 'source', 'note'];
const csv = [header.join(','), ...rows.map((r) => header.map((h) => csvCell(h === 'source' ? source : r[h] ?? '')).join(','))].join('\n') + '\n';
for (const w of warnings) console.error(`warning: ${w}`);
const tally = {};
for (const r of rows) tally[`${r.species || '-'} ${r.label}`] = (tally[`${r.species || '-'} ${r.label}`] ?? 0) + 1;
if (out) {
  await writeFile(path.resolve(out), csv);
  console.log(`Wrote ${rows.length} rows to ${out}`);
  console.table(tally);
} else {
  process.stdout.write(csv);
}
