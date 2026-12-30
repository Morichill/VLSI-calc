'use strict';

const tidDriftFormat='VLSI.tid-drift/1';
const tidDriftResultFormat='VLSI.tid-drift-result/1';
const tidConfidenceZ=1.959963984540054;
const tidDose=typeof module==='undefined'?radiationDose:require('./radiationDose');

function readTIDDrift(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,id}=schema;
 const input=schema.read(raw,tidDriftFormat,tidDriftResultFormat);
 const source=schema.source(input.source);
 function number(value,min,max,key){
  check(Number.isFinite(value)&&value>=min&&value<=max,key);
  return value;
 }
 const kelvin=(value,key)=>number(value,150,1000,key);
 const dose=(value,key)=>number(value,0,1e9,key);
 const time=(value,key)=>number(value,0,1e12,key);
 const irradiation=input.irradiation??{};
 check(typeof irradiation.doseUnit==='string'&&Object.hasOwn(tidDose.scaleToGy,irradiation.doseUnit),'irradiation.doseUnit');
 check(tidDose.absorbers.includes(irradiation.absorber),'irradiation.absorber');
 const passport={
  campaign:id(irradiation.campaign,'irradiation.campaign'),
  doseUnit:irradiation.doseUnit,absorber:irradiation.absorber,
  doseRate:number(irradiation.doseRate,1e-12,1e9,'irradiation.doseRate'),
  temperatureK:kelvin(irradiation.temperatureK,'irradiation.temperatureK'),
  biasV:number(irradiation.biasV,-1e4,1e4,'irradiation.biasV')
 };
 const observable=input.observable??{};
 check(['V','mV','A','mA','uA','nA','%','1'].includes(observable.unit),'observable.unit');
 const response={
  id:id(observable.id,'observable.id'),unit:observable.unit,
  baseline:number(observable.baseline,-1e9,1e9,'observable.baseline')
 };
 const constants=input.constants??{};
 const bounds=constants.tauBoundsSeconds;
 check(Array.isArray(bounds)&&bounds.length===2,'constants.tauBoundsSeconds');
 const lo=number(bounds[0],1e-6,1e12,'constants.tauBoundsSeconds[0]');
 const hi=number(bounds[1],1e-6,1e12,'constants.tauBoundsSeconds[1]');
 check(hi/lo>=1.0001,'constants.tauBoundsSeconds');
 const kinetics={
  doseScale:number(constants.doseScale,1e-9,1e9,'constants.doseScale'),
  activationEV:number(constants.activationEV,0,3,'constants.activationEV'),
  referenceTemperatureK:kelvin(constants.referenceTemperatureK,'constants.referenceTemperatureK'),
  tauBoundsSeconds:[lo,hi]
 };
 const forecast=input.forecast??{};
 const request={
  temperatureK:kelvin(forecast.temperatureK,'forecast.temperatureK'),
  annealSeconds:time(forecast.annealSeconds,'forecast.annealSeconds'),
  maxDose:number(forecast.maxDose,1e-9,1e9,'forecast.maxDose')
 };
 check(Array.isArray(input.series)&&input.series.length>=2&&input.series.length<=48,'series');
 const ids=new Set();
 const series=input.series.map((item,i)=>{
  const path='series['+i+']',key=id(item?.id,path+'.id');
  check(!ids.has(key),path+'.id');ids.add(key);
  const {role}=item;
  check(role==='fit'||role==='control',path+'.role');
  const temperatureK=kelvin(item.temperatureK,path+'.temperatureK');
  check(Array.isArray(item.observations)&&item.observations.length>=1&&item.observations.length<=256,path+'.observations');
  const observations=item.observations.map((sample,j)=>{
   const at=path+'.observations['+j+']';
   return {
    dose:dose(sample?.dose,at+'.dose'),
    annealSeconds:time(sample.annealSeconds,at+'.annealSeconds'),
    value:number(sample.value,-1e9,1e9,at+'.value'),
    sigma:number(sample.sigma,1e-12,1e9,at+'.sigma')
   };
  });
  return {id:key,role,temperatureK,observations};
 });
 for(const role of ['fit','control'])check(series.some(s=>s.role===role),'series.'+role);
 return {format:tidDriftFormat,source,irradiation:passport,observable:response,constants:kinetics,forecast:request,series};
}

