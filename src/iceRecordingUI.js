'use strict';

iceAuditLab({
 name:'iceRecording',title:'Журнал записи действий ICECREM|ICECREM action recording journal|ICECREM 操作记录日志',
 hint:'Сравните маршрут после записи с результатом вставки макроса. Журнал хранит действия и места изменений.|Compare the edited route with the route after macro insertion. The journal keeps the actions and their positions.|比较编辑后的流程与插入宏后的流程。日志记录操作及其位置。',
 example:/*ICE_RECORDING_EXAMPLE*/'',fileLimit:256000,
 run:compareIceRecording,
 view(r){
  const t=labText;
  return '<p id="iceRecordingSummary" data-matches="'+r.matches+'">'+
   (r.matches?t('Рецепты совпадают|Recipes match|配方匹配'):r.firstDifference?
    t('Первый изменившийся шаг|First differing step|首个差异步骤')+' '+r.firstDifference.step:
    esc(r.diagnostic))+'</p>'+iceAuditTable('iceRecordingActions',['Действие|Action|操作','Строка|Line|行',
    'Записанный текст|Recorded text|记录文本'],r.conditions.actions.map(e=>[e.event,e.line,e.text]))+
   (r.firstDifference?'<pre>'+esc(JSON.stringify(r.firstDifference,null,2))+'</pre>':'')+
   (r.diagnostic&&(r.matches||r.firstDifference)?'<p role="alert">'+esc(r.diagnostic)+'</p>':'')+
   '<button id="saveIceRecordingMacro" '+(r.legacyMacro?'':'disabled')+'>'+
   t('Сохранить макрос Win386|Save Win386 macro|保存 Win386 宏')+' · '+(r.conditions.encoding||'ascii').toUpperCase()+' ↓</button>';
 },
 mount(r){
  $('saveIceRecordingMacro').onclick=()=>{
   if(r.conditions.encoding)saveWinArchive('recorded.mac',r.legacyMacro,r.conditions.encoding);
   else download('recorded.mac',r.legacyMacro);
  };
 }
});

function openIceRecordingAudit(packet){
 labSheet(courseSheets.iceRecordingLab);
 $('iceRecording_spec').value=JSON.stringify(packet,null,2);
 $('sheetRun').click();
}
