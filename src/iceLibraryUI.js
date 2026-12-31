'use strict';

iceAuditLab({
 name:'iceLibrary',title:'Перенос пользовательской библиотеки|User library migration|迁移用户库',
 hint:'Проверьте конфликты путей и ссылки на файлы. После выбора в choices сохраните план и операции отката.|Review path conflicts and file references. Choose actions in choices and save the migration and rollback plans.|检查路径冲突与文件引用。在 choices 中选择操作，然后保存迁移及回滚计划。',
 example:/*ICE_LIBRARY_EXAMPLE*/'',fileLimit:iceLibraryLimit,asyncRun:true,
 run:planIceLibrary,
 view(r){
  const t=labText;
  return '<p id="iceLibrarySummary" data-conflicts="'+r.conflicts.length+'" data-ready="'+r.ready+'" data-links="'+r.links.length+'">'+
   (r.ready?t('План готов|Plan ready|计划已就绪'):t('Проверьте конфликтующие и недостающие файлы|Review conflicts and missing files|请检查冲突和缺失文件'))+'</p>'+
   iceAuditTable('iceLibraryTransfers',['Исходный файл|Source file|源文件','Назначение|Destination|目标',
    'Действие|Action|操作'],r.transfers.map(x=>[x.source,x.destination,x.action]))+
   iceAuditTable('iceLibraryLinks',['Рецепт|Recipe|配方','Ссылка|Reference|引用','Строка|Line|行','Причина|Reason|原因'],
   r.links.map(x=>[x.recipe,x.reference,x.line,x.reason]))+
   (r.conflicts.length?'<div class="measureTools"><label>'+t('Конфликт|Conflict|冲突')+' <select id="iceLibraryConflict">'+
    r.conflicts.map((item,i)=>opt(i,item.source)).join('')+'</select></label><label>'+
    t('Действие|Action|操作')+' <select id="iceLibraryConflictAction">'+
    [['skip','Оставить установленный|Keep installed file|保留现有文件'],
     ['keep-both','Сохранить оба|Keep both|保留两份'],['replace','Заменить по плану|Plan replacement|计划替换']]
    .map(([value,label])=>opt(value,t(label))).join('')+'</select></label><label>'+
    t('Новое имя|New path|新路径')+' <input id="iceLibraryRename" maxlength="180"></label>'+
    '<button id="applyIceLibraryChoice">'+t('Применить к плану|Apply to plan|应用到计划')+'</button></div>':'')+
   '<button id="saveIceLibraryManifest">'+t('Сохранить манифест переноса|Save migration manifest|保存迁移清单')+' ↓</button>';
 },
 mount(r){
  $('saveIceLibraryManifest').onclick=()=>download('vlsi-library-migration.json',JSON.stringify(r,null,2),'application/json');
  if(!$('iceLibraryConflict'))return;
  const form=$('iceLibraryConflict'),action=$('iceLibraryConflictAction'),rename=$('iceLibraryRename');
  form.closest('.measureTools').oninput=event=>event.stopPropagation();
  const current=()=>r.conflicts[Number(form.value)].source.toLowerCase();
  const update=()=>{rename.disabled=action.value!=='keep-both'};
  form.onchange=()=>{
   const value=r.conditions.choices[current()];
   action.value=value?.action??'skip';rename.value=value?.rename??'';update();
  };
  action.onchange=update;form.onchange();
  $('applyIceLibraryChoice').onclick=()=>{
   const choice={action:action.value,...(rename.disabled?{}:{rename:rename.value})};
   const packet={...r.conditions,choices:{...r.conditions.choices,[current()]:choice}};
   $('iceLibrary_spec').value=JSON.stringify(packet,null,2);$('sheetRun').click();
  };
 }
});
