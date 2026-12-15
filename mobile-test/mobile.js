import { normalize } from '../src/verdict.js';
const CDN='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/';
function canvas(width,height) {
 if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(width,height);
 return Object.assign(document.createElement('canvas'),{width,height});
}
export async function loadMobile({url,sha256,onProgress}) {
 const ort=await import(CDN+'ort.wasm.min.mjs');
 ort.env.wasm.numThreads=1;
 ort.env.wasm.wasmPaths=CDN;
 const absolute=new URL(url,import.meta.url);
 const cache=await caches.open('cek-daun-mobile-model-v1');
 let response=await cache.match(absolute);
 if(!response){
  response=await fetch(absolute);
  if(!response.ok)throw Error('Model download failed');
  const bytes=await response.arrayBuffer();
  const actual=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(actual!==sha256)throw Error('Model checksum mismatch');
  onProgress?.({status:'progress',file:'mobilenet',loaded:bytes.byteLength});
  response=new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}});
  await cache.put(absolute,response.clone());
 }
 const session=await ort.InferenceSession.create(await response.arrayBuffer(),{executionProviders:['wasm']});
 return {
  async embedImage(image){
   const source=canvas(image.width,image.height),ctx=source.getContext('2d');
   const rgba=new Uint8ClampedArray(image.width*image.height*4);
   for(let i=0;i<image.width*image.height;i++)for(let c=0;c<4;c++)rgba[4*i+c]=c===3?255:image.data[i*image.channels+Math.min(c,image.channels-1)];
   ctx.putImageData(new ImageData(rgba,image.width,image.height),0,0);
   const resized=canvas(256,256),r=resized.getContext('2d');
   r.imageSmoothingEnabled=true;r.imageSmoothingQuality='high';
   const scale=Math.max(256/image.width,256/image.height);
   r.drawImage(source,(256-image.width*scale)/2,(256-image.height*scale)/2,image.width*scale,image.height*scale);
   const pixels=r.getImageData(16,16,224,224).data,x=new Float32Array(150528),mean=[.485,.456,.406],sd=[.229,.224,.225];
   for(let c=0;c<3;c++)for(let j=0;j<50176;j++)x[c*50176+j]=(pixels[j*4+c]/255-mean[c])/sd[c];
   const start=performance.now();
   const out=await session.run({input:new ort.Tensor('float32',x,[1,3,224,224])});
   return {emb:normalize(out.features.data),ms:performance.now()-start};
  },
  dispose:()=>session.release()
 };
}
