import fs from 'node:fs';
import {createHash} from 'node:crypto';
const hash=(s,a='sha256')=>createHash(a).update(s).digest('hex');
const sources={
 mango:['DevyanshMalhotra/MangoLeafDiseaseDetection','6ce0a7e1a9a3702a220bf23d07bba4a89dd3535a','dataset/'],
 guava:['MHR12/BU_Guava_Leaf-BUGL2018','478c1eb0c07b768935d971d9a26adebafccc75c4',''],
 citrus:['ai-agriculture-circuits-and-systems/orange_leaf_disease_classification','648e771382c7fe5fed149122c9c9eca7d636a890','data/origin/Original Image/']
};
const rows=[];
for(const [species,[repo,rev,prefix]] of Object.entries(sources)){
 const path='results/'+repo.split('/')[1]+'.json';
 if(!fs.existsSync(path))fs.writeFileSync(path,await (await fetch('https://api.github.com/repos/'+repo+'/git/trees/'+rev+'?recursive=1')).text());
 const tree=JSON.parse(fs.readFileSync(path));
 if(tree.sha!==rev)throw Error(repo);
 const files=tree.tree.filter(x=>x.path.startsWith(prefix)&&/\.jpe?g$/i.test(x.path)&&!x.path.includes('/.'));
 const byFolder=Object.groupBy(files,x=>x.path.split('/').slice(0,-1).join('/'));
 for(const [folder,list] of Object.entries(byFolder)){
  const healthy=/healthy/i.test(folder);
  const n=healthy?200:{mango:30,guava:70,citrus:20}[species];
  const blocks=Object.values(Object.groupBy(list.sort((a,b)=>a.path.localeCompare(b.path,'en',{numeric:true})),(_,i)=>Math.floor(i/10)));
  blocks.sort((a,b)=>hash(a[0].path).localeCompare(hash(b[0].path)));
  for(const [i,block] of blocks.entries()){
   const split=species==='guava'?(folder.startsWith('test')?'test':i%4===0?'validation':'train'):['test','validation','train','train','train'][i%5];
   for(const f of block.slice(0,Math.ceil(n/blocks.length))){
    rows.push({species,label:healthy?'healthy':'stressed',group:block[0].path,split,file:species+'-'+f.sha+'.jpg',source:f.path,repo,rev,blob:f.sha});
   }
  }
 }
}
let i=0;
await Promise.all(Array.from({length:12},async()=>{
 while(i<rows.length){
  const r=rows[i++],dest='data/multicrop/photos/'+r.file;
  for(let k=0;k<4;k++)try{
   const b=fs.existsSync(dest)?fs.readFileSync(dest):Buffer.from(await (await fetch('https://cdn.jsdelivr.net/gh/'+r.repo+'@'+r.rev+'/'+r.source.split('/').map(encodeURIComponent).join('/'),{signal:AbortSignal.timeout(30000)})).arrayBuffer());
   if(hash(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b]),'sha1')!==r.blob)throw Error('blob mismatch');
   r.sha256=hash(b); fs.writeFileSync(dest,b); break;
  }catch(e){if(k===3)console.log('failed',r.source,e.message);else await new Promise(done=>setTimeout(done,1000*(k+1)))}
  if(i%100===0)console.log(i,rows.length);
 }
}));
const clean=Object.values(Object.groupBy(rows.filter(r=>r.sha256),r=>r.sha256)).filter(g=>g.every(r=>r.label===g[0].label&&r.species===g[0].species)).map(g=>g[0]);
console.log('kept',clean.length,'of',rows.length);
fs.writeFileSync('results/orchard.json',JSON.stringify(clean));
