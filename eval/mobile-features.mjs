import ort from 'onnxruntime-node';
import sharp from 'sharp';
import fs from 'node:fs';
import {normalize} from '../src/verdict.js';
const read=p=>JSON.parse(fs.readFileSync(p));
const session=await ort.InferenceSession.create('results/mobile.onnx',{intraOpNumThreads:2});
fs.mkdirSync('results/mobile',{recursive:true});
const rows=read(process.argv[2]||'data/multicrop/manifest.json');
const mean=[.485,.456,.406],sd=[.229,.224,.225];
for(const [i,r] of rows.entries()){
 const out='results/mobile/'+r.sha256;
 if(fs.existsSync(out)) continue;
 const pixels=await sharp('data/multicrop/'+(r.path||'photos/'+r.file)).removeAlpha().toColourspace('srgb').resize(256,256,{fit:'cover'}).extract({left:16,top:16,width:224,height:224}).raw().toBuffer();
 const x=new Float32Array(3*224*224);
 for(let c=0;c<3;c++)for(let j=0;j<50176;j++)x[c*50176+j]=(pixels[j*3+c]/255-mean[c])/sd[c];
 const start=performance.now();
 const {output}=await session.run({input:new ort.Tensor('float32',x,[1,3,224,224])});
 fs.writeFileSync(out,JSON.stringify({emb:Array.from(normalize(output.data)),ms:performance.now()-start}));
 if(i%200===0)console.log(i);
}
await session.release();
