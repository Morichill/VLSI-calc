'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const code=['furnace','simsDepth'].map(x=>fs.readFileSync('src/'+x+'.js','utf8')).join('\n');
const solve=Function(code+'\nreturn solveSimsDepth')();
const spec=JSON.parse(fs.readFileSync('examples/devices/sims-depth.json','utf8'));
const run=p=>solve(JSON.stringify(p));
const near=(x,y)=>assert(Math.abs(x-y)<1e-13, x+' ≠ '+y);
const r=run(spec);
const sum=Array.from({length:17},(_,j)=>Math.exp(-((j-8)**2)/8));
const norm=sum.reduce((a,b)=>a+b,0);
assert.deepEqual(r.conditions,spec);
near(r.fwhmNm,4.709640090061899);
for(const row of r.rows){
 const distance=row.depthNm-20;
 near(row.expectedPerCm3/1e18,Math.abs(distance)<=8?sum[distance+8]/norm:0);
}
assert.equal(r.rows[0].edgeAffected,true);
assert(run({...spec,sigmaNm:0}).rows.every(row=>row.truePerCm3===row.expectedPerCm3));
const warped=run({...spec,anchors:[[0,0],[20,10],[40,40]]});
assert.equal(warped.rows[10].timeSeconds,20);
assert.equal(warped.rows[10].truePerCm3,1e18);
assert.throws(()=>run({...spec,sigmaNm:undefined}),{message:'sigmaNm'});
assert.throws(()=>run({...spec,anchors:[[1,0],[40,40]]}),{message:'profile.coverage'});
assert.throws(()=>run({...spec,anchors:[[0,0],[20,0],[40,40]]}),{message:'anchors.1.1'});
console.log('SIMS depth calibration, discrete Gaussian impulse response, limits and zero broadening passed');
