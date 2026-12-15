import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/banana-papaya/',hash=x=>createHash('sha256').update(x).digest('hex');fs.mkdirSync(dir+'photos',{recursive:true});
export async function get(url,json=true){for(let k=0;k<4;k++)try{const r=await fetch(url,{signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error(String(r.status));return json?await r.json():Buffer.from(await r.arrayBuffer())}catch(e){if(k===3)throw e;await new Promise(r=>setTimeout(r,2000*(k+1)))}}
const plan=[['banana','BananaLSD_leaf_disease_classification','raw',937],['banana','banana_disease_classification_tanzania','default',16092],['papaya','papaya_leaf_disease_detection','default',1050]];
for(const [species,name,config,total] of plan){
 const dataset='Project-AgML/'+name,pages=Math.ceil(total/50),offsets=[...new Set(Array.from({length:Math.min(24,pages)},(_,i)=>Math.floor(i*pages/Math.min(24,pages))*50))],pool=[];
 let pos=0;await Promise.all(Array.from({length:3},async()=>{while(pos<offsets.length){const offset=offsets[pos++],path=dir+name+'-'+offset+'.json';try{const t=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):await get('https://datasets-server.huggingface.co/rows?'+new URLSearchParams({dataset,config,split:'train',offset,length:50}));fs.writeFileSync(path,JSON.stringify(t));const names=t.features.find(f=>f.name==='label').type.names??['Anthracnose','Bacterial Spot','Curl','Ring Spot','Healthy'];
 for(const {row,row_idx} of t.rows){if(row.objects){const conditions=new Set(row.objects.categories.map(c=>c===4?'healthy':'stressed'));if(conditions.size!==1||!conditions.has(row.label===4?'healthy':'stressed'))continue;}
 const sourceLabel=names[row.label];pool.push({species,dataset,origin:dataset,config,split:'train',row_idx,sourceLabel,label:/healthy/i.test(sourceLabel)?'healthy':'stressed',url:row.image.src,block:dataset+'/'+Math.floor(row_idx/20)});}
 }catch(e){console.log('page',name,offset,e.message)}}}));
 const chosen=['healthy','stressed'].flatMap(label=>pool.filter(r=>r.label===label).sort((a,b)=>hash('bp-pick'+a.row_idx).localeCompare(hash('bp-pick'+b.row_idx))).slice(0,120));
 let at=0;await Promise.all(Array.from({length:5},async()=>{while(at<chosen.length){const r=chosen[at++],local=dir+'photos/'+name+'-'+r.row_idx+'.jpg';try{const b=fs.existsSync(local)?fs.readFileSync(local):await get(r.url,false);await sharp(b).metadata();fs.writeFileSync(local,b);Object.assign(r,{local,sha256:hash(b),revision:r.url.split('/--/')[1]});delete r.url;}catch(e){console.log('image',name,r.row_idx,e.message)}}}));
 fs.writeFileSync(dir+name+'-sample.json',JSON.stringify(chosen.filter(r=>r.sha256)));console.log(name,chosen.filter(r=>r.sha256).length,chosen.filter(r=>r.sha256&&r.label==='healthy').length);
}
