'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const body=['labSheet','transport','linear','solverBench'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const [run,cases]=Function('strings','researchLab','$',body+'\nreturn [sbRun,sbCases]')({},()=>{},()=>({}));
const sample=(mode,p={})=>run({mode,n:8,levels:3,robin:2,tol:1e-9,refine:'uniform',...p});
const results=[];
for(let i=0;i<20;i++){
 const r=sample(i),a=sample(i,{refine:'local'}),b=sample(i,{robin:0});
 const [first,mid,last]=r.rows;
 for(const v of [r,a,b]){
  const end=v.rows.at(-1);
  assert(end.gap<1e-6&&end.L2<v.rows[0].L2&&(v===a||end.boundary<v.rows[0].boundary),JSON.stringify([i,end]));
  assert.equal(v.profile[0].u,1);
  assert(end.nnz<=6*end.N&&end.Jacobi>end.ILU);
 }
 assert.equal(a.rows.at(-1).N,18);
 assert(new Set(a.profile.slice(1).map((v,j)=>v.x-a.profile[j].x)).size>1);
 assert(first.L2/mid.L2>3&&mid.L2/last.L2>3);
 const times=Array.from({length:5},()=>{const t=performance.now();sample(i);return performance.now()-t});
 const ms=times.sort((x,y)=>x-y)[2];
 results.push({step:5501+10*i,L2:last.L2,boundary:last.boundary,tip:r.profile.at(-1).u});
 console.log('SolverBench',process.arch,5501+10*i,ms.toFixed(4),last.L2.toExponential(10));
}
const path='tests/solver_reference.json';
if(process.argv.includes('--write'))fs.writeFileSync(path,JSON.stringify(results,null,2)+'\n');
const ref=JSON.parse(fs.readFileSync(path));
assert.equal(cases.length,20);
assert.equal(ref.length,20);
results.forEach((v,i)=>{for(const k of Object.keys(v))assert(Math.abs(ref[i][k]-v[k])<1e-10)});
for(let i=0;i<20;i++){
 const fine=sample(i,{levels:4,robin:0}).rows.at(-1);
 assert(fine.N===64&&fine.gap<1e-6);
}
assert.throws(()=>sample(0,{n:20}),RangeError);
console.log('20 manufactured solutions, refinement, mixed boundaries, CSR and preconditioners passed');
