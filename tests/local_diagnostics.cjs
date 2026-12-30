'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {collectLocalDiagnostics}=require('../src/localDiagnostics');
const example=require('../examples/training/local-diagnostics.json');
const run=input=>collectLocalDiagnostics(JSON.stringify(input));
const privateData={draft:'PRIVATE_RECIPE',password:'SECRET_TOKEN',path:'C:/Users/Private/experiments/a.vlsi'};
const report=run({...example,...privateData});
assert.equal(report.operation,'solver');
assert.deepEqual(Object.keys(report.conditions),['format','platform','architecture','version','compact','memoryMiB','logicalCpus','code','source']);
assert.equal(report.conditions.memoryMiB,4096);
assert.equal(report.conditions.logicalCpus,2);
assert.deepEqual(run({...report,...privateData}),report);
for(const [field,value] of Object.entries({...privateData,fixture:example.fixture})){
 assert(!Object.hasOwn(report.conditions,field));
 if(typeof value==='string')assert(!JSON.stringify(report).includes(value));
}
for(const key of ['platform','architecture','version','compact','memoryMiB','logicalCpus','code','source']){
 assert.throws(()=>run({...example,[key]:undefined}),new RegExp(key));
}
assert.throws(()=>run({...example,code:privateData.path}),/code/);
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report));
console.log('Diagnostic allowlist excludes projects, credentials and paths');
