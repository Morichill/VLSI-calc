'use strict';

const teachingChainFormat='VLSI.teaching-chain/1';
const teachingChainResultFormat='VLSI.teaching-chain-result/1';
const teachingChainReportBytes=384000;

function readTeachingChain(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,id,uniqueId,list,number,readReport,source}=schema;
 const input=readReport(raw,teachingChainFormat,teachingChainResultFormat,teachingChainReportBytes);
 check(input.units?.thickness==='nm','units.thickness');
 const initialId=id(input.initial?.id,'initial.id');
 const substrate={
  material:id(input.initial.substrate?.material,'initial.substrate.material'),
  orientation:id(input.initial.substrate.orientation,'initial.substrate.orientation')
 };
 const thickness=(value,field)=>number(value,1e-6,1e6,field);
 const initialIds=new Set(),materials=new Map();
 const layers=list(input.initial.layers,0,24,'initial.layers').map((layer,i)=>{
  const field='initial.layers['+i+']',layerId=uniqueId(layer?.id,initialIds,field+'.id');
  const material=id(layer.material,field+'.material');
  materials.set(layerId,material);
  return {id:layerId,material,thicknessNm:thickness(layer.thicknessNm,field+'.thicknessNm')};
 });
 const stepIds=new Set();
 const steps=list(input.steps,1,24,'steps').map((step,i)=>{
  const field='steps['+i+']',stepId=uniqueId(step?.id,stepIds,field+'.id');
  check(step.type==='deposit'||step.type==='etch',field+'.type');
  const layer=id(step.layer,field+'.layer'),seen=new Set();
  const requires=list(step.requires,0,23,field+'.requires').map((required,j)=>
   uniqueId(required,seen,field+'.requires['+j+']'));
  if(step.type==='etch')return {id:stepId,type:step.type,layer,requires};
  const material=id(step.material,field+'.material');
  check(!materials.has(layer)||materials.get(layer)===material,field+'.material');
  materials.set(layer,material);
  const on=step.on==null?null:id(step.on,field+'.on');
  return {id:stepId,type:step.type,layer,material,on,requires};
 });
 const stepById=new Map(steps.map(step=>[step.id,step]));
 for(const [i,step] of steps.entries()){
  const field='steps['+i+']';
  check(materials.has(step.layer),field+'.layer');
  check(step.on==null||(step.on!==step.layer&&materials.has(step.on)),field+'.on');
  for(const [j,key] of step.requires.entries())check(stepIds.has(key),field+'.requires['+j+']');
 }
 const visiting=new Set(),resolved=new Set();
 function checkPrerequisites(key){
  if(resolved.has(key))return;
  check(!visiting.has(key),'steps.requires.cycle');
  visiting.add(key);
  stepById.get(key).requires.forEach(checkPrerequisites);
  visiting.delete(key);
  resolved.add(key);
 }
 stepIds.forEach(checkPrerequisites);

 const variantIds=new Set();
 const variants=list(input.variants,1,12,'variants').map((variant,i)=>{
  const field='variants['+i+']',variantId=uniqueId(variant?.id,variantIds,field+'.id');
  const params=variant.parameters;
  check(params&&typeof params==='object'&&!Array.isArray(params),field+'.parameters');
  const parameters=Object.fromEntries(steps.map(({id})=>[
   id,thickness(Object.hasOwn(params,id)?params[id]:undefined,field+'.parameters.'+id)
  ]));
  check(Object.keys(params).length===steps.length,field+'.parameters');
  const seen=new Set();
  const required=list(variant.required,1,steps.length,field+'.required').map((key,j)=>{
   const path=field+'.required['+j+']';
   check(stepIds.has(key),path);
   return uniqueId(key,seen,path);
  });
  const sequence=list(variant.sequence,0,48,field+'.sequence');
  sequence.forEach((key,j)=>check(stepIds.has(key),field+'.sequence['+j+']'));
  const goal=variant.criterion;
  check(materials.has(goal?.layer),field+'.criterion.layer');
  const criterion={layer:goal.layer,targetNm:thickness(goal.targetNm,field+'.criterion.targetNm'),
   toleranceNm:number(goal.toleranceNm,0,1e6,field+'.criterion.toleranceNm')};
  return {id:variantId,parameters,required,criterion,sequence};
 });
 check(variantIds.has(input.activeVariant),'activeVariant');
 return {format:teachingChainFormat,source:source(input.source),units:{thickness:'nm'},
  initial:{id:initialId,substrate,layers},steps,variants,activeVariant:input.activeVariant};
}

