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
for(const {readError,closeError,lines,flag,closed} of require('./macro_records.json')){
 const {I,io,invoke}=create(),units=[];
 io.start();
 io.closeUnit=unit=>{units.push(unit);return closeError};
 I[0x90400/4]=readError;
 I[0x90404/4]=1;
 invoke('MACOFF',[0x90400,0x90404]);
 assert.equal(I[0x90404/4],flag);
 assert.deepEqual(units,closed);
 assert.deepEqual(io.text().split('\r\n').slice(0,-1),lines);
}
console.log('Native MACOFF records matched, including leading columns and blank lines');
console.log('1701–1720 · 4 native flag and I/O traces twice, direct vs included route passed');
