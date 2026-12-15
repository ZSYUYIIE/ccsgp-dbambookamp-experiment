import {loadSiglip} from '../src/siglip.js';
import {buildPrompts,scoreImage} from '../src/verdict.js';
import fs from 'node:fs';
const c=JSON.parse(fs.readFileSync('six/prompts.json')),m=c.compareModels.siglip;
const s=await loadSiglip({...m,modelId:m.id,device:'cpu',onProgress:p=>{if(p.status==='done')console.log(p.file)}});
const map={};
for(const key in c.species){
 const ps=buildPrompts(c,key);
 const v=await s.embedTexts(ps.map(p=>p.text));
 map[key]=ps.map((p,i)=>({...p,emb:Array.from(v[i])}));
}
fs.writeFileSync('results/sig-prompts.json',JSON.stringify(map));
await s.dispose();
