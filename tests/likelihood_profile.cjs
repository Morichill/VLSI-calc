'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const body=['transport','physics','likelihoodProfile'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [parse,solve]=Function('strings','$','labCheck',body+'\nreturn [readLikelihoodProfile,solveLikelihoodProfile]')({},()=>({}),assert);
const raw=fs.readFileSync('examples/devices/likelihood-profile.json','utf8');
const spec=parse(raw),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,target:undefined}),{message:'target.kind'});
assert.throws(()=>run({...spec,grid:undefined}),{message:'grid.min'});
assert.throws(()=>run({...spec,series:spec.series.map(s=>({...s,logRate:undefined}))}),{message:'series.0.logRate.min'});
const r=solve(raw);
const near=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<tol,[a,b]);
const E=.82,k=8.617333262e-5;
const stats=spec.series.map(s=>{
 const x=s.points.map(p=>(1/600-1/p.temperatureK)/k);
 const mean=x.reduce((a,b)=>a+b)/x.length,w=s.weight/.1**2;
 return {mean,total:w*x.length,xx:x.reduce((a,v)=>a+w*(v-mean)**2,0)};
});
const curvature=stats.reduce((a,s)=>a+s.xx,0),radius=Math.sqrt(spec.deltaChi2/curvature);
near(r.best.targetValue,E);
near(r.interval.lower.value,E-radius);
near(r.interval.upper.value,E+radius);
assert(r.rows.every(p=>p.converged));
for(const p of r.rows){
 near(p.delta,curvature*(p.targetValue-E)**2);
 near(p.logRate_film_A,-.8+(E-p.targetValue)*stats[0].mean);
}
assert.equal(r.interval.lower.status,'threshold');

const cropped=run({...spec,grid:{min:.85,max:1,points:21}});
assert(!cropped.gridCoversInterval);
near(cropped.interval.upper.value,r.interval.upper.value);
const bound=E+radius/3;
const limited=run({...spec,activationEv:{min:.65,max:bound},grid:{min:.65,max:bound,points:21}});
assert.equal(limited.interval.upper.status,'parameter-bound');
assert.equal(limited.interval.upper.value,bound);
assert(limited.interval.upper.delta<spec.deltaChi2);

const local=run({...spec,target:{kind:'logRate',seriesId:'film_A'},grid:{min:-1.3,max:-.3,points:41}});
const {mean,total}=stats[0],localCurvature=total-total**2*mean**2/(curvature+total*mean**2);
near(local.best.targetValue,-.8);
near(local.interval.lower.value,-.8-Math.sqrt(spec.deltaChi2/localCurvature));
near(local.interval.upper.value,-.8+Math.sqrt(spec.deltaChi2/localCurvature));

const nuisance=run({...spec,series:spec.series.map(s=>s.id==='film_A'?{...s,logRate:{min:-.8,max:-.7}}:s)});
assert(nuisance.rows.some(row=>row.activeBounds.includes('logRate_film_A')));
assert(nuisance.rows.every(row=>row.logRate_film_A>=-.8&&row.logRate_film_A<=-.7));
const shifted=run({...spec,series:spec.series.map(s=>({...s,points:s.points.map(p=>({...p,ratePerS:
 p.ratePerS*Math.exp(.3*Math.sin(p.temperatureK))}))}))});
for(const row of shifted.rows)near(row.delta,row.chi2-shifted.best.chi2,1e-8);
console.log('Analytic likelihood intervals, nuisance constraints, physical and grid bounds passed',r.interval);
