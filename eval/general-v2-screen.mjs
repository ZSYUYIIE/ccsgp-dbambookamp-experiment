import fs from 'node:fs';import sharp from 'sharp';import {createHash} from 'node:crypto';
const dir='results/general-v2/',read=p=>JSON.parse(fs.readFileSync(p)),hash=x=>createHash('sha256').update(x).digest('hex');
const protocol=read(dir+'protocol.json');
const old=read('results/multi/manifest.json').map(r=>({...r,role:'train'}));
old.push(...read('results/general/outside-clean.json').map(r=>({...r,sourceSplit:r.split,split:undefined,role:'train',origin:r.dataset})));
const unavailable=[];
const reviewExclusions={
 watermelon:['Anthracnose'],
 sunflower:['Gray_mold','Leaf_scars'],
 date_palm:['Black Scorch','Fusarium Wilt','Parlatoria Blanchardi','Rachis Blight']
};
const reviewedExclusions=[];
const incoming=protocol.plan.flatMap(([species,,role])=>{
 const g=read(dir+species+'-sample.json').filter(r=>{
  if(reviewExclusions[species]?.includes(r.sourceLabel)){reviewedExclusions.push({...r,reason:'Blind visual review found fruit, flower/head, stem/rachis or ambiguous plant-part framing in this class'});return false}
  return true;
 });
 if(new Set(g.map(r=>r.label)).size<2){unavailable.push({species,role,reason:'Available source sample lacks a healthy or damaged class'});return []}
 return g.map(r=>({...r,origin:r.dataset,fromExpanded:true}));
});
fs.writeFileSync(dir+'source-exclusions.json',JSON.stringify(unavailable,null,2));
fs.writeFileSync(dir+'label-review-exclusions.json',JSON.stringify(reviewedExclusions));
const bit=new Uint8Array(256);for(let i=1;i<256;i++)bit[i]=bit[i>>1]+(i&1);
async function sig(r){
 const cp='results/cal/thumb/'+r.sha256;
 const p=fs.existsSync(cp)?fs.readFileSync(cp):await sharp(r.local).rotate().greyscale().resize(9,8,{fit:'fill'}).raw().toBuffer();
 const d=Buffer.alloc(8);for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(p[y*9+x]>p[y*9+x+1])d[y]|=1<<x;
 return {p,d,sha:r.sha256,species:r.species,role:r.role};
}
const retained=[],known=[],excluded=[],bytes=new Set();
for(const r of [...old,...incoming]){
 if(bytes.has(r.sha256)){excluded.push({sha:r.sha256,kind:'exact'});continue}
 bytes.add(r.sha256);
 const a=await sig(r);
 const match=known.find(b=>{
 let n=0;for(let i=0;i<8;i++)if((n+=bit[a.d[i]^b.d[i]])>6)return false;
 let e=0;for(let i=0;i<72;i++)e+=Math.abs(a.p[i]-b.p[i]);return e<=14*72;
 });
 if(match){excluded.push({sha:r.sha256,match:match.sha,role:r.role,species:r.species,kind:'similar'});continue}
 const newlyCollected=!!r.fromExpanded;
 known.push(a);retained.push({...r,part:r.role==='train'?newlyCollected?'train':r.split==='test'?'test':['validation','test','train','train','train'][parseInt(hash('expanded1'+r.species+r.origin+r.block).slice(0,8),16)%5]:r.role});
}
for(const role of ['train','calibration','final']){
 const set=retained.filter(r=>r.role===role);
 console.log(role,set.length,Object.entries(Object.groupBy(set,r=>r.species)).map(([s,g])=>[s,g.length,g.filter(r=>r.label==='healthy').length]));
 for(const r of set)if(!retained.filter(x=>x.species===r.species).every(x=>x.role===role))throw Error('Species overlap');
 for(const g of Object.values(Object.groupBy(set,r=>r.species)))if(new Set(g.map(r=>r.label)).size!==2)throw Error('Single class');
}
fs.writeFileSync(dir+'manifest.json',JSON.stringify(retained));
fs.writeFileSync(dir+'excluded.json',JSON.stringify(excluded));
console.log('Excluded',excluded.length);

