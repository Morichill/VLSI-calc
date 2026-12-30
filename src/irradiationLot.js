'use strict';

const irradiationLotFormat='VLSI.irradiation-lot/1';
const irradiationLotResultFormat='VLSI.irradiation-lot-result/1';
const irradiationLotMadScale=.6744897501960817;
const irradiationLotThreshold=3.5;

function readIrradiationLot(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const readPassport=typeof module==='undefined'?readIrradiationPassport:require('./irradiationPassport').readIrradiationPassport;
 const {check,id,number,source}=schema;
 const input=schema.read(raw,irradiationLotFormat,irradiationLotResultFormat);
 const passport=readPassport(input.irradiation);
 const irradiation={...passport,dose:number(input.irradiation.dose,0,1e9,'irradiation.dose'),
  postDelaySeconds:number(input.irradiation.postDelaySeconds,0,1e12,'irradiation.postDelaySeconds')};
 const measurement=input.measurement??{};
 const unit=measurement.unit;
 check(typeof unit==='string'&&/^[\p{L}\p{N}%°][\p{L}\p{N}%° .·/^_-]{0,19}$/u.test(unit),'measurement.unit');
 function stage(key){
  const data=input[key]??{};
  const origin=source(data.source,key+'.source');
  const temperatureK=number(data.temperatureK,150,1000,key+'.temperatureK');
  const biasV=number(data.biasV,-1e4,1e4,key+'.biasV');
  check(Array.isArray(data.observations)&&data.observations.length<=1024,key+'.observations');
  const seen=new Set();
  const observations=data.observations.map((observation,i)=>{
   const path=key+'.observations['+i+']',sampleId=id(observation?.id,path+'.id');
   check(!seen.has(sampleId),path+'.id');seen.add(sampleId);
   if(observation.value===null){
    if(observation.reason===undefined)return {id:sampleId,value:null};
    return {id:sampleId,value:null,reason:id(observation.reason,path+'.reason')};
   }
   check(observation.reason===undefined,path+'.reason');
   return {id:sampleId,value:number(observation.value,-1e12,1e12,path+'.value')};
  });
  return {source:origin,temperatureK,biasV,observations};
 }
 const before=stage('before'),after=stage('after');
 check(before.observations.length+after.observations.length>0,'observations');
 return {format:irradiationLotFormat,source:source(input.source),lotId:id(input.lotId,'lotId'),
  measurement:{id:id(measurement.id,'measurement.id'),unit},irradiation,before,after};
}

function irradiationLotMedian(values){
 const sorted=values.slice().sort((a,b)=>a-b),mid=sorted.length>>1;
 return sorted.length%2?sorted[mid]:sorted[mid-1]+(sorted[mid]-sorted[mid-1])/2;
}

function irradiationLotStats(values){
 if(!values.length)return null;
 const n=values.length,origin=values[0];
 const mean=origin+values.reduce((sum,value)=>sum+(value-origin),0)/n;
 const sd=n>1?Math.hypot(...values.map(v=>v-mean))/Math.sqrt(n-1):null;
 return {n,mean,median:irradiationLotMedian(values),sd};
}

function solveIrradiationLot(raw){
 const conditions=readIrradiationLot(raw);
 const {source,lotId,measurement,irradiation,before,after}=conditions;
 const dose=typeof module==='undefined'?radiationDose:require('./radiationDose');
 const doseGy=irradiation.dose*dose.scaleToGy[irradiation.doseUnit];
 const left=new Map(before.observations.map(r=>[r.id,r]));
 const right=new Map(after.observations.map(r=>[r.id,r]));
 const ids=new Set([...left.keys(),...right.keys()]);
 const counts={paired:0,beforeOnly:0,afterOnly:0,missingBoth:0,flagged:0};
 const matchedBefore=[],matchedAfter=[],deltas=[];
 const measurementsChanged=before.temperatureK!==after.temperatureK||before.biasV!==after.biasV;
 const paired=Array.from(ids,id=>{
  const a=left.get(id),b=right.get(id);
  const x=a?.value??null,y=b?.value??null;
  let kind,delta=null;
  if(x!==null&&y!==null){
   kind='paired';delta=y-x;counts.paired++;
   matchedBefore.push(x);matchedAfter.push(y);deltas.push(delta);
  }else if(x!==null){
   kind='before-only';counts.beforeOnly++;
  }else if(y!==null){
   kind='after-only';counts.afterOnly++;
  }else{
   kind='missing-both';counts.missingBoth++;
  }
  return {sampleId:id,kind,before:x,after:y,delta,beforeRecorded:a!==undefined,afterRecorded:b!==undefined,
   beforeReason:a?.reason??null,afterReason:b?.reason??null};
 });
 const deltaStats=irradiationLotStats(deltas),medianDelta=deltaStats?.median??null;
 const mad=deltas.length?irradiationLotMedian(deltas.map(value=>Math.abs(value-medianDelta))):null;
 const screening=deltas.length<3?'insufficient-pairs':mad===0?'zero-mad':'ok';
 const rows=paired.map(row=>{
  let score=null,flagged=null;
  if(screening==='ok'&&row.delta!==null){
   const centered=row.delta-medianDelta;
   const candidate=irradiationLotMadScale*centered/mad;
   score=Number.isFinite(candidate)?candidate:null;
   flagged=Math.abs(candidate)>irradiationLotThreshold;
   if(flagged)counts.flagged++;
  }
  return {sourceId:source.id,sourceRevision:source.revision,lotId,unit:measurement.unit,
   beforeSourceId:before.source.id,beforeSourceRevision:before.source.revision,
   afterSourceId:after.source.id,afterSourceRevision:after.source.revision,
   campaign:irradiation.campaign,absorber:irradiation.absorber,doseGy,...row,score,flagged};
 });
 const beforeStats=irradiationLotStats(matchedBefore),afterStats=irradiationLotStats(matchedAfter);
 const sdChange=counts.paired>1?afterStats.sd-beforeStats.sd:null;
 return {format:irradiationLotResultFormat,method:'paired-by-sample-id',conditions,
  units:{measurement:measurement.unit,dose:'Gy',absorber:irradiation.absorber,temperature:'K',bias:'V',time:'s'},
  doseGy,measurementsChanged,counts,
  screening:{method:'modified-z-mad',threshold:irradiationLotThreshold,scale:irradiationLotMadScale,status:screening,mad},
  summary:{before:beforeStats,after:afterStats,delta:deltaStats,sdChange},rows};
}

if(typeof module!=='undefined')module.exports={solveIrradiationLot};
