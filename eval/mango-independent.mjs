import fs from 'node:fs';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const dataset='pankajsthakre/mangoleafds2025';
const root='https://www.kaggle.com/api/v1/datasets/';
async function get(url,parse){
 for(let i=0;i<5;i++)try{
 const r=await fetch(url,{signal:AbortSignal.timeout(50000)});
 if(!r.ok)throw Error(String(r.status));
 return await parse(r);
 }catch(e){if(i===4)throw e;await new Promise(r=>setTimeout(r,1500))}
}
const list=[];
let token='';
for(let i=0;i<80;i++){
 const p='results/kt'+i+'.json';
 if(!fs.existsSync(p)){
 const t=await get(root+'list/'+dataset+'?pageSize=1000'+(token?'&pageToken='+encodeURIComponent(token):''),r=>r.json());
 fs.writeFileSync(p,JSON.stringify(t));
 }
 const t=JSON.parse(fs.readFileSync(p));
 list.push(...t.datasetFiles.map(f=>f.name));
 console.log(i,list.at(-1));
 if(!t.nextPageToken)break;
 if(token===t.nextPageToken)throw Error('Loop');
 token=t.nextPageToken;
}
const files=list.filter(s=>/^original_dataset\/.+\.jpe?g$/i.test(s));
const groups=Object.groupBy(files,s=>s.split('/')[1]);
console.log(Object.keys(groups));
const rows=[];
const picks=[];
for(const [group,arr] of Object.entries(groups)){
 const healthy=/healthy/i.test(group);
 arr.sort((a,b)=>hash(a).localeCompare(hash(b)));
 for(const source of arr.slice(0,healthy?45:9))picks.push({id:27,dataset,source,sourceLabel:group,species:'mango',label:healthy?'healthy':'stressed',role:'external'});
}
let index=0;
await Promise.all(Array.from({length:6},async()=>{
 while(index<picks.length){
 const r=picks[index++],local='results/public/mango-'+hash(r.source)+'.jpg';
 try{
 if(!fs.existsSync(local))await get(root+'download/'+dataset+'/'+encodeURIComponent(r.source),async res=>{
 const b=Buffer.from(await res.arrayBuffer());await sharp(b).metadata();fs.writeFileSync(local,b);
 });
 const sha256=hash(fs.readFileSync(local));
 rows.push({...r,sha256,local});
 }catch(e){console.log(r.source,e.message)}
 }
}));
console.log('saved',rows.length);
fs.writeFileSync('results/public/sample27.json',JSON.stringify(rows.sort((a,b)=>a.source.localeCompare(b.source))));
