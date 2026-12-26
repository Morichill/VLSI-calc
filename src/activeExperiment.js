'use strict';

function readActiveExperiment(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.active-experiment/1')throw new RangeError('format');
 const requireField=(ok,key)=>{if(!ok)throw new RangeError(key)};
 const number=(v,min,max,key)=>{
  requireField(Number.isFinite(v)&&v>=min&&v<=max,key);
  return v;
 };
 const token=(v,pattern,key)=>{
  requireField(typeof v==='string'&&pattern.test(v),key);
  return v;
 };
 const id=(v,key)=>token(v,/^[a-zA-Z][a-zA-Z0-9_-]{0,20}$/,key);
 const unit=(v,key)=>token(v,/^[\p{L}\p{N}][\p{L}\p{N} .·/^_°-]{0,19}$/u,key);
 const entries=(array,min,max,key,read)=>{
  requireField(Array.isArray(array)&&array.length>=min&&array.length<=max,key);
  const result=array.map((v,i)=>read(v,key+'.'+i));
  requireField(new Set(result.map(v=>v.id)).size===result.length,key+'.id');
  return result;
 };
 const named=(v,key)=>({id:id(v?.id,key+'.id'),unit:unit(v?.unit,key+'.unit')});
 const vector=(v,n,key)=>{
  requireField(Array.isArray(v)&&v.length===n,key);
  return v.map((x,i)=>number(x,-1e9,1e9,key+'.'+i));
 };
 const costUnit=unit(p.costUnit,'costUnit');
 const controls=entries(p.controls,1,6,'controls',named);
 const parameters=entries(p.parameters,1,8,'parameters',(v,key)=>({
  ...named(v,key),mean:number(v.mean,-1e9,1e9,key+'.mean')
 }));
 const n=parameters.length;
 requireField(Array.isArray(p.uncertaintyFactor)&&p.uncertaintyFactor.length===n,'uncertaintyFactor');
 const uncertaintyFactor=p.uncertaintyFactor.map((v,i)=>vector(v,n,'uncertaintyFactor.'+i));
 const candidates=entries(p.candidates,1,64,'candidates',(v,key)=>({
  ...named(v,key),
  settings:vector(v.settings,controls.length,key+'.settings'),
  cost:number(v.cost,1e-6,1e9,key+'.cost'),
  noiseSigma:number(v.noiseSigma,1e-12,1e9,key+'.noiseSigma'),
  intercept:number(v.intercept,-1e9,1e9,key+'.intercept'),
  sensitivity:vector(v.sensitivity,n,key+'.sensitivity')
 }));
 return {format:p.format,costUnit,controls,parameters,uncertaintyFactor,candidates};
}

function solveActiveExperiment(raw){
 const conditions=readActiveExperiment(raw),{parameters,controls,candidates}=conditions;
 const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
 const means=parameters.map(p=>p.mean);
 let factor=conditions.uncertaintyFactor;
 function evaluate(candidate){
  const {sensitivity,noiseSigma,cost}=candidate;
  const projected=means.map((_,j)=>factor.reduce((sum,row,i)=>sum+sensitivity[i]*row[j],0));
  const variance=dot(projected,projected);
  const predictiveSigma=Math.hypot(Math.sqrt(variance),noiseSigma);
  const information=Math.log1p(variance/(noiseSigma*noiseSigma))/2;
  return {candidate,projected,predictiveSigma,information,score:information/cost};
 }
 const initial=new Map(candidates.map(candidate=>[candidate.id,evaluate(candidate).information]));
 const pending=[...candidates],rows=[];
 while(pending.length){
  const best=pending.map(evaluate).reduce((a,b)=>b.score>a.score?b:a);
  const {candidate,projected,predictiveSigma,information,score}=best;
  const {id,settings,unit,cost,noiseSigma,intercept,sensitivity}=candidate;
  pending.splice(pending.indexOf(candidate),1);
  rows.push({rank:rows.length+1,id,
   ...Object.fromEntries(controls.map((control,i)=>['setting_'+control.id,settings[i]])),
   expected:intercept+dot(sensitivity,means),unit,predictiveSigma,noiseSigma,cost,
   initialInformation:initial.get(id),information,informationPerCost:score});
  if(information===0)continue;
  // Rotate the observed latent direction onto column zero, then shrink it.
  factor=factor.map(row=>row.slice());
  let axis=projected[0];
  for(let j=1;j<projected.length;j++){
   if(projected[j]===0)continue;
   const length=Math.hypot(axis,projected[j]),c=axis/length,s=projected[j]/length;
   for(const row of factor){
    const first=row[0];
    row[0]=c*first+s*row[j];
    row[j]=c*row[j]-s*first;
   }
   axis=length;
  }
  for(const row of factor)row[0]*=noiseSigma/predictiveSigma;
 }
 return {format:'VLSI.active-experiment-result/1',method:'linear-gaussian-greedy-information-per-cost/1',
  conditions,units:{settings:Object.fromEntries(controls.map(p=>[p.id,p.unit])),
   expected:'row.unit',predictiveSigma:'row.unit',noiseSigma:'row.unit',cost:conditions.costUnit,
   information:'nat',informationPerCost:'nat/'+conditions.costUnit},rows};
}
