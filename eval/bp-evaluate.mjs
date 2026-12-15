import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {trainedScores} from '../trained/trained-score.js';import {auc} from './stats.mjs';
const dir='results/banana-papaya/',read=p=>JSON.parse(fs.readFileSync(p)),fresh=read(dir+'manifest.json').filter(r=>r.part==='final'),bintan=read('results/bintan/manifest.json'),prior=read('results/general-v2/manifest.json').filter(r=>r.role==='final'),locks=read(dir+'locked-candidates.json'),report={},predictions={};
function metric(rows,key){const healthy=rows.filter(r=>r.label==='healthy'),damaged=rows.filter(r=>r.label==='stressed');return {n:rows.length,healthy:healthy.length,damaged:damaged.length,brier:rows.reduce((s,r)=>s+(r[key]-+(r.label==='healthy'))**2,0)/rows.length,auc:healthy.length&&damaged.length?auc(healthy.map(r=>r[key]),damaged.map(r=>r[key])):null,healthyMisses:healthy.filter(r=>r[key]<.5).length,damagedMajorityHealthy:damaged.filter(r=>r[key]>=.5).length,damagedHighHealthy:damaged.filter(r=>r[key]>=.8).length};}
function interval(g){
 // Paired source-block bootstrap, descriptive only: unavailable plant IDs and label uncertainty are not represented.
 const blocks=Object.values(Object.groupBy(g,r=>r.block??r.sha256));let state=84091;const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296};const draws=[];
 for(let i=0;i<1200;i++){let sum=0,n=0;for(let k=0;k<blocks.length;k++)for(const r of blocks[Math.floor(random()*blocks.length)]){const y=+(r.label==='healthy');sum+=(r.candidate-y)**2-(r.parent-y)**2;n++;}draws.push(sum/n);}
 draws.sort((a,b)=>a-b);return [draws[30],draws[1169]];
}
for(const model of ['sig','v2']){
 assert.equal(createHash('sha256').update(fs.readFileSync(dir+model+'-candidate.json')).digest('hex'),locks[model]);
 const current=read(dir+'backup/results__general-v2__backup-'+model+'.json'),parent=read(dir+'backup/results__general-v2__'+model+'-'+(model==='sig'?'softened':'raw')+'.json'),candidate=read(dir+model+'-candidate.json');
 const fittingHashes=new Set(read(dir+'manifest.json').filter(r=>r.part==='train').map(r=>r.sha256));assert([...bintan,...fresh].every(r=>!fittingHashes.has(r.sha256)));
 const data=[...bintan.map(r=>({...r,cohort:'Bintan regression'})),...fresh.map(r=>({...r,cohort:'Fresh collection'})),...prior.map(r=>({...r,cohort:'Prior fresh-species regression'}))].map(r=>{
 const emb=read('results/'+model+'/'+r.sha256).emb,out={...r};for(const [key,b] of Object.entries({current,parent,candidate}))out[key]=trainedScores(emb,b.heads.other).healthy;
 return out;
 });predictions[model]=data;report[model]=Object.fromEntries(Object.entries(Object.groupBy(data,r=>r.cohort)).map(([cohort,g])=>[cohort,Object.fromEntries(Object.entries(Object.groupBy(g,r=>r.species)).map(([species,rows])=>[species,{...Object.fromEntries(['current','parent','candidate'].map(k=>[k,metric(rows,k)])),candidateMinusParentCI:interval(rows)}]))]));
}
fs.writeFileSync(dir+'report.json',JSON.stringify(report,null,2));fs.writeFileSync(dir+'predictions.json',JSON.stringify(predictions));
let text='# Banana and papaya diversity round\n\n[Method, data and limitations](banana-papaya-method.md) · [Per-image predictions](banana-papaya.csv)\n\nCurrent = earlier Other plants baseline (SigLIP is published; MobileNetV2 remains offline). Parent = expanded SigLIP softened / expanded MobileNetV2 raw. New = residual classifier selected on development validation before this retest. Lower Brier means better probability error. All named crop classifiers and app versions remain unchanged.\n\n';
for(const [model,cohorts] of Object.entries(report)){
 text+='## '+(model==='sig'?'SigLIP':'MobileNetV2')+'\n\n';
 for(const [cohort,plants] of Object.entries(cohorts)){
 text+='### '+cohort+'\n\n| Crop | Healthy / damaged | Current Brier | Parent Brier | New Brier | New − parent 95% block interval | Parent / new damaged ≥50% healthy | Parent / new damaged ≥80% healthy | Parent / new healthy misses |\n|---|---:|---:|---:|---:|---|---:|---:|---:|\n';
 for(const [species,v] of Object.entries(plants))text+='| '+[species,v.current.healthy+' / '+v.current.damaged,...['current','parent','candidate'].map(k=>v[k].brier.toFixed(3)),v.candidateMinusParentCI.map(v=>v.toFixed(3)).join(' to '),v.parent.damagedMajorityHealthy+' / '+v.candidate.damagedMajorityHealthy,v.parent.damagedHighHealthy+' / '+v.candidate.damagedHighHealthy,v.parent.healthyMisses+' / '+v.candidate.healthyMisses].join(' | ')+' |\n';
 text+='\n';
 }
}
fs.writeFileSync('docs/results/banana-papaya.md',text);
const csv=['model,cohort,plant,label,original_label,dataset,sha256,current,parent,new'];for(const [model,rows] of Object.entries(predictions))for(const r of rows)csv.push([model,r.cohort,r.species,r.label,r.sourceLabel??'',r.dataset,r.sha256,r.current,r.parent,r.candidate].map(v=>'"'+String(v).replaceAll('"','""')+'"').join(','));fs.writeFileSync('docs/results/banana-papaya.csv',csv.join('\n')+'\n');
for(const [m,v] of Object.entries(report))for(const [cohort,plants] of Object.entries(v))console.log(m,cohort,Object.entries(plants).map(([s,x])=>[s,+x.parent.brier.toFixed(3),+x.candidate.brier.toFixed(3),x.candidate.damagedMajorityHealthy]));
