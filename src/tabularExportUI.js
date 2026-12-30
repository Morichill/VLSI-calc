'use strict';

function tabularExportControls({total,chunkRows=512,preferred='csv'}){
 const t=labText;
 return '<div id="tabularExportStatus" role="status" data-state="ready" data-rows="0" data-total="'+total+'">'+
  t('Готово к записи|Ready to write|准备写入')+' · '+total+'</div><div class="measureTools"><label>'+
  t('Формат|Format|格式')+' <select id="tabularExportFormat">'+['csv','tsv'].map(value=>
   '<option value="'+value+'"'+(preferred===value?' selected':'')+'>'+value.toUpperCase()+'</option>').join('')+
  '</select></label><label>'+t('Строк в порции|Rows per chunk|每批行数')+
  ' <input id="tabularExportChunk" type="number" min="16" max="2048" step="1" value="'+chunkRows+
  '"></label><button id="tabularExportSave">'+t('Сохранить|Save|保存')+' ↓</button><button id="tabularExportCancel" disabled>'+
  t('Отменить|Cancel|取消')+'</button></div>';
}

function mountTabularExport({stem,header,rows,total}){
 const status=$('tabularExportStatus'),save=$('tabularExportSave'),stop=$('tabularExportCancel');
 const format=$('tabularExportFormat'),chunk=$('tabularExportChunk');
 const t=labText;
 // These inputs change only the writer, not the table that is being exported.
 for(const el of [format,chunk])el.oninput=e=>e.stopPropagation();
 let job;
 function show(state,text,reportedRows=0){
  status.dataset.state=state;status.dataset.rows=reportedRows;
  status.textContent=text;
 }
 save.onclick=async()=>{
  if(job||!chunk.reportValidity())return;
  const controller=job=new AbortController();
  const mode=format.value,chunkRows=chunk.valueAsNumber;
  const name=stem.replace(/[\x00-\x1f<>:"/\\|?*]/g,'-').slice(0,148)+'.'+mode;
  const finish=dialogLifetime(status,()=>controller.abort());
  save.disabled=format.disabled=chunk.disabled=true;stop.disabled=false;
  show('saving',t('Запись…|Writing…|正在写入…'));
  let lastPaint=0;
  try{
   const result=await writeTabularRows({
    header,rows:rows(),format:mode,chunkRows,name,signal:controller.signal,desktop:window.studioDesktop,
    progress:({rows,bytes})=>{
     const now=performance.now();
     if(status.isConnected&&(rows===total||now-lastPaint>=80)){
      show('saving',rows+'/'+total+' · '+bytes+' B',rows);lastPaint=now;
     }
    }
   });
   if(!status.isConnected)return;
   if(result.cancelled)show('cancelled',t('Запись отменена|Export cancelled|导出已取消'));
   else{
    if(result.blob)download(name,result.blob,result.blob.type);
    show('saved',t('Записано|Saved|已写入')+' · '+result.rows+' · '+result.bytes+' B',result.rows);
   }
  }catch(error){
   if(!status.isConnected)return;
   if(controller.signal.aborted)show('cancelled',t('Запись отменена|Export cancelled|导出已取消'));
   else show('failed',t('Ошибка записи|Export failed|导出失败')+' · '+error.message);
  }finally{
   finish();job=null;
   save.disabled=format.disabled=chunk.disabled=false;stop.disabled=true;
  }
 };
 stop.onclick=()=>job?.abort();
}

function showProfileStream(stem,plots){
 const source=profileTable(plots);
 const options={stem,...source};
 dialog(labText('Потоковый экспорт профилей|Stream profile export|流式导出剖面'),tabularExportControls(options));
 mountTabularExport(options);
}

courseLab({
 name:'tabularExport',title:'Экспорт больших данных|Large data export|大型数据导出',
 hint:'Выберите CSV или TSV и размер порции. Экспорт профилей текущего маршрута доступен из меню выгрузки.|Choose CSV or TSV and the chunk size. The export menu can stream profiles from the current route.|选择 CSV 或 TSV 以及批大小。导出菜单可流式保存当前流程的剖面。',
 fields:[['spec','Параметры экспорта · JSON|Export settings · JSON|导出设置 · JSON',/*TABULAR_EXPORT_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return {conditions:readTabularExport(spec),input:undefined}},
 view(r){
  const {measurement,writing}=r.conditions;
  return tabularExportControls({total:measurement.points,chunkRows:writing.chunkRows,preferred:writing.format});
 },
 mount(r){
  mountTabularExport({stem:'diffusion-profile',header:['depth_um','concentration_cm-3'],
   rows:()=>exampleProfileRows(r.conditions),total:r.conditions.measurement.points});
 }
});
