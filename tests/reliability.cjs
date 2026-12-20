'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','xrd','transport','nano','reliability'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [sheet,modes,fit,km]=Function('strings','$',body+'\nreturn [nanoSheets.reliabilityLab,lifeModes,lifeFit,lifeKM]')({},()=>({}));
const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
function run(j,changes={}){
 const [,,limit,beta,rev,power]=modes[j];
 return sheet.run({...defaults,mode:String(j),limit,scale:limit,beta,rev,power,...changes});
}
const close=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
assert.equal(modes.length,20);
for(let j=0;j<20;j++){
 const r=run(j),rec=modes[j][4];
 assert(r.AF>1&&r.extrapolateUse&&!r.extrapolate3);
 assert(r.summaries[0].censored>0&&r.summaries[0].fail>0);
 for(const q of r.rows){
  assert(q.low<=q.S&&q.high>=q.S&&q.high<=1&&q.low>=0);
 }
 const v=r.curves[0].at(-1);
 assert(rec?v.on>v.after:v.on===v.after);
 const noPause=run(j,{read:0});
 close(noPause.curves[0].at(-1).after,noPause.curves[0].at(-1).on);
 const held=run(j,{x3:1.55});
 assert(held.extrapolate3);
 assert.deepEqual(held.fits,r.fits);
 assert.equal(held.use,r.use);
}
const data=[10,20,20,23,30,40,55,80].map((time,i)=>({time,event:[1,1,0,1,1,0,1,0][i]}));
const table=km(data),ref=fit(data);
assert.equal(table[2].risk,7);
close(table[2].S,.75);
assert.equal(table[2].censor,1);
// Independent 35-digit roots of the two log-likelihood score equations (mpmath).
close(ref.weibull.shape,1.4438315497372968);
close(ref.weibull.eta,51.90935404715672);
close(ref.weibull.aic,53.288446387134);
close(ref.lognormal.mu,3.61228094853,2e-6);
close(ref.lognormal.sigma,.81382588246,2e-6);
close(ref.lognormal.aic,52.1934025625,2e-5);
const csv=[1,2].flatMap(m=>data.map(q=>[m,q.time/m,q.event].join(','))).join('\n');
const result=run(0,{data:csv+'\n3,80,0',x2:2,x3:1.5});
assert.equal(result.observed,null);
close(result.AF,2);
close(result.exponent,1);
assert.deepEqual(result.fits,run(0,{data:csv+'\n3,10,1',x2:2}).fits);
for(const opts of [{x1:2},{cycles:5.5},{data:csv},{data:csv+'\n3,10,4'},{data:'1 2 0\n2 1 1\n3 2 1'}])assert.throws(()=>run(0,opts));
console.log('20 reliability modes, censor ties, MLE references, recovery, acceleration and holdout passed');
