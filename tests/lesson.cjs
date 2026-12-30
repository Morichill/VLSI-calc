'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const [models,project,run,grade]=Function('courseLab','labCheck',fs.readFileSync('src/lessonModels.js','utf8')+
 fs.readFileSync('src/lesson.js','utf8')+
 '\nreturn [lessonModels,lessonProject,lessonRun,lessonGrade]')(()=>{},assert.ok);
assert.equal(models.length,20);
let total=0;
for(const [i,m] of models.entries()){
 assert.equal(m[0].split('|').length,3);
 const outcomes=new Set();
 for(const variant of [1,2,3,4,5,11,312,9999]){
  for(const n of [8,16,32,64]){
   const p=project(i,variant,n),r=run(p);
   assert.deepEqual(p,project(String(i),variant,String(n)));
   assert.notEqual(p.probe,project(i,variant===1?2:1,n).probe);
   assert.equal(r.rows.length,n+1);
   assert.ok(r.lo.x<=p.probe&&r.hi.x>=p.probe);
   assert.ok(r.rows.every(({x,y})=>Number.isFinite(x+y)&&y>=0));
   outcomes.add(Math.abs(r.exact-r.rows[0].y)>=p.threshold);
   const ys=r.rows.map(v=>v.y);
   if(m[8]===2)assert.ok(Math.max(...ys)>Math.max(ys[0],ys[n]));
   else assert.ok(ys.slice(1).every((v,k)=>(v-ys[k])*(m[8]?-1:1)>=0));
   const interpolated=((r.hi.x-p.probe)*r.lo.y+(p.probe-r.lo.x)*r.hi.y)/(r.hi.x-r.lo.x);
   assert.ok(grade(r,interpolated.toFixed(3).replace('.',',')));
   assert.ok(grade(r,r.exact));
   for(const raw of ['',NaN,Infinity,'0xff',r.exact+2*r.tol])assert.ok(!grade(r,raw));
   total++;
  }
 }
 assert.equal(outcomes.size,2,i);
}
for(const args of [[-1,1,8],[20,1,8],[1,1.5,8],[2,10000,8],[1,0,8],[1,1,1e9]])assert.throws(()=>project(...args));
assert.equal(models[4][7](4),200);
assert.equal(models[10][7](Math.exp(2)),160);
assert.equal(models[19][7](0),100);
console.log(total,'lesson series, interpolation, tolerances and bounds passed');
