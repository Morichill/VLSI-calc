'use strict';

const iceRecordingFormat='VLSI.ice-recording/1';
function recordingInsertionLine(before,observed){
 const a=before.replace(/\r\n?/g,'\n').split('\n'),b=observed.replace(/\r\n?/g,'\n').split('\n');
 let index=0;
 while(index<a.length&&index<b.length&&a[index]===b[index])index++;
 return index+1;
}

function compareIceRecording(raw){
 const {iceAuditInput:read,iceAuditReport:report}=typeof module==='undefined'?
  {iceAuditInput,iceAuditReport}:require('./iceAudit');
 const {check,list}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const modern=typeof module==='undefined'?parseStudioICE:require('./studioReader');
 const write=typeof module==='undefined'?winWrite:require('./winWriter');
 const original=typeof module==='undefined'?winExport:require('./winExport');
 const p=read(raw,'recording',256000);
 const {before,observed,macro,merge,insertLine,recordingSource}=p;
 for(const field of ['before','observed','macro'])check(typeof p[field]==='string'&&p[field].length<=24000,field);
 check(merge==='replace-pending', 'merge');
 check(['editor','example'].includes(recordingSource),'recordingSource');
 const rows=before?before.replace(/\r\n?/g,'\n').split('\n'):[];
 check(Number.isInteger(insertLine)&&insertLine>=1&&insertLine<=rows.length+1,'insertLine');
 const actions=list(p.actions,1,100,'actions').map((e,i)=>{
  const field='actions['+i+']';
  check(typeof e?.event==='string'&&/^[A-Z_]{1,28}$/.test(e.event),field+'.event');
  check(e.line===null||Number.isInteger(e.line)&&e.line>=1&&e.line<=24001,field+'.line');
  check(typeof e.text==='string'&&e.text.length<=24000,field+'.text');
  return {event:e.event,line:e.line,text:e.text};
 });
 const conditions={format:iceRecordingFormat,before,observed,macro,merge,insertLine,recordingSource,actions};
 if(p.encoding!==undefined){
  const pages=typeof module==='undefined'?iceCodePages:require('./iceWorkshop').iceCodePages;
  check(typeof p.encoding==='string'&&Object.hasOwn(pages,p.encoding),'encoding');
  conditions.encoding=p.encoding;
 }
 const fragment=macro.replace(/\r\n?/g,'\n').trimEnd();
 if(fragment)rows.splice(insertLine-1,0,fragment);
 const replay=rows.join('\n');
 const semantic=text=>modern(text).map(({cmd,p})=>[cmd,Object.entries(p).sort(([a],[b])=>a<b?-1:a>b?1:0)]);
 let firstDifference=null,legacyMacro=null,diagnostic=null,comparable=true;
 try{
  const a=semantic(observed),b=semantic(replay);
  for(let i=0;i<Math.max(a.length,b.length);i++){
   if(JSON.stringify(a[i])===JSON.stringify(b[i]))continue;
   firstDifference={step:i+1,recorded:a[i]??null,replayed:b[i]??null};break;
  }
 }catch(error){comparable=false;diagnostic=error.message}
 if(fragment){
  const lines=fragment.split('\n').map((text,i)=>({text,file:'recorded.mac',line:i+1}));
  try{legacyMacro=write(original({lines},conditions.encoding))}
  catch(error){diagnostic??=error.message}
 }
 return report('recording',conditions,{replay,firstDifference,matches:comparable&&firstDifference===null,
  diagnostic,legacyMacro});
}

if(typeof module!=='undefined')module.exports={compareIceRecording,recordingInsertionLine};
