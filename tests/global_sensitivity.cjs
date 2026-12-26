'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const body=['research','globalSensitivity'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [parse,solve]=Function('strings','$','labCheck',body+'\nreturn [readGlobalSensitivity,solveGlobalSensitivity]')({},()=>({}),assert);
const raw=fs.readFileSync('examples/devices/global-sensitivity.json','utf8');
const spec=parse(raw),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,budget:undefined}),{message:'budget'});
assert.throws(()=>run({...spec,budget:100}),{message:'budget'});
assert.throws(()=>run({...spec,inputs:undefined}),{message:'inputs'});
assert.throws(()=>run({...spec,model:{...spec.model,terms:[{coefficient:0,powers:[1,0,0]}]}}),{message:'constant response'});
const r=solve(raw);
assert.deepEqual(r,solve(raw));
assert.equal(r.sampleLayout.evaluations,16384);
assert.equal(r.rows.length,2048);
assert.deepEqual(r.sampleLayout.pairs,[['thickness','bias'],['thickness','dose'],['bias','dose']]);
assert.equal(r.variance>0,true);
for(const [i,metric] of r.main.entries()){
 const exact=[1,4,9][i]/14;
 for(const x of [metric.first,metric.total]){
  assert(Math.abs(x.estimate-exact)<.04);
  assert(x.low<exact&&x.high>exact);
 }
}
assert(r.interactions.every(v=>Math.abs(v.estimate)<1e-14&&v.low<=0&&v.high>=0));
for(const row of r.rows.slice(0,20)){
 const expected=row.b_thickness+2*row.b_bias+3*row.a_dose-r.sampleLayout.responseAnchor;
 assert(Math.abs(row.y_pair_1-expected)<1e-14);
}
const mixed=run({...spec,model:{...spec.model,terms:[{coefficient:2,powers:[1,1,0]},{coefficient:1,powers:[0,0,1]}]}});
assert(Math.abs(mixed.interactions[0].estimate-4/7)<.09);
assert(mixed.interactions[0].low>0);
assert(Math.abs(mixed.interactions[1].estimate)<1e-14);
assert(Math.abs(mixed.interactions[2].estimate)<1e-14);
const revised=run({...spec,budget:8201,model:{...spec.model,offset:1e30}});
assert.equal(revised.sampleLayout.evaluations,8200);
assert(revised.rows.some(row=>row.yA!==0));
console.log('Sobol indices match additive and interaction references within sampling error; bootstrap and budget passed');
