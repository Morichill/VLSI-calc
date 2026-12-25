'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const body=['physics','diodeFeedback'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [parse,solve]=Function('strings','$','labCheck',body+'\nreturn [readDiodeFeedback,solveDiodeFeedback]')({},()=>({}),assert);
const fixture=fs.readFileSync('examples/devices/diode-feedback.json','utf8');
const spec=parse(fixture),run=p=>solve(JSON.stringify(p));
assert.throws(()=>run({...spec,loadResistanceOhm:undefined}),{message:'loadResistanceOhm'});
assert.throws(()=>run({...spec,thermalResistanceKW:undefined}),{message:'thermalResistanceKW'});
assert.throws(()=>run({...spec,iv:undefined}),{message:'iv'});
assert.throws(()=>run({...spec,voltageV:[0,.4,.4,1.2,1.6,2]}),{message:'voltageV.2'});

const cold=run({...spec,thermalResistanceKW:0});
assert.equal(cold.rows.length,spec.supplySweep.points);
for(const row of cold.rows){
 assert.equal(row.temperatureK,300);
 assert.equal(row.currentA,row.isothermalCurrentA);
 assert.equal(row.state,'stable');
 assert(Math.abs(row.currentA-row.supplyV/41)<1e-14);
}
const r=solve(fixture),last=r.rows.filter(row=>row.supplyV===2);
assert.deepEqual(last.map(row=>row.state),['stable','unstable','stable']);
assert(Math.abs(last[0].temperatureK-(300+140*4*.025/1.025**2))<1e-9);
const ref=[[300,320,.025,.025],[320,360,.025,.85],[360,460,.85,.9]];
for(const row of last){
 const [a,b,g0,g1]=ref.find(([a,b])=>row.temperatureK>=a&&row.temperatureK<=b);
 const g=g0+(g1-g0)*(row.temperatureK-a)/(b-a);
 const I=2*g/(1+g);
 assert(Math.abs(row.currentA-I)<1e-11);
 assert(Math.abs(row.temperatureK-300-140*(2-I)*I)<1e-8);
}
assert(r.rows.every(row=>Math.abs(row.balanceK)<1e-8));
const out=run({...spec,thermalResistanceKW:5000});
assert.equal(out.sweep.at(-1).equilibria,0);
assert(!out.rows.some(row=>row.supplyV===2));

// The zero of net heating at 364 K is tangent within a temperature interval.
const tangent=run({...spec,thermalResistanceKW:100,
 iv:[[300,.025],[340,.09375],[400,.484375],[460,.484375]].map(([temperatureK,g])=>
  ({temperatureK,currentA:spec.voltageV.map(v=>g*v)}))});
const fold=tangent.rows.find(row=>row.supplyV===2&&Math.abs(row.temperatureK-364)<1e-6);
assert(fold&&fold.state==='neutral'&&Math.abs(fold.balanceK)<1e-8);

// A stationary point on a voltage-grid knot has different slopes on its two sides.
const kink=run({...spec,thermalResistanceKW:100,voltageV:[0,.8,2],
 iv:[{temperatureK:300,currentA:[0,.6,1.5]},{temperatureK:460,currentA:[0,1.6,5]}]});
const knot=kink.rows.find(row=>row.supplyV===2&&Math.abs(row.temperatureK-396)<1e-6);
assert(knot&&knot.state==='stable'&&Math.abs(knot.diodeV-.8)<1e-10);
assert(Math.abs(knot.leftSlope+1+1/12)<1e-10&&Math.abs(knot.rightSlope+1.1)<1e-10);
assert.throws(()=>run({...spec,loadResistanceOhm:0,thermalResistanceKW:100,
 iv:[{temperatureK:300,currentA:spec.voltageV.map(()=>0)},
  {temperatureK:460,currentA:spec.voltageV.map(v=>.4*v)}]}),{message:'non-isolated equilibrium'});
console.log('Diode isothermal limit, three equilibria, tangent root and temperature bounds passed',
 last.map(row=>row.temperatureK));
