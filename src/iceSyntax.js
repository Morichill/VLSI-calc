'use strict';

const iceParserProfiles=Object.freeze({
 'win386-4.3/1':Object.freeze({name:'ICECREM 4.3 Win386',legacyEOF:true}),
 'win386-4.3-editor/1':Object.freeze({name:'ICECREM 4.3 editor',legacyEOF:false}),
 'studio/1':Object.freeze({name:'VLSI Studio',legacyEOF:false})
});

function compareIceSyntax(raw){
 const {iceAuditInput:read,iceAuditReport:report}=typeof module==='undefined'?
  {iceAuditInput,iceAuditReport}:require('./iceAudit');
 const {check,uniqueId,list}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const reader=typeof module==='undefined'?winRead:require('./winReader');
 const modern=typeof module==='undefined'?parseStudioICE:require('./studioReader');
 const table=typeof module==='undefined'?winTable:require('./winTable');
 const p=read(raw,'syntax'),seen=new Set();
 check(p.original==='ICECREM 4.3 Win386','original');
 check(Array.isArray(p.profiles)&&p.profiles.length>=2&&p.profiles.length<=3,'profiles');
 p.profiles.forEach((value,i)=>check(Object.hasOwn(iceParserProfiles,value)&&p.profiles.indexOf(value)===i,'profiles['+i+']'));
 const cases=list(p.cases,1,25,'cases').map((item,i)=>{
  const field='cases['+i+']';
  const name=uniqueId(item?.id,seen,field+'.id');
  check(typeof item.source==='string'&&item.source.length>0&&item.source.length<=8000,field+'.source');
  check(Array.isArray(item.reference)&&item.reference.length<=1000,field+'.reference');
  check(item.reference.every(command=>typeof command==='string'&&Object.hasOwn(table.rows,command)),field+'.reference');
  return {id:name,source:item.source,reference:item.reference};
 });
 const rows=cases.flatMap(test=>p.profiles.map(profile=>{
  let commands=[],problems=[];
  if(profile==='studio/1'){
   try{
    const parsed=modern(test.source);
    commands=parsed.map(step=>step.cmd);
    problems=parsed.filter(step=>!Object.hasOwn(table.rows,step.cmd)&&!['STAT-R','STAT-W'].includes(step.cmd))
     .map(step=>({code:'CMD',line:step.line,token:step.cmd}));
   }catch(error){
    const [line,code,...description]=error.message.split('|');
    problems=[{code,line:Number(line),token:description.join('|')}];
   }
  }else{
   const output=reader(test.source,iceParserProfiles[profile]);
   commands=output.records.map(r=>r[0][0].toUpperCase());
   problems=output.errors.map(({code,line,token})=>({code,line,token}));
  }
  const matchesReference=JSON.stringify(commands)===JSON.stringify(test.reference);
  return {case:test.id,profile,commands,problems,matchesReference,
   status:problems.length?'rejected':matchesReference?'matches':'different'};
 }));
 return report('syntax',{format:p.format,original:p.original,profiles:p.profiles,cases},{rows});
}

if(typeof module!=='undefined')module.exports={compareIceSyntax,iceParserProfiles};
