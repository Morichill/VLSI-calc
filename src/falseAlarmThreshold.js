'use strict';

const falseAlarmFormat='VLSI.false-alarm-threshold/1';
const falseAlarmResultFormat='VLSI.false-alarm-threshold-result/1';
const falseAlarmReportBytes=2000000;

function readFalseAlarmStudy(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,id,list,uniqueId,number,read,source}=schema;
 const input=read(raw,falseAlarmFormat,falseAlarmResultFormat,'conditions',falseAlarmReportBytes);
 check(new TextEncoder().encode(JSON.stringify(input)).length<=48000,'size');
 function unit(value,field){
  check(typeof value==='string'&&value.length<=24&&value.trim()===value&&
   value.length>0&&!/[\x00-\x1f\x7f]/.test(value),field);
  return value;
 }
 const score={
  id:id(input.score?.id,'score.id'),unit:unit(input.score?.unit,'score.unit'),direction:input.score.direction
 };
 check(score.direction==='high'||score.direction==='low','score.direction');
 const costs={
  unit:unit(input.costs?.unit,'costs.unit'),
  falseAlarm:number(input.costs.falseAlarm,0,1e12,'costs.falseAlarm'),
  miss:number(input.costs.miss,0,1e12,'costs.miss')
 };
 check(costs.falseAlarm>0||costs.miss>0,'costs');
 const lotsSeen=new Set(),samplesSeen=new Set();
 const lots=list(input.lots,2,24,'lots').map((lot,i)=>{
  const field='lots['+i+']',lotId=uniqueId(lot?.id,lotsSeen,field+'.id');
  check(lot.split==='calibration'||lot.split==='validation',field+'.split');
  const observations=list(lot.observations,1,768,field+'.observations').map((entry,j)=>{
   const path=field+'.observations['+j+']',sample=uniqueId(entry?.id,samplesSeen,path+'.id');
   check(entry.reference==='good'||entry.reference==='failed',path+'.reference');
   return {id:sample,value:number(entry.value,-1e12,1e12,path+'.value'),reference:entry.reference};
  });
  check(samplesSeen.size<=768,'lots.observations');
  return {id:lotId,split:lot.split,observations};
 });
 return {format:falseAlarmFormat,source:source(input.source),score,costs,lots};
}

// Scores point in the alarm direction. Each cursor moves only when the rule is tightened.
function falseAlarmSplit(lots,split,direction,costs){
 const partition=lots.filter(lot=>lot.split===split);
 const ranked=partition.flatMap(lot=>lot.observations.map(row=>({
  score:direction*row.value,failed:row.reference==='failed'
 }))).sort((a,b)=>a.score-b.score);
 const failed=ranked.reduce((n,row)=>n+Number(row.failed),0),good=ranked.length-failed;
 if(good===0||failed===0)throw new RangeError('lots.'+split+'.classes');
 let cursor=0,trueNegative=0,misses=0;
 function evaluate(cut){
  while(cursor<ranked.length&&ranked[cursor].score<cut){
   if(ranked[cursor++].failed)misses++;
   else trueNegative++;
  }
  const falseAlarms=good-trueNegative,totalCost=falseAlarms*costs.falseAlarm+misses*costs.miss;
  return {falseAlarms,misses,trueNegative,truePositive:failed-misses,
   falseAlarmRate:falseAlarms/good,missRate:misses/failed,totalCost,meanCost:totalCost/ranked.length};
 }
 return {ranked,evaluate,summary:{lots:partition.map(lot=>lot.id),good,failed}};
}

function solveFalseAlarmThreshold(raw){
 const conditions=readFalseAlarmStudy(raw),{score,costs,lots}=conditions;
 const direction=score.direction==='high'?1:-1;
 const calibration=falseAlarmSplit(lots,'calibration',direction,costs);
 const validation=falseAlarmSplit(lots,'validation',direction,costs);
 const cutoffs=[...new Set(calibration.ranked.map(row=>row.score))];
 const cuts=[-Infinity,...cutoffs,Infinity];
 const fitted=cuts.map(calibration.evaluate);
 const min=Math.min(...fitted.map(row=>row.totalCost));
 let selected=0,leastMisses=Infinity;
 for(const [i,row] of fitted.entries()){
  const tolerance=4*Number.EPSILON*Math.max(min,row.totalCost);
  if(row.totalCost-min<=tolerance&&row.misses<=leastMisses){
   selected=i;
   leastMisses=row.misses;
  }
 }
 const validationCurve=cuts.map(validation.evaluate);
 const comparison=direction===1?'>=':'<=';
 const curve=cuts.map((cut,index)=>{
  const rule=Number.isFinite(cut)?'threshold':index===0?'all':'none';
  return {index,rule,threshold:rule==='threshold'?(direction*cut||0):null,
   calibration:fitted[index],validation:validationCurve[index]};
 });
 const rows=curve.map(({index,rule,threshold,calibration:c,validation:v})=>({
  rule,threshold,comparison,scoreUnit:score.unit,costUnit:costs.unit,selected:index===selected,
  calibrationFalseAlarms:c.falseAlarms,calibrationMisses:c.misses,calibrationFPR:c.falseAlarmRate,
  calibrationFNR:c.missRate,calibrationMeanCost:c.meanCost,
  validationFalseAlarms:v.falseAlarms,validationMisses:v.misses,validationFPR:v.falseAlarmRate,
  validationFNR:v.missRate,validationMeanCost:v.meanCost
 }));
 return {format:falseAlarmResultFormat,method:'calibration-cost-by-lot',comparison,conditions,
  partitions:{calibration:calibration.summary,validation:validation.summary},selection:curve[selected],curve,rows};
}

if(typeof module!=='undefined')module.exports={solveFalseAlarmThreshold};
