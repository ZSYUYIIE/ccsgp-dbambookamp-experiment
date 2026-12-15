import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {fitLogistic} from './trained-layer.mjs';import {raw,sigmoid,loss} from './probability-scale.mjs';import {auc} from './stats.mjs';
const dir='results/general/',read=p=>JSON.parse(fs.readFileSync(p)),hash=s=>createHash('sha256').update(s).digest('hex'),mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const rows=read('results/multi/manifest.json'),species=[...new Set(rows.map(r=>r.species))];
assert.equal(species.length,6);
function weights(rs){
 const cells=Object.values(Object.groupBy(rs,r=>r.species+'/'+r.label));
 return cells.flatMap(cell=>{
 const sources=Object.values(Object.groupBy(cell,r=>r.origin));
 return sources.flatMap(source=>source.map(r=>({...r,weight:1/cells.length/sources.length/source.length})));
 });
}
const report={},models={};
function fit(rows){
 const training=weights(rows.filter(r=>r.part==='train')),validation=weights(rows.filter(r=>r.part==='validation'));
 assert(training.length&&validation.length);
 let best;
 for(const lambda of [.1,1]){
 const fit=fitLogistic(training.map(r=>r.x),training.map(r=>r.y),{sampleWeights:training.map(r=>r.weight),lambda,maxSteps:180});
 for(const temperature of [1,2,4]){
 const h={w:Array.from(fit.w),b:fit.b,temperature};
 const error=validation.reduce((s,r)=>s+r.weight*loss(raw(h,r.x),r.y),0);
 if(!best||error<best.error)best={h,error,lambda};
 }
 }
 return best;
}
export function metrics(rows,key){
 const p=r=>r[key],pos=rows.filter(r=>r.y),neg=rows.filter(r=>!r.y);
 return {n:rows.length,healthy:pos.length,damaged:neg.length,auc:pos.length&&neg.length?auc(pos.map(p),neg.map(p)):null,
 brier:mean(rows.map(r=>(p(r)-r.y)**2)),high:neg.filter(r=>p(r)>=.8).length,falseHealthy:neg.filter(r=>p(r)>=.5).length,miss:pos.filter(r=>p(r)<.5).length,
 logloss:mean(rows.map(r=>-Math.log(Math.max(1e-12,r.y?p(r):1-p(r)))))};
}
for(const model of ['v2','sig']){
 const bundle=model==='v2'?read('mobile-test/trained-heads.json').mobile:read('mobile-test/trained-heads.json').siglip;
 const data=rows.map(r=>({...r,x:read('results/'+model+'/'+r.sha256).emb,y:+(r.label==='healthy'),part:r.split==='test'?'test':['validation','test','train','train','train'][parseInt(hash('general1'+r.species+r.origin+r.block).slice(0,8),16)%5]}));
 const predict=(r,h)=>sigmoid(raw(h,r.x));
 const final=fit(data),folds={};
 const tested=[];
 for(const held of species){
 const other=data.filter(r=>r.species!==held),test=data.filter(r=>r.species===held);
 assert(other.every(r=>r.species!==held));
 const fitted=fit(other);
 const p=test.map(r=>({species:held,origin:r.origin,label:r.label,y:r.y,block:r.block,sha256:r.sha256,general:predict(r,fitted.h),crop:predict(r,bundle.heads[held])}));
 folds[held]={general:metrics(p,'general'),crop:metrics(p,'crop'),lambda:fitted.lambda,temperature:fitted.h.temperature};
 tested.push(...p);
 }
 const same=data.filter(r=>r.part==='test').map(r=>({species:r.species,origin:r.origin,label:r.label,y:r.y,sha256:r.sha256,block:r.block,general:predict(r,final.h),crop:predict(r,bundle.heads[r.species])}));
 report[model]={params:{lambda:final.lambda,temperature:final.h.temperature},speciesExclusion:folds,heldBlocks:Object.fromEntries(species.map(k=>[k,{general:metrics(same.filter(r=>r.species===k),'general'),crop:metrics(same.filter(r=>r.species===k),'crop')}]))};
 models[model]={...bundle,heads:{...bundle.heads,other:final.h}};
 fs.writeFileSync(dir+model+'-excluded-crops.json',JSON.stringify(tested));
 fs.writeFileSync(dir+model+'-blocks.json',JSON.stringify(same));
 fs.writeFileSync(dir+model+'-candidate.json',JSON.stringify(models[model]));
 console.log(model,report[model].params,Object.entries(folds).map(([k,v])=>[k,v.general.auc,v.general.brier]));
}
fs.writeFileSync(dir+'training-report.json',JSON.stringify(report,null,2));
fs.writeFileSync(dir+'split.json',JSON.stringify(rows.map(r=>({...r,part:r.split==='test'?'test':['validation','test','train','train','train'][parseInt(hash('general1'+r.species+r.origin+r.block).slice(0,8),16)%5]}))));

