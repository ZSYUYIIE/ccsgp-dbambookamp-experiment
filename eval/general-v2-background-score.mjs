import fs from 'node:fs';import {raw,sigmoid} from './probability-scale.mjs';
const read=p=>JSON.parse(fs.readFileSync(p)),dir='results/general-v2/',all=read(dir+'swaps.json'),report={};
// Selected by inspecting the foreground masks, without reference to score changes.
const rejected=new Set(['sugarcane-healthy-0','sugarcane-healthy-1','sugarcane-healthy-2','sugarcane-healthy-3','sugarcane-healthy-4','sugarcane-stressed-0']);
const rows=all.filter(r=>!rejected.has(r.tag));
fs.writeFileSync(dir+'mask-exclusions.json',JSON.stringify([...rejected].map(tag=>({tag,reason:'Complex field framing or mask loss prevents identifying preserved focal leaf tissue'})),null,2));
for(const model of ['v2','sig']){
 const heads={before:read(dir+'backup-'+model+'.json').heads.other,...Object.fromEntries(['raw','calibrated','softened'].map(v=>[v,read(dir+model+'-'+v+'.json').heads.other]))};
 report[model]={};
 for(const [species,data] of Object.entries(Object.groupBy(rows,r=>r.species))){
 const pairs=Object.values(Object.groupBy(data,r=>r.tag));
 report[model][species]={};
 for(const [key,h] of Object.entries(heads)){
 const scored=pairs.map(g=>{
 const p=r=>sigmoid(raw(h,read('results/'+model+'/'+r.sha256).emb)),base=p(g.find(r=>r.variant==='original')),changed=g.filter(r=>r.variant!=='original').map(p);
 return {shift:Math.max(...changed.map(v=>Math.abs(v-base))),flip:changed.some(v=>(v>=.5)!==(base>=.5)),high:g[0].label==='stressed'&&changed.some(v=>v>=.8)};
 });
 report[model][species][key]={n:scored.length,meanShift:scored.reduce((s,r)=>s+r.shift,0)/scored.length,flips:scored.filter(r=>r.flip).length,high:scored.filter(r=>r.high).length};
 }
 }
}
fs.writeFileSync(dir+'background-report.json',JSON.stringify(report,null,2));
