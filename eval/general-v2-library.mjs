import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';
const rows=JSON.parse(fs.readFileSync('results/general-v2/manifest.json')),dir='data/organized/Other plants expanded study/';
fs.mkdirSync(dir,{recursive:true});
const title=s=>s.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase()),q=s=>'"'+String(s??'').replaceAll('"','""')+'"';
const csv=['Role,Plant,Condition,Original label,Source,Photo,Original file,SHA256'];
let html='<!doctype html><meta charset="utf-8"><title>Expanded plant study</title><style>body{font:17px system-ui;max-width:1060px;margin:30px auto;background:#faf8ef;color:#173e2e}img{width:100%}section{padding:20px;border-top:1px solid #c9cdbd}a{color:inherit}</style><h1>Expanded plant study</h1><p>Training, calibration and final test species are kept in separate folders. Labels are inherited from public datasets.</p><a href="photo-index.csv">Photo index</a>';
for(const [role,rs] of Object.entries(Object.groupBy(rows,r=>r.role))){
 const folderRole={train:'Training',calibration:'Calibration - separate species',final:'Final test - fresh species'}[role];
 html+='<h2>'+folderRole+'</h2>';
 for(const [plant,g] of Object.entries(Object.groupBy(rs,r=>r.species))){
 const sub=dir+folderRole+'/'+title(plant)+'/';fs.mkdirSync(sub,{recursive:true});const tiles=[];
 for(const [label,labelName] of [['healthy','Healthy'],['stressed','Stressed or damaged']]){
 const group=g.filter(r=>r.label===label);
 for(const [i,r] of group.entries()){
 const source=String(r.dataset||r.origin).split('/').at(-1).replaceAll('_',' ').replace(/[^a-zA-Z0-9 .-]/g,'');
 const folder=sub+labelName+'/'+source+'/';fs.mkdirSync(folder,{recursive:true});
 const dest=folder+plant+'-'+label+'-'+r.sha256.slice(0,12)+path.extname(r.local);
 if(!fs.existsSync(dest))fs.copyFileSync(r.local,dest);
 csv.push([folderRole,title(plant),labelName,r.sourceLabel||r.source_class||r.label,source,dest,r.local,r.sha256].map(q).join(','));
 if(i<6){
 const x=i*166,y=label==='healthy'?0:164;
 tiles.push({input:await sharp(r.local).rotate().resize(160,128,{fit:'contain',background:'#ffffff'}).png().toBuffer(),left:x,top:y});
 tiles.push({input:Buffer.from('<svg width="160" height="28"><rect width="160" height="28" fill="'+(label==='healthy'?'#deeedb':'#fff0db')+'"/><text x="4" y="18" font-size="12" font-family="Arial">'+labelName+'</text></svg>'),left:x,top:y+128});
 }
 }
 }
 await sharp({create:{width:996,height:328,channels:3,background:'#eeeeee'}}).composite(tiles).jpeg({quality:85}).toFile(sub+'PREVIEW.jpg');
 const link=encodeURIComponent(folderRole)+'/'+encodeURIComponent(title(plant))+'/';
 html+='<section><h3>'+title(plant)+' · '+g.length+' photos</h3><a href="'+link+'Healthy/">Healthy</a> · <a href="'+link+'Stressed%20or%20damaged/">Stressed or damaged</a><details><summary>Preview</summary><img src="'+link+'PREVIEW.jpg" alt="'+plant+' labelled examples"></details></section>';
 }
}
fs.writeFileSync(dir+'index.html',html);fs.writeFileSync(dir+'photo-index.csv',csv.join('\n')+'\n');console.log('Organized',rows.length,'photos');
