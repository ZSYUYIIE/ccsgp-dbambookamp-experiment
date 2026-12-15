import fs from 'node:fs';
import {createHash} from 'node:crypto';
const sig=JSON.parse(fs.readFileSync('six/prompts.json')).compareModels.siglip;
const jobs=[[sig.id,sig.revision,'vision_model_quantized.onnx'],[sig.id,sig.revision,'text_model_quantized.onnx'],['onnx-community/mobilenetv3_large_100.ra_in1k','ded3e24c1c5a7972b79cf589903e00353a253217','model_quantized.onnx']];
const retry=async fn=>{for(let i=0;i<7;i++)try{return await fn()}catch(e){console.log(e.message);if(i===6)throw e;await new Promise(r=>setTimeout(r,2000))}};
await Promise.all(jobs.map(async ([id,rev,file],idx)=>{
 const dest=idx===2?'results/v3.onnx':'node_modules/@huggingface/transformers/.cache/'+id+'/'+rev+'/onnx/'+file;
 const data=await retry(async()=>await (await fetch('https://huggingface.co/api/models/'+id+'/revision/'+rev+'?blobs=true')).json());
 const {size,sha256}=data.siblings.find(f=>f.rfilename==='onnx/'+file).lfs;
 console.log(file,size,sha256);
 const check=b=>createHash('sha256').update(b).digest('hex')===sha256;
 if(fs.existsSync(dest)&&check(fs.readFileSync(dest)))return;
 const step=4*1024*1024,parts=[];let i=0;
 await Promise.all(Array.from({length:3},async()=>{
 while(i*step<size){
 const n=i++,start=n*step,end=Math.min(size,start+step)-1,p='results/'+file+'.part'+n;
 if(!fs.existsSync(p))await retry(async()=>{
 const r=await fetch('https://huggingface.co/'+id+'/resolve/'+rev+'/onnx/'+file+'?download=true&part='+n,{headers:{Range:'bytes='+start+'-'+end},signal:AbortSignal.timeout(90000)});
 if(!r.ok)throw Error(r.status+' '+file);
 const b=Buffer.from(await r.arrayBuffer());
 if(b.length===size&&check(b)){fs.writeFileSync(dest,b);i=size;return}
 if(b.length!==end-start+1)throw Error('Length '+b.length);
 fs.writeFileSync(p,b);
 });
 if(!fs.existsSync(p))return;
 parts[n]=fs.readFileSync(p);
 console.log(idx,n);
 }
 }));
 if(fs.existsSync(dest)&&check(fs.readFileSync(dest)))return;
 const b=Buffer.concat(parts);
 if(!check(b))throw Error('Checksum failed '+file);
 fs.mkdirSync(dest.slice(0,dest.lastIndexOf('/')),{recursive:true});
 fs.writeFileSync(dest,b);
}));
