import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {raw,sigmoid} from './probability-scale.mjs';import {auc,mulberry32} from './stats.mjs';
const dir='results/general-v2/',read=p=>JSON.parse(fs.readFileSync(p)),rows=read(dir+'manifest.json'),mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const files=read(dir+'locked-candidates.json');for(const [name,sha] of Object.entries(files))assert.equal(createHash('sha256').update(fs.readFileSync(dir+name+'.json')).digest('hex'),sha);
function metric(data,key){
 const p=r=>r[key],pos=data.filter(r=>r.y),neg=data.filter(r=>!r.y);
 return {n:data.length,healthy:pos.length,damaged:neg.length,auc:auc(pos.map(p),neg.map(p)),brier:mean(data.map(r=>(p(r)-r.y)**2)),miss:pos.filter(r=>p(r)<.5).length,falseHealthy:neg.filter(r=>p(r)>=.5).length,high:neg.filter(r=>p(r)>=.8).length,bias:mean(data.map(r=>p(r)-r.y))};
}
const variants=['before','raw','calibrated','softened'];
const reports={},preds={};
for(const model of ['v2','sig']){
 const prior=read(dir+'backup-'+model+'.json'),bundles=Object.fromEntries(['raw','calibrated','softened'].map(k=>[k,read(dir+model+'-'+k+'.json')]));
 for(const b of Object.values(bundles)){assert.deepEqual(b.leaf,prior.leaf);for(const key of Object.keys(prior.heads).filter(k=>k!=='other'))assert.deepEqual(b.heads[key],prior.heads[key])}
 const tests=rows.filter(r=>r.role==='final'||r.part==='test'||r.role==='calibration');
 const data=tests.map(r=>{
 const x=read('results/'+model+'/'+r.sha256).emb,y=+(r.label==='healthy');
 const out={...r,y,before:sigmoid(raw(prior.heads.other,x))};
 for(const [key,b] of Object.entries(bundles))out[key]=sigmoid(raw(b.heads.other,x));
 return out;
 });
 preds[model]=data;
 reports[model]={};
 for(const role of ['final','calibration','regression']){
 const subset=data.filter(r=>role==='regression'?r.role==='train'&&r.part==='test':r.role===role);
 const bySpecies=Object.fromEntries(Object.entries(Object.groupBy(subset,r=>r.species)).map(([species,g])=>[species,Object.fromEntries(variants.map(v=>[v,metric(g,v)]))]));
 const macro={};
 for(const v of variants){
 const values=Object.values(bySpecies).map(s=>s[v]);macro[v]={};
 for(const key of ['auc','brier','bias'])macro[v][key]=mean(values.map(r=>r[key]));
 for(const key of ['n','healthy','damaged','miss','falseHealthy','high'])macro[v][key]=values.reduce((s,r)=>s+r[key],0);
 }
 reports[model][role]={bySpecies,macro};
 if(role==='final'){
 const rand=mulberry32(9021),groups=Object.values(Object.groupBy(subset,r=>r.species)).map(g=>Object.values(Object.groupBy(g,r=>r.block)));
 reports[model][role].intervals={};
 for(const v of ['raw','calibrated','softened']){
 const deltas=[];
 for(let i=0;i<2000;i++)deltas.push(mean(groups.map(g=>{
 const boot=g.flatMap(()=>g[Math.floor(rand()*g.length)]);
 return mean(boot.map(r=>(r[v]-r.y)**2-(r.before-r.y)**2));
 })));
 deltas.sort((a,b)=>a-b);reports[model][role].intervals[v]=[deltas[50],deltas[1949]];
 }
 }
 }
 console.log(model,reports[model].final);
}
fs.writeFileSync(dir+'report.json',JSON.stringify(reports,null,2));fs.writeFileSync(dir+'predictions.json',JSON.stringify(preds));
const csv=['model,role,species,label,source,sha256,before,raw,calibrated,softened'];
for(const [model,g] of Object.entries(preds))for(const r of g)csv.push([model,r.role,r.species,r.label,r.dataset||r.origin,r.sha256,...variants.map(v=>r[v])].join(','));
fs.writeFileSync('docs/results/general-expanded.csv',csv.join('\n')+'\n');
