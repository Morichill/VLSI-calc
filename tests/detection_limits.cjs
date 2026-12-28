'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const solve=Function(fs.readFileSync('src/detectionLimits.js','utf8')+'\nreturn solveDetectionLimits')();
const spec=JSON.parse(fs.readFileSync('examples/devices/detection-limits.json','utf8'));
const run=p=>solve(JSON.stringify(p));
const r=run(spec);
assert(Math.abs(r.summary[0].mean-3)<1e-12);
assert.equal(r.summary[1].mean,null);
assert.deepEqual(r.rows.slice(0,4).map(({censor,value,lower,upper})=>[censor,value,lower,upper]),
 [['left',null,null,1],['exact',2,2,2],['exact',4,4,4],['right',null,5,null]]);
assert.deepEqual(run(r),r);
assert.deepEqual(run(r.conditions),r);
assert.throws(()=>run({...spec,channels:[{...spec.channels[0],sigma:undefined}]}),{message:'channels.0.sigma'});
assert.throws(()=>run({...spec,channels:[{...spec.channels[0],samples:[{censor:'exact',value:0}]}]}),
 {message:'channels.0.samples.0.value'});
const far=run({...spec,channels:[{...spec.channels[0],sigma:1e-10,samples:[{censor:'left'},{censor:'right'}]}]});
assert(Math.abs(far.summary[0].mean-3)<1e-12);
console.log('Detection limits, known-sigma likelihood, tail stability and repeat import passed');
