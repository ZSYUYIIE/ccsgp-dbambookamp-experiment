// Tests the photo-quality check (D5) on the labelled photo set.
//
// 1. Every photo in the labels file (healthy / stressed / unsure) should pass.
//    Photos labelled "bad" are listed; blurry or dark ones should be rejected
//    (a sharp photo of soil is "bad" too, but that is the model's job).
// 2. It makes deliberately degraded copies of every photo in data/degraded/
//    (gitignored, never commit them): too small, blurred, too dark, too bright.
//    Each copy should be rejected for the matching reason.
//
// It prints the measured numbers, so the team can see how close the photos are
// to the thresholds in config/prompts.json ("quality"). Exits with code 1 if a
// good photo is rejected or a degraded copy passes.
//
// Usage: node eval/quality-check.mjs [--labels data/labels.csv] [--photos data/photos]

import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { RawImage } from '@huggingface/transformers';
import { measureQuality, checkQuality } from '../src/quality.js';
import { parseCsv } from './csv.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : dflt;
};
const labelsPath = path.resolve(ROOT, arg('labels', 'data/labels.csv'));
const photoDir = path.resolve(ROOT, arg('photos', path.join(path.dirname(labelsPath), 'photos')));
const outDir = path.join(ROOT, 'data', 'degraded');

const config = JSON.parse(await readFile(path.join(ROOT, 'config', 'prompts.json'), 'utf8'));
const q = config.quality;
const photos = parseCsv(await readFile(labelsPath, 'utf8'));

// Each degraded copy and the reason it should be rejected for.
const DEGRADE = {
  // Longest side 160 px.
  small: { expect: 'too_small', make: (img, m) => img.resize({ width: m.width >= m.height ? 160 : null, height: m.height > m.width ? 160 : null }) },
  // Out of focus: Gaussian blur of 3 px at the size the check measures (384 px).
  blurred: { expect: 'blurry', make: (img, m) => img.blur((3 * Math.max(m.width, m.height)) / 384) },
  // Very dark: 15% of the original brightness.
  dark: { expect: 'too_dark', make: (img) => img.linear(0.15, 0) },
  // Washed out: every pixel lifted to at least grey level 170 (as in strong sun or a bad exposure).
  bright: { expect: 'too_bright', make: (img) => img.linear(1.6, 170) },
};

async function measure(file) {
  const stats = measureQuality(await RawImage.read(file));
  return { ...stats, ...checkQuality(stats, q) };
}

const r1 = (x) => Math.round(x * 10) / 10;
const row = (name, s, expect) => ({
  photo: name.length > 44 ? name.slice(0, 41) + '…' : name,
  size: `${s.width}×${s.height}`,
  'dark 10%': s.darkTenth,
  'bright 10%': s.brightTenth,
  sharpness: r1(s.sharpness),
  result: s.ok ? 'pass' : s.reason,
  ...(expect ? { expected: expect } : {}),
});

console.log(`Thresholds (config/prompts.json "quality"): short side ≥ ${q.minShortSide} px, bright 10% ≥ ${q.minBrightTenth}, ` +
  `dark 10% ≤ ${q.maxDarkTenth}, sharpness ≥ ${q.minSharpness}\n`);

// 1. The labelled photos
const good = [];
const bad = [];
for (const p of photos) {
  const s = await measure(path.join(photoDir, p.file));
  (p.label === 'bad' ? bad : good).push({ ...p, s });
}
console.log(`== Labelled photos (${good.length} good${bad.length ? `, ${bad.length} labelled "bad"` : ''})`);
console.table(good.map((p) => row(p.file, p.s)));
if (bad.length) console.table(bad.map((p) => row(p.file, p.s, 'rejected')));

// 2. Degraded copies (the folder is rebuilt on every run)
await rm(outDir, { recursive: true, force: true });
const degraded = [];
for (const [kind, d] of Object.entries(DEGRADE)) {
  await mkdir(path.join(outDir, kind), { recursive: true });
  for (const p of good) {
    const src = path.join(photoDir, p.file);
    const out = path.join(outDir, kind, p.file.replace(/[\\/]/g, '__').replace(/\.\w+$/, '.jpg'));
    const img = sharp(src).rotate();
    await d.make(img, await sharp(src).metadata()).jpeg({ quality: 90 }).toFile(out);
    degraded.push({ kind, file: p.file, expect: d.expect, s: await measure(out) });
  }
}

// Summary
const min = (xs) => r1(Math.min(...xs));
const max = (xs) => r1(Math.max(...xs));
const goodPass = good.filter((p) => p.s.ok).length;
const badRejected = bad.filter((p) => !p.s.ok).length;
console.log('== Summary');
const summary = {
  'good photos': { checked: good.length, 'as expected': goodPass, 'expected result': 'pass',
    'dark 10% range': `${min(good.map((p) => p.s.darkTenth))}–${max(good.map((p) => p.s.darkTenth))}`,
    'bright 10% range': `${min(good.map((p) => p.s.brightTenth))}–${max(good.map((p) => p.s.brightTenth))}`,
    'sharpness range': `${min(good.map((p) => p.s.sharpness))}–${max(good.map((p) => p.s.sharpness))}` },
};
if (bad.length) summary['labelled "bad"'] = { checked: bad.length, 'as expected': badRejected, 'expected result': 'rejected' };
for (const kind of Object.keys(DEGRADE)) {
  const ds = degraded.filter((d) => d.kind === kind);
  summary[`degraded: ${kind}`] = {
    checked: ds.length,
    'as expected': ds.filter((d) => d.s.reason === d.expect).length,
    'expected result': DEGRADE[kind].expect,
    'dark 10% range': `${min(ds.map((d) => d.s.darkTenth))}–${max(ds.map((d) => d.s.darkTenth))}`,
    'bright 10% range': `${min(ds.map((d) => d.s.brightTenth))}–${max(ds.map((d) => d.s.brightTenth))}`,
    'sharpness range': `${min(ds.map((d) => d.s.sharpness))}–${max(ds.map((d) => d.s.sharpness))}`,
  };
}
console.table(summary);

const wrong = [
  ...good.filter((p) => !p.s.ok).map((p) => row(p.file, p.s, 'pass')),
  ...degraded.filter((d) => d.s.reason !== d.expect).map((d) => row(`${d.kind}/${d.file}`, d.s, d.expect)),
];
const passedDegraded = degraded.filter((d) => d.s.ok).length;
if (wrong.length) {
  console.log('Photos with an unexpected result:');
  console.table(wrong);
}
console.log(`Degraded copies written to ${path.relative(ROOT, outDir)}/ (gitignored; don't commit them).`);
if (bad.length - badRejected) {
  // Not a failure: a sharp, well-lit photo of soil is "bad" but passes this check. The model's
  // "not a leaf" prompts should catch it; run-eval.mjs reports what happens to "bad" photos.
  console.log(`Note: ${bad.length - badRejected} "bad" photos pass the quality check; see run-eval.mjs for what the model says about them.`);
}
if (good.length - goodPass || passedDegraded) {
  console.log(`FAIL: ${good.length - goodPass} good photos rejected, ${passedDegraded} degraded copies passed.`);
  process.exitCode = 1;
} else {
  console.log(`OK: all ${good.length} good photos pass; all ${degraded.length} degraded copies are rejected.`);
}
