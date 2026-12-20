'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','xrd','transport','annealSeries'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [sheet,flux,advance]=Function('strings','$',body+'\nreturn [annealSeriesSheet,annealFlux,trAdvance]')({},()=>({}));
const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
const run=options=>sheet.run({...defaults,...options});
const close=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b);
const E=1.25,D0=.00001,series=[];
for(const T of [950,1060,1200])for(const time of [0,15,30,120]){
 const D=D0*Math.exp(-E/(8.617333262e-5*T));
 series.push([T,time,Math.sqrt(400+2e14*D*time)].join(','));
}
assert.equal(sheet.fields[0][2].length,20);
for(let i=0;i<20;i++){
 const pair=String(i),r=run({pair,series:series.join('\n')});
 close(r.fit.E_eV,E);close(r.fit.D0_cm2_s/D0,1);
 for(const s of [...r.ramp,...r.stairs]){
  close(s.error,0,1e-10);
  close((s.mobile+s.fixed+s.surface)/r.initialDose,1);
  assert(s.surface>0&&s.fixed>=0&&s.mobile>0);
 }
 assert(r.ramp.at(-1).fixed>0);
 assert(r.rows.some(v=>v.ramp!==v.stairs));
 assert(r.rows.every(v=>v.bound>=0&&v.mobile>=0&&v.mobile<=r.history[0].limit));
 const eq=run({pair,k:0,L:2,center:1,start:1200,hot:1200,limit:1e23});
 for(const v of eq.rows){close(v.ramp,v.stairs);assert.equal(v.bound,0)}
 for(const s of eq.ramp){
  close(s.delta_nm2,s.A_nm2+s.B_nm2,1e-5);
  close(s.surface,0);
 }
 const c=eq.history[0],D=(c.DA+c.DB)*1e8;
 for(const left of [0,1]){
  const h=.005,right=1-left,after=advance([left,right],h,1,D/h);
  const J=flux(D,h,after[0],after[1]);
  assert.equal(Math.sign(J),Math.sign(left-right));
  close(J*1e4/h,after[1]-right);
 }
}
const source=run({surface:1e21});
assert(source.ramp.at(-1).surface<1e21*.05e-4);
const matched=run({levels:12,steps:12});
assert.deepEqual(matched.ramp,matched.stairs);
assert(run({series:'1000,0,10\n1000,10,12'}).fit.E_eV===undefined);
for(const opts of [{f:-.1},{steps:7},{levels:2.5},{series:'900,1,2\n900,1,3'},{series:'900,0,3\n900,1,2'},{width:.001}])
 assert.throws(()=>run(opts));
console.log('20 anneal systems, mass, flux signs, analytic widths, finite reservoir and Arrhenius fit passed');
