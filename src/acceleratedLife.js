'use strict';

const altFormat='VLSI.accelerated-life/1',altResultFormat='VLSI.accelerated-life-result/1';
const altBoltzmann=8.617333262e-5;
const altModels={
 arrhenius:({temperatureK})=>[1/(altBoltzmann*temperatureK)],
 'inverse-power':({temperatureK,voltageV})=>[1/(altBoltzmann*temperatureK),-Math.log(voltageV)],
 'voltage-exponential':({temperatureK,voltageV})=>[1/(altBoltzmann*temperatureK),-voltageV]
};

function readAcceleratedLife(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,id,duration}=schema;
 const input=schema.read(raw,altFormat,altResultFormat);
 const {timeUnit}=input;
 const source=schema.source(input.source);
 check(['h','s'].includes(timeUnit),'timeUnit');
 function stress(value,path){
  const {temperatureK,voltageV}=value??{};
  check(Number.isFinite(temperatureK)&&temperatureK>=100&&temperatureK<=1800,path+'.temperatureK');
  check(Number.isFinite(voltageV)&&voltageV>0&&voltageV<=1e5,path+'.voltageV');
  return {temperatureK,voltageV};
 }
 const use=stress(input.use,'use');
 check(Array.isArray(input.series)&&input.series.length>=2&&input.series.length<=48,'series');
 const seriesIds=new Set(),deviceIds=new Set();
 const series=input.series.map((item,i)=>{
  const path='series['+i+']',key=id(item?.id,path+'.id');
  check(!seriesIds.has(key),path+'.id');seriesIds.add(key);
  const {role}=item;
  check(role==='fit'||role==='control',path+'.role');
  const conditions=stress(item,path);
  check(Array.isArray(item.observations)&&item.observations.length>=1&&item.observations.length<=512,path+'.observations');
  const observations=item.observations.map((sample,j)=>{
   const at=path+'.observations['+j+']',device=id(sample?.id,at+'.id');
   check(!deviceIds.has(device),at+'.id');deviceIds.add(device);
   const {time,status}=sample;
   duration(time,timeUnit,at+'.time');
   check(status==='failure'||status==='censored',at+'.status');
   return {id:device,time,status};
  });
  return {id:key,role,...conditions,observations};
 });
 for(const role of ['fit','control'])check(series.some(s=>s.role===role),'series.'+role);
 return {format:altFormat,source,timeUnit,use,series};
}

const altDot=(a,b)=>a.reduce((sum,value,i)=>sum+value*b[i],0);

function altSummary(series){
 let failures=0,exposure=0;
 for(const {status,time} of series.observations){
  exposure+=time;
  failures+=+(status==='failure');
 }
 const size=series.observations.length;
 return {id:series.id,temperatureK:series.temperatureK,voltageV:series.voltageV,size,failures,censored:size-failures,exposure};
}

// The intercept is profiled out analytically. With centered slopes, the
// gradient of the profile likelihood uses the difference of two stress means.
function altLikelihood(rows,slopes,totalFailures){
 const logs=rows.map(({x,exposure})=>Math.log(exposure)-altDot(x,slopes));
 const highest=Math.max(...logs);
 const weights=logs.map(value=>Math.exp(value-highest));
 const sum=weights.reduce((a,b)=>a+b,0);
 const intercept=highest+Math.log(sum/totalFailures);
 const mean=slopes.map((_,j)=>rows.reduce((a,r,i)=>a+r.x[j]*weights[i]/sum,0));
 const gradient=slopes.map((_,j)=>rows.reduce((a,r)=>a+r.failures*(r.x[j]-mean[j]),0));
 const information=mean.map((a,j)=>mean.map((b,k)=>rows.reduce((acc,r,i)=>
  acc+(r.x[j]-a)*(r.x[k]-b)*weights[i]/sum*totalFailures,0)));
 const cost=rows.reduce((acc,r)=>acc+r.failures*altDot(r.x,slopes),totalFailures*(intercept+1));
 return {cost,intercept,mean,gradient,information};
}

function altSolveInformation(m,b){
 if(b.length===1)return m[0][0]>1e-10?[b[0]/m[0][0]]:null;
 const [[a,c],[,d]]=m;
 if(a<=1e-10)return null;
 const diagonal=d-c*c/a;
 if(diagonal<=1e-10)return null;
 const y=(b[1]-c*b[0]/a)/diagonal;
 return [(b[0]-c*y)/a,y];
}

function altFit(rows,dimension,totalFailures){
 let slopes=Array(dimension).fill(0);
 let fit=altLikelihood(rows,slopes,totalFailures);
 for(let i=0;i<60;i++){
  const step=altSolveInformation(fit.information,fit.gradient);
  if(!step)return {status:'unidentifiable'};
  if(Math.max(...fit.gradient.map(Math.abs))/totalFailures<1e-9)return {slopes,...fit};
  let fraction=1,accepted=false;
  for(let tries=0;tries<24;tries++){
   const next=slopes.map((value,j)=>value-fraction*step[j]);
   const trial=altLikelihood(rows,next,totalFailures);
   if(Number.isFinite(trial.cost)&&trial.cost<=fit.cost+1e-13*Math.max(1,Math.abs(fit.cost))){
    slopes=next;fit=trial;accepted=true;break;
   }
   fraction/=2;
  }
  if(!accepted)break;
 }
 return {status:'no-convergence'};
}

