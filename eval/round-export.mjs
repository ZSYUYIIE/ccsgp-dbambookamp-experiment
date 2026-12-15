import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p));
const c=read('six/prompts.json');
const bundle={};
for(const [name,key,model,dim] of [['clip','vision',c.model,512],['siglip','sig',c.compareModels.siglip,768],['v2','v2',{file:'v2-features.onnx'},1280],['v3','v3',{file:'v3-features.onnx'},1280]]){
 const heads=read('results/heads-'+key+'.json'),leaf=read('results/leaf-'+key+'.json');
 assert.equal(Object.keys(heads).length,6);
 for(const h of [...Object.values(heads),leaf]){
  assert(h.w.length===dim&&h.w.every(Number.isFinite)&&Number.isFinite(h.b)&&h.temperature>0);
 }
 const weights={model,heads,leaf};
 if(name==='clip'||name==='siglip')bundle[name]=weights;
 else fs.writeFileSync('results/'+name+'-weights.json',JSON.stringify(weights));
}
fs.writeFileSync('lab/trained-heads.json',JSON.stringify(bundle));
