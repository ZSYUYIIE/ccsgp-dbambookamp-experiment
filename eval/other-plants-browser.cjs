const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('assert/strict');
const root=process.cwd(),types={'.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.html':'text/html','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x'),f=path.resolve('.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},locale:'en-US'}),page=await ctx.newPage();
 const errors=[],requests=[],preds=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,180))});
 ctx.on('request',r=>requests.push(r.url()));
 page.setDefaultTimeout(120000);
 const base='http://127.0.0.1:'+server.address().port;
 const sigma=require('../mobile-test/trained-heads.json').siglip.model;
 // Seed only large SigLIP weights. MobileNet and runtimes use their real download paths.
 await page.goto(base+'/mobile-test/prompts.json');
 await page.evaluate(async cfg=>{
 const c=await caches.open('transformers-cache');
 for(const f of ['config.json','preprocessor_config.json','onnx/vision_model_quantized.onnx']){
 const res=await fetch('/node_modules/@huggingface/transformers/.cache/'+cfg.id+'/'+cfg.revision+'/'+f);
 if(!res.ok)throw Error(f);
 await c.put('https://huggingface.co/'+cfg.id+'/resolve/'+cfg.revision+'/'+f,res);
 }
 },sigma);
 await page.goto(base+'/mobile-test/');
 await page.getByRole('button',{name:/Download/}).click();
 await page.getByText('Ready to check',{exact:true}).waitFor();
 console.log('MobileNet first download ready');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const rows=[...require('../results/multicrop/splits.json'),...require('../results/orchard.json')],paths=new Map(require('../data/multicrop/manifest.json').map(r=>[r.sha256,r.path]));
 const parityRows=[];
 for(const mode of ['mobile','siglip']){
 await page.locator('#mode').selectOption(mode);
 await page.getByText('Ready to check',{exact:true}).waitFor();
 for(const name of ['coffee','tomato','chili','mango','guava','citrus']){
 await page.locator('[value='+name+']').check({force:true});
 const sample=rows.filter(r=>r.species===name&&r.split==='test').slice(0,5);
 const files=sample.map(r=>'data/multicrop/'+(paths.get(r.sha256)||'photos/'+r.file));
 await page.locator('#multiple').setInputFiles(files);
 await page.getByText('Ready to check',{exact:true}).waitFor();
 const articles=page.locator('article').filter({hasText:name+'-'}).filter({hasText:mode==='mobile'?'Quick check':'Detailed check'});
 assert((await articles.locator('.score').count())>=3);
 console.log(mode,name,await articles.locator('.score').count());
 if(mode==='mobile'){
  const file=files[0],buf=fs.readFileSync(file).toString('base64');
  const actual=await page.evaluate(async({base64,plant})=>{
   const {RawImage}=await import('@huggingface/transformers');
   const cfg=await(await fetch('./prompts.json')).json();
   const {loadMobile}=await import('./mobile.js');
   const {trainedScores}=await import('./trained-score.js');
   const model=await loadMobile(cfg.model);
   try{
    const b=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    const {emb}=await model.embedImage(await RawImage.fromBlob(new Blob([b])));
    const bundle=await(await fetch('./trained-heads.json')).json();
    return trainedScores(emb,bundle.mobile.heads[plant]).healthy;
   }finally{await model.dispose()}
  },{base64:buf,plant:name});
  const bundle=require('../mobile-test/trained-heads.json').mobile;
  const emb=JSON.parse(fs.readFileSync('results/v2/'+sample[0].sha256)).emb,h=bundle.heads[name];
  const expected=1/(1+Math.exp(-(emb.reduce((s,v,i)=>s+v*h.w[i],h.b)/h.temperature)));
  parityRows.push({name,expected,actual,delta:Math.abs(expected-actual)});
 }
 }
 }
 await page.locator('#mode').selectOption('mobile');
 await page.getByText('Ready to check',{exact:true}).waitFor();
 await page.locator('[value=other]').check({force:true});
 await page.getByText('Ready to check',{exact:true}).waitFor();
 assert.equal(await page.locator('#mode').inputValue(),'siglip');
 assert(await page.locator('#mode option[value=mobile]').isDisabled());
 assert(await page.locator('#otherNote').isVisible());
 const generalRows=require('../results/general/outside-clean.json');
 await page.locator('#multiple').setInputFiles(generalRows.filter((r,i,a)=>a.findIndex(x=>x.species===r.species)===i).map(r=>r.local));
 await page.getByText('Ready to check',{exact:true}).waitFor();
 const otherResults=page.locator('article').filter({hasText:'Other plants'});
 assert((await otherResults.locator('.score').count())>=3);
 console.log('Other plants batch scored',await otherResults.locator('.score').count());
 await page.locator('[value=coffee]').check({force:true});
 assert(!(await page.locator('#mode option[value=mobile]').isDisabled()));
 assert(!(await page.locator('#otherNote').isVisible()));
 await page.screenshot({path:'results/other-plants-online.png',fullPage:true});
 fs.writeFileSync('results/mobile-test-parity.json',JSON.stringify(parityRows,null,2));
 console.log('Browser score drift',parityRows);
 const modeOptions=await page.locator('#mode').innerText();assert(modeOptions.includes('Detailed check'));
 await ctx.setOffline(true);
 await page.reload();await page.getByText('Ready to check',{exact:true}).waitFor();
 let offlineRows=0;
 for(const mode of ['mobile','siglip']){
 await page.locator('#mode').selectOption(mode);await page.getByText('Ready to check',{exact:true}).waitFor();
 await page.locator('[value=coffee]').check({force:true});
 const r=rows.find(r=>r.species==='coffee'&&r.split==='test');
 await page.locator('#files').setInputFiles('data/multicrop/'+paths.get(r.sha256));
 await page.getByText('Ready to check',{exact:true}).waitFor();
 assert.equal(await page.locator('.score').count(),3*++offlineRows);
 console.log('offline',mode,'scored');
 }
 await page.locator('[value=other]').check({force:true});
 await page.getByText('Ready to check',{exact:true}).waitFor();
 await page.locator('#files').setInputFiles(generalRows[0].local);
 await page.getByText('Ready to check',{exact:true}).waitFor();
 assert.equal(await page.locator('.score').count(),9);
 await page.locator('#lang').click();
 assert.equal(await page.locator('[value=other] + span').innerText(),'Tanaman lain');
 assert((await page.locator('#otherNote').innerText()).includes('Eksperimental'));
 assert((await page.locator('#mode').innerText()).includes('Cek mendalam'));
 assert(!requests.some(u=>/text_model|tokenizer/.test(u)));
 assert.deepEqual(errors,[]);
 console.log('Passed cold MobileNet download, six crops, language, model switches and offline scoring.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
