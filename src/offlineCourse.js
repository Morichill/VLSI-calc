'use strict';

const offlineCourseFormat='VLSI.offline-course/1';
const offlineCourseArchive='VLSI.offline-course-archive/1';
const offlineCourseLimit=640000;

function offlineCourseTools(){
 if(typeof module==='undefined')return {teachingChain:solveTeachingChain,
  assignmentVariants:generateAssignmentVariant,labGrading:gradeLabSubmission};
 return {teachingChain:require('./teachingChain').solveTeachingChain,
  assignmentVariants:require('./assignmentVariants').generateAssignmentVariant,
  labGrading:require('./labGrading').gradeLabSubmission};
}

async function checkOfflineCourse(raw,signal){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const hash=typeof module==='undefined'?passportSHA:require('./calculationPassport').passportSHA;
 const {check,list,source,uniqueId}=schema,tools=offlineCourseTools();
 check(typeof raw==='string'&&new TextEncoder().encode(raw).length<=offlineCourseLimit,'size');
 let input;
 try{input=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw new RangeError('JSON')}
 const archived=input?.format===offlineCourseArchive;
 check(archived||input?.format===offlineCourseFormat,'format');
 const seen=new Set(),course=source(input.source);
 function title(value,field){
  check(typeof value==='string'&&value.trim().length>0&&value.length<=120&&!/[\x00-\x1f]/.test(value),field);
  return value;
 }
 const links=list(input.links,0,20,'links').map((entry,i)=>{
  const field='links['+i+']';
  let url;
  try{url=new URL(entry?.url)}catch{throw new RangeError(field+'.url')}
  check(typeof entry.url==='string'&&url.protocol==='https:'&&url.hostname&&!url.username&&!url.password&&
   url.href.length<=2048,field+'.url');
  return {title:title(entry.title,field+'.title'),url:url.href};
 });
 const specs=list(input.works,1,10,'works');
 const works=[],rows=[];
 for(const [i,entry] of specs.entries()){
  signal?.throwIfAborted();
  const field='works['+i+']',id=uniqueId(entry?.id,seen,field+'.id');
  const name=title(entry.title,field+'.title'),tool=entry.tool;
  check(Object.hasOwn(tools,tool),field+'.tool');
  check(typeof entry.text==='string'&&new TextEncoder().encode(entry.text).length<=48000,field+'.text');
  if(archived)check(typeof entry.sha256==='string'&&/^[0-9a-f]{64}$/.test(entry.sha256),field+'.sha256');
  const sha256=await hash(entry.text);
  signal?.throwIfAborted();
  let error=archived&&entry.sha256!==sha256?'checksum':null;
  if(!error){
   try{tools[tool](entry.text)}catch(e){if(!(e instanceof RangeError))throw e;error=e.message}
  }
  rows.push({id,title:name,tool,state:error?'blocked':'ready',error});
  works.push({id,title:name,tool,text:entry.text,sha256:archived?entry.sha256:sha256});
 }
 const titleText=title(input.title,'title');
 const ready=rows.filter(row=>row.state==='ready').length;
 const archive={format:offlineCourseArchive,source:course,title:titleText,works,links};
 check(new TextEncoder().encode(JSON.stringify(archive)).length<=offlineCourseLimit,'archive.size');
 return {archive,rows,ready};
}

if(typeof module!=='undefined')module.exports={checkOfflineCourse};
