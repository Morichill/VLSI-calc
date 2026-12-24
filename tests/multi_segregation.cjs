'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {readMultiSegregation,solveMultiSegregation}=require('../src/multiSegregation');
const raw=fs.readFileSync('examples/segregation/moving-stack.json','utf8');
const spec=readMultiSegregation(raw);
const near=(a,b,scale=Math.max(1,Math.abs(b)))=>assert(Math.abs(a-b)<=1e-11*scale,a+' != '+b);
assert.throws(()=>readMultiSegregation(JSON.stringify({...spec,layers:[{...spec.layers[0],thicknessUm:null},...spec.layers.slice(1)]})),
 {message:'layers.0.thicknessUm'});
assert.throws(()=>readMultiSegregation(JSON.stringify({...spec,interfaces:[{finalUm:.24},spec.interfaces[1]]})),
 {message:'interfaces.0.ratio'});
assert.throws(()=>readMultiSegregation(JSON.stringify({...spec,interfaces:spec.interfaces.slice().reverse()})),
 {message:'interfaces.1.finalUm'});
const moved=solveMultiSegregation(raw);
assert.deepEqual(moved.finalBoundariesUm,[0,.24,.61,1]);
assert.equal(moved.history.length,120);
near(moved.totalInitialDose,1.75e14);
near(moved.totalFinalDose,1.75e14);
for(const row of moved.balance)near(row.residual,0,1.75e14);
for(const row of moved.history)near(row.rightCm3,row.leftCm3*row.ratio);
const equal={...spec,layers:spec.layers.map(l=>({...l,material:'Si',initialCm3:4e18,dCm2S:1e-13})),
 interfaces:spec.interfaces.map(i=>({...i,ratio:1}))};
const uniform=solveMultiSegregation(JSON.stringify(equal));
for(const row of uniform.cells)near(row.concentrationCm3,4e18);
for(const row of uniform.history){
 assert.equal(row.jumpCm3,0);
 near(row.flux,-row.velocityUmS*4e14,4e14);
}
near(uniform.balance[0].finalDose,.24*4e14);
const equilibrium={...spec,layers:spec.layers.map((l,i)=>({...l,initialCm3:[2e18,4e18,2e18][i]})),
 interfaces:[{ratio:2,finalUm:.2},{ratio:.5,finalUm:.65}]};
const steady=solveMultiSegregation(JSON.stringify(equilibrium));
for(const row of steady.cells)near(row.concentrationCm3,equilibrium.layers[row.layer-1].initialCm3);
for(const row of steady.history)near(row.flux,0,4e14);
console.log('Moving-interface segregation schema, layer balances, stationary partition and identical materials passed');
