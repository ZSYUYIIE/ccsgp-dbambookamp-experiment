// Draw disjoint extra examples from the public collections used for the previous comparison.
// Existing benchmark files and all previously used source IDs are excluded before sampling.
import fs from 'node:fs';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p));
const old=read('eval/round-sample.json');
const dir='results/cal/';
fs.mkdirSync(dir,{recursive:true});
const select=(arr,n)=>arr.sort((a,b)=>hash('cal-v1'+a.ref).localeCompare(hash('cal-v1'+b.ref))).slice(0,n);
const configs=[[25,'coffee',88],[7,'chili',95],[0,'guava',95],[12,'tomato',50],[27,'mango',85]];
const plans=[];
for(const [id,species,n] of configs){
 const prev=old.filter(r=>r.id===id);
 const {dataset,config,split,revision}=prev[0];
 const exclude=new Set(prev.map(r=>r.source??r.row_idx));
 const groups={};
 if(id===27){
 for(let i=0;i<34;i++)for(const f of read('results/kt'+i+'.json').datasetFiles){
 if(!/^original_dataset\/.+\.jpe?g$/i.test(f.name)||exclude.has(f.name))continue;
 const cls=f.name.split('/')[1];
 (groups[cls]??=[]).push({ref:f.name,source:f.name,url:'https://www.kaggle.com/api/v1/datasets/download/'+dataset+'/'+encodeURIComponent(f.name)});
 }
 }else{
 for(const f of fs.readdirSync('results/public').filter(f=>f.startsWith(id+'-')&&f.endsWith('.json'))){
 const t=read('results/public/'+f);
 for(const {row,row_idx} of t.rows){
 if(exclude.has(row_idx)||!row.image.src.includes(revision))continue;
 let cls=t.features.find(a=>a.name==='label')?.type.names[row.label];
 if(id===0&&row.plant_part!=='leaf'||id===12&&!cls.startsWith('Tomato'))continue;
 if(id===7){const labels=[...new Set(row.objects.categories)];if(labels.length!==1)continue;cls=['Healthy','Mites','Virus'][labels[0]]}
 (groups[cls]??=[]).push({row_idx,ref:String(row_idx),url:row.image.src});
 }
 }
 }
 for(const healthy of [true,false]){
 const entries=Object.entries(groups).filter(([k])=>/healthy/i.test(k)===healthy);
 const pool=entries.flatMap(([cls,g])=>select(g,id===27?Math.ceil(n/entries.length):n).map(r=>({...r,cls})));
 for(const {url,ref,cls,...rest} of select(pool,n))plans.push({id,species,dataset,config,split,revision,sourceLabel:cls,label:healthy?'healthy':'stressed',local:dir+id+'-'+hash(ref)+'.jpg',url,...rest});
 }
}
const subset=plans.filter(r=>!process.argv[2]||process.argv[2].split(',').includes(String(r.id)));
let i=0;
await Promise.all(Array.from({length:8},async()=>{
 while(i<subset.length){
 const r=subset[i++];const url=r.url;delete r.url;
 for(let k=0;k<4;k++)try{
 if(!fs.existsSync(r.local)){
 const response=await fetch(url,{signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error(String(response.status));
 const b=Buffer.from(await response.arrayBuffer());await sharp(b).metadata();fs.writeFileSync(r.local,b);
 }
 r.sha256=hash(fs.readFileSync(r.local));break;
 }catch(e){if(k===3)console.log('failed',r.local,e.message);else await new Promise(r=>setTimeout(r,2000*(k+1)))}
 if(i%50===0)console.log(i,subset.length);
 }
}));
for(const id of new Set(subset.map(r=>r.id))){
 const rows=subset.filter(r=>r.id===id&&r.sha256);
 console.log(id,rows.length);
 fs.writeFileSync(dir+'extra'+id+'.json',JSON.stringify(rows));
}
