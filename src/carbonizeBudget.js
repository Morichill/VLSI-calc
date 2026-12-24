'use strict';

const carbonizeStepAPI=typeof module==='undefined'?{carbonPairsCm3,carbonThicknessStep}:require('./carbonizeStep');
const carbonBudgetFormat='VLSI.carbonization-budget/1';
const carbonBudgetKB=8.617333262e-5;
const carbonSiCm3=4.995e22;

function readCarbonizeBudget(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 const need=(valid,key)=>{if(!valid)throw Error(key)};
 const range=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
 need(p?.format===carbonBudgetFormat,'format');
 need(range(p.initialSiNm,.01,1e7),'initialSiNm');
 need(range(p.sticking,0,1),'sticking');
 need(Number.isInteger(p.stepsPerInterval)&&range(p.stepsPerInterval,1,128),'stepsPerInterval');
 const kinetics=Object.fromEntries([
  ['referenceK',700,1650],['linearNmS',.00001,100],['parabolicNm2S',.00001,1000],
  ['linearEv',0,4],['parabolicEv',0,5]
 ].map(([key,lo,hi])=>{
  const v=p.kinetics?.[key];
  need(range(v,lo,hi),'kinetics.'+key);
  return [key,v];
 }));
 need(Array.isArray(p.program)&&range(p.program.length,2,32),'program');
 const program=p.program.map((row,i)=>{
  const key='program.'+i;
  need(range(row?.timeS,0,86400)&&(i?row.timeS-p.program[i-1].timeS>=.000001:row.timeS===0),key+'.timeS');
  need(range(row.temperatureK,700,1650),key+'.temperatureK');
  need(range(row.carbonFluxCm2S,0,1e19),key+'.carbonFluxCm2S');
  const {timeS,temperatureK,carbonFluxCm2S}=row;
  return {timeS,temperatureK,carbonFluxCm2S};
 });
 return {format:carbonBudgetFormat,initialSiNm:p.initialSiNm,sticking:p.sticking,stepsPerInterval:p.stepsPerInterval,kinetics,program};
}

function solveCarbonizeBudget(raw){
 const conditions=readCarbonizeBudget(raw),{initialSiNm,sticking,stepsPerInterval,kinetics,program}=conditions;
 const {carbonPairsCm3:pairs,carbonThicknessStep:advance}=carbonizeStepAPI;
 const ratio=pairs/carbonSiCm3,capacity=initialSiNm/ratio;
 let h=0,incidentC=0;
 const rows=[];
 const rate=(base,E,T)=>base*Math.exp(E/carbonBudgetKB*(1/kinetics.referenceK-1/T));
 function record(timeS,temperatureK,carbonFluxCm2S,rateNmS=0){
  const consumedSiNm=h===capacity?initialSiNm:h*ratio,remainingSiNm=initialSiNm-consumedSiNm;
  rows.push({timeS,temperatureK,carbonFluxCm2S,carbideNm:h,consumedSiNm,remainingSiNm,
   interfaceOriginalNm:consumedSiNm,surfaceOriginalNm:consumedSiNm-h,incidentC,
   reactedC:h*pairs*1e-7,rateNmS});
 }
 record(0,program[0].temperatureK,program[0].carbonFluxCm2S);
 for(let i=1;i<program.length;i++){
  const a=program[i-1],b=program[i],dt=(b.timeS-a.timeS)/stepsPerInterval;
  const at=(key,f)=>a[key]+(b[key]-a[key])*f;
  for(let j=1;j<=stepsPerInterval;j++){
   const mid=(j-.5)/stepsPerInterval,end=j/stepsPerInterval;
   const T=at('temperatureK',mid),F=at('carbonFluxCm2S',mid);
   const v=rate(kinetics.linearNmS,kinetics.linearEv,T),B=rate(kinetics.parabolicNm2S,kinetics.parabolicEv,T);
   const previous=h;
   h=Math.min(capacity,h+advance(h,v,B,F*sticking*1e7/pairs,dt));
   incidentC+=dt*F;
   record(j===stepsPerInterval?b.timeS:a.timeS+j*dt,at('temperatureK',end),at('carbonFluxCm2S',end),(h-previous)/dt);
  }
 }
 const last=rows.at(-1),reactedC=last.reactedC,consumedSi=last.consumedSiNm*carbonSiCm3*1e-7;
 const finalLayers=[
  {material:'3C-SiC',topNm:0,bottomNm:last.carbideNm},
  {material:'Si',topNm:last.carbideNm,bottomNm:last.carbideNm+last.remainingSiNm}
 ].filter(l=>l.bottomNm>l.topNm);
 const profile={format:'VLSI.carbonization-profile/1',depthUnit:'nm',origin:'final-surface',layers:finalLayers};
 return {format:'VLSI.carbonization-result/1',conditions,
  units:{length:'nm',carbonFlux:'atoms/(cm^2 s)',dose:'atoms/cm^2',temperature:'K',time:'s',rate:'nm/s'},
  status:h===capacity?'substrate-exhausted':'complete',
  balance:{incidentC,reactedC,unreactedC:incidentC-reactedC,consumedSi},
  profile,rows};
}

if(typeof module!=='undefined')module.exports={readCarbonizeBudget,solveCarbonizeBudget};
