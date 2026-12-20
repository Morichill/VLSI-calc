const assert=require('node:assert/strict'),k=require(process.argv[3]||'../src/kernel')();
const {vectors}=require('./cumin.json');
function calc(x){k.F[0x90000/4]=x;return k.invoke('CUMIN',[0x90000])}
if(process.argv[2]==='--bench'){
 for(let j=0;j<1000;j++)calc(j%7+.125);
 global.gc();const t=performance.now();
 for(let j=0;j<100000;j++)calc(j%7+.125);
 console.log('CUMIN',performance.now()-t,k.I.buffer.byteLength,process.resourceUsage().maxRSS);
}else{
 for(const [x,y] of vectors)assert.equal(calc(x),y,String(x));
 console.log(vectors.length,'CUMIN results verified');
}
