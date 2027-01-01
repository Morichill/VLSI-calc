'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {openAtomicExport}=require('./atomicExport.cjs');

const defaults=Object.freeze({mode:'auto',graphics:'auto'});
const maxBytes=1024;
function settings(value){
 if(!['auto','full','compact'].includes(value?.mode)||!['auto','software'].includes(value?.graphics)){
  throw new RangeError('runtime.settings');
 }
 return {mode:value.mode,graphics:value.graphics};
}

function readSettings(file){
 // This is the one small startup read needed before Electron's ready event.
 try{
  const info=fs.lstatSync(file);
  if(!info.isFile()||info.size>maxBytes)throw new RangeError();
  const data=JSON.parse(fs.readFileSync(file,'utf8'));
  if(data.version!==1)throw new RangeError();
  return {saved:settings(data),invalid:false};
 }catch(error){
  return {saved:defaults,invalid:error.code!=='ENOENT'};
 }
}

function launchOptions(saved,args,memoryMiB,logicalCpus){
 const forcedMode=args.includes('--vlsi-full')?'full':args.includes('--vlsi-compact')?'compact':null;
 const mode=forcedMode||saved.mode;
 const compact=mode==='compact'||(mode==='auto'&&(memoryMiB<=4608||logicalCpus<=2));
 const forcedSoftware=args.includes('--disable-gpu')||args.includes('--vlsi-software');
 return {compact,software:forcedSoftware||saved.graphics==='software',forcedMode,forcedSoftware};
}

function memoryMiB(processes,key){
 if(!processes.length||!processes.every(p=>Number.isFinite(p.memory[key])&&p.memory[key]>=0))return null;
 return Math.round(processes.reduce((sum,p)=>sum+p.memory[key],0)/1024);
}

function usage(processes){
 return {count:processes.length,workingMiB:memoryMiB(processes,'workingSetSize'),
  privateMiB:memoryMiB(processes,'privateBytes')};
}

const sampleMs=5000;
function compareUsage(before,after,elapsed,wall=elapsed){
 const current=usage(after);
 // A suspended monotonic clock can miss sleep, or wall time can jump.
 // In either case keep the end-of-window memory figures only.
 const onTime=ms=>Number.isFinite(ms)&&Math.abs(ms-sampleMs)<=1000;
 if(!onTime(elapsed)||!onTime(wall))return {...current,interrupted:true};
 // Lifetime counters from replacement processes cannot be compared to the old ones.
 if(!before.length||before.length!==after.length)return current;
 let total=0,gpu=0;
 for(const p of after){
  const prev=before.find(old=>old.pid===p.pid&&old.creationTime===p.creationTime);
  const seconds=p.cpu.cumulativeCPUUsage-prev?.cpu.cumulativeCPUUsage;
  if(!Number.isFinite(seconds)||seconds<0)return current;
  total+=seconds;
  if(p.type==='GPU')gpu+=seconds;
 }
 return {...current,percent:total*100000/elapsed,gpuPercent:gpu*100000/elapsed};
}

function createRuntime(app,os,args){
 const file=path.join(app.getPath('userData'),'vlsi-runtime.json');
 const memory=Math.floor(os.totalmem()/2**20),cpus=os.availableParallelism();
 let {saved,invalid}=readSettings(file);
 const initial=saved;
 const active=launchOptions(saved,args,memory,cpus);
 if(active.software)app.disableHardwareAcceleration();
 let writing=false,measurement;
 function describe(){
  const {gpu_compositing}=app.getGPUFeatureStatus();
  return {active,saved,invalid,initial,memory,cpus,
   accelerated:gpu_compositing==='enabled',usage:usage(app.getAppMetrics())};
 }
 async function save(value){
  const choice=settings(value);
  if(writing)throw new Error('runtime.busy');
  writing=true;
  let writer;
  try{
   writer=await openAtomicExport(file,maxBytes);
   await writer.append(Buffer.from(JSON.stringify({version:1,...choice})+'\n'));
   await writer.finish();
   saved=choice;
   invalid=false;
  }finally{
   writing=false;
   await writer?.abort();
  }
  return describe();
 }
 async function sample(){
  const begin=performance.now(),wall=Date.now(),before=app.getAppMetrics();
  await delay(sampleMs);
  return compareUsage(before,app.getAppMetrics(),performance.now()-begin,Date.now()-wall);
 }
 function measure(){
  if(!measurement)measurement=sample().finally(()=>{measurement=null});
  return measurement;
 }
 return {compact:active.compact,describe,save,measure};
}
module.exports={createRuntime,launchOptions,readSettings,compareUsage};
