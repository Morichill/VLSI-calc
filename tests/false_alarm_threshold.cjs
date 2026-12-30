'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const demo=require('../examples/exchange/false-alarm-threshold.json');
const {solveFalseAlarmThreshold:solve}=require('../src/falseAlarmThreshold');
const run=change=>{
 const input=structuredClone(demo);
 change(input);
 return solve(JSON.stringify(input));
};
const baseline=run(()=>{});
assert.equal(baseline.selection.threshold,.4);
assert.deepEqual(baseline.partitions.validation,{lots:['HOLDOUT'],good:4,failed:4});
assert.deepEqual(baseline.selection.validation,{
 falseAlarms:2,misses:1,trueNegative:2,truePositive:3,falseAlarmRate:.5,missRate:.25,totalCost:5,meanCost:.625
});
assert.deepEqual(baseline.curve.map(row=>row.threshold),[null,.1,.2,.4,.7,.8,.9,null]);
assert.equal(baseline.selection.calibration.misses,0);
assert.deepEqual(solve(JSON.stringify(baseline)),baseline);
assert.deepEqual(solve(JSON.stringify({format:baseline.format,conditions:baseline.conditions,selection:{threshold:123}})),baseline);

const holdoutChanged=run(input=>{
 for(const row of input.lots[2].observations)row.value+=100;
});
assert.equal(holdoutChanged.selection.threshold,.4);
assert.deepEqual(holdoutChanged.curve.map(({threshold,calibration})=>[threshold,calibration]),
 baseline.curve.map(({threshold,calibration})=>[threshold,calibration]));
assert.equal(holdoutChanged.selection.validation.falseAlarms,4);
const cheaper=run(input=>{input.costs.miss=.2});
assert.equal(cheaper.selection.threshold,.8);
assert.equal(cheaper.selection.validation.misses,3);
const low=run(input=>{
 input.score.direction='low';
 for(const lot of input.lots)for(const row of lot.observations)row.value=-row.value;
});
assert.equal(low.comparison,'<=');
assert.equal(low.selection.threshold,-baseline.selection.threshold);
assert.deepEqual(low.curve.map(r=>r.validation),baseline.curve.map(r=>r.validation));
assert.equal(run(input=>{
 input.costs.miss=0;
 input.lots[1].observations[1].value=10;
}).selection.rule,'none');
const tie=run(input=>{
 input.costs.miss=1;
});
assert.equal(tie.selection.threshold,.4); // .7 and .8 have the same cost and more calibration misses.
for(const row of baseline.curve){
 assert.equal(row.calibration.falseAlarms+row.calibration.trueNegative,4);
 assert.equal(row.calibration.misses+row.calibration.truePositive,4);
}

assert.throws(()=>run(s=>{delete s.costs.miss}),{message:'costs.miss'});
assert.throws(()=>run(s=>{delete s.score.direction}),{message:'score.direction'});
assert.throws(()=>run(s=>{delete s.lots[2].observations[0].reference}),{message:'lots[2].observations[0].reference'});
assert.throws(()=>run(s=>{s.lots[2].id='CAL-A'}),{message:'lots[2].id'});
assert.throws(()=>run(s=>{s.lots[2].observations[0].id='A1'}),{message:'lots[2].observations[0].id'});
assert.throws(()=>run(s=>{s.lots[2].observations=s.lots[2].observations.filter(o=>o.reference==='good')}),
 {message:'lots.validation.classes'});
assert.throws(()=>run(s=>{s.lots[2].split='calibration'}),{message:'lots.validation.classes'});

const large=run(input=>{
 input.lots=[input.lots[0],input.lots[2]];
 input.lots[0].observations=Array.from({length:760},(_,i)=>({
  id:'R'+i,value:1+(i+.123456789)*1e-5,reference:i%2?'good':'failed'
 }));
 input.costs.falseAlarm=99999.987654321;
 input.costs.miss=123456.987654321;
});
const archive=JSON.stringify(large,null,2);
assert(Buffer.byteLength(archive)>1000000&&Buffer.byteLength(archive)<2000000);
assert.deepEqual(solve(archive),large);
assert.throws(()=>solve(' '.repeat(2000001)),{message:'size'});

if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(baseline));
console.log('Whole-lot holdout, class ties, mirrored direction and threshold exchange passed');
