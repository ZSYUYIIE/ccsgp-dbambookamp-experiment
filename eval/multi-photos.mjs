import fs from 'node:fs';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
const dir='results/multi/';
fs.mkdirSync(dir+'photos',{recursive:true});
const hash=x=>createHash('sha256').update(x).digest('hex');
const tasks=[];
for(const id of process.argv.slice(2)){
 const {dataset,files}=JSON.parse(fs.readFileSync(dir+'files'+id+'.json'));
 const species=({0:'coffee',2:'chili',4:'mango',6:'mango',7:'chili'})[id]||'guava';
 const groups=Object.groupBy(files.filter(f=>/\.jpe?g$/i.test(f)&&(id!=='0'||f.includes('/test/'))),f=>f.split('/').at(-2));
 const isHealthy=k=>/^(healthy|health|cabai_sehat|healthy leaf|healthly leaves|healthy leaves)$/i.test(k);
 console.log(id,species,Object.keys(groups));
 for(const healthy of [true,false]){
 const sub=Object.keys(groups).filter(k=>isHealthy(k)===healthy);
 if(!sub.length)throw Error('Missing label '+id);
 for(const cls of sub){
 const used=new Set();
 const paths=groups[cls].sort((a,b)=>hash('multi1'+a).localeCompare(hash('multi1'+b))).filter(f=>{
 const stem=f.split('/').pop().replace(/\s*\(\d+\)(?=\.)/,'').replace(/\.rf\..+$/,'');
 if(used.has(stem))return false;
 used.add(stem);return true;
 });
 for(const source of paths.slice(0,Math.ceil(65/sub.length))){
 tasks.push({id,dataset,species,source,sourceLabel:cls,label:healthy?'healthy':'stressed',local:dir+'photos/'+hash(dataset+'/'+source)+'.jpg'});
 }
 }
 }
}
let i=0;
await Promise.all(Array.from({length:8},async()=>{
 while(i<tasks.length){
 const r=tasks[i++];
 for(let k=0;k<4;k++)try{
 if(!fs.existsSync(r.local)){
 const res=await fetch('https://www.kaggle.com/api/v1/datasets/download/'+r.dataset+'/'+encodeURIComponent(r.source),{signal:AbortSignal.timeout(50000)});
 if(!res.ok)throw Error(String(res.status));
 const b=Buffer.from(await res.arrayBuffer());
 await sharp(b).metadata();fs.writeFileSync(r.local,b);
 }
 r.sha256=hash(fs.readFileSync(r.local));break;
 }catch(e){if(k===3)console.log('failed',r.source,e.message);else await new Promise(r=>setTimeout(r,(k+1)*2000))}
 if(i%50===0)console.log(i,tasks.length);
 }
}));
for(const [id,g] of Object.entries(Object.groupBy(tasks.filter(r=>r.sha256),r=>r.id))){
 fs.writeFileSync(dir+'new'+id+'.json',JSON.stringify(g));console.log('saved',id,g.length);
}
