'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const [mode,path]=process.argv.slice(2),kernel=require(path?path:'../src/kernel');
const suite=require('../src/outputCases'),simulate=require('../src/engine');
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
for(const proc of ['PLOTER','EXPFMT','PRIOUT']){
  const {cases,setup}=suite(proc,kernel,simulate);
  if(mode==='bench'){
    const {run}=setup(2);
    for(let j=0;j<20;j++)run(false);
    global.gc();const t=performance.now();
    for(let j=0;j<200;j++)run(false);
    console.log(proc,performance.now()-t,process.resourceUsage().maxRSS);continue;
  }
  for(let i=0;i<cases.length;i++){
    const {state,args,run,I}=setup(i),{events,text}=run();
    const record={proc,i,args,events,trace:hash(JSON.stringify(events)),digest:hash(text),lines:text.split('\r\n').length-1};
    if(mode==='capture'){
      const json=Buffer.from(JSON.stringify(record)),size=Buffer.alloc(4);
      size.writeUInt32LE(json.length);
      process.stdout.write(Buffer.concat([size,json,Buffer.from(state.buffer),Buffer.from(I.buffer,0x67000,0x31000)]));
    }else{
      const ref=require('./output_kernel.json')[proc][i];
      assert.equal(record.digest,ref.digest,proc+i);
      assert.equal(hash(JSON.stringify(events)),ref.trace);
      for(const [a,v] of Object.entries(ref.words))assert.equal(I[Number(a)/4],v,proc+i+' '+a);
    }
  }
  if(!mode)console.log(proc,cases.length,'passed');
}