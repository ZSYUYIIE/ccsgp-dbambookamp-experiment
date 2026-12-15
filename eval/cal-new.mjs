// New source challenge. No source here is used to fit the crop classifiers.
import fs from 'node:fs';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const dir='results/cal/';
const sets=[
 ['Project-AgML/orange_leaf_HLB_classification',324,'citrus',0],
 ['InriaXagriscienceFM/ad_greenhouse_tomato_leaf_diseas_classification',502,'tomato',3],
 ['Project-AgML/tuta_absoluta_tomato_leaf_classification',326,'tomato',6]];
const fetchData=async(url,json)=>{
 for(let k=0;k<5;k++)try{
 const res=await fetch(url,{signal:AbortSignal.timeout(60000)});
 if(!res.ok)throw Error(String(res.status));
 if(json)return await res.json();
 const b=Buffer.from(await res.arrayBuffer());await sharp(b).metadata();return b;
 }catch(e){if(k===4||e.message==='422')throw e;await new Promise(r=>setTimeout(r,2000*(k+1)))}
};
fs.mkdirSync(dir,{recursive:true});
await Promise.all(sets.map(async ([dataset,count,species,num])=>{
 const id=100+num,config='default',split='train';
 let pool=[];
 const step=15;
 for(let offset=0;offset<count;offset+=step){
 try{
 const page=await fetchData('https://datasets-server.huggingface.co/rows?dataset='+dataset+'&config=default&split=train&length='+step+'&offset='+offset,true);
 const cls=page.features.find(f=>f.name==='label').type.names;
 for(const {row_idx,row} of page.rows){
 const sourceLabel=cls[row.label],label=/healthy/i.test(sourceLabel)?'healthy':'stressed';
 const url=row.image.src;
 pool.push({id,dataset,species,config,split,row_idx,sourceLabel,label,farm:row.farm,revision:url.split('/--/')[1],url,local:dir+id+'-'+row_idx+'.jpg'});
 }
 }catch(e){console.log('skip',id,offset,e.message)}
 }
 const subset=Object.values(Object.groupBy(pool,r=>r.label)).flatMap(a=>a.sort((a,b)=>hash('unseen'+a.row_idx).localeCompare(hash('unseen'+b.row_idx))).slice(0,num===0?75:50));
 console.log(id,subset.length);
 let i=0;await Promise.all(Array.from({length:7},async()=>{
 while(i<subset.length){
 const r=subset[i++],url=r.url;delete r.url;
 try{
 if(!fs.existsSync(r.local))fs.writeFileSync(r.local,await fetchData(url,false));
 r.sha256=hash(fs.readFileSync(r.local));
 }catch(e){console.log('image',id,r.row_idx,e.message)}
 }
 }));
 fs.writeFileSync(dir+'extra'+id+'.json',JSON.stringify(subset.filter(r=>r.sha256)));
}));
