import assert from 'node:assert/strict';import {fitLogistic} from './trained-layer.mjs';import {raw} from './probability-scale.mjs';
const X=[[-2],[-1],[.3],[1],[2]],y=[0,0,1,1,1],opts={maxSteps:300,lambda:.1};
const a=fitLogistic(X,y,opts),b=fitLogistic(X,y,{...opts,sampleWeights:X.map(()=>1)});
assert.deepEqual(a,b);
const w=[1,1,1,1,1],c=fitLogistic(X,y,{...opts,sampleWeights:w.map(v=>v*23)});
for(const x of X)assert(Math.abs(raw({...a,temperature:1},x)-raw({...c,temperature:1},x))<1e-8);
assert.throws(()=>fitLogistic(X,y,{sampleWeights:[1]}));
assert.throws(()=>fitLogistic(X,y,{sampleWeights:[1,1,0,1,1]}));
console.log('Uniform weights reproduce old fit exactly. Scaling weights preserves the fit.');
