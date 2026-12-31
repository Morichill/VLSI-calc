'use strict';
// Editor events are separate from STEPS. Only command text enters a .mac.
const recEvents=['UNIT_CHANGE','UNIT_RESET','OPT_PICK','OPT_CANCEL','OPT_BRANCH','STEPS_LIMIT','LIMIT_PREFIX','PROFILE_CANCEL','PROFILE_OPEN','PLOT_PAGE','BREAK_SET','BREAK_BACK','INTERRUPT','RESTART','RUN_ERROR','ERROR_BACK','ERROR_NEXT','ERROR_GO','MAC_WRITE','MAC_KEEP','NAME_ERR','ENTER','LEAVE','CLOSE','KEEP','REOPEN','TITLE','GRID_CANCEL','EDIT_CANCEL','INSERT_CANCEL','PARAMS','PRINT','DELETE_RANGE','UNDO','REDO','START','ADD','AMEND','REMOVE','STOP','AGAIN','RESUME','CANCEL','PREVIEW','STEP','COMMIT','DISCARD'];
function readSession(raw){
 if(!raw)return;
 const ok=s=>typeof s==='string'&&s.length<=8e6;
 const log=Array.isArray(raw.log)?raw.log.slice(-100).filter(a=>Array.isArray(a)&&a.length===4&&recEvents.includes(a[0])&&
  a.slice(1).every(v=>Number.isSafeInteger(v)&&v>=0)).map(a=>a.slice()):[];
 const state={log,nav:readNavigation(raw.nav)};
 if(Number.isSafeInteger(raw.trial?.line)&&raw.trial.line>0&&Number.isSafeInteger(raw.trial.index)&&raw.trial.index>=0&&raw.trial.index<=500)
   state.trial={line:raw.trial.line,index:raw.trial.index};
 if(ok(raw.retry?.text)&&ok(raw.retry.name))state.retry={text:raw.retry.text,name:raw.retry.name};
 if(ok(raw.partial))state.partial=raw.partial;
 if(state.partial===undefined&&ok(raw.preview)&&Number.isInteger(raw.cursor)&&raw.cursor>=0&&raw.cursor<=raw.preview.length&&(!raw.cursor||raw.preview[raw.cursor-1]==='\n')){
  state.preview=raw.preview;state.cursor=raw.cursor;
 }
 return state;
}
function recState(){return docs[active].session??={log:[]}}
function recLog(action,before,after,count,detail){
 const s=recState();
 if(recording)s.partial=recording.join('\n');
 const actions=recording?.audit?.actions;
 if(actions&&actions.length<99)actions.push({event:action,line:detail?.line??null,text:detail?.text??''});
 s.log.push([action,+before,+after,count]);
 if(s.log.length>100)s.log.shift();
 scheduleDraft();
}
function recStart(resume){
 const s=recState();
 if(recording||s.preview!==undefined)return;
 recording=resume&&s.partial?[s.partial]:[];
 const before=$('editor').value;
 if(!resume&&before.length<=24000)recording.audit={before,actions:[]};
 recLog(resume?'RESUME':'START',0,1,recording.join('\n').length);
 recordingLabel();$('dialog').close();
}
function recStop(cancel=false){
 const state=recState(),was=!!recording;
 if(!was&&state.partial===undefined){
  recLog('AGAIN',0,0,0);return;
 }
 const text=was?recording.join('\n'):state.partial;
 if(!cancel){
  docs[active].macroDraft=text;delete state.retry;delete state.actionAudit;
  const observed=$('editor').value,audit=recording?.audit;
  if(audit&&observed.length<=24000&&text.length<=24000&&audit.actions.reduce((n,e)=>n+e.text.length,0)<=24000){
   state.actionAudit={format:iceRecordingFormat,before:audit.before,observed,macro:text,
    insertLine:recordingInsertionLine(audit.before,observed),merge:'replace-pending',recordingSource:'editor',
    actions:[...audit.actions,{event:'STOP',line:null,text:''}]};
  }
 }
 recording=null;delete state.partial;
 recLog(cancel?'CANCEL':'STOP',was,0,text.length);
 recordingLabel();
}
function showRecordingLog(s){
  $('recLog').textContent=s.log.map(([key,a,b,n])=>key+'  '+a+' → '+b+'  · '+n).join('\n');
}
function recTools(){
 const s=recState(),t=labText;
 const panel=document.createElement('section');
 panel.id='recPanel';$('fragment').after(panel);
 const button=(id,label)=>'<button id="'+id+'">'+t(label)+'</button>';
 const pending=!recording&&s.partial!==undefined;
 const preview=s.preview!==undefined;
 $('record').disabled=pending||preview;
 panel.innerHTML='<div class="measureTools">'+
 (pending?button('recResume','Продолжить запись|Resume recording|继续录制'):'')+
 (pending||recording?button('recCancel','Отменить запись|Discard recording|取消录制'):'')+
 (!recording&&!preview?button('recEnd','Завершить повторно|Repeat stop|再次停止'):'')+
 (!recording&&!pending&&!preview?button('recPreview','Пошаговый повтор|Step replay|逐步回放'):'')+
 (s.actionAudit?button('recAudit','Сравнить запись и повтор|Compare recording and replay|比较录制和回放'):'')+
 (preview?button('recStep','Шаг|Step|单步')+button('recCommit','Вставить проверенное|Insert reviewed text|插入已检查文本')+
  button('recDiscard','Отменить повтор|Cancel replay|取消回放'):'')+'</div>'+
 '<pre id="recProgress" style="white-space:pre-wrap;max-height:140px;overflow:auto"></pre>'+
 '<details><summary>'+t('Журнал записи · флаг до → после · символы|Recording log · flag before → after · characters|录制日志 · 标志变化 · 字符数')+'</summary><pre id="recLog"></pre></details>';
 const show=()=>{
  showRecordingLog(s);
  if(s.preview!==undefined){
   $('recProgress').textContent=s.cursor+' / '+s.preview.length+'\n'+s.preview.slice(Math.max(0,s.cursor-2000),s.cursor);
   $('recStep').disabled=s.cursor===s.preview.length;
   $('recCommit').disabled=!s.cursor;
  }
 };
 if($('recAudit'))$('recAudit').onclick=()=>openIceRecordingAudit(s.actionAudit);
 if(pending)$('recResume').onclick=()=>recStart(true);
 if($('recCancel'))$('recCancel').onclick=()=>{recStop(true);macroDialog()};
 if($('recEnd'))$('recEnd').onclick=()=>{recStop();show()};
 if($('recPreview'))$('recPreview').onclick=()=>{
  const input=$('fragment').value;
  try{
   const trace=expandICE(input,files,iceKey);
   const flat=winWrite(winExport(trace));
   if(!flat.trim()||flat.length>8e6)throw Error(tr('blank'));
   s.preview=flat;s.cursor=0;recLog('PREVIEW',0,0,flat.length);macroDialog();
  }catch(error){$('recProgress').textContent=error.message}
 };
 if(preview){
  $('fragment').value=s.preview;$('fragment').readOnly=true;
  for(const id of ['insertMacro','linkMacro','rangeMacro','loadSnippet'])$(id).disabled=true;
  $('recStep').onclick=()=>{
   // One whole command including any indented continuation records.
   const tail=s.preview.slice(s.cursor),m=/\n(?=\S)/.exec(tail);
   s.cursor+=m?m.index+1:tail.length;
   recLog('STEP',0,0,s.cursor);show();
  };
  function finish(apply){
   const text=s.preview.slice(0,s.cursor).trimEnd().replace(/\r\n/g,'\n');
   delete s.preview;delete s.cursor;
   recLog(apply?'COMMIT':'DISCARD',0,0,text.length);
   if(apply)beforeStep(text);else macroDialog();
  }
  $('recCommit').onclick=()=>finish(true);
  $('recDiscard').onclick=()=>finish(false);
 }
 show();
}
function recReport(){
 const t=labText;
 return '<details id="macroProof"><summary>Win386 · STEPS 98 / 99 · MACOFF</summary><p>'+
 t('Трассы EXE до очистки END. Код 98 сохраняет флаг. Код 99 закрывает блок 8 один раз. Запись действий редактора реализована в Studio.|EXE traces before END cleanup. Code 98 preserves the flag. Code 99 closes unit 8 once. Editor recording is a Studio feature.|END 清理前的 EXE 轨迹。98 保留标志，99 仅关闭单元 8 一次。编辑器录制为 Studio 功能。')+
 '</p><pre style="white-space:pre-wrap">'+macroReference.map(r=>'IOClose = '+r.close+'\n'+r.trace.map(v=>v.cmd+' · '+v.before+' → '+v.after+' · '+v.events.map(a=>a.join(' ')).join(' / ')).join('\n')).join('\n\n')+'</pre></details>';
}
