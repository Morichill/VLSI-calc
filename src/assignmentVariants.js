'use strict';

const assignmentVariantFormat='VLSI.assignment-variants/1';
const assignmentTeacherFormat='VLSI.assignment-teacher/1';
const assignmentVariantBytes=192000;

function assignmentVariantText(value,path){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 schema.check(typeof value==='string'&&value.trim().length>0&&value.length<=1500&&
  !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value),path);
 return value;
}

function readAssignmentVariants(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,number,list,source,readReport}=schema;
 const input=readReport(raw,assignmentVariantFormat,assignmentTeacherFormat,assignmentVariantBytes);
 const template=input.template;
 const title=assignmentVariantText(template?.title,'template.title');
 const question=assignmentVariantText(template.question,'template.question');
 check(question.includes('{D}')&&question.includes('{t}'),'template.question');
 const steps=list(template.steps,1,24,'template.steps').map((step,i)=>{
  check(typeof step==='string'&&/^[A-Z][A-Z0-9/-]{0,15}$/.test(step),'template.steps['+i+']');
  return step;
 });
 function axis(key,unit,min,max){
  const field='parameters.'+key,value=input.parameters?.[key];
  check(value?.unit===unit,field+'.unit');
  const values=list(value.values,1,64,field+'.values').map((v,i)=>number(v,min,max,field+'.values['+i+']'));
  check(new Set(values).size===values.length,field+'.values');
  return {unit,values:values.sort((a,b)=>a-b)};
 }
 const parameters={D:axis('D','cm²/s',1e-18,1e-5),t:axis('t','s',1,1e6)};
 const min=number(input.rules?.minLengthUm,0,1e6,'rules.minLengthUm');
 const max=number(input.rules.maxLengthUm,min,1e6,'rules.maxLengthUm');
 const seed=input.variant?.seed,index=input.variant?.number;
 check(Number.isSafeInteger(seed)&&seed>=0&&seed<=0xffffffff,'variant.seed');
 check(Number.isInteger(index)&&index>0&&index<=4096,'variant.number');
 const grading={
  absoluteUm:number(input.grading?.absoluteUm,0,1e6,'grading.absoluteUm'),
  relativePct:number(input.grading.relativePct,0,100,'grading.relativePct'),
  shapeRms:number(input.grading.shapeRms,0,1,'grading.shapeRms')
 };
 return {format:assignmentVariantFormat,source:source(input.source),template:{title,question,steps},
  parameters,rules:{minLengthUm:min,maxLengthUm:max},variant:{seed,number:index},grading};
}

function generateAssignmentVariant(raw){
 const p=readAssignmentVariants(raw),{variant,rules,source,template}=p;
 const evaluate=typeof module==='undefined'?assignmentDiffusionLength:require('./assignmentPhysics');
 const accepted=[];
 for(const D of p.parameters.D.values)for(const t of p.parameters.t.values){
  const lengthUm=evaluate(D,t);
  if(lengthUm>=rules.minLengthUm&&lengthUm<=rules.maxLengthUm)accepted.push({D,t,lengthUm});
 }
 if(!accepted.length)throw new RangeError('rules.noPhysicalVariant');
 if(variant.number>accepted.length)throw new RangeError('variant.number');
 // Fisher–Yates with fixed 32-bit arithmetic. The same seed and sorted inputs give the same order.
 let state=variant.seed;
 for(let i=accepted.length-1;i>0;i--){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  const j=Math.floor(state*(i+1)/4294967296);
  [accepted[i],accepted[j]]=[accepted[j],accepted[i]];
 }
 const {D,t,lengthUm}=accepted[variant.number-1];
 const id=source.id+'-'+source.revision+'-'+variant.seed+'-'+variant.number;
 const assignment={format:'VLSI.assignment-student/1',id,source,title:template.title,
  question:template.question.replaceAll('{D}',String(D)).replaceAll('{t}',String(t)),
  inputs:{D:{value:D,unit:'cm²/s'},t:{value:t,unit:'s'}},steps:template.steps,criteria:p.grading};
 const rows=Array.from({length:5},(_,i)=>{
  const timeS=t*i/4;
  return {timeS,lengthUm:evaluate(D,timeS),timeUnit:'s',lengthUnit:'µm'};
 });
 return {format:assignmentTeacherFormat,conditions:p,assignment,
  counts:{tested:p.parameters.D.values.length*p.parameters.t.values.length,accepted:accepted.length},
  reference:{lengthUm,toleranceUm:Math.max(p.grading.absoluteUm,lengthUm*p.grading.relativePct/100)},rows};
}

if(typeof module!=='undefined')module.exports={generateAssignmentVariant};
