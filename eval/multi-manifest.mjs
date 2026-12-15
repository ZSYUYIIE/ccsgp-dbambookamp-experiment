import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p)),hash=b=>createHash('sha256').update(b).digest('hex');
const dir='results/multi/';
let rows=[...read('data/multicrop/manifest.json').map(r=>({...r,...read('results/multicrop/splits.json').find(s=>s.sha256===r.sha256)})),...read('results/orchard.json')].map(r=>({...r,origin:r.dataset||r.species+'-original',local:'data/multicrop/'+(r.path||'photos/'+r.file),block:r.group}));
for(const r of [...read('eval/round-sample.json'),...read('results/cal/split.json'),...read('results/cal/confirm.json')].filter(r=>['healthy','stressed'].includes(r.label))){
 rows.push({...r,origin:String(r.id),block:r.block||[r.id,r.sourceLabel,Math.floor((r.row_idx??Number(r.source.match(/(\d+)\.[^.]+$/)[1]))/10)].join('/')});
}
for(const id of [0,2,4,11]){
 const {dataset,files}=read(dir+'files'+id+'.json');
 for(const source of files){
 const local=dir+'photos/'+hash(dataset+'/'+source)+'.jpg';
 if(!fs.existsSync(local))continue;
 const sourceLabel=source.split('/').at(-2),species={0:'coffee',2:'chili',4:'mango',11:'guava'}[id];
 const healthy=/^(healthy|health|healthly leaves)$/i.test(sourceLabel);
 const sha256=hash(fs.readFileSync(local));
 rows.push({local,sha256,source,species,sourceLabel,label:healthy?'healthy':'stressed',origin:'new'+id,block:dataset+'/'+sourceLabel+'/'+source.split('/').pop().replace(/\d{2}(?=\D*$)/,'')});
 }
}
const seen=new Set(),clean=[],sigs=[];let rejected=0;
const bits=new Uint8Array(256);for(let i=1;i<256;i++)bits[i]=bits[i>>1]+(i&1);
for(const r of rows){
 if(seen.has(r.sha256))continue;seen.add(r.sha256);
 try{
 const thumb='results/cal/thumb/'+r.sha256;
 const p=fs.existsSync(thumb)?fs.readFileSync(thumb):await sharp(r.local).rotate().greyscale().resize(9,8,{fit:'fill'}).raw().toBuffer();
 const d=Buffer.alloc(8);for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(p[y*9+x]>p[y*9+x+1])d[y]|=1<<x;
 const duplicate=sigs.some(s=>{let n=0;for(let i=0;i<8;i++)if((n+=bits[d[i]^s.d[i]])>6)return false;let err=0;for(let i=0;i<72;i++)err+=Math.abs(p[i]-s.p[i]);return err<14*72});
 if(duplicate){rejected++;continue}
 sigs.push({p,d});clean.push(r);
 }catch{}
}
fs.writeFileSync(dir+'manifest.json',JSON.stringify(clean));console.log(clean.length,'near matches excluded',rejected);
for(const [crop,g] of Object.entries(Object.groupBy(clean,r=>r.species)))console.log(crop,Object.entries(Object.groupBy(g,r=>r.origin)).map(([s,a])=>[s,a.length,a.filter(r=>r.label==='healthy').length]));

