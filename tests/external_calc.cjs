'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {readExternalJob,readExternalArchive}=require('../desktop/externalContract.cjs');
const {runExternalJob}=require('../desktop/externalRun.cjs');
const job=require('../examples/exchange/external-resistor.json');

(async()=>{
 const raw=JSON.stringify(job);
 assert.deepEqual(readExternalJob(raw),job);
 assert.throws(()=>readExternalJob(JSON.stringify({...job,control:undefined})),/control/);
 assert.throws(()=>readExternalJob(JSON.stringify({...job,control:'..'})),/control/);
 assert.throws(()=>readExternalJob(JSON.stringify({...job,solver:{id:'vlsi-resistor'}})),/solver.version/);
 const command={executable:process.execPath,args:[require.resolve('../desktop/referenceResistor.cjs')]};
 const success=await runExternalJob(raw,command);
 assert.deepEqual(success.archive?.output.values,[{name:'current',unit:'A',value:.002},{name:'power',unit:'W',value:.004}]);
 assert.deepEqual(readExternalArchive(JSON.stringify(success.archive)),success.archive);
 const changed=structuredClone(job);
 changed.inputs[0].value=3;
 assert.equal((await runExternalJob(JSON.stringify(changed),command)).archive.output.values[0].value,.003);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vlsi-test-external-'));
 const file=path.join(dir,'archive.json'),cwdRecord=path.join(dir,'control.txt');
 try{
  const saved=JSON.stringify(success.archive);
  await fs.writeFile(file,saved);
  const mismatch={...job,solver:{...job.solver,version:'wrong'}};
  const failed=await runExternalJob(JSON.stringify(mismatch),command);
  assert.equal(failed.error,'version');
  assert(!failed.archive);
  assert.deepEqual(failed.stages.map(s=>s.phase),['validated','version']);
  assert.equal(await fs.readFile(file,'utf8'),saved);
  const script=path.join(dir,'probe.cjs');
  await fs.writeFile(script,`
   const fs=require('node:fs');
   if(process.argv[2]==='--version'){
    console.log(JSON.stringify({format:'VLSI.external-solver/1',id:'vlsi-resistor',version:'1.0.0'}));
   }else{
    fs.writeFileSync(${JSON.stringify(cwdRecord)}, process.cwd());
    const job=JSON.parse(fs.readFileSync(0,'utf8'));
    if(job.inputs[0].value===3)setTimeout(()=>{},60000);
    if(job.inputs[0].value===4)process.exitCode=7;
    if(job.inputs[0].value===5)process.stdout.write('a'.repeat(50000));
    if(job.inputs[0].value===6)console.log(JSON.stringify({format:'VLSI.external-output/1',solver:job.solver,
      values:[{name:'current',unit:'W',value:1},{name:'power',unit:'W',value:1}]}));
   }`);
  for(const [value,expected] of [[3,'timeout'],[4,'exit'],[5,'size'],[6,'output']]){
   const mutated=structuredClone(job);
   mutated.inputs[0].value=value;
   mutated.timeoutMs=value===3?3000:10000;
   const reply=await runExternalJob(JSON.stringify(mutated),{executable:process.execPath,args:[script]});
   assert.equal(reply.error,expected,JSON.stringify(reply));
   if(value===4)assert.equal(reply.stages.at(-1).code,7);
   assert(!reply.archive);
   if(value===3)continue;
   const control=await fs.readFile(cwdRecord,'utf8');
   assert.equal(path.basename(control),'resistor');
   await assert.rejects(fs.stat(control),{code:'ENOENT'});
  }
 }finally{await fs.rm(dir,{recursive:true,force:true})}
 console.log('External process contract, archive, working directory, timeout and validation passed');
})().catch(error=>{console.error(error);process.exitCode=1});
