'use strict';
// Editor events are separate from STEPS. Only command text enters a .mac.
const recEvents=['UNIT_CHANGE','UNIT_RESET','OPT_PICK','OPT_CANCEL','OPT_BRANCH','STEPS_LIMIT','LIMIT_PREFIX','PROFILE_CANCEL','PROFILE_OPEN','PLOT_PAGE','BREAK_SET','BREAK_BACK','INTERRUPT','RESTART','RUN_ERROR','ERROR_BACK','ERROR_NEXT','ERROR_GO','MAC_WRITE','MAC_KEEP','NAME_ERR','ENTER','LEAVE','CLOSE','KEEP','REOPEN','TITLE','GRID_CANCEL','EDIT_CANCEL','INSERT_CANCEL','PARAMS','PRINT','DELETE_RANGE','UNDO','REDO','START','ADD','AMEND','REMOVE','STOP','AGAIN','RESUME','CANCEL','PREVIEW','STEP','COMMIT','DISCARD'];
// Restore only journals that recStart/recStop can create. A damaged optional
// journal must not prevent recovery of a draft or an unfinished recording.
function readSessionAudit(raw){
 const fields=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
 if(!fields(raw,['format','before','observed','macro','insertLine','merge','recordingSource','actions']))return;
 const {format,before,observed,macro,insertLine,merge,recordingSource,actions}=raw;
 if(format!==iceRecordingFormat||recordingSource!=='editor'||merge!=='replace-pending')return;
 if(![before,observed,macro].every(s=>typeof s==='string'&&s.length<=24000))return;
 if(insertLine!==recordingInsertionLine(before,observed)||(!before&&insertLine!==1))return;
 if(!Array.isArray(actions)||actions.length<2||actions.length>100||
    actions[0]?.event!=='START'||actions.at(-1)?.event!=='STOP')return;
 const journal={format,before,observed,macro,insertLine,merge,recordingSource,actions:[]};
 let remaining=24000;
 for(const [i,entry] of actions.entries()){
  if(!fields(entry,['event','line','text']))return;
  const {event,line,text}=entry;
  if(!recEvents.includes(event)||typeof text!=='string'||text.length>remaining)return;
  if(line!==null&&(!Number.isInteger(line)||line<1||line>24001))return;
  if(i>0&&i<actions.length-1&&['START','STOP','AGAIN','RESUME','CANCEL','PREVIEW','STEP','COMMIT','DISCARD'].includes(event))return;
  const edit=['ADD','AMEND','TITLE','PARAMS','PRINT'].includes(event);
  if(!edit&&text)return;
  if(!edit&&event!=='REMOVE'&&line!==null)return;
  if((event==='AMEND'||event==='REMOVE')&&line===null)return;
  remaining-=text.length;
  journal.actions.push({event,line,text});
 }
 // The comparison sheet adds a code page and passes indented UTF-8 JSON.
 const packet=JSON.stringify({...journal,encoding:'cp1251'},null,2);
 if(new TextEncoder().encode(packet).length<=256000)return journal;
}
function readSession(raw){
 if(!raw)return;
 const ok=s=>typeof s==='string'&&s.length<=8e6;
 const log=Array.isArray(raw.log)?raw.log.slice(-100).filter(a=>Array.isArray(a)&&a.length===4&&recEvents.includes(a[0])&&
  a.slice(1).every(v=>Number.isSafeInteger(v)&&v>=0)).map(a=>a.slice()):[];
 const state={log,nav:readNavigation(raw.nav)};
 const audit=readSessionAudit(raw.actionAudit);
 if(audit)state.actionAudit=audit;
 if(Number.isSafeInteger(raw.trial?.line)&&raw.trial.line>0&&Number.isSafeInteger(raw.trial.index)&&raw.trial.index>=0&&raw.trial.index<=500)
   state.trial={line:raw.trial.line,index:raw.trial.index};
 // Older projects only kept a draft after a failed or cancelled write.
 const source=raw.draft??raw.previewSource??raw.retry;
 if(ok(source?.text)&&ok(source.name)){
  const saved=state.draft={text:source.text,name:source.name};
  const pages=Object.keys(iceCodePages);
  if(pages.includes(source.encoding))saved.encoding=source.encoding;
  if(['auto','utf8',...pages].includes(source.readAs))saved.readAs=source.readAs;
 }
 if(ok(raw.partial))state.partial=raw.partial;
 if(state.partial===undefined&&ok(raw.preview)&&Number.isInteger(raw.cursor)&&raw.cursor>=0&&raw.cursor<=raw.preview.length&&(!raw.cursor||raw.preview[raw.cursor-1]==='\n')){
  state.preview=raw.preview;state.cursor=raw.cursor;
 }
 return state;
}
function recState(){return docs[active].session??={log:[]}}
function recLog(action,before,after,count,detail){
 const s=recState();
 if(recording||['STOP','PREVIEW','STEP','DISCARD','CANCEL'].includes(action))docs[active].macroDirty=true;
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
 // Starting and immediately stopping is a no-op for an existing draft.
 const keepPrevious=!text.trim()&&(state.draft!==undefined||docs[active].macroDraft!==undefined);
 if(!cancel&&!keepPrevious){
  docs[active].macroDraft=text;delete state.draft;delete state.actionAudit;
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
// Both dialogs save actual Win386 bytes, independently of Studio's UTF-8 saves.
function macroPageControl(read=false){
 const t=labText;
 const auto=t('Авто · UTF-8 или CP1251|Auto · UTF-8 or CP1251|自动 · UTF-8 或 CP1251');
 const pages=Object.keys(iceCodePages).map(key=>opt(key,key.toUpperCase())).join('');
 const label=read?t('Чтение|Read as|读取编码'):'Win386';
 return '<label>'+label+' <select id="'+(read?'snippetEncoding':'macroEncoding')+'">'+
  (read?opt('auto',auto)+opt('utf8','UTF-8'):'')+pages+'</select></label>';
}
function macroOutputPage(value){
 return Object.hasOwn(iceCodePages,value)?value:'cp1251';
}
function saveWinArchive(name,text,page){
 download(name,new Blob([iceEncode(text,page)],{type:'application/octet-stream'}));
}
function macroExportError(error){
 if(/^\d+\|[A-Z]+\|/.test(error.message))return errorMessage(error.message);
 if(error.code!=='ENCODING')return error.message;
 return labText('Символ отсутствует в кодировке|Character is unavailable in code page|代码页不包含此字符')+' · '+error.message;
}
function recTools(prepare){
 const s=recState(),t=labText;
 const panel=document.createElement('section');
 panel.id='recPanel';$('fragment').after(panel);
 const button=(id,label)=>'<button id="'+id+'">'+t(label)+'</button>';
 const pending=!recording&&s.partial!==undefined;
 const preview=s.preview!==undefined;
 if(preview||recording||pending){
  $('fragment').readOnly=$('snippetName').readOnly=true;
  for(const id of ['rangeMacro','fromLine','toLine','loadSnippet','snippetFile','snippetEncoding'])$(id).disabled=true;
 }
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
 if(recording||pending){
  panel.insertAdjacentHTML('afterbegin','<p id="recReadOnly">'+
    t('Завершите запись, чтобы изменить команды.|Stop recording to edit the captured commands.|停止录制后可编辑已记录的命令。')+'</p>');
  $('fragment').setAttribute('aria-describedby','recReadOnly');
 }
 const show=()=>{
  showRecordingLog(s);
  if(s.preview!==undefined){
   $('recProgress').textContent=s.cursor+' / '+s.preview.length+'\n'+s.preview.slice(Math.max(0,s.cursor-2000),s.cursor);
   $('recStep').disabled=s.cursor===s.preview.length;
   $('recCommit').disabled=!s.cursor;
  }
 };
 if($('recAudit'))$('recAudit').onclick=()=>openIceRecordingAudit({...s.actionAudit,encoding:$('macroEncoding').value});
 if(pending)$('recResume').onclick=()=>recStart(true);
 if($('recCancel'))$('recCancel').onclick=()=>{recStop(true);macroDialog()};
 if($('recEnd'))$('recEnd').onclick=()=>{recStop();show()};
 if($('recPreview'))$('recPreview').onclick=()=>{
  const prepared=prepare();
  if(!prepared)return;
  s.draft=prepared.source;
  s.preview=prepared.ice;s.cursor=0;recLog('PREVIEW',0,0,s.preview.length);macroDialog();
 };
 if(preview){
  for(const id of ['insertMacro','linkMacro','macroEncoding'])$(id).disabled=true;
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
