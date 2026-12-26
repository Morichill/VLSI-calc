'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=['transport','jointCalibration'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [parse,solve]=Function(src+'\nreturn [readJointCalibration,solveJointCalibration]')();
const raw=fs.readFileSync('examples/devices/joint-calibration.json','utf8');
const spec=parse(raw),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,series:undefined}),{message:'series'});
assert.throws(()=>run({...spec,series:spec.series.map(s=>({...s,weight:undefined}))}),{message:'series.0.weight'});
assert.throws(()=>run({...spec,series:spec.series.map(s=>({...s,rateAtReferencePerS:undefined}))}),
 {message:'series.2.rateAtReferencePerS'});
const r=solve(raw);
const close=(a,b,tol=1e-12)=>assert(Math.abs(a-b)<tol,[a,b]);
close(r.activationEv,.82);
close(r.summaries[0].rateAtReferencePerS,.012);
close(r.summaries[1].rateAtReferencePerS,.033);
close(r.control.rmseSigma,Math.sqrt((.02**2+.01**2+.03**2+.025**2+.01**2)/5)/.04);
assert(r.suitable);
const contaminated=run({...spec,series:spec.series.map(s=>s.split==='fit'?s:{...s,weight:1e6,
 points:s.points.map(p=>({...p,ratePerS:100*p.ratePerS}))})});
assert.equal(contaminated.activationEv,r.activationEv);
assert.deepEqual(contaminated.summaries.filter(s=>s.split==='fit'),r.summaries.filter(s=>s.split==='fit'));
assert.deepEqual(contaminated.fit,r.fit);
assert(!contaminated.suitable);
const noisy=run({...spec,series:spec.series.map((s,i)=>s.split==='control'?s:{...s,
 points:s.points.map((p,j)=>({...p,ratePerS:p.ratePerS*Math.exp((i?-.04:.09)*j)}))})});
const trained=noisy.rows.filter(p=>p.split==='fit');
const weight=p=>p.seriesWeight/p.sigmaLn**2;
const sum=items=>items.reduce((a,b)=>a+b,0);
for(const id of ['film_A','film_B']){
 close(sum(trained.filter(p=>p.seriesId===id).map(p=>weight(p)*p.residualLn)),0,1e-8);
}
close(sum(trained.map(p=>weight(p)*p.residualLn*(p.temperatureK-600)/(8.617333262e-5*p.temperatureK*600))),0,1e-7);
const reversed=run({...spec,series:spec.series.map(s=>s.split==='fit'?{...s,
 points:s.points.map(p=>({...p,ratePerS:1/p.ratePerS}))}:s)});
assert.equal(reversed.activationEv,0);
assert(reversed.boundary);
console.log('Joint calibration recovers shared/local parameters, weighted optimum and holdout isolation',r.control.rmseSigma);
