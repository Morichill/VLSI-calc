'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const [parse,solve]=Function(fs.readFileSync('src/nonnegativeFit.js','utf8')+fs.readFileSync('src/contactNoise.js','utf8')+
 '\nreturn [readContactNoise,solveContactNoise]')();
const raw=fs.readFileSync('examples/devices/contact-noise.json','utf8');
const spec=parse(raw),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,temperatureK:undefined}),{message:'temperatureK'});
assert.throws(()=>run({...spec,biasV:undefined}),{message:'biasV'});
assert.throws(()=>run({...spec,band:{minHz:.5,maxHz:100}}),{message:'band.minHz'});
assert.throws(()=>run({...spec,spectrum:[...spec.spectrum].reverse()}),{message:'spectrum.1.frequencyHz'});
const r=solve(raw);
const near=(actual,expected,tol=1e-10)=>assert(Math.abs(actual-expected)<=Math.abs(expected)*tol,[actual,expected]);
near(r.components.whiteA2PerHz,2e-24);
near(r.components.flickerAt1HzA2PerHz,8e-23);
near(r.components.lorentzPlateauA2PerHz,5e-24);
const analytic=2e-24*998+8e-23*Math.log(500)+5e-24*60*(Math.atan(1000/60)-Math.atan(2/60));
near(r.integrated.totalA2,analytic);
near(r.rmsA,Math.sqrt(analytic));
assert(r.rmseA2PerHz<1e-35);
assert(r.rows.every(p=>p.residualA2PerHz===p.psdA2PerHz-p.fitA2PerHz));
assert.equal(r.cumulative.at(-1).totalA2,r.integrated.totalA2);

function white(minHz,maxHz){
 return run({...spec,band:{minHz,maxHz},spectrum:spec.spectrum.map(p=>({...p,psdA2PerHz:3e-24}))});
}
const a=white(10,110),b=white(10,210);
near(a.integrated.totalA2,3e-22);
near(b.integrated.totalA2,2*a.integrated.totalA2);
const noisy=run({...spec,spectrum:spec.spectrum.map((p,i)=>({...p,psdA2PerHz:p.psdA2PerHz+1e-25*(i%2?1:-1)}))});
assert(noisy.rmseA2PerHz>0&&noisy.rmseA2PerHz<1.01e-25);
const zero=run({...spec,spectrum:spec.spectrum.map(p=>({...p,psdA2PerHz:0}))});
assert.equal(zero.rmsA,0);
const unresolved=[100,100.000000001,100.000000002].map(frequencyHz=>({frequencyHz,psdA2PerHz:1e-24}));
assert.throws(()=>run({...spec,cornerHz:100,band:{minHz:100,maxHz:100.000000002},spectrum:unresolved}),
 {message:'unresolved spectrum'});
console.log('Contact noise decomposition, analytic integration, bandwidth and residuals passed',r.rmsA);
