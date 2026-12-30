'use strict';

courseLab({
 name:'deferredLabs',title:'Ленивое открытие тяжёлых лабораторий|Deferred lab loading|实验室延迟加载',
 hint:'Проверьте загрузку встроенных данных при первом обращении, общий запрос и ограничение кэша. Замер кучи доступен, если его предоставляет браузер.|Inspect first activation of embedded data, shared requests and cache limits. Heap readings are shown when the browser provides them.|检查嵌入数据的首次加载、共享请求和缓存限额。浏览器支持时显示堆内存。',
 fields:[['spec','План загрузки · JSON|Loading plan · JSON|加载计划 · JSON',/*DEFERRED_LABS_EXAMPLE*/'']],
 file:'spec',manual:true,
 setup({invalidate}){
  const stop=document.createElement('button');
  stop.id='deferredLabsCancel';stop.textContent=labText('Отменить|Cancel|取消');
  const status=document.createElement('span');
  status.id='deferredLabsStatus';status.setAttribute('role','status');
  $('sheetRun').after(stop,status);
  stop.onclick=()=>{invalidate();status.textContent=labText('Загрузка отменена|Loading cancelled|加载已取消')};
 },
 async run({spec},signal){
  signal.throwIfAborted();
  const status=$('deferredLabsStatus');
  status.textContent='';
  const {conditions,rows}=readDeferredLabs(spec);
  status.textContent=labText('Первое обращение…|First activation…|首次加载…');
  if(rows)return {format:deferredLabReport,conditions,rows,input:undefined};
  const store=deferredAssetStore({read:readDeferredAsset,keep:conditions.keep});
  await Promise.all(conditions.requests.map(id=>store.load(id,signal).then(()=>undefined)));
  return {format:deferredLabReport,conditions,rows:store.rows(),input:undefined};
 },
 view(r){
  const t=labText,labels={startup:t('Старт|Startup|启动'),load:t('Загружено|Loaded|已加载'),
   shared:t('Общий запрос|Shared request|共享请求'),cache:t('Из кэша|Cache hit|命中缓存'),
   evict:t('Освобождено|Evicted|已释放'),cancel:t('Отмена|Cancelled|已取消')};
  const rows=r.rows.map(({id,phase,atMs,heapBytes,payloadBytes,cachedAssets})=>
   '<tr data-deferred-id="'+id+'" data-phase="'+phase+'">'+
    [id,labels[phase],labNumber(atMs),payloadBytes,heapBytes===null?'—':heapBytes,cachedAssets]
     .map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('');
  const headers=[t('Модуль|Module|模块'),t('Стадия|Stage|阶段'),t('От запуска · ms|Since startup · ms|启动后 · ms'),
   t('Встроенные данные · B|Embedded data · B|嵌入数据 · B'),t('Куча браузера · B|Browser heap · B|浏览器堆 · B'),
   t('Модулей в кэше|Cached modules|缓存模块数')];
  return '<table id="deferredLabsTable"><thead><tr>'+headers.map(v=>'<th scope="col">'+v+'</th>').join('')+
   '</tr></thead><tbody>'+rows+'</tbody></table>';
 },
 mount(){
  $('deferredLabsStatus').textContent=labText('Снимок готов|Snapshot ready|快照已就绪');
 }
});
