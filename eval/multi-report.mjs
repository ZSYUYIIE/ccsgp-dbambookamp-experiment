import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p)),dir='results/multi/',rows=read(dir+'manifest.json'),avg=a=>a.reduce((s,x)=>s+x,0)/a.length,fmt=x=>x==null?'—':x.toFixed(3);
const bg=read(dir+'background-report.json');
let s='# Multiple dataset training\n\n';
const csv=['model,crop,held_source,n,prior_exposure,baseline_auc,multi_auc,baseline_brier,multi_brier,baseline_high,multi_high'];
for(const model of ['v2','sig']){
 const r=read(dir+model+'-report.json');
 s+='## '+(model==='v2'?'MobileNetV2':'SigLIP')+'\n\n';
 s+='### Sources excluded from fitting\n\nEach number averages source scores equally. Baseline comparison below excludes sources already seen by the original classifier.\n\n| Crop | Sources tested | Photos | AUC before / after | Brier before / after | Damaged ≥80% healthy before / after |\n|---|---:|---:|---:|---:|---:|\n';
 for(const [crop,g] of Object.entries(r)){
 const eligible=g.sources.filter(z=>!z.priorExposure&&z.before.auc!==null);
 const pair=m=>['before','after'].map(k=>fmt(avg(eligible.map(z=>z[k][m])))).join(' / ');
 const count=k=>eligible.reduce((s,z)=>s+z[k].high,0);
 s+='| '+[crop,eligible.length,eligible.reduce((a,z)=>a+z.before.n,0),pair('auc'),pair('brier'),count('before')+' / '+count('after')].join(' | ')+' |\n';
 for(const z of g.sources)csv.push([model,crop,z.origin,z.before.n,z.priorExposure,z.before.auc,z.after.auc,z.before.brier,z.after.brier,z.before.high,z.after.high].join(','));
 }
 s+='\n### All source exclusions\n\nThe baseline already saw the original training collection when it is the excluded source. Its numbers on those folds are descriptive. The new model excludes that source entirely.\n\n| Crop | Source | N | AUC before / after | Brier before / after |\n|---|---|---:|---:|---:|\n';
 for(const [crop,g] of Object.entries(r))for(const z of g.sources)s+='| '+[crop,z.origin,z.before.n,[z.before.auc,z.after.auc].map(fmt).join(' / '),[z.before.brier,z.after.brier].map(fmt).join(' / ')].join(' | ')+' |\n';
 s+='\n### Models trained across sources, held-out block test\n\n| Crop | N | AUC before / after | Brier original / softened / multi | High healthy score on damaged before / after |\n|---|---:|---:|---:|---:|\n';
 for(const [crop,{regression:z}] of Object.entries(r))s+='| '+[crop,z.before.n,[z.before.auc,z.after.auc].map(fmt).join(' / '),[z.before.brier,z.soft.brier,z.after.brier].map(fmt).join(' / '),z.before.high+' / '+z.after.high].join(' | ')+' |\n';
 s+='\n### Changing the background\n\n| Crop | Paired photos | Mean maximum probability shift before / after | Majority label changes before / after |\n|---|---:|---:|---:|\n';
 for(const [crop,z] of Object.entries(bg[model]))s+='| '+[crop,z.before.n,[z.before.meanShift,z.after.meanShift].map(fmt).join(' / '),z.before.flips+' / '+z.after.flips].join(' | ')+' |\n';
}
fs.writeFileSync('docs/results/multi-source.md',s);
fs.writeFileSync('docs/results/multi-source.csv',csv.join('\n')+'\n');
