'use strict';

const assemblyQualificationFormat='VLSI.assembly-qualification/1';
const assemblyQualificationResult='VLSI.assembly-qualification-result/1';
const assemblyQualificationReportBytes=384000;

function solveAssemblyQualification(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const kelvinOffset=typeof module==='undefined'?temperatureOffsetK:require('./profileUnits').temperatureOffsetK;
 const {check,id,number,source,read}=schema;
 const protocol=read(raw,assemblyQualificationFormat,assemblyQualificationResult,'conditions',assemblyQualificationReportBytes);
 check(new TextEncoder().encode(JSON.stringify(protocol)).length<=48000,'size');
 function list(value,min,max,field){
  check(Array.isArray(value)&&value.length>=min&&value.length<=max,field);
  return value;
 }
 function unique(value,seen,field){
  id(value,field);
  check(!seen.has(value),field);
  seen.add(value);
  return value;
 }
 function condition(value,field){
  const conditionId=id(value?.id,field+'.id');
  const {temperature,exposure}=value;
  check(['K','degC'].includes(temperature?.unit),field+'.temperature.unit');
  number(temperature.value+kelvinOffset(temperature.unit),0,5000,field+'.temperature.value');
  check(Number.isFinite(temperature.value),field+'.temperature.value');
  check(['s','min','h','cycles'].includes(exposure?.unit),field+'.exposure.unit');
  number(exposure.value,0,1e9,field+'.exposure.value');
  check(exposure.unit!=='cycles'||Number.isInteger(exposure.value),field+'.exposure.value');
  return {id:conditionId,temperature:{value:temperature.value,unit:temperature.unit},
   exposure:{value:exposure.value,unit:exposure.unit}};
 }
 const origin=source(protocol.source);
 const groupIds=new Set();
 const groups=list(protocol.groups,2,8,'groups').map((group,i)=>{
  const field='groups['+i+']';
  const groupId=unique(group?.id,groupIds,field+'.id');
  check(['test','control'].includes(group.role),field+'.role');
  return {id:groupId,role:group.role};
 });
 check(groups.some(group=>group.role==='control')&&groups.some(group=>group.role==='test'),'groups.roles');
 const roles=new Map(groups.map(group=>[group.id,group.role]));
 const stageIds=new Set(),requirements=new Map();
 const stages=list(protocol.stages,1,16,'stages').map((stage,i)=>{
  const field='stages['+i+']',stageId=unique(stage?.id,stageIds,field+'.id');
  const covered=new Set();
  const criteria=list(stage.criteria,1,groups.length,field+'.criteria').map((criterion,j)=>{
   const path=field+'.criteria['+j+']';
   const group=unique(criterion?.group,covered,path+'.group');
   check(groupIds.has(group),path+'.group');
   const {minObservations,maxFailures}=criterion;
   check(Number.isInteger(minObservations)&&minObservations>=1&&minObservations<=384,path+'.minObservations');
   check(Number.isInteger(maxFailures)&&maxFailures>=0&&maxFailures<minObservations,path+'.maxFailures');
   return {group,condition:condition(criterion.condition,path+'.condition'),minObservations,maxFailures};
  });
  requirements.set(stageId,covered);
  return {id:stageId,criteria};
 });
 const lotIds=new Set();
 const inputLots=list(protocol.lots,1,16,'lots');
 check(inputLots.length*stages.reduce((n,stage)=>n+stage.criteria.length,0)<=192,'lots.coverage');
 const rows=[],summaries=[];
 const lots=inputLots.map((lot,i)=>{
  const field='lots['+i+']',lotId=unique(lot?.id,lotIds,field+'.id');
  const membership=new Map(),observations=new Map(),counts=new Map();
  for(const [j,item] of list(lot.observations,0,384,field+'.observations').entries()){
   const path=field+'.observations['+j+']';
   const {stage,group,sample,outcome}=item??{};
   check(requirements.has(stage),path+'.stage');
   check(requirements.get(stage).has(group),path+'.group');
   id(sample,path+'.sample');
   check(!membership.has(sample)||membership.get(sample)===group,path+'.group');
   membership.set(sample,group);
   check(outcome==='pass'||outcome==='fail',path+'.outcome');
   const key=stage+'/'+sample,previous=observations.get(key);
   if(previous){
    check(previous.outcome===outcome,path+'.outcome');
    continue;
   }
   observations.set(key,{stage,group,sample,outcome});
   const bucket=stage+'/'+group;
   if(!counts.has(bucket))counts.set(bucket,{seen:0,failed:0});
   const tally=counts.get(bucket);
   tally.seen++;
   if(outcome==='fail')tally.failed++;
  }
  const stagesForLot=[];
  let gate=null;
  for(const [i,stage] of stages.entries()){
   const cells=stage.criteria.map(criterion=>{
    const {group,minObservations,maxFailures,condition}=criterion;
    const {seen=0,failed=0}=counts.get(stage.id+'/'+group)??{};
    const observed=gate?0:seen,failures=gate?0:failed;
    let status='passed',reason='criteria-met';
    if(gate){status='blocked';reason=gate.status==='stopped'?'previous-stop':'previous-incomplete'}
    else if(failures>maxFailures){status='stopped';reason='failure-limit'}
    else if(observed<minObservations){status=observed?'in-progress':'pending';reason='insufficient'}
    return {lotId,stage:stage.id,order:i+1,group,role:roles.get(group),condition:condition.id,
     temperature:condition.temperature.value,temperatureUnit:condition.temperature.unit,
     exposure:condition.exposure.value,exposureUnit:condition.exposure.unit,minObservations,maxFailures,
     observed,passed:observed-failures,failed:failures,excluded:seen-observed,status,reason,blockedBy:gate?.stage??null};
   });
   rows.push(...cells);
   let status='passed';
   if(gate)status='blocked';
   else if(cells.some(cell=>cell.status==='stopped'))status='stopped';
   else if(cells.some(cell=>cell.status!=='passed'))status=cells.some(cell=>cell.observed)?'in-progress':'pending';
   const step={stage:stage.id,status,blockedBy:gate?.stage??null};
   if(!gate&&status!=='passed')gate=step;
   stagesForLot.push(step);
  }
  let status='completed';
  if(gate?.status==='stopped')status='stopped';
  else if(gate?.status==='pending'&&gate===stagesForLot[0])status='planned';
  else if(gate)status='in-progress';
  summaries.push({id:lotId,status,gate:gate?.stage??null,stages:stagesForLot});
  return {id:lotId,observations:[...observations.values()]};
 });
 return {format:assemblyQualificationResult,conditions:{format:assemblyQualificationFormat,source:origin,groups,stages,lots},
  summaries,rows};
}

if(typeof module!=='undefined')module.exports={solveAssemblyQualification};
