import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname} from 'node:path';
import assert from 'node:assert/strict';
const base='results/before-multisource/';
const files=['trained','lab','six','test-page','app','src','config','results/v2-features.onnx','results/v2-weights.json','results/heads-sig.json','results/leaf-sig.json','results/heads-v2.json','results/leaf-v2.json',...['','soft/'].flatMap(d=>['sig','v2'].map(k=>'results/cal/'+d+k+'-candidate.json'))];
for(const cfg of [JSON.parse(fs.readFileSync('lab/prompts.json')).compareModels.siglip,JSON.parse(fs.readFileSync('lab/prompts.json')).model]){
 const dir='node_modules/@huggingface/transformers/.cache/'+cfg.id+'/'+cfg.revision+'/';
 for(const path of ['config.json','preprocessor_config.json','onnx/vision_model_quantized.onnx'])files.push(dir+path);
}
const digest=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const manifest={};
function backup(f){
 if(fs.statSync(f).isDirectory()){for(const p of fs.readdirSync(f))backup(f+'/'+p);return}
 fs.mkdirSync(dirname(base+f),{recursive:true});
 if(!fs.existsSync(base+f))fs.copyFileSync(f,base+f,fs.constants.COPYFILE_EXCL);
 manifest[f]=digest(f);assert.equal(manifest[f],digest(base+f));
}
files.forEach(backup);
const file=base+'SHA256.json';
if(fs.existsSync(file))assert.deepEqual(manifest,JSON.parse(fs.readFileSync(file)));else fs.writeFileSync(file,JSON.stringify(manifest,null,2));
console.log('Verified',Object.keys(manifest).length,'files');
