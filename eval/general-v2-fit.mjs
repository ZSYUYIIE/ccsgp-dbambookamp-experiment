import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {fitLogistic} from './trained-layer.mjs';import {raw,sigmoid,loss,fold} from './probability-scale.mjs';
const dir='results/general-v2/',read=p=>JSON.parse(fs.readFileSync(p)),rows=read(dir+'manifest.json');
const trainSpecies=new Set(rows.filter(r=>r.role==='train').map(r=>r.species)),calSpecies=new Set(rows.filter(r=>r.role==='calibration').map(r=>r.species)),finalSpecies=new Set(rows.filter(r=>r.role==='final').map(r=>r.species));
assert(trainSpecies.size>=22&&trainSpecies.size<=24);assert.equal(calSpecies.size,3);assert.equal(finalSpecies.size,4);
for(const s of [...calSpecies,...finalSpecies])assert(!trainSpecies.has(s));for(const s of finalSpecies)assert(!calSpecies.has(s));
const weight=data=>{
 const cells=Object.values(Object.groupBy(data,r=>r.species+'/'+r.label));
 return cells.flatMap(g=>{
 const sourceGroups=Object.values(Object.groupBy(g,r=>r.origin));
 const rootSum=sourceGroups.reduce((s,v)=>s+Math.sqrt(v.length),0);
 return sourceGroups.flatMap(a=>a.map(r=>({...r,wt:Math.sqrt(a.length)/rootSum/a.length/cells.length})));
 });
};
function calibrate(data,soft=false){
 const samples=weight(data);let a=1,b=0;
 for(let step=0;step<200;step++){
 const old=a+b;
 for(const slope of soft?[true]:[true,false]){
 let lo=slope?.08:-4,hi=soft?1:4;
 for(let i=0;i<44;i++){
 const m=(lo+hi)/2;
 let grad=slope?.02*(m-1):.01*m;
 for(const r of samples)grad+=r.wt*(sigmoid(slope?m*r.z+b:a*r.z+m)-r.y)*(slope?r.z:1);
 if(grad<0)lo=m;else hi=m;
 }
 if(slope)a=(lo+hi)/2;else b=(lo+hi)/2;
 }
 if(Math.abs(old-a-b)<1e-10)break;
 }
 return {a,b};
}
const params={};
for(const model of ['v2','sig']){
 const base=read(dir+'backup-'+model+'.json'),newRows=rows.filter(r=>r.role!=='final').map(r=>({...r,x:read('results/'+model+'/'+r.sha256).emb,y:+(r.label==='healthy')}));
 const training=weight(newRows.filter(r=>r.part==='train')),validation=weight(newRows.filter(r=>r.part==='validation'));
 let best;
 for(const lambda of [.1,1]){
 const fit=fitLogistic(training.map(r=>r.x),training.map(r=>r.y),{sampleWeights:training.map(r=>r.wt),lambda,maxSteps:220});
 for(const temperature of [1,2,4]){
 const h={w:Array.from(fit.w),b:fit.b,temperature};
 const cost=validation.reduce((s,r)=>s+r.wt*loss(raw(h,r.x),r.y),0);
 if(!best||cost<best.cost)best={h,cost,lambda};
 }
 }
 const cal=newRows.filter(r=>r.role==='calibration').map(r=>({...r,z:raw(best.h,r.x)}));
 const full=calibrate(cal),soft=calibrate(cal,true);
 params[model]={lambda:best.lambda,temperature:best.h.temperature,calibration:full,softening:soft,training:training.length,validation:validation.length,calibrationCount:cal.length};
 const variants={raw:best.h,calibrated:fold(best.h,full),softened:fold(best.h,soft)};
 for(const [name,h] of Object.entries(variants)){
 for(const r of cal)assert(Math.abs(sigmoid(raw(h,r.x))-sigmoid((name==='raw'?1:name==='calibrated'?full.a:soft.a)*r.z+(name==='calibrated'?full.b:0)))<1e-9);
 fs.writeFileSync(dir+model+'-'+name+'.json',JSON.stringify({...base,heads:{...base.heads,other:h}}));
 }
 console.log(model,params[model]);
}
fs.writeFileSync(dir+'fit.json',JSON.stringify(params,null,2));
const fingerprints=Object.fromEntries(['v2','sig'].flatMap(m=>['raw','calibrated','softened'].map(v=>[m+'-'+v,createHash('sha256').update(fs.readFileSync(dir+m+'-'+v+'.json')).digest('hex')])));
fs.writeFileSync(dir+'locked-candidates.json',JSON.stringify(fingerprints,null,2));
console.log('Locked all six candidates before final evaluation');

