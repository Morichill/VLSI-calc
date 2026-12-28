'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveDielectricDispersion}=require('../src/dielectricDispersion');
const sample=require('../examples/exchange/dielectric-dispersion.json');
const solve=spec=>solveDielectricDispersion(JSON.stringify(spec));
const near=(a,b)=>assert(Math.abs(a-b)<1e-12,`${a} ≠ ${b}`);
const result=solve(sample);
near(result.epsilonInfinity,3.25);
near(result.poles[0].deltaEpsilon,1.5);
near(result.poles[1].deltaEpsilon,2.25);
near(result.rmse,0);
assert(result.passive&&result.minimumLoss>0&&result.positiveImaginarySamples===0);
assert.deepEqual(result.poles.map(p=>p.tauS),sample.relaxationSeconds);
assert(result.rows.every(row=>row.fitImag<0&&Math.abs(row.residualReal)<1e-12&&Math.abs(row.residualImag)<1e-12));
assert.deepEqual(solve(result),result);

const gain=structuredClone(sample);
for(const p of gain.samples){
 p.epsilonReal=2;
 p.epsilonImag=.1;
}
const constrained=solve(gain);
assert.equal(constrained.positiveImaginarySamples,gain.samples.length);
assert(constrained.passive&&constrained.minimumLoss>=0);
assert.deepEqual(constrained.poles.map(p=>p.deltaEpsilon),[0,0]);
near(constrained.epsilonInfinity,2);
const narrower=solve({...sample,band:{minHz:5e5,maxHz:2e7}});
assert.equal(narrower.rows[0].frequencyHz,5e5);
near(narrower.epsilonInfinity,3.25);
assert.throws(()=>solve({...sample,temperatureK:undefined}),/temperatureK/);
assert.throws(()=>solve({...sample,band:{minHz:10,maxHz:5e7}}),/band.minHz/);
assert.throws(()=>solve({...sample,relaxationSeconds:[1e-11]}),/relaxationSeconds\[0\]/);
const tau=sample.relaxationSeconds[0];
assert.throws(()=>solve({...sample,relaxationSeconds:[tau,tau*(1+1e-12)]}),/unresolved/);
assert.throws(()=>solve({...sample,material:'=2+2'}),/material/);
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(result));
console.log('Dielectric dispersion recovery, passive constraint, band and invalid inputs passed');
