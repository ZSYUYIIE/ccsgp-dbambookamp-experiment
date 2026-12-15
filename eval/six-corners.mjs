// Shortcut diagnostic using only the outer four corners (4% of area).
import sharp from 'sharp';
import fs from 'node:fs';
import {fitLogistic} from './trained-layer.mjs';
import {auc} from './stats.mjs';
const rows=JSON.parse(fs.readFileSync('results/orchard.json'));
for(const [species,rs] of Object.entries(Object.groupBy(rows,r=>r.species))){
 let i=0;
 await Promise.all(Array.from({length:4},async()=>{
  while(i<rs.length){
   const r=rs[i++];
   const b=await sharp('data/multicrop/photos/'+r.file).removeAlpha().toColourspace('srgb').resize(40,40,{fit:'fill',kernel:'nearest'}).raw().toBuffer();
   r.x=[];
   for(const x of [0,36])for(const y of [0,36])for(let c=0;c<3;c++){
    let sum=0;
    for(let u=0;u<4;u++)for(let v=0;v<4;v++)sum+=b[((y+v)*40+x+u)*3+c];
    r.x.push(sum/16);
   }
  }
 }));
 const {train,test}=Object.groupBy(rs,r=>r.split);
 const fit=fitLogistic(train.map(r=>r.x),train.map(r=>+(r.label==='healthy')),{lambda:.01,maxSteps:250});
 const score=label=>test.filter(r=>r.label===label).map(r=>r.x.reduce((s,v,i)=>s+fit.w[i]*v,fit.b));
 console.log(species,auc(score('healthy'),score('stressed')));
}
