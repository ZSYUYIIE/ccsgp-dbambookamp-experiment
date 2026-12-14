// Public, original (not augmented) images. Downloads remain gitignored.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseCsv } from './csv.mjs';
const root = new URL('../data/multicrop/', import.meta.url);
await mkdir(new URL('photos/', root), { recursive: true });
const records = [];
async function parallel(items, fn) {
  let i=0;
  await Promise.all(Array.from({length:16}, async()=>{while(i<items.length){const index=i++;await fn(items[index],index);}}));
}
async function get(url, json = true) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(r.status + ' ' + url);
      return json ? await r.json() : Buffer.from(await r.arrayBuffer());
    } catch (e) { if (attempt === 3) throw e; await new Promise(r => setTimeout(r, 1000 * (attempt + 1))); }
  }
}
async function save(row, url) {
  const target = new URL('photos/' + row.file, root);
  const bytes = existsSync(target) ? await readFile(target) : await get(url, false);
  await writeFile(target, bytes);
  records.push({ ...row, sha256: createHash('sha256').update(bytes).digest('hex') });
}
// Reuse the complete local coffee benchmark without downloading it again.
const coffee = parseCsv(await readFile(new URL('../data/coffee-benchmark/labels.csv', import.meta.url), 'utf8'));
for (const r of coffee) {
  const bytes = await readFile(new URL('../data/coffee-benchmark/photos/' + r.file, import.meta.url));
  records.push({ ...r, path: '../coffee-benchmark/photos/' + r.file, dataset: 'RoCoLe', group: r.source_class + '/' + Math.floor(Number(r.file.match(/(\d+)\.jpg$/)[1]) / 20), sha256: createHash('sha256').update(bytes).digest('hex') });
}
// PlantDoc's official test split stays in test. Train folders provide training/validation.
const repo = 'pratikkayal/PlantDoc-Dataset';
const tree = await get('https://api.github.com/repos/' + repo + '/git/trees/master?recursive=1');
const folders = new Map();
for (const f of tree.tree.filter(f => /^(train|test)\/Tomato/.test(f.path) && /\.(jpg|jpeg|png)$/i.test(f.path))) {
  const folder = f.path.split('/')[1];
  const key = f.path.split('/').slice(0,2).join('/');
  if (!folders.has(key)) folders.set(key, []);
  folders.get(key).push({ ...f, folder });
}
for (const [folder, files] of folders) {
  files.sort((a,b) => a.path.localeCompare(b.path));
  await parallel(files, async (f,i) => {
    await save({ file: 'tomato-' + f.sha + '.jpg', species: 'tomato', label: f.folder === 'Tomato leaf' ? 'healthy' : 'stressed', dataset: 'PlantDoc', source: f.path, group: folder + '/' + Math.floor(i / 10), officialSplit: f.path.split('/')[0] }, 'https://raw.githubusercontent.com/' + repo + '/' + tree.sha + '/' + f.path.split('/').map(encodeURIComponent).join('/'));
  });
  console.log('Tomato', folder, files.length);
}
// AgML raw split contains the 532 originals. Augmented copies are excluded.
const dataset = 'Project-AgML/COLD_chili_leaf_disease_classification';
for (let offset = 0, total = 1; offset < total; offset += 100) {
  const data = await get('https://datasets-server.huggingface.co/rows?dataset=' + encodeURIComponent(dataset) + '&config=raw&split=train&offset=' + offset + '&length=100');
  total = data.num_rows_total;
  const names = data.features.find(f => f.name === 'label').type.names;
  await parallel(data.rows, async ({row,row_idx}) => {
    await save({ file: 'chili-' + row_idx + '.jpg', species:'chili', label:names[row.label] === 'healthy' ? 'healthy' : 'stressed', dataset:'COLD-raw', source:names[row.label] + '/' + row_idx, group:names[row.label] + '/' + Math.floor(row_idx / 10) }, row.image.src);
  });
  console.log('Chili', Math.min(offset + 100, total), '/', total);
}
// Exact duplicates must never appear on opposite sides of a split.
// Prefer official test rows when a duplicate occurs in both tomato splits.
records.sort((a,b)=>(a.officialSplit==='test'?1:0)-(b.officialSplit==='test'?1:0)||a.file.localeCompare(b.file));
const labelsByHash=new Map();
for(const r of records){const key=r.species+'/'+r.sha256;if(!labelsByHash.has(key))labelsByHash.set(key,new Set());labelsByHash.get(key).add(r.label);}
const clean=records.filter(r=>labelsByHash.get(r.species+'/'+r.sha256).size===1);
const unique = [...new Map(clean.map(r => [r.species + '/' + r.sha256, r])).values()].sort((a,b)=>a.file.localeCompare(b.file));
await writeFile(new URL('manifest.json', root), JSON.stringify(unique, null, 2));
console.log('Saved', unique.length, 'unique images. Removed', records.length-clean.length, 'conflicting-label rows and', clean.length - unique.length, 'duplicate rows.');

