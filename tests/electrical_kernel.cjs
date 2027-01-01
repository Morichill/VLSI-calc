'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const [mode,path]=process.argv.slice(2);
const kernel=require(mode==='bench'?path:'../src/kernel');
const simulate=require('../src/engine'),suite=require('../src/electricalCases');
const expected=mode?null:require('./electrical_kernel.json');
const image=I=>Buffer.from(I.buffer,0x67000,0x31000);
for(const proc of ['RESDEP','SESTRT','UTH','CNIEFF','UMOD','CHASUM','SENSIT','ANPASS']){
  if(mode==='bench' && process.argv[4]!==proc)continue;
  const {cases,setup}=suite(proc,kernel,simulate);
  if(mode==='bench'){
    const {I,run}=setup(cases[1]),b=image(I),initial=Buffer.from(b);
    const n=['RESDEP','SESTRT','UTH','SENSIT'].includes(proc)?300:100000;
    const repeat=count=>{for(let i=0;i<count;i++){if(n===300)initial.copy(b);
      if(proc==='ANPASS')b.writeFloatLE(-1,0x90000-0x67000);
      run()}};
    repeat(n/5);global.gc();const t=performance.now();repeat(n);
    console.log(proc,n,Math.round((performance.now()-t)*10)/10,process.resourceUsage().maxRSS);
    continue;
  }
  for(const [index,row] of cases.entries()){
    const {I,run,scalar,args}=setup(row),b=image(I),before=Buffer.from(b);
    run();
    if(mode==='capture'){
      const head=Buffer.alloc(128);head.write(JSON.stringify([proc,index,row,args,scalar]));
      process.stdout.write(Buffer.concat([head,before,b,Buffer.from(I.buffer,0x635bc,4)]));
    }else{
      const fixture=expected[proc][index];
      assert.deepEqual(row,fixture.input);
      if(row[2]===true){
        // The implanted fixture includes OXIDIZE TEMP=1050. INPOXI retains
        // that temperature for the next operation, also across the electrical call.
        const offset=0x6920c-0x67000;
        assert.equal(before.readFloatLE(offset),1050);
        assert.equal(b.readFloatLE(offset),1050);
      }
      const words=Object.keys(fixture.outputs).map(a=>I[Number(a)/4]);
      assert.deepEqual(words,Object.values(fixture.outputs),proc+index);
      const digest=()=>crypto.createHash('sha256').update(b).digest('hex');
      assert.equal(digest(),fixture.digest,proc+index);
      // Reconstruct the native digest using only the recorded workspace deltas.
      for(const [address,delta] of Object.entries(fixture.workspaceULP)){
        assert(Number(address)>=0x7a2e0 && Number(address)<0x7af60 && Math.abs(delta)===1);
        I[Number(address)/4]-=delta;
      }
      assert.equal(digest(),fixture.nativeDigest,proc+index);
    }
  }
  if(!mode)console.log(proc,cases.length,'passed');
}