function teachingChainReady(step,layers,completed,amount){
 const top=layers.at(-1),layer=layers.find(item=>item.id===step.layer);
 const problem=(reason,reference)=>({allowed:false,reason,reference});
 if(completed.has(step.id))return problem('already-completed',step.id);
 if(step.type==='deposit'&&layer)return problem('layer-exists',step.layer);
 const exposed=step.type==='etch'?step.layer:step.on;
 if(exposed&&top?.id!==exposed){
  if(layers.some(item=>item.id===exposed))return problem('layer-covered',top.id);
  return problem('missing-layer',exposed);
 }
 const missing=step.requires.find(id=>!completed.has(id));
 if(missing)return problem('missing-step',missing);
 if(step.type==='etch'&&amount-layer.thicknessNm>teachingChainRoundoff(amount,layer.thicknessNm)){
  return problem('etch-too-deep',step.layer);
 }
 return {allowed:true,reason:null,reference:null};
}

function teachingChainRoundoff(a,b){
 return 8*Number.EPSILON*Math.max(1,a,b);
}

function solveTeachingChain(raw){
 const conditions=readTeachingChain(raw),variant=conditions.variants.find(v=>v.id===conditions.activeVariant);
 const layers=conditions.initial.layers.map(layer=>({...layer}));
 const stepById=new Map(conditions.steps.map(step=>[step.id,step]));
 const completed=new Set(),rows=[];
 let blocked=null;
 for(const [i,id] of variant.sequence.entries()){
  const step=stepById.get(id),amount=variant.parameters[id];
  const readiness=teachingChainReady(step,layers,completed,amount);
  const before=layers.find(layer=>layer.id===step.layer)?.thicknessNm??null;
  let after=before;
  if(readiness.allowed){
   if(step.type==='deposit'){
    layers.push({id:step.layer,material:step.material,thicknessNm:amount});
    after=amount;
   }else{
    after=before-amount;
    if(after<=teachingChainRoundoff(before,amount)){layers.pop();after=0}
    else layers.at(-1).thicknessNm=after;
   }
   completed.add(id);
  }
  const row={index:i+1,variant:variant.id,step:id,type:step.type,layer:step.layer,
   amountNm:amount,beforeNm:before,afterNm:after,...readiness};
  rows.push(row);
  if(!readiness.allowed){blocked=row;break}
 }
 const transitions=conditions.steps.map(step=>({
  step:step.id,requires:step.requires,...teachingChainReady(step,layers,completed,variant.parameters[step.id])
 }));
 const {layer,targetNm,toleranceNm}=variant.criterion;
 const measuredNm=layers.find(item=>item.id===layer)?.thicknessNm??null;
 const within=measuredNm!==null&&Math.abs(measuredNm-targetNm)<=toleranceNm+teachingChainRoundoff(measuredNm,targetNm);
 const pending=variant.required.filter(id=>!completed.has(id));
 let status='complete';
 if(blocked)status='blocked';
 else if(pending.length)status='in-progress';
 else if(!within)status='outside-tolerance';
 return {format:teachingChainResultFormat,conditions,assessment:{status,pending,layer,measuredNm,targetNm,toleranceNm,within},
  layers,completed:[...completed],blocked,transitions,rows};
}

if(typeof module!=='undefined')module.exports={solveTeachingChain};
