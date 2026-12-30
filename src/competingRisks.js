'use strict';

function competingCheck(condition,field){
 if(!condition)throw new RangeError(field);
}
function competingId(value,field){
 competingCheck(typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/.test(value),field);
 return value;
}
function competingTime(value,timeUnit,field){
 competingCheck(Number.isFinite(value)&&value>0&&value<=1e12&&
  (timeUnit!=='cycles'||Number.isInteger(value)),field);
 return value;
}
function readCompetingRisks(raw){
 competingCheck(typeof raw==='string'&&new TextEncoder().encode(raw).length<=48000,'size');
 let input;
 try{input=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw new RangeError('JSON')}
 if(input?.format==='VLSI.competing-risks-result/1')input=input.conditions;
 competingCheck(input?.format==='VLSI.competing-risks/1','format');
 const {timeUnit,horizon,source}=input;
 competingCheck(['h','s','cycles'].includes(timeUnit),'timeUnit');
 competingTime(horizon,timeUnit,'horizon');
 competingId(source?.id,'source.id');
 competingCheck(Number.isSafeInteger(source.revision)&&source.revision>0,'source.revision');
 competingCheck(Array.isArray(input.causes)&&input.causes.length>=1&&input.causes.length<=8,'causes');
 const ids=new Set(['unknown']);
 const causes=input.causes.map((item,i)=>{
  const path='causes['+i+']',id=competingId(item?.id,path+'.id'),label=item.label;
  competingCheck(!ids.has(id),path+'.id');ids.add(id);
  competingCheck(typeof label==='string'&&label.trim()&&label.length<=100&&!/[\x00-\x1f\x7f]/.test(label),path+'.label');
  return {id,label};
 });
 competingCheck(Array.isArray(input.observations)&&input.observations.length>=1&&input.observations.length<=2048,'observations');
 const subjects=new Set();
 const observations=input.observations.map((item,i)=>{
  const path='observations['+i+']',id=competingId(item?.id,path+'.id');
  competingCheck(!subjects.has(id),path+'.id');subjects.add(id);
  const time=competingTime(item.time,timeUnit,path+'.time'),{status,cause}=item;
  competingCheck(status==='failure'||status==='censored',path+'.status');
  competingCheck(cause===null||(status==='failure'&&cause!=='unknown'&&ids.has(cause)),path+'.cause');
  return {id,time,status,cause};
 });
 const through=Math.max(...observations.map(entry=>entry.time));
 competingCheck(horizon<=through,'horizon');
 return {format:input.format,source:{id:source.id,revision:source.revision},timeUnit,horizon,causes,observations};
}

function solveCompetingRisks(raw){
 const conditions=readCompetingRisks(raw);
 const {observations,causes,horizon,timeUnit,source}=conditions;
 const ids=[...causes.map(c=>c.id),'unknown'];
 const cumulative=new Map(ids.map(id=>[id,0])),totals=new Map(cumulative);
 const group=typeof module==='undefined'?forEachRiskTime:require('./riskSets');
 const rows=[];
 let survival=1,failed=0,censored=0;
 const columns=(prefix,values)=>Object.fromEntries(ids.map(id=>[prefix+id,values.get(id)]));
 group(observations,(time,atRisk,events,start,end)=>{
  let failures=0,censors=0;
  const byCause=new Map(ids.map(id=>[id,0]));
  for(let i=start;i<end;i++){
   const event=events[i];
   if(event.status==='censored'){censors++;continue}
   const cause=event.cause??'unknown';
   byCause.set(cause,byCause.get(cause)+1);
   totals.set(cause,totals.get(cause)+1);
   failures++;
  }
  for(const [cause,count] of byCause)cumulative.set(cause,cumulative.get(cause)+survival*count/atRisk);
  survival*=1-failures/atRisk;
  failed+=failures;censored+=censors;
  rows.push({sourceId:source.id,sourceRevision:source.revision,timeUnit,time,atRisk,failures,censored:censors,
   remaining:atRisk-failures-censors,survival,...columns('event_',byCause),...columns('cif_',cumulative)});
 });
 const last=rows.findLast(row=>row.time<=horizon);
 const unknown=last?.cif_unknown??0,probability=last?1-last.survival:0;
 const summary=ids.map(id=>{
  const incidence=last?.['cif_'+id]??0;
  return {id,cif:incidence,share:probability>0?incidence/probability:null,
   upper:id==='unknown'?null:Math.min(1,incidence+unknown),observed:totals.get(id)};
 });
 return {format:'VLSI.competing-risks-result/1',method:'aalen-johansen',conditions,
  units:{time:timeUnit,probability:'1'},through:rows.at(-1).time,
  counts:{observations:observations.length,failed,censored,unknown:totals.get('unknown')},
  horizonSurvival:last?.survival??1,summary,rows};
}
if(typeof module!=='undefined')module.exports={solveCompetingRisks};
