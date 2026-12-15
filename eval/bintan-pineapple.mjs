import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/bintan/',hash=b=>createHash('sha256').update(b).digest('hex'),{dataset,files}=JSON.parse(fs.readFileSync(dir+'pine-files.json'));
const originals=files.filter(f=>f.includes('/Pineapple-orginal dataset/')&&/\.jpe?g$/i.test(f));
const groups=Object.groupBy(originals,f=>f.split('/').at(-2));
const selected=[];
for(const [sourceLabel,group] of Object.entries(groups)){
 const healthy=/healthy/i.test(sourceLabel),cap=healthy?25:9;
 for(const source of group.sort((a,b)=>hash('bintan'+a).localeCompare(hash('bintan'+b))).slice(0,cap))selected.push({species:'pineapple',dataset,source,sourceLabel,label:healthy?'healthy':'stressed'});
}
let i=0;await Promise.all(Array.from({length:6},async()=>{
 while(i<selected.length){
 const r=selected[i++],local=dir+'photos/pineapple-'+hash(r.source)+'.jpg';
 for(let k=0;k<4;k++)try{
 let b;
 if(fs.existsSync(local))b=fs.readFileSync(local);
 else{const res=await fetch('https://www.kaggle.com/api/v1/datasets/download/'+dataset+'/'+encodeURIComponent(r.source),{signal:AbortSignal.timeout(50000)});if(!res.ok)throw Error(String(res.status));b=Buffer.from(await res.arrayBuffer());}
 await sharp(b).metadata();fs.writeFileSync(local,b);Object.assign(r,{local,sha256:hash(b),block:'pineapple/'+r.sourceLabel+'/'+Math.floor(Number(r.source.match(/(\d+)\.[^.]+$/)[1])/10)});break;
 }catch(e){if(k===3)console.log(r.source,e.message);else await new Promise(r=>setTimeout(r,2000*(k+1)))}
 }
}));
fs.writeFileSync(dir+'pineapple-sample.json',JSON.stringify(selected.filter(r=>r.sha256)));console.log('Original',originals.length,'sample',selected.filter(r=>r.sha256).length,groups&&Object.keys(groups));
