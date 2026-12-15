// External public tests only. Detector negatives from separate sets.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
const dir='results/public/';
fs.mkdirSync(dir,{recursive:true});
const hash=x=>createHash('sha256').update(x).digest('hex');
const retry=async (url,json)=>{for(let i=0;i<4;i++)try{
 const r=await fetch(url,{signal:AbortSignal.timeout(35000)});
 if(!r.ok)throw Error(String(r.status));
 return json?await r.json():Buffer.from(await r.arrayBuffer());
}catch(e){if(i===3)throw e;await new Promise(r=>setTimeout(r,1200));}};
async function pool(arr,n,fn){
 let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<arr.length)await fn(arr[i++])}));
}
const jobs=[
 [2,'citrus',953,10],[25,'coffee',1401,14],[0,'guava',3049,31],[7,'chili',1419,15],[12,'tomato',10878,38],
 [3,'citrus',759,8],[6,'food',25250,6],[19,'car',8041,5],[22,'other',10000,4],[13,'beans',128,2],
 // Mango comes from mango-independent.mjs. The 4,000-image mirror overlaps training.
];
const known=new Set([...JSON.parse(fs.readFileSync('results/multicrop/splits.json')),...JSON.parse(fs.readFileSync('results/orchard.json'))].map(r=>r.sha256));
async function run([id,species,total,n]){
 const source=JSON.parse(fs.readFileSync('results/ds'+id+'.json')).splits;
 const {dataset,config,split}=source[id===19||id===0?0:source.length-1];
 if(!total)total=JSON.parse(fs.readFileSync('results/rows'+id+'.json')).num_rows_total;
 const offsets=[...new Set(Array.from({length:n},(_,i)=>Math.floor(i*Math.ceil(total/100)/n)*100))];
 const candidates=[];
 await pool(offsets,4,async offset=>{
 const path=dir+id+'-'+offset+'.json';
 try{
 const t=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):await retry('https://datasets-server.huggingface.co/rows?dataset='+dataset+'&config='+config+'&split='+split+'&offset='+offset+'&length=100',true);
 if(!t.rows)throw Error('rows');
 fs.writeFileSync(path,JSON.stringify(t));
 const names=t.features.find(f=>f.name==='label')?.type.names;
 for(const {row,row_idx} of t.rows){
 let label=names?.[row.label]||'leaf',crop=species;
 if(id===12&&!label.startsWith('Tomato'))continue;
 if(id===0&&row.plant_part!=='leaf')crop='fruit';
 if(id===3&&row.plant_part===0)crop='fruit';
 if(id===7){
 const classes=[...new Set(row.objects.categories)];
 if(classes.length!==1)continue;
 label=['Healthy','Mites','Virus'][classes[0]];
 }
 const neg=['fruit','car','food','other'].includes(crop);
 const role=!neg?'external':id===22||id===3?'external-neg':'detector-neg';
 const src=row.image.src;
 candidates.push({id,dataset,config,split,row_idx,revision:src.split('/--/')[1],species:crop,sourceLabel:label,label:neg?'not_leaf':id===13?'leaf':/healthy/i.test(label)?'healthy':'stressed',role,src});
 }
 }catch(e){console.log('page',id,offset,e.message)}
 });
 const selected=[];
 for(const [label,g] of Object.entries(Object.groupBy(candidates,r=>r.label))){
 const limit=label==='not_leaf'?(id===22?160:id===0||id===3?120:220):id===13?100:50;
 g.sort((a,b)=>hash('fixed'+a.row_idx).localeCompare(hash('fixed'+b.row_idx)));
 selected.push(...g.slice(0,limit));
 }
 console.log(id,'picked',selected.length, Object.entries(Object.groupBy(candidates,r=>r.label)).map(([k,v])=>[k,v.length]));
 await pool(selected,8,async r=>{
 const {src}=r;delete r.src;
 try{
 const local=dir+id+'-'+r.row_idx+'.jpg';
 const b=fs.existsSync(local)?fs.readFileSync(local):await retry(src,false);
 await sharp(b).metadata();
 const sha256=hash(b);
 if(known.has(sha256))return;
 known.add(sha256);fs.writeFileSync(local,b);
 Object.assign(r,{local,sha256});
 }catch(e){console.log('image',id,r.row_idx,e.message)}
 });
 const good=selected.filter(r=>r.sha256);
 fs.writeFileSync(dir+'sample'+id+'.json',JSON.stringify(good));
 console.log(id,'saved',good.length);
}
for(const j of jobs)if(!process.argv[2]||process.argv[2].split(',').includes(String(j[0])))await run(j);
