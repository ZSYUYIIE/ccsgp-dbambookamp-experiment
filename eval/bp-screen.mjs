import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/banana-papaya/',read=p=>JSON.parse(fs.readFileSync(p)),hash=x=>createHash('sha256').update(x).digest('hex');
const ambiguousHealthy=new Set([631,763,785,788,756,779,784,664,787,719,772,801,724,802,770,769,773,653,782,759,780,762,835]);
const prior=[...read('results/general-v2/manifest.json'),...read('results/bintan/manifest.json')],training=['BananaLSD_leaf_disease_classification','banana_disease_classification_tanzania','papaya_leaf_disease_detection'].flatMap(n=>read(dir+n+'-sample.json'));
const agriOrder=new Map(read(dir+'zip-agri-original.json').entries.filter(e=>/Orginal_Dataset\/papaya_main_dataset\/.*\.(jpg|png|jpeg)$/i.test(e.name)).map((e,i)=>[e.name,i]));
const bits=new Uint8Array(256);for(let i=1;i<256;i++)bits[i]=bits[i>>1]+(i&1);
async function sig(r){const cache='results/cal/thumb/'+r.sha256,p=fs.existsSync(cache)?fs.readFileSync(cache):await sharp(r.local).rotate().greyscale().resize(9,8,{fit:'fill'}).raw().toBuffer(),d=Buffer.alloc(8);for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(p[y*9+x]>p[y*9+x+1])d[y]|=1<<x;return {p,d,sha:r.sha256}}
const known=[];for(const r of prior)known.push(await sig(r));const clean=[],excluded=[];
// Final photos take priority over new fitting photos. Neither is allowed to match previous study photos.
for(const r of [...read(dir+'fresh-final.json'),...training]){
 if(r.part==='final'&&r.species==='papaya')r.block='agri-original/'+r.sourceLabel+'/'+Math.floor(agriOrder.get(r.source)/10);
 if(r.dataset==='Project-AgML/papaya_leaf_disease_detection'&&r.label==='healthy'&&ambiguousHealthy.has(r.row_idx)){excluded.push({species:r.species,dataset:r.dataset,sha:r.sha256,reason:'Blinded visual review: ambiguous healthy reference, visible yellow/brown tissue. Source label preserved, image omitted rather than relabelled.'});continue;}
 const a=await sig(r),match=known.find(b=>{if(a.sha===b.sha)return true;let n=0;for(let i=0;i<8;i++)if((n+=bits[a.d[i]^b.d[i]])>6)return false;let e=0;for(let i=0;i<72;i++)e+=Math.abs(a.p[i]-b.p[i]);return e<14*72});
 if(match){excluded.push({species:r.species,dataset:r.dataset,sha:r.sha256,match:match.sha});continue;}known.push(a);clean.push({...r,part:r.part??(parseInt(hash('bp-split'+r.block).slice(0,8),16)%5===0?'validation':'train')});
}
fs.writeFileSync(dir+'manifest.json',JSON.stringify(clean));fs.writeFileSync(dir+'excluded.json',JSON.stringify(excluded));
console.log('Clean',clean.length,'excluded',excluded.length);console.log(Object.entries(Object.groupBy(clean,r=>r.dataset+' '+r.label+' '+r.part)).map(([k,v])=>[k,v.length]));
