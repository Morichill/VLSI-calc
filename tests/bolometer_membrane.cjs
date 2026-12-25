'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const body=['transport','nano','barrierStack','filmLight','bolometerMembrane']
 .map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [parse,solve]=Function('strings','$','phTemp',body+'\nreturn [readBolometerMembrane,solveBolometerMembrane]')({},()=>({}),null);
const fixture=fs.readFileSync('examples/devices/bolometer-membrane.json','utf8');
const spec=parse(fixture),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,widthUm:undefined}),{message:'widthUm'});
assert.throws(()=>run({...spec,supports:undefined}),{message:'supports'});
assert.throws(()=>run({...spec,spectrum:[...spec.spectrum].reverse()}),{message:'spectrum.1.wavelengthUm'});
const r=solve(fixture);
const near=(actual,expected,tol=1e-10)=>assert(Math.abs(actual-expected)<=tol*Math.abs(expected),[actual,expected].join(' != '));
near(r.incidentW,25*25e-12*16.1);
near(r.network.heatCapacityJK.absorber,25*25e-12*75e-9*3e6);
near(r.heatLosses[0].conductanceWK,8.4e-8);
assert(r.absorbedW>0&&r.absorbedW<r.incidentW&&r.sensorRiseK>0);
assert(Math.abs(r.balanceW)<r.absorbedW*1e-10);
assert(r.rows.every(row=>Math.abs(row.reflectance+row.transmittance+row.absorptance-1)<1e-12));
assert(r.calibration[0].sensorAmplitudeK>r.calibration.at(-1).sensorAmplitudeK);
const clear=run({...spec,layers:spec.layers.map(l=>({...l,k:0}))});
assert.equal(clear.absorbedW,0);
assert.equal(clear.sensorTemperatureK,spec.ambientK);
assert(clear.calibration.every(row=>row.sensorAmplitudeK===0&&row.sensorPhaseDeg===null));

// Equal capacitances and equal bath conductances split into common and difference modes.
const g=2e-7,G=1e-7;
const symmetric=run({...spec,couplingWK:g,otherLossWK:{absorber:G,sensor:G},
 supports:['absorber','sensor'].map(node=>({...spec.supports[0],node})),
 layers:[{...spec.layers[0]},{...spec.layers[0],node:'sensor',k:0,n:1}]});
const conductance=G+8.4e-8,C=25*25e-12*75e-9*3e6;
near(symmetric.modes[0].timeS,C/conductance);
near(symmetric.modes[1].timeS,C/(conductance+2*g));
const position=symmetric.calibration[29],w=2*Math.PI*position.frequencyHz,P=symmetric.absorbedW;
const amplitude=P*g/(Math.hypot(conductance,w*C)*Math.hypot(conductance+2*g,w*C));
near(position.sensorAmplitudeK,amplitude);
near(position.sensorPhaseDeg,-(Math.atan2(w*C,conductance)+Math.atan2(w*C,conductance+2*g))*180/Math.PI);
near(symmetric.sensorRiseK,P*g/(conductance*(conductance+2*g)));

const dark=run({...spec,spectrum:spec.spectrum.map(s=>({...s,irradianceWm2Um:0}))});
assert.equal(dark.incidentW,0);
assert(dark.calibration.every(row=>row.sensorKPerW===null));
console.log('Bolometer optical balance, zero absorption, thermal modes and complex response passed',r.absorbedW,r.sensorRiseK);
