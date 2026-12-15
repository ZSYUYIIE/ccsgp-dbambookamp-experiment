import fs from 'node:fs';import assert from 'node:assert/strict';import {trainedScores} from '../trained/trained-score.js';import {raw,sigmoid} from './probability-scale.mjs';
const read=p=>JSON.parse(fs.readFileSync(p)),dir='results/multi/';
const app=read('lab/trained-heads.json'),v2=read('results/v2-weights.json');
const newSig={...app.siglip,heads:read(dir+'sig-heads.json')},newV2={...v2,heads:read(dir+'v2-heads.json')};
for(const [key,bundle] of [['sig',newSig],['v2',newV2]]){
 assert.deepEqual(bundle.leaf,key==='sig'?app.siglip.leaf:v2.leaf);
 assert.equal(Object.keys(bundle.heads).length,6);
 for(const p of read(dir+key+'-predictions.json')){
 const emb=read('results/'+key+'/'+p.sha256).emb,h=bundle.heads[p.crop];
 const v=trainedScores(emb,h);assert(Math.abs(v.healthy-p.after)<1e-10&&Math.abs(v.healthy-sigmoid(raw(h,emb)))<1e-10);
 }
 fs.writeFileSync(dir+key+'-candidate.json',JSON.stringify(bundle));
}
fs.copyFileSync(dir+'manifest.json','eval/multi-sample.json');
console.log('Exported both candidates. Prior leaf heads preserved. Scorer matched every saved held-out probability.');
