'use strict';
// Retain one removed document in this project, without keeping worker results.
let closedRoute=null;
function documentEvent(event){
 if(recording)recLog(event,1,1,recording.join('\n').length);
}
function suspendRoute(){
 const stage=$('stage').value,quantity=$('quantity').value;
 commitFields();
 captureTab();
 Object.assign(docs[active],{stage,quantity});
 if(recording){
  documentEvent('LEAVE');
  docs[active].activeRecording=recording;
 }
}
function closeRoute(){
 if(docs.length<2)return;
 const drop=()=>{
  captureTab();
  documentEvent('CLOSE');
  if(recording)docs[active].activeRecording=recording;
  closedRoute={index:active,doc:docs.splice(active,1)[0]};
  $('dialog').close();
  activate(Math.min(active,docs.length-1),false);
 };
 if(!changed&&!recording&&docs[active].session?.partial===undefined&&docs[active].session?.preview===undefined)return drop();
 const name=$('projectName').value.trim()||projectName;
 const t=labText;
 dialog(tr('closeTab'),'<p>'+esc(fileName)+'</p><p>'+t('Сохранить проект перед закрытием маршрута?|Save the project before closing the route?|关闭流程前保存项目？')+
  '</p><div class="actions">'+btn('closeSave','saveProject',true)+
  '<button id="closeDiscard">'+t('Закрыть без сохранения|Close without saving|不保存并关闭')+'</button>'+
  '<button id="closeCancel">'+t('Отмена|Cancel|取消')+'</button></div><p id="saveHint"></p>');
 $('closeCancel').onclick=()=>{documentEvent('KEEP');$('dialog').close()};
 $('closeDiscard').onclick=drop;
 $('closeSave').onclick=()=>{
  projectName=name;
  const raw=JSON.stringify(projectState());
  download(name+'.vlsi',raw,'application/json');keepVersion(raw);
  // Browsers do not report whether the download actually reached disk.
  $('saveHint').textContent=t('После проверки файла подтвердите закрытие.|Check the downloaded file before confirming.|请先检查下载的文件，再确认关闭。');
  $('closeDiscard').textContent=tr('closeTab');
 };
}
function restoreRoute(){
 if(!closedRoute)return;
 suspendRoute();
 const {doc,index}=closedRoute;
 closedRoute=null;
 docs.splice(index,0,doc);
 $('dialog').close();activate(index,false);
 documentEvent('REOPEN');
}
function documentReport(){
 const {windows,reset,overwrite,empty,backup}=documentReference;
 return '<details id="documentProof"><summary>Win386 · PROCESSWNDPROC / TITLE / GRID</summary><p>'+
 labText('Системные вызовы перехвачены. Состояние сетки приведено в словах памяти до TITLE, после RESTTL и после GRID.|System calls intercepted. Mesh words before TITLE, after RESTTL and after GRID.|系统调用已截获。显示 TITLE 前、RESTTL 后及 GRID 后的网格内存字。')+
 '</p><pre style="white-space:pre-wrap">'+windows.map(w=>'0x'+w.message.toString(16)+' · '+w.activate+' · '+w.clean+' · '+w.answer+' → '+w.events.map(a=>a.join(' ')).join(' / ')).join('\n')+
 '\n\nN · NO · NELEM · OX · XMAX · ELEM[1]\n'+reset.map(r=>r.join(' · ')).join('\n')+
 '\n\nOverwriteFile_ / TestTheFile_ / ProcessFileWrite_\n'+esc(JSON.stringify({overwrite,empty,backup},null,2))+'</pre></details>';
}

function macroBackupName(name){
 const dot=name.indexOf('.');
 return dot<0?name+'.~':name.length-dot<4?name+'~':name.slice(0,-1)+'~';
}