function altModel(id,basis,training,control,use){
 const reference={temperatureK:training[0].temperatureK,voltageV:training[0].voltageV};
 const origin=basis(reference);
 const dimension=origin.length;
 const failures=training.reduce((sum,s)=>sum+s.failures,0);
 if(failures<=dimension+1)return {id,status:'few-failures'};
 const points=training.map(basis);
 const scale=origin.map((_,j)=>{
  const axis=points.map(p=>p[j]);
  return Math.max(...axis)-Math.min(...axis);
 });
 if(scale.some(s=>s<=1e-10))return {id,status:'unidentifiable'};
 const design=s=>basis(s).map((value,j)=>(value-origin[j])/scale[j]);
 const fit=altFit(training.map(s=>({...s,x:design(s)})),dimension,failures);
 if(fit.status)return {id,status:fit.status};
 const coefficients=fit.slopes.map((value,j)=>value/scale[j]);
 if(fit.slopes.some(s=>s< -1e-8))return {id,status:'non-accelerating'};
 const logMean=s=>fit.intercept+altDot(design(s),fit.slopes);
 const atUse=design(use),delta=atUse.map((x,j)=>x-fit.mean[j]);
 const precision=altSolveInformation(fit.information,delta);
 if(!precision)return {id,status:'unidentifiable'};
 // Schur complement of the full information matrix including the intercept.
 const halfWidth=1.959963984540054*Math.sqrt(1/failures+altDot(delta,precision));
 const mu=logMean(use),b10Factor=-Math.log(.9);
 const forecast={mean:Math.exp(mu),b10:b10Factor*Math.exp(mu),
  low:b10Factor*Math.exp(mu-halfWidth),high:b10Factor*Math.exp(mu+halfWidth)};
 if(!Object.values(forecast).every(x=>Number.isFinite(x)&&x>0))return {id,status:'projection-range'};
 const validation=control.map(s=>{
  const logTime=logMean(s),predictedMean=Math.exp(logTime);
  const nll=s.failures*logTime+Math.exp(Math.log(s.exposure)-logTime);
  return {...s,predictedMean,nllPerUnit:nll/s.size};
 });
 if(validation.some(v=>!Number.isFinite(v.nllPerUnit)||!Number.isFinite(v.predictedMean)||v.predictedMean<=0)){
  return {id,status:'projection-range'};
 }
 const controlNllPerUnit=validation.reduce((sum,v)=>sum+v.size*v.nllPerUnit,0)/validation.reduce((sum,v)=>sum+v.size,0);
 const parameters={logMeanReference:fit.intercept,activationEV:coefficients[0],voltageCoefficient:coefficients[1]??null};
 return {id,status:'ok',reference,parameters,forecast,controlNllPerUnit,validation};
}

function solveAcceleratedLife(raw){
 const conditions=readAcceleratedLife(raw);
 const {timeUnit,source,use,series}=conditions;
 const training=series.filter(s=>s.role==='fit').map(altSummary);
 const control=series.filter(s=>s.role==='control').map(altSummary);
 const models=Object.entries(altModels).map(([id,basis])=>altModel(id,basis,training,control,use));
 const fitted=models.filter(m=>m.status==='ok');
 const ranking=fitted.slice().sort((a,b)=>a.controlNllPerUnit-b.controlNllPerUnit).map(m=>m.id);
 const bounds=key=>{
  const x=training.map(s=>s[key]);
  return [Math.min(...x),Math.max(...x)];
 };
 const calibrationBounds={temperatureK:bounds('temperatureK'),voltageV:bounds('voltageV')};
 const extrapolated=s=>Object.entries(calibrationBounds).some(([k,[lo,hi]])=>s[k]<lo||s[k]>hi);
 const rows=fitted.flatMap(m=>m.validation.map(v=>({
  sourceId:source.id,sourceRevision:source.revision,timeUnit,model:m.id,seriesId:v.id,
  temperatureK:v.temperatureK,voltageV:v.voltageV,unitsTested:v.size,failures:v.failures,censored:v.censored,
  exposure:v.exposure,predictedMean:v.predictedMean,nllPerUnit:v.nllPerUnit,extrapolated:+extrapolated(v)
 })));
 return {format:altResultFormat,method:'exponential-mle',confidence:{method:'log-wald',level:.95},
  units:{time:timeUnit,temperature:'K',voltage:'V',activation:'eV'},
  conditions,training,control,calibrationBounds,useExtrapolated:extrapolated(use),models,ranking,rows};
}

if(typeof module!=='undefined')module.exports={solveAcceleratedLife};
