import fs from 'node:fs';import assert from 'node:assert/strict';import {raw,sigmoid} from './probability-scale.mjs';import {auc,mulberry32} from './stats.mjs';import {trainedScores} from '../trained/trained-score.js';
const read=p=>JSON.parse(fs.readFileSync(p)),dir='results/general/',mean=a=>a.reduce((s,x)=>s+x,0)/a.length,format=n=>n==null?'—':n.toFixed(3);
const rows=read(dir+'outside-clean.json'),six=new Set(read('results/multi/manifest.json').map(r=>r.species));
assert(rows.every(r=>!six.has(r.species)));assert.equal(new Set(rows.map(r=>r.sha256)).size,rows.length);
const summary={},csv=['model,plant,source,label,sha256,healthy_score,not_leaf_score'],predictions={};
function metrics(g){
 const pos=g.filter(r=>r.y),neg=g.filter(r=>!r.y);
 return {n:g.length,healthy:pos.length,damaged:neg.length,auc:auc(pos.map(r=>r.p),neg.map(r=>r.p)),brier:mean(g.map(r=>(r.p-r.y)**2)),
 falseHealthy:neg.filter(r=>r.p>=.5).length,high:neg.filter(r=>r.p>=.8).length,miss:pos.filter(r=>r.p<.5).length,leafRejected:g.filter(r=>r.leaf<.5).length};
}
function macro(by){
 const g=Object.values(by);return {auc:mean(g.map(r=>r.auc)),brier:mean(g.map(r=>r.brier)),n:g.reduce((s,r)=>s+r.n,0),healthy:g.reduce((s,r)=>s+r.healthy,0),damaged:g.reduce((s,r)=>s+r.damaged,0),high:g.reduce((s,r)=>s+r.high,0),miss:g.reduce((s,r)=>s+r.miss,0),falseHealthy:g.reduce((s,r)=>s+r.falseHealthy,0),leafRejected:g.reduce((s,r)=>s+r.leafRejected,0)};
}
for(const model of ['v2','sig']){
 const bundle=read(dir+model+'-candidate.json'),baseline=read('mobile-test/trained-heads.json')[model==='v2'?'mobile':'siglip'];
 for(const crop of six)assert.deepEqual(bundle.heads[crop],baseline.heads[crop]);
 assert.deepEqual(bundle.leaf,baseline.leaf);
 const results=rows.map(r=>{
 const x=read('results/'+model+'/'+r.sha256).emb;
 const p=trainedScores(x,bundle.heads.other).healthy,leaf=trainedScores(x,bundle.leaf).healthy;
 assert(Math.abs(p-sigmoid(raw(bundle.heads.other,x)))<1e-10);
 csv.push([model,r.species,r.dataset,r.label,r.sha256,p,1-leaf].join(','));
 return {...r,y:+(r.label==='healthy'),p,leaf};
 });
 predictions[model]=results;
 const bySpecies=Object.fromEntries(Object.entries(Object.groupBy(results,r=>r.species)).map(([k,g])=>[k,metrics(g)]));
 summary[model]={bySpecies,macro:macro(bySpecies)};
}
const random=mulberry32(1049),diff=[];
const vg=Object.groupBy(predictions.v2,r=>r.species),sg=new Map(predictions.sig.map(r=>[r.sha256,r]));
// Paired blocks within species. Interval describes this set, not new farms.
for(let b=0;b<2000;b++){
 const values=[];
 for(const group of Object.values(vg)){
 const blocks=Object.values(Object.groupBy(group,r=>r.block)),sample=blocks.flatMap(()=>blocks[Math.floor(random()*blocks.length)]);
 values.push(mean(sample.map(r=>(sg.get(r.sha256).p-r.y)**2-(r.p-r.y)**2)));
 }
 diff.push(mean(values));
}
diff.sort((a,b)=>a-b);
summary.sigMinusV2Brier95=[diff[50],diff[1949]];
fs.writeFileSync(dir+'outside-report.json',JSON.stringify(summary,null,2));fs.writeFileSync(dir+'outside-predictions.json',JSON.stringify(predictions));fs.writeFileSync('docs/results/general-other-plants.csv',csv.join('\n')+'\n');
let s='# Other plants general classifiers\n\n';
s+='## New species excluded from condition training\n\n| Plant | Healthy / damaged | MobileNetV2 AUC | SigLIP AUC | MobileNetV2 Brier | SigLIP Brier | Damaged ≥80% healthy V2 / SigLIP |\n|---|---:|---:|---:|---:|---:|---:|\n';
for(const plant of Object.keys(summary.v2.bySpecies)){
 const a=summary.v2.bySpecies[plant],b=summary.sig.bySpecies[plant];
 s+='| '+[plant,a.healthy+' / '+a.damaged,format(a.auc),format(b.auc),format(a.brier),format(b.brier),a.high+' / '+b.high].join(' | ')+' |\n';
}
const a=summary.v2.macro,b=summary.sig.macro;
s+='| Equal plant average | '+a.healthy+' / '+a.damaged+' | '+[a.auc,b.auc,a.brier,b.brier].map(format).join(' | ')+' | '+a.high+' / '+b.high+' |\n';
s+='\nBrier for an always-50% reference is 0.250. Lower is better. Its AUC is 0.500. Macro values weight plants equally. The paired block bootstrap 95% range for SigLIP minus MobileNetV2 Brier is '+summary.sigMinusV2Brier95.map(format).join(' to ')+'.\n\n';
s+='| Model | Healthy leaves below 50% healthy | Damaged leaves ≥50% healthy | Leaf detector below 50% leaf |\n|---|---:|---:|---:|\n';
for(const model of ['v2','sig']){const m=summary[model].macro;s+='| '+[model,m.miss+'/'+m.healthy,m.falseHealthy+'/'+m.damaged,m.leafRejected+'/'+m.n].join(' | ')+' |\n'}
const train=read(dir+'training-report.json');
for(const model of ['v2','sig']){
 s+='\n## '+(model==='v2'?'MobileNetV2':'SigLIP')+' on existing crops\n\n### Entire crop excluded\n\nThe general classifier fits five crops. The crop-specific reference has previously trained on the sixth crop, so it has a knowledge advantage.\n\n| Crop | N | General AUC | Current crop AUC | General Brier | Current crop Brier | General / current damaged ≥80% healthy |\n|---|---:|---:|---:|---:|---:|---:|\n';
 for(const [crop,g] of Object.entries(train[model].speciesExclusion))s+='| '+[crop,g.general.n,format(g.general.auc),format(g.crop.auc),format(g.general.brier),format(g.crop.brier),g.general.high+' / '+g.crop.high].join(' | ')+' |\n';
 s+='\n### Reserved blocks within the six training crops\n\n| Crop | N | General AUC | Current crop AUC | General Brier | Current crop Brier | General / current damaged ≥80% healthy |\n|---|---:|---:|---:|---:|---:|---:|\n';
 for(const [crop,g] of Object.entries(train[model].heldBlocks))s+='| '+[crop,g.general.n,format(g.general.auc),format(g.crop.auc),format(g.general.brier),format(g.crop.brier),g.general.high+' / '+g.crop.high].join(' | ')+' |\n';
}
fs.writeFileSync('docs/results/general-other-plants.md',s);
console.log(summary);
