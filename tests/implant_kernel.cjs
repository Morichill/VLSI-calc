const assert=require('node:assert/strict'),fs=require('node:fs');
const kernel=require(process.argv[3]||'../src/kernel')();
const {I,F,invoke}=kernel,base=0x90000;
const args=Array.from({length:14},(_,i)=>base+i*4);
function compute(name,ion,energy,dose){
 const i=base/4,imp=name==='IMPPAR';
 I.fill(-1,i,i+14);
 I[i+(imp?1:0)]=ion;
 F[i+(imp?0:1)]=energy;
 if(!imp)F[i+2]=dose;
 invoke(name,imp?args:args.slice(0,6));
 return Array.from(I.subarray(i+(imp?2:3),i+(imp?14:6)));
}
if(process.argv[2]==='--read'){
 const cases=JSON.parse(fs.readFileSync(0,'utf8'));
 process.stdout.write(JSON.stringify(cases.map(row=>compute(...row))));
}else if(process.argv[2]==='--bench'){
 for(const name of ['IMPPAR','AMOIMP']){
  const iterations=name==='IMPPAR'?2000:100000;
  const imp=name==='IMPPAR',ptr=imp?args:args.slice(0,6);
  const run=j=>{
   I[base/4+(imp?1:0)]=j%7+1;
   F[base/4+(imp?0:1)]=j%950+5;
   invoke(name,ptr);
  };
  for(let j=0;j<1000;j++)run(j);
  const times=[];
  for(let trial=0;trial<5;trial++){
   global.gc();const t=performance.now();
   for(let j=0;j<iterations;j++)run(j);
   times.push(performance.now()-t);
  }
  console.log(name,iterations,times.sort((a,b)=>a-b)[2],I.buffer.byteLength,process.resourceUsage().maxRSS);
 }
}else{
 const {vectors}=require('./implant_kernel.json');
 for(let pass=0;pass<2;pass++)for(const [input,expected] of vectors){
  assert.deepEqual(compute(...input),expected,input.join(' '));
 }
 // Changing a knot or restoring an image must invalidate cached derivatives.
 for(const address of [0x668f0/4+10,0x61b0c/4+10]){
  const old=F[address],baseline=compute('IMPPAR',1,75,0);
  F[address]*=1.05;
  assert.notDeepEqual(compute('IMPPAR',1,75,0),baseline);
  F[address]=old;
  assert.deepEqual(compute('IMPPAR',1,75,0),baseline);
 }
 console.log(vectors.length,'IMPPAR and AMOIMP vectors matched twice');
}
