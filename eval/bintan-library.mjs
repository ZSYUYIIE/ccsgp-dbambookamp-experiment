import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';
const rows=JSON.parse(fs.readFileSync('results/bintan/manifest.json')),dir='data/organized/Bintan crop photo test/';
fs.mkdirSync(dir,{recursive:true});
const title=s=>s[0].toUpperCase()+s.slice(1),quote=s=>'"'+String(s??'').replaceAll('"','""')+'"';
const csv=['Plant,Condition,Original label,Source,Photo,Original file,SHA256'];
let html='<!doctype html><meta charset="utf-8"><title>Bintan crop photo test</title><style>body{font:17px system-ui;max-width:1100px;margin:30px auto;background:#faf8ef;color:#173e2e}img{width:100%}a{color:inherit}section{padding:22px}</style><h1>Public photos of crops grown in Bintan</h1><p>These photos come from public datasets elsewhere. They are not Bintan farm photos. Condition labels are inherited from their sources.</p><a href="photo-index.csv">Photo index</a>';
for(const [plant,g] of Object.entries(Object.groupBy(rows,r=>r.species))){
 const sub=dir+title(plant)+'/';fs.mkdirSync(sub,{recursive:true});const tiles=[];
 for(const [label,labelName] of [['healthy','Healthy'],['stressed','Stressed or damaged']]){
 const folder=sub+labelName+'/';fs.mkdirSync(folder,{recursive:true});
 const group=g.filter(r=>r.label===label);
 for(const [i,r] of group.entries()){
 const dest=folder+plant+'-'+label+'-'+String(i+1).padStart(3,'0')+'-'+r.sha256.slice(0,8)+'.jpg';
 if(!fs.existsSync(dest))fs.copyFileSync(r.local,dest);
 csv.push([title(plant),labelName,r.sourceLabel,r.dataset,dest,r.local,r.sha256].map(quote).join(','));
 if(i<6){
 const image=await sharp(r.local).rotate().resize(150,132,{fit:'contain',background:'#ffffff'}).png().toBuffer(),j=label==='healthy'?0:1;
 const text=Buffer.from('<svg width="150" height="28"><rect width="150" height="28" fill="'+(j?'#fff0db':'#deeedb')+'"/><text x="5" y="18" font-size="11" font-family="Arial">'+(j?'Stressed or damaged':'Healthy')+'</text></svg>');
 tiles.push({input:image,left:i*154,top:j*164},{input:text,left:i*154,top:j*164+132});
 }
 }
 }
 await sharp({create:{width:924,height:328,channels:3,background:'#eeeeee'}}).composite(tiles).jpeg({quality:85}).toFile(sub+'PREVIEW.jpg');
 html+='<section><h2>'+title(plant)+' · '+g.length+' photos</h2><p><a href="'+title(plant)+'/Healthy/">Healthy</a> · <a href="'+title(plant)+'/Stressed%20or%20damaged/">Stressed or damaged</a></p><img src="'+title(plant)+'/PREVIEW.jpg" alt="'+title(plant)+' labelled examples"></section>';
}
fs.writeFileSync(dir+'index.html',html);fs.writeFileSync(dir+'photo-index.csv',csv.join('\n')+'\n');
console.log('Organized',rows.length,'test photos');
