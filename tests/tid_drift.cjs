'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveTIDDrift}=require('../src/tidDrift');
const demo=require('../examples/exchange/tid-drift.json');
const solve=input=>solveTIDDrift(JSON.stringify(input));
const report=solve(demo);
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-7*Math.max(1,Math.abs(expected)),[actual,expected].toString());
assert.equal(report.status,'ok');
assert.equal(report.calibrationCount,13);
assert.equal(report.controlCount,6);
close(report.parameters.persistent,30);
close(report.parameters.recoverable,120);
close(report.parameters.tauSeconds,1000);
close(report.forecast.before,629.699707515);
close(report.forecast.after,564.111026239);
assert(report.parameters.tauLowSeconds<1000&&report.parameters.tauHighSeconds>1000);
assert(report.forecast.afterLow<report.forecast.after&&report.forecast.afterHigh>report.forecast.after);
assert(report.controlRmsSigma<1e-8);
assert.deepEqual(report.curve[0],{dose:0,doseGy:0,before:500,beforeLow:500,beforeHigh:500,after:500,afterLow:500,afterHigh:500});
for(const row of report.rows.filter(r=>r.dose===0))assert.equal(row.predicted,500);

function change(fn){
 const d=structuredClone(demo);
 fn(d);
 return solve(d);
}

const holdout=change(d=>{
 const control=d.series.find(s=>s.id==='held-out-anneal');
 control.temperatureK=390;
 control.observations[0].value+=60;
});
assert.deepEqual(holdout.parameters,report.parameters);
assert.deepEqual(holdout.curve,report.curve);
assert(holdout.controlRmsSigma>1);
const zeroInFit=change(d=>{
 d.series[0].observations.push({dose:0,annealSeconds:0,value:800,sigma:1e-8});
});
assert.deepEqual(zeroInFit.parameters,report.parameters);
assert.equal(zeroInFit.rows.find(r=>r.role==='fit'&&r.dose===0).predicted,500);
const irradiatedOnly=change(d=>{
 for(const s of d.series)if(s.role==='fit')for(const o of s.observations)o.annealSeconds=0;
});
assert.equal(irradiatedOnly.status,'insufficient-modes');
assert.deepEqual(irradiatedOnly.curve,[]);
const bounds=change(d=>{d.constants.tauBoundsSeconds=[20,100]});
assert.equal(bounds.status,'bounds');
const nearlyAtBound=change(d=>{d.constants.tauBoundsSeconds=[999,80000]});
assert.equal(nearlyAtBound.status,'ok');
close(nearlyAtBound.parameters.tauSeconds,1000);
const krad=change(d=>{
 d.irradiation.doseUnit='krad';
 d.irradiation.doseRate/=10;
 d.constants.doseScale/=10;
 d.forecast.maxDose/=10;
 for(const s of d.series)for(const o of s.observations)o.dose/=10;
});
close(krad.forecast.doseGy,400);
close(krad.forecast.after,report.forecast.after);
close(krad.parameters.tauSeconds,report.parameters.tauSeconds);
const noAnneal=change(d=>{d.forecast.annealSeconds=0});
assert.equal(noAnneal.forecast.after,noAnneal.forecast.before);
assert.equal(noAnneal.forecast.afterLow,noAnneal.forecast.beforeLow);
assert.equal(noAnneal.forecast.afterHigh,noAnneal.forecast.beforeHigh);
const out=change(d=>{d.forecast.temperatureK=430});
assert(out.forecast.outside);
assert(out.forecast.after<report.forecast.after);
assert.deepEqual(out.parameters,report.parameters);
const reversed=change(d=>{
 for(const s of d.series)for(const o of s.observations)o.value=2*d.observable.baseline-o.value;
});
close(reversed.parameters.persistent,-30);
close(reversed.parameters.recoverable,-120);
close(reversed.forecast.after,1000-report.forecast.after);
for(const [field,mutate] of [
 ['source.revision',d=>delete d.source.revision],
 ['irradiation.absorber',d=>{d.irradiation.absorber='GaAs'}],
 ['irradiation.doseUnit',d=>{d.irradiation.doseUnit='rad'}],
 ['observable.baseline',d=>delete d.observable.baseline],
 ['constants.doseScale',d=>{d.constants.doseScale=0}],
 ['series[0].temperatureK',d=>delete d.series[0].temperatureK],
 ['series[0].observations[1].annealSeconds',d=>delete d.series[0].observations[1].annealSeconds],
 ['series[0].observations[1].sigma',d=>{d.series[0].observations[1].sigma=0}],
 ['series.control',d=>d.series.forEach(s=>{s.role='fit'})]
]){
 assert.throws(()=>change(mutate),{name:'RangeError',message:field});
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report));
console.log('TID calibration, zero dose, control isolation, dose units, bounds and signed drift passed');
