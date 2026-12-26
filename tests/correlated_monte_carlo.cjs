'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=['research','waferVariation','correlatedMonteCarlo'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [parse,solve]=Function('strings','$','labCheck',src+'\nreturn [readCorrelatedMonteCarlo,solveCorrelatedMonteCarlo]')({},()=>({}),assert);
const raw=fs.readFileSync('examples/devices/correlated-monte-carlo.json','utf8');
const spec=parse(raw),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,seed:undefined}),{message:'seed'});
assert.throws(()=>run({...spec,covariance:undefined}),{message:'covariance'});
assert.throws(()=>run({...spec,parameters:spec.parameters.map(p=>({...p,distribution:undefined}))}),
 {message:'parameters.0.distribution'});
assert.throws(()=>run({...spec,covariance:[[1,.8,.8],[.8,1,-.8],[.8,-.8,1]]}),{message:'covariance.psd'});
assert.throws(()=>run({...spec,covariance:[[1,1,0],[1,1,0],[0,0,1]]}),{message:'covariance.latent'});
assert.throws(()=>run({...spec,covariance:[[0,1,0],[1,1,0],[0,0,1]]}),{message:'covariance.psd'});
assert.throws(()=>run({...spec,covariance:[[1,0,0],[1,1,0],[0,0,1]]}),{message:'covariance.symmetry'});
const r=solve(raw);
assert.deepEqual(r,solve(raw));
assert.equal(r.generator.seed,2026);
assert.notDeepEqual(run({...spec,seed:109}).rows[0],r.rows[0]);
assert.equal(r.rows.length,spec.samples);
for(let i=0;i<3;i++)for(let j=0;j<3;j++){
 const a=r.rows.map(row=>row[r.axes[i].column]),b=r.rows.map(row=>row[r.axes[j].column]);
 const mean=x=>x.reduce((s,v)=>s+v,0)/x.length;
 const u=mean(a),v=mean(b);
 const direct=a.reduce((s,x,k)=>s+(x-u)*(b[k]-v),0)/(a.length-1);
 const target=spec.covariance[i][j]/Math.sqrt(spec.covariance[i][i]*spec.covariance[j][j]);
 assert(Math.abs(direct/r.achievedCovariance[i][j]-1)<1e-10);
 assert(Math.abs(target-r.achievedCorrelation[i][j])<.055);
}
assert(r.rows.every(row=>row.value_resistance>0&&row.value_critical_length>0));
const singular=run({...spec,parameters:spec.parameters.map(p=>({...p,distribution:'normal'})),
 covariance:[[1,-2,0],[-2,4,0],[0,0,0]]});
assert.equal(singular.achievedCorrelation[2][2],null);
assert(Math.abs(singular.achievedCorrelation[0][1]+1)<1e-12);
assert(singular.rows.every(row=>row.value_critical_length===180));
console.log('Correlated Monte Carlo covariance validation, mixed-law moments and seeded reproducibility passed',r.achievedCorrelation);
