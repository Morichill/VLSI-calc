'use strict';
const assert=require('node:assert/strict');
const {models}=require('../tools/evidence.cjs');
const cases=[];
for(const [group,[sheet,modes]] of models.entries()){
 const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
 const light=group===0;
 for(const [i,m] of modes.entries()){
  const id=(light?5110:5310)+10*i,p={...defaults,...m,mode:String(i)};
  if(light){
   p.points=9;
   const nm=[.2,.5,.8].map(x=>p.lo+x*(p.hi-p.lo));
   p.data=nm.map(v=>v+',0').join('\n');
   const raw=sheet.run(p);
   assert.throws(()=>sheet.run({...p,band:2,data:p.lo+',0'}),RangeError);
   for(const band of [1,5]){
    const input={...p,band},r=sheet.run(input);
    assert.deepEqual(r.rows,raw.rows);
    assert(r.comparison.every(a=>a.predicted>=0&&a.predicted<=1));
    cases.push({id,input,values:r.comparison.map(a=>[a.nm,a.predicted]),raw:raw.comparison.map(a=>a.predicted)});
   }
  }else{
   const raw=sheet.run(p);
   assert.equal(raw.cameraTau,raw.tau);
   assert.throws(()=>sheet.run({...p,exposure:p.off}),RangeError);
   assert.throws(()=>sheet.run({...p,exposure:p.off/3,data:'0,310\n'+p.off+',300'}),RangeError);
   for(const fraction of [.001,.05]){
    const input={...p,exposure:fraction*p.off},r=sheet.run(input);
    assert.equal(r.tau,raw.tau);
    assert(r.camera[0][1]<raw.cooling[0][1]&&r.cameraTau>0);
    const data=r.camera.map(([t,d])=>t+','+(p.T+d)).join('\n');
    const replay=sheet.run({...input,data});
    assert(Math.abs(replay.delta)<.003*r.cameraTau);
    cases.push({id,input,values:r.cameraTau,raw:r.tau});
   }
  }
 }
}
if(process.argv.includes('--dump'))process.stdout.write(JSON.stringify(cases));
else{
 const ref=require('./instrument_reference.json');
 assert.equal(ref.length,80);
 cases.forEach(({id,values},i)=>{
  assert.equal(id,ref[i].id);
  if(id<5310)values.forEach(([nm,v],j)=>assert(Math.abs(v-ref[i].expected[j])<1e-8));
  else assert(Math.abs(values/ref[i].expected-1)<1e-8);
 });
 console.log('20 stacks at two bandwidths and 20 devices at two shutter times passed');
}
