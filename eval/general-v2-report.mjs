import fs from 'node:fs';
const dir='results/general-v2/',read=p=>JSON.parse(fs.readFileSync(p)),r=read(dir+'report.json'),bg=read(dir+'background-report.json'),rows=read(dir+'manifest.json'),fmt=x=>x==null?'—':x.toFixed(3),variants=['before','raw','calibrated','softened'],names={before:'Current',raw:'Expanded',calibrated:'Expanded + calibration',softened:'Expanded + softening'};
let text='# Expanded Other plants study\n\n';
text+='## Coverage\n\n| Role | Crop categories | Photos |\n|---|---:|---:|\n';
for(const role of ['train','calibration','final']){const a=rows.filter(r=>r.role===role);text+='| '+[role,new Set(a.map(r=>r.species)).size,a.length].join(' | ')+' |\n'}
text+='\n## Fresh final species\n\n';
for(const model of ['v2','sig']){
 text+='### '+(model==='v2'?'MobileNetV2':'SigLIP')+'\n\n| Version | Mean AUC | Mean Brier | Healthy below 50% healthy | Damaged ≥50% healthy | Damaged ≥80% healthy | Brier change 95% interval |\n|---|---:|---:|---:|---:|---:|---:|\n';
 const final=r[model].final;
 for(const v of variants){const a=final.macro[v];text+='| '+[names[v],fmt(a.auc),fmt(a.brier),a.miss+'/'+a.healthy,a.falseHealthy+'/'+a.damaged,a.high+'/'+a.damaged,v==='before'?'—':final.intervals[v].map(fmt).join(' to ')].join(' | ')+' |\n'}
 text+='\n| Species | Healthy / damaged | Current Brier | Expanded | Calibrated | Softened | Current / calibrated high healthy errors |\n|---|---:|---:|---:|---:|---:|---:|\n';
 for(const [species,g] of Object.entries(final.bySpecies))text+='| '+[species,g.before.healthy+' / '+g.before.damaged,...variants.map(v=>fmt(g[v].brier)),g.before.high+' / '+g.calibrated.high].join(' | ')+' |\n';
 text+='\n### Background substitutions\n\n| Species | Paired leaves | Mean probability shift, current / expanded / calibrated / softened | Majority flips, current / expanded / calibrated / softened |\n|---|---:|---:|---:|\n';
 for(const [species,g] of Object.entries(bg[model]))text+='| '+[species,g.before.n,variants.map(v=>fmt(g[v].meanShift)).join(' / '),variants.map(v=>g[v].flips).join(' / ')].join(' | ')+' |\n';
 text+='\n### Development checks\n\nThese samples are not the fresh final test. Calibration metrics evaluate the fitting species.\n\n| Set | Current Brier | Expanded | Calibrated | Softened |\n|---|---:|---:|---:|---:|\n';
 for(const role of ['calibration','regression'])text+='| '+[role,...variants.map(v=>fmt(r[model][role].macro[v].brier))].join(' | ')+' |\n';
}
fs.writeFileSync('docs/results/general-expanded.md',text);
