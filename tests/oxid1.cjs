'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const kernel=require(process.argv[2]==='bench'?process.argv[3]:'../src/kernel');
const simulate=require('../src/engine');
const {cases,setup:prepare}=require('../src/thermalCases')('OXID1',kernel,simulate,process.argv[2]);
function setup(c){
  const row=prepare(c);
  row.b=Buffer.from(row.b.buffer,row.b.byteOffset,row.b.byteLength);
  return row;
}
if(process.argv[2]==='bench'){
  const {b,run}=setup(cases[8]),initial=Buffer.from(b);
  const repeat=n=>{for(let j=0;j<n;j++){initial.copy(b);run()}};
  repeat(500);global.gc();const t=performance.now();repeat(10000);
  console.log({ms:performance.now()-t,buffer:b.buffer.byteLength,rssKiB:process.resourceUsage().maxRSS});
}else{
  const capture=process.argv[2]==='capture',expected=capture?null:require('./oxid1.json');
  for(const c of cases){
    const {b,run}=setup(c),before=Buffer.from(b);
    run();
    if(capture)process.stdout.write(Buffer.concat([Buffer.from(c[0].padEnd(24)),before,b]));
    else{
      const row=expected[c[0]];
      for(const [addr,bits] of Object.entries(row.outputs))
        assert.equal(b.readUInt32LE(Number(addr)-0x67000),bits,c[0]+' '+addr);
      assert.equal(crypto.createHash('sha256').update(b).digest('hex'),row.sha256,c[0]);
    }
  }
  if(!capture){assert.equal(Object.keys(expected).length,cases.length);console.log(cases.length,'OXID1 cases passed')}
}
