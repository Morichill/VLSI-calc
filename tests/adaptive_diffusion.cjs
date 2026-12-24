'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {readAdaptiveDiffusion,solveAdaptiveDiffusion}=require('../src/adaptiveDiffusion');
const raw=fs.readFileSync('examples/diffusion/closed-boron.json','utf8');
const source=readAdaptiveDiffusion(raw),r=solveAdaptiveDiffusion(raw);
const near=(a,b,tol=1e-12)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' ≠ '+b);
assert.throws(()=>readAdaptiveDiffusion(JSON.stringify({...source,tolerance:undefined})),{message:'tolerance'});
assert.throws(()=>readAdaptiveDiffusion(JSON.stringify({...source,layers:source.layers.map(x=>({...x,dCm2S:undefined}))})),
 {message:'layers.0.dCm2S'});
assert.throws(()=>solveAdaptiveDiffusion(JSON.stringify({...source,maxCells:6})),{message:'maxCells'});
assert.equal(r.before.cells.length,4);
assert.equal(r.after.cells.length,12);
assert.equal(r.after.cells.filter(c=>c.material==='SiO2').length,1);
assert(r.after.cells.every(c=>c.relativeError<=source.tolerance));
assert(r.after.cells.every(c=>c.leftUm>=.1||c.rightUm<=.1));
const analyticalDose=1e-4*(.1*2e18+.1*(1e19+5e18)/2+.3*(5e18+1e17)/2+.5*1e17);
for(const mesh of [r.before,r.after]){
 near(mesh.initialDose,analyticalDose);
 near(mesh.finalDose,analyticalDose);
 assert(mesh.cells.some(c=>c.initialCm3!==c.finalCm3));
}
const fine=solveAdaptiveDiffusion(JSON.stringify({...source,tolerance:.01}));
assert(fine.after.cells.length>r.after.cells.length);
near(fine.after.finalDose,analyticalDose);
const two={...source,seconds:.1,steps:1,layers:[{material:'Si',endUm:1,dCm2S:1e-8,points:[[0,4],[.5,0],[1,0]]}]};
const row=solveAdaptiveDiffusion(JSON.stringify(two)).before.cells;
near(row[0].finalCm3,1+1/1.8);
near(row[1].finalCm3,1-1/1.8);
two.layers[0].dCm2S=0;
const immobile=solveAdaptiveDiffusion(JSON.stringify(two));
assert(immobile.after.cells.every(c=>c.initialCm3===c.finalCm3));
console.log('Adaptive diffusion schema, interfaces, tolerance, analytical dose and two-cell solution passed');
