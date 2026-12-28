'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveCircuitPort,circuitPortTouchstone}=require('../src/circuitPort');
const sample=require('../examples/exchange/circuit-port.json');
const solve=spec=>solveCircuitPort(JSON.stringify(spec));
const near=(a,b)=>assert(Math.abs(a-b)<1e-12,`${a} ≠ ${b}`);

const result=solve(sample);
const first=result.rows[0];
assert.equal(first.frequencyHz,1e9);
near(first.S11Re,-.05);
near(first.S22Re,-.2);
near(first.S21Im,-Math.sqrt(.24));
near(result.rows[1].S21Re,-Math.sqrt(.24));
near(result.reciprocityError,0);
assert(!result.limits.nonreciprocal);
assert(!result.limits.outsideCircle);
assert(circuitPortTouchstone(result).includes('[Reference] 50 75\n'));

const ideal=structuredClone(sample);
for(const p of ideal.ports)p.plane=0;
ideal.samples[0].s=[[0,0],[1,0],[1,0],[0,0]];
const direct=solve(ideal).rows[0];
near(direct.S11Re,.2);
near(direct.S21Re,Math.sqrt(.96));
near(direct.S22Re,-.2);
ideal.samples[0].s[3]=[5,0];
assert.throws(()=>solve(ideal),/samples\[0\] impedance transformation/);

const missing=structuredClone(sample);
delete missing.ports[0].orientation;
assert.throws(()=>solve(missing),/ports\[0\].orientation/);
assert.throws(()=>solve({...sample,lengthUnit:'s'}),/lengthUnit/);
assert.throws(()=>solve({...sample,frequencyUnit:['GHz']}),/frequencyUnit/);
assert.throws(()=>solve({...sample,samples:[sample.samples[0],sample.samples[0]]}),/frequency order/);

const asymmetric=structuredClone(sample);
asymmetric.commonPlane=3;
asymmetric.ports[0].targetOhm=65;
asymmetric.ports[1].referenceOhm=55;
asymmetric.samples[0].s=[[.21,-.08],[.31,.10],[.12,-.17],[.04,.21]];
const changed=solve(asymmetric);
assert(changed.limits.nonreciprocal);
if(process.argv[2])fs.writeFileSync(process.argv[2],circuitPortTouchstone(changed));
console.log('Circuit port units, plane shift, unequal impedances, reciprocity, ideal thru and singular rejection passed');
