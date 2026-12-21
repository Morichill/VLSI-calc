'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync('src/pilot.js','utf8');
const research=fs.readFileSync('src/research.js','utf8');
const rng=research.match(/function rsRandom[^]*?\n}/)[0]+research.match(/const rsNormal=.*;/)[0];
const [models,flow,run]=Function('courseLab','courseField','rsSeed','labCheck',rng+'\n'+src+'\nreturn [pilotModels,pilotFlow,pilotRun]')(()=>{},()=>{},[],assert.ok);
assert.equal(models.length,20);
for(const [mode,m] of models.entries()){
 const p={mode,seed:123,time:10,cd:100,dose:100,wafers:100,control:'0',sw:5,sd:6,st:8,tolerance:8};
 const a=run(p);
 assert.ok(a.center.pass);
 assert.equal(a.target,a.center.value);
 assert.equal(a.checks.at(-1).N_cm3,a.center.N_cm3);
 assert.ok(a.checks.length>=3&&a.flow.budget>a.flow.after&&a.flow.after>=10);
 const masks=new Set(a.flow.stages.map(s=>s.mask));
 assert.deepEqual(flow(m,10,masks),a.flow);
 for(const mask of masks)if(mask!=='—'){
  const subset=new Set(masks);subset.delete(mask);
  assert.throws(()=>flow(m,10,subset));
 }
 assert.deepEqual(a,run(p));
 assert.notDeepEqual(a.rows,run({...p,seed:3}).rows);
 for(const k of ['sw','sd','st'])assert.notDeepEqual(a.rows,run({...p,[k]:0}).rows);
 const b=run({...p,time:30});
 assert.ok(Math.abs(b.flow.budget-a.flow.budget-20)<1e-8);
 assert.ok(b.center.depth_um>a.center.depth_um);
 for(const level of [0,1,2,3,4]){
  const r=run({...p,control:String(level)});
  assert.deepEqual(r.curve,a.curve);
  assert.equal(r.rows.filter(v=>v.value>=r.low&&v.value<=r.high).length,a.curve[level].good);
  if(level)assert.ok(a.curve[level].cost>a.curve[level-1].cost);
 }
 const flat=run({...p,sw:0,sd:0,st:0});
 assert.ok(flat.curve.every(v=>v.yield_pct===100));
 for(const patch of [{time:0},{seed:0},{wafers:2001},{wafers:10.1},{control:'5'}])assert.throws(()=>run({...p,...patch}));
 if(mode===0){
  const failed=run({...p,sw:0,sd:0,st:0,cd:50});
  assert.equal(failed.center.value,2000);
  assert.ok(failed.curve.every(v=>v.per_good===null&&v.good===0));
 }
}
console.log('20 flows, masks, thermal budgets, process variation and 100 yield scenarios passed');
