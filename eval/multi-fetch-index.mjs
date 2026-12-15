import fs from 'node:fs';
import {createHash} from 'node:crypto';
const dir='results/multi/';
fs.mkdirSync(dir,{recursive:true});
const sources={0:'biniyamyoseph/ethiopian-coffee-leaf-disease',1:'javedrashid/guava-leaf-diseases-dataset-gldd',2:'abdulrosyidkun/chili-leaf-disease-ponorogo-east-java',4:'mypapit/harumanis-leaves-basic-2021',5:'shuvokumarbasak4004/guava-leaf-disease-dataset-gldd',6:'imranavenger/mango-leaf-health-dataset-healthy-vs-diseased',7:'silviarahma2702/chilli-leaf-healthy-vs-yellow'};
async function get(url,json=true){
 for(let i=0;i<5;i++)try{
 const res=await fetch(url,{signal:AbortSignal.timeout(50000)});
 if(!res.ok)throw Error(String(res.status));
 return json?await res.json():Buffer.from(await res.arrayBuffer());
 }catch(e){if(i===4)throw e;await new Promise(r=>setTimeout(r,2000*(i+1)))}
}
const rev='7112208dbac3a3642496c8d54e2f0f9bb3dc1dc8';
const base='https://huggingface.co/BritishWerewolf/U-2-Netp/resolve/'+rev+'/';
await Promise.all([...(process.argv.slice(2).map(async id=>{
 const dataset=sources[id];
 const files=[];
 let token='';
 for(let i=0;i<150;i++){
 const p=dir+'idx'+id+'-'+i+'.json';
 if(!fs.existsSync(p)){
 const t=await get('https://www.kaggle.com/api/v1/datasets/list/'+dataset+'?pageSize=200'+(token?'&pageToken='+encodeURIComponent(token):''));
 fs.writeFileSync(p,JSON.stringify(t));
 }
 const t=JSON.parse(fs.readFileSync(p));files.push(...t.datasetFiles.map(f=>f.name));
 if(!t.nextPageToken)break;
 if(token===t.nextPageToken)throw Error('Loop');
 token=t.nextPageToken;
 }
 fs.writeFileSync(dir+'files'+id+'.json',JSON.stringify({dataset,files}));
 console.log(id,files.length,[...new Set(files.map(f=>f.split('/').at(-2)))].slice(0,20));
})),(async()=>{
 const model=dir+'u2.onnx';
 const b=fs.existsSync(model)?fs.readFileSync(model):await get(base+'onnx/model.onnx',false);
 if(createHash('sha256').update(b).digest('hex')!=='309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8')throw Error('Bad segmentation model');
 fs.writeFileSync(model,b);
 console.log(await get(base+'preprocessor_config.json'));
})()]);
