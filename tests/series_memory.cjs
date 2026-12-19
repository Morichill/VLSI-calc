'use strict';
// Execute the same worker entry point and generated kernel as the application.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('src/'+f+'.js','utf8');
const body=['kernel','paths','macros','engine'].map(read).join('\n')+'\n'+
 read('seriesLab').split('function rsSeriesView')[0];
const worker=Function('self','postMessage','module',body+'\nreturn rsJob');
let result;
const create=()=>worker({},r=>result=r,undefined);
const job=create();
function trial(j,energy,conc=1e15){
 const text='GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC='+conc+
  '\nIMPLANT ELEM=P ENERGY='+energy+' DOSE=1e13\nPLOT';
 j({data:{text,line:3}});
 const {times,reused,...numbers}=result;
 return numbers;
}
for(const [energy,conc] of [[50],[75],[85,1e16],[-1],[75],[50]]){
 const expected=trial(create(),energy,conc);
 assert.deepEqual(trial(job,energy,conc),expected);
}
const Native=global.ArrayBuffer;
let count=0;
global.ArrayBuffer=class extends Native{
 constructor(n){super(n);if(n===1048576)count++}
};
const start=performance.now();
try{
 const batch=create();
 for(let j=0;j<100;j++){
  assert.equal(trial(batch,40+j).state,'ok');
  assert.equal(!!result.reused,j>0);
 }
}finally{global.ArrayBuffer=Native}
console.log('100 parameter sweep jobs, kernel images',count,'ms',Math.round(performance.now()-start));
assert.equal(count,1);
