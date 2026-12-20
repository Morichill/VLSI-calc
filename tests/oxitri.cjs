'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const [mode,path]=process.argv.slice(2);
const kernel=require(mode==='bench'?path:'../src/kernel');
const simulate=null;
const {cases,setup:prepare}=require('../src/thermalCases')('OXITRI',kernel,simulate,process.argv[2]);
function setup(c){
  const row=prepare(c);
  row.b=Buffer.from(row.b.buffer,row.b.byteOffset,row.b.byteLength);
  return row;
}
if(mode==='bench'){
  const {b,run}=setup(cases.at(-1)),initial=Buffer.from(b);
  const repeat=n=>{for(let j=0;j<n;j++){initial.copy(b);run()}};
  repeat(200);global.gc();const t=performance.now();repeat(2000);
  console.log({ms:performance.now()-t,buffer:b.buffer.byteLength,rssKiB:process.resourceUsage().maxRSS});
}else{
  for(const c of cases){
    const {b,run}=setup(c),before=Buffer.from(b),name=c.join('-');
    run();
    if(mode==='capture')process.stdout.write(Buffer.concat([Buffer.from(name.padEnd(24)),before,b]));
    else assert.equal(crypto.createHash('sha256').update(b).digest('hex'),require('./oxitri.json')[name].sha256,name);
  }
  if(mode!=='capture')console.log(cases.length,'OXITRI cases passed');
}