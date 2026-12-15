import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {fitLogistic} from './trained-layer.mjs';import {raw,sigmoid} from './probability-scale.mjs';
const dir='results/banana-papaya/',read=p=>JSON.parse(fs.readFileSync(p)),old=read('results/general-v2/manifest.json'),fresh=read(dir+'manifest.json'),target=new Set(['banana','papaya']),params={};
const brier=(g,h)=>weights(g).reduce((s,r)=>s+r.wt*(sigmoid(raw(h,r.x))-r.y)**2,0);
function weights(rows){const cells=Object.values(Object.groupBy(rows,r=>r.species+'/'+r.label));return cells.flatMap(g=>{const sources=Object.values(Object.groupBy(g,r=>r.origin??r.dataset));return sources.flatMap(a=>a.map(r=>({...r,wt:1/cells.length/sources.length/a.length})));});}
function combine(parent,delta,t){return {w:parent.w.map((v,i)=>v/parent.temperature+delta.w[i]/t),b:parent.b/parent.temperature+delta.b/t,temperature:1};}
const duplicates=new Set(fresh.filter(r=>r.part!=='train').map(r=>r.sha256));assert(fresh.filter(r=>r.part==='train').every(r=>!duplicates.has(r.sha256)));
for(const model of ['v2','sig']){
 const parent=read('results/general-v2/'+model+'-'+(model==='sig'?'softened':'raw')+'.json'),h0=parent.heads.other;
 const load=g=>g.map(r=>({...r,x:read('results/'+model+'/'+r.sha256).emb,y:+(r.label==='healthy')}));
 const targets=weights(load([...old.filter(r=>r.part==='train'&&target.has(r.species)),...fresh.filter(r=>r.part==='train')]));
 const replay=weights(load(old.filter(r=>r.part==='train'&&!target.has(r.species))));
 const validation=load([...old.filter(r=>r.part==='validation'),...fresh.filter(r=>r.part==='validation')]);
 const grouped=Object.groupBy(validation,r=>r.species),baseline=Object.fromEntries(Object.entries(grouped).map(([s,g])=>[s,brier(g,h0)]));
 const logs=[];
 for(const lambda of [.1,1])for(const replayWeight of [2,8]){
 const fitting=[...targets.map(r=>({...r,yy:r.y})),...replay.map(r=>({...r,wt:r.wt*replayWeight,yy:sigmoid(raw(h0,r.x))}))];
 const fit=fitLogistic(fitting.map(r=>r.x),fitting.map(r=>r.yy),{sampleWeights:fitting.map(r=>r.wt),offsets:fitting.map(r=>raw(h0,r.x)),lambda,maxSteps:220});
 for(const temperature of [1,2]){
 const head=combine(h0,fit,temperature),bySpecies=Object.fromEntries(Object.entries(grouped).map(([s,g])=>[s,brier(g,head)]));
 const regressions=Object.keys(bySpecies).filter(s=>!target.has(s)&&bySpecies[s]>baseline[s]+.01),targetDelta=[...target].reduce((s,k)=>s+bySpecies[k]-baseline[k],0)/2;
 const bothTargetsImprove=[...target].every(s=>bySpecies[s]<baseline[s]);
 const name=model+'-l'+lambda+'-r'+replayWeight+'-t'+temperature;
 fs.writeFileSync(dir+name+'.json',JSON.stringify({...parent,heads:{...parent.heads,other:head}}));
 logs.push({name,lambda,replayWeight,temperature,steps:fit.steps,bySpecies,regressions,bothTargetsImprove,targetDelta});
 }
 }
 const eligible=logs.filter(r=>r.regressions.length===0&&r.bothTargetsImprove).sort((a,b)=>a.targetDelta-b.targetDelta);
 const chosen=eligible[0]??logs.toSorted((a,b)=>a.regressions.length-b.regressions.length||a.targetDelta-b.targetDelta)[0];
 const candidate=read(dir+chosen.name+'.json');
 // Only the general condition head may change.
 assert.deepEqual(candidate.leaf,parent.leaf);for(const key of Object.keys(parent.heads).filter(k=>k!=='other'))assert.deepEqual(candidate.heads[key],parent.heads[key]);
 fs.writeFileSync(dir+model+'-candidate.json',JSON.stringify(candidate));
 params[model]={parent:model==='sig'?'general-v2/sig-softened':'general-v2/v2-raw',targetTraining:targets.length,replayTraining:replay.length,validation:validation.length,baseline,chosen,eligible:eligible.length,grid:logs};
 console.log(model,'chosen',chosen.name,'eligible',eligible.length,'target delta',chosen.targetDelta,'validation regressions',chosen.regressions);
}
fs.writeFileSync(dir+'fit.json',JSON.stringify(params,null,2));
const locks=Object.fromEntries(['sig','v2'].map(m=>[m,createHash('sha256').update(fs.readFileSync(dir+m+'-candidate.json')).digest('hex')]));fs.writeFileSync(dir+'locked-candidates.json',JSON.stringify(locks,null,2));console.log('Locked selected candidates before Bintan and fresh-source evaluation');
