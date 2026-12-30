'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveAcceleratedLife}=require('../src/acceleratedLife');
const demo=require('../examples/exchange/accelerated-life.json');
const solve=input=>solveAcceleratedLife(JSON.stringify(input));
const report=solve(demo);
const close=(actual,expected)=>assert(Math.abs(actual-expected)<=2e-7*Math.max(1,Math.abs(expected)),[actual,expected].toString());
assert.equal(report.ranking[0],'inverse-power');
assert.equal(report.training.length,4);
assert.equal(report.control.length,2);
assert(report.useExtrapolated);
const power=report.models.find(m=>m.id==='inverse-power');
close(power.parameters.activationEV,.55);
close(power.parameters.voltageCoefficient,2);
close(power.forecast.mean,1000);
close(power.forecast.b10,-1000*Math.log(.9));
assert(power.forecast.low<power.forecast.b10&&power.forecast.high>power.forecast.b10);
assert.deepEqual(solve(report),report);

function modified(change){
 const input=structuredClone(demo);
 change(input);
 return solve(input);
}

const holdout=modified(d=>{
 const control=d.series.find(a=>a.role==='control');
 control.voltageV=3.5;
 for(const o of control.observations)o.time*=8;
 control.observations.at(-1).status='failure';
});
for(const [i,model] of holdout.models.entries()){
 assert.deepEqual(model.parameters,report.models[i].parameters);
 assert.deepEqual(model.forecast,report.models[i].forecast);
 assert.notEqual(model.controlNllPerUnit,report.models[i].controlNllPerUnit);
}
const use=modified(d=>{d.use.voltageV=4});
close(use.models[1].forecast.mean,250);
assert.deepEqual(use.models[1].parameters,power.parameters);
const seconds=modified(d=>{
 d.timeUnit='s';
 for(const s of d.series)for(const o of s.observations)o.time*=3600;
});
close(seconds.models[1].forecast.b10,power.forecast.b10*3600);
close(seconds.models[1].parameters.activationEV,.55);
assert.deepEqual(seconds.ranking,report.ranking);
const constantVoltage=modified(d=>{
 for(const s of d.series)if(s.role==='fit')s.voltageV=2;
});
assert.deepEqual(constantVoltage.ranking,['arrhenius']);
assert.equal(constantVoltage.models[1].status,'unidentifiable');
const aliased=modified(d=>{
 for(const s of d.series)if(s.role==='fit')s.voltageV=s.temperatureK===373?2:5;
});
assert.equal(aliased.models[1].status,'unidentifiable');
assert.equal(aliased.models[2].status,'unidentifiable');
const noFailures=modified(d=>{
 for(const s of d.series)if(s.role==='fit')for(const o of s.observations)o.status='censored';
});
assert(noFailures.models.every(m=>m.status==='few-failures'&&!m.forecast));
assert.deepEqual(noFailures.rows,[]);
const controlCensored=modified(d=>{
 for(const s of d.series)if(s.role==='control')for(const o of s.observations)o.status='censored';
});
assert(controlCensored.models.every(m=>m.validation.every(v=>v.failures===0&&v.nllPerUnit>0)));
const deceleration=modified(d=>{
 for(const s of d.series)if(s.role==='fit')s.temperatureK=796-s.temperatureK;
});
assert(deceleration.models.every(m=>m.status==='non-accelerating'&&!m.forecast));
for(const [path,change] of [
 ['source.revision',d=>delete d.source.revision],
 ['use.voltageV',d=>{d.use.voltageV=0}],
 ['series[0].temperatureK',d=>delete d.series[0].temperatureK],
 ['series[0].observations[1].id',d=>{d.series[0].observations[1].id='A1'}],
 ['series[0].observations[0].status',d=>delete d.series[0].observations[0].status],
 ['series[0].observations[0].time',d=>{d.series[0].observations[0].time=-1}],
 ['series.control',d=>d.series.forEach(s=>{s.role='fit'})]
]){
 assert.throws(()=>modified(change),{name:'RangeError',message:path});
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report));
console.log('Accelerated life input, censoring, identified stress fits and control isolation passed');
