'use strict';

iceAuditLab({
 name:'icePrintAudit',title:'Очередь печати и настройки страницы|Print queue and page settings|打印队列和页面设置',
 hint:'Сравните старую обрезку строк и современный перенос. Пустой диапазон сохраняет настройки и не отправляет страницы на печать.|Compare legacy clipping and modern wrapping. An empty range keeps settings without generating any sheets.|比较旧版截断与现代换行。空范围保留设置，不生成页面。',
 example:/*ICE_PRINT_AUDIT_EXAMPLE*/'',fileLimit:icePrintReportLimit,
 run:compareIcePrint,
 view(r){
  const t=labText;
  return '<p id="icePrintSummary" data-pages="'+r.legacySheets.length+'">'+
   t('Листов в очереди|Sheets in queue|队列页数')+' '+r.legacySheets.length+' · '+r.layout.width+' × '+r.layout.height+' mm</p>'+
   iceAuditTable('icePrintMatrix',['Режим|Mode|模式','Листы|Sheets|页','Строки|Rows|行','Обрезано|Clipped|截断'],
   [['Win386',r.legacy.pages,r.legacy.rows,r.legacy.clipped],[t('Современный|Modern|现代'),r.modern.pages,r.modern.rows,r.modern.clipped]])+
   (r.deviceResult?iceAuditTable('iceWinDevice',['Принтер Win386|Win386 printer|Win386 打印机',
    'Драйвер|Driver|驱动程序','Порт|Port|端口','Контекст|Device context|设备上下文'],
    [[r.deviceResult.printer,r.deviceResult.driver,r.deviceResult.port,
      r.deviceResult.createDC?t('Создан|Created|已创建'):'No Device Context']]):'')+
   '<label>'+t('Режим PDF|PDF mode|PDF 模式')+' <select id="icePrintMode"><option value="legacy">Win386</option>'+
   '<option value="modern">'+t('Современный|Modern|现代')+'</option></select></label>'+
   '<button id="saveIcePrintPDF" '+(r.legacySheets.length?'':'disabled')+'>'+t('Сохранить PDF|Save PDF|保存 PDF')+'</button>'+
   '<button id="saveIcePrintTrace">'+t('Трасса Win386|Win386 trace|Win386 轨迹')+' ↓</button><span id="icePrintStatus" role="status"></span>'+
   '<details><summary>'+t('Первый лист в очереди|First queued sheet|第一个排队的页面')+'</summary><pre>'+
   esc(r.legacySheets[0]??'')+'</pre></details>';
 },
 mount(r){
  $('icePrintMode').oninput=event=>event.stopPropagation();
  $('saveIcePrintTrace').onclick=()=>download('win386-print-trace.json',JSON.stringify(r,null,2),'application/json');
  $('saveIcePrintPDF').onclick=async()=>{
   const button=$('saveIcePrintPDF'),note=$('icePrintStatus'),layout=r.layout;
   const pages=$('icePrintMode').value==='legacy'?r.legacySheets:r.modernSheets;
   if(!pages.length)return;
   if(!window.studioDesktop?.saveIcePrintPdf){
    printSheet(winPageMarkup(layout,pages).join(''),true,r.conditions.settings);
    return;
   }
   button.disabled=true;note.textContent='';
   try{
    const reply=await window.studioDesktop.saveIcePrintPdf({
     width:layout.width,height:layout.height,margin:layout.margin,step:layout.step,font:layout.font,inset:layout.inset,pages});
    if(reply.saved)note.textContent=labText('PDF сохранён|PDF saved|PDF 已保存');
   }catch(error){note.textContent=error.message}
   finally{button.disabled=false}
  };
 }
});
