'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const [mode,path]=process.argv.slice(2);
const kernel=require(mode==='bench'?path:'../src/kernel');
const simulate=require('../src/engine');
const cases={
  short:'TEMP=850 TIME=.00001',dry:'MODE="Dry oxidation" TEMP=1000 TIME=.1',
  wet:'MODE="Wet oxidation" TEMP=1000 TIME=.1 PRES=2',
  ramp:'TEMP=900 TIME=.1 TRTE=100',cool:'TEMP=1000 TIME=.1 TRTE=-100',
  source:'TEMP=1000 TIME=.01 ELEM1=P CONC1=1e18',
  film:'MODE="Dry oxidation" TEMP=1100 OXTHI=.003',
  deal:'MODE="Dry oxidation" TEMP=1100 TIME=.5',
  chlorine:'MODE="Dry oxidation" TEMP=1000 TIME=.1 HCL=2'
};
function setup(name){
  const k=kernel(),stop={};
  const recipe=['GRID DXSI=.02 XMAX=.6','SUBSTR ELEM=B CONC=1e15',
    name==='deal'?'XMODEL MODE="Dry oxidation" MODEL="Deal-Grove oxidation model"':'',
    'OXIDIZE '+cases[name]].join('\n');
  k.io.now=new Date(1996,4,22,14,2,1);
  const args=[0x90000,0x90004];
  try{
    simulate(recipe,{},()=>{},()=>({...k,invoke(proc,values){
      if(proc==='OXIDI')throw stop;
      return k.invoke(proc,values);
    }}));
    assert.fail(name);
  }catch(e){if(e!==stop)throw e}
  k.invoke('OXID1',args);
  assert.equal(k.I[args[0]/4],0);
  k.I.fill(0,0xee000/4,0xf0000/4);
  const steps=[];
  if(mode!=='bench')k.io.timeStep=(...row)=>steps.push(row);
  return {b:Buffer.from(k.I.buffer,0x63840,0x347c0),steps,run:()=>k.invoke('OXID2',args)};
}
if(mode==='bench'){
  const {b,run}=setup('deal'),initial=Buffer.from(b);
  const repeat=n=>{for(let j=0;j<n;j++){initial.copy(b);run()}};
  repeat(100);global.gc();const t=performance.now();repeat(1000);
  console.log({ms:performance.now()-t,buffer:b.buffer.byteLength,rssKiB:process.resourceUsage().maxRSS});
}else{
  for(const name of Object.keys(cases)){
    const {b,steps,run}=setup(name),before=Buffer.from(b);
    run();
    if(mode==='capture'){
      const head=Buffer.alloc(28);head.write(name);head.writeUInt32LE(steps.length,24);
      process.stdout.write(Buffer.concat([head,before,b,Buffer.from(new Float32Array(steps.flat()).buffer)]));
    }else{
      const row=require('./oxid2.json')[name];
      assert.deepEqual(steps,row.steps,name);
      assert.equal(crypto.createHash('sha256').update(b).digest('hex'),row.sha256,name);
    }
  }
  if(mode!=='capture')console.log(Object.keys(cases).length,'OXID2 cases passed');
}