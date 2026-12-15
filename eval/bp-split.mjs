import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const dir='results/banana-papaya/',rows=JSON.parse(fs.readFileSync(dir+'manifest.json')),hash=x=>createHash('sha256').update(x).digest('hex'),valBlocks=new Set();
// Choose whole blocks within every source label, before fitting, to avoid missing healthy validation cells.
for(const g of Object.values(Object.groupBy(rows.filter(r=>r.part!=='final'),r=>r.origin+'/'+r.sourceLabel))){const blocks=[...new Set(g.map(r=>r.block))].sort((a,b)=>hash('bp-split'+a).localeCompare(hash('bp-split'+b)));for(const b of blocks.slice(0,Math.max(1,Math.ceil(blocks.length*.2))))valBlocks.add(b);}
for(const r of rows)if(r.part!=='final')r.part=valBlocks.has(r.block)?'validation':'train';
const fitting=new Set(rows.filter(r=>r.part==='train').map(r=>r.block));assert(rows.filter(r=>r.part==='validation').every(r=>!fitting.has(r.block)));
for(const g of Object.values(Object.groupBy(rows.filter(r=>r.part!=='final'),r=>r.origin+'/'+r.label)))assert(g.some(r=>r.part==='validation')&&g.some(r=>r.part==='train'));
fs.writeFileSync(dir+'manifest.json',JSON.stringify(rows));console.log(Object.entries(Object.groupBy(rows,r=>r.species+'/'+r.part+'/'+r.label)).map(([k,v])=>[k,v.length]));
const p=JSON.parse(fs.readFileSync(dir+'protocol.json'));p.validationAmendment='Before fitting: grouped hash splitting initially omitted BananaLSD healthy validation. Stratify the deterministic 20% block draw by each source label, union selected blocks across boundary labels, and keep each complete block on one side. Validation Brier gives equal mass to condition and source cells within each crop.';fs.writeFileSync(dir+'protocol.json',JSON.stringify(p,null,2));
