'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','transport','xrd','research','inverseLab'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [run,models]=Function('strings','$',body+'\nreturn [invRun,invModels]')({},()=>({}));
const config=i=>({mode:String(i),seed:123,noise:.01,data:'',lo:models[i].lo,hi:models[i].hi,background:'fit',fixed:0});
const close=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol*Math.max(1,Math.abs(b)),a+' vs '+b);
assert.equal(models.length,20);
for(const [i,m] of models.entries()){
 const p=config(i),r=run(p);
 assert(r.identifiable&&!r.edge&&r.sigma>0&&r.fixedSigma<=r.sigma);
 assert(Math.abs(r.parameter-m.truth)<4*r.sigma,i+' recovery '+r.parameter);
 assert(r.gradientError<1e-5,i+' gradient '+r.gradientError);
 assert.equal(r.starts.length,8);
 assert.equal(Math.min(...r.profile.map(v=>v.delta)),0);
 assert(r.next.gain>0&&r.next.gain===Math.max(...r.candidates.map(v=>v.gain)));
 assert(Math.abs(r.correlation)<=1);
 const csv=r.rows.map(({x,y,s})=>[x,y,s].join(',')).join('\n');
 const imported=run({...p,data:csv});
 assert.equal(imported.truth,null);close(imported.parameter,r.parameter);
 const fixed=run({...p,data:csv,background:'fixed',fixed:r.B});
 close(fixed.parameter,r.parameter);
 close(fixed.sigma,r.fixedSigma);
 const more=run({...p,data:csv+'\n'+[r.next.x,m.forward(r.next.x,r.parameter)[0]+m.background(r.next.x)*r.B,r.s].join(',')});
 close(((m.hi-m.lo)/more.sigma)**2,((m.hi-m.lo)/r.sigma)**2+r.next.gain,1e-5);
}
const p=config(5),data='1 2 1\n2 3 1\n3 4 1';
const r=run({...p,data});
close(r.parameter,1);close(r.B,1);close(r.sigma,Math.sqrt(.5));close(r.correlation,-6/Math.sqrt(42));
const repeat='2 1 1\n2 2 1\n2 3 1';
assert(!run({...p,data:repeat}).identifiable);
assert(run({...p,data,hi:.5}).edge);
for(const bad of [{hi:0},{seed:.5},{data:'1 2 0\n2 3 1\n3 4 1'},{data:'1 2 1\n2 3 1\n91 4 1'}])
 assert.throws(()=>run({...p,...bad}),RangeError);
console.log('20 noisy inverse problems, profiled gradients, covariance and experiment design passed');

let worst=0,maxGradientError=0;
for(let seed=1;seed<=20;seed++)for(const [i,m] of models.entries()){
 const r=run({...config(i),seed});
 assert(r.identifiable&&r.sigma>0);
 worst=Math.max(worst,Math.abs(r.parameter-m.truth)/r.sigma);
 maxGradientError=Math.max(maxGradientError,r.gradientError);
}
assert(worst<4&&maxGradientError<1e-5);
console.log('400 noisy references, max normalized error',worst,'gradient discrepancy',maxGradientError);
