import assert from 'node:assert/strict';
import {raw,sigmoid,calibrate,fold,loss} from './probability-scale.mjs';
import {trainedScores} from '../trained/trained-score.js';
const h={w:[3,-2],b:-5,temperature:2};
const val=[{z:-4,y:0},{z:-3,y:0},{z:-2,y:1},{z:-1,y:1}];
const p=calibrate(val,val);
assert(p.a>0&&p.b>0);
assert.deepEqual(p,calibrate(val,val));
assert.throws(()=>calibrate(val,[]));
assert(Number.isFinite(loss(10000,0)));
assert(Number.isFinite(loss(-10000,1)));
const duplicatePositive=[...val,...val.filter(r=>r.y)];
const q=calibrate(val,duplicatePositive);
assert(Math.abs(q.a-p.a)<1e-8&&Math.abs(q.b-p.b)<1e-8);
const updated=fold(h,p);
let previous=-1;
for(let i=-200;i<=200;i++){
 const x=[i/10,0],expected=sigmoid(p.a*raw(h,x)+p.b);
 const actual=trainedScores(x,updated);
 assert(Math.abs(expected-actual.healthy)<1e-10);
 assert(actual.healthy>=previous);
 assert.equal(actual.stressed+actual.healthy,1);
 previous=actual.healthy;
}
assert.deepEqual(h,{w:[3,-2],b:-5,temperature:2});
console.log('Monotone scaling, class weighting, stable losses and browser folding passed.');
