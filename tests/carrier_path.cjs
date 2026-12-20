'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','xrd','transport','physics','junctionSG','devices','carrierPath'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [run,solve,types,make]=Function('strings','$','selected',body+'\nreturn [carrierPath,cpSolve,cpTypes,cpProfile]')({},()=>({}),()=>[{i:0,no:0,ox:0,x:[0,1],curves:[{sign:-1,active:[1e16,1e16]}],electric:{sigma:[1,1],electrons:[],holes:[],muN:[],muP:[]}}]);
const defaults={source:'manual',N:1e16,L:1,area:1,control:.04,V:.08,steps:3,tn:25,tp:50,trap:.02,mn:900,mp:300,vsat:1e7,G:0,avalanche:1e21,critical:2e5,damping:1,left:'ohmic',right:'ohmic',speed:1e5,data:''};
for(let j=0;j<20;j++){
 const p={...defaults,kind:String(j),G:j>=14&&j<=16?1e18:0};
 const r=run(p);
 assert.equal(r.rows.length,21);
 assert.equal(r.paths.length,3);
 for(const q of r.rows){
  assert(Math.abs(q.sum)<1e-19&&Math.abs(q.rawSum)<1e-15);
  assert(q.maxError<=1e-10);
 }
 const slow=run({...p,damping:.6});
 for(const [i,q] of slow.rows.entries()){
  const d=Math.abs(q.right-r.rows[i].right);
  assert(d<1e-15+1e-6*Math.abs(q.right),[j,i,d]);
 }
 const profile=make(p,{stage:12,rows:[{x:0,N:1e16},{x:.5,N:-1e15},{x:1,N:1e16}]});
 assert.equal(profile.N[10],-1e15);
 assert.equal(profile.stage,12);
 assert(Number.isFinite(solve(p,profile,.04,0).right));
 // Independent signed uniform-slab series for the zero-control curve,
 // with field-generation disabled. A grounded BJT base halves the path.
 const [,sign,gate,ratio,ni]=types[j],length=profile.base?5e-5:1e-4;
 const n=(1e16+Math.hypot(1e16,2*ni))/2;
 const series=[-.08,0,.08].map(V=>{
  const field=V/length;
  const speed=m=>m*ratio*field/Math.hypot(1,m*ratio*field/p.vsat);
  return [0,V,1.602176634e-19*1e-8*(n*speed(p.mn)+ni*ni/n*speed(p.mp))].join(',');
 });
 const checked=run({...p,source:'route',G:0,avalanche:0,data:series.join('\n')});
 assert(checked.rmse<1e-15,[j,checked.rmse]);
 const ref=run({...p,data:'0 0 1e-9'});
 assert.equal(ref.rmse,Math.abs(ref.rows.find(q=>q.control===0&&q.bias===0).right-1e-9));
}
// Independent homogeneous-slab solution at both polarities.
const p={...defaults,kind:'0'};
const uniform=make(p,{stage:3,rows:[{x:0,N:1e16},{x:1,N:1e16}]});
for(const V of [-.08,-.04,0,.04,.08]){
 const field=V/1e-4,n=(p.N+Math.hypot(p.N,2e10))/2,holes=1e20/n;
 const drift=mu=>mu*field/Math.hypot(1,mu*field/p.vsat);
 const expected=1.602176634e-19*1e-8*(n*drift(p.mn)+holes*drift(p.mp));
 const result=solve(p,uniform,V,0);
 assert(Math.abs(result.right-expected)<1e-16);
 for(const f of result.faces)assert(Math.abs(f.direct+expected)<1e-16);
}
assert(solve({...p,left:'finite'},uniform,.08,0).right<solve(p,uniform,.08,0).right);
assert(solve({...p,vsat:1e4},uniform,.08,0).right<solve(p,uniform,.08,0).right);
assert.throws(()=>run({...p,data:'0 .5 1'}));
assert.throws(()=>run({...p,steps:2.5}));
console.log('20 SG sections, route interpolation, damping, independent slab I-V and contact balance passed');
