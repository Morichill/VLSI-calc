'use strict';

function traceIceMacro(raw){
 const {iceAuditInput:read,iceAuditReport:report}=typeof module==='undefined'?
  {iceAuditInput,iceAuditReport}:require('./iceAudit');
 const {check}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const expand=typeof module==='undefined'?expandICE:require('./macros');
 const key=typeof module==='undefined'?iceKey:require('./paths').iceKey;
 const reader=typeof module==='undefined'?winRead:require('./winReader');
 const p=read(raw,'macro-trace');
 check(p.syntax==='studio/1'||p.syntax==='win386-4.3/1','syntax');
 check(p.original==='ICECREM 4.3 Win386','original');
 check(typeof p.source==='string'&&p.source.length>0&&p.source.length<=12000,'source');
 check(p.files&&typeof p.files==='object'&&!Array.isArray(p.files),'files');
 const files=Object.create(null),entries=Object.entries(p.files);
 check(entries.length<=40,'files');
 for(const [name,text] of entries){
  check(/^[A-Za-z0-9][A-Za-z0-9._/-]{0,78}\.mac$/i.test(name),'files.name');
  const canonical=key(name);
  check(canonical&&canonical!=='main.ice'&&!Object.hasOwn(files,canonical),'files.name');
  check(typeof text==='string'&&text.length<=12000,'files.'+name);
  files[canonical]=text;
 }
 const conditions={format:p.format,original:p.original,syntax:p.syntax,source:p.source,files};
 if(p.syntax==='win386-4.3/1'){
  const legacy=reader(p.source,{legacyEOF:true});
  return report('macro-trace',conditions,{calls:[],expanded:null,origins:[],diagnostics:legacy.errors.map(({code,line,token})=>
   ({code,line,detail:token})),nativeCommands:legacy.records.map(r=>r[0][0])});
 }
 try{
  const {text,lines,calls}=expand(p.source,files,key,'main.ice',true);
  const expandedCalls=calls.map(({file,depth,number,frame})=>({file,depth,number,line:frame.callsite,
   firstOutput:frame.from+1,lastOutput:frame.end,bindings:frame.bindings}));
  const origins=lines.map(({file,line,stack})=>({file,line,stack:stack.map(({file,number,callsite})=>[file,number,callsite])}));
  return report('macro-trace',conditions,{calls:expandedCalls,expanded:text,origins,diagnostics:[]});
 }catch(error){
  if(error instanceof RangeError)throw error;
  const [line,code,...detail]=error.message.split('|');
  if(!Number.isInteger(Number(line))||!code)throw error;
  return report('macro-trace',conditions,{calls:[],expanded:null,origins:[],diagnostics:[{line:Number(line),code,detail:detail.join('|')}]});
 }
}

if(typeof module!=='undefined')module.exports={traceIceMacro};
