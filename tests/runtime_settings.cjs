'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {createRuntime,readSettings,launchOptions,compareUsage}=require('../desktop/runtime.cjs');

const defaults={mode:'auto',graphics:'auto'};
const custom={mode:'full',graphics:'software'};
assert(launchOptions(defaults,[],4096,4).compact);
assert(launchOptions(defaults,[],8192,2).compact);
assert(!launchOptions(defaults,[],8192,3).compact);
assert(!launchOptions(custom,[],4096,2).compact);
assert(launchOptions(custom,['--vlsi-compact'],8192,4).compact);
assert(!launchOptions(defaults,['--vlsi-compact','--vlsi-full'],4096,2).compact);
assert(launchOptions(defaults,['--disable-gpu'],8192,4).software);
assert(launchOptions(defaults,['--vlsi-software'],8192,4).software);
const sample=(pid,type,seconds)=>({pid,type,creationTime:1000+pid,
 cpu:{cumulativeCPUUsage:seconds},memory:{workingSetSize:4096,privateBytes:1024}});
const before=[sample(1,'Browser',0),sample(2,'GPU',1)];
const after=[sample(2,'GPU',1.25),sample(1,'Browser',.5)];
assert.deepEqual(compareUsage(before,after,5000),{
 count:2,workingMiB:8,privateMiB:2,percent:15,gpuPercent:5
});
for(const [mono,wall] of [[3217590,3217590],[5000,3217590],[6100,5000],[5000,3999],[NaN,5000],[5000,Infinity]]){
 assert.deepEqual(compareUsage(before,after,mono,wall),{
  count:2,workingMiB:8,privateMiB:2,interrupted:true
 });
}
assert.equal(compareUsage(before,after,6000,5998).percent,12.5);
assert.equal(compareUsage(before,after.slice(1),5000).percent,undefined);
assert.equal(compareUsage(before,[after[0],{...after[1],creationTime:1234}],5000).percent,undefined);
assert.equal(compareUsage(after,before,5000).percent,undefined);
delete after[0].memory.privateBytes;
assert.equal(compareUsage(before,after,5000).privateMiB,null);

async function main(){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vlsi-settings-'));
 const file=path.join(dir,'vlsi-runtime.json');
 const disabled=[];
 const app={getPath:key=>{assert.equal(key,'userData');return dir},
  getAppMetrics:()=>before,getGPUFeatureStatus:()=>({gpu_compositing:'enabled'}),
  disableHardwareAcceleration:()=>disabled.push(true)};
 const hardware={totalmem:()=>4096*2**20,availableParallelism:()=>4};
 try{
  assert.deepEqual(readSettings(file),{saved:defaults,invalid:false});
  const first=createRuntime(app,hardware,[]);
  assert(first.compact);
  const pending=first.save({...custom,extra:'discard'});
  await assert.rejects(first.save(defaults),/busy/);
  const status=await pending;
  assert.deepEqual(status.initial,defaults);
  assert.deepEqual(status.saved,custom);
  assert(status.active.compact);
  assert(!status.active.software);
  assert.equal(disabled.length,0);
  const stored=await fs.readFile(file,'utf8');
  assert.deepEqual(JSON.parse(stored),{version:1,...custom});
  assert(!createRuntime(app,hardware,[]).compact);
  assert.equal(disabled.length,1);
  for(const entry of [null,{},'auto',{...custom,mode:'none'},{...custom,graphics:'yes'}]){
   await assert.rejects(first.save(entry),/runtime.settings/);
   assert.equal(await fs.readFile(file,'utf8'),stored);
  }
  for(const data of ['no','x'.repeat(1025),JSON.stringify({version:2,...custom})]){
   await fs.writeFile(file,data);
   assert.deepEqual(readSettings(file),{saved:defaults,invalid:true});
  }
  await fs.unlink(file);
  await fs.mkdir(file);
  await assert.rejects(first.save(defaults));
  assert.deepEqual(first.describe().saved,custom);
  assert.deepEqual(await fs.readdir(dir),['vlsi-runtime.json']);
  await fs.rmdir(file);
  await first.save(defaults);
  assert.deepEqual(first.describe().saved,defaults);
  console.log('Runtime preferences, CLI precedence, atomic recovery and process counters passed');
 }finally{
  await fs.rm(file,{force:true});
  await fs.rmdir(dir);
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
