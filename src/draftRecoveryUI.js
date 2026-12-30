'use strict';

strings.drafts='Восстановление черновика|Draft recovery|恢复草稿';

function draftRecoveryDialog(){
 const t=labText;
 let records=[],reason='',request=0,locked=false;
 try{
  saveDraft();
  const {copies,damaged}=draftCopies(classroomStore);
  records=copies.map(({record})=>record);
  const labels=damaged?
   'Часть записей недоступна. Ниже показаны целые копии.|Some records are unavailable. Intact copies are shown below.|部分记录不可用。下方显示完整副本。':
   records[0]?.savedAt===null?
    'Найдена копия из предыдущей версии Studio.|Found a copy from an earlier version of Studio.|找到旧版 Studio 的副本。':
    'Найдены локальные копии автосохранения.|Found local autosave copies.|找到本地自动保存副本。';
  reason=records.length?t(labels):t('Целых локальных копий нет.|No intact local copies.|没有完整的本地副本。');
 }catch{reason=t('Хранилище недоступно.|Local storage is unavailable.|本地存储不可用。')}
 dialog(tr('drafts'),'<div id="draftPanel"><p id="draftReason" role="status"></p>'+
  '<label>'+t('Открыть архив восстановления|Open recovery archive|打开恢复存档')+
  ' <input id="draftImport" type="file" accept=".json"></label><div id="draftCopies"></div>'+
  '<p id="draftPreview"></p><div class="actions"><button id="draftDownload">draft-recovery.json ↓</button>'+
  '<button class="primary" id="draftRestore">'+tr('recover')+'</button></div></div>');
 const panel=$('draftPanel'),status=$('draftReason'),list=$('draftCopies'),preview=$('draftPreview');
 const restore=$('draftRestore'),save=$('draftDownload'),input=$('draftImport');
 let selected=0;
 function showPreview(){
  const p=records[selected]?.project;
  preview.textContent=p?
   p.routes[p.active].name+' · '+t('Маршрутов|Routes|流程数')+' '+p.routes.length+' · '+
    t('Результаты будут рассчитаны заново.|Results will be recalculated.|结果将重新计算。'):'';
  restore.disabled=locked||!p;save.disabled=locked||!p;
 }
 function show(){
  list.replaceChildren();status.textContent=reason;
  records.forEach((record,i)=>{
   const label=document.createElement('label'),radio=document.createElement('input');
   label.className='branchName';
   radio.type='radio';radio.name='draftCopy';radio.value=String(i);radio.checked=i===selected;
   const timestamp=record.savedAt?new Date(record.savedAt).toLocaleString(['ru','en','zh'][lang]):'—';
   const position=i===0?t('Последняя доступная|Latest available|最新可用'):t('Предыдущая|Previous|上一份');
   label.append(radio,' '+position+' · '+t('Поколение|Generation|代次')+' '+record.generation+' · '+record.project.name+' · '+timestamp);
   radio.onchange=()=>{selected=i;showPreview()};list.append(label);
  });
  showPreview();
 }
 input.onchange=async()=>{
  const file=input.files[0],ticket=++request;
  if(!file)return;
  input.value='';records=[];selected=0;locked=true;
  reason=t('Чтение архива…|Reading archive…|正在读取存档…');show();
  try{
   if(file.size>3*draftArchiveLimit)throw Error('size');
   const archive=readDraftArchive((await file.text()).replace(/^\uFEFF/,''));
   if(!panel.isConnected||request!==ticket)return;
   records=archive.records;
   reason=t('Копии из архива. Проверьте проект и поколение.|Archive copies. Check the project and generation.|存档副本。请确认项目和代次。');
  }catch(e){
   if(!panel.isConnected||request!==ticket)return;
   reason=t('Не удалось прочитать архив|Could not read the archive|无法读取存档')+' · '+e.message;
  }
  locked=false;show();
 };
 save.onclick=()=>download('draft-recovery.json',JSON.stringify({format:draftArchiveFormat,records})+'\n','application/json');
 restore.onclick=()=>{
  try{
   if(hydrate(JSON.stringify(records[selected].project))){
    clearTimeout(draftTimer);draftPending=false;recovery=null;renderTabs();
   }
  }catch{status.textContent=tr('projectError')}
 };
 show();
}
