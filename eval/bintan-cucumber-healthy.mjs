import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/bintan/',s=JSON.parse(fs.readFileSync('results/general-v2/cucumber_disease_classification.json')).split;
const used=new Set(JSON.parse(fs.readFileSync('results/general-v2/manifest.json')).filter(r=>r.species==='cucumber').map(r=>r.row_idx));
let t;
for(let k=0;k<4;k++)try{
 const res=await fetch('https://datasets-server.huggingface.co/filter?'+new URLSearchParams({...s,where:'"label"=5',offset:100,length:40}),{signal:AbortSignal.timeout(45000)});
 if(!res.ok)throw Error(String(res.status));t=await res.json();break;
}catch(e){if(k===3)throw e;await new Promise(r=>setTimeout(r,10000))}
const rows=t.rows.filter(r=>!used.has(r.row_idx)).slice(0,25).map(({row,row_idx})=>({species:'cucumber',...s,label:'healthy',sourceLabel:'Fresh_Leaf',row_idx,url:row.image.src}));
let i=0;await Promise.all(Array.from({length:5},async()=>{while(i<rows.length){
 const r=rows[i++],url=r.url;delete r.url;const local=dir+'photos/cucumber-healthy-'+r.row_idx+'.jpg';
 try{const b=fs.existsSync(local)?fs.readFileSync(local):Buffer.from(await(await fetch(url,{signal:AbortSignal.timeout(35000)})).arrayBuffer());await sharp(b).metadata();fs.writeFileSync(local,b);Object.assign(r,{local,sha256:createHash('sha256').update(b).digest('hex'),block:'cucumber/'+Math.floor(r.row_idx/10)})}catch(e){console.log(e.message)}
}}));
fs.writeFileSync(dir+'cucumber-healthy.json',JSON.stringify(rows.filter(r=>r.sha256)));console.log('Saved',rows.filter(r=>r.sha256).length);