function tidRecovery(logElapsed,logTau){
 const elapsed=Math.exp(logElapsed-logTau);
 const retained=Math.exp(-elapsed);
 // The derivative with respect to log(tau) vanishes in the fully recovered limit.
 return {retained,derivative:retained?elapsed*retained:0};
}

function tidProjectOntoDoseColumns(rows,column,covariate){
 const mean=rows.reduce((sum,row,i)=>sum+row.weight*column[i],0)/covariate.weights;
 const slope=rows.reduce((sum,row,i)=>sum+row.weight*(row.retained-covariate.meanRetention)*column[i],0)/
  covariate.retentionVariance;
 return {mean,slope};
}

function tidFitAt(samples,logTau){
 const rows=samples.map(s=>({...s,...tidRecovery(s.logElapsed,logTau)}));
 const weights=rows.reduce((sum,r)=>sum+r.weight**2,0);
 const meanRetention=rows.reduce((sum,r)=>sum+r.weight**2*r.retained,0)/weights;
 const retentionVariance=rows.reduce((sum,r)=>sum+(r.weight*(r.retained-meanRetention))**2,0);
 if(!(retentionVariance>1e-12*weights))return null;
 const geometry={weights,meanRetention,retentionVariance};
 const projection=tidProjectOntoDoseColumns(rows,rows.map(r=>r.response),geometry);
 const recoverable=projection.slope,persistent=projection.mean-recoverable*meanRetention;
 const cost=rows.reduce((sum,r)=>sum+(r.response-r.weight*(persistent+recoverable*r.retained))**2,0);
 return {persistent,recoverable,logTau,cost,geometry,rows};
}

function tidSelectFit(samples,bounds){
 const [lo,hi]=bounds.map(Math.log);
 const objective=logTau=>tidFitAt(samples,logTau)?.cost??Infinity;
 const points=Array.from({length:65},(_,i)=>lo+(hi-lo)*i/64);
 const costs=points.map(objective);
 let best={at:points[0],cost:costs[0]};
 if(costs.at(-1)<best.cost)best={at:points.at(-1),cost:costs.at(-1)};
 // Refine each sampled local minimum so an alternative basin can compete.
 for(let i=0;i<points.length;i++){
  const left=costs[i-1]??Infinity,right=costs[i+1]??Infinity;
  if(!Number.isFinite(costs[i])||costs[i]>left||costs[i]>right||(costs[i]===left&&costs[i]===right))continue;
  let a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)];
  for(let j=0;j<52;j++){
   const x=(2*a+b)/3,y=(a+2*b)/3;
   if(objective(x)<=objective(y))b=y;else a=x;
  }
  const at=(a+b)/2,cost=objective(at);
  if(cost<best.cost)best={at,cost};
 }
 if(!Number.isFinite(best.cost))return {status:'unidentifiable'};
 if(Math.min(best.at-lo,hi-best.at)<1e-7*(hi-lo))return {status:'bounds'};
 const fit=tidFitAt(samples,best.at);
 const {rows,geometry,recoverable}=fit;
 // Center and remove the two amplitude columns from the log(tau) derivative.
 const tangent=rows.map(r=>r.weight*recoverable*r.derivative);
 const {mean,slope}=tidProjectOntoDoseColumns(rows,tangent,geometry);
 const information=rows.reduce((sum,r,i)=>{
  const residual=tangent[i]-r.weight*(mean+slope*(r.retained-geometry.meanRetention));
  return sum+residual**2;
 },0);
 if(!(information>1e-12*Math.max(1,tangent.reduce((sum,d)=>sum+d*d,0))))return {status:'unidentifiable'};
 return {...fit,status:'ok',tangent:{mean,slope,information}};
}

function tidPrediction(fit,saturation,recovery,baseline){
 const {persistent,recoverable,geometry,tangent}=fit;
 const centered=recovery.retained-geometry.meanRetention;
 const derivative=recoverable*recovery.derivative-tangent.mean-tangent.slope*centered;
 const se=saturation*Math.sqrt(1/geometry.weights+centered**2/geometry.retentionVariance+
  derivative**2/tangent.information);
 const value=baseline+saturation*(persistent+recoverable*recovery.retained);
 return {value,low:value-tidConfidenceZ*se,high:value+tidConfidenceZ*se};
}

