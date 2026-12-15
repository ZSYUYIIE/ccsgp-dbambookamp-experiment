import fs from 'node:fs';import sharp from 'sharp';
const read=p=>JSON.parse(fs.readFileSync(p)),dir='results/general/';
const prior=read('results/multi/manifest.json'),incoming=read(dir+'outside.json');
const bits=new Uint8Array(256);for(let i=1;i<256;i++)bits[i]=bits[i>>1]+(i&1);
async function signature(r){
 const cache='results/cal/thumb/'+r.sha256;
 const p=fs.existsSync(cache)?fs.readFileSync(cache):await sharp(r.local).rotate().greyscale().resize(9,8,{fit:'fill'}).raw().toBuffer();
 const d=Buffer.alloc(8);for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(p[y*9+x]>p[y*9+x+1])d[y]|=1<<x;
 return {p,d,sha256:r.sha256,species:r.species};
}
const known=[];
for(const r of prior)known.push(await signature(r));
const selected=[],rejected=[];
for(const r of incoming){
 const a=await signature(r);
 const match=known.find(b=>{
 if(a.sha256===b.sha256)return true;
 let bitsum=0;for(let i=0;i<8;i++)if((bitsum+=bits[a.d[i]^b.d[i]])>6)return false;
 let error=0;for(let i=0;i<72;i++)error+=Math.abs(a.p[i]-b.p[i]);return error<=14*72;
 });
 if(match){rejected.push({sha256:r.sha256,match:match.sha256,species:r.species});continue}
 known.push(a);selected.push(r);
}
fs.writeFileSync(dir+'outside-clean.json',JSON.stringify(selected));fs.writeFileSync(dir+'outside-rejected.json',JSON.stringify(rejected));
console.log('Retained',selected.length,'removed',rejected.length);
console.log(Object.entries(Object.groupBy(selected,r=>r.species)).map(([k,g])=>[k,g.length,g.filter(r=>r.label==='healthy').length]));
