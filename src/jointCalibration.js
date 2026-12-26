'use strict';

function readJointCalibration(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.joint-calibration/1')throw Error('format');
 function field(value,min,max,key){
  if(!Number.isFinite(value)||value<min||value>max)throw Error(key);
  return value;
 }
 const referenceK=field(p.referenceK,180,2000,'referenceK');
 const maxControlRmseSigma=field(p.maxControlRmseSigma,.01,1000,'maxControlRmseSigma');
 if(!Array.isArray(p.series)||p.series.length<3||p.series.length>16)throw Error('series');
 const series=p.series.map((s,i)=>{
  const key='series.'+i;
  if(typeof s?.id!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,20}$/.test(s.id))throw Error(key+'.id');
  if(s.split!=='fit'&&s.split!=='control')throw Error(key+'.split');
  const weight=field(s.weight,1e-6,1e6,key+'.weight');
  const rateAtReferencePerS=s.split==='control'?
   field(s.rateAtReferencePerS,1e-120,1e30,key+'.rateAtReferencePerS'):null;
  if(!Array.isArray(s.points)||s.points.length<2||s.points.length>120)throw Error(key+'.points');
  const points=s.points.map((row,j)=>{
   const point=key+'.points.'+j;
   const temperatureK=field(row?.temperatureK,180,2000,point+'.temperatureK');
   if(j&&temperatureK-s.points[j-1].temperatureK<.001)throw Error(point+'.temperatureK');
   return {temperatureK,ratePerS:field(row.ratePerS,1e-120,1e30,point+'.ratePerS'),
    sigmaLn:field(row.sigmaLn,1e-6,10,point+'.sigmaLn')};
  });
  return {id:s.id,split:s.split,weight,rateAtReferencePerS,points};
 });
 if(new Set(series.map(s=>s.id)).size!==series.length)throw Error('series.id');
 if(series.filter(s=>s.split==='fit').length<2||!series.some(s=>s.split==='control'))throw Error('series.split');
 return {format:p.format,referenceK,maxControlRmseSigma,series};
}

function solveJointCalibration(raw){
 const conditions=readJointCalibration(raw),{referenceK,maxControlRmseSigma,series}=conditions;
 const sum=(rows,fn)=>rows.reduce((s,p)=>s+fn(p),0);
 const xAt=T=>(T-referenceK)/(trKB*T*referenceK);
 const fit=series.filter(s=>s.split==='fit').map(s=>{
  const data=s.points.map(p=>({x:xAt(p.temperatureK),y:Math.log(p.ratePerS),w:s.weight/p.sigmaLn**2}));
  const w=sum(data,p=>p.w),x=sum(data,p=>p.w*p.x)/w,y=sum(data,p=>p.w*p.y)/w;
  return {id:s.id,x,y,xx:sum(data,p=>p.w*(p.x-x)**2),xy:sum(data,p=>p.w*(p.x-x)*(p.y-y))};
 });
 // Eliminate each local intercept through weighted centering within its training series.
 const unconstrained=sum(fit,p=>p.xy)/sum(fit,p=>p.xx);
 const activationEv=Math.max(0,Math.min(5,unconstrained));
 const offsets=new Map(fit.map(s=>[s.id,s.y-activationEv*s.x]));
 const rows=[];
 const summaries=series.map(s=>{
  const intercept=s.split==='fit'?offsets.get(s.id):Math.log(s.rateAtReferencePerS);
  const data=s.points.map(p=>{
   const predictedLn=intercept+activationEv*xAt(p.temperatureK);
   const observedLn=Math.log(p.ratePerS),residualLn=observedLn-predictedLn;
   return {seriesId:s.id,split:s.split,temperatureK:p.temperatureK,observedPerS:p.ratePerS,
    predictedPerS:Math.exp(predictedLn),observedLn,predictedLn,residualLn,residualSigma:residualLn/p.sigmaLn,
    sigmaLn:p.sigmaLn,seriesWeight:s.weight};
  });
  rows.push(...data);
  const weightedSse=s.weight*sum(data,p=>p.residualSigma**2);
  const rmseSigma=Math.sqrt(weightedSse/(s.weight*data.length));
  return {id:s.id,split:s.split,points:data.length,weight:s.weight,rateAtReferencePerS:s.rateAtReferencePerS??Math.exp(intercept),
   rmseSigma,weightedSse,passes:s.split==='control'?rmseSigma<=maxControlRmseSigma:null};
 });
 const aggregate=split=>{
  const selected=summaries.filter(s=>s.split===split);
  const weightedSse=sum(selected,s=>s.weightedSse),weight=sum(selected,s=>s.points*s.weight);
  return {weightedSse,rmseSigma:Math.sqrt(weightedSse/weight),points:sum(selected,s=>s.points)};
 };
 return {format:'VLSI.joint-calibration-result/1',conditions,
  units:{referenceK:'K',temperatureK:'K',activationEv:'eV',rateAtReferencePerS:'s^-1',observedPerS:'s^-1',
   predictedPerS:'s^-1',sigmaLn:'1',residualLn:'1',residualSigma:'1'},
  activationEv,boundary:activationEv===0||activationEv===5,fit:aggregate('fit'),control:aggregate('control'),
  suitable:summaries.filter(s=>s.split==='control').every(s=>s.passes),summaries,rows};
}
