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

for(const mode of [2,5]){
 const k=require('../src/kernel')();
 const counter=(mode===2?0x7ddc0:0x7ddc4)>>2;
 k.I[counter]=23;
 const memory=new DataView(k.I.buffer);
 for(const [msg,command,...expected] of require('./study_abort.json')[mode]){
  assert.equal(k.io.studyDialog(mode,msg,command),Number(msg===0x110));
  const values=[k.I[counter],memory.getUint16(mode===2?0x7ddcc:0x7ddce,true)];
  for(const [study,lock,slot] of [[mode,0,1],[mode,0,2],[mode,1,1],[7-mode,0,1]]){
    k.I[0x75410>>2]=study;
    k.I[0x76ca0>>2]=lock;
    values.push(k.io.cancelTest(slot));
  }
  assert.deepEqual(values,expected);
 }
}
console.log('Win386 study cancellation and reinitialization matched');
