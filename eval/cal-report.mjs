import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p));
const soften=process.argv.includes('--soften');
const report=read(soften?'results/cal/soft/report.json':'results/cal/report.json'),rows=read('results/cal/split.json');
const format=x=>x.toFixed(3);
const range=g=>g.ci.map(format).join(' to ');
const stages={fresh:'New test photos',outside:'Previous outside benchmark',internal:'Original held-out tests'};
const models={sig:'SigLIP',v2:'MobileNetV2 pooled'};
const csv=['encoder,test,crop,version,healthy,damaged,AUROC,Brier,log_loss,ECE10,mean_probability_minus_rate,healthy_below_half,damaged_at_least_half,healthy_at_most_20pct,damaged_at_least_80pct'];
let s=soften?'# Exploratory softening only\n\nThis follow-up was motivated by errors observed on the test sets. It needs a new independent test before use.\n\n':'# Probability calibration results\n\n';
s+='Each pair shows the existing score followed by the calibrated score on the same photos. Lower Brier scores and log losses are better. Intervals show the change in Brier score. A negative change favours calibration.\n\n';
s+='| Crop | New fit photos | New test photos | Healthy in new test | Damaged in new test |\n|---|---:|---:|---:|---:|\n';
for(const [species,data] of Object.entries(Object.groupBy(rows,r=>r.species))){
 const fresh=data.filter(r=>r.part==='fresh');
 s+='| '+[species,data.length-fresh.length,fresh.length,fresh.filter(r=>r.label==='healthy').length,fresh.filter(r=>r.label==='stressed').length].join(' | ')+' |\n';
}
for(const [m,name] of Object.entries(models)){
 s+='\n## '+name+'\n\n';
 const summary=(g,k)=>format(g.before[k])+' → '+format(g.after[k]);
 const count=(g,k)=>g.before[k]+' → '+g.after[k];
 s+='| Test | Brier | Change 95% interval | Log loss | Calibration error |\n|---|---:|---:|---:|---:|\n';
 for(const [stage,title] of Object.entries(stages)){
 const g=report[m][stage];
 s+='| '+[title,summary(g,'brier'),range(g),summary(g,'logloss'),summary(g,'ece')].join(' | ')+' |\n';
 }
 for(const [stage,title] of Object.entries(stages)){
 const g=report[m][stage];
 s+='\n### '+title+'\n\n';
 s+='| Crop | Brier | Change 95% interval | Healthy scored below 50% | Damaged scored ≥50% healthy | Damaged scored ≥80% healthy |\n|---|---:|---:|---:|---:|---:|\n';
 for(const [species,v] of Object.entries({...g.byCrop,Overall:g})){
 s+='| '+[species,summary(v,'brier'),range(v),count(v,'miss')+' / '+v.before.healthy,count(v,'falseHealthy')+' / '+v.before.damaged,count(v,'high')+' / '+v.before.damaged].join(' | ')+' |\n';
 if(species!=='Overall')for(const version of ['before','after']){
 const r=v[version];csv.push([m,stage,species,version,r.healthy,r.damaged,r.auc,r.brier,r.logloss,r.ece,r.bias,r.miss,r.falseHealthy,r.low,r.high].join(','));
 }
 }
 s+='\nReweighting this test to 20% healthy gives Brier '+summary(g,'brier20')+'. At 80% healthy it gives '+summary(g,'brier80')+'.\n';
 }
 s+='\n### Tomato transfer to new collections\n\n| Source | Photos | Brier | Damaged scored ≥80% healthy |\n|---|---:|---:|---:|\n';
 for(const [key,v] of Object.entries({'AD greenhouse':report[m].fresh.sources[103],'Nigeria field':report[m].fresh.sources[106],...report[m].fresh.farms}))s+='| '+[key,v.before.n,summary(v,'brier'),count(v,'high')+' / '+v.before.damaged].join(' | ')+' |\n';
 s+='\n### Citrus transfer to existing outside collections\n\n| Source | Photos | Brier | Damaged scored ≥80% healthy |\n|---|---:|---:|---:|\n';
 for(const [key,v] of Object.entries({'CitrusUAT':report[m].outside.sources[2],'Citrus fruit and leaf':report[m].outside.sources[3]}))s+='| '+[key,v.before.n,summary(v,'brier'),count(v,'high')+' / '+v.before.damaged].join(' | ')+' |\n';
}
const base='docs/results/calibration'+(soften?'-soft':'');
fs.writeFileSync(base+'.md',s);
fs.writeFileSync(base+'.csv',csv.join('\n')+'\n');
