import fs from 'node:fs';
const rows=JSON.parse(fs.readFileSync('results/multi/organized.json'));
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const groups=Object.groupBy(rows,r=>r.displayPlant);
let html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Plant photo library</title><style>body{font:17px/1.5 system-ui;background:#faf8ef;color:#173e2e;max-width:1050px;margin:40px auto;padding:0 20px}a{color:inherit}section{border-top:1px solid #c9cdbd;padding:24px 0}img{width:100%;height:auto}td,th{text-align:left;padding:8px 20px 8px 0}summary{cursor:pointer}small{display:block}h1{line-height:1.2}</style><h1>Plant photo library</h1><p>6 plants · '+rows.length+' photos</p><p>Public dataset labels are grouped into Healthy and Stressed or damaged. The original labels are preserved in the photo index.</p><p><a href="photo-index.csv">Open photo index CSV</a></p>';
for(const [plant,g] of Object.entries(groups)){
 const link=encodeURIComponent(plant);
 html+='<section><h2>'+escape(plant)+'</h2><table><tr><th>Condition</th><th>Photos</th></tr>';
 for(const label of ['Healthy','Stressed or damaged'])html+='<tr><td><a href="'+link+'/'+encodeURIComponent(label)+'/">'+label+'</a></td><td>'+g.filter(r=>r.displayLabel===label).length+'</td></tr>';
 html+='</table><details><summary>Preview healthy and damaged leaves</summary><small>Healthy in the first two rows. Stressed or damaged in the next two rows.</small><img alt="'+escape(plant)+' labelled examples" src="'+link+'/PREVIEW.jpg"></details></section>';
}
html+='</html>';
fs.writeFileSync('data/organized/index.html',html);
