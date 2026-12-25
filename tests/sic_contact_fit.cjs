'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=['transport','sicBarrier','sicContactFit'].map(name=>fs.readFileSync('src/'+name+'.js','utf8')).join('\n');
const [parse,fit]=Function('physicsLab',src+'\nreturn [readSicContactFit,fitSicContact]')(()=>{});
const raw=fs.readFileSync('examples/devices/sic-contact-iv.json','utf8');
const sample=parse(raw),run=p=>fit(JSON.stringify(p));
assert.throws(()=>run({...sample,areaCm2:undefined}),{message:'areaCm2'});
assert.throws(()=>run({...sample,temperatureK:undefined}),{message:'temperatureK'});
assert.throws(()=>run({...sample,points:undefined}),{message:'points'});
assert.throws(()=>run({...sample,points:sample.points.map(p=>({...p,currentA:1e-6}))}),{message:'current range'});
const r=fit(raw);
assert(Math.abs(r.barrierEv-1.27)<.0002);
assert(Math.abs(r.resistanceOhm-18)<.05);
assert(r.confidence95.barrierEv[0]<1.27&&r.confidence95.barrierEv[1]>1.27);
assert(r.confidence95.resistanceOhm[0]<18&&r.confidence95.resistanceOhm[1]>18);
assert(r.rmseV>0&&r.rmseV<.0003&&r.correlation<0&&r.correlation>-1);
assert.deepEqual([...new Set(r.rows.map(row=>row.dominant))],['junction','series']);
assert(r.crossoverA>.001&&r.crossoverA<.005);
for(const row of r.rows){
 assert.equal(row.residualV,row.voltageV-row.fitV);
 assert.equal(row.seriesV,r.resistanceOhm*row.currentA);
}
const u=8.617333262145e-5*sample.temperatureK;
const is=sample.areaCm2*sample.richardsonAcm2K2*sample.temperatureK**2*Math.exp(-.65/u);
const makePoints=resistance=>[1e-9,1e-8,1e-7,1e-6,1e-5,1e-4].map(currentA=>({
 currentA,voltageV:sample.ideality*u*Math.log1p(currentA/is)+resistance*currentA
}));
const low=run({...sample,points:makePoints(450)});
assert(Math.abs(low.barrierEv-.65)<1e-9&&Math.abs(low.resistanceOhm-450)<1e-5);
const constrained=run({...sample,points:makePoints(-100)});
assert(constrained.boundary&&constrained.resistanceOhm===0&&constrained.confidence95===null);
console.log('SiC joint fit, uncertainty, current regimes and input validation passed');
