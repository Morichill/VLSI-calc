'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync('src/meter.js','utf8');
const research=fs.readFileSync('src/research.js','utf8');
const rng=research.match(/function rsRandom[^]*?\n}/)[0]+research.match(/const rsNormal=.*;/)[0];
const [models,run,stats]=Function('courseLab','courseField','rsSeed','labCheck',rng+'\n'+src+'\nreturn [meterModels,meterRun,meterStats]')(()=>{},()=>{},[],assert.ok);
assert.equal(models.length,20);
assert.equal(stats([{y:1},{y:3}]).u,1);
for(const [mode,m] of models.entries()){
 const p={mode,seed:123,bits:12,noise:0,drift:0,count:32,point:m[5],span:m[6],source:'sample',code:'S1'};
 const r=run(p);
 assert.ok(r.sweep.every(v=>Number.isFinite(v.y)&&Math.abs(v.adc)<=2047));
 assert.ok(Math.abs(r.mean-m[10](p.point,1))<=r.step/2);
 assert.ok(r.u<1e-10);
 for(const bits of [3,12,20]){
  const ref=run({...p,bits,source:'ref'});
  assert.ok(Math.abs(ref.mean-m[7])<=ref.step/2);
  assert.ok(ref.rows.every(v=>v.y===v.adc*ref.step));
  const ol=run({...p,bits,source:'ref',span:m[7]/2});
  assert.equal(ol.over,p.count);assert.equal(ol.mean,null);assert.equal(ol.u,null);
  assert.equal(run({...p,bits,source:'zero'}).mean,0);
 }
 const drift={...p,source:'zero',drift:2};
 assert.deepEqual(run(drift),run(drift));
 assert.notDeepEqual(run(drift).rows,run({...drift,seed:2}).rows);
 assert.deepEqual(run(drift).rows,run({...drift,count:512}).rows.slice(0,32));
 const blind=run({...p,source:'blind'});
 assert.equal(blind.sample,'S1');
 assert.notDeepEqual(blind.sweep,run({...p,source:'blind',code:'S2'}).sweep);
 assert.ok(blind.rows.every(v=>!('truth' in v)));
 for(const patch of [{point:m[4]+1},{bits:3.1},{count:1},{span:0},{seed:0},{noise:-1},{code:'S9'}])assert.throws(()=>run({...p,...patch}));
}
assert.equal(models[4][10](40,1),100);
assert.equal(models[14][10](5,1),-283);
assert.ok(Math.abs(models[18][10](10,1)+3.0103)<1e-4);
console.log('20 transfer curves, reference, ADC, overload, repeatability, blind codes and uncertainty passed');
