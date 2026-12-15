import ort from 'onnxruntime-node';
import sharp from 'sharp';
import fs from 'node:fs';
import {normalize} from '../src/verdict.js';
const read=p=>JSON.parse(fs.readFileSync(p));
const keys=process.argv[2].split(',');
const rows=process.argv[3]?read(process.argv[3]):[...read('data/multicrop/manifest.json'),...read('results/orchard.json')];
const sessions={};
for(const key of keys){
 fs.mkdirSync('results/'+key,{recursive:true});
 const path=key==='sig'?'node_modules/@huggingface/transformers/.cache/Xenova/siglip-base-patch16-224/'+read('six/prompts.json').compareModels.siglip.revision+'/onnx/vision_model_quantized.onnx':key==='vision'?'node_modules/@huggingface/transformers/.cache/Xenova/clip-vit-base-patch32/'+read('six/prompts.json').model.revision+'/onnx/vision_model_quantized.onnx':key==='mobile'?'results/mobile.onnx':'results/'+key+'-features.onnx';
 const m=sessions[key]=await ort.InferenceSession.create(path,{intraOpNumThreads:3});
 console.log(key,m.inputNames,m.outputNames);
}
const mean=[.485,.456,.406],sd=[.229,.224,.225];
let transformers,processors={};
if(keys.some(k=>['sig','vision'].includes(k))){
 transformers=await import('@huggingface/transformers');
 for(const k of keys.filter(k=>['sig','vision'].includes(k))){
 const cfg=read('six/prompts.json'),m=k==='sig'?cfg.compareModels.siglip:cfg.model;
 processors[k]=await transformers.AutoProcessor.from_pretrained(m.id,{revision:m.revision,local_files_only:true});
 }
}
const coffee=keys.includes('sig')?read('results/cache/emb-Xenova_siglip-base-patch16-224_4649052661e53c7000355844105f8a1792088239-q8.json'):{};
for(const [i,r] of rows.entries()){
 const path=r.local||'data/multicrop/'+(r.path||'photos/'+r.file);
 let mobile;
 for(const key of keys){
 const out='results/'+key+'/'+r.sha256;
 if(fs.existsSync(out))continue;
 if(key==='sig'&&coffee[r.file]?.emb&&r.dataset==='RoCoLe'){
 const b=Buffer.from(coffee[r.file].emb,'base64');
 fs.writeFileSync(out,JSON.stringify({emb:Array.from(new Float32Array(b.buffer,b.byteOffset,b.byteLength/4))}));continue;
 }
 let x;
 if(processors[key])x=(await processors[key](await transformers.RawImage.read(path))).pixel_values.data;
 else{
 if(!mobile){
 const pixels=await sharp(path).removeAlpha().toColourspace('srgb').resize(256,256,{fit:'cover'}).extract({left:16,top:16,width:224,height:224}).raw().toBuffer();
 mobile=new Float32Array(3*224*224);
 for(let c=0;c<3;c++)for(let j=0;j<50176;j++)mobile[c*50176+j]=(pixels[j*3+c]/255-mean[c])/sd[c];
 }
 x=mobile;
 }
 const m=sessions[key],start=performance.now();
 const outputs=await m.run({[m.inputNames[0]]:new ort.Tensor('float32',x,[1,3,224,224])});
 const emb=normalize(outputs[key==='sig'?'pooler_output':m.outputNames[0]].data);
 if(!emb.every(Number.isFinite)||!emb.some(Boolean))throw Error(path);
 fs.writeFileSync(out,JSON.stringify({emb:Array.from(emb),ms:performance.now()-start}));
 }
 if(i%200===0)console.log(i,rows.length);
}
for(const m of Object.values(sessions))await m.release();
