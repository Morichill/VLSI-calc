'use strict';

const waferVariationKeys=['oxideNm','dopingCm3','gateLengthNm'];

function correlationCholesky(correlation,error='correlation'){
 const n=correlation.length,L=Array.from({length:n},()=>Array(n).fill(0));
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
  const value=correlation[i][j]-L[i].slice(0,j).reduce((sum,v,k)=>sum+v*L[j][k],0);
  if(i===j){
   if(value< -1e-12)throw Error(error);
   L[i][j]=Math.sqrt(Math.max(0,value));
  }else if(L[j][j]>0)L[i][j]=value/L[j][j];
  else if(Math.abs(value)>1e-12)throw Error(error);
 }
 return L;
}

function readWaferVariation(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.wafer-variation/1')throw Error('format');
 function field(value,min,max,key,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error(key);
  return value;
 }
 const diameterMm=field(p.diameterMm,25,450,'diameterMm');
 const gridSize=field(p.gridSize,5,31,'gridSize',true);
 const edgeMm=field(p.edgeMm,0,diameterMm/4,'edgeMm');
 const seed=field(p.seed,0,4294967295,'seed',true);
 const correlationLengthMm=Object.fromEntries(['x','y'].map(key=>[key,
  field(p.correlationLengthMm?.[key],0,1e4,'correlationLengthMm.'+key)]));
 const limits=[[.2,1e4],[1e10,1e21],[2,1e6]];
 const process=Object.fromEntries(waferVariationKeys.map((key,i)=>{
  const record=p.process?.[key],id='process.'+key;
  return [key,{nominal:field(record?.nominal,...limits[i],id+'.nominal'),
   logSigma:field(record?.logSigma,0,.4,id+'.logSigma')}];
 }));
 if(!Array.isArray(p.correlation)||p.correlation.length!==3)throw Error('correlation');
 const correlation=p.correlation.map((row,i)=>{
  if(!Array.isArray(row)||row.length!==3)throw Error('correlation.'+i);
  return row.map((v,j)=>field(v,i===j?1:-1,1,'correlation.'+i+'.'+j));
 });
 if(correlation.some((row,i)=>row.some((v,j)=>v!==correlation[j][i])))throw Error('correlation');
 const d=p.device;
 const thresholdV=field(d?.thresholdV,.02,10,'device.thresholdV');
 const device={thresholdV,gateBiasV:field(d?.gateBiasV,thresholdV+.001,25,'device.gateBiasV'),
  nominalCurrentA:field(d?.nominalCurrentA,1e-15,1000,'device.nominalCurrentA'),
  nominalCapacitanceF:field(d?.nominalCapacitanceF,1e-21,1,'device.nominalCapacitanceF'),
  thresholdVPerLnDoping:field(d?.thresholdVPerLnDoping,0,1,'device.thresholdVPerLnDoping'),
  mobilityDopingExponent:field(d?.mobilityDopingExponent,0,2,'device.mobilityDopingExponent')};
 return {format:p.format,diameterMm,gridSize,edgeMm,seed,correlationLengthMm,process,correlation,device};
}

function solveWaferVariation(raw){
 const conditions=readWaferVariation(raw);
 const {diameterMm,gridSize:n,edgeMm,seed,correlationLengthMm,process,correlation,device}=conditions;
 const L=correlationCholesky(correlation),rng=rsRandom(seed),pitchMm=diameterMm/n,radius=diameterMm/2-edgeMm;
 function axis(length){
  return length?{rho:Math.exp(-pitchMm/length),gain:Math.sqrt(-Math.expm1(-2*pitchMm/length))}:{rho:0,gain:1};
 }
 const x=axis(correlationLengthMm.x),y=axis(correlationLengthMm.y);
 // A stationary AR(1) along each axis yields separable exponential covariance.
 function latent(){
  const grid=Array.from({length:n},()=>Array(n));
  for(let i=0;i<n;i++){
   let horizontal=rsNormal(rng);
   for(let j=0;j<n;j++){
    if(j)horizontal=x.rho*horizontal+x.gain*rsNormal(rng);
    grid[i][j]=i?y.rho*grid[i-1][j]+y.gain*horizontal:horizontal;
   }
  }
  return grid;
 }
 const fields=waferVariationKeys.map(latent),variables=waferVariationKeys.map(k=>process[k]);
 const center=(n-1)/2,rows=[];
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const xMm=(j-center)*pitchMm,yMm=(center-i)*pitchMm;
  if(Math.hypot(Math.abs(xMm)+pitchMm/2,Math.abs(yMm)+pitchMm/2)>radius)continue;
  const z=fields.map(grid=>grid[i][j]);
  const logRatio=L.map((row,k)=>variables[k].logSigma*row.reduce((sum,v,a)=>sum+v*z[a],0));
  const [tox,dose,length]=logRatio;
  const [oxideNm,dopingCm3,gateLengthNm]=variables.map((v,k)=>v.nominal*Math.exp(logRatio[k]));
  const thresholdV=device.thresholdV+device.thresholdVPerLnDoping*dose;
  const overdriveRatio=Math.max(0,device.gateBiasV-thresholdV)/(device.gateBiasV-device.thresholdV);
  const currentA=device.nominalCurrentA*Math.exp(-tox-length-device.mobilityDopingExponent*dose)*overdriveRatio**2;
  const capacitanceF=device.nominalCapacitanceF*Math.exp(length-tox);
  const id='D'+String(i+1).padStart(2,'0')+'-'+String(j+1).padStart(2,'0');
  rows.push({id,row:i+1,column:j+1,xMm,yMm,oxideNm,dopingCm3,gateLengthNm,thresholdV,currentA,capacitanceF});
 }
 const stats=Object.fromEntries([...waferVariationKeys,'currentA','capacitanceF','thresholdV'].map(key=>{
  const values=rows.map(r=>r[key]),min=Math.min(...values),max=Math.max(...values);
  const mean=min===max?min:values.reduce((sum,v)=>sum+v,0)/values.length;
  const sigma=Math.sqrt(values.reduce((sum,v)=>sum+(v-mean)**2,0)/values.length);
  return [key,{min,max,mean,sigma}];
 }));
 return {format:'VLSI.wafer-variation-result/1',conditions,
  units:{xMm:'mm',yMm:'mm',oxideNm:'nm',dopingCm3:'cm^-3',gateLengthNm:'nm',thresholdV:'V',currentA:'A',capacitanceF:'F'},
  frame:{origin:'wafer center',rowDirection:'-y',columnDirection:'+x',pitchMm,
   covariance:'exp(-abs(dx)/Lx-abs(dy)/Ly) on log ratios',correlationOrder:waferVariationKeys},
  stats,rows};
}
