import fs from 'node:fs';
const s=JSON.parse(fs.readFileSync('results/general-v2/cucumber_disease_classification.json')).split;
for(const [i,where] of ['"label"=5','"label"=\'Fresh_Leaf\''].entries()){
 const r=await fetch('https://datasets-server.huggingface.co/filter?'+new URLSearchParams({...s,where,offset:0,length:10}));
 const t=await r.json();console.log(where,r.status,t.num_rows_total,t.error,t.rows?.[0]?.row.label);fs.writeFileSync('results/general-v2/filter'+i+'.json',JSON.stringify(t));
}
