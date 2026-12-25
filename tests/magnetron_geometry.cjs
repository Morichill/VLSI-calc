'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {readMagnetronGeometry,solveMagnetronGeometry}=require('../src/magnetronGeometry');
const raw=fs.readFileSync('examples/pvd/magnetron-trench.json','utf8');
const p=readMagnetronGeometry(raw),r=solveMagnetronGeometry(raw),n=p.grid;
const solve=spec=>solveMagnetronGeometry(JSON.stringify(spec));
const near=(x,y)=>assert(Math.abs(x-y)<1e-10);
assert.throws(()=>solve({...p,target:{...p.target,heightMm:undefined}}),{message:'target.heightMm'});
assert.throws(()=>solve({...p,target:{...p.target,exponent:-1}}),{message:'target.exponent'});
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 near(r.surfaces.horizontal[y*n+x].thicknessNm,r.surfaces.horizontal[y*n+n-1-x].thicknessNm);
 near(r.surfaces.left[y*n+x].thicknessNm,r.surfaces.right[y*n+x].thicknessNm);
}
const exact=60000/(Math.PI*(20**2+12**2));
assert(Math.abs(r.referenceNm-exact)/exact<.001);
const flat=solve({...p,substrate:{...p.substrate,trenchDepthMm:0}});
near(flat.surfaces.horizontal[(n*n-1)/2].thicknessNm,flat.referenceNm);
assert.equal(flat.surfaces.left.length,0);
const deep=solve({...p,substrate:{...p.substrate,trenchDepthMm:12}});
assert(deep.surfaces.horizontal[(n*n-1)/2].thicknessNm<r.surfaces.horizontal[(n*n-1)/2].thicknessNm);
const shifted=solve({...p,target:{...p.target,xMm:4}});
assert(Math.abs(shifted.surfaces.left[n*n-1].thicknessNm-shifted.surfaces.right[n*n-1].thicknessNm)>1);
console.log('Magnetron geometry, analytical disk reference, mirror symmetry and shadowing passed');
