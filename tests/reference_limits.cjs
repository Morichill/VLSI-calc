'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {Worker}=require('node:worker_threads');
const run=require('../src/engine'),kernel=require('../src/kernel');
const header='GRID DXSI=.05um XMAX=2um\nSUBSTR ELEM=B CONC=1e15\n';
const reference='PARAMS REFFIL=input.ref\nPLOT';
const load='DATA FILE=input.ref MODE="Load: Experimental profiles"\n';
const htii='DATA FILE=input.ref MODE="Load: Profiles for high-temperature II"\n';
const profile=counts=>['Experiment','Time','','0',...counts.flatMap((count,i)=>[
 i%2?'B ACTIVE':'B',...Array.from({length:count},(_,j)=>j/200+' 1e16'),'1e30 1e30'
])].join('\n');
const solve=(text,route=reference)=>run(header+route,{'input.ref':text},undefined,kernel).plots[0];
const points=profile([311,90]),curves=profile(Array(11).fill(2));
for(const n of [399,400]){
 const plot=solve(profile([311,n-311]));
 assert.deepEqual(plot.refs.map(c=>c.x.length),[311,n-311]);
}
assert.equal(solve(profile(Array(10).fill(2))).refs.length,10);
assert.throws(()=>solve(points),{message:'4|REFPOINTS|input.ref #408'});
assert.throws(()=>solve(points.replace('B ACTIVE\n','B ACTIVE\n\n   \n')),{message:'4|REFPOINTS|input.ref #408'});
assert.throws(()=>solve(curves),{message:'4|REFCURVES|input.ref #45'});
assert.throws(()=>solve(profile([401])),{message:'4|REFPOINTS|input.ref #406'});
for(const [text,code] of [[points,'REFPOINTS'],[curves,'REFCURVES']]){
 assert.equal(solve(text,'PARAMS REFFIL=input.ref REFER=FALSE\nPLOT').refs.length,0);
 for(const prefix of [load,htii]){
  assert.equal(solve(text,prefix+'PLOT').refs.length,0);
  assert.throws(()=>solve(text,prefix+reference),new RegExp('^Error: 5\\|'+code+'\\|'));
 }
}

const source=name=>fs.readFileSync('src/'+name,'utf8');
const labels=vm.runInNewContext(source('locale.js')+'\nstrings');
for(const [code,limit] of [['REFPOINTS','400'],['REFCURVES','10']]){
 const locales=labels[code].split('|');
 assert.equal(new Set(locales).size,3);
 assert.ok(locales.every(s=>s.includes('REFFIL')&&s.includes(limit)));
}

// Exercise the browser entry point in a separate JS realm, with no CommonJS
// bindings available to the calculation and a real structured-clone boundary.
async function workerCheck(){
 const core=['kernel','recipeFields','paths','macros','solverWire','studioReader','engine']
  .map(name=>source(name+'.js')).join('\n');
 const script=source('index.html').split('<script id="worker" type="text/plain">')[1]
  .split('</script>')[0].replace('/*CORE*/',()=>core);
 const bridge="const {parentPort,workerData}=require('node:worker_threads');"+
  "const scope={performance,atob,btoa,TextDecoder,TextEncoder,onmessage:null,postMessage:(...args)=>parentPort.postMessage(...args)};"+
  "require('node:vm').runInNewContext(workerData,scope);parentPort.on('message',data=>scope.onmessage({data}));";
 const worker=new Worker(bridge,{eval:true,workerData:script});
 const route=header.replace('1e15','1e15[S]')+'PARAMS REFFIL=input.ref\nOPTIMIZE PROFILE=TRUE MXSTEP=2';
 const small='a\nb\nc\n0\nB\n0.1 1e16\n1 1e16\n1e30 1e30';
 const expected=run(route,{'input.ref':small},undefined,kernel).studies[0].best;
 assert.ok(expected);
 function request(route,text){
  return new Promise((resolve,reject)=>{
   function receive(packet){
    if(!packet.error&&!packet.result)return;
    worker.off('message',receive);worker.off('error',reject);resolve(packet);
   }
   worker.on('message',receive);worker.once('error',reject);
   worker.postMessage([route,{'input.ref':text},null,null,false,null,true,true]);
  });
 }
 try{
  assert.equal((await request(header+reference,points)).error,'4|REFPOINTS|input.ref #408');
  const packet=await request(route,small);
  assert.equal(packet.error,undefined);
  assert.deepEqual(packet.result.studies[0].best,expected);
 }finally{await worker.terminate()}
}
workerCheck().then(()=>console.log('REFFIL boundaries, cache, DATA, HTII, RU/EN/ZH and PROFILE worker passed'));
