import assert from 'node:assert/strict';
import {auc,mulberry32} from './stats.mjs';
import {sigmoid,loss} from './probability-scale.mjs';
const mean=values=>values.reduce((s,x)=>s+x,0)/values.length;
const methods=['before','after'];
function metrics(rows,key){
 const pos=rows.filter(r=>r.y),neg=rows.filter(r=>!r.y);
 const p=r=>sigmoid(r[key]);
 assert(pos.length&&neg.length);
 const bins=Object.values(Object.groupBy(rows,r=>Math.min(9,Math.floor(p(r)*10))));
 const mixed=rate=>rate*mean(pos.map(r=>(1-p(r))**2))+(1-rate)*mean(neg.map(r=>p(r)**2));
 return {brier20:mixed(.2),brier80:mixed(.8),n:rows.length,healthy:pos.length,damaged:neg.length,miss:pos.filter(r=>p(r)<.5).length,
 falseHealthy:neg.filter(r=>p(r)>=.5).length,high:neg.filter(r=>p(r)>=.8).length,
 low:pos.filter(r=>p(r)<=.2).length,
 brier:mean(rows.map(r=>(p(r)-r.y)**2)),logloss:mean(rows.map(r=>loss(r[key],r.y))),
 bias:mean(rows.map(r=>p(r)-r.y)),ece:bins.reduce((s,bin)=>s+Math.abs(bin.reduce((v,r)=>v+p(r)-r.y,0)),0)/rows.length,
 auc:auc(pos.map(r=>r[key]),neg.map(r=>r[key]))};
}
const blocks=rows=>Object.values(Object.groupBy(rows,r=>r.block)).map(g=>({n:g.length,d:g.reduce((s,r)=>s+(sigmoid(r.after)-r.y)**2-(sigmoid(r.before)-r.y)**2,0)}));
function interval(groups){
 const rand=mulberry32(41037);
 const boot=Array.from({length:2000},()=>mean(groups.map(g=>{
 let n=0,d=0;
 for(let i=0;i<g.length;i++){const x=g[Math.floor(rand()*g.length)];n+=x.n;d+=x.d}
 return d/n;
 }))).sort((a,b)=>a-b);
 return [boot[50],boot[1949]];
}
export function compare(rows){
 const out={};
 for(const k of methods)out[k]=metrics(rows,k);
 assert(Math.abs(out.before.auc-out.after.auc)<1e-7);
 out.ci=interval([blocks(rows)]);
 return out;
}
export function summarize(rows){
 const groups=Object.groupBy(rows,r=>r.species);
 const byCrop=Object.fromEntries(Object.entries(groups).map(([key,data])=>[key,compare(data)]));
 const out={byCrop,ci:interval(Object.values(groups).map(blocks))};
 for(const k of methods){
 const pooled=metrics(rows,k);
 delete pooled.auc;
 for(const metric of ['brier','brier20','brier80','logloss','ece','bias'])pooled[metric]=mean(Object.values(byCrop).map(v=>v[k][metric]));
 out[k]=pooled;
 }
 return out;
}
