import fs from 'node:fs';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p));
const originals=[...read('data/multicrop/manifest.json'),...read('results/orchard.json')];
const publicData=[2,25,0,27,7,12,3,6,19,22,13].flatMap(i=>read('results/public/sample'+i+'.json'));
const all=[...originals,...publicData];
const signatures=new Map();
let i=0;
await Promise.all(Array.from({length:3},async()=>{
 while(i<all.length){
 const r=all[i++],f=r.local||'data/multicrop/'+(r.path||'photos/'+r.file);
 const b=await sharp(f).rotate().resize(16,16,{fit:'fill'}).removeAlpha().toColourspace('srgb').raw().toBuffer();
 signatures.set(r,createHash('sha256').update(b).digest('hex'));
 }
}));
const seen=new Set(originals.map(r=>signatures.get(r)));
const bytes=new Set(originals.map(r=>r.sha256));
const clean=publicData.filter(r=>{
 const h=signatures.get(r);
 if(seen.has(h)||bytes.has(r.sha256)){console.log('duplicate',r.local);return false;}
 seen.add(h);bytes.add(r.sha256);return true;
});
console.log('kept',clean.length);
fs.writeFileSync('results/public-checked.json',JSON.stringify(clean));
