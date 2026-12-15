import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const ids=[2,25,0,27,7,12,3,6,19,22,13];
const files=ids.map(i=>'results/public/sample'+i+'.json');
let last=0;
do{
 const ready=files.filter(f=>fs.existsSync(f));
 if(ready.length>last){
 const rows=ready.flatMap(f=>JSON.parse(fs.readFileSync(f)));
 const path='results/public-all.json';
 fs.writeFileSync(path,JSON.stringify(rows));
 console.log('Extracting',rows.length,ready.length);
 execFileSync(process.execPath,['eval/round-features.mjs','v2,v3,mobile,vision,sig',path],{stdio:'inherit'});
 last=ready.length;
 }
 if(!process.argv.includes('--watch')||last===ids.length)break;
 await new Promise(r=>setTimeout(r,8000));
}while(true);
