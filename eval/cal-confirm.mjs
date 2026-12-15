import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {summarize,compare} from './cal-metrics.mjs';
import {raw,sigmoid} from './probability-scale.mjs';
import {trainedScores} from '../trained/trained-score.js';
const read=p=>JSON.parse(fs.readFileSync(p)),dir='results/cal/';
const locked=read(dir+'frozen.json');
const fingerprint=['','soft/'].flatMap(d=>['sig','v2'].map(m=>createHash('sha256').update(fs.readFileSync(dir+d+m+'-candidate.json')).digest('hex')));
assert.deepEqual(fingerprint,locked);
const hold=read(dir+'confirm.json');
assert.equal(new Set(hold.map(r=>r.species)).size,6);
const all=[...read('eval/round-sample.json'),...read('results/multicrop/splits.json'),...read('results/orchard.json'),...read(dir+'split.json'),...hold];
assert.equal(new Set(all.map(r=>r.sha256)).size,all.length);
const out={};
let text='# Frozen calibration check\n\nAll three columns use identical new photos. This check tests new images. Sources can overlap earlier samples. Each triple shows baseline / full calibration / softening only. A lower Brier score means smaller probability errors.\n\n';
const csv=['model,id,crop,source,class,sha256,baseline,full,soft'];
for(const model of ['sig','v2']){
 const old=model==='sig'?read('lab/trained-heads.json').siglip:read('results/v2-weights.json');
 const full=read(dir+model+'-candidate.json'),soft=read(dir+'soft/'+model+'-candidate.json');
 for(const b of [full,soft])assert.deepEqual(old.leaf,b.leaf);
 const pairs={};
 for(const [name,head] of [['full',full],['soft',soft]]){
 const scores=hold.map(r=>{
 const x=read('results/'+model+'/'+r.sha256).emb;
 const before=raw(old.heads[r.species],x),after=raw(head.heads[r.species],x);
 assert(Math.abs(sigmoid(after)-trainedScores(x,head.heads[r.species]).healthy)<1e-9);
 if(name==='soft'){
 assert.equal(before>=0,after>=0);assert(Math.abs(after)<=Math.abs(before)+1e-12);
 csv.push([model,r.id,r.species,r.dataset,r.label,r.sha256,sigmoid(before),sigmoid(raw(full.heads[r.species],x)),sigmoid(after)].join(','));
 }
 return {species:r.species,id:r.id,block:r.block,y:+(r.label==='healthy'),before,after};
 });
 pairs[name]=summarize(scores);
 pairs[name].sources=Object.fromEntries(Object.entries(Object.groupBy(scores,r=>r.id)).map(([k,v])=>[k,compare(v)]));
 }
 out[model]=pairs;
 text+='## '+(model==='sig'?'SigLIP':'MobileNetV2 pooled')+'\n\n| Crop | Healthy / damaged count | Brier | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |\n|---|---:|---:|---:|---:|---:|\n';
 const line=(name,v,w)=>{
 const series=k=>[v.before[k],v.after[k],w.after[k]].map(x=>Number.isInteger(x)?x:x.toFixed(3)).join(' / ');
 text+='| '+[name,v.before.healthy+' / '+v.before.damaged,series('brier'),series('miss'),series('falseHealthy'),series('high')].join(' | ')+' |\n';
 };
 for(const [k,v] of Object.entries(pairs.full.byCrop))line(k,v,pairs.soft.byCrop[k]);
 line('Overall',pairs.full,pairs.soft);
 for(const id of [103,106])line(id===103?'Tomato UAE':'Tomato Nigeria',pairs.full.sources[id],pairs.soft.sources[id]);
 text+='\nOverall Brier is the unweighted mean across crops. Counts are pooled. The 95% paired block bootstrap ranges for change in Brier are '+pairs.full.ci.map(x=>x.toFixed(3)).join(' to ')+' for full calibration and '+pairs.soft.ci.map(x=>x.toFixed(3)).join(' to ')+' for softening.\n\n';
}
fs.writeFileSync(dir+'confirmation.json',JSON.stringify(out,null,2));
fs.writeFileSync('docs/results/calibration-confirm.md',text);
fs.writeFileSync('docs/results/calibration-confirm.csv',csv.join('\n')+'\n');
