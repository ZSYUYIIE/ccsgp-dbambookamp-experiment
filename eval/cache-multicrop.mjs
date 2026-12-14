// Optional warm-up while public image downloads are still in progress.
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadClip} from '../src/clip.js';
const root=new URL('../',import.meta.url);
const config=JSON.parse(await readFile(new URL('config/prompts.json',root)));
const dir=new URL('data/multicrop/photos/',root), out=new URL('results/multicrop/',root);
await mkdir(out,{recursive:true});
const target=new URL('embeddings.json',out);
const cache=existsSync(target)?JSON.parse(await readFile(target)):{};
const model=await loadClip({...config.model,modelId:config.model.id,device:'cpu'});
const files=await readdir(dir);
let added=0,failed=0;
for(const [i,file] of files.entries()){
 const path=new URL(file,dir);
 const sha=createHash('sha256').update(await readFile(path)).digest('hex');
 if(!cache[sha]){
  try {cache[sha]=Array.from((await model.embedImage(fileURLToPath(path))).emb);added++;}
  catch(e){console.warn(file,e.message);failed++;}
 }
 if(i%100===0){await writeFile(target,JSON.stringify(cache));console.log('Cached',i,'/',files.length);}
}
await writeFile(target,JSON.stringify(cache));
await model.dispose();
console.log('Added',added,'failed',failed);

