import fs from 'node:fs';import {execFileSync} from 'node:child_process';
const dir='results/general-v2/',plan=JSON.parse(fs.readFileSync(dir+'protocol.json')).plan;
let done=0;
do{
 const files=plan.map(([s])=>dir+s+'-sample.json').filter(p=>fs.existsSync(p));
 if(files.length>done){
 const rows=files.flatMap(p=>JSON.parse(fs.readFileSync(p)));
 fs.writeFileSync(dir+'partial.json',JSON.stringify(rows));
 execFileSync(process.execPath,['eval/round-features.mjs','v2,sig',dir+'partial.json'],{stdio:'inherit'});
 done=files.length;
 }
 if(done===plan.length)break;
 await new Promise(r=>setTimeout(r,10000));
}while(true);

