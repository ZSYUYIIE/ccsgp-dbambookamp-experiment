import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const dir='results/general-v2/',hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex'),manifest={};
function visit(path,rel=''){
 for(const name of fs.readdirSync(path)){
 const target=path+'/'+name,key=rel+name;
 if(fs.statSync(target).isDirectory())visit(target,key+'/');
 else {const p='mobile-test/'+key;assert.equal(hash(target),hash(p));manifest[p]=hash(p)}
 }
}
visit(dir+'backup-app');
for(const model of ['sig','v2']){
 assert.equal(hash(dir+'backup-'+model+'.json'),hash('results/general/'+model+'-candidate.json'));
 manifest['results/general/'+model+'-candidate.json']=hash('results/general/'+model+'-candidate.json');
}
fs.writeFileSync(dir+'backup-SHA256.json',JSON.stringify(manifest,null,2));
console.log('Verified',Object.keys(manifest).length,'unchanged app and baseline model files.');
