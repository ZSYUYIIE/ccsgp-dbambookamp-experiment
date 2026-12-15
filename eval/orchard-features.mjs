import {loadClip} from '../six/vision.js';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const cfg=JSON.parse(fs.readFileSync('six/prompts.json')).model;
const model=await loadClip({...cfg,modelId:cfg.id,device:'cpu'});
const dir='data/multicrop/photos/';
fs.mkdirSync('results/vision',{recursive:true});
let count=0;
do {
 const done=fs.existsSync('results/orchard.json');
 for(const file of fs.readdirSync(dir).filter(f=>/^(mango|guava|citrus)-/.test(f))){
  const sha=createHash('sha256').update(fs.readFileSync(dir+file)).digest('hex');
  const dest='results/vision/'+sha;
  if(fs.existsSync(dest))continue;
  const {emb,ms}=await model.embedImage(dir+file);
  fs.writeFileSync(dest,JSON.stringify({emb:Array.from(emb),ms}));
  if(++count%100===0)console.log(count);
 }
 if(done)break;
 await new Promise(resolve=>setTimeout(resolve,8000));
}while(true);
await model.dispose();
