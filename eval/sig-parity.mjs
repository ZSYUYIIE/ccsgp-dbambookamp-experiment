import fs from 'node:fs';
import {loadSiglip} from '../src/siglip.js';
import {buildPrompts,scoreImage} from '../src/verdict.js';
import {trainedScores} from '../trained/trained-score.js';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p));
const c=read('six/prompts.json'),m=c.compareModels.siglip;
const s=await loadSiglip({...m,modelId:m.id,device:'cpu'});
const saved=read('results/sig-prompts.json');
const rows=[...read('data/multicrop/manifest.json'),...read('results/orchard.json')];
const all=new Set([...read('results/multicrop/splits.json'),...read('results/orchard.json')].filter(r=>r.split==='test').map(r=>r.sha256));
let max=0,count=0;const deltas={};
for(const crop in c.species){
 const ps=buildPrompts(c,crop),v=await s.embedTexts(ps.map(p=>p.text));
 const live=ps.map((p,i)=>({...p,emb:v[i]}));
 const sample=rows.filter(r=>r.species===crop&&all.has(r.sha256)&&fs.existsSync('results/sig/'+r.sha256));
 for(const r of sample){
 const {emb}=read('results/sig/'+r.sha256);
 const score=p=>scoreImage(emb,p,{...m,groupMethod:c.verdict.groupMethod}).groupProbs;
 const a=score(live),b=score(saved[crop]);
 max=Math.max(max,...Object.keys(a).map(k=>Math.abs(a[k]-b[k])));count++;
 }
 const r=sample[0];
 if(r){
 const orig=(await s.embedImage('data/multicrop/'+(r.path||'photos/'+r.file))).emb;
 const now=read('results/sig/'+r.sha256).emb;
 deltas[crop]=Math.max(...orig.map((x,i)=>Math.abs(x-now[i])));
 }
}
await s.dispose();
console.log({count,max,deltas});
assert(count===1138&&max<1e-6&&Object.values(deltas).every(v=>v<1e-4));
