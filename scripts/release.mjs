import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read = p => fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
const json = p => JSON.parse(read(p));
const write = (p,data) => fs.writeFileSync(p,typeof data==='string'?data:JSON.stringify(data,null,2)+'\n');
const hash = data => createHash('sha256').update(data).digest('hex');
const [command,id,app,model] = process.argv.slice(2);
assert(/^[a-z0-9][a-z0-9.-]*$/.test(id || ''),'Use a release ID');
const folder = 'archive/'+id+'/';
const src = 'scripts/field/';
const cdn = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const channels = {app:'Cek Daun',beta:'Cek Daun Beta','mobile-test':'Cek Daun Test'};
function build() {
  assert(!fs.existsSync(folder),'Release already archived');
  for(const v of [app,model]) assert(/^\d+\.\d+\.\d+$/.test(v || ''),'Specify app and model versions');
  const config=json(src+'prompts.json'), heads=json(src+'trained-heads.json');
  for(const [key,cfg] of [['mobile',config.model],['siglip',config.compareModels.siglip]]) {
    for(const field of ['id','revision','dtype']) assert.equal(heads[key].model[field],cfg[field]);
    for(const plant of ['coffee','chili','tomato','mango','citrus','guava',...(key==='siglip'?['other']:[])]) assert(heads[key].heads[plant]?.w.length);
  }
  const binary = 'mobile-test/'+config.model.url.replace(/^\.\//,'');
  assert.equal(hash(fs.readFileSync(binary)),config.model.sha256);
  const immutable = 'encoders/'+config.model.sha256+'.onnx';
  fs.mkdirSync('encoders',{recursive:true});
  if(!fs.existsSync(immutable)) fs.copyFileSync(binary,immutable);
  assert.equal(hash(fs.readFileSync(immutable)),config.model.sha256);
  config.model.url='../../'+immutable;
  fs.mkdirSync(folder,{recursive:true});
  write(folder+'prompts.json',config);
  for(const f of ['trained-heads.json','trained-score.js','checker.js','style.css','vision.js','mobile.js','updates.js']) write(folder+f,read(src+f));
  for(const f of ['verdict.js','quality.js','texts-id.js']) write(folder+f,read('src/'+f));
  for(const f of ['coffee.jpg','tomato.jpg','chili.jpg']) fs.copyFileSync('trained/'+f,folder+f);
  for(const f of ['mango.webp','guava.webp','citrus.webp','other.webp']) fs.copyFileSync(src+f,folder+f);
  for(const f of ['icon-192.png','icon-512.png']) fs.copyFileSync('app/icons/'+f,folder+f);
  const files=fs.readdirSync(folder);
  const info={release:id,app,model,date:new Date().toISOString().slice(0,10),quick:config.model.sha256,detailed:config.compareModels.siglip.revision,heads:hash(read(folder+'trained-heads.json'))};
  for(const [channel,name] of Object.entries({...channels,archive:'Cek Daun '+id})) {
    const archived=channel==='archive', base=archived?'./':'../'+folder;
    const target=archived?folder:folder+'channels/'+channel+'/';
    fs.mkdirSync(target,{recursive:true});
    const manifest={...json(src+'manifest.webmanifest'),name,short_name:name,start_url:channel==='mobile-test'?'./index.html':'./'};
    for(const icon of manifest.icons) icon.src=base+icon.src.split('/').at(-1);
    const html=read(src+'index.html').replaceAll('BASE/',base).replaceAll('CHANNEL_NAME',name)
      .replaceAll('RELEASE_ID',id).replace('APP_VERSION',app).replace('MODEL_VERSION',model).replace('RELEASE_DATE',info.date)
      .replace('ARCHIVES/',archived?'../':'../archive/').replace('STABLE/',archived?'../../app/':'../app/');
    assert(html.includes(cdn));
    write(target+'index.html',html);
    write(target+'manifest.webmanifest',manifest);
    write(target+'release.json',{...info,channel});
    const shell=['index.html','manifest.webmanifest',cdn,...files.map(f=>base+f)];
    write(target+'sw.js','const release = '+JSON.stringify(id)+', files = '+JSON.stringify(shell)+';\n'+read('scripts/worker-template.js'));
  }
  const sums={};
  for(const file of fs.readdirSync(folder,{recursive:true})) if(fs.statSync(folder+file).isFile()) sums[file]=hash(fs.readFileSync(folder+file));
  write(folder+'checksums.json',sums);
}
function publish(channel) {
  const source=folder+'channels/'+channel+'/';
  const sums=json(folder+'checksums.json');
  for(const [file,digest] of Object.entries(sums)) {
    const bytes=fs.readFileSync(folder+file);
    assert.equal(hash(bytes),digest,'Archive changed: '+file);
  }
  const info=json(source+'release.json');
  assert.equal(hash(fs.readFileSync('encoders/'+info.quick+'.onnx')),info.quick);
  fs.mkdirSync(channel,{recursive:true});
  for(const f of ['index.html','sw.js','release.json','manifest.webmanifest']) fs.copyFileSync(source+f,channel+'/'+f);
}
if(command==='beta') {build();publish('beta');}
else if(command==='promote'||command==='rollback') {
  if(command==='promote') assert.equal(json('beta/release.json').release,id,'Promote the tested beta only');
  publish('app');publish('mobile-test');
} else throw Error('Use beta, promote or rollback');
const ids=fs.readdirSync('archive').filter(f=>fs.existsSync('archive/'+f+'/checksums.json')).sort().reverse();
write('archive/index.html',`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cek Daun · Archive</title>
<style>body{max-width:38rem;margin:8vh auto;padding:1rem;font:18px/1.7 system-ui;color:#173e2e;background:#faf8ef}a{color:inherit}li{margin:.6rem 0}</style>
<a href="../app/">Current app</a> · <a href="../beta/">Beta</a><h1>Previous versions</h1>
<ul>${ids.map(i=>{const v=json('archive/'+i+'/release.json');return '<li><a href="'+i+'/">'+i+'</a> · App '+v.app+' · Model '+v.model+' · '+v.date+'</li>'}).join('')}
<li><a href="../mobile-backup/">Six trained crops</a></li><li><a href="../trained/">Three trained crops</a></li>
<li><a href="../test-page/">Original CLIP and SigLIP</a></li><li><a href="legacy-clip/">Original CLIP app</a></li></ul>`);
