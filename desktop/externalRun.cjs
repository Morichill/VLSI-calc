'use strict';
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {externalLimit,externalDecode,readExternalJob,readExternalOutput}=require('./externalContract.cjs');

function externalProcess({executable,args,env},flag,cwd,input,timeoutMs,signal){
 return new Promise(resolve=>{
  if(signal?.aborted)return resolve({error:'cancelled',code:null});
  const child=spawn(executable,[...args,flag],{cwd,env,windowsHide:true,stdio:['pipe','pipe','pipe']});
  let done=false,bytes=0,stderrBytes=0;
  const stdout=[],stderr=[];
  function abort(){end('cancelled')}
  const clock=setTimeout(()=>end('timeout'),timeoutMs);
  function finish(data){
   if(done)return;
   done=true;
   clearTimeout(clock);
   signal?.removeEventListener('abort',abort);
   resolve({...data,stderr:Buffer.concat(stderr).toString('utf8')});
  }
  function end(error){
   if(done)return;
   child.kill('SIGKILL');
   child.stdout.destroy();
   child.stderr.destroy();
   child.stdin.destroy();
   finish({error,code:null});
  }
  signal?.addEventListener('abort',abort,{once:true});
  child.stdout.on('data',chunk=>{
   bytes+=chunk.length;
   if(bytes>externalLimit)end('size');
   else stdout.push(chunk);
  });
  child.stderr.on('data',chunk=>{
   if(stderrBytes>=2048)return;
   const excerpt=chunk.subarray(0,2048-stderrBytes);
   stderr.push(excerpt);
   stderrBytes+=excerpt.length;
  });
  child.stdin.on('error',()=>{});
  child.on('error',()=>finish({error:'spawn',code:null}));
  child.on('close',(code,signal)=>finish(code===0?
   {code,stdout:Buffer.concat(stdout).toString('utf8')}:{error:'exit',code,signal}));
  child.stdin.end(input);
 });
}

async function runExternalJob(raw,command,signal){
 const stages=[];
 let job;
 try{job=readExternalJob(raw)}catch(e){return {error:'input',field:e.message,stages}}
 stages.push({phase:'validated',code:0});
 let directory,phase='directory';
 try{
  directory=await fs.mkdtemp(path.join(os.tmpdir(),'vlsi-solver-'));
  const cwd=path.join(directory,job.control);
  await fs.mkdir(cwd);
  const started=performance.now();
  function run(flag,input){
   const remaining=Math.ceil(job.timeoutMs-(performance.now()-started));
   return remaining<=0?{error:'timeout',code:null}:externalProcess(command,flag,cwd,input,remaining,signal);
  }
  phase='version';
  const version=await run('--version','');
  stages.push({phase,code:version.code});
  if(version.error)return {error:version.error,stages,stderr:version.stderr,signal:version.signal};
  let manifest;
  try{manifest=externalDecode(version.stdout)}catch{return {error:'version',stages}}
  if(manifest?.format!=='VLSI.external-solver/1'||manifest.id!==job.solver.id||manifest.version!==job.solver.version)
   return {error:'version',stages,field:job.solver.id+' '+job.solver.version};
  phase='process';
  const runResult=await run('--run',JSON.stringify(job)+'\n');
  stages.push({phase,code:runResult.code});
  if(runResult.error)return {error:runResult.error,stages,stderr:runResult.stderr,signal:runResult.signal};
  phase='output';
  let output;
  try{output=readExternalOutput(externalDecode(runResult.stdout),job)}catch(e){
   return {error:'output',field:e.message,stages:[...stages,{phase,code:null}]};
  }
  stages.push({phase,code:0});
  return {archive:{format:'VLSI.external-archive/1',origin:'external',job,output,stages}};
 }catch{
  return {error:phase,stages};
 }finally{
  if(directory)await fs.rm(directory,{recursive:true,force:true,maxRetries:3,retryDelay:50}).catch(()=>{});
 }
}

module.exports={runExternalJob};
