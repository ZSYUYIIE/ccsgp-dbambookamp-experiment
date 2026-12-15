import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/general/',read=p=>JSON.parse(fs.readFileSync(p)),hash=b=>createHash('sha256').update(b).digest('hex');
fs.mkdirSync(dir+'photos',{recursive:true});
const candidates=[];
const parts=new Set(['Apple','Cherry','Corn','Grape','Peach','Potato','Strawberry']);
for(const f of fs.readdirSync('results/public').filter(f=>/^12-.*json$/.test(f))){
 const t=read('results/public/'+f),names=t.features.find(f=>f.name==='label').type.names;
 for(const {row,row_idx} of t.rows){
 const sourceLabel=names[row.label],species=sourceLabel.split('_')[0];
 if(!parts.has(species))continue;
 candidates.push({species:species.toLowerCase(),label:/healthy/i.test(sourceLabel)?'healthy':'stressed',sourceLabel,dataset:'GVJahnavi/PlantVillage_dataset',config:'default',split:'test',row_idx,url:row.image.src});
 }
}
for(const [i,species] of [[0,'cassava'],[2,'bean']]){
 const meta=read(dir+'probe'+i+'.json');
 if(!meta.splits)continue;
 const s=meta.splits.at(-1);
 for(let offset=0,total=1;offset<total;offset+=50){
 const res=await fetch('https://datasets-server.huggingface.co/rows?'+new URLSearchParams({...s,offset,length:50}));
 if(!res.ok){console.log('skip',species,offset,res.status);continue}
 const t=await res.json();if(!t.rows)break;total=t.num_rows_total;
 const feature=t.features.find(f=>f.type.names),names=feature.type.names;
 for(const {row,row_idx} of t.rows){
 const sourceLabel=names[row[feature.name]];
 candidates.push({species,label:/healthy/i.test(sourceLabel)?'healthy':'stressed',sourceLabel,...s,row_idx,url:row.image.src});
 }
 // Bound the collection, independent of model predictions.
 if(offset>=350)break;
 }
}
const picked=Object.values(Object.groupBy(candidates,r=>r.species+'/'+r.label)).flatMap(g=>g.sort((a,b)=>hash('general'+a.row_idx).localeCompare(hash('general'+b.row_idx))).slice(0,35));
const previous=new Set(read('results/multi/manifest.json').map(r=>r.sha256));
const pages=new Map();
let i=0;await Promise.all(Array.from({length:8},async()=>{
 while(i<picked.length){
 const r=picked[i++];let url=r.url;delete r.url;
 const local=dir+'photos/'+r.species+'-'+r.row_idx+'.jpg';
 for(let k=0;k<4;k++)try{
 if(!fs.existsSync(local)){
 if(k===0){
  const pageKey=r.dataset+'/'+r.split+'/'+Math.floor(r.row_idx/100);
  if(!pages.has(pageKey))pages.set(pageKey,(async()=>{
   const res=await fetch('https://datasets-server.huggingface.co/rows?'+new URLSearchParams({dataset:r.dataset,config:r.config,split:r.split,offset:Math.floor(r.row_idx/100)*100,length:100}));
   if(!res.ok)throw Error('metadata '+res.status);return await res.json();
  })());
  const page=await pages.get(pageKey);url=page.rows.find(x=>x.row_idx===r.row_idx).row.image.src;
 }
 const response=await fetch(url,{signal:AbortSignal.timeout(45000)});
 if(!response.ok)throw Error(String(response.status));const b=Buffer.from(await response.arrayBuffer());await sharp(b).metadata();fs.writeFileSync(local,b);
 }
 const sha256=hash(fs.readFileSync(local));if(previous.has(sha256))break;previous.add(sha256);Object.assign(r,{local,sha256,block:r.species+'/'+Math.floor(r.row_idx/10)});break;
 }catch(e){if(k===3)console.log('failed',r.species,r.row_idx,e.message);else await new Promise(r=>setTimeout(r,2000*(k+1)))}
 }
}));
const rows=picked.filter(r=>r.sha256);
fs.writeFileSync(dir+'outside.json',JSON.stringify(rows));
console.log(Object.entries(Object.groupBy(rows,r=>r.species)).map(([k,g])=>[k,g.length,g.filter(r=>r.label==='healthy').length]));
