// Generate paired test inputs only. No background change is used to train.
import fs from 'node:fs';
import sharp from 'sharp';
import ort from 'onnxruntime-node';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir='results/general-v2/',dest=dir+'swap/';
fs.mkdirSync(dest,{recursive:true});
const hash=b=>createHash('sha256').update(b).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p));
assert.equal(hash(fs.readFileSync('results/multi/u2.onnx')),'309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8');
const net=await ort.InferenceSession.create('results/multi/u2.onnx',{intraOpNumThreads:2});
const cells=Object.groupBy(read(dir+'manifest.json').filter(r=>r.role==='final'),r=>r.species+'-'+r.label);
const list=[],thumbs=[],audit=[];
for(const [name,rows] of Object.entries(cells)){
 let count=0;
 for(const r of rows.sort((a,b)=>hash('swap'+a.sha256).localeCompare(hash('swap'+b.sha256)))){
 if(count>=6)break;
 const {data:rgb,info:{width:w,height:h}}=await sharp(r.local).rotate().toColourspace('srgb').removeAlpha().resize(320,320,{fit:'inside'}).raw().toBuffer({resolveWithObject:true});
 const N=320*320,x=new Float32Array(3*N);
 const dx=Math.floor((320-w)/2),dy=Math.floor((320-h)/2);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)for(let c=0;c<3;c++)x[c*N+(j+dy)*320+i+dx]=(rgb[3*(j*w+i)+c]/255-[.485,.456,.406][c])/[.229,.224,.225][c];
 const out=await net.run({[net.inputNames[0]]:new ort.Tensor('float32',x,[1,3,320,320])});
 const mask=out[net.outputNames[0]].data;
 const area=w*h;let fg=0,bg=0;
 const use=Buffer.alloc(area);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 const p=mask[(j+dy)*320+i+dx];
 if(p>.8)fg++;
 if(p<.08){bg++;use[j*w+i]=255}
 }
 if(fg/area<.15||fg/area>.85||bg/area<.12||bg/area>.82)continue;
 const opts={raw:{width:w,height:h,channels:3}};
 const tag=name+'-'+count;
 const previews=[];
 for(const [variant,color] of Object.entries({original:null,green:[48,95,48],sand:[203,179,143]})){
 const data=Buffer.from(rgb);
 if(color)for(let i=0;i<area;i++)if(use[i])for(let c=0;c<3;c++)data[3*i+c]=color[c];
 const b=await sharp(data,opts).png().toBuffer();
 const local=dest+tag+'-'+variant+'.png';
 fs.writeFileSync(local,b);
 list.push({sha256:hash(b),local,species:r.species,label:r.label,tag,variant,original:r.sha256,changed:bg/area});
 if(variant!=='green')previews.push(await sharp(b).resize(64,64,{fit:'contain'}).png().toBuffer());
 }
 const row=Object.keys(cells).indexOf(name);
 previews.forEach((input,p)=>thumbs.push({input,left:count*130+p*64,top:row*66}));
 audit.push(tag);count++;
 }
 console.log(name,count);
}
await net.release();
await sharp({create:{width:780,height:528,channels:3,background:'#555555'}}).composite(thumbs).png().toFile(dir+'mask-review.png');
fs.writeFileSync(dir+'swaps.json',JSON.stringify(list));
