'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {readMbeShutters,solveMbeShutters}=require('../src/mbeShutters');
const raw=fs.readFileSync('examples/mbe/shutter-switch.json','utf8');
const spec=readMbeShutters(raw);
const near=(a,b)=>assert(Math.abs(a-b)<1e-12,a+' != '+b);
assert.throws(()=>readMbeShutters(JSON.stringify({...spec,sources:{...spec.sources,Ge:{fluxMlS:1,responseS:.1}}})),
 {message:'sources.Ge.delayS'});
assert.throws(()=>readMbeShutters(JSON.stringify({...spec,layers:[{...spec.layers[0],open:['Si','Si']}]})),
 {message:'layers.0.open'});
const delayed=solveMbeShutters(raw);
near(delayed.layers[0].actualSi,1.8-.1*(1-Math.exp(-18)));
near(delayed.layers[1].actualSi,.3-.2*Math.exp(-18)+.1*Math.exp(-38));
near(delayed.layers[1].actualGeFraction,.850000001408773);
const ideal={...spec,sources:{Si:{fluxMlS:1,delayS:0,responseS:0},Ge:{fluxMlS:1,delayS:0,responseS:0}}};
const exact=solveMbeShutters(JSON.stringify(ideal));
for(const row of exact.layers){
 near(row.nominalSi,row.actualSi);near(row.nominalGe,row.actualGe);
 assert.equal(row.nominalGeFraction,row.actualGeFraction);
}
assert(exact.history.every(row=>row.nominalGeFraction===row.actualGeFraction));
const shifted=solveMbeShutters(JSON.stringify({...ideal,sources:{...ideal.sources,Ge:{fluxMlS:1,delayS:.2,responseS:0}}}));
near(shifted.layers[1].actualGe,1.8);
near(shifted.layers[2].actualGe,.2);
const sparse=solveMbeShutters(JSON.stringify({...spec,samples:20}));
near(sparse.layers[1].actualGe,delayed.layers[1].actualGe);
console.log('Shutter schema, analytical transient, exact ideal switch and sampling invariance passed');
