// No scores or embeddings are used to decide which photos to keep.
import fs from 'node:fs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p));
const hash=x=>createHash('sha256').update(x).digest('hex');
const dir='results/cal/';
fs.mkdirSync(dir+'thumb',{recursive:true});
const previous=[...read('data/multicrop/manifest.json'),...read('results/orchard.json'),...read('eval/round-sample.json')];
const bits=new Uint8Array(256);
for(let i=1;i<256;i++)bits[i]=bits[i>>1]+(i&1);
async function prep(rows){
 let i=0;
 await Promise.all(Array.from({length:3},async()=>{
 while(i<rows.length){
 const r=rows[i++],path=r.local||'data/multicrop/'+(r.path||'photos/'+r.file);
 const dest=dir+'thumb/'+r.sha256;
 if(!fs.existsSync(dest)){
 assert.equal(hash(fs.readFileSync(path)),r.sha256);
 const t=await sharp(path).rotate().removeAlpha().greyscale().resize(9,8,{fit:'fill'}).raw().toBuffer();
 assert.equal(t.length,72);fs.writeFileSync(dest,t);
 }
 }
 }));
}
function signature(r,flip=false){
 const pixels=fs.readFileSync(dir+'thumb/'+r.sha256),d=new Uint8Array(8);
 if(flip)for(let y=0;y<8;y++)pixels.subarray(y*9,y*9+9).reverse();
 for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(pixels[y*9+x]>pixels[y*9+x+1])d[y]|=1<<x;
 return {d,pixels,sha:r.sha256};
}
function close(a,b){
 if(a.sha===b.sha)return true;
 let n=0;
 for(let i=0;i<8;i++)if((n+=bits[a.d[i]^b.d[i]])>6)return false;
 let err=0;
 for(let i=0;i<72;i++)err+=Math.abs(a.pixels[i]-b.pixels[i]);
 return err<=14*72;
}
await prep(previous);
if(process.argv.includes('--warm'))process.exit(0);
const tags=[25,7,0,12,27,100,103,106];
const confirm=process.argv.includes('--confirm');
const drawn=tags.flatMap(i=>read(dir+'extra'+i+'.json'));
if(confirm){previous.push(...drawn);await prep(drawn)}
const candidates=confirm?[0,7,27,100,103,105,106].flatMap(i=>read(dir+'hold'+i+'.json')):drawn;
await prep(candidates);
const known=previous.map(r=>signature(r));
const rejected=[],accepted=[];
for(const r of candidates.sort((a,b)=>a.sha256.localeCompare(b.sha256))){
 const a=signature(r),b=signature(r,true);
 const match=known.find(v=>close(a,v)||close(b,v));
 if(match){rejected.push({sha:r.sha256,match:match.sha,id:r.id});continue}
 known.push(a);accepted.push(r);
}
for(const [id,g] of Object.entries(Object.groupBy(accepted,r=>r.id))){
 for(const r of g){
 const number=r.row_idx??Number(r.source.match(/(\d+)\.[^.]+$/)[1]);
 r.block=[id,r.source? r.sourceLabel:'',Math.floor(number/10)].join('/');
 }
 if(confirm){for(const r of g)r.part='confirm';continue;}
 // Tomato uses only PlantVillage for calibration, both new tomato datasets for testing.
 if([103,106,12].includes(+id)){
 for(const r of g)r.part=+id===12?'fit':'fresh';
 }else{
 const blocks=Object.keys(Object.groupBy(g,r=>r.block)).sort((a,b)=>hash('blocked-v1'+a).localeCompare(hash('blocked-v1'+b)));
 // Choose the closest to a 55/45 split by class from fixed block orders without reading predictions.
 let best={cost:Infinity};
 for(let j=0;j<100;j++){
 const order=blocks.map(b=>[b,hash('seed'+j+'|'+b)]).sort((a,b)=>a[1].localeCompare(b[1]));
 const fit=new Set(order.slice(0,Math.round(.55*blocks.length)).map(x=>x[0]));
 const cost=['healthy','stressed'].reduce((s,k)=>{const a=g.filter(r=>r.label===k);return s+Math.abs(a.filter(r=>fit.has(r.block)).length/a.length-.55)},0);
 if(cost<best.cost)best={fit,cost};
 }
 for(const r of g)r.part=best.fit.has(r.block)?'fit':'fresh';
 }
 console.log(id,Object.entries(Object.groupBy(g,r=>r.part+'-'+r.label)).map(([k,v])=>k+':'+v.length).join(' '));
}
for(const g of Object.values(Object.groupBy(accepted,r=>r.block)))assert.equal(new Set(g.map(r=>r.part)).size,1);
for(const g of Object.values(Object.groupBy(accepted,r=>r.species)))for(const p of confirm?['confirm']:['fit','fresh'])assert.equal(new Set(g.filter(r=>r.part===p).map(r=>r.label)).size,2);
console.log('Kept',accepted.length,'removed',rejected.length);
fs.writeFileSync(dir+(confirm?'confirm-excluded':'excluded')+'.json',JSON.stringify(rejected));
fs.writeFileSync(dir+(confirm?'confirm':'split')+'.json',JSON.stringify(accepted));
