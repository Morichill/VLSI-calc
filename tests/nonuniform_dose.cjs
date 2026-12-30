'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveNonuniformDose}=require('../src/nonuniformDose');
const demo=require('../examples/exchange/nonuniform-dose.json');
const solve=input=>solveNonuniformDose(JSON.stringify(input));
const report=solve(demo);
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-10*Math.max(1,Math.abs(expected)),[actual,expected].toString());
close(report.sensitive.volumeUm3,16);
close(report.sensitive.coveredUm3,16);
close(report.summary.meanDoseGy,80);
close(report.summary.doseIntegralGyUm3,1280);
close(report.summary.meanResponse,74.78472938498898);
assert(report.summary.meanResponse<report.summary.responseAtMeanDose);
assert.deepEqual(report.layers.map(layer=>layer.meanDoseGy),[60,80,100]);
close(report.rows[9].overlapUm3,1.5);
close(report.rows[9].responseContribution,5.300641795246142);
close(report.rows.reduce((sum,row)=>sum+row.volumeFraction,0),1);
close(report.rows.reduce((sum,row)=>sum+row.responseContribution,0),report.summary.meanShift);
assert.deepEqual(solve(report),report);

function change(fn){
 const d=structuredClone(demo);
 fn(d);
 return solve(d);
}

const uniform=change(d=>{d.map.doses.fill(42)});
close(uniform.summary.meanDoseGy,42);
close(uniform.summary.meanResponse,uniform.summary.responseAtMeanDose);
const zero=change(d=>{d.map.doses.fill(0)});
assert.equal(zero.summary.meanDoseGy,0);
assert.equal(zero.summary.meanResponse,demo.response.baseline);
assert(zero.rows.every(row=>row.responseContribution===0));
const linear=change(d=>{d.response={id:'signed',law:'linear',unit:'mV',baseline:5,slopePerGy:-.2}});
close(linear.summary.meanResponse,-11);
close(linear.summary.meanResponse,linear.summary.responseAtMeanDose);
const units=change(d=>{
 d.map.coordinateUnit='mm';
 d.map.doseUnit='krad';
 for(const key of ['xEdges','yEdges','zEdges'])d.map[key]=d.map[key].map(v=>v/1000);
 d.map.doses=d.map.doses.map(v=>v/10);
 for(const key of ['center','size'])d.sensitive[key]=d.sensitive[key].map(v=>v/1000);
});
close(units.summary.meanResponse,report.summary.meanResponse);
close(units.sensitive.volumeUm3,16);
const tilted=change(d=>{
 Object.assign(d.map,{xEdges:[-10,-9,4,10,11],yEdges:[-10,10],zEdges:[-10,10],doses:[999,20,100,999]});
 d.sensitive.size=[2.8,1.9,1.45];
 d.sensitive.anglesDeg=[27,-36,53];
});
close(tilted.summary.meanDoseGy,60);
assert.equal(tilted.summary.intersectingVoxels,2);
assert.equal(tilted.rows[0].overlapUm3,0);
assert.equal(tilted.rows[3].overlapUm3,0);
close(tilted.rows[1].volumeFraction,.5);
close(tilted.rows[2].volumeFraction,.5);
const unrotated=change(d=>{d.sensitive.anglesDeg=[0,0,0]});
close(unrotated.sensitive.coveredUm3,16);
assert.notEqual(unrotated.summary.meanResponse,report.summary.meanResponse);
for(const [field,mutate] of [
 ['source.revision',d=>delete d.source.revision],
 ['map.coordinateUnit',d=>{d.map.coordinateUnit=['um']}],
 ['map.doseUnit',d=>{d.map.doseUnit='rad'}],
 ['map.xEdges[2]',d=>{d.map.xEdges[2]=d.map.xEdges[1]}],
 ['map.doses',d=>d.map.doses.pop()],
 ['map.doses[1]',d=>{d.map.doses[1]=-1}],
 ['sensitive.anglesDeg',d=>delete d.sensitive.anglesDeg],
 ['sensitive.size[1]',d=>{d.sensitive.size[1]=0}],
 ['sensitive coverage outside map',d=>{d.sensitive.center[2]=.25}],
 ['response.characteristicDoseGy',d=>{d.response.characteristicDoseGy=0}]
]){
 assert.throws(()=>change(mutate),{name:'RangeError',message:field});
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report));
console.log('Rotated voxel intersections, uniform dose, units, response laws and coverage errors passed');
