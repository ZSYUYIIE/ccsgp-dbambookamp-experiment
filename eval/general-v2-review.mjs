import fs from 'node:fs';import sharp from 'sharp';
const dir='results/general-v2/',p=JSON.parse(fs.readFileSync(dir+'protocol.json')),rows=p.plan.filter(([s])=>fs.existsSync(dir+s+'-sample.json')).flatMap(([s])=>JSON.parse(fs.readFileSync(dir+s+'-sample.json')));
const review=[];
for(const g of Object.values(Object.groupBy(rows,r=>r.species+'/'+r.sourceLabel)))review.push(...g.slice(0,2));
for(let start=0;start<review.length;start+=36){
 const selected=review.slice(start,start+36),tiles=[];
 for(const [i,r] of selected.entries()){
 const x=i%6*160,y=Math.floor(i/6)*155;
 tiles.push({input:await sharp(r.local).rotate().resize(156,120,{fit:'contain',background:'#ffffff'}).png().toBuffer(),left:x,top:y});
 const line1=r.species+' '+r.label,line2=r.sourceLabel.replaceAll('&','&amp;').replaceAll('<','&lt;').slice(0,24);
 const b=Buffer.from('<svg width="156" height="32"><rect width="156" height="32" fill="'+(r.label==='healthy'?'#deeedb':'#fff0db')+'"/><text x="2" y="12" font-size="10" font-family="Arial">'+line1+'</text><text x="2" y="25" font-size="9" font-family="Arial">'+line2+'</text></svg>');
 tiles.push({input:b,left:x,top:y+120});
 }
 await sharp({create:{width:960,height:930,channels:3,background:'#eeeeee'}}).composite(tiles).png().toFile(dir+'review'+start/36+'.png');
}
fs.writeFileSync(dir+'review-index.json',JSON.stringify(review));console.log('Review',review.length,'images');
