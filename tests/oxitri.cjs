'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const [mode,path]=process.argv.slice(2);
const kernel=require(mode==='bench'?path:'../src/kernel');
const cases=[[1,1,0],[2,0,0],[2,1,1],[3,0,1],[39,1,0],[100,0,0],[399,0,1],[400,1,1],[400,0,0]];
function setup([n,implicit,source]){
  const k=kernel(),{I,F}=k;
  const args=[0x90000,0x90004,0x6f820,0x7a920,0x770e0,0x77720,0x90008,0x9000c,0x6dee0,0x90010,0x783a0];
  I[args[0]/4]=n;F[args[1]/4]=1.234e14;
  I[args[6]/4]=implicit;I[args[7]/4]=source;F[args[9]/4]=.0123;
  for(let j=0;j<n;j++){
    F[args[2]/4+j]=1e15*(1+j%7);
    F[args[3]/4+j]=.03*(j%4+1);
    F[args[4]/4+j]=.02*(j%8+1);
    F[args[5]/4+j]=.37+j*.001;
    F[args[8]/4+j]=(j%2?-1:1)*3e15;
  }
  return {b:Buffer.from(I.buffer,0x67000,0x31000),run:()=>k.invoke('OXITRI',args)};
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