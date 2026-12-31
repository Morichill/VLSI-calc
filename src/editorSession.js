'use strict';
// One recorded delta per editor revision. References to route strings are
// removed with their corresponding editor history states.
function editorRecord(action,line,text='',pending=false){
 if(!recording)return;
 const old=recording.pending,amend=old===line&&line!=null;
 const before=recording.length,removed=amend?recording.pop():undefined;
 if(text)recording.push(text);
 recording.pending=pending&&text&&!text.includes('\n')?line:null;
 recording.delta={from:$('editor').value,before,removed,old,text,pending:recording.pending};
 recLog(action,1,1,text.length,{line:line==null?null:line+1,text:text.slice(0,24000)});
 recordingLabel();
}
function editorRevision(){
 if(!recording)return;
 const deltas=recording.deltas??=[];
 deltas.splice(pointer+1);
 if(recording.delta)deltas[pointer+1]=recording.delta;
 else recording.pending=null;
}
function editorRestore(dir){
 if(!recording)return;
 const change=recording.deltas?.[pointer+(dir>0?1:0)];
 recording.pending=null;
 if(!change||change.from!==historyList[pointer+(dir<0?-1:0)])return;
 recording.length=change.before-Number(change.removed!==undefined);
 const value=dir<0?change.removed:change.text;
 if(value)recording.push(value);
 recording.pending=dir<0?change.old:change.pending;
 recLog(dir<0?'UNDO':'REDO',1,1,recording.join('\n').length);
 recordingLabel();
}
function editorCancel(b,dirty){
 if(edited)changed=dirty;
 edited=false;
 if(recording)recLog(b.cmd==='GRID'?'GRID_CANCEL':'EDIT_CANCEL',1,1,0);
 edit(b);renderTabs();scheduleDraft();
}
function editorDelete(rows,a,b){
 const start=Math.min(a,b),stop=Math.max(a,b);
 const chosen=rows.slice(start,stop+1);
 const lines=sourceLines();
 // Keep comments and module boundaries, including those between fields.
 for(const op of chosen.reverse()){
  for(let i=op.end;i>=op.line;i--)if(!/^\s*(?:[#!*]|$)/.test(lines[i]))lines.splice(i,1);
 }
 editorRecord('DELETE_RANGE',null);
 const next=parseOperations(lines.join('\n'))[start];
 rewriteLines(lines,next?.line);
 if(!next){edit(null);$('remove').disabled=true}
}
function editorReport(){
 const t=labText;
 return '<details id="editorProof"><summary>Win386 · INPUTDLGPROC / DeleteSteps_</summary><p>'+
 t('Выходы диалога и границы копирования. Проверка полей и перенос буферов заменены тестовыми вызовами.|Dialog exits and copy ranges. Field validation and buffer copy are stubbed.|对话框退出与复制范围。字段检查与缓冲区复制使用测试替身。')+
 '</p><pre style="white-space:pre-wrap">'+editorReference.map(v=>v.events?
 (v.cmd||'INSERT')+' · '+v.button+' · '+v.before+' → '+v.after+' · 0x6146A = '+v.reason+'\n'+v.events.join(' → '):
 '['+v.anchor+', '+v.focus+'] · CopyProcessSteps_ ('+v.copy.join(', ')+') · N='+v.left+' · #'+v.cursor).join('\n')+'</pre></details>';
}
