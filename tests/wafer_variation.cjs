'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=['research','waferVariation'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [parse,solve]=Function('strings','$','labCheck',src+'\nreturn [readWaferVariation,solveWaferVariation]')({},()=>({}),assert);
const raw=fs.readFileSync('examples/devices/wafer-variation.json','utf8');
const spec=parse(raw),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,process:undefined}),{message:'process.oxideNm.nominal'});
assert.throws(()=>run({...spec,correlationLengthMm:{x:20}}),{message:'correlationLengthMm.y'});
assert.throws(()=>run({...spec,correlation:[[1,.8,.8],[.8,1,-.8],[.8,-.8,1]]}),{message:'correlation'});
const r=solve(raw);
assert.deepEqual(r,solve(raw));
assert.equal(new Set(r.rows.map(d=>d.id)).size,r.rows.length);
for(const row of r.rows){
 const {pitchMm}=r.frame;
 assert(Math.hypot(Math.abs(row.xMm)+pitchMm/2,Math.abs(row.yMm)+pitchMm/2)<=71);
 const C=4e-15*(row.gateLengthNm/180)/(row.oxideNm/6);
 assert(Math.abs(row.capacitanceF/C-1)<1e-14);
 const current=.00025*(6/row.oxideNm)*(180/row.gateLengthNm)*(2e17/row.dopingCm3)**.2*
  (Math.max(0,1.2-row.thresholdV)/.65)**2;
 assert(Math.abs(row.currentA/current-1)<1e-14);
}
const fresh=run({...spec,seed:42});
assert.deepEqual(fresh.rows.map(d=>d.id),r.rows.map(d=>d.id));
assert.notEqual(fresh.rows[0].oxideNm,r.rows[0].oxideNm);
const fixed=run({...spec,process:Object.fromEntries(Object.entries(spec.process).map(([k,v])=>[k,{...v,logSigma:0}]))});
assert(fixed.rows.every(d=>d.currentA===.00025&&d.thresholdV===.55&&d.capacitanceF===4e-15));
assert.equal(fixed.stats.currentA.sigma,0);
const singular=run({...spec,correlation:[[1,1,-1],[1,1,-1],[-1,-1,1]]});
for(const row of singular.rows){
 const z=Math.log(row.oxideNm/6)/.04;
 assert(Math.abs(Math.log(row.dopingCm3/2e17)/.1-z)<1e-12);
 assert(Math.abs(Math.log(row.gateLengthNm/180)/.03+z)<1e-12);
}

// Across independent seeds the covariance at adjacent die centers follows exp(-pitch/L).
const rho=Math.exp(-150/7/35);
const moments=Array.from({length:3},()=>[]);
for(let i=0;i<384;i++){
 const v=run({...spec,seed:(Math.imul(i,2654435761)+2026)>>>0,gridSize:7,correlationLengthMm:{x:35,y:0}});
 const ids=['D04-04','D04-05','D03-04'];
 ids.forEach((id,j)=>moments[j].push(Math.log(v.rows.find(d=>d.id===id).oxideNm/6)/.04));
}
function corr(a,b){
 const mean=x=>x.reduce((s,v)=>s+v,0)/x.length;
 const u=a.map(v=>v-mean(a)),v=b.map(v=>v-mean(b));
 return mean(u.map((x,i)=>x*v[i]))/Math.sqrt(mean(u.map(x=>x*x))*mean(v.map(x=>x*x)));
}
assert(Math.abs(corr(moments[0],moments[1])-rho)<.16);
assert(Math.abs(corr(moments[0],moments[2]))<.16);
console.log('Wafer variation seed, correlation, device transform, die identifiers and uniform limit passed',
 r.rows.length,r.stats.currentA.sigma);
