'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {readRadialAnneal,solveRadialAnneal}=require('../src/radialAnneal');
const raw=fs.readFileSync('examples/anneal/radial-budget.json','utf8');
const spec=readRadialAnneal(raw);
const solve=p=>solveRadialAnneal(JSON.stringify(p));
const near=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<=tol*Math.max(Math.abs(b),1));
const ref=solve(spec);
assert.throws(()=>readRadialAnneal(JSON.stringify({...spec,profile:[{timeS:0,centerK:1100},spec.profile[1]]})),
 {message:'profile.0.edgeK'});
assert.throws(()=>readRadialAnneal(JSON.stringify({...spec,profile:[spec.profile[0],spec.profile[0]]})),
 {message:'profile.1.timeS'});
assert.deepEqual(ref.rows[0],{radiusMm:0,temperatureK:1100,equivalentS:120});
near(ref.rows.at(-1).equivalentS,33.83664244607333);
const flat=solve({...spec,profile:spec.profile.map((p,i)=>({...p,centerK:900+i*200,edgeK:900+i*200}))});
assert(flat.rows.every(row=>row.equivalentS===flat.rows[0].equivalentS));
const curve={...spec,profile:[{timeS:0,centerK:900,edgeK:850},{timeS:120,centerK:1200,edgeK:1000}]};
const result=solve(curve);
const f=T=>Math.exp(1.2/8.617333262e-5*(1/1100-1/T));
let sum=f(850)+f(1000);
for(let i=1;i<2000;i++)sum+=(i%2?4:2)*f(850+150*i/2000);
near(result.rows.at(-1).equivalentS,120*sum/6000);
assert(solve({...curve,activationEv:0}).rows.every(row=>row.equivalentS===120));
console.log('Radial anneal schema, uniform ramps, Arrhenius limit and independent quadrature passed');
