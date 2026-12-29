'use strict';

const externalLimit=48000;
function externalRequire(ok,field){
 if(!ok)throw new RangeError(field);
}
function externalDecode(text){
 externalRequire(typeof text==='string'&&text.length<=externalLimit,'size');
 try{return JSON.parse(text)}catch{throw new RangeError('JSON')}
}
function externalIdentifier(value,field){
 externalRequire(typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/.test(value),field);
 return value;
}
function externalUnit(value,field){
 externalRequire(typeof value==='string'&&/^[A-Za-z0-9µΩ°./^*_-]{1,24}$/.test(value),field);
 return value;
}
function externalIdentity(value){
 return {id:externalIdentifier(value?.id,'solver.id'),version:externalIdentifier(value?.version,'solver.version')};
}
function externalQuantities(data,field,defining=false){
 externalRequire(Array.isArray(data)&&data.length>0&&data.length<=32,field);
 const names=new Set();
 return data.map((item,i)=>{
  const key=field+'['+i+']';
  const name=externalIdentifier(item?.name,key+'.name'),unit=externalUnit(item?.unit,key+'.unit');
  externalRequire(!names.has(name),key+'.name');
  names.add(name);
  if(defining)return {name,unit};
  externalRequire(Number.isFinite(item.value),key+'.value');
  return {name,unit,value:item.value===0?0:item.value};
 });
}
function readExternalJob(raw){
 const job=externalDecode(raw);
 externalRequire(job?.format==='VLSI.external-job/1','format');
 const solver=externalIdentity(job.solver);
 const control=externalIdentifier(job.control,'control');
 // A logical label for a temporary directory, never a path from the job file.
 externalRequire(!/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(control)&&!control.endsWith('.'),'control');
 const timeoutMs=job.timeoutMs;
 externalRequire(Number.isInteger(timeoutMs)&&timeoutMs>=100&&timeoutMs<=120000,'timeoutMs');
 const inputs=externalQuantities(job.inputs,'inputs'),outputs=externalQuantities(job.outputs,'outputs',true);
 return {format:job.format,solver,control,timeoutMs,inputs,outputs};
}
function readExternalOutput(output,job){
 externalRequire(output?.format==='VLSI.external-output/1','output.format');
 const solver=externalIdentity(output.solver);
 externalRequire(solver.id===job.solver.id&&solver.version===job.solver.version,'output.solver');
 const values=externalQuantities(output.values,'output.values'),byName=new Map(values.map(q=>[q.name,q]));
 externalRequire(values.length===job.outputs.length,'output.values');
 for(const {name,unit} of job.outputs)externalRequire(byName.get(name)?.unit===unit,'output.values.'+name);
 return {format:output.format,solver,values:job.outputs.map(q=>byName.get(q.name))};
}
function readExternalArchive(raw){
 const report=externalDecode(raw);
 externalRequire(report?.format==='VLSI.external-archive/1'&&report.origin==='external','format');
 const job=readExternalJob(JSON.stringify(report.job)),output=readExternalOutput(report.output,job);
 const stages=['validated','version','process','output'];
 externalRequire(Array.isArray(report.stages)&&report.stages.length===stages.length&&
  report.stages.every((entry,i)=>entry?.phase===stages[i]&&entry.code===0),'stages');
 return {format:report.format,origin:'external',job,output,stages:stages.map(phase=>({phase,code:0}))};
}
if(typeof module!=='undefined')module.exports={externalLimit,externalDecode,readExternalJob,readExternalOutput,readExternalArchive};
