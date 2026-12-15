import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fitLogistic} from './trained-layer.mjs';
import {auc} from './stats.mjs';
import {trainedScores} from '../trained/trained-score.js';
const read=p=>JSON.parse(fs.readFileSync(p));
const write=(p,obj)=>fs.writeFileSync('results/'+p+'.json',JSON.stringify(obj));
const hash=s=>createHash('sha256').update(s).digest('hex');
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const old=read('results/multicrop/embeddings.json');
const rows=[...read('results/multicrop/splits.json'),...read('results/orchard.json')];
const species=Object.keys(read('six/prompts.json').species);
const keys=['vision','sig','mobile','v2','v3'];
const sets=data=>Object.groupBy(data,r=>r.split);
const score=(r,h)=>trainedScores(r.x,h).healthy;
function metrics(data,h){
 const pos=data.filter(r=>r.y),neg=data.filter(r=>!r.y),p=r=>score(r,h);
 const a=auc(pos.map(p),neg.map(p));
 return {pos:pos.length,neg:neg.length,auc:a,brier:mean(data.map(r=>(p(r)-r.y)**2)),falseHigh:neg.filter(r=>p(r)>=.8).length,missed:pos.filter(r=>p(r)<.5).length,falsePos:neg.filter(r=>p(r)>=.5).length};
}
function fit(data){
 const {train,validation}=sets(data);
 let best;
 for(const lambda of [.01,.1,1]){
  const {w,b}=fitLogistic(train.map(r=>r.x),train.map(r=>r.y),{lambda,maxSteps:250});
  for(const temperature of [.5,1,2,4]){
   const h={w:Array.from(w),b,temperature};
   const loss=mean(validation.map(r=>-Math.log(Math.max(1e-7,r.y?score(r,h):1-score(r,h)))));
   assert(Number.isFinite(loss));
   if(!best||loss<best.loss)best={h,loss,lambda};
  }
 }
 return best.h;
}
const [mode,models]=process.argv.slice(2);
const samples=mode==='internal'?[]:read('results/public-checked.json');
const negs=samples.filter(r=>r.role==='detector-neg').map(r=>({...r,split:['test','validation','train','train','train'][parseInt(hash(r.sha256).slice(0,8),16)%5]}));
const external=samples.filter(r=>r.role.startsWith('external'));
assert.equal(new Set([...rows,...samples].map(r=>r.sha256)).size,rows.length+samples.length);
for(const key of models?.split(',')||keys){
 const features=r=>{
  const v=(key==='vision'&&old[r.sha256])||read('results/'+key+'/'+r.sha256).emb;
  assert(v.every(Number.isFinite));
  return v;
 };
 const attach=(data,test)=>data.map(r=>({...r,x:features(r),y:+test(r)}));
 if(mode==='internal'){
  const heads={},metricsByCrop={};
  for(const crop of species){
   const data=attach(rows.filter(r=>r.species===crop),r=>r.label==='healthy');
   const h=heads[crop]=fit(data);
   metricsByCrop[crop]=metrics(sets(data).test,h);
   if(['vision','mobile'].includes(key)){
    const prior=read('results/six-report.json').find(r=>r.species===crop)[key];
    assert.equal(metricsByCrop[crop].auc,prior.auc);
   }
  }
  write('heads-'+key,heads);write('internal-'+key,metricsByCrop);
  console.log(key,Object.values(metricsByCrop).map(m=>m.auc.toFixed(4)));
 }else{
  const heads=read('results/heads-'+key+'.json');
  const leaves=rows.filter(r=>r.split==='test');
  for(const crop of species)for(const split of ['train','validation']){
   leaves.push(...rows.filter(r=>r.species===crop&&r.split===split).sort((a,b)=>a.sha256.localeCompare(b.sha256)).slice(0,split==='train'?60:20));
  }
  const isLeaf=r=>r.label!=='not_leaf';
  const detector=attach([...leaves,...negs],isLeaf);
  const leaf=fit(detector);
  const test=attach(external,isLeaf);
  const out={internalLeaf:metrics(sets(detector).test,leaf),externalLeaf:metrics(test,leaf),bySource:{},crops:{}};
  for(const [id,rs] of Object.entries(Object.groupBy(test,r=>r.id))){
   out.bySource[id]=metrics(rs,leaf);
  }
  for(const crop of species){
   const data=attach(external.filter(r=>r.species===crop),r=>r.label==='healthy');
   if(data.length)out.crops[crop]=metrics(data,heads[crop]);
  }
  write('leaf-'+key,leaf);
  write('external-'+key,out);
  write('predictions-'+key,test.map(r=>({sha256:r.sha256,leaf:score(r,leaf),healthy:heads[r.species]?score(r,heads[r.species]):null})));
  console.log(key,out.externalLeaf.auc,Object.values(out.crops).map(m=>m.auc));
 }
}
