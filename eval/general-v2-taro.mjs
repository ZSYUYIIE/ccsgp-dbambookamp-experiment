import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/general-v2/',read=p=>JSON.parse(fs.readFileSync(p)),s=read(dir+'taro_leaf_disease_classification.json').split;
const rows=[];
for(const f of fs.readdirSync(dir).filter(f=>/^taro-class[012]-/.test(f))){
 const t=read(dir+f),names=t.features.find(f=>f.type.names).type.names;
 for(const {row_idx,row} of t.rows){
 const sourceLabel=names[row.label],url=row.image.src;
 rows.push({species:'taro',role:'final',...s,sourceLabel,label:row.label===0?'healthy':'stressed',row_idx,url,revision:url.split('/--/')[1],block:'taro/'+Math.floor(row_idx/10)});
 }
}
const unique=[...new Map(rows.map(r=>[r.row_idx,r])).values()];
let i=0;
await Promise.all(Array.from({length:6},async()=>{
 while(i<unique.length){
 const r=unique[i++],url=r.url;delete r.url;
 const local=dir+'photos/taro-'+r.row_idx+'.jpg';
 for(let k=0;k<4;k++)try{
 let b;
 if(fs.existsSync(local))b=fs.readFileSync(local);
 else{const res=await fetch(url,{signal:AbortSignal.timeout(40000)});if(!res.ok)throw Error(String(res.status));b=Buffer.from(await res.arrayBuffer());}
 await sharp(b).metadata();fs.writeFileSync(local,b);Object.assign(r,{local,sha256:createHash('sha256').update(b).digest('hex')});break;
 }catch(e){if(k===3)console.log(r.row_idx,e.message);else await new Promise(r=>setTimeout(r,2000*(k+1)))}
 }
}));
fs.writeFileSync(dir+'taro-sample.json',JSON.stringify(unique.filter(r=>r.sha256)));
console.log(unique.filter(r=>r.sha256).length,unique.filter(r=>r.sha256&&r.label==='healthy').length);

