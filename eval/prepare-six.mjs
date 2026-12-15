import fs from 'node:fs';
import {loadClip} from '../src/clip.js';
import {buildPrompts,scoreImage} from '../src/verdict.js';
const read=p=>JSON.parse(fs.readFileSync(p));
const config=read('config/prompts.json');
const model=await loadClip({...config.model,modelId:config.model.id,device:'cpu'});
const vectors={};
for(const [name,labelId] of Object.entries({mango:'Mangga',guava:'Jambu biji',citrus:'Jeruk'})){
 config.species[name]={...config.species.coffee,labelId,leafName:name+' leaf',stressed:config.species.coffee.stressed.map(t=>t.replace('orange powdery rust','dark lesions'))};
}
fs.mkdirSync('six',{recursive:true});
fs.writeFileSync('six/prompts.json',JSON.stringify(config));
const cache=read('results/multicrop/embeddings.json');
for(const species of Object.keys(config.species)){
 const ps=buildPrompts(config,species);
 const v=await model.embedTexts(ps.map(p=>p.text));
 vectors[species]=ps.map((p,i)=>({...p,emb:Array.from(v[i])}));
}
fs.writeFileSync('six/vectors.json',JSON.stringify(vectors));
const frozen=read('six/vectors.json');
let max=0;
for(const species of ['coffee','tomato','chili']){
 const ps=buildPrompts(config,species);
 const v=await model.embedTexts(ps.map(p=>p.text));
 const live=ps.map((p,i)=>({...p,emb:v[i]}));
 for(const r of read('results/multicrop/splits.json').filter(r=>r.species===species&&r.split==='test')){
  const score=p=>scoreImage(cache[r.sha256],p,{...config.model,groupMethod:config.verdict.groupMethod}).groupProbs;
  const a=score(live),b=score(frozen[species]);
  for(const key of Object.keys(a))max=Math.max(max,Math.abs(a[key]-b[key]));
 }
}
console.log('Max prompt score delta',max);
await model.dispose();
if(!(max<1e-6))throw Error('Prompt regression');
