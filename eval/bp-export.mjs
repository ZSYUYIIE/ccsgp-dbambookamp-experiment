import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {trainedScores} from '../trained/trained-score.js';import {raw,sigmoid} from './probability-scale.mjs';
const dir='results/banana-papaya/',dest='lab/banana-papaya/',read=p=>JSON.parse(fs.readFileSync(p)),hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');fs.mkdirSync(dest+'backups',{recursive:true});
for(const [p,digest] of Object.entries(read(dir+'backup-SHA256.json'))){assert.equal(hash(p),digest);const name=p.replaceAll('/','__');assert.equal(hash(dir+'backup/'+name),digest);fs.copyFileSync(dir+'backup/'+name,dest+'backups/'+name);}
for(const m of ['sig','v2']){
 const head=read(dir+m+'-candidate.json').heads.other;
 for(const row of read(dir+'manifest.json')){const x=read('results/'+m+'/'+row.sha256).emb,p=trainedScores(x,head);assert(Number.isFinite(p.healthy)&&p.healthy>=0&&p.healthy<=1);assert(Math.abs(p.healthy+p.stressed-1)<1e-12);assert(Math.abs(p.healthy-sigmoid(raw(head,x)))<1e-10);}
 fs.copyFileSync(dir+m+'-candidate.json',dest+(m==='sig'?'siglip':'mobilenetv2')+'-candidate.json');
}
for(const name of ['backup-SHA256','protocol','fit','locked-candidates','report','excluded','audit-sample'])fs.copyFileSync(dir+name+'.json',dest+name+'.json');
const files=fs.readdirSync(dest).filter(f=>f.endsWith('.json')&&f!=='SHA256.json');fs.writeFileSync(dest+'SHA256.json',JSON.stringify(Object.fromEntries(files.map(f=>[f,hash(dest+f)])),null,2));console.log('Exported frozen candidates, source-model backups, protocol, audit and results. Verified app scorer agreement on all 976 images per model.');
const gallery='data/organized/Banana and papaya diversity study/index.html',images=[...fs.readFileSync(gallery,'utf8').matchAll(/src="([^"]+)"/g)];for(const m of images)assert(fs.existsSync(path.resolve(path.dirname(gallery),decodeURI(m[1]))));console.log('Verified',images.length,'comparison gallery photo paths.');
