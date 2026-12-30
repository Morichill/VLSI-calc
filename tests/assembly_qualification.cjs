'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveAssemblyQualification: solve}=require('../src/assemblyQualification');
const demo=require('../examples/exchange/assembly-qualification.json');
const result=solve(JSON.stringify(demo));
const run=change=>{
 const input=structuredClone(demo);
 change(input);
 return solve(JSON.stringify(input));
};
const cell=(report,lot,stage,group)=>report.rows.find(
 row=>row.lotId===lot&&row.stage===stage&&row.group===group);

assert.deepEqual(result.summaries.map(({id,status,gate})=>[id,status,gate]),[
 ['LOT-A','completed',null],['LOT-B','stopped','storage'],['LOT-C','in-progress','baseline']
]);
assert.equal(result.rows.length,18);
assert.deepEqual(result.summaries[1].stages.map(step=>step.status),['passed','stopped','blocked']);
const blocked=cell(result,'LOT-B','final-read','stress');
assert.equal(blocked.observed,0);
assert.equal(blocked.excluded,1);
assert.equal(blocked.blockedBy,'storage');
assert.equal(blocked.reason,'previous-stop');
assert.equal(cell(result,'LOT-C','storage','stress').reason,'previous-incomplete');
assert.equal(cell(result,'LOT-B','storage','stress').reason,'failure-limit');
assert.deepEqual(solve(JSON.stringify(result)),result);
assert.deepEqual(run(spec=>{
 for(const lot of spec.lots)lot.observations.push(...lot.observations);
}),result);
assert.deepEqual(run(spec=>{
 for(const lot of spec.lots)lot.observations.reverse();
}).rows,result.rows);

const fixed=run(spec=>{
 spec.stages[1].criteria[0].maxFailures=1;
 spec.lots[1].observations.push({stage:'storage',group:'stress',sample:'B2',outcome:'pass'});
});
assert.equal(cell(fixed,'LOT-B','storage','stress').status,'passed');
assert.equal(cell(fixed,'LOT-B','final-read','stress').observed,1);
assert.equal(fixed.summaries[1].gate,'final-read');
assert.equal(fixed.summaries[1].status,'in-progress');
const planned=run(spec=>{spec.lots[0].observations=[]});
assert.equal(planned.summaries[0].status,'planned');
assert.equal(cell(planned,'LOT-A','baseline','stress').status,'pending');
assert.equal(cell(planned,'LOT-A','storage','stress').status,'blocked');

assert.throws(()=>run(s=>{delete s.stages[1].criteria[0].minObservations}),{
 message:'stages[1].criteria[0].minObservations'
});
assert.throws(()=>run(s=>{delete s.stages[1].criteria[0].condition.temperature.value}),{
 message:'stages[1].criteria[0].condition.temperature.value'
});
assert.throws(()=>run(s=>{s.stages[0].criteria[0].condition.exposure={value:1.5,unit:'cycles'}}),{
 message:'stages[0].criteria[0].condition.exposure.value'
});
assert.throws(()=>run(s=>{s.lots[0].observations.push({...s.lots[0].observations[0],outcome:'fail'})}),{
 message:'lots[0].observations[9].outcome'
});
assert.throws(()=>run(s=>{s.lots[0].observations[8].sample='A1'}),{
 message:'lots[0].observations[8].group'
});
assert.throws(()=>run(s=>{s.lots[0].observations[0].stage='unknown'}),{
 message:'lots[0].observations[0].stage'
});
assert.throws(()=>run(s=>{s.lots[1].id='LOT-A'}),{message:'lots[1].id'});
assert.throws(()=>run(s=>{s.groups[1].role='test'}),{message:'groups.roles'});

// Twelve lots by eight stages by two groups exercise the complete 192-cell matrix.
const large=run(spec=>{
 spec.stages=Array.from({length:8},(_,i)=>({...spec.stages[0],id:'stage-'+i}));
 spec.lots=Array.from({length:12},(_,i)=>({id:'lot-'+i,observations:spec.stages.flatMap(stage=>
  demo.lots[0].observations.slice(0,3).map(row=>({...row,stage:stage.id})))}));
});
const largeFile=JSON.stringify(large,null,2);
assert.equal(large.rows.length,192);
assert(Buffer.byteLength(largeFile)>48000);
assert.deepEqual(solve(largeFile),large);
assert.throws(()=>solve(' '.repeat(384001)),{message:'size'});

if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(result));
console.log('Assembly qualification criteria, stage gates, idempotent observations and full matrix exchange passed');
