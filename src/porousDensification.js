'use strict';

const densificationHeat=typeof module==='undefined'?{annealBudget,radialKB}:require('./radialAnneal');

function readPorousDensification(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.porous-densification/1')throw Error('format');
 function fields(object,prefix,bounds){
  return Object.fromEntries(bounds.map(([key,lo,hi,integer])=>{
   const v=object?.[key];
   if(!Number.isFinite(v)||v<lo||v>hi||(integer&&!Number.isInteger(v)))throw Error(prefix+key);
   return [key,v];
  }));
 }
 if(typeof p.material!=='string'||!/^[A-Za-z0-9_-]{1,24}$/.test(p.material))throw Error('material');
 if(!['clamped','free'].includes(p.boundary))throw Error('boundary');
 const initial=fields(p,'',[['initialPorosity',0,.95],['initialThicknessNm',.001,1e7],
  ['solidDensityGcm3',.01,30],['stepsPerInterval',1,60,true]]);
 const kinetics=fields(p.kinetics,'kinetics.',[['referenceK',250,1800],['rateRefS',0,10],['activationEv',0,6]]);
 const calibration=fields(p.calibration,'calibration.',[['minK',250,1800],['maxK',250,1800]]);
 if(calibration.minK>calibration.maxK)throw Error('calibration.maxK');
 if(!Array.isArray(p.profile)||p.profile.length<2||p.profile.length>32)throw Error('profile');
 const profile=p.profile.map((row,i)=>{
  const v=fields(row,'profile.'+i+'.',[['timeS',0,86400],['temperatureK',250,1800]]);
  if(i?v.timeS<=p.profile[i-1].timeS:v.timeS!==0)throw Error('profile.'+i+'.timeS');
  return v;
 });
 return {format:p.format,material:p.material,boundary:p.boundary,...initial,kinetics,calibration,profile};
}

function solvePorousDensification(raw){
 const conditions=readPorousDensification(raw);
 const {material,boundary,initialPorosity,initialThicknessNm,solidDensityGcm3,stepsPerInterval,kinetics,calibration,profile}=conditions;
 const {annealBudget,radialKB}=densificationHeat,{rateRefS,activationEv,referenceK}=kinetics;
 const rate=T=>rateRefS*Math.exp(activationEv/radialKB*(1/referenceK-1/T));
 const rows=[];
 let integratedRate=0;
 function record(timeS,temperatureK){
  const porosity=initialPorosity*Math.exp(-integratedRate),volumeRatio=(1-initialPorosity)/(1-porosity);
  const lengthRatio=boundary==='free'?Math.cbrt(volumeRatio):volumeRatio;
  const areaRatio=boundary==='free'?lengthRatio**2:1;
  const bulkDensityGcm3=solidDensityGcm3*(1-porosity),thicknessNm=initialThicknessNm*lengthRatio;
  rows.push({timeS,temperatureK,porosity,thicknessNm,shrinkage:1-lengthRatio,areaRatio,bulkDensityGcm3,
   massPerInitialAreaGcm2:bulkDensityGcm3*thicknessNm*areaRatio*1e-7});
 }
 record(0,profile[0].temperatureK);
 for(let i=1;i<profile.length;i++){
  const a=profile[i-1],b=profile[i],dt=(b.timeS-a.timeS)/stepsPerInterval;
  let prior=a.temperatureK;
  for(let j=1;j<=stepsPerInterval;j++){
   const T=j===stepsPerInterval?b.temperatureK:a.temperatureK+(b.temperatureK-a.temperatureK)*j/stepsPerInterval;
   integratedRate+=annealBudget(prior,T,dt,rate,activationEv);
   record(j===stepsPerInterval?b.timeS:a.timeS+j*dt,T);
   prior=T;
  }
 }
 const last=rows.at(-1),{porosity,thicknessNm,bulkDensityGcm3,areaRatio}=last;
 const layer={material,porosity,thicknessNm,bulkDensityGcm3,areaRatio};
 return {format:'VLSI.porous-densification-result/1',conditions,
  units:{timeS:'s',temperatureK:'K',porosity:'1',thicknessNm:'nm',shrinkage:'1',areaRatio:'1',
   bulkDensityGcm3:'g/cm^3',massPerInitialAreaGcm2:'g/cm^2'},
  calibration:{...calibration,extrapolated:profile.some(v=>v.temperatureK<calibration.minK||v.temperatureK>calibration.maxK)},
  layer,rows};
}

if(typeof module!=='undefined')module.exports={readPorousDensification,solvePorousDensification};
