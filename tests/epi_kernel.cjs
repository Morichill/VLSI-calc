'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const [mode,path]=process.argv.slice(2);
const kernel=require(mode==='bench'?path:'../src/kernel');
const simulate=require('../src/engine');
const {cases,setup:prepare}=require('../src/thermalCases')('EPI',kernel,simulate,process.argv[2]);
function setup(c){
  const row=prepare(c);
  row.b=Buffer.from(row.b.buffer,row.b.byteOffset,row.b.byteLength);
  return row;
}
if(mode==='bench'){
  const {b,run}=setup('phosphorus'),initial=Buffer.from(b);
  const repeat=n=>{for(let j=0;j<n;j++){initial.copy(b);run()}};
  repeat(100);global.gc();const t=performance.now();repeat(200);
  console.log({ms:performance.now()-t,buffer:b.buffer.byteLength,rssKiB:process.resourceUsage().maxRSS});
}else{
  for(const name of Object.keys(cases)){
    const {b,steps,run}=setup(name),before=Buffer.from(b);
    run();
    if(mode==='capture'){
      const head=Buffer.alloc(28);head.write(name);head.writeUInt32LE(steps.length,24);
      process.stdout.write(Buffer.concat([head,before,b,Buffer.from(new Float32Array(steps.flat()).buffer)]));
    }else{
      const row=require('./epi_kernel.json')[name];
      assert.deepEqual(steps,row.steps,name);
      assert.equal(crypto.createHash('sha256').update(b).digest('hex'),row.sha256,name);
    }
  }
  if(mode!=='capture')console.log(Object.keys(cases).length,'EPI cases passed');
}