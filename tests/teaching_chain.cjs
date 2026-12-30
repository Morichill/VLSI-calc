'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveTeachingChain:solve}=require('../src/teachingChain');
const demo=require('../examples/training/teaching-chain.json');
const run=change=>{
 const input=structuredClone(demo);
 change(input);
 return solve(JSON.stringify(input));
};
const normal=run(()=>{}),thin=demo.variants[0],cap=demo.variants[1];
assert.deepEqual(normal.assessment,{
 status:'complete',pending:[],layer:'oxide',targetNm:60,toleranceNm:2,within:true,measuredNm:60
});
assert.equal(normal.layers[0].thicknessNm,60);
assert.deepEqual(normal.completed,thin.sequence);
assert.deepEqual(solve(JSON.stringify(normal)),normal);
const capped=run(s=>{s.activeVariant=cap.id});
assert.deepEqual(capped.layers.map(v=>[v.id,v.thicknessNm]),[['oxide',110],['cap',25]]);
assert.equal(capped.assessment.status,'complete');

const missing=run(s=>{s.variants[0].sequence=['etch-oxide','deposit-oxide']});
assert.equal(missing.blocked.reason,'missing-layer');
assert.equal(missing.blocked.reference,'oxide');
assert.equal(missing.rows.length,1);
assert.deepEqual(missing.layers,[]);
assert.deepEqual(missing.completed,[]);
assert.equal(missing.transitions[0].allowed,true);
const prerequisites=run(s=>{s.variants[0].sequence=['deposit-oxide','deposit-cap']});
assert.equal(prerequisites.blocked.reason,'missing-step');
assert.equal(prerequisites.blocked.reference,'etch-oxide');
assert.equal(prerequisites.layers[0].thicknessNm,100);
const covered=run(s=>{
 s.steps[2].requires=[];
 s.variants[0].sequence=['deposit-oxide','deposit-cap','etch-oxide'];
});
assert.equal(covered.blocked.reason,'layer-covered');
assert.equal(covered.blocked.reference,'cap');
assert.equal(covered.layers[0].thicknessNm,100);
const tooDeep=run(s=>{s.variants[0].parameters['etch-oxide']=101});
assert.equal(tooDeep.blocked.reason,'etch-too-deep');
assert.deepEqual(tooDeep.completed,['deposit-oxide']);
assert.equal(tooDeep.layers[0].thicknessNm,100);
const fullRemoval=run(s=>{s.variants[0].parameters['etch-oxide']=100});
assert.deepEqual(fullRemoval.layers,[]);
assert.equal(fullRemoval.rows[1].afterNm,0);
assert.equal(fullRemoval.assessment.status,'outside-tolerance');
assert.equal(fullRemoval.assessment.measuredNm,null);

const boundary=run(s=>{s.variants[0].parameters['etch-oxide']=42});
assert.equal(boundary.assessment.status,'complete');
assert.equal(run(s=>{s.variants[0].parameters['etch-oxide']=42.001}).assessment.status,'outside-tolerance');
const decimal=run(s=>{
 s.variants[0].parameters['deposit-oxide']=.3;
 s.variants[0].parameters['etch-oxide']=.1;
 s.variants[0].criterion={layer:'oxide',targetNm:.2,toleranceNm:0};
});
assert.equal(decimal.assessment.within,true);
const initial=run(s=>{
 s.initial.layers=[{id:'oxide',material:'SiO2',thicknessNm:100}];
 s.variants[0].sequence=['etch-oxide'];
});
assert.equal(initial.assessment.measuredNm,60);
assert.deepEqual(initial.assessment.pending,['deposit-oxide']);

assert.throws(()=>run(s=>{delete s.variants[1].parameters['etch-oxide']}),{
 message:'variants[1].parameters.etch-oxide'
});
assert.throws(()=>run(s=>{delete s.variants[0].criterion.toleranceNm}),{
 message:'variants[0].criterion.toleranceNm'
});
assert.throws(()=>run(s=>{delete s.initial.substrate}),{message:'initial.substrate.material'});
assert.throws(()=>run(s=>{
 s.steps[0].requires=['etch-oxide'];
 s.steps[1].requires=['deposit-oxide'];
}),{message:'steps.requires.cycle'});
assert.throws(()=>run(s=>{s.variants[0].sequence=['no-step']}),{message:'variants[0].sequence[0]'});
assert.throws(()=>run(s=>{s.units.thickness='um'}),{message:'units.thickness'});

if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(normal));
console.log('Teaching chain variants, exposed-layer rules, tolerance, immutable stopped state and replay passed');
