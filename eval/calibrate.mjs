import fs from 'node:fs';
import assert from 'node:assert/strict';
import {compare,summarize} from './cal-metrics.mjs';
import {raw,sigmoid,fold,calibrate} from './probability-scale.mjs';
import {trainedScores} from '../trained/trained-score.js';
const read=p=>JSON.parse(fs.readFileSync(p));
const soften=process.argv.includes('--soften');
const outDir=soften?'results/cal/soft/':'results/cal/';
fs.mkdirSync(outDir,{recursive:true});
const original=[...read('results/multicrop/splits.json'),...read('results/orchard.json')];
const outside=read('eval/round-sample.json').filter(r=>r.role==='external'&&['healthy','stressed'].includes(r.label));
const extra=read('results/cal/split.json');
const all=[...original,...outside,...extra];
assert.equal(all.length,new Set(all.map(r=>r.sha256)).size);
assert.equal(outside.length,690);
for(const group of Object.values(Object.groupBy(extra,r=>r.block)))assert.equal(new Set(group.map(r=>r.part)).size,1);
const cohorts={validation:original.filter(r=>r.split==='validation'),fit:extra.filter(r=>r.part==='fit'),internal:original.filter(r=>r.split==='test'),outside,fresh:extra.filter(r=>r.part==='fresh')};
const report={};
for(const model of ['sig','v2']){
 const heads=read('results/heads-'+model+'.json');
 const bundle=model==='sig'?read('lab/trained-heads.json').siglip:read('results/v2-weights.json');
 assert.deepEqual(heads,bundle.heads);
 const fixed=new Map(read('results/predictions-'+model+'.json').map(p=>[p.sha256,p.healthy]));
 const score=r=>{
 const x=read('results/'+model+'/'+r.sha256).emb,h=heads[r.species];
 assert.equal(x.length,h.w.length);
 const z=raw(h,x);
 assert(Number.isFinite(z));
 return {z,y:+(r.label==='healthy'),x};
 };
 const params={},updated={};
 for(const crop in heads){
 const fitRows=key=>cohorts[key].filter(r=>r.species===crop).map(score);
 const p=params[crop]=calibrate(fitRows('validation'),fitRows('fit'),soften);
 updated[crop]=fold(heads[crop],p);
 }
 const results=report[model]={params},predictions=[];
 for(const name of ['internal','outside','fresh']){
 const items=cohorts[name].map(r=>{
 const {z,y,x}=score(r),{a,b}=params[r.species],after=a*z+b;
 const existing=trainedScores(x,heads[r.species]).healthy;
 if(soften){
  assert.equal(existing>=.5,after>=0);
  assert(Math.abs(after)<=Math.abs(z));
  assert(sigmoid(after)<.8||existing>=.8);
 }
 if(name==='outside')assert(Math.abs(existing-fixed.get(r.sha256))<1e-9);
 assert(Math.abs(sigmoid(after)-trainedScores(x,updated[r.species]).healthy)<1e-9);
 return {sha256:r.sha256,species:r.species,id:r.id,farm:r.farm,block:r.block??r.group??[r.id,r.sourceLabel,Math.floor((r.row_idx??Number(r.source.match(/(\d+)\.[^.]+$/)[1]))/10)].join('/'),y,before:z,after,cohort:name};
 });
 results[name]=summarize(items);
 if(name==='fresh')results[name].farms=Object.fromEntries(Object.entries(Object.groupBy(items.filter(r=>r.farm),r=>r.farm)).map(([id,g])=>[id,compare(g)]));
 if(name!=='internal')results[name].sources=Object.fromEntries(Object.entries(Object.groupBy(items,r=>r.id)).map(([id,g])=>[id,compare(g)]));
 predictions.push(...items);
 }
 fs.writeFileSync(outDir+model+'-candidate.json',JSON.stringify({...bundle,heads:updated}));
 fs.writeFileSync(outDir+model+'-test.json',JSON.stringify(predictions));
}
fs.writeFileSync(outDir+'report.json',JSON.stringify(report,null,2));
