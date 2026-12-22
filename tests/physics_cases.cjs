'use strict';
// Dump the very same presets used by the offline lab sheets for independent solvers.
const fs=require('node:fs'),assert=require('node:assert/strict');
function collect(light,factor=1){
 const files=light?['nano','barrierStack','filmLight','photoSpectrum']:['physics','pulseHeat'];
 const body=['labSheet','xrd','transport',...files].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
 const [sheet,modes]=Function('strings','$',light?'phTemp':'unused',body+'\nreturn '+(light?'[nanoSheets.photoSpectrumLab,psModes]':'[physicsSheets.pulseHeatLab,etDevices]'))({},()=>({}));
 const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
 return modes.map((m,i)=>{
  const input={...defaults,...m,mode:String(i),refine:String(factor)};
  if(light){input.points=9;input.cells*=factor}
  const r=sheet.run(input);
  const values=light?r.rows.map(({nm,R,T,Aactive,EQE})=>({nm,R,T,Aactive,EQE})):{tau:r.tau,Rth:r.Rth,peak:r.hot.K,avg:r.cooling[0][1]};
  return {id:(light?5110:5310)+10*i,input,values};
 });
}
const cases=[...collect(true),...collect(false)];
if(process.argv.includes('--grids')){
 const sets=[cases,...[2,4].map(f=>[...collect(true,f),...collect(false,f)])];
 process.stdout.write(JSON.stringify(sets));
}
else if(process.argv.includes('--dump'))process.stdout.write(JSON.stringify(cases));
else{
 const ref=require('./physics_reference.json');
 assert.equal(ref.length,40);assert.equal(cases.length,40);
 for(const [i,{id,values}] of cases.entries()){
  assert.equal(id,ref[i].id);
  const check=(v,r,tol)=>assert.ok(Number.isFinite(v)&&Math.abs(v-r)<=tol,id+' '+v+' vs '+r);
  if(i<20)assert.equal(values.length,9);
  if(i<20)values.forEach((v,j)=>{
   for(const k of ['nm','R','T','EQE','Aactive'])check(v[k],ref[i].values[j][k],1e-8);
  });
  else for(const [k,v] of Object.entries(values))check(v,ref[i].values[k],1e-8*Math.abs(ref[i].values[k]));
 }
 console.log('180 independent optical and 20 matrix exponential heat references passed');
}
