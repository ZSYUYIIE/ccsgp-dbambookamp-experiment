// Two-parameter monotone calibration. Regularization and bounds fixed before evaluation.
import assert from 'node:assert/strict';
export const sigmoid=z=>z>=0?1/(1+Math.exp(-z)):Math.exp(z)/(1+Math.exp(z));
export const raw=(h,x)=>x.reduce((s,v,i)=>s+v*h.w[i],h.b)/h.temperature;
export const fold=(h,{a,b})=>({...h,w:h.w.map(v=>v*a),b:a*h.b+b*h.temperature});
export const loss=(z,y)=>Math.max(z,0)-z*y+Math.log1p(Math.exp(-Math.abs(z)));
export function calibrate(validation,extra,softenOnly=false){
 const cells=[validation,extra].flatMap(rows=>[0,1].map(y=>rows.filter(r=>r.y===y)));
 assert(cells.every(c=>c.length>0));
 const data=cells.flatMap(c=>c.map(r=>({...r,weight:0.25/c.length})));
 const objective=(a,b)=>data.reduce((s,r)=>s+r.weight*loss(a*r.z+b,r.y),.01*(a-1)**2+.005*b*b);
 let a=1,b=0;
 // Minimise along each coordinate by bisecting its monotone derivative.
 for(let step=0;step<250;step++){
  const before=objective(a,b);
  for(const slope of softenOnly ? [true] : [true,false]){
   let lo=slope ? .08 : -4,hi=softenOnly ? 1 : 4;
   for(let i=0;i<44;i++){
    const m=(lo+hi)/2;
    let grad=slope ? .02*(m-1) : .01*m;
    for(const {weight,z,y} of data)grad+=weight*(sigmoid(slope?m*z+b:a*z+m)-y)*(slope?z:1);
    if(grad<0)lo=m;else hi=m;
   }
   if(slope)a=(lo+hi)/2;else b=(lo+hi)/2;
  }
  assert(objective(a,b)<=before+1e-10);
  if(before-objective(a,b)<1e-12)break;
 }
 assert(Number.isFinite(a+b)&&a>0);
 return {a,b};
}
