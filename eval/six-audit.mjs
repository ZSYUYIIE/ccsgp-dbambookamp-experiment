import fs from 'node:fs';
import assert from 'node:assert/strict';
import {auc,mulberry32} from './stats.mjs';
const read=p=>JSON.parse(fs.readFileSync(p));
const random=mulberry32(42);
const tests=read('results/six-predictions.json');
const audit=[];
for(const row of read('results/six-report.json')){
 const set=tests.filter(t=>t.species===row.species);
 const groups=Object.values(Object.groupBy(set,t=>t.group));
 const metrics=(data,key)=>{
  const pos=data.filter(r=>r.label==='healthy').map(r=>r[key]);
  const neg=data.filter(r=>r.label==='stressed').map(r=>r[key]);
  return {auc:auc(pos,neg),falseHealthy:neg.filter(p=>p>=.8).length,damaged:neg.length};
 };
 const m={species:row.species};
 for(const key of ['vision','mobile']){
  m[key]=metrics(set,key);
  assert.equal(m[key].auc,row[key].auc);
 }
 const diff=[];
 for(let i=0;i<2000;i++){
  const boot=groups.flatMap(()=>groups[Math.floor(random()*groups.length)]);
  const a=metrics(boot,'vision').auc,b=metrics(boot,'mobile').auc;
  if(a!==null&&b!==null)diff.push(a-b);
 }
 diff.sort((a,b)=>a-b);
 m.clipMinusMobile95=[.025,.975].map(q=>diff[Math.floor(diff.length*q)]);
 audit.push(m);
}
fs.writeFileSync('results/six-audit.json',JSON.stringify(audit,null,2));
console.table(audit.map(r=>({crop:r.species,clip:r.vision.falseHealthy,mobile:r.mobile.falseHealthy,damaged:r.mobile.damaged,interval:r.clipMinusMobile95.map(x=>x.toFixed(3)).join(' to ')})));
