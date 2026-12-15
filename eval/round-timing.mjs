// Isolate CPU forward passes. No decoding, preprocessing, startup or UI time.
import ort from 'onnxruntime-node';
import fs from 'node:fs';
import {mulberry32} from './stats.mjs';
const cfg=JSON.parse(fs.readFileSync('six/prompts.json')).model;
const random=mulberry32(32);
const input=new ort.Tensor('float32',Float32Array.from({length:3*224*224},()=>random()*4-2),[1,3,224,224]);
const sessions=[];
for(const file of ['node_modules/@huggingface/transformers/.cache/'+cfg.id+'/'+cfg.revision+'/onnx/vision_model_quantized.onnx','results/mobile.onnx','results/v2-features.onnx','results/v3-features.onnx','node_modules/@huggingface/transformers/.cache/Xenova/siglip-base-patch16-224/4649052661e53c7000355844105f8a1792088239/onnx/vision_model_quantized.onnx']){
 const session=await ort.InferenceSession.create(file,{intraOpNumThreads:2,interOpNumThreads:1});
 sessions.push({session,file,times:[]});
}
for(let i=0;i<55;i++)for(const {session,times} of sessions){
 const t=performance.now();
 await session.run({[session.inputNames[0]]:input});
 if(i>=5)times.push(performance.now()-t);
}
for(const {session,times,file} of sessions){
 times.sort((a,b)=>a-b);
 console.log(file,fs.statSync(file).size,times[25],times[47]);
 await session.release();
}
