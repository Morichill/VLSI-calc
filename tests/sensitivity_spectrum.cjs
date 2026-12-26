'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const [parse,solve,svd]=Function(fs.readFileSync('src/sensitivitySpectrum.js','utf8')+
 '\nreturn [readSensitivitySpectrum,solveSensitivitySpectrum,sensitivityRightSvd]')();
const raw=fs.readFileSync('examples/devices/sensitivity-spectrum.json','utf8');
const spec=parse(raw),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,parameters:undefined}),{message:'parameters'});
assert.throws(()=>run({...spec,parameters:spec.parameters.map(p=>({...p,step:undefined}))}),{message:'parameters.0.step'});
assert.throws(()=>run({...spec,observations:spec.observations.map(p=>({...p,sigma:undefined}))}),{message:'observations.0.sigma'});
const r=solve(raw);
const close=(a,b,tol=1e-11)=>assert(Math.abs(a-b)<tol,[a,b]);
assert.equal(r.numericalRank,2);
assert.equal(r.effectiveRank,2);
assert.deepEqual(r.rawJacobian,[[1,1,1],[1,1,-1],[1,1,1],[1,1,-1]]);
assert.deepEqual(r.weightedJacobian,r.rawJacobian.map(row=>row.map(x=>4*x)));
close(r.spectrum[0].singularValue,8*Math.SQRT2);
close(r.spectrum[1].singularValue,8);
close(r.spectrum[2].singularValue,0);
const weak=r.spectrum[2].vector;
close(weak[0]+weak[1],0);
close(Math.abs(weak[0]),Math.SQRT1_2);
close(weak[2],0);
assert.equal(r.stepWarnings,0);
const noisy=run({...spec,observations:spec.observations.map(o=>({...o,sigma:8}))});
assert.equal(noisy.numericalRank,2);
assert.equal(noisy.effectiveRank,0);
assert.deepEqual(noisy.rawJacobian,r.rawJacobian);
const warning=run({...spec,observations:spec.observations.map((o,i)=>({...o,samples:o.samples.map((v,j)=>
 i===0&&j===0?{...v,plus:v.plus+.2}:v)}))});
assert.equal(warning.stepWarnings,1);
const zero=svd([[0,0],[0,0]]);
assert(zero.every(m=>m.singularValue===0));

// Under-observed system: the right vectors are orthonormal, and their images are orthogonal with the reported norms.
const A=[[1,2,-1,.3],[3,.7,1,4],[.4,1.3,-1,1]];
const modes=svd(A),images=modes.map(m=>A.map(row=>row.reduce((s,v,i)=>s+v*m.vector[i],0)));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
for(let i=0;i<modes.length;i++){
 close(Math.hypot(...images[i]),modes[i].singularValue);
 for(let j=0;j<modes.length;j++){
  close(dot(modes[i].vector,modes[j].vector),Number(i===j));
  if(i!==j)close(dot(images[i],images[j]),0);
 }
}
close(modes.at(-1).singularValue,0);
console.log('Sensitivity SVD resolves duplicated influences, noise cutoffs and step disagreement',
 r.spectrum.map(m=>m.singularValue));
