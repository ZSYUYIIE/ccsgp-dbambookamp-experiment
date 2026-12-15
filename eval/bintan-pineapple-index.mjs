import fs from 'node:fs';
const dir='results/bintan/',dataset='renshuddd/pineapple-leaf-disease-dataset';const files=[];let token='';
for(let i=0;i<100;i++){
 const dest=dir+'pine-index'+i+'.json';let t;
 if(fs.existsSync(dest))t=JSON.parse(fs.readFileSync(dest));
 else{const r=await fetch('https://www.kaggle.com/api/v1/datasets/list/'+dataset+'?pageSize=1000'+(token?'&pageToken='+encodeURIComponent(token):''));if(!r.ok)throw Error(r.status);t=await r.json();fs.writeFileSync(dest,JSON.stringify(t))}
 files.push(...t.datasetFiles.map(f=>f.name));if(i%10===0)console.log(i,files.at(-1));
 if(!t.nextPageToken)break;token=t.nextPageToken;
}
fs.writeFileSync(dir+'pine-files.json',JSON.stringify({dataset,files}));
console.log('total',files.length,Object.entries(Object.groupBy(files,f=>f.split('/').at(-2))).map(([k,g])=>[k,g.length]));

