'use strict';
const assert=require('node:assert/strict');
const kernel=require('../src/kernel');
const run=require('../src/engine');

const capture=process.argv[2]==='--capture';
for(const [id,pressure,coefficients] of [
  ['zero-pressure',0,''],
  ['zero-parabolic',1,' PRTELT=0 PRTEHT=0']
]){
  const command='OXIDIZE MODE="Dry oxidation" TEMP=1000 OXTHI=.03um PRES='+pressure+'bar';
  const source=[
    'GRID DXSI=.035um XMAX=1um',
    'SUBSTR ELEM=Boron CONC=1e15',
    'XMODEL MODE="Dry oxidation" MODEL="Deal-Grove oxidation model"'+coefficients,
    command
  ].join('\n');
  const k=kernel();
  let initial,visits=0;
  function progress(i,n,cmd){
    if(capture&&cmd==='OXIDIZE'&&!initial)initial=Buffer.from(k.I.buffer,0x67000,0x16e00).toString('base64');
  }
  function invoke(name,args){
    if(name!=='OXIDI')return k.invoke(name,args);
    const accept=k.io.timeStep;
    k.io.timeStep=(t,dt,depth)=>{
      // Avoid an expensive watchdog timeout even if the guard regresses.
      assert.equal(++visits,1,id);
      assert.ok(Number.isNaN(depth),id);
      accept(t,dt,depth);
    };
    return k.invoke(name,args);
  }
  assert.throws(()=>run(source,{},progress,()=>({...k,invoke}),null,null,pressure===0),
    {message:'4|MODEL|OXIDI|invalidOxidationStep'});
  assert.equal(visits,1);
  assert.equal(k.io.timeStep,null);
  if(capture)console.log(JSON.stringify({id,initial,command}));
}
if(!capture)console.log('Both non-finite Deal-Grove cases stopped on the first invalid step');
