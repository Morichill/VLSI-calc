'use strict';

const labGradingFormat='VLSI.lab-grading/1';
const labGradingResultFormat='VLSI.lab-grading-result/1';
const labSubmissionFormat='VLSI.assignment-submission/1';
const labGradingLimit=384000;

function gradeLabSubmission(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const generate=typeof module==='undefined'?generateAssignmentVariant:require('./assignmentVariants').generateAssignmentVariant;
 const {check,id,number,list,readReport}=schema;
 const input=readReport(raw,labGradingFormat,labGradingResultFormat,labGradingLimit);
 const teacher=generate(JSON.stringify(input.teacher));
 const {assignment,reference}=teacher;
 const submission=input.submission;
 check(submission?.format===labSubmissionFormat,'submission.format');
 const student=id(submission.student,'submission.student');
 check(submission.assignment===assignment.id,'submission.assignment');
 const lengthScale=(unit,path)=>{
  check(unit==='µm'||unit==='nm',path);
  return unit==='µm'?1:0.001;
 };
 const answer=submission.answer;
 const answerScale=lengthScale(answer?.unit,'submission.answer.unit');
 const answerUm=number(answer.value,0,1e9,'submission.answer.value')*answerScale;
 const steps=list(submission.steps,0,64,'submission.steps').map((step,i)=>{
  check(typeof step==='string'&&/^[A-Z][A-Z0-9/-]{0,15}$/.test(step),'submission.steps['+i+']');
  return step;
 });
 const curve=submission.curve,curveScale=lengthScale(curve?.lengthUnit,'submission.curve.lengthUnit');
 check(curve.timeUnit==='s'||curve.timeUnit==='min','submission.curve.timeUnit');
 const timeScale=curve.timeUnit==='s'?1:60;
 const end=assignment.inputs.t.value;
 let previous=-1, sumSquares=0;
 const points=list(curve.points,3,2000,'submission.curve.points');
 const rows=points.map((point,i)=>{
  const field='submission.curve.points['+i+']';
  check(Array.isArray(point)&&point.length===2,field);
  let timeS=number(point[0],0,1e6,field+'[0]')*timeScale;
  const lengthUm=number(point[1],0,1e9,field+'[1]')*curveScale;
  const last=i===points.length-1;
  if(last&&Math.abs(timeS-end)<=8*Number.EPSILON*end)timeS=end;
  check(timeS>previous&&(i!==0||timeS===0)&&(last?timeS===end:timeS<end),field+'[0]');
  previous=timeS;
  const expected=Math.sqrt(timeS/end);
  const normalized=lengthUm/reference.lengthUm;
  sumSquares+=(normalized-expected)**2;
  return {timeS,lengthUm,normalized,expected};
 });
 const differenceUm=Math.abs(answerUm-reference.lengthUm);
 const rms=Math.sqrt(sumSquares/rows.length);
 const missing=assignment.steps.findIndex((step,i)=>steps[i]!==step);
 const firstMismatch=missing>=0?missing+1:steps.length>assignment.steps.length?assignment.steps.length+1:null;
 const toleranceRoundoff=8*Number.EPSILON*Math.max(reference.lengthUm,reference.toleranceUm);
 const criteria=[
  {id:'answer',passed:differenceUm<=reference.toleranceUm+toleranceRoundoff,weight:40,unit:'µm',
   observed:answerUm,expected:reference.lengthUm,error:differenceUm,limit:reference.toleranceUm},
  {id:'shape',passed:rms<=assignment.criteria.shapeRms+8*Number.EPSILON,weight:35,unit:'1',
   error:rms,limit:assignment.criteria.shapeRms},
  {id:'steps',passed:firstMismatch===null,weight:25,observed:steps,expected:assignment.steps,firstMismatch}
 ];
 const score=criteria.reduce((sum,c)=>sum+(c.passed?c.weight:0),0);
 const conditions={format:labGradingFormat,teacher:teacher.conditions,submission:{
  format:labSubmissionFormat,student,assignment:assignment.id,answer:{value:answer.value,unit:answer.unit},
  steps,curve:{timeUnit:curve.timeUnit,lengthUnit:curve.lengthUnit,points}}};
 return {format:labGradingResultFormat,conditions,student,assignment:assignment.id,criteria,score,rows};
}

if(typeof module!=='undefined')module.exports={gradeLabSubmission};
