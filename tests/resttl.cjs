const assert=require('node:assert/strict'),create=require('../src/kernel'),ref=require('./resttl.json');
for(const [ratio,oxide,depth,count] of ref.vectors){
 const {I,F,invoke}=create();
 I.fill(0xa5a5a5a5,0x67000/4,0x90000/4);
 F[0x68a74/4]=ratio;F[0x69250/4]=oxide;F[0x69254/4]=depth;I[0x6e550/4]=count;
 const expected=I.slice(),reals=new Float32Array(expected.buffer);
 for(const [addr,n] of ref.writes)expected.fill(0,+addr/4,+addr/4+n);
 reals.fill(1/F[0x68a74/4],0x74320/4,0x74320/4+6);
 reals[0x74978/4]=oxide;reals[0x6dc00/4]=depth;
 expected[0x6d630/4]=1;
 for(let j=1;j<=2;j++){
  expected[0x6e550/4]=count+j;
  invoke('RESTTL');
  assert.equal(I.subarray(0x67000/4,0x90000/4).findIndex((word,i)=>word!==expected[i+0x67000/4]),-1);
 }
}
console.log('RESTTL repeated twice on',ref.vectors.length,'vectors,',ref.words,'written words per call');
