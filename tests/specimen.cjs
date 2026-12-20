'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let sheet;
const context=vm.createContext({researchLab:s=>sheet=s});
for(const file of ['labSheet','specimen'])vm.runInContext(fs.readFileSync('src/'+file+'.js','utf8'),context);
const defaults=Object.fromEntries(sheet.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
const types=vm.runInContext('specimenTypes',context);
assert.equal(new Set(types.map(v=>v[0])).size,20);
for(const [material,phase,method] of types){
 const run=overrides=>sheet.run({...defaults,material,phase,method,...overrides});
 const r=run(),[rho,ax,ay,az,cp,parallel,normal,n,k]=r.rows;
 assert.equal(rho.A,2299);
 assert.equal(rho.A_high,2299+1.96*Math.hypot(23,22.98));
 assert.equal(rho.delta,rho.B-rho.A);
 assert(rho.delta_low<rho.delta&&rho.delta_high>rho.delta);
 assert.equal(ax.A,2.5);assert.equal(ay.A,3.5);assert.equal(az.A,4.5);
 assert.equal(cp.A,680);assert.equal(parallel.A,114);assert.equal(normal.A,77.5);
 assert(Math.abs(n.A-3.65)<1e-10&&Math.abs(k.A-.065)<1e-10);
 assert.equal(run({T:450,lambda:400}).rows[0].A,2296);
 const {C,table}=defaults;
 for(const bad of [{C:C.replace('160','-1')},{C:C.replace('60 60 60','60 61 60')},
  {C:C.replace('160','1')},{phase:''},{method:''},{sample:''},{refA:'Demo B'},{lambda:801},{T:249},
  {table:table+'\nA,rho,250,2400,1'},{table:table.replace('A,rho,250','A,rho,320K')},
  {table:table.replace('B,k,800','B,k,500').replace('B,k,600','B,k,450')},{table:table.replace('2300,46','2300,-1')}]){
  assert.throws(()=>run(bad),{name:'RangeError'});
 }
}
console.log('20 sample passports, elasticity, interpolation, propagated uncertainty and bounds passed');
