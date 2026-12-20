'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','xrd','pearson','bca','research','ionFlight'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const sheet=Function('strings','$',body+'\nreturn ionFlightSheet')({},()=>({}));
const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
const run=overrides=>sheet.run({...defaults,...overrides});
const close=(x,y)=>assert(Math.abs(x-y)<1e-8*Math.max(1,Math.abs(y)),x+' vs '+y);
for(let j=0;j<20;j++){
 const pair=String(j),r=run({pair});
 // An independent constant-stopping solution, including the cap where present.
 const E=j===1?5000*11/49:5000;
 const depth=j>=18?5+(E-50*20-15)/100:(E-15)/100;
 const refPeak=Math.floor(depth)+.5;
 const straight=run({pair,b:0,table:'0 10 10 20 20\n5000 10 10 20 20',N:32,refDose:1e14,refPeak});
 close(straight.profile.Rp,depth*10);
 close(straight.reference.peakError_nm,0);
 close(straight.reference.doseError,0);
 assert.equal(straight.budget.recoil,0);
 close(r.energyError,0);close(r.balance,0);close(r.integral,r.dose.kept);
 close(r.rows.reduce((s,v)=>s+v.pearson,0)*1e-7,r.integral);
 assert(r.profile.sx>0&&r.profile.sy>0&&r.profile.sz>0);
 assert(r.rows.some(v=>v.primary>0));
 const half=run({pair,N:128});
 assert.deepEqual(half.history.at(-1),r.history.at(-2));
 if(j===1)close(Object.values(r.fluorine).reduce((s,v)=>s+v,0),2*defaults.D);
}

const through=run({b:0,L:1});
assert.equal(through.dose.through,defaults.D);
assert.equal(through.peak,null);
assert(run({pair:'12'}).dose.back>0);
assert.notEqual(run({pair:'14',x:1}).integral,run({pair:'14',x:0}).integral);
assert.equal(run({q:2}).energy,10000);
for(const opts of [{N:8.5},{q:1.1},{pair:'19',h:100},{table:'0 1 2 3 4\n100 1 2 3 4'},
 {table:'0 1 2 3 4\n5000 1 -2 3 4'},{table:'0 1 2 3 4\n0 1 2 3 4'}])assert.throws(()=>run(opts));
console.log('20 ion systems, analytic peaks, dose, energy, straggling and trajectory prefixes passed');
