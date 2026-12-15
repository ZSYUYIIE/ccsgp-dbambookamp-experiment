// Extra holdout after both candidates have been frozen.
import fs from 'node:fs';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p));
const dir='results/cal/';
const old=read('eval/round-sample.json');
const used=old.concat(...[0,7,12,25,27,100,103,106].map(i=>read(dir+'extra'+i+'.json')));
const fingerprint=()=>['','soft/'].flatMap(d=>['sig','v2'].map(m=>hash(fs.readFileSync(dir+d+m+'-candidate.json'))));
if(!fs.existsSync(dir+'frozen.json'))fs.writeFileSync(dir+'frozen.json',JSON.stringify(fingerprint()));
const get=async(url,json=false)=>{
 for(let i=0;i<4;i++)try{
 const res=await fetch(url,{signal:AbortSignal.timeout(45000)});
 if(!res.ok)throw Error(String(res.status));
 if(json)return await res.json();
 const b=Buffer.from(await res.arrayBuffer());await sharp(b).metadata();return b;
 }catch(e){if(i===3||e.message==='422')throw e;await new Promise(r=>setTimeout(r,2500*(i+1)))}
};
async function run(id){
 const prev=used.filter(r=>r.id===id);
 const {species,dataset,config,split}=prev.find(r=>r.label!=='not_leaf')||{species:'coffee',dataset:'brainer-fp66/coffee-leaf-diseases',config:'default',split:'test'};
 if(id===0&&species!=='guava')throw Error('Expected guava leaf metadata');
 const exclude=new Set(prev.map(r=>r.source??r.row_idx));
 const rows=[];
 function addPage(t){
 for(const {row,row_idx} of t.rows){
 if(exclude.has(row_idx)||id===0&&row.plant_part!=='leaf')continue;
 let sourceLabel=t.features.find(f=>f.name==='label')?.type.names[row.label];
 if(id===7){
 const labels=[...new Set(row.objects.categories)];
 if(labels.length!==1)continue;
 sourceLabel=['Healthy','Mites','Virus'][labels[0]];
 }
 const url=row.image.src;
 rows.push({row_idx,sourceLabel,url,revision:url.split('/--/')[1],farm:row.farm});
 }
 }
 if(id===27){
 for(let i=0;i<34;i++)for(const {name:source} of read('results/kt'+i+'.json').datasetFiles){
 if(!/^original_dataset\/.+\.jpe?g$/i.test(source)||exclude.has(source))continue;
 rows.push({source,sourceLabel:source.split('/')[1],url:'https://www.kaggle.com/api/v1/datasets/download/'+dataset+'/'+encodeURIComponent(source)});
 }
 }else if(id<100){
 for(const f of fs.readdirSync('results/public').filter(f=>f.startsWith(id+'-')&&f.endsWith('.json')))addPage(read('results/public/'+f));
 }else{
 const step=id===100?15:25;
 let total=1;
 for(let offset=0;offset<total;offset+=step){
 try{
 const page=await get('https://datasets-server.huggingface.co/rows?dataset='+dataset+'&config='+config+'&split='+split+'&offset='+offset+'&length='+step,true);
 total=page.num_rows_total;
 addPage(page);
 }catch(e){console.log('skip',id,offset,e.message)}
 }
 }
 const cap=id===103||id===106?20:30;
 const groups=Object.groupBy(rows,r=>/healthy/i.test(r.sourceLabel)?'healthy':'stressed');
 const selected=Object.entries(groups).flatMap(([label,a])=>a.sort((a,b)=>hash('lock'+(a.source??a.row_idx)).localeCompare(hash('lock'+(b.source??b.row_idx)))).slice(0,cap).map(r=>({...r,label,id,dataset,species,config,split})));
 let i=0;
 await Promise.all(Array.from({length:4},async()=>{
 while(i<selected.length){
 const r=selected[i++],url=r.url;
 delete r.url;
 const local=dir+'hold-'+id+'-'+hash(String(r.source??r.row_idx))+'.jpg';
 try{
 if(!fs.existsSync(local))fs.writeFileSync(local,await get(url));
 Object.assign(r,{local,sha256:hash(fs.readFileSync(local))});
 }catch(e){console.log(id,r.row_idx,e.message)}
 }
 }));
 const good=selected.filter(r=>r.sha256);
 console.log('saved',id,good.length);
 fs.writeFileSync(dir+'hold'+id+'.json',JSON.stringify(good));
}
await Promise.all([[27,7],[105,0,106],[100,103]].map(async group=>{for(const i of group)await run(i)}));
