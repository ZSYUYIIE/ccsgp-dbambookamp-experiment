import fs from 'node:fs';import assert from 'node:assert/strict';import {trainedScores} from '../trained/trained-score.js';import {auc} from './stats.mjs';
const dir='results/bintan/',read=p=>JSON.parse(fs.readFileSync(p)),rows=read(dir+'manifest.json'),mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function metric(g,key){
 const a=g.filter(r=>r.label==='healthy'),b=g.filter(r=>r.label==='stressed');
 return {n:g.length,healthy:a.length,damaged:b.length,auc:a.length&&b.length?auc(a.map(r=>r[key]),b.map(r=>r[key])):null,
 brier:mean(g.map(r=>(r[key]-(r.label==='healthy'?1:0))**2)),miss:a.filter(r=>r[key]<.5).length,falseHealthy:b.filter(r=>r[key]>=.5).length,high:b.filter(r=>r[key]>=.8).length};
}
const report={},predictions={};
for(const model of ['v2','sig']){
 const now=read('results/general-v2/backup-'+model+'.json'),raw=read('results/general-v2/'+model+'-raw.json'),soft=read('results/general-v2/'+model+'-softened.json');
 const data=rows.map(r=>{
 const x=read('results/'+model+'/'+r.sha256).emb,p=(b,plant='other')=>trainedScores(x,b.heads[plant]).healthy;
 const out={...r,current:p(now),expanded:p(raw),softened:p(soft),not_leaf:1-trainedScores(x,now.leaf).healthy};
 if(now.heads[r.species])out.crop=p(now,r.species);
 return out;
 });
 predictions[model]=data;
 report[model]=Object.fromEntries(Object.entries(Object.groupBy(data,r=>r.species)).map(([s,g])=>[s,Object.fromEntries(['current','expanded','softened',...(g[0].crop!==undefined?['crop']:[])].map(k=>[k,metric(g,k)]))]));
}
fs.writeFileSync(dir+'report.json',JSON.stringify(report,null,2));fs.writeFileSync(dir+'predictions.json',JSON.stringify(predictions));
let text='# Public photo test of crops recorded in Bintan\n\n[Methods, sources and limitations](bintan-crops-method.md) · [Published app browser evidence](bintan-browser.json)\n\nThese are new public dataset photos of crops grown in Bintan. They were taken elsewhere. This is a relevance test and does not establish Bintan farm accuracy. No classifier was fitted or changed for this test. Lower Brier is better. Counts use a diagnostic 50% healthy cutoff, with high-healthy errors counted at 80%. Classifier results include images rejected by browser quality gates; the separate live app check returned 14 probability cards and two low-resolution retakes from 16 uploads.\n\n';
for(const model of ['sig','v2']){
 text+='## '+(model==='sig'?'SigLIP':'MobileNetV2')+'\n\n| Crop | Healthy / damaged | Current Other Brier | Expanded | Expanded softened | Current / expanded softened high healthy errors |\n|---|---:|---:|---:|---:|---:|\n';
 for(const [species,g] of Object.entries(report[model]))text+='| '+[species,g.current.healthy+' / '+g.current.damaged,g.current.brier.toFixed(3),g.expanded.brier.toFixed(3),g.softened.brier.toFixed(3),g.current.high+' / '+g.softened.high].join(' | ')+' |\n';
 text+='\n| Crop | Current Other healthy misses | Expanded softened healthy misses | Current Other damaged ≥50% healthy | Expanded softened damaged ≥50% healthy |\n|---|---:|---:|---:|---:|\n';
 for(const [species,g] of Object.entries(report[model]))text+='| '+[species,g.current.miss+'/'+g.current.healthy,g.softened.miss+'/'+g.current.healthy,g.current.falseHealthy+'/'+g.current.damaged,g.softened.falseHealthy+'/'+g.current.damaged].join(' | ')+' |\n';
 text+='\n### Named crop checks in the app\n\n| Crop | Current named crop Brier | Current Other Brier | Named / Other high healthy errors |\n|---|---:|---:|---:|\n';
 for(const [species,g] of Object.entries(report[model]).filter(([,g])=>g.crop))text+='| '+[species,g.crop.brier.toFixed(3),g.current.brier.toFixed(3),g.crop.high+' / '+g.current.high].join(' | ')+' |\n';
}
fs.writeFileSync('docs/results/bintan-crops.md',text);
const csv=['model,plant,label,source,sha256,current_other,expanded_other,expanded_softened,named_crop,not_leaf'];
for(const [model,g] of Object.entries(predictions))for(const r of g)csv.push([model,r.species,r.label,r.dataset,r.sha256,r.current,r.expanded,r.softened,r.crop??'',r.not_leaf].join(','));
fs.writeFileSync('docs/results/bintan-crops.csv',csv.join('\n')+'\n');
