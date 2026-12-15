// Development table for OpenSpec change add-banana-papaya-heads (task 3.1).
// Built from the handoff pack (lab/bp2/, eval/bp2-pack-load.mjs) instead of the
// local photo cache. Drops every photo listed in lab/banana-papaya/excluded.json
// and checks the sources against config/crop-promotion.json selection.sources.
//   node eval/bp2-data.mjs   writes lab/bp2/dev.json and prints the checks
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadDevPack} from './bp2-pack-load.mjs';

const read = p => JSON.parse(fs.readFileSync(p));
const sources = read('config/crop-promotion.json').selection.sources;
const excluded = read('lab/banana-papaya/excluded.json');
const excludedSha = new Set(excluded.map(e => e.sha));
const {pack, rows} = loadDevPack();

const kept = [], dropped = [];
rows.forEach((r, packIndex) => {
  const row = {sha256: r.sha256, species: r.species, label: r.label, source: r.dataset, sourceLabel: r.sourceLabel, block: r.block ?? r.sha256, cohort: r.cohort, part: r.part, packIndex};
  (excludedSha.has(r.sha256) ? dropped : kept).push(row);
});

// Checks.
for (const r of kept) {
  assert(sources[r.species]?.includes(r.source), 'source not in config: ' + r.species + ' ' + r.source);
  assert(r.label === 'healthy' || r.label === 'stressed', 'label ' + r.label);
  for (const m of ['v2', 'sig']) {
    const x = rows[r.packIndex][m];
    assert.equal(x.length, pack.files['features-' + m + '.f32'].dim, 'feature length');
    assert(x.every(Number.isFinite), 'non-finite feature ' + m + ' ' + r.sha256);
  }
}
for (const [crop, list] of Object.entries(sources)) {
  assert.deepEqual(new Set(kept.filter(r => r.species === crop).map(r => r.source)), new Set(list), crop + ' sources differ from config');
  for (const s of list) for (const label of ['healthy', 'stressed']) assert(kept.some(r => r.species === crop && r.source === s && r.label === label), 'empty cell ' + s + ' ' + label);
}
const sourcesOf = new Map();
for (const r of kept) sourcesOf.set(r.sha256, (sourcesOf.get(r.sha256) ?? new Set()).add(r.species + '|' + r.source));
const inTwo = [...sourcesOf].filter(([, s]) => s.size > 1);
assert.equal(inTwo.length, 0, 'sha256 in two sources: ' + inTwo.map(([k]) => k).join(', '));
assert.equal(new Set(kept.map(r => r.sha256)).size, kept.length, 'duplicate sha256');
assert(kept.every(r => !excludedSha.has(r.sha256)), 'excluded photo kept');

const counts = {};
for (const r of kept) {
  const c = ((counts[r.species] ??= {})[r.source] ??= {healthy: 0, stressed: 0, blocks: new Set()});
  c[r.label]++; c.blocks.add(r.label + '|' + r.block);
}
for (const bySource of Object.values(counts)) for (const c of Object.values(bySource)) c.blocks = c.blocks.size;
const droppedCounts = {};
for (const r of dropped) { const k = r.species + ' | ' + r.source + ' | ' + r.label; droppedCounts[k] = (droppedCounts[k] ?? 0) + 1; }

fs.writeFileSync('lab/bp2/dev.json', JSON.stringify({
  _readme: 'Development table for add-banana-papaya-heads (task 3.1), written by eval/bp2-data.mjs. Features are not copied: packIndex is the row in lab/bp2/features-{v2,sig}.f32 (pack.json). Every photo whose sha256 is listed in lab/banana-papaya/excluded.json is dropped, including the kept copy of a within-source duplicate. block falls back to sha256.',
  pack: Object.fromEntries(Object.entries(pack.files).map(([k, v]) => [k, v.sha256])),
  checks: {sha256InTwoSources: inTwo.length, excludedKept: 0, rowsWithBothFeatures: kept.length},
  counts, dropped: {total: dropped.length, byCell: droppedCounts, sha256: dropped.map(r => r.sha256)},
  rows: kept,
}));

console.log('pack rows', rows.length, '| dropped (excluded.json)', dropped.length, '| development rows', kept.length);
for (const [crop, bySource] of Object.entries(counts)) {
  console.log(crop, '(' + Object.keys(bySource).length + ' sources)');
  for (const [s, c] of Object.entries(bySource)) console.log('  ' + s.padEnd(64), 'healthy', String(c.healthy).padStart(3), 'stressed', String(c.stressed).padStart(3), 'blocks', c.blocks);
}
console.log('dropped by cell', droppedCounts);
console.log('checks: no sha256 in two sources; no excluded.json photo; all', kept.length, 'rows have finite v2 (' + pack.files['features-v2.f32'].dim + ') and sig (' + pack.files['features-sig.f32'].dim + ') features');
