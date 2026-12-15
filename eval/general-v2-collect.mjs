import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/general-v2/',read=p=>JSON.parse(fs.readFileSync(p)),hash=x=>createHash('sha256').update(x).digest('hex');
const plan=[
 ['rice','rice_leaf_disease_classification','train'],['banana','banana_leaf_disease_classification','train'],
 ['papaya','papaya_leaf_disease_classification_bangladesh','train'],['cotton','cotton_leaf_disease_classification','train'],
 ['tea','tea_leaf_disease_classification','train'],['cucumber','cucumber_disease_classification','train'],
 ['eggplant','eggplant_leaf_disease_classification','train'],['okra','OkraDiseaseNet_disease_classification','train'],
 ['soybean','soybean_leaf_disease_classification','train'],['sunflower','sunflower_disease_classification','train'],
 ['moringa','MoringaLeafNet_disease_classification','calibration'],['date_palm','date_palm_leaf_disease_classification','calibration'],
 ['watermelon','watermelon_disease_classification','calibration'],
 ['sugarcane','sugarcane_leaf_disease_classification','final'],['betel','betel_leaf_disease_classification','final'],
 ['groundnut','groundnut_leaf_disease_classification','final'],['taro','taro_leaf_disease_classification','final']];
const protocol={plan,capPerClass:40,selectionSeed:'coverage-v2',healthyPattern:'healthy|fresh_leaf|fresh eggplant leaf|healthy sample',excludedLabels:['Defect Eggplant','Fresh Eggplant','Fresh_Cucumber','Belly_Rot','Pythium_Fruit_Rot','Gummy_Stem_Blight','Root_images','Root_Rot','Sett Rot','Smut','Grassy shoot'],lambdas:[.1,1],temperatures:[1,2,4],calibration:'one positive slope and offset with L2 shrinkage toward identity; calibration species only; all options reported'};
if(!fs.existsSync(dir+'protocol.json'))fs.writeFileSync(dir+'protocol.json',JSON.stringify(protocol,null,2));
else if(JSON.stringify(read(dir+'protocol.json'))!==JSON.stringify(protocol))throw Error('Protocol changed');
fs.mkdirSync(dir+'photos',{recursive:true});
const get=async(url,json)=>{for(let k=0;k<4;k++)try{
 const r=await fetch(url,{signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error(String(r.status));
 return json?await r.json():Buffer.from(await r.arrayBuffer());
}catch(e){if(k===3||e.message==='422')throw e;await new Promise(r=>setTimeout(r,2000*(k+1)))}};
let job=0;
await Promise.all(Array.from({length:4},async()=>{
 while(job<plan.length){
 const [species,name,role]=plan[job++],meta=read(dir+name+'.json'),s=meta.split;
 const offsets=[...new Set(Array.from({length:Math.min(14,Math.ceil(meta.total/50))},(_,i)=>Math.floor(i*Math.ceil(meta.total/50)/Math.min(14,Math.ceil(meta.total/50)))*50))];
 const pool=[];
 for(const offset of offsets)try{
 const pagePath=dir+species+'-page'+offset+'.json';
 let t;
 if(fs.existsSync(pagePath))t=read(pagePath);else{t=await get('https://datasets-server.huggingface.co/rows?'+new URLSearchParams({...s,offset,length:50}),true);fs.writeFileSync(pagePath,JSON.stringify(t))}
 const f=t.features.find(f=>f.type.names);
 for(const {row,row_idx} of t.rows){
 const sourceLabel=f.type.names[row[f.name]];
 if(protocol.excludedLabels.includes(sourceLabel))continue;
 const label=/healthy|fresh_leaf|fresh eggplant leaf|fresh_leaf/i.test(sourceLabel)?'healthy':'stressed';
 pool.push({species,role,...s,sourceLabel,label,row_idx,url:row.image.src,revision:row.image.src.split('/--/')[1],block:species+'/'+Math.floor(row_idx/10)});
 }
 }catch(e){console.log('page',species,offset,e.message)}
 const picked=['healthy','stressed'].flatMap(label=>pool.filter(r=>r.label===label).sort((a,b)=>hash('coverage-v2'+a.row_idx).localeCompare(hash('coverage-v2'+b.row_idx))).slice(0,40));
 console.log('picked',species,role,picked.length,picked.filter(r=>r.label==='healthy').length);
 let i=0;await Promise.all(Array.from({length:4},async()=>{
 while(i<picked.length){
 const r=picked[i++],url=r.url;delete r.url;
 const local=dir+'photos/'+species+'-'+r.row_idx+'.jpg';
 try{
 const b=fs.existsSync(local)?fs.readFileSync(local):await get(url,false);
 await sharp(b).metadata();fs.writeFileSync(local,b);Object.assign(r,{local,sha256:hash(b)});
 }catch(e){console.log('image',species,r.row_idx,e.message)}
 }
 }));
 fs.writeFileSync(dir+species+'-sample.json',JSON.stringify(picked.filter(r=>r.sha256)));
 console.log('saved',species,picked.filter(r=>r.sha256).length);
 }
}));
