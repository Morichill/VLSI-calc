'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync('src/windowPlan.js','utf8');
const research=fs.readFileSync('src/research.js','utf8');
const rng=research.slice(research.indexOf('function rsRandom'),research.indexOf('function rsQuantile'));
const [topics,run,design,fit,basis,dot,signs,header]=Function('researchLab','labCheck','rsSeed',rng+'\n'+src+
 '\nreturn [wpTopics,wpRun,wpDesign,wpFit,wpBasis,wpDot,wpSigns,wpHeader]')(()=>{},assert.ok,[]);
assert.equal(topics.length,20);
const plan=design(123);
assert.notDeepEqual(plan,design(124));
for(const batch of [1,2]){
 const rows=plan.filter(v=>v.batch===batch);
 assert.equal(rows.length,27);
 assert.equal(rows.filter(v=>v.kind==='center').length,3);
 for(const sign of [-1,1]){
  const half=rows.filter(v=>v.kind===(sign===1?'D=ABC':'D=-ABC'));
  assert.equal(half.length,8);
  for(const {x:[a,b,c,d]} of half)assert.equal(a*b,sign*c*d);
 }
}
const expected=Array.from({length:16},(_,i)=>i-4.25);
const fitted=fit(plan.filter(v=>v.batch<3).map(v=>({...v,y:dot(expected,basis(v.x,v.batch===1?-1:1))})));
expected.forEach((v,i)=>assert.ok(Math.abs(v-fitted[i])<1e-10));
const csv=rows=>[header,...rows.map(v=>[v.topic,v.run,v.batch,v.A,v.B,v.C,v.D,v.y].join(','))].join('\n');
for(const [mode,m] of topics.entries()){
 const p={mode,seed:123,tol:10,noise:5,low:m[2],high:m[3],data:''};
 const a=run(p);
 assert.equal(a.rows.length,70);
 assert.equal(a.accepted+a.rejected.length,625);
 assert.ok(a.accepted>0&&a.limits.length===4,m[0]);
 assert.equal(a.confirmation.length,16);
 for(const c of a.confirmation)assert.ok(c.prediction>=p.low+a.guard-1e-8&&c.prediction<=p.high-a.guard+1e-8);
 assert.deepEqual(run(p),a);
 const edited=a.rows.map(v=>v.batch===3?{...v,y:v.y+100}:v);
 const b=run({...p,data:csv(edited.reverse())});
 assert.equal(b.synthetic,false);
 assert.deepEqual(b.effects,a.effects);
 assert.ok(b.rmse>a.rmse&&b.accepted===0&&b.confirmation.length===0);
 assert.throws(()=>run({...p,seed:124,data:csv(a.rows)}));
 assert.throws(()=>run({...p,data:csv([...a.rows.slice(1),a.rows[1]])}));
 const wide=run({...p,tol:50});
 assert.ok(wide.rejected.some(v=>v.reason==='bounds'));
 const constant=run({...p,data:csv(a.rows.map(v=>({...v,y:m[5]})))});
 assert.ok(constant.rmse<1e-8&&Math.abs(constant.curvature)<1e-10);
 assert.throws(()=>run({...p,low:p.high}));
}
console.log('20 designs, aliases, blocked quadratic recovery, holdout isolation, CSV validation and 320 boundary predictions passed');
