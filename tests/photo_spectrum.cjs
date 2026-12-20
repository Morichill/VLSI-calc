'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','xrd','transport','nano','barrierStack','filmLight','photoSpectrum'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [sheet,modes,transfer]=Function('strings','$','phTemp',body+'\nreturn [nanoSheets.photoSpectrumLab,psModes,psTransfer]')({},()=>({}));
const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
const run=(i,x={})=>sheet.run({...defaults,...modes[i],...x});
const close=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const sum=a=>a.reduce((x,y)=>x+y,0);
assert.deepEqual(transfer([3,6],3),[2,3,4]);
assert.equal(modes.length,20);
for(const [i,m] of modes.entries()){
 const r=run(i),n=run(i,{angle:0,points:3}),loss=run(i,{S:1e7,points:3});
 assert.equal(r.rows.length,101);
 assert(r.error<1e-10&&r.peak.EQE>0&&r.rows.some(v=>Math.abs(v.delta)>1e-5));
 for(const [j,v] of r.rows.entries()){
  assert(v.EQE>=0&&v.EQE<=v.Aactive+1e-12&&v.Aactive<=v.A+1e-12);
  close(sum(r.generation[j])*r.depth*1e-7/r.grid.length/defaults.flux,v.Aactive);
  close(sum(r.absorption[j]),v.Aactive);
 }
 for(let j=0;j<3;j++){
  const a=n.rows[j],b=r.rows[j*50];
  close(a.Rs,a.Rp);close(a.EQE,b.EQE0);
  assert(loss.rows[j].EQE<b.EQE);
 }
 const w=(m.lo+m.hi)/2;
 const c=run(i,{data:w+','+r.rows[50].EQE+'\n'+m.lo+',0',points:4});
 close(c.comparison[1].residual,0);
 close(c.rmse,r.rows[0].EQE/Math.SQRT2);
}
// Bare interface at Brewster incidence. A lossless quarter-wave film
// cancels reflection between air and a substrate of index 2.25.
const bare=run(0,{stack:'100 1 0 1 0 1',angle:Math.atan(1.5)*180/Math.PI});
close(bare.rows[0].Rp,0);close(bare.peak.EQE,0);
const ar=run(0,{stack:'100 1.5 0 1.5 0 1',ns:2.25,angle:0,lo:600});
close(ar.rows[0].R,0);close(ar.rows[0].T,1);
const thick=run(0,{stack:'100000 2 .3 2 .3 1',angle:0});
close(thick.rows[0].R,1.09/9.09);
for(const bad of [{data:'399 .3'},{data:'650 54'},{stack:'10 1 0 1 0 0'},{stack:'10 2 0 2 0 1\n10 2 0 2 0 1'},{lo:1200},{points:3.2}])
 assert.throws(()=>run(0,bad),RangeError);
console.log('20 stacks, Fresnel, Brewster, AR, conservation, collection and monochromator residuals passed');