function solveTIDDrift(raw){
 const conditions=readTIDDrift(raw);
 const {source,irradiation,observable,constants,forecast,series}=conditions;
 const accel=typeof module==='undefined'?arrheniusLogAcceleration:require('./arrhenius').arrheniusLogAcceleration;
 const rate=T=>accel(T,constants.referenceTemperatureK,constants.activationEV);
 const elapsed=(T,t)=>Math.log(t)+rate(T);
 const scale=tidDose.scaleToGy[irradiation.doseUnit];
 const saturation=dose=>tidDose.saturation(dose,constants.doseScale);
 const samples=series.flatMap(({id,role,temperatureK,observations})=>observations.map((item,i)=>({
  sourceId:source.id,sourceRevision:source.revision,seriesId:id,role,index:i+1,temperatureK,
  doseGy:item.dose*scale,...item
 })));
 const calibration=samples.filter(r=>r.role==='fit');
 const positive=calibration.filter(r=>r.dose>0);
 const baseResult={
  format:tidDriftResultFormat,method:'saturating-dose-single-recovery',conditions,
  units:{dose:irradiation.doseUnit,absorber:irradiation.absorber,time:'s',temperature:'K',
   activation:'eV',response:observable.unit},
  confidence:{method:'linearized-known-sigma',level:.95},
  calibrationCount:calibration.length,controlCount:samples.length-calibration.length
 };
 const noFit=status=>({...baseResult,status,parameters:null,forecast:null,curve:[],rows:[]});
 if(positive.length<4||!positive.some(r=>r.annealSeconds===0)||
    new Set(positive.filter(r=>r.annealSeconds>0).map(r=>elapsed(r.temperatureK,r.annealSeconds))).size<2){
  return noFit('insufficient-modes');
 }
 // Zero-dose residuals are shown in the audit but contain no fit information.
 const prepared=positive.map(r=>({
  logElapsed:elapsed(r.temperatureK,r.annealSeconds),
  weight:saturation(r.dose)/r.sigma,response:(r.value-observable.baseline)/r.sigma
 }));
 const fit=tidSelectFit(prepared,constants.tauBoundsSeconds);
 if(fit.status!=='ok')return noFit(fit.status);
 const predict=(dose,T,time)=>tidPrediction(fit,saturation(dose),tidRecovery(elapsed(T,time),fit.logTau),observable.baseline);
 const curve=Array.from({length:81},(_,i)=>{
  const dose=i===80?forecast.maxDose:forecast.maxDose*i/80;
  const before=predict(dose,forecast.temperatureK,0),after=predict(dose,forecast.temperatureK,forecast.annealSeconds);
  return {dose,doseGy:dose*scale,before:before.value,beforeLow:before.low,beforeHigh:before.high,
   after:after.value,afterLow:after.low,afterHigh:after.high};
 });
 const rows=samples.map(r=>{
  const {value,low,high}=predict(r.dose,r.temperatureK,r.annealSeconds);
  return {...r,doseUnit:irradiation.doseUnit,absorber:irradiation.absorber,responseUnit:observable.unit,
   predicted:value,low,high,residualSigma:(r.value-value)/r.sigma};
 });
 const parameterInterval=tidConfidenceZ/Math.sqrt(fit.tangent.information);
 const afterPositive=positive.filter(r=>r.annealSeconds>0);
 const fitTimes=afterPositive.map(r=>elapsed(r.temperatureK,r.annealSeconds));
 const temperatures=afterPositive.map(r=>r.temperatureK);
 const afterTime=elapsed(forecast.temperatureK,forecast.annealSeconds);
 const outside=forecast.maxDose>Math.max(...positive.map(r=>r.dose))||
  (forecast.annealSeconds>0&&(afterTime<Math.min(...fitTimes)||afterTime>Math.max(...fitTimes)||
   forecast.temperatureK<Math.min(...temperatures)||forecast.temperatureK>Math.max(...temperatures)));
 const parameters={persistent:fit.persistent,recoverable:fit.recoverable,tauSeconds:Math.exp(fit.logTau),
  tauLowSeconds:Math.exp(fit.logTau-parameterInterval)||null,
  tauHighSeconds:fit.logTau+parameterInterval<Math.log(Number.MAX_VALUE)?Math.exp(fit.logTau+parameterInterval):null};
 const controls=rows.filter(r=>r.role==='control');
 return {...baseResult,status:'ok',parameters,forecast:{...forecast,outside,...curve.at(-1)},curve,rows,
  controlRmsSigma:Math.hypot(...controls.map(r=>r.residualSigma))/Math.sqrt(controls.length)};
}

if(typeof module!=='undefined')module.exports={solveTIDDrift};
