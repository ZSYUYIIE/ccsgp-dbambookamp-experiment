// Experimental frozen CLIP + one logistic classifier per plant.
// Validation selects regularisation and temperature; test labels never fit either.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadClip } from '../src/clip.js';
import { buildPrompts, scoreImage } from '../src/verdict.js';
import { fitLogistic } from './trained-layer.mjs';
import { auc } from './stats.mjs';
const root = new URL('../', import.meta.url);
const config = JSON.parse(await readFile(new URL('config/prompts.json',root)));
const rows = JSON.parse(await readFile(new URL('data/multicrop/manifest.json',root)));
const out = new URL('results/multicrop/',root);
await mkdir(out,{recursive:true});
const cachePath = new URL('embeddings.json',out);
const cache = existsSync(cachePath) ? JSON.parse(await readFile(cachePath)) : {};
const coffeeCache = JSON.parse(await readFile(new URL('results/cache/emb-Xenova_clip-vit-base-patch32_6b7c523703ae26e39be4b03774966f8571c7f523-q8.json',root)));
const fromB64 = s => { const b=Buffer.from(s,'base64'); return Array.from(new Float32Array(b.buffer,b.byteOffset,b.length/4)); };
const model = await loadClip({ ...config.model, modelId:config.model.id, device:'cpu' });
let computed=0;
for (const [i,r] of rows.entries()) {
  if (!cache[r.sha256]) {
    if(r.species==='coffee' && coffeeCache[r.file]) cache[r.sha256]=fromB64(coffeeCache[r.file].emb);
    else {
      const path=new URL(r.path || 'photos/'+r.file,new URL('data/multicrop/',root));
      try { cache[r.sha256]=Array.from((await model.embedImage(fileURLToPath(path))).emb); computed++; }
      catch(error) { console.warn('Unreadable',r.file,error.message); }
    }
  }
  if(i%100===0) {if(computed)await writeFile(cachePath,JSON.stringify(cache)); console.log('Features',i,'/',rows.length);}
}
await writeFile(cachePath,JSON.stringify(cache));
const hash=s=>createHash('sha256').update(s).digest('hex');
const sigmoid=z=>1/(1+Math.exp(-z));
const logit=(m,x)=>m.b+x.reduce((sum,v,i)=>sum+v*m.w[i],0);
const brier=(p,y)=>p.reduce((s,v,i)=>s+(v-y[i])**2,0)/p.length;
const logloss=(p,y)=>-p.reduce((s,v,i)=>s+y[i]*Math.log(Math.max(1e-7,v))+(1-y[i])*Math.log(Math.max(1e-7,1-v)),0)/p.length;
const counts=rs=>({total:rs.length,healthy:rs.filter(r=>r.label==='healthy').length,damaged:rs.filter(r=>r.label==='stressed').length});
const results=[],heads={};
for(const species of ['coffee','tomato','chili']) {
  const data=rows.filter(r=>r.species===species && cache[r.sha256]);
  // Allocate whole source blocks within each class to reduce neighbouring-photo leakage.
  for(const label of ['healthy','stressed']){
    const subset=data.filter(r=>r.label===label && r.officialSplit!=='test');
    const groups=[...new Set(subset.map(r=>r.group))].sort((a,b)=>hash(species+a).localeCompare(hash(species+b)));
    const splits=new Map(groups.map((g,i)=>[g,species==='tomato' ? (i%5===0?'validation':'train') : (i%5===0?'test':i%5===1?'validation':'train')]));
    for(const r of subset)r.split=splits.get(r.group);
  }
  for(const r of data.filter(r=>r.officialSplit==='test'))r.split='test';
  const sets=Object.fromEntries(['train','validation','test'].map(s=>[s,data.filter(r=>r.split===s)]));
  for(const [name,rs] of Object.entries(sets))if(!rs.some(r=>r.label==='healthy')||!rs.some(r=>r.label==='stressed'))throw Error(species+' '+name+' needs both classes');
  const X=sets.train.map(r=>cache[r.sha256]), y=sets.train.map(r=>+(r.label==='healthy'));
  const vy=sets.validation.map(r=>+(r.label==='healthy'));
  let best;
  for(const lambda of [.01,.1,1]){
    const fit=fitLogistic(X,y,{lambda,maxSteps:250});
    // fitLogistic returns folded weights; bias is named b in this repository.
    for(const temperature of [.5,1,2,4]){
      const p=sets.validation.map(r=>sigmoid(logit(fit,cache[r.sha256])/temperature));
      const loss=logloss(p,vy);
      if(!Number.isFinite(loss))throw Error('Non-finite validation loss: '+JSON.stringify(Object.keys(fit)));
      if(!best||loss<best.loss)best={fit,lambda,temperature,loss};
    }
  }
  const prompts=buildPrompts(config,species);
  const embs=await model.embedTexts(prompts.map(p=>p.text));
  const ps=prompts.map((p,i)=>({...p,emb:embs[i]}));
  const ty=sets.test.map(r=>+(r.label==='healthy'));
  const predictions=sets.test.map(r=>{
    const emb=cache[r.sha256];
    const {groupProbs:g}=scoreImage(emb,ps,{...config.model,groupMethod:config.verdict.groupMethod});
    return {file:r.file,label:r.label,source:r.source,group:r.group,trained:sigmoid(logit(best.fit,emb)/best.temperature),baseline:g.healthy/(g.healthy+g.stressed||1)};
  });
  const metric=key=>{const p=predictions.map(r=>r[key]);return {auc:auc(p.filter((_,i)=>ty[i]===1),p.filter((_,i)=>ty[i]===0)),brier:brier(p,ty),logloss:logloss(p,ty)}};
  results.push({species,counts:Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,counts(v)])),lambda:best.lambda,temperature:best.temperature,baseline:metric('baseline'),trained:metric('trained')});
  heads[species]={w:Array.from(best.fit.w),b:best.fit.b,temperature:best.temperature};
  await writeFile(new URL(species+'-test.json',out),JSON.stringify(predictions,null,2));
  console.log(JSON.stringify(results.at(-1)));
}
await model.dispose();
await writeFile(new URL('candidate.json',out),JSON.stringify({model:config.model,heads}));
await writeFile(new URL('report.json',out),JSON.stringify(results,null,2));
await writeFile(new URL('splits.json',out),JSON.stringify(rows.map(r=>({file:r.file,species:r.species,label:r.label,sha256:r.sha256,group:r.group,split:r.split})),null,2));
const f=v=>v.toFixed(3);
let report='# Experimental classifiers for coffee, tomato and chili\n\nGenerated '+new Date().toISOString()+'. The live app is unchanged.\n\n';
report+='| Plant | Train / validation / test | Baseline AUC | Trained AUC | Baseline Brier | Trained Brier |\n|---|---|---|---|---|---|\n';
for(const r of results)report+='| '+r.species+' | '+Object.values(r.counts).map(c=>c.total).join(' / ')+' | '+f(r.baseline.auc)+' | '+f(r.trained.auc)+' | '+f(r.baseline.brier)+' | '+f(r.trained.brier)+' |\n';
report+='\n| Plant | Test healthy | Test damaged |\n|---|---|---|\n';
for(const r of results)report+='| '+r.species+' | '+r.counts.test.healthy+' | '+r.counts.test.damaged+' |\n';
report+='\nHigher AUC and lower Brier are better. Scores compare healthy against damaged, conditional on a leaf. The not-a-leaf detector is unchanged and is not evaluated here. Baseline is the current CLIP prompt score, renormalised over healthy and damaged.\n\nThe regularisation and temperature were chosen using validation only. Tomato keeps the official PlantDoc test split. Coffee and chili use deterministic blocks within source classes. Exact duplicates are removed, but plant identities and near-duplicate groups are unavailable. This is an exploratory comparison, with residual leakage risk. Public datasets do not establish accuracy on farm photos.\n\nSources and licences are recorded in docs/multicrop-data.md. Candidate weights and detailed predictions remain in gitignored results/multicrop/.\n';
await writeFile(new URL('docs/results/multicrop-classifiers.md',root),report);

