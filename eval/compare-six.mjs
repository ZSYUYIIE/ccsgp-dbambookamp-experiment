import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fitLogistic} from './trained-layer.mjs';
import {auc} from './stats.mjs';
import {trainedScores} from '../trained/trained-score.js';
const read=p=>JSON.parse(fs.readFileSync(p));
const cache=read('results/multicrop/embeddings.json');
const rows=[...read('results/multicrop/splits.json'),...read('results/orchard.json')];
assert.equal(new Set(rows.map(r=>r.sha256)).size,rows.length);
const cfg=read('six/prompts.json');
const heads={vision:{},mobile:{}},report=[];
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
const score=(r,h)=>trainedScores(r.x,h).healthy;
const target=r=>+(r.label==='healthy');
for(const species of Object.keys(cfg.species)){
 const data=rows.filter(r=>r.species===species);
 const {train,validation,test}=Object.groupBy(data,r=>r.split);
 for(const group of Object.values(Object.groupBy(data,r=>r.group)))assert.equal(new Set(group.map(r=>r.split)).size,1);
 for(const set of [train,validation,test])assert.equal(new Set(set.map(target)).size,2);
 const result={species,train:train.length,validation:validation.length,test:test.length,healthy:test.filter(target).length};
 for(const key of Object.keys(heads)){
  for(const r of data){
   r.x=(key==='vision'&&cache[r.sha256])||read('results/'+key+'/'+r.sha256).emb;
   assert.equal(r.x.length,key==='vision'?512:1000);
  }
  let best;
  for(const lambda of [.01,.1,1]){
   const {w,b}=fitLogistic(train.map(r=>r.x),train.map(target),{lambda,maxSteps:250});
   for(const temperature of [.5,1,2,4]){
    const head={w:Array.from(w),b,temperature};
    const loss=mean(validation.map(r=>-Math.log(Math.max(1e-7,target(r)?score(r,head):1-score(r,head)))));
    if(!best||loss<best.loss)best={loss,head,lambda};
   }
  }
  const h=heads[key][species]=best.head;
  const pred=r=>score(r,h);
  const a=auc(test.filter(target).map(pred),test.filter(r=>!target(r)).map(pred));
  const brier=mean(test.map(r=>(pred(r)-target(r))**2));
  assert(Number.isFinite(a+brier));
  result[key]={auc:a,brier,lambda:best.lambda,temperature:h.temperature};
  for(const r of test)r[key]=pred(r);
  for(const r of data)delete r.x;
 }
 report.push(result);
 console.log(JSON.stringify(result));
}
const previous=read('trained/trained-heads.json');
for(const species of Object.keys(previous.heads))assert.deepEqual(heads.vision[species],previous.heads[species]);
fs.writeFileSync('six/trained-heads.json',JSON.stringify({model:cfg.model,heads:heads.vision}));
fs.writeFileSync('results/mobile-heads.json',JSON.stringify(heads.mobile));
fs.writeFileSync('results/six-predictions.json',JSON.stringify(rows.filter(r=>r.split==='test')));
fs.writeFileSync('results/six-report.json',JSON.stringify(report,null,2));
