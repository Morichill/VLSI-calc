'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','transport','physics','electroMap'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [sheet,cases]=Function('strings','$',body+'\nreturn [physicsSheets.electroMapLab,emCases]')({},()=>({}));
const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
const run=opts=>sheet.run({...defaults,...opts});
assert.equal(cases.length,20);
for(let i=0;i<20;i++){
 const pair=String(i),phiA=cases[i][3],phiB=[5,5,4.55,6.5,4.3,4.2,4.2,4.2,4.2,4.15,4.2,5,3.95,5,4.6,5,5,4.2,4.2,4.2][i];
 const r=run({pair,phiA,phiB});
 const refined=run({pair,phiA,phiB,steps:2,dv:.001});
 assert(Math.abs(refined.C/r.C-1)<.002);
 assert(Math.max(...refined.map.map((v,j)=>Math.abs(v-r.map[j])))<1e-8);
 assert(r.C>0&&Number.isFinite(r.C));
 assert(Math.abs(r.relative)<1e-10);
 assert.equal(r.sweep.length,5);
 for(const q of r.sweep){
  assert(Math.abs(q.gauss)<1e-23);
  assert(q.fixed>0);
  if(i>=18)assert.notEqual(q.Qaux,0);
 }
 assert(r.rows.every(q=>q.Ec>q.Ev&&q.Ef===0));
 assert(r.rows.some(q=>q.ionized>0&&q.ionized<1));
}

const aux=run({pair:'19',aux:.15});
assert.equal(aux.sweep[0].aux,0);
assert.equal(aux.sweep.at(-1).aux,.15);
assert.deepEqual(aux.rows.map(v=>v.Ec),run({pair:'19'}).rows.map(v=>v.Ec));
const full=run({ion:'full',sheet:0});
assert(full.rows.every(v=>v.ionized===0||v.ionized===1));
assert.equal(full.sweep[0].fixed,0);
const reverse=run({V:-.2,sheet:-1e10});
assert(reverse.sweep.at(-1).fixed<0&&reverse.C>0);
assert.throws(()=>run({steps:2.5}));
console.log('20 Poisson maps, voltage continuation, electrode balance, ionization and planar limit passed');
