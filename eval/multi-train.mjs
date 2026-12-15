import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {fitLogistic} from './trained-layer.mjs';import {raw,sigmoid,loss} from './probability-scale.mjs';import {auc} from './stats.mjs';
const read=p=>JSON.parse(fs.readFileSync(p)),dir='results/multi/',rows=read(dir+'manifest.json'),hash=s=>createHash('sha256').update(s).digest('hex');
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
function weighted(rs){const groups=Object.values(Object.groupBy(rs,r=>r.origin+'/'+r.label));return groups.flatMap(g=>g.map(r=>({...r,wt:1/g.length/groups.length})))}
const evaluate=(rs,h)=>{const p=r=>sigmoid(raw(h,r.x)),pos=rs.filter(r=>r.y),neg=rs.filter(r=>!r.y);return {n:rs.length,healthy:pos.length,damaged:neg.length,auc:pos.length&&neg.length?auc(pos.map(p),neg.map(p)):null,brier:avg(rs.map(r=>(p(r)-r.y)**2)),high:neg.filter(r=>p(r)>=.8).length,miss:pos.filter(r=>p(r)<.5).length}};
function fit(data){
 const train=weighted(data.filter(r=>r.part==='train')),val=weighted(data.filter(r=>r.part==='validation'));
 assert(train.length&&val.length&&new Set(train.map(r=>r.y)).size===2);
 let best;
 for(const lambda of [.1,1]){
 const m=fitLogistic(train.map(r=>r.x),train.map(r=>r.y),{sampleWeights:train.map(r=>r.wt),lambda,maxSteps:160});
 for(const temperature of [1,2,4]){
 const h={w:Array.from(m.w),b:m.b,temperature};
 const cost=val.reduce((s,r)=>s+r.wt*loss(raw(h,r.x),r.y),0);
 if(!best||cost<best.cost)best={h,cost,lambda};
 }
 }
 return best;
}
for(const key of ['v2','sig']){
 const baseline=read('results/heads-'+key+'.json'),soft=read('results/cal/soft/'+key+'-candidate.json').heads;
 const heads={},report={},predictions=[];
 for(const [crop,g] of Object.entries(Object.groupBy(rows,r=>r.species))){
 const cache=g.map(r=>({...r,x:read('results/'+key+'/'+r.sha256).emb,y:+(r.label==='healthy'),
 part:r.split==='test'?'test':parseInt(hash(r.origin+'/'+r.block).slice(0,8),16)%5===0?'validation':'train'}));
 const sources=[...new Set(cache.map(r=>r.origin))];
 const loso=[];
 for(const origin of sources){
 const path=dir+key+'-'+crop+'-'+origin+'.json';
 if(fs.existsSync(path)){loso.push(read(path));continue}
 const available=cache.filter(r=>r.origin!==origin);
 const fitted=fit(available),test=cache.filter(r=>r.origin===origin);
 const result={origin,lambda:fitted.lambda,temperature:fitted.h.temperature,priorExposure:!/^new|^\d/.test(origin),before:evaluate(test,baseline[crop]),soft:evaluate(test,soft[crop]),after:evaluate(test,fitted.h)};
 fs.writeFileSync(path,JSON.stringify(result));loso.push(result);
 }
 // Deployment candidate reserves test rows from every source using block assignments.
 const blocked=cache.map(r=>({...r,part:r.split==='test'?'test':parseInt(hash('final'+r.origin+'/'+r.block).slice(0,8),16)%5===0?'test':r.part}));
 const fitted=fit(blocked);
 heads[crop]=fitted.h;
 const test=blocked.filter(r=>r.part==='test');
 report[crop]={sources:loso,regression:{before:evaluate(test,baseline[crop]),soft:evaluate(test,soft[crop]),after:evaluate(test,fitted.h)},lambda:fitted.lambda,temperature:fitted.h.temperature};
 predictions.push(...test.map(r=>({sha256:r.sha256,crop,source:r.origin,label:r.label,before:sigmoid(raw(baseline[crop],r.x)),after:sigmoid(raw(fitted.h,r.x))})));
 console.log(key,crop,loso.map(r=>[r.origin,r.after.auc,r.after.brier]));
 }
 fs.writeFileSync(dir+key+'-heads.json',JSON.stringify(heads));fs.writeFileSync(dir+key+'-report.json',JSON.stringify(report,null,2));fs.writeFileSync(dir+key+'-predictions.json',JSON.stringify(predictions));
}
