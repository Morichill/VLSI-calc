'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveInterlayerDefects}=require('../src/interlayerDefects');
const demo=require('../examples/exchange/interlayer-defects.json');
const solve=input=>solveInterlayerDefects(JSON.stringify(input));
const report=solve(demo);
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-10*Math.max(1,Math.abs(expected)),[actual,expected].toString());
close(report.peaks.openingNm,1.57);
close(report.peaks.upperStressMPa,5);
const center=report.rows.find(row=>row.col===8&&row.row===8);
close(center.upperStressMPa,2.5);
close(center.lowerStressMPa,1.6);
close(center.upperDeflectionNm,1.25);
close(center.openingNm,1.57);
close(report.sensors[0].predicted,1.2416916666666667);
close(report.sensors[1].predicted,24.75);
assert.equal(report.sensors.at(-1).predicted,0);
assert(report.maxSensitivity>center.sensitivity);
assert.equal(report.rows[0].sensitivity,null);
assert.deepEqual(report.boundaries,{lowerZUm:5,interfaceZUm:10,upperZUm:14});
const mask=report.mask;
close(mask.tiles.reduce((sum,t)=>sum+t.coverage,0)*mask.cellSizeUm[0]*mask.cellSizeUm[1],40*160);
assert.equal(mask.tiles.length,65);

function change(fn){
 const input=structuredClone(demo);
 fn(input);
 return solve(input);
}

const zero=change(d=>{d.load.pressureMPa=0});
assert(Object.values(zero.peaks).every(value=>value===0));
assert(zero.rows.every(row=>[row.upperStressMPa,row.lowerStressMPa,row.upperDeflectionNm,row.openingNm,row.sensitivity??0].every(value=>value===0)));
assert(zero.sensors.every(row=>row.predicted===0));
assert.deepEqual(zero.mask,mask);
const doubled=change(d=>{d.load.pressureMPa*=2});
close(doubled.rows[144].upperStressMPa,2*center.upperStressMPa);
close(doubled.rows[144].sensitivity,2*center.sensitivity);
close(doubled.peaks.openingNm,2*report.peaks.openingNm);
assert.deepEqual(doubled.mask,mask);
const moved=change(d=>{d.defect.centerUm=[105,125]});
assert.notDeepEqual(moved.mask.tiles,mask.tiles);
assert.equal(moved.rows[144].upperStressMPa,0);
assert.equal(moved.sensors[0].predicted,0);
assert.deepEqual(moved.rows.map(row=>row.sensitivity),report.rows.map(row=>row.sensitivity));
const noData=change(d=>{for(const sensor of d.indicators)sensor.observed=null});
assert.equal(noData.residualRms,null);
assert(noData.sensors.every(s=>s.residualSigma===null));
const narrow=change(d=>{d.domain.grid=[6,6];d.defect.frontLengthUm=235});
assert.equal(narrow.maxSensitivity,null);

for(const [field,mutate] of [
 ['source.revision',d=>delete d.source.revision],
 ['domain.interfaceZUm',d=>delete d.domain.interfaceZUm],
 ['domain.grid',d=>{d.domain.grid=[7.5,17]}],
 ['upper.youngGPa',d=>delete d.upper.youngGPa],
 ['lower.material',d=>delete d.lower.material],
 ['defect.spanUm',d=>{d.defect.spanUm=20}],
 ['defect.frontLengthUm',d=>{d.defect.frontLengthUm=120}],
 ['defect.centerUm boundary',d=>{d.defect.centerUm=[22,120]}],
 ['indicators[0].footprintUm',d=>{d.indicators[0].footprintUm=[160,240];d.indicators[0].centerUm=[81,120]}],
 ['indicators[0].kind',d=>{d.indicators[0].kind=['surface-displacement']}],
 ['indicators[0].sigma',d=>delete d.indicators[0].sigma],
 ['indicators[0].observed',d=>delete d.indicators[0].observed],
 ['load.pressureMPa',d=>{d.load.pressureMPa=-.1}],
 ['load.pressureMPa small-deflection limit',d=>{d.load.pressureMPa=1000}]
]){
 assert.throws(()=>change(mutate),{name:'RangeError',message:field});
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify([report,zero,moved,noData,narrow]));
console.log('Interlayer geometry, zero load, superposition, location, masks and sensor paths passed');
