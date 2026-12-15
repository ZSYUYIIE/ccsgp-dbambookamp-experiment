import fs from 'node:fs';import sharp from 'sharp';
const dir='results/banana-papaya/',rows=JSON.parse(fs.readFileSync(dir+'papaya_leaf_disease_detection-sample.json')).filter(r=>r.label==='healthy');
for(let page=0;page<4;page++){
 const tiles=[];
 for(const [i,r] of rows.slice(page*30,page*30+30).entries()){
 const x=i%6*180,y=Math.floor(i/6)*160;
 tiles.push({input:await sharp(r.local).resize(176,136,{fit:'contain',background:'white'}).png().toBuffer(),left:x,top:y},{input:Buffer.from('<svg width="176" height="20"><text x="3" y="15" font-size="13">'+r.row_idx+'</text></svg>'),left:x,top:y+136});
 }
 await sharp({create:{width:1080,height:800,channels:3,background:'white'}}).composite(tiles).jpeg({quality:92}).toFile(dir+'papaya-healthy-page'+page+'.jpg');
}
