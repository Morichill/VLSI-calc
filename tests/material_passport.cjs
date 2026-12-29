'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {compareMaterialPacket,readRouteMaterialPacket}=require('../src/materialPassport');
const example=require('../examples/exchange/material-passport.json');
const run=(change=()=>{})=>{
 const copy=structuredClone(example);
 change(copy);
 return compareMaterialPacket(JSON.stringify(copy));
};
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-10,[actual,expected]);
const report=run(),field=(r,k)=>r.rows.find(x=>x.kind===k);
assert.deepEqual(report.packet,example);
assert.deepEqual(readRouteMaterialPacket(report.packet),example);
assert.equal(readRouteMaterialPacket(undefined),undefined);
assert.equal(readRouteMaterialPacket(null),undefined);
assert.equal(report.pressurePa,100000);
assert.deepEqual(report.phases[0],{id:'diamond',old:[300,1687],current:[300,1690]});
assert.equal(report.transitions[0].delta,3);
const thermal=field(report,'thermalConductivity');
assert.equal(thermal.unit,'W/(m*K)');
assert.deepEqual(thermal.coverage,[300,500]);
close(thermal.old,120);close(thermal.current,115);close(thermal.delta,-5);
close(field(report,'density').delta,1.8);
assert.equal(field(report,'heatCapacity').status,'added');
assert.equal(field(report,'elasticModulus').status,'removed');
assert.equal(field(run(x=>x.temperatureK=550),'thermalConductivity').status,'out-of-range');
assert.equal(field(run(x=>x.temperatureK=300),'elasticModulus').old,130e9);
const disjoint=run(x=>x.right.phases[0].properties[1].table=[[326.85,.75],[526.85,.60]]);
assert.equal(field(disjoint,'thermalConductivity').status,'no-overlap');
assert.equal(field(disjoint,'thermalConductivity').delta,null);

for(const [change,path] of [
 [x=>delete x.left.revision,'left.revision'],
 [x=>delete x.right.phases[0].range,'right.phases[0].range'],
 [x=>delete x.left.phases[0].properties[0].source,'left.phases[0].properties[0].source'],
 [x=>x.right.phases[0].properties[0].unit='W/(m*K)','right.phases[0].properties[0].unit'],
 [x=>x.left.phases[0].properties[0].unit=['g/cm^3'],'left.phases[0].properties[0].unit'],
 [x=>x.right.phases[0].properties[1].table.reverse(),'right.phases[0].properties[1].table[1][0]'],
 [x=>x.right.transitions[0].temperature=26.85,'right.transitions[0].temperature'],
 [x=>x.right.pressure.value=1.1,'right.pressure'],
 [x=>x.right.material='Si.another','right.material']
])assert.throws(()=>run(change),{name:'RangeError',message:path});
assert.deepEqual(example,report.packet);

const extra=run(x=>{
 x.left.phases[0].properties.push({kind:'expansion',unit:'ppm/K',source:'Signed coefficient',table:[[300,-2],[500,0]]});
 x.right.phases[0].properties.push({kind:'expansion',unit:'1/K',source:'SI coefficient',table:[[26.85,0],[226.85,0.000002]]});
});
close(field(extra,'expansion').delta,2e-6);
assert.throws(()=>run(x=>x.note='试'.repeat(16000)),/size/);
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report));
console.log('Material packet validation, interpolation, revisions, pressure and phase transitions passed');
