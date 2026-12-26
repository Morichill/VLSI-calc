'use strict';

function readSensitivitySpectrum(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.sensitivity-spectrum/1')throw Error('format');
 function field(value,min,max,key){
  if(!Number.isFinite(value)||value<min||value>max)throw Error(key);
  return value;
 }
 function id(value,key){
  if(typeof value!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,20}$/.test(value))throw Error(key);
  return value;
 }
 function unit(value,key){
  if(typeof value!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} .·/^_-]{0,19}$/u.test(value))throw Error(key);
  return value;
 }
 const relativeTolerance=field(p.relativeTolerance,1e-10,.25,'relativeTolerance');
 const noiseThreshold=field(p.noiseThreshold,0,1e6,'noiseThreshold');
 const stepTolerance=field(p.stepTolerance,1e-8,1,'stepTolerance');
 if(!Array.isArray(p.parameters)||p.parameters.length<2||p.parameters.length>8)throw Error('parameters');
 const parameters=p.parameters.map((row,i)=>{
  const key='parameters.'+i,min=field(row?.min,-1e12,1e12,key+'.min');
  const max=field(row?.max,min,1e12,key+'.max'),nominal=field(row?.nominal,min,max,key+'.nominal');
  const step=field(row?.step,Math.max(1e-12,8*Number.EPSILON*Math.abs(nominal)),Math.min(nominal-min,max-nominal),key+'.step');
  return {id:id(row.id,key+'.id'),unit:unit(row.unit,key+'.unit'),min,max,nominal,step};
 });
 if(new Set(parameters.map(v=>v.id)).size!==parameters.length)throw Error('parameters.id');
 if(!Array.isArray(p.observations)||p.observations.length<2||p.observations.length>100)throw Error('observations');
 const observations=p.observations.map((row,i)=>{
  const key='observations.'+i;
  if(!Array.isArray(row?.samples)||row.samples.length!==parameters.length)throw Error(key+'.samples');
  return {id:id(row.id,key+'.id'),unit:unit(row.unit,key+'.unit'),sigma:field(row.sigma,1e-12,1e12,key+'.sigma'),
   samples:row.samples.map((v,j)=>{
    const sample=key+'.samples.'+j;
    return Object.fromEntries(['minus','plus','halfMinus','halfPlus'].map(k=>[k,field(v?.[k],-1e12,1e12,sample+'.'+k)]));
   })};
 });
 if(new Set(observations.map(v=>v.id)).size!==observations.length)throw Error('observations.id');
 return {format:p.format,relativeTolerance,noiseThreshold,stepTolerance,parameters,observations};
}

function sensitivityRightSvd(matrix){
 const n=matrix[0].length;
 const columns=Array.from({length:n},(_,i)=>matrix.map(row=>row[i]));
 const vectors=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>Number(i===j)));
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const largestNorm2=Math.max(...columns.map(c=>dot(c,c)));
 const rotate=(a,b,c,s)=>{
  for(let k=0;k<a.length;k++){
   const x=a[k],y=b[k];
   a[k]=c*x-s*y;b[k]=s*x+c*y;
  }
 };
 // One-sided Jacobi avoids squaring the condition number with a Gram matrix.
 for(let sweep=0;sweep<64;sweep++){
  let changed=false;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
   const a=columns[i],b=columns[j],aa=dot(a,a),bb=dot(b,b),ab=dot(a,b);
   if(Math.min(aa,bb)<=1e-30*largestNorm2||Math.abs(ab)<=2e-14*Math.sqrt(aa*bb))continue;
   const z=(bb-aa)/(2*ab);
   const t=(z<0?-1:1)/(Math.abs(z)+Math.hypot(z,1)),c=1/Math.hypot(1,t),s=c*t;
   rotate(a,b,c,s);rotate(vectors[i],vectors[j],c,s);
   changed=true;
  }
  if(!changed){
   return columns.map((col,i)=>{
    const v=vectors[i],pivot=v.reduce((a,b)=>Math.abs(a)>=Math.abs(b)?a:b);
    return {singularValue:Math.sqrt(dot(col,col)),vector:v.map(x=>pivot<0?-x:x)};
   }).sort((a,b)=>b.singularValue-a.singularValue);
  }
 }
 throw Error('convergence');
}

function solveSensitivitySpectrum(raw){
 const conditions=readSensitivitySpectrum(raw);
 const {parameters,observations,relativeTolerance,noiseThreshold,stepTolerance}=conditions;
 const rows=[],rawJacobian=[],weightedJacobian=[];
 for(const obs of observations){
  const natural=[],weighted=[];
  obs.samples.forEach((v,i)=>{
   const p=parameters[i];
   const derivative=(v.halfPlus-v.halfMinus)/p.step;
   const coarseDerivative=(v.plus-v.minus)/(2*p.step);
   const error=Math.abs(derivative-coarseDerivative),size=Math.max(Math.abs(derivative),Math.abs(coarseDerivative));
   const relativeStepChange=size?error/size:0;
   const scaled=derivative*(p.max-p.min)/obs.sigma;
   natural.push(derivative);weighted.push(scaled);
   rows.push({observationId:obs.id,parameterId:p.id,outputUnit:obs.unit,parameterUnit:p.unit,
    sigma:obs.sigma,step:p.step,derivative,coarseDerivative,relativeStepChange,
    derivativeUnit:obs.unit+'/'+p.unit,scaled,stepWarning:relativeStepChange>stepTolerance});
  });
  rawJacobian.push(natural);weightedJacobian.push(weighted);
 }
 const modes=sensitivityRightSvd(weightedJacobian);
 const largest=modes[0].singularValue,rankCutoff=largest*relativeTolerance;
 const numericalRank=modes.filter(m=>m.singularValue>rankCutoff).length;
 const effectiveRank=modes.filter(m=>m.singularValue>Math.max(rankCutoff,noiseThreshold)).length;
 const spectrum=modes.map((m,i)=>({mode:i+1,singularValue:m.singularValue,
  relative:largest?m.singularValue/largest:0,vector:m.vector,
  status:i>=numericalRank?'rank':i>=effectiveRank?'noise':'resolved'}));
 return {format:'VLSI.sensitivity-spectrum-result/1',conditions,
  axes:{observations:observations.map(({id,unit})=>({id,unit})),
   parameters:parameters.map(({id,unit,min,max})=>({id,unit,scale:max-min})),
   scaledUnit:'1',definition:'raw times parameter span divided by observation sigma'},
  numericalRank,effectiveRank,rankCutoff,stepWarnings:rows.filter(r=>r.stepWarning).length,
  rawJacobian,weightedJacobian,spectrum,rows};
}
