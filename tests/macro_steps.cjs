const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const create=require('../src/kernel'),run=require('../src/engine');
const rows=JSON.parse(vm.runInNewContext(fs.readFileSync('src/macroReference.js','utf8')+'JSON.stringify(macroReference)'));
for(const {active,close,trace} of rows){
 for(let j=0;j<2;j++){
  const {I,io}=create(),units=[];
  I[0x670c0/4]=active;
  io.closeUnit=u=>{units.push(u);return close};
  assert.deepEqual([98,98,99,99].map(io.macroStep),trace);
  assert.deepEqual(units,active?[8]:[]);
  if(active){
   assert.equal(io.text().includes('CAN NOT BE CLOSED'),!!close);
   assert.equal(io.text().match(/MODE OFF/g).length,1);
  }
 }
}
const path='GRID DXSI=.02 XMAX=2\nSUBSTR ELEM=B CONC=1e15\nPLOT';
const a=run('MACRO\n'+path,{},undefined,create);
assert.equal(a.macroExit,undefined);
const b=run('MACRO FILE=a.mac',{'a.mac':path},undefined,create);
assert.deepEqual(b.macroExit,rows[2].trace[2]);
assert.deepEqual(a.plots[0].curves,b.plots[0].curves);
console.log('1701–1720 · 4 native flag and I/O traces twice, direct vs included route passed');
