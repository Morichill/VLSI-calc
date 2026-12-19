'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({$(){return {}},strings:{},compactMode:true});
for(const file of ['labSheet','xrd','transport','coatings','filmStack','growth','epiGrowth','carbonize','vacuumGrowth']){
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
for(const L of [0,.02,.7,10]){
 const r=run('mbe',{L});
 close(r.surface+r.desorbed+r.filmGe,r.inGe);
 close(r.dose,1.44e12);
 close(r.layers.reduce((a,x)=>a+x.h,0),r.z);
 if(!L)close(r.surface+r.desorbed,0);
}
close(run('mbe',{shutters:'100 4.995 0 0',periods:1}).z,10);
assert.throws(()=>run('mbe',{shutters:'10 6 -1 0'}));
for(const T of [650,1000,1500]){
 const r=run('epiCvd',{T});
 for(const k of [r.Si,r.Ge])close((k.used+k.out)/k.feed,1);
 close(r.xGe,r.Ge.flux/(r.Ge.flux+r.Si.flux));
}
close(run('epiCvd',{Ge:0}).xGe,0);
close(run('epiCvd',{Si:0}).xGe,1);
assert.throws(()=>run('epiCvd',{H:10}));
const seed=run('carbonize'),film=run('carbonize',{over:60});
close(seed.consumed*4.995e15,seed.usedC);
close(seed.consumed,film.consumed);
close(film.gasPairs,1.2e17);
assert(film.z>seed.z&&seed.coverage>.99);
close(run('carbonize',{flux:0}).z,0);
assert.throws(()=>run('carbonize',{available:.1}));
assert.throws(()=>run('carbonize',{flux:0,over:5}));
const si={name:'Si',a:0,b:100,x0:0,x1:0,sigma:0};
const stack=ctx.growthStack(film,[si]);
close(stack.at(-1).b,100+film.z-film.consumed);
close(stack.at(-1).a,film.z);
assert.throws(()=>ctx.growthStack(film,[{...si,name:'SiO2'}]));
console.log('MBE inventory, CVD feeds and 3C-SiC conversion passed');

for(const compactMode of [true,false]){
 ctx.compactMode=compactMode;
 const e=run('ebeamFilm',{delay:0});
 assert(e.mean>0&&e.T>300&&e.T<e.Tb);
 close(e.residual,0,1e-5);
 close(e.fraction,.95*(1-180**2/(75**2+180**2)),1e-7);
 close(run('ebeamFilm',{delay:120}).mean,0);
 close(run('ebeamFilm',{I:0,delay:0}).mg,0);
 assert.throws(()=>run('ebeamFilm',{U:30,I:2000,a:1}));
 const dc=run('magFilm',{duty:1,reactive:0});
 close(dc.theta,0);close(dc.yieldEff,.65);
 const mag=run('magFilm');
 assert(mag.mean>0&&mag.theta>0&&mag.theta<1&&mag.theta1<mag.theta0&&mag.mean<dc.mean);
 close(run('magFilm',{duty:0}).mean,0);
 close(run('magFilm',{P:0}).mean,0);
 close(run('magFilm',{measured:mag.mean}).calibration,1);
 assert(run('magFilm',{p:2}).mean<mag.mean);
 console.log('Compact',compactMode,'Al evaporation and magnetron mean nm',e.mean,mag.mean);
}
