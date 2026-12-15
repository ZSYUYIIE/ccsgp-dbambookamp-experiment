import fs from 'node:fs';import sharp from 'sharp';
const p=JSON.parse(fs.readFileSync('results/general/outside-predictions.json'));
const selected=[...p.sig.filter(r=>!r.y&&r.p>=.8),...p.sig.filter(r=>r.y&&r.p<.5)].slice(0,16),tiles=[];
fs.writeFileSync('results/general/error-index.json',JSON.stringify(selected));
for(const [i,r] of selected.entries()){
 const x=i%4*220,y=Math.floor(i/4)*200;
 tiles.push({input:await sharp(r.local).resize(216,160,{fit:'contain',background:'#ffffff'}).png().toBuffer(),left:x,top:y});
 const title=r.species+' '+(r.y?'Healthy':'Damaged')+' '+Math.round(r.p*100)+'% healthy';
 tiles.push({input:Buffer.from('<svg width="216" height="36"><rect width="216" height="36" fill="#fff0db"/><text x="4" y="22" font-size="12" font-family="Arial">'+title+'</text></svg>'),left:x,top:y+160});
}
await sharp({create:{width:880,height:800,channels:3,background:'#eeeeee'}}).composite(tiles).png().toFile('results/general/errors.png');
