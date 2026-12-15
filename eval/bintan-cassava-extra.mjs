import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/bintan/',rows=[];
for(const file of fs.readdirSync(dir).filter(f=>/^casspage/.test(f))){
 const t=JSON.parse(fs.readFileSync(dir+file)),names=t.features.find(f=>f.type.names).type.names;
 for(const {row,row_idx} of t.rows)rows.push({species:'cassava',...JSON.parse(fs.readFileSync(dir+'cassava2.json')).splits[0],row_idx,sourceLabel:names[row.label],label:/healthy/i.test(names[row.label])?'healthy':'stressed',url:row.image.src});
}
const hash=b=>createHash('sha256').update(b).digest('hex');
const picked=['healthy','stressed'].flatMap(label=>rows.filter(r=>r.label===label).sort((a,b)=>hash('cassava-bintan'+a.row_idx).localeCompare(hash('cassava-bintan'+b.row_idx))).slice(0,25));
let i=0;await Promise.all(Array.from({length:5},async()=>{
 while(i<picked.length){
 const r=picked[i++],url=r.url;delete r.url;
 const local=dir+'photos/cassava-extra-'+r.row_idx+'.jpg';
 try{
 const bytes=fs.existsSync(local)?fs.readFileSync(local):Buffer.from(await(await fetch(url,{signal:AbortSignal.timeout(40000)})).arrayBuffer());
 await sharp(bytes).metadata();fs.writeFileSync(local,bytes);Object.assign(r,{local,sha256:hash(bytes),block:'cassava/'+Math.floor(r.row_idx/10)});
 }catch(e){console.log(r.row_idx,e.message)}
 }
}));
fs.writeFileSync(dir+'cassava-extra.json',JSON.stringify(picked.filter(r=>r.sha256)));console.log('Saved',picked.filter(r=>r.sha256).length);
