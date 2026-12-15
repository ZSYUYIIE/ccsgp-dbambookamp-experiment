// Restore exactly the checked sample. Do not silently substitute updated rows.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const records=JSON.parse(fs.readFileSync('eval/round-sample.json'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const pages=new Map();
fs.mkdirSync('results/public',{recursive:true});
async function get(url,parse){
 for(let i=0;i<5;i++)try{
 const res=await fetch(url,{signal:AbortSignal.timeout(65000)});
 if(!res.ok)throw Error('HTTP '+res.status);
 return await parse(res);
 }catch(e){if(i===4)throw e;await new Promise(resolve=>setTimeout(resolve,2500*(i+1)))}
}
let i=0;
await Promise.all(Array.from({length:5},async()=>{
 while(i<records.length){
 const r=records[i++];
 if(fs.existsSync(r.local)&&hash(fs.readFileSync(r.local))===r.sha256)continue;
 let url;
 if(r.id===27)url='https://www.kaggle.com/api/v1/datasets/download/'+r.dataset+'/'+encodeURIComponent(r.source);
 else {
 const offset=Math.floor(r.row_idx/100)*100;
 const api='https://datasets-server.huggingface.co/rows?'+new URLSearchParams({dataset:r.dataset,config:r.config,split:r.split,offset,length:100});
 if(!pages.has(api))pages.set(api,get(api,res=>res.json()));
 const t=await pages.get(api);
 url=t.rows.find(item=>item.row_idx===r.row_idx).row.image.src;
 }
 const b=await get(url,async res=>Buffer.from(await res.arrayBuffer()));
 if(hash(b)!==r.sha256)throw Error('Changed image '+r.local);
 fs.writeFileSync(r.local,b);
 }
}));
fs.writeFileSync('results/public-checked.json',JSON.stringify(records));
