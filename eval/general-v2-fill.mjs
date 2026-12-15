import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/general-v2/',read=p=>JSON.parse(fs.readFileSync(p)),hash=x=>createHash('sha256').update(x).digest('hex'),p=read(dir+'protocol.json');
async function get(url,json){
 for(let k=0;k<5;k++)try{
 const r=await fetch(url,{signal:AbortSignal.timeout(50000)});if(!r.ok)throw Error(String(r.status));
 return json?await r.json():Buffer.from(await r.arrayBuffer());
 }catch(e){if(k===4)throw e;await new Promise(r=>setTimeout(r,e.message==='429'?45000:2000*(k+1)))}
}
let j=0;
await Promise.all(Array.from({length:2},async()=>{
 while(j<p.plan.length){
 const [species,name,role]=p.plan[j++],target=dir+species+'-sample.json';
 const previous=fs.existsSync(target)?read(target):[];
 if(previous.some(r=>r.label==='healthy')&&previous.some(r=>r.label==='stressed'))continue;
 const meta=read(dir+name+'.json'),f=meta.features.find(f=>f.type.names),s=meta.split;
 const available=f.type.names.map((label,i)=>({label,i})).filter(r=>!p.excludedLabels.includes(r.label));
 let chosen=[...previous];
 for(const healthy of [true,false]){
 if(previous.some(r=>(r.label==='healthy')===healthy))continue;
 const classes=available.filter(r=>/healthy|fresh_leaf|fresh eggplant leaf/i.test(r.label)===healthy);
 for(const cls of classes){
 const take=Math.ceil(40/classes.length),page=10;
 const query=async offset=>{
 const path=dir+species+'-class'+cls.i+'-'+offset+'.json';
 if(fs.existsSync(path))return read(path);
 const t=await get('https://datasets-server.huggingface.co/filter?'+new URLSearchParams({...s,where:'"'+f.name+'"='+cls.i,offset,length:page}),true);
 if(!t.rows)throw Error('No filtered rows '+species);
 fs.writeFileSync(path,JSON.stringify(t));await new Promise(r=>setTimeout(r,400));return t;
 };
 const first=await query(0),count=first.num_rows_total;
 const offsets=[...new Set(Array.from({length:Math.ceil(take/page)},(_,i)=>Math.floor(i*Math.max(1,count-page)/Math.ceil(take/page))))];
 const candidates=[];
 for(const offset of offsets){
 const data=offset===0?first:await query(offset);
 for(const {row_idx,row} of data.rows){
 if(row[f.name]!==cls.i)throw Error('Label mismatch');
 const url=row.image.src;
 candidates.push({species,role,...s,sourceLabel:cls.label,label:healthy?'healthy':'stressed',row_idx,url,revision:url.split('/--/')[1],block:species+'/'+Math.floor(row_idx/10)});
 }
 }
 chosen.push(...candidates.slice(0,take));
 }
 }
 let i=0;await Promise.all(Array.from({length:4},async()=>{
 while(i<chosen.length){
 const r=chosen[i++],url=r.url;delete r.url;
 if(r.sha256)continue;
 const local=dir+'photos/'+species+'-'+r.row_idx+'.jpg';
 try{
 const b=fs.existsSync(local)?fs.readFileSync(local):await get(url,false);
 await sharp(b).metadata();fs.writeFileSync(local,b);Object.assign(r,{local,sha256:hash(b)});
 }catch(e){console.log('image',species,r.row_idx,e.message)}
 }
 }));
 chosen=chosen.filter(r=>r.sha256);
 fs.writeFileSync(target,JSON.stringify(chosen));console.log('saved',species,role,chosen.length,chosen.filter(r=>r.label==='healthy').length);
 }
}));

