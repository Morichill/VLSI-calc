const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ref=JSON.parse(vm.runInNewContext(fs.readFileSync('src/documentReference.js','utf8')+'JSON.stringify(documentReference)'));
const create=require('../src/kernel'),run=require('../src/engine');
const src='GRID DXSI=.02 XMAX=2\nSUBSTR ELEM=B CONC=1e15\nDEPOSIT OXTHI=.05\nPLOT';
for(let j=0;j<2;j++){
 const k=create(),states=[];
 const state=()=>[0x749a4,0x749a0,0x749a8,0x74978,0x74994,0x749ac].map(a=>k.I[a/4]>>>0);
 const capture=()=>({...k,invoke(name,args){
  if(name==='RESTTL'&&k.I[0x749a8/4]===1)states.push(state());
  const v=k.invoke(name,args);
  if((name==='RESTTL'||name==='GRID')&&states.length)states.push(state());
  return v;
 }});
 const r=run(src+'\nTITLE TITLE="Second"\nGRID DXSI=.01 XMAX=3\nSUBSTR ELEM=P CONC=1e16\nPLOT',{},undefined,capture);
 assert.deepEqual(states,ref.reset);
 assert.equal(r.plots[0].curves[0].symbol,'B');
 assert.equal(r.plots[1].curves[0].symbol,'P');
 assert.equal(r.plots[1].title,'Second');
 assert.equal(r.plots[1].interfaceShift,0);
 assert.equal(r.plots[1].experiment,1);
 const b=run(src+'\nTITLE TITLE="Reuse"\nSUBSTR ELEM=P CONC=1e16\nPLOT',{},undefined,create);
 assert.equal(b.plots[1].x.length,110);
 assert.equal(b.plots[1].curves.length,1);
}
console.log('TITLE → RESTTL → GRID and retained mesh matched twice');

const backup=vm.runInNewContext(fs.readFileSync('src/documentSession.js','utf8')+'macroBackupName');
for(const [name,expected] of ref.backup)assert.equal(backup(name),expected);
assert.deepEqual(ref.overwrite.map(r=>r.result),[1,0,1,0]);
assert.deepEqual(ref.empty.events,['FillFileDialog_']);
