'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('src/activeExperiment.js','utf8');
const solve=Function(source+'\nreturn solveActiveExperiment')();
const spec=JSON.parse(fs.readFileSync('examples/devices/active-experiment.json','utf8'));
const run=p=>solve(JSON.stringify(p));
const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-12,actual+' ≠ '+expected);
const baseline=run(spec);
assert.deepEqual(baseline.conditions,spec);
assert.deepEqual(baseline.rows.map(row=>row.id),['cool','hot','hot_repeat','reference_repeat']);
const [cool,hot,repeat,reference]=baseline.rows;
assert.equal(cool.expected,98);
assert.equal(hot.expected,104);
assert.equal(reference.expected,100);
near(cool.information,Math.log(5)/2);
near(hot.information,Math.log(1+4/(1/4+1))/2);
near(repeat.information,Math.log(1+4/(1/4+1+4))/2);
near(hot.predictiveSigma,Math.sqrt(4.2));
assert.equal(reference.information,0);
assert.equal(reference.predictiveSigma,1);
assert(hot.information<hot.initialInformation && repeat.information<hot.information);
assert.equal(run({...spec,candidates:spec.candidates.map(c=>c.id==='hot'?{...c,cost:.25}:c)}).rows[0].id,'hot');
assert.throws(()=>run({...spec,uncertaintyFactor:undefined}),{message:'uncertaintyFactor'});
for(const key of ['settings','cost','noiseSigma','sensitivity']){
 const candidates=spec.candidates.map((c,i)=>i===1?{...c,[key]:undefined}:c);
 assert.throws(()=>run({...spec,candidates}),{message:'candidates.1.'+key});
}
assert.throws(()=>run({...spec,candidates:[spec.candidates[0],spec.candidates[0]]}),{message:'candidates.id'});

// Independently update a full physical covariance matrix with a correlated prior.
const correlated=run({...spec,uncertaintyFactor:[[2,1],[1,3]]});
const responses=new Map(spec.candidates.map(c=>[c.id,c]));
let covariance=[[5,5],[5,10]];
for(const row of correlated.rows){
 const {sensitivity,noiseSigma}=responses.get(row.id);
 const projected=covariance.map(([a,b])=>a*sensitivity[0]+b*sensitivity[1]);
 const variance=projected[0]*sensitivity[0]+projected[1]*sensitivity[1];
 near(row.information,Math.log(1+variance/noiseSigma**2)/2);
 covariance=covariance.map((r,i)=>r.map((v,j)=>v-projected[i]*projected[j]/(variance+noiseSigma**2)));
}
const aligned={...spec,candidates:[spec.candidates[1],spec.candidates[3]].map(c=>({...c,
 noiseSigma:1e-12,cost:1,sensitivity:[0,1]}))};
const precise=run(aligned);
near(precise.rows[1].information,Math.log(2)/2);
assert.deepEqual(precise.rows.map(r=>r.id),['hot','cool']);
console.log('Active experiment selection, covariance updates, redundant measurements and cost ranking passed');
