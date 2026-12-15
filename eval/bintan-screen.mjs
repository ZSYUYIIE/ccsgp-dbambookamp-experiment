import fs from 'node:fs';import sharp from 'sharp';
const dir='results/bintan/',read=p=>JSON.parse(fs.readFileSync(p)),drawn=[...read(dir+'sample.json'),...read(dir+'pineapple-sample.json'),...read(dir+'cassava-extra.json'),...read(dir+'cucumber-healthy.json')],prior=read('results/general-v2/manifest.json');
const unique=[...new Map(drawn.map(r=>[r.sha256,r])).values()];
const incoming=Object.values(Object.groupBy(unique,r=>r.species+'/'+r.label)).flatMap(g=>g.sort((a,b)=>a.sha256.localeCompare(b.sha256)).slice(0,25));
const bits=new Uint8Array(256);for(let i=1;i<256;i++)bits[i]=bits[i>>1]+(i&1);
async function sig(r){
 const cache='results/cal/thumb/'+r.sha256;
 const p=fs.existsSync(cache)?fs.readFileSync(cache):await sharp(r.local).rotate().greyscale().resize(9,8,{fit:'fill'}).raw().toBuffer();
 const d=Buffer.alloc(8);for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(p[y*9+x]>p[y*9+x+1])d[y]|=1<<x;
 return {p,d,sha:r.sha256};
}
const known=[];for(const r of prior)known.push(await sig(r));
const clean=[],excluded=[];
for(const r of incoming){
 const a=await sig(r);
 const match=known.find(b=>{if(a.sha===b.sha)return true;let n=0;for(let i=0;i<8;i++)if((n+=bits[a.d[i]^b.d[i]])>6)return false;let e=0;for(let i=0;i<72;i++)e+=Math.abs(a.p[i]-b.p[i]);return e<14*72;});
 if(match){excluded.push({species:r.species,sha:r.sha256,match:match.sha});continue}
 known.push(a);clean.push(r);
}
fs.writeFileSync(dir+'manifest.json',JSON.stringify(clean));fs.writeFileSync(dir+'excluded.json',JSON.stringify(excluded));
console.log(clean.length,'kept',excluded.length,'similar/exact matches removed');
console.log(Object.entries(Object.groupBy(clean,r=>r.species)).map(([s,g])=>[s,g.length,g.filter(r=>r.label==='healthy').length]));

