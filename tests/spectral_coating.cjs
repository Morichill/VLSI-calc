'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const code=['barrierStack','filmLight','spectralCoating'].map(x=>fs.readFileSync('src/'+x+'.js','utf8').split('nanoLab({')[0]).join('\n');
const nano=fs.readFileSync('src/nano.js','utf8').split('const nqCount=')[0];
const solve=Function('strings','$','trSum',nano+code+'\nreturn solveSpectralCoating')({},()=>({}),
 values=>values.reduce((sum,v)=>sum+v,0));
const sample=require('../examples/exchange/spectral-coating.json');
const run=input=>solve(JSON.stringify(input));
const near=(a,b)=>assert(Math.abs(a-b)<1e-12,`${a} ≠ ${b}`);
const center=result=>result.rows.find(row=>row.wavelengthNm===600&&row.angleDeg===0);
const coherent=run(sample);
assert.equal(coherent.rows.length,25);
near(center(coherent).R,0);
near(center(coherent).T,1);
near(center(coherent).A,0);
assert.deepEqual(run(coherent),coherent);
const averaged=run({...sample,coherence:'phase-averaged'});
near(center(averaged).R,2/26);
near(center(averaged).T,24/26);
near(center(averaged).A,0);
const thicker=structuredClone(averaged.conditions);
thicker.layers[0].thicknessNm=1e6;
assert.deepEqual(run(thicker).rows,averaged.rows);

const lossy=structuredClone(sample);
lossy.layers=[{thicknessNm:37,n:2.1,k:.13},sample.layers[0],{thicknessNm:52,spectrum:[[500,2.44,.15],[700,2.26,.07]]}];
lossy.averagedLayer=1;
const cases=['coherent','phase-averaged'].flatMap(coherence=>['s','p'].map(polarization=>run({...lossy,coherence,polarization})));
for(const test of cases){
 assert(test.rows.every(({R,T,A,residual})=>R>=0&&T>=0&&A>0&&Math.abs(residual)<1e-12));
}
assert.throws(()=>run({...sample,polarization:undefined}),/polarization/);
assert.throws(()=>run({...sample,coherence:'phase-averaged',layers:[{thicknessNm:100,n:1.5,k:.01}]}),/lossless/);
assert.throws(()=>run({...lossy,coherence:'phase-averaged',averagedLayer:2}),/spectrum\[0\].k/);
assert.throws(()=>run({...lossy,wavelengthNm:{min:500,max:710,count:5}}),/spectrum coverage/);
assert.throws(()=>run({...sample,angleDeg:{min:0,max:90,count:5}}),/angleDeg.max/);
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(cases));
console.log('Spectral coating Fresnel limits, averaging, absorption, dispersion and validation passed');
