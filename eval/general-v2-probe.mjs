import fs from 'node:fs';
const dir='results/general-v2/';
const names=['rice_leaf_disease_classification','banana_leaf_disease_classification','papaya_leaf_disease_classification_bangladesh','cotton_leaf_disease_classification','tea_leaf_disease_classification','cucumber_disease_classification','eggplant_leaf_disease_classification','turmeric_leaf_disease_classification','OkraDiseaseNet_disease_classification','MoringaLeafNet_disease_classification','date_palm_leaf_disease_classification','soybean_leaf_disease_classification','sunflower_disease_classification','durian_disease_classification','RoseLeafInsight_disease_classification','watermelon_disease_classification','sugarcane_leaf_disease_classification','betel_leaf_disease_classification','groundnut_leaf_disease_classification','taro_leaf_disease_classification','custard_apple_disease_classification'];
let i=0;
await Promise.all(Array.from({length:6},async()=>{
 while(i<names.length){
 const name=names[i++],dataset='Project-AgML/'+name;
 try{
 const splits=await(await fetch('https://datasets-server.huggingface.co/splits?dataset='+dataset)).json();
 if(!splits.splits?.length){console.log(name,'unavailable');continue}
 const options=splits.splits.filter(s=>!/aug/i.test(s.config)),s=options.find(s=>s.config==='raw')||options[0];
 if(!s)continue;
 const t=await(await fetch('https://datasets-server.huggingface.co/rows?'+new URLSearchParams({...s,offset:0,length:2}))).json();
 const f=t.features?.find(f=>f.type.names);
 if(!f){console.log(name,'no class labels');continue}
 const card=await(await fetch('https://huggingface.co/datasets/'+dataset+'/raw/main/README.md')).text();
 fs.writeFileSync(dir+name+'.json',JSON.stringify({split:s,features:t.features,total:t.num_rows_total}));
 fs.writeFileSync(dir+name+'.md',card);
 console.log(name,t.num_rows_total,f.type.names);
 }catch(e){console.log(name,e.message)}
 }
}));
