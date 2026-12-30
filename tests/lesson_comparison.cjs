'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveLessonComparison:solve}=require('../src/lessonComparison');
const example=require('../examples/training/lesson-model-comparison.json');
const run=change=>{
 const input=structuredClone(example);
 change(input);
 return solve(JSON.stringify(input));
};
const result=run(()=>{});
assert.deepEqual(result.range,{start:0,end:300,clipped:true});
assert.equal(result.rows.length,31);
assert.equal(result.models.a.xUnit,'min');
assert.equal(result.models.b.xUnit,'s');
assert.deepEqual(result.regions,[
 {within:true,from:0,to:20,points:3},{within:false,from:30,to:300,points:28}
]);
assert.equal(result.rows[0].a,0);
assert.equal(result.rows[0].b,2);
assert.equal(result.rows.at(-1).a,Math.sqrt(10800)-100);
assert.equal(result.rows.at(-1).b,Math.sqrt(904));
assert.deepEqual(solve(JSON.stringify(result)),result);

const same=run(s=>{s.models.b=s.models.a});
assert.equal(same.summary.matching,31);
assert.equal(same.summary.maxAbsolute,0);
assert(same.rows.every(row=>row.delta===0&&row.within));
const changedUnits=run(s=>{
 s.axis.unit='min';s.axis.end=6;
 s.observable.unit='µm';s.tolerance=.008;
});
assert.deepEqual(changedUnits.range,{start:0,end:5,clipped:true});
assert.equal(changedUnits.summary.matching,result.summary.matching);
for(let i=0;i<changedUnits.rows.length;i++){
 assert(Math.abs(changedUnits.rows[i].x*60-result.rows[i].x)<1e-12);
 assert(Math.abs(changedUnits.rows[i].delta*1000-result.rows[i].delta)<1e-12);
}
const symmetry=run(s=>{[s.models.a,s.models.b]=[s.models.b,s.models.a]});
assert.equal(symmetry.summary.maxAbsolute,result.summary.maxAbsolute);
assert(symmetry.rows.every((row,i)=>row.delta===-result.rows[i].delta));
const narrowed=run(s=>{s.axis.end=20});
assert.equal(narrowed.summary.differing,0);
assert.throws(()=>run(s=>{delete s.observable.unit}),{message:'observable.unit'});
assert.throws(()=>run(s=>{s.observable.quantity='wrong'}),{message:'observable.quantity'});
assert.throws(()=>run(s=>{s.axis.unit='nm'}),{message:'axis.unit'});
assert.throws(()=>run(s=>{s.models.b=13}),{message:'models.compatibility'}); // Power is not time.
assert.throws(()=>run(s=>{s.axis.start=500;s.axis.end=600}),{message:'axis.overlap'});
assert.throws(()=>run(s=>{s.axis.start=300;s.axis.end=310}),{message:'axis.overlap'});
assert.throws(()=>run(s=>{s.intervals=20.1}),{message:'intervals'});
assert.throws(()=>run(s=>{s.tolerance=-1}),{message:'tolerance'});
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(result));
console.log('Common domain, unit conversions, comparison with itself and agreement bands passed');
