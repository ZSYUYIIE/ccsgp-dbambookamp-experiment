import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';
const rows=JSON.parse(fs.readFileSync('results/multi/manifest.json'));
const dir='data/organized/';
fs.mkdirSync(dir,{recursive:true});
const plants={coffee:'Coffee - Kopi',tomato:'Tomato - Tomat',chili:'Chili - Cabai',mango:'Mango - Mangga',guava:'Guava - Jambu biji',citrus:'Citrus - Jeruk'};
const sources={'RoCoLe':'RoCoLe Ecuador','COLD-raw':'COLD chili','PlantDoc':'PlantDoc','mango-original':'MangoLeafBD','guava-original':'BU Guava','citrus-original':'Orange leaves','25':'BRACOL Brazil','105':'Coffee collection','27':'MangoLeafDS2025','7':'India chili','0':'Guava fruits and leaves','12':'PlantVillage','103':'Abu Dhabi greenhouse','106':'Nigeria field','100':'Orange HLB','2':'CitrusUAT','3':'Citrus fruit and leaf','new0':'Ethiopia coffee','new2':'Ponorogo East Java chili','new11':'Guava leaf collection'};
const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
const csv=[['Plant','Readable label','Source','Original dataset label','Photo','Original file','SHA256','Source group','Prior split'].map(quote).join(',')];
const manifest=[];
for(const [cell,g] of Object.entries(Object.groupBy(rows,r=>r.species+'/'+r.label+'/'+r.origin))){
 const [species,label,origin]=cell.split('/');
 const folder=dir+plants[species]+'/'+(label==='healthy'?'Healthy':'Stressed or damaged')+'/'+(sources[origin]||origin)+'/';
 fs.mkdirSync(folder,{recursive:true});
 for(const [i,r] of g.sort((a,b)=>a.sha256.localeCompare(b.sha256)).entries()){
 const name=species+'-'+(label==='healthy'?'healthy':'damaged')+'-'+String(i+1).padStart(4,'0')+'-'+r.sha256.slice(0,8)+path.extname(r.local);
 const photo=folder+name;
 if(fs.existsSync(photo)&&fs.statSync(photo).nlink>1)fs.unlinkSync(photo);
 if(!fs.existsSync(photo))fs.copyFileSync(r.local,photo);
 const record={...r,photo,displayLabel:label==='healthy'?'Healthy':'Stressed or damaged',displayPlant:plants[species],displaySource:sources[origin]||origin};
 manifest.push(record);
 csv.push([plants[species],record.displayLabel,record.displaySource,r.sourceLabel||r.source_class||r.label,photo,r.local,r.sha256,r.block,r.split||''].map(quote).join(','));
 }
}
fs.writeFileSync(dir+'photo-index.csv',csv.join('\r\n')+'\r\n');
fs.writeFileSync(dir+'README.md','# Plant photo library\n\nOpen a plant folder, then Healthy or Stressed or damaged, then the dataset source. Photos have readable names and short hashes. The index gives the original labels and paths.\n\nLabels are inherited from public datasets. Stressed or damaged combines visible damage, pests and disease categories. These labels have not been independently reviewed by an agronomist.\n\nThe organised photos are independent copies. Editing one does not alter the original training photo. Record any label corrections separately for reproducibility.\n\nThe preview sheets show examples, not every photo. Counts and original labels are in photo-index.csv.\n');
fs.writeFileSync('results/multi/organized.json',JSON.stringify(manifest));
for(const [species,g] of Object.entries(Object.groupBy(manifest,r=>r.species))){
 const selected=['Healthy','Stressed or damaged'].flatMap(label=>g.filter(r=>r.displayLabel===label).slice(0,16));
 const tiles=[];
 for(const [i,r] of selected.entries()){
 const x=i%8*156,y=Math.floor(i/8)*166;
 const input=await sharp(r.local).rotate().resize(150,132,{fit:'contain',background:'#ffffff'}).png().toBuffer();
 const text=Buffer.from('<svg width="150" height="28"><rect width="150" height="28" fill="'+(r.label==='healthy'?'#deeedb':'#fff0db')+'"/><text x="5" y="18" font-family="Arial" font-size="12">'+(r.label==='healthy'?'Healthy':'Stressed or damaged')+' '+(i%16+1)+'</text></svg>');
 tiles.push({input,left:x,top:y},{input:text,left:x,top:y+132});
 }
 await sharp({create:{width:1248,height:664,channels:3,background:'#eeeeee'}}).composite(tiles).jpeg({quality:85}).toFile(dir+plants[species]+'/PREVIEW.jpg');
}
console.log('Organized',manifest.length,'photos in',Object.keys(plants).length,'plant folders.');
