// Offline integration test with local copies of the browser dependencies and pinned weights.
const {chromium}=require('playwright');
const fs=require('fs'), http=require('http'),path=require('path'),assert=require('node:assert/strict');
const config=require('../lab/prompts.json');
const root=process.cwd();
const types={'.css':'text/css','.wasm':'application/wasm','.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const file=path.resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
 fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},locale:'en-US'});
 const seen=new Set();
 let offline=false;
 await ctx.route(/^https:\/\//,async route=>{
  const url=new URL(route.request().url());
  if(offline)return route.abort();
  let f;
  if(url.hostname==='huggingface.co'){
   const rel=url.pathname.split('/resolve/'+model.revision+'/')[1];
   seen.add(rel);
   f='node_modules/@huggingface/transformers/.cache/'+model.id+'/'+model.revision+'/'+rel;
  }else{
   const file=path.basename(url.pathname);
   f=(file.startsWith('transformers')?'node_modules/@huggingface/transformers/dist/':'node_modules/onnxruntime-web/dist/')+file;
  }
  if(!fs.existsSync(f)){console.log('missing',url.href);return route.abort()}
  await route.fulfill({path:f,contentType:types[path.extname(f)]||'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'}});
 });
 const page=await ctx.newPage();
 page.on('pageerror',e=>console.log(e.message));
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,250))});
 page.setDefaultTimeout(60000);
 // Seed only the three vision assets from disk. Avoid sending 89 MB through CDP.
 await page.goto('http://127.0.0.1:'+server.address().port+'/lab/prompts.json');
 for (const model of [config.model,config.compareModels.siglip]) await page.evaluate(async m=>{
  const cache=await caches.open('transformers-cache');
  for(const f of ['config.json','preprocessor_config.json','onnx/vision_model_quantized.onnx']){
   const r=await fetch('/node_modules/@huggingface/transformers/.cache/'+m.id+'/'+m.revision+'/'+f);
   if(!r.ok)throw Error(f);
   await cache.put('https://huggingface.co/'+m.id+'/resolve/'+m.revision+'/'+f,r);
  }
 },model);
 await page.goto('http://127.0.0.1:'+server.address().port+'/lab/');
 await page.getByText('Ready to check',{exact:true}).waitFor();
 console.log([...seen]);
 assert(![...seen].some(f=>/tokenizer|text_model/.test(f)));
 assert.equal(seen.size,0);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,...[...document.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth).map(e=>e.tagName+e.id)]));
 offline=true;await ctx.setOffline(true);
 await page.reload();
 await page.getByText('Ready to check',{exact:true}).waitFor();
 const rows=[...require('../results/multicrop/splits.json'),...require('../results/orchard.json')];
 const paths=new Map(require('../data/multicrop/manifest.json').map(r=>[r.sha256,r.path]));
 for(const mode of ['siglip','clip']){
 await page.locator('#mode').selectOption(mode);
 await page.getByText('Ready to check',{exact:true}).waitFor();
 for(const name of ['coffee','tomato','chili','mango','guava','citrus']){
  await page.locator('[value='+name+']').check({force:true});
  const files=rows.filter(r=>r.species===name&&r.split==='test').slice(0,5).map(r=>'data/multicrop/'+(paths.get(r.sha256)||'photos/'+r.file));
  await page.locator('#multiple').setInputFiles(files);
  await page.getByText('Ready to check',{exact:true}).waitFor();
  const scores=await page.locator('article').filter({hasText:name+'-'}).filter({hasText:mode==='clip'?'Quick check':'Detailed check'}).locator('.score').count();
  console.log(mode,name,scores);
  assert(scores>=3);
  assert(!(await page.locator('#list').innerText()).includes('NaN'));
 }
 }
 assert.equal(seen.size,0);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());

