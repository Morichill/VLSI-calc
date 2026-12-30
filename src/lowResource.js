'use strict';

const lowResourceFormat='VLSI.low-resource-profile/1';
const lowResourceReport='VLSI.low-resource-report/1';
const lowResourceLimit=320000;
const lowResourceWorkloads={start:'startup',project:'io',oxidation:'compute',active:'compute',
 cancel:'interactive',history:'interactive',wafer:'visual',section:'visual',profiles:'visual',
 mesh:'compute',search:'compute',report:'io',macro:'compute',materials:'interactive',warm:'compute'};

function readLowResource(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,list,number,uniqueId,read}=schema;
 const p=read(raw,lowResourceFormat,lowResourceReport,'conditions',lowResourceLimit);
 const target=p.target;
 check(target?.os==='Windows 10','target.os');
 check(target.ramMiB===4096,'target.ramMiB');
 check(target.cores===2,'target.cores');
 function text(value,path,limit=80){
  check(typeof value==='string'&&value.trim().length>0&&value.length<=limit&&!/[\x00-\x1f]/.test(value),path);
  return value.trim();
 }
 const cpuClass=text(target.cpuClass,'target.cpuClass'),b=p.budget;
 const budget={jobMiB:number(b?.jobMiB,512,3072,'budget.jobMiB'),
  workingSetMiB:number(b.workingSetMiB,256,b.jobMiB,'budget.workingSetMiB'),
  actionMs:number(b.actionMs,10,60000,'budget.actionMs'),lagMs:number(b.lagMs,10,60000,'budget.lagMs'),
  idlePercentOfCore:number(b.idlePercentOfCore,0.01,100,'budget.idlePercentOfCore')};
 check(Number.isInteger(budget.jobMiB),'budget.jobMiB');
 const seen=new Set(),modes=['full','compact'];
 const scenarios=list(p.scenarios,1,16,'scenarios').map((entry,i)=>{
  const field='scenarios['+i+']',id=uniqueId(entry?.id,seen,field+'.id');
  check(Object.hasOwn(lowResourceWorkloads,id),field+'.id');
  check(entry.kind===lowResourceWorkloads[id],field+'.kind');
  return {id,kind:entry.kind};
 });
 const conditions={format:lowResourceFormat,target:{os:target.os,ramMiB:target.ramMiB,cores:target.cores,cpuClass},budget,scenarios};
 if(!Object.hasOwn(p,'measurements'))return {format:lowResourceReport,conditions,rows:[],comparisons:[]};
 const m=p.measurements;
 check(['example','restricted-process','hardware'].includes(m?.kind),'measurements.kind');
 const origin=text(m.origin,'measurements.origin',140),runKeys=new Set();
 const runs=list(m.runs,1,32,'measurements.runs').map((run,i)=>{
  const field='measurements.runs['+i+']';
  check(seen.has(run?.id),field+'.id');
  check(modes.includes(run.mode),field+'.mode');
  uniqueId(run.id+'-'+run.mode,runKeys,field+'.mode');
  check(typeof run.fingerprint==='string'&&/^[0-9a-f]{64}$/.test(run.fingerprint),field+'.fingerprint');
  const idleProcesses=list(run.idleProcesses,1,24,field+'.idleProcesses').map((item,j)=>{
   const path=field+'.idleProcesses['+j+']';
   return {type:text(item?.type,path+'.type',36),percentOfCore:number(item.percentOfCore,0,3200,path+'.percentOfCore'),
    privateMiB:number(item.privateMiB,0,32768,path+'.privateMiB')};
  });
  check(['clickMs','inputMs','cancelMs'].includes(run.maxActionKind),field+'.maxActionKind');
  return {id:run.id,mode:run.mode,fingerprint:run.fingerprint,
   peakWorkingSetMiB:number(run.peakWorkingSetMiB,0.001,32768,field+'.peakWorkingSetMiB'),
   peakWorkingSetProcess:text(run.peakWorkingSetProcess,field+'.peakWorkingSetProcess',36),
   peakCommitMiB:number(run.peakCommitMiB,0.001,32768,field+'.peakCommitMiB'),
   maxActionMs:number(run.maxActionMs,0,1e7,field+'.maxActionMs'),maxActionKind:run.maxActionKind,
   maxLagMs:number(run.maxLagMs,0,1e7,field+'.maxLagMs'),idleMs:number(run.idleMs,1000,1e7,field+'.idleMs'),idleProcesses};
 });
 conditions.measurements={kind:m.kind,origin,runs};
 const rows=runs.map(run=>{
  const idlePercentOfCore=run.idleProcesses.reduce((sum,p)=>sum+p.percentOfCore,0);
  const maxBy=key=>run.idleProcesses.reduce((a,b)=>a[key]>=b[key]?a:b);
  const limits={workingSet:run.peakWorkingSetMiB<=budget.workingSetMiB,commit:run.peakCommitMiB<=budget.jobMiB,
   action:run.maxActionMs<=budget.actionMs,lag:run.maxLagMs<=budget.lagMs,idle:idlePercentOfCore<=budget.idlePercentOfCore};
  return {id:run.id,mode:run.mode,peakWorkingSetMiB:run.peakWorkingSetMiB,peakCommitMiB:run.peakCommitMiB,
   peakWorkingSetProcess:run.peakWorkingSetProcess,maxActionMs:run.maxActionMs,maxActionKind:run.maxActionKind,
   maxLagMs:run.maxLagMs,idleMs:run.idleMs,idlePercentOfCore,
   dominantIdleProcess:maxBy('percentOfCore').type,largestIdlePrivateProcess:maxBy('privateMiB').type,
   limits,passed:Object.values(limits).every(Boolean)};
 });
 const comparisons=scenarios.map(({id})=>{
  const a=runs.find(run=>run.id===id&&run.mode==='full'),b=runs.find(run=>run.id===id&&run.mode==='compact');
  return {id,match:a&&b?a.fingerprint===b.fingerprint:null};
 });
 return {format:lowResourceReport,conditions,rows,comparisons};
}

if(typeof module!=='undefined')module.exports={readLowResource};
