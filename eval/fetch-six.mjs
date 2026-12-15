// Restore the exact accepted sample, without redrawing the splits.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const rows=JSON.parse(fs.readFileSync('eval/orchard-sample.json'));
fs.mkdirSync('results',{recursive:true});
fs.mkdirSync('data/multicrop/photos',{recursive:true});
async function restore(dest,url,sha){
 if(fs.existsSync(dest)&&hash(fs.readFileSync(dest))===sha)return;
 for(let attempt=0;attempt<4;attempt++){
  try{
   const res=await fetch(url,{signal:AbortSignal.timeout(60000)});
   if(!res.ok)throw Error(url+' HTTP '+res.status);
   const b=Buffer.from(await res.arrayBuffer());
   if(hash(b)!==sha)throw Error('Checksum mismatch '+url);
   fs.writeFileSync(dest,b);
   return;
  }catch(err){
   if(attempt===3)throw err;
   await new Promise(resolve=>setTimeout(resolve,2000*(attempt+1)));
  }
 }
}
await restore('results/mobile.onnx','https://cdn.jsdelivr.net/gh/nsbb/mobilenetv2_onnx@f0b278b52336613e2efc7e0ade7f88e51bf78d27/app/src/main/assets/mobilenetv2-12-int8.onnx','cc028fe6cae7bc11a4ff53cfc9b79c920e8be65ce33a904ec3e2a8f66d77f95f');
let i=0;
await Promise.all(Array.from({length:8},async()=>{
 while(i<rows.length){
  const r=rows[i++];
  await restore('data/multicrop/photos/'+r.file,'https://cdn.jsdelivr.net/gh/'+r.repo+'@'+r.rev+'/'+r.source.split('/').map(encodeURIComponent).join('/'),r.sha256);
 }
}));
fs.writeFileSync('results/orchard.json',JSON.stringify(rows));
