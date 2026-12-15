import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/bintan/',read=p=>JSON.parse(fs.readFileSync(p)),hash=b=>createHash('sha256').update(b).digest('hex');
fs.mkdirSync(dir+'photos',{recursive:true});
const earlier=[...read('results/general-v2/manifest.json'),...read('results/cal/split.json'),...read('results/cal/confirm.json')];
const used=new Set(earlier.map(r=>[r.dataset,r.row_idx??r.source].join('|'))),bytes=new Set(earlier.map(r=>r.sha256));
const candidates=[];
for(const [species,dataset,config,split,files] of [
 ['banana','Project-AgML/banana_leaf_disease_classification','default','train',fs.readdirSync('results/general-v2').filter(f=>/^banana-(page|class)/.test(f)).map(f=>'results/general-v2/'+f)],
 ['papaya','Project-AgML/papaya_leaf_disease_classification_bangladesh','raw','train',fs.readdirSync('results/general-v2').filter(f=>/^papaya-(page|class)/.test(f)).map(f=>'results/general-v2/'+f)],
 ['cucumber','Project-AgML/cucumber_disease_classification','default','train',fs.readdirSync('results/general-v2').filter(f=>/^cucumber-(page|class)/.test(f)).map(f=>'results/general-v2/'+f)],
 ['chili','Project-AgML/chili_leaf_curl_detection','default','train',fs.readdirSync('results/public').filter(f=>/^7-.*json$/.test(f)).map(f=>'results/public/'+f)],
 ['guava','Project-AgML/guava_disease_classification','raw','train',fs.readdirSync('results/public').filter(f=>/^0-.*json$/.test(f)).map(f=>'results/public/'+f)]
]){
 for(const file of files){const t=read(file);if(!t.rows)continue;const f=t.features.find(f=>f.name==='label');
 for(const {row,row_idx} of t.rows){
 if(used.has(dataset+'|'+row_idx)||species==='guava'&&row.plant_part!=='leaf')continue;
 let sourceLabel=f?.type.names[row.label];
 if(species==='chili'){const cls=[...new Set(row.objects.categories)];if(cls.length!==1)continue;sourceLabel=['Healthy','Mites','Virus'][cls[0]]}
 if(species==='cucumber'&&['Fresh_Cucumber','Belly_Rot','Pythium_Fruit_Rot','Gummy_Stem_Blight'].includes(sourceLabel))continue;
 candidates.push({species,dataset,config,split,row_idx,sourceLabel,label:/healthy|fresh_leaf/i.test(sourceLabel)?'healthy':'stressed'});
 }}
}
const mangoDataset='pankajsthakre/mangoleafds2025';
for(let i=0;i<34;i++)for(const {name:source} of read('results/kt'+i+'.json').datasetFiles){
 if(!/^original_dataset\/.+\.jpe?g$/i.test(source)||used.has(mangoDataset+'|'+source))continue;
 const sourceLabel=source.split('/')[1];candidates.push({species:'mango',dataset:mangoDataset,source,sourceLabel,label:/healthy/i.test(sourceLabel)?'healthy':'stressed'});
}
const cass=read(dir+'cassava2.json').splits[0];
for(let offset=0;offset<228;offset+=50){
 const r=await fetch('https://datasets-server.huggingface.co/rows?'+new URLSearchParams({...cass,offset,length:50}));if(!r.ok)continue;
 const t=await r.json(),names=t.features.find(f=>f.type.names).type.names;
 fs.writeFileSync(dir+'casspage'+offset+'.json',JSON.stringify(t));
 for(const {row,row_idx} of t.rows)candidates.push({species:'cassava',...cass,row_idx,sourceLabel:names[row.label],label:/healthy/i.test(names[row.label])?'healthy':'stressed'});
}
const unique=[...new Map(candidates.map(r=>[r.dataset+'|'+(r.row_idx??r.source),r])).values()];
const chosen=Object.values(Object.groupBy(unique,r=>r.species+'/'+r.label)).flatMap(g=>g.sort((a,b)=>hash('bintan1'+(a.row_idx??a.source)).localeCompare(hash('bintan1'+(b.row_idx??b.source)))).slice(0,25));
const pages=new Map();
async function get(url,json=false){for(let k=0;k<4;k++)try{const r=await fetch(url,{signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error(String(r.status));return json?await r.json():Buffer.from(await r.arrayBuffer())}catch(e){if(k===3)throw e;await new Promise(r=>setTimeout(r,1500*(k+1)))}}
let i=0;await Promise.all(Array.from({length:8},async()=>{
 while(i<chosen.length){
 const r=chosen[i++],local=dir+'photos/'+r.species+'-'+hash(String(r.row_idx??r.source))+'.jpg';
 try{
 let b;
 if(fs.existsSync(local))b=fs.readFileSync(local);
 else{
 let url;
 if(r.source)url='https://www.kaggle.com/api/v1/datasets/download/'+r.dataset+'/'+encodeURIComponent(r.source);
 else{
 const offset=Math.floor(r.row_idx/50)*50,key=r.dataset+'/'+offset;
 if(!pages.has(key))pages.set(key,get('https://datasets-server.huggingface.co/rows?'+new URLSearchParams({dataset:r.dataset,config:r.config,split:r.split,offset,length:50}),true));
 const page=await pages.get(key),item=page.rows.find(x=>x.row_idx===r.row_idx);
 const names=page.features.find(f=>f.name==='label')?.type.names;
 if(names&&names[item.row.label]!==r.sourceLabel)throw Error('Label changed');
 url=item.row.image.src;r.revision=url.split('/--/')[1];
 }
 b=await get(url);
 }
 await sharp(b).metadata();const sha256=hash(b);if(bytes.has(sha256))continue;bytes.add(sha256);
 fs.writeFileSync(local,b);Object.assign(r,{local,sha256,block:r.species+'/'+Math.floor((r.row_idx??parseInt(hash(r.source).slice(0,8),16))/10)});
 }catch(e){console.log('failed',r.species,r.row_idx,e.message)}
 }
}));
const good=chosen.filter(r=>r.sha256);
fs.writeFileSync(dir+'sample.json',JSON.stringify(good));console.log(Object.entries(Object.groupBy(good,r=>r.species)).map(([s,g])=>[s,g.length,g.filter(r=>r.label==='healthy').length]));
