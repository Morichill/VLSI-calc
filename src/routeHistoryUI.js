'use strict';

function importRouteHistory(raw){
 const parsed=readRouteHistory(raw),historyList=parsed.states;
 const importedFiles=validFS(parsed.files);
 addRoutes([{name:parsed.name,source:historyList[parsed.pointer],historyList,pointer:parsed.pointer,
  historySizes:historyList.map(routeHistoryBytes),historyBudget:parsed.budget,historyFolded:parsed.folded,
  historyRedoDiscarded:parsed.redoDiscarded,files:importedFiles,changed:true}]);
 $('dialog').close();
}

function showRouteHistory(){
 commitFields();
 const t=labText,doc=docs[active],folded=doc.historyFolded??0,redoDropped=doc.historyRedoDiscarded??0;
 const budget=doc.historyBudget??routeHistoryDefaultBudget;
 const bytes=historySizes.reduce((a,b)=>a+b,0);
 const choices=historyList.map((_,i)=>opt(i,tr('revisionNo')+' '+(folded+i+1)+
  (i===pointer?' · '+t('текущая|current|当前'):'')+
  (i===0&&folded?' · '+t('контрольная точка|checkpoint|检查点'):''))).join('');
 dialog(tr('revision'),'<div id="routeHistorySummary" data-states="'+historyList.length+
  '" data-folded="'+folded+'" data-pointer="'+pointer+'" data-redo-discarded="'+redoDropped+'">'+
  labMetrics({[t('Отмена|Undo available|可撤销')]:pointer,
   [t('Повтор|Redo available|可重做')]:historyList.length-pointer-1,
   [t('Свёрнуто|Folded|已压缩')]:folded,[t('Удалено повторов|Redo entries removed|已移除重做条目')]:redoDropped,
   [t('История · B|History · B|历史 · B')]:bytes})+
  (historyList.length===1&&bytes>budget.bytes?'<p>'+t('Текущий маршрут превышает лимит журнала.|The current route exceeds the history budget.|当前流程超过历史限额。')+'</p>':'')+
  '</div><div class="measureTools"><label>'+t('Лимит состояний|State limit|状态上限')+
  ' <input id="routeHistoryStates" type="number" step="1" min="2" max="100" value="'+budget.states+'"></label><label>'+
  t('Лимит объёма · B|Size limit · B|大小上限 · B')+
  ' <input id="routeHistoryBytes" type="number" step="1" min="128" max="16777216" value="'+budget.bytes+'"></label>'+
  '<button id="routeHistoryApply">'+t('Применить лимиты|Apply limits|应用限额')+'</button></div>'+
  '<div class="measureTools"><label>'+t('Сравнить с состоянием|Compare with state|比较状态')+
  ' <select id="revFrom">'+choices+'</select></label><button id="routeHistoryExport">'+
  t('Пакет истории · JSON|History package · JSON|历史包 · JSON')+
  ' ↓</button><label>'+t('Открыть в новой вкладке|Open in new tab|在新标签页打开')+
  ' <input id="routeHistoryOpen" type="file" accept=".json"></label><button id="routeHistoryDemo">'+
  t('Открыть пример|Open example|打开示例')+'</button></div><p id="routeHistoryError" role="alert"></p><div id="routeDiff"></div>');
 const error=$('routeHistoryError');
 const preset=$('revFrom');
 preset.value=Math.max(0,pointer-1);
 preset.onchange=()=>$('routeDiff').innerHTML=compareText(historyList[+preset.value],$('editor').value);
 preset.onchange();
 $('routeHistoryApply').onclick=()=>{
  try{
   doc.historyBudget=routeHistoryBudget({states:$('routeHistoryStates').valueAsNumber,bytes:$('routeHistoryBytes').valueAsNumber});
   reduceEditorHistory();changed=true;renderTabs();scheduleDraft();showRouteHistory();
  }catch(e){error.textContent=e.message}
 };
 $('routeHistoryExport').onclick=()=>{
  const saved={format:routeHistoryFormat,name:fileName,budget,folded,redoDiscarded:redoDropped,states:historyList,pointer,files};
  try{
   const text=JSON.stringify(saved);
   readRouteHistory(text);
   download('route-history.json',text,'application/json');
  }catch(e){error.textContent=e.message}
 };
 const picker=$('routeHistoryOpen');
 picker.onchange=async()=>{
  const file=picker.files[0];if(!file)return;
  error.textContent='';
  try{
   if(file.size>routeHistoryLimit)throw new RangeError('size');
   const raw=await file.text();
   if(picker.isConnected&&picker.files[0]===file)importRouteHistory(raw);
  }catch(e){if(picker.isConnected&&picker.files[0]===file)error.textContent=e.message}
 };
 $('routeHistoryDemo').onclick=()=>{
  try{importRouteHistory(/*ROUTE_HISTORY_EXAMPLE*/'')}
  catch(e){error.textContent=e.message}
 };
}
