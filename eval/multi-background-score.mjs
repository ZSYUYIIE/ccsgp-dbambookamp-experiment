import fs from 'node:fs';import {raw,sigmoid} from './probability-scale.mjs';
const read=p=>JSON.parse(fs.readFileSync(p)),dir='results/multi/';
const rows=read(dir+'swaps.json');
const report={};
for(const model of ['v2','sig']){
 const old=read('results/heads-'+model+'.json'),next=read(dir+model+'-heads.json');
 const summary={};
 for(const [crop,g] of Object.entries(Object.groupBy(rows,r=>r.species))){
 summary[crop]={};
 for(const [name,heads] of [['before',old],['after',next]]){
 const pairs=Object.values(Object.groupBy(g,r=>r.tag));
 const shifts=pairs.map(a=>{
 const p=r=>sigmoid(raw(heads[crop],read('results/'+model+'/'+r.sha256).emb));
 const original=p(a.find(r=>r.variant==='original')),changed=a.filter(r=>r.variant!=='original').map(p);
 return {shift:Math.max(...changed.map(v=>Math.abs(v-original))),flip:changed.some(v=>(v>=.5)!==(original>=.5)),label:a[0].label,wrongHigh:changed.some(v=>v>=.8)&&a[0].label==='stressed'};
 });
 summary[crop][name]={n:shifts.length,meanShift:shifts.reduce((s,r)=>s+r.shift,0)/shifts.length,flips:shifts.filter(r=>r.flip).length,highDamaged:shifts.filter(r=>r.wrongHigh).length};
 }
 }
 report[model]=summary;
}
fs.writeFileSync(dir+'background-report.json',JSON.stringify(report,null,2));
