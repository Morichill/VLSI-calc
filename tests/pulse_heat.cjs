'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','xrd','transport','physics','pulseHeat'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [sheet,modes,tri]=Function('strings','$',body+'\nreturn [physicsSheets.pulseHeatLab,etDevices,phTri]')({},()=>({}));
const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
const run=(i,x={})=>sheet.run({...defaults,...modes[i],...x});
const close=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol*Math.max(1,Math.abs(b)),a+' vs '+b);
const sum=a=>a.reduce((x,y)=>x+y,0);
assert.equal(modes.length,20);
for(const [i,m] of modes.entries()){
 const r=run(i),a=run(i,{alpha:0,cycles:1}),b=run(i,{alpha:0,cycles:1,I:m.I/2});
 assert(r.hot.K>300&&r.hot.K<1200&&r.balance<1e-8&&r.tau>0&&r.tau<m.off,m.name);
 assert(r.hot.x_um>0&&r.hot.x_um<m.length);
 assert(r.foster.every(v=>v.K_W>0&&v.J_K>0));
 for(const p of r.periods){
  close(p.leftShare+p.rightShare,1);
  assert(p.left>0&&p.right>0&&p.input>0);
 }
 close(a.hot.K-300,4*(b.hot.K-300));
 const P=m.R*(m.I*.001)**2;
 close(a.periods[0].input/(P*m.on*1e-6),1);
 close(sum(a.hot.profile.map(v=>v.q_W_m3))*m.area*m.length*1e-18/16/P,1);
 const weights=a.hot.profile.map(v=>v.r_ohm/m.R);
 const g=m.k*m.area*16e-6/m.length,off=weights.map(()=>-g);
 const diag=weights.map((_,j)=>j===0?g+1/(m.left+.5/g):j===15?g+1/(m.right+.5/g):2*g);
 const dc=tri(off,diag,off,weights);
 close(sum(dc.map((x,j)=>x*weights[j])),r.Rth);
 close((a.rows[64].Tavg-300)/P,sum(a.foster.map(v=>v.K_W*(1-Math.exp(-m.on/v.tau_us)))));
 const synthetic=r.cooling.map(([t,d])=>t+','+(300+d)).join('\n');
 const replay=run(i,{data:synthetic});
 close(replay.observed,r.sampledTau);
 close(replay.delta,r.tau-r.sampledTau);
 assert(Math.abs(replay.delta)<.002*r.tau);
}
const symmetric=run(0,{left:50,right:50});
close(symmetric.periods[0].leftShare,.5);
assert(run(0,{left:0,right:0}).hot.K<symmetric.hot.K);
assert(run(0,{alpha:0}).hot.K<run(0).hot.K);
assert.equal(run(0,{off:.0001}).tau,null);
assert.equal(run(0,{data:'0 310\n2 309'}).observed,null);
close(run(0,{data:'0 310\n2 300'}).observed,2*(1-1/Math.E));
for(const bad of [{cycles:1.2},{data:'1 310'},{data:'0 320\n0 300'},{I:1e6}])assert.throws(()=>run(0,bad),RangeError);
console.log('20 thermal equivalents, DC, Foster, pulse scaling, energy and cooling passed');
