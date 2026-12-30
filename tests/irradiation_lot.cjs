'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveIrradiationLot}=require('../src/irradiationLot');
const demo=require('../examples/exchange/irradiation-lot.json');
const solve=input=>solveIrradiationLot(JSON.stringify(input));
const report=solve(demo);
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-11*Math.max(1,Math.abs(expected)),[actual,expected].toString());
assert.equal(report.doseGy,200);
assert.deepEqual(report.counts,{paired:7,beforeOnly:2,afterOnly:1,missingBoth:1,flagged:1});
assert.deepEqual(report.rows.slice(0,7).map(row=>row.delta),[8,10,9,12,11,10,45]);
close(report.summary.before.sd,Math.sqrt(1400/3));
close(report.summary.after.sd,Math.sqrt(1020));
close(report.summary.delta.mean,15);
assert.equal(report.summary.delta.median,10);
assert.equal(report.screening.mad,1);
assert.deepEqual(report.rows.filter(row=>row.flagged).map(row=>row.sampleId),['A07']);
const byId=id=>report.rows.find(row=>row.sampleId===id);
assert.equal(byId('A07').after,585);
assert.equal(byId('MISSING-POST').afterRecorded,true);
assert.equal(byId('MISSING-POST').afterReason,'readout-failed');
assert.equal(byId('ONLY-PRE').afterRecorded,false);
assert.equal(byId('ONLY-POST').beforeRecorded,false);
assert.equal(byId('ONLY-PRE').before,byId('ONLY-POST').after);
assert.equal(byId('ONLY-PRE').delta,null);
assert.equal(byId('ONLY-POST').delta,null);
assert.equal(byId('NO-READ').kind,'missing-both');
assert.deepEqual(solve(report),report);

function modified(change){
 const d=structuredClone(demo);
 change(d);
 return solve(d);
}

const shuffled=modified(d=>d.after.observations.reverse());
assert.deepEqual(shuffled.rows,report.rows);
const zeroMad=modified(d=>{
 const before=new Map(d.before.observations.map(row=>[row.id,row.value]));
 for(const row of d.after.observations)if(row.id.startsWith('A'))row.value=before.get(row.id)+10;
});
assert.equal(zeroMad.screening.status,'zero-mad');
assert(zeroMad.rows.every(row=>row.flagged===null&&row.score===null));
assert.equal(zeroMad.summary.delta.sd,0);
const missing=modified(d=>{d.after.observations=[]});
assert.equal(missing.counts.paired,0);
assert.equal(missing.summary.delta,null);
assert.equal(missing.rows.length,demo.before.observations.length);
assert.equal(missing.screening.status,'insufficient-pairs');
const one=modified(d=>{d.after.observations=[{id:'A01',value:471}]});
assert.equal(one.summary.delta.mean,-9);
assert.equal(one.summary.delta.sd,null);
assert.equal(one.summary.sdChange,null);
const conditions=modified(d=>{d.irradiation.doseUnit='krad';d.irradiation.dose=20;d.after.temperatureK=303});
assert.equal(conditions.doseGy,200);
assert.equal(conditions.measurementsChanged,true);
assert.deepEqual(conditions.summary,report.summary);
for(const [field,change] of [
 ['source.revision',d=>delete d.source.revision],
 ['measurement.unit',d=>{d.measurement.unit='mV, V'}],
 ['irradiation.postDelaySeconds',d=>delete d.irradiation.postDelaySeconds],
 ['irradiation.absorber',d=>{d.irradiation.absorber='unknown'}],
 ['before.source.id',d=>delete d.before.source.id],
 ['before.observations[1].id',d=>{d.before.observations[1].id='A01'}],
 ['before.observations[0].value',d=>delete d.before.observations[0].value],
 ['after.observations[0].reason',d=>{d.after.observations[0].reason='contradicts-reading'}],
 ['after.observations[0].value',d=>{d.after.observations[0].value='522'}],
 ['observations',d=>{d.before.observations=[];d.after.observations=[]}]
]){
 assert.throws(()=>modified(change),{name:'RangeError',message:field});
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report));
console.log('Paired lot measurements, unmatched IDs, retained outliers, units and validation passed');
