import fs from 'node:fs';
import {auc} from './stats.mjs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p));
const models={vision:'CLIP',sig:'SigLIP',mobile:'V2 original',v2:'V2 pooled',v3:'V3 Large'};
const crops=['coffee','tomato','chili','mango','guava','citrus'];
const data=read('results/public-checked.json').filter(r=>r.role==='external'&&crops.includes(r.species));
const format=n=>n.toFixed(3);
const average=arr=>arr.reduce((a,b)=>a+b,0)/arr.length;
let report='# Five model comparison\n\n';
for(const stage of ['internal','external']){
 report+=stage==='internal'?'## Original held-out tests\n\n':'## Independent public tests\n\n';
 report+='| Encoder | Coffee | Tomato | Chili | Mango | Guava | Citrus | Mean AUC | Mean Brier |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|\n';
 for(const [key,name] of Object.entries(models)){
 const results=read('results/'+stage+'-'+key+'.json');
 const values=crops.map(crop=>(results.crops||results)[crop]);
 const scores=values.map(v=>v.auc);
 report+='| '+[name,...scores.map(format),format(average(scores)),format(average(values.map(v=>v.brier)))].join(' | ')+' |\n';
 }
 report+='\n';
}
report+='## Leaf detection and high healthy scores\n\n| Encoder | Held-out leaf AUC | External leaf AUC | Leaves scored below 50% | Non-leaves scored as leaf ≥50% | Damaged leaves ≥80% healthy |\n|---|---:|---:|---:|---:|---:|\n';
for(const [key,name] of Object.entries(models)){
 const {externalLeaf:m,internalLeaf,crops:stats}=read('results/external-'+key+'.json');
 const p=new Map(read('results/predictions-'+key+'.json').map(r=>[r.sha256,r]));
 const pos=data.filter(r=>r.label==='healthy'),neg=data.filter(r=>r.label==='stressed');
 const score=r=>p.get(r.sha256).healthy;
 for(const crop of crops){
 const match=r=>r.species===crop;
 assert.equal(auc(pos.filter(match).map(score),neg.filter(match).map(score)),stats[crop].auc);
 }
 report+='| '+[name,format(internalLeaf.auc),format(m.auc),m.missed+'/'+m.pos,m.falsePos+'/'+m.neg,neg.filter(r=>score(r)>=.8).length+'/'+neg.length].join(' | ')+' |\n';
}
report+='\n## Independent AUC by source\n\n| Source | Healthy | Damaged | '+Object.values(models).join(' | ')+' |\n|---|---:|---:|---:|---:|---:|---:|---:|\n';
for(const [id,g] of Object.entries(Object.groupBy(data,r=>r.id))){
 const pos=g.filter(r=>r.label==='healthy'),neg=g.filter(r=>r.label==='stressed');
 const scores=Object.keys(models).map(key=>{
 const p=new Map(read('results/predictions-'+key+'.json').map(r=>[r.sha256,r.healthy]));
 return format(auc(pos.map(r=>p.get(r.sha256)),neg.map(r=>p.get(r.sha256))));
 });
 report+='| '+[g[0].dataset,pos.length,neg.length,...scores].join(' | ')+' |\n';
}
fs.writeFileSync('docs/results/round-scores.md',report);
