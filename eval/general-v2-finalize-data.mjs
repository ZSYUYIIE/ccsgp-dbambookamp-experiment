import fs from 'node:fs';import {createHash} from 'node:crypto';
const dir='results/general-v2/',read=p=>JSON.parse(fs.readFileSync(p)),hash=s=>createHash('sha256').update(s).digest('hex');
for(const [species] of read(dir+'protocol.json').plan){
 const p=dir+species+'-sample.json',g=read(p);
 const clean=Object.values(Object.groupBy(g,r=>r.label)).flatMap(a=>a.sort((a,b)=>hash('coverage-cap'+a.sha256).localeCompare(hash('coverage-cap'+b.sha256))).slice(0,40));
 fs.writeFileSync(p,JSON.stringify(clean));
}
fs.writeFileSync(dir+'amendments.json',JSON.stringify({reason:'Data quality checks before fitting',changes:[
 'Discard any source without both healthy and damaged records.',
 'Keep all new training-source images in fitting, using existing development species for hyperparameter validation.',
 'Limit each source condition to 40 photos using a fixed hash.',
 'Report full calibration and softening-only candidates alongside uncalibrated scores, with no final-test selection.'
]},null,2));
