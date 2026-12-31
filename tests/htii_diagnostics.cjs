'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const run=require('../src/engine');
const kernel=require('../src/kernel');

const flow=[
  'GRID DXSI=.05um XMAX=2um',
  'SUBSTR ELEM=B CONC=1e15',
  'DATA FILE=in.ref MODE="Load: Profiles for high-temperature II"',
  'OXIDIZE TEMP=1000 TIME=1 MODE="High temperature implantation"'
].join('\n');
const files={'in.ref':'a\nb\nc\n0\nP\n0 1e15\n2 1e15\n1e30 1e30'};
const generic='4|MODEL|OXIDI',negative=generic+'|negativeSolution';
const k=kernel();
assert.throws(()=>run(flow,files,undefined,()=>k),{message:negative});
assert.equal(k.I[0x7e4c0/4],11);

// A Win386 adapter must still receive the original ERRTXT dialog and cleanup.
const hosted=kernel(),events=[];
hosted.io.dialogHost=(...args)=>{
  assert.equal(hosted.I[0x6148c/4],2);
  events.push(args);
  return 77;
};
assert.throws(()=>run(flow,files,undefined,()=>hosted),{message:generic});
assert.deepEqual(events,[['MAKE',0xab30,0],['DIALOG',0,'ERRTXT',0,77],['FREE',77]]);
assert.equal(hosted.I[0x6148c/4],4);
assert.equal(hosted.I[0x90000/4],1);

// Other OXIDI dialogs share the same severity. An old counter must not label them.
const other=kernel();
function invoke(name,args){
  if(name!=='OXIDI')return other.invoke(name,args);
  other.I[0x7e4c0/4]=11;
  other.io.startErrDialog(2);
}
assert.throws(()=>run(flow,files,undefined,()=>({...other,invoke})),{message:generic});

const source=['locale','navigation'].map(name=>fs.readFileSync(require.resolve('../src/'+name),'utf8')).join('\n');
const context=vm.createContext({});
vm.runInContext(source+'\nconst tr=k=>strings[k]?.split("|")[lang]??k;',context);
for(const [lang,phrase] of ['отрицательные значения','negative values','负值'].entries()){
  context.lang=lang;
  const normal=context.errorMessage(generic);
  assert.ok(normal.endsWith(' · OXIDI'));
  const message=context.errorMessage(negative);
  assert.ok(message.startsWith(normal+' · ')&&message.includes(phrase)&&message.includes('10'));
  assert.equal(context.errorMessage(generic+'|other'),normal);
}
console.log('OXIDI negative solution, generic fallback and RU/EN/ZH diagnostics passed');
