'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {solveInterfaceDeformation}=require('../src/interfaceDeformation');
const sample=require('../examples/exchange/interface-deformation.json');
const solve=spec=>solveInterfaceDeformation(JSON.stringify(spec));
const near=(a,b)=>assert(Math.abs(a-b)<1e-12,`${a} ≠ ${b}`);
const result=solve(sample);
assert.deepEqual(result.mesh.triangles,sample.region.triangles);
assert.deepEqual(result.journal[0].barycentric,[.75,0,.25]);
assert.deepEqual(result.mesh.points[0],[.6,1.05,.3]);
assert.equal(result.maximumThicknessChangeUm,0);
assert(result.rows.every(row=>row.beforeUm===.8&&row.afterUm===.8));
assert.deepEqual(solve(result),result);

const affine=structuredClone(sample);
affine.surface.displacement=affine.surface.points.map(([x,y])=>[x*100,y*200,(x-y)*500]);
// Winding can be clockwise. The shared diagonal remains unambiguous.
affine.surface.triangles[1].reverse();
const deformed=solve(affine);
for(const row of deformed.journal){
 const [x,y]=row.registeredXYUm;
 const expected=[x*.1,y*.2,(x-y)*.5];
 row.deltaUm.forEach((value,i)=>near(value,expected[i]));
}
assert.throws(()=>solve({...sample,registration:undefined}),/registration.method/);
assert.throws(()=>solve({...sample,region:{...sample.region,thicknessPairs:[[0,0]]}}),/thicknessPairs/);
assert.throws(()=>solve({...sample,surface:{...sample.surface,triangles:[[0,1,1]]}}),/surface.triangles/);
assert.throws(()=>solve({...sample,registration:{method:'project-xy',offset:[9,0]}}),/outside surface/);
const overlap=structuredClone(sample);
overlap.surface.triangles.push([0,1,2]);
assert.throws(()=>solve(overlap),/ambiguous/);
const collapsed=structuredClone(sample);
collapsed.surface.displacement=collapsed.surface.points.map(([x,y])=>[-1000*x,-1000*y,0]);
assert.throws(()=>solve(collapsed),/region.triangles.*collapsed/);
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(deformed));
console.log('Interface registration, affine interpolation, rigid thickness and invalid geometry passed');
