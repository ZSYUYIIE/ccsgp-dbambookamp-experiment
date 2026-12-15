// Restore the recorded split inputs and locked model digests, never different examples.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const dir='results/cal/';
fs.mkdirSync(dir,{recursive:true});
const manifests=JSON.parse(fs.readFileSync('eval/cal-samples.json'));
const pages=new Map();
async function retry(url,parse){
 for(let i=0;i<5;i++)try{
 const r=await fetch(url,{signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error(String(r.status));
 return await parse(r);
 }catch(e){if(i===4)throw e;await new Promise(resolve=>setTimeout(resolve,2000*(i+1)))}
}
for(const [name,records] of Object.entries(manifests)){
 if(name==='frozen'){fs.writeFileSync(dir+'frozen.json',JSON.stringify(records));continue}
 let i=0;
 await Promise.all(Array.from({length:6},async()=>{
 while(i<records.length){
 const r=records[i++];
 if(!/^results\/cal\/[a-z0-9-]+\.jpg$/.test(r.local))throw Error('Invalid local path');
 if(fs.existsSync(r.local)&&hash(fs.readFileSync(r.local))===r.sha256)continue;
 let url;
 if(r.id===27)url='https://www.kaggle.com/api/v1/datasets/download/'+r.dataset+'/'+encodeURIComponent(r.source);
 else {
 const length=r.id<100?100:r.id===100||name.startsWith('extra')?15:25;
 const offset=Math.floor(r.row_idx/length)*length;
 const api='https://datasets-server.huggingface.co/rows?'+new URLSearchParams({dataset:r.dataset,config:r.config,split:r.split,offset,length});
 if(!pages.has(api))pages.set(api,retry(api,res=>res.json()));
 url=(await pages.get(api)).rows.find(item=>item.row_idx===r.row_idx).row.image.src;
 }
 const bytes=await retry(url,async res=>Buffer.from(await res.arrayBuffer()));
 if(hash(bytes)!==r.sha256)throw Error('Changed file '+r.local);
 fs.writeFileSync(r.local,bytes);
 }
 }));
 fs.writeFileSync(dir+name+'.json',JSON.stringify(records));
}
