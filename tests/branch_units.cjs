const assert=require('node:assert/strict'),kernel=require('../src/kernel'),run=require('../src/engine');
const head='GRID DXSI=.02 XMAX=3\nSUBSTR ELEM=B CONC=1e15\n';
function history(value,target){
 const s=run(head+'DEPOSIT OXTHI='+value+'[S]\nOPTIMIZE OXTHI='+target+' MXSTEP=4',{},undefined,kernel).studies[0];
 return s.history.map(m=>m.optim);
}
assert.deepEqual(history('50nm','8D1nm'),history('.05um','.08um'));
for(const n of [499,500,501,1000,1001]){
 const recipe=head+'COMMENT\n'.repeat(n-3)+'PLOT\n* trailing comment\n';
 if(n<=1000)assert.equal(run(recipe,{},undefined,kernel).executed,n);
 else assert.throws(()=>run(recipe,{},undefined,kernel),/1001\|LIMIT\|STEPS 1000/);
}
console.log('OPTIM scales before REAL*4 and reports first excess statement');
