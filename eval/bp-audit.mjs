import fs from 'node:fs';import sharp from 'sharp';
const dir='results/banana-papaya/',read=p=>JSON.parse(fs.readFileSync(p));
const rows=process.argv[2]?read(process.argv[2]):read(dir+'manifest.json'),audit=[];
for(const [source,g] of Object.entries(Object.groupBy(rows,r=>r.origin))){
 const selected=Object.values(Object.groupBy(g,r=>r.sourceLabel)).flatMap(v=>v.slice(0,6)),tiles=[];
 for(const [i,r] of selected.entries()){
 const x=i%6*224,y=Math.floor(i/6)*188,name=r.sourceLabel.replaceAll('&','&amp;').replaceAll('<','&lt;'),img=await sharp(r.local).rotate().resize(220,148,{fit:'contain',background:'#ffffff'}).png().toBuffer();
 tiles.push({input:img,left:x,top:y},{input:Buffer.from('<svg width="220" height="36"><rect width="220" height="36" fill="white"/><text x="3" y="14" font-size="12" font-family="Arial">'+name+'</text><text x="3" y="29" font-size="11" font-family="Arial">'+r.label+' '+r.sha256.slice(0,8)+'</text></svg>'),left:x,top:y+148});
 audit.push({source,label:r.sourceLabel,condition:r.label,sha256:r.sha256,local:r.local});
 }
 const file=dir+'audit-'+source.split('/').at(-1)+'.jpg';await sharp({create:{width:1344,height:Math.ceil(selected.length/6)*188,channels:3,background:'#dddddd'}}).composite(tiles).jpeg({quality:88}).toFile(file);console.log(file,selected.length);
}
fs.writeFileSync(dir+'audit-sample.json',JSON.stringify(audit,null,2));
