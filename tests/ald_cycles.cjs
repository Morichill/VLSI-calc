'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({$(){return {}},strings:{},compactMode:true});
for(const file of ['labSheet','xrd','transport','hetero','coatings','filmStack','growth','epiGrowth','mbeFront','mbeProgram','mbeStructure','cvdFlow','cvdMix','carbonizeStep','carbonize','sicPairs','vacuumGrowth','pvdTrace','aldCycles','filmStructure','sectionStats']){
 vm.runInContext(fs.readFileSync('src/'+file+'.js','utf8'),ctx,{filename:file+'.js'});
}
const models=vm.runInContext('growthModels',ctx);
function run(name,changes={}){
 const m=models.get(name);
 const p=Object.fromEntries(m.fields.map(([k,,v])=>[k,Array.isArray(v)?v[0][0]:v]));
 const r=m.run({...p,...changes});
 JSON.stringify(r,(_,v)=>{if(typeof v==='number')assert(Number.isFinite(v));return v});
 return r;
}
function close(a,b,tol=1e-9){assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b)}

const films=vm.runInContext('aldFilms',ctx);
for(let j=0;j<20;j++){
 const calc=opts=>run('aldCycles',{pair:String(j),N:30,block:5,...opts});
 const r=calc(),end=r.rows.at(-1);
 assert.equal(r.depth.length,41);
 assert.equal(r.layers.length,j<17?1:6);
 assert(Math.abs(r.layers.reduce((s,l)=>s+l.h,0)-end.h)<1e-12);
 assert(end.h>end.bottom&&end.bottom>0&&r.maxBalance<1e-14);
 const first=r.rows.findIndex(q=>q.active>=.95);
 assert.equal(r.delay,first<0?null:first);
 assert(r.depth.at(-1).delay!==0);
 assert.equal(r.map.at(-1).ratio.at(-1),end.conform);
 for(const d of r.drives){
  assert.equal(d.full,d.g);
  assert.equal(d.sweep[0].GPC,0);
  d.sweep.forEach(({GPC},i,a)=>assert(GPC<=d.g&&(!i||GPC>=a[i-1].GPC)));
 }
 const full=calc({initial:1,transfer:1,purge:20,A:500,B:500});
 full.rows.forEach(q=>{
  assert.equal(q.GPC,q.sat);
  assert.equal(q.dm,100*films[q.film][1]*q.GPC);
 });
 assert.equal(full.delay,0);
 const dirty=calc({purge:0}),clean=calc({purge:0,compete:0});
 assert(dirty.rows[1].blockedA>0&&dirty.rows[1].blockedB>0);
 assert(dirty.rows[1].tailB>r.rows[1].tailB&&dirty.rows.at(-1).h<clean.rows.at(-1).h);
 assert(Math.abs(calc({qcm:'1,'+(r.rows[0].mass+2)+'\n30,'+(end.mass-2)}).rmse-2)<1e-10);
 assert.throws(()=>calc({qcm:'31,1'}));
}
assert.throws(()=>run('aldCycles',{pair:'17',block:1,N:151}));
assert(run('aldCycles',{N:2000,AR:500,range:.1}).map.length<=81);
console.log('20 ALD systems, site balance, saturation, channels, QCM and laminates passed');
