import fs from 'node:fs';
const dir='results/general-v2/',rows=JSON.parse(fs.readFileSync(dir+'review-index.json'));
const exclusions={watermelon:['Anthracnose'],sunflower:['Gray_mold','Leaf_scars'],date_palm:['Black Scorch','Fusarium Wilt','Parlatoria Blanchardi','Rachis Blight']};
const quote=s=>'"'+String(s??'').replaceAll('"','""')+'"';
const csv=['Plant,Role,Source label,Image,SHA256,Disposition,Visual audit note'];
const audit=rows.map(r=>{
 const excluded=exclusions[r.species]?.includes(r.sourceLabel);
 let note=excluded?'Class excluded after fruit/flower/stem or ambiguous plant-part examples were observed.':'Leaf material visible; original source label retained; disease diagnosis not verified.';
 if(r.species==='papaya')note+=' Some healthy examples look like repeated or rotated views. New training source stays wholly in fitting.';
 if(r.label==='healthy'&&['tea','date_palm','soybean'].includes(r.species))note+=' Some visual marks or colour variation make binary condition labels uncertain.';
 if(['cucumber','banana','rice','sunflower','groundnut','sugarcane'].includes(r.species))note+=' Wide framing or surrounding leaves can remain visible.';
 return {...r,audit:excluded?'exclude class':'retain source label',note};
});
for(const r of audit)csv.push([r.species,r.role,r.sourceLabel,r.local,r.sha256,r.audit,r.note].map(quote).join(','));
fs.writeFileSync('docs/results/general-expanded-label-audit.csv',csv.join('\n')+'\n');fs.writeFileSync(dir+'label-audit.json',JSON.stringify(audit));console.log('Audited',audit.length,'examples without model predictions.');

