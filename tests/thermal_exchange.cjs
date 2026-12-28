'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveThermalExchange}=require('../src/thermalExchange');
const {thermalHdf}=require('../src/thermalHdf');
const template=require('../src/thermalHdfTemplate.json');
const sample=require('../examples/exchange/thermal-field.json');
const solve=spec=>solveThermalExchange(JSON.stringify(spec));
const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-10,`${actual} ≠ ${expected}`);

const result=solve(sample);
assert.deepEqual(result.target.power,[1.5,1,8.5,5]);
assert.equal(result.sourcePowerW,16);
assert.equal(result.powerResidualW,0);
assert.equal(result.rows[0].temperatureK,298.15);
assert.equal(result.discrepancy[0],-5);
assert.deepEqual(solve(result),result);

const split=structuredClone(sample);
split.target.xEdges=[10,10.5,12,13];
solve(split).target.power.forEach((value,i)=>near(value,[.25,1.25,1,1.75,6.75,5][i]));
const uniform=structuredClone(split);
uniform.source.temperature.fill(21);
uniform.source.powerW=[2,4,2,4];
const remapped=solve(uniform);
for(const temp of remapped.target.temperature)near(temp,294.15);
for(const delta of remapped.discrepancy)near(delta,0);
for(const [i,power] of remapped.target.power.entries()){
 const {x,y,nx}=remapped.target,ix=i%nx,iy=Math.floor(i/nx);
 near(power/((x[ix+1]-x[ix])*(y[iy+1]-y[iy]))/1e6,2);
}
near(remapped.targetPowerW,12);
assert.throws(()=>solve({...sample,transform:undefined}),/transform.translationM/);
assert.throws(()=>solve({...sample,source:{...sample.source,temperatureUnit:'F'}}),/source.temperatureUnit/);
assert.throws(()=>solve({...sample,source:{...sample.source,powerW:undefined}}),/source.powerW/);
assert.throws(()=>solve({...sample,target:{...sample.target,xEdges:[10,12,14]}}),/target.xEdges extent/);
assert.throws(()=>solve({...sample,target:{...sample.target,yEdges:[20,20,22]}}),/target.yEdges/);
assert.throws(()=>solve({...sample,source:{...sample.source,coordinateUnit:['mm']}}),/source.coordinateUnit/);
if(process.argv[2])fs.writeFileSync(process.argv[2],thermalHdf(solve(split),template));
console.log('Thermal exchange validation, Celsius conversion, overlap reference, constant field and power conservation passed');
