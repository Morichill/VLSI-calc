'use strict';
function runtimeTitle(){
 return labText('Производительность|Performance|性能');
}

async function showRuntime(){
 const host=window.studioDesktop,t=labText;
 const auto=t('Автоматически|Automatic|自动');
 const full=t('Обычный|Full|标准');
 const compact=t('Экономный|Compact|精简');
 const software=t('Программная|Software|软件渲染');
 const save=t('Сохранить|Save settings|保存设置');
 const measure=t('Измерить за 5 с|Measure for 5 s|测量 5 秒');
 const metric=(id,label)=>'<div><dt>'+label+'</dt><dd id="'+id+'">—</dd></div>';
 const markup=
  '<section><h3>'+t('Сейчас|Current session|当前会话')+'</h3>'+
  '<dl id="runtimeStats">'+
    metric('runningMode',t('Режим|Mode|模式'))+
    metric('runningGraphics',t('Графика|Graphics|图形'))+
    metric('runningMemory',t('Рабочий набор|Working set|工作集'))+
    metric('runningPrivate',t('Частная память|Private memory|专用内存'))+
    metric('runningCpu',t('ЦП · % одного ядра|CPU · % of one core|CPU · 单核百分比'))+
    metric('runningGpu',t('Из них на графику|Of which graphics|其中图形进程'))+
  '</dl><button id="sampleRuntime">'+measure+'</button>'+
  '<p id="measurementNote" role="status"></p></section>'+
  '<section><h3>'+t('При следующем запуске|Next launch|下次启动')+'</h3>'+
  '<label for="runtimeMode">'+t('Режим приложения|Application mode|应用模式')+'</label>'+
  '<select id="runtimeMode">'+opt('auto',auto)+opt('compact',compact)+opt('full',full)+'</select>'+
  '<p id="modeHint"></p>'+
  '<label for="runtimeGraphics">'+t('Графика|Graphics|图形')+'</label>'+
  '<select id="runtimeGraphics">'+opt('auto',auto)+opt('software',software)+'</select>'+
  '<p id="graphicsHint"></p>'+
  '<div class="runtimeActions"><button id="resetRuntime">'+t('По умолчанию|Defaults|恢复默认')+'</button>'+
  '<button class="primary" id="saveRuntime">'+save+'</button></div>'+
  '<p role="status" id="runtimeNote"></p></section>';
 dialog(runtimeTitle(),'<div id="runtimePanel" aria-busy="true">'+t('Загрузка…|Loading…|加载中…')+'</div>');
 const panel=$('runtimePanel');
 const current=()=>panel.isConnected&&$('dialog').open;
 let state;
 try{state=await host.runtimeSettings()}
 catch{
  if(current()){
   panel.removeAttribute('aria-busy');
   panel.textContent=t('Не удалось прочитать параметры.|Could not read settings.|无法读取设置。');
  }
  return;
 }
 if(!current())return;
 panel.removeAttribute('aria-busy');
 panel.innerHTML=markup;
 const mode=$('runtimeMode'),graphics=$('runtimeGraphics'),note=$('runtimeNote');
 const apply=$('saveRuntime'),reset=$('resetRuntime'),sample=$('sampleRuntime'),status=$('measurementNote');
 const intro=t('Снимок процессов Studio. Для проверки простоя не меняйте проект во время замера.|Studio processes only. Leave the project idle during the measurement to check idle usage.|仅限 Studio 进程。测量空闲负载时请勿操作项目。');
 const mib=t(' МиБ| MiB| MiB');
 const memory=value=>value===null?'—':value+mib;
 const percent=value=>value===undefined?'—':value.toLocaleString(['ru','en','zh'][lang],{maximumFractionDigits:2})+'%';
 function stats(data){
  $('runningMemory').textContent=memory(data.workingMiB);
  $('runningPrivate').textContent=memory(data.privateMiB);
  $('runningCpu').textContent=percent(data.percent);
  $('runningGpu').textContent=percent(data.gpuPercent);
 }
 function selected(){return {mode:mode.value,graphics:graphics.value}}
 function differs(a,b){return a.mode!==b.mode||a.graphics!==b.graphics}
 function edit(){
  const dirty=differs(selected(),state.saved);
  apply.disabled=!dirty&&!state.invalid;
  reset.disabled=mode.value==='auto'&&graphics.value==='auto';
  $('modeHint').textContent={
   auto:t('Экономный режим при ОЗУ до 4,5 ГиБ или не более двух логических процессорах.|Compact at up to 4.5 GiB RAM or two logical CPUs.|内存不超过 4.5 GiB 或逻辑处理器不超过两个时使用精简模式。'),
   compact:t('Ограничивает кэш и число одновременных операций.|Limits cache size and concurrent operations.|限制缓存大小和并发操作数。'),
   full:t('Использует обычные лимиты кэша и параллельной загрузки.|Uses standard cache and parallel loading limits.|使用标准缓存和并行加载限制。')
  }[mode.value];
  $('graphicsHint').textContent=graphics.value==='auto'?
   t('Использует аппаратное ускорение, если оно доступно.|Uses hardware acceleration when available.|优先使用可用的硬件加速。'):
   t('Для проблемных драйверов. WebGL может быть недоступен, нагрузка на ЦП может вырасти.|For driver issues. WebGL may be unavailable and CPU usage may increase.|适用于驱动异常。WebGL 可能不可用，CPU 负载可能增加。');
  let message='';
  if(dirty)message=t('Изменения не сохранены.|Unsaved settings.|设置尚未保存。');
  else if(state.invalid)message=t('Настройки повреждены. Сохраните их заново.|Invalid settings. Save again to repair.|设置已损坏，请重新保存。');
  else if(differs(state.saved,state.initial))message=t('Сохранено. Закройте Studio и запустите снова.|Saved. Close and reopen Studio to apply.|已保存。请关闭并重新打开 Studio。');
  if(state.active.forcedMode||state.active.forcedSoftware){
   message+=' '+t('Параметры командной строки имеют приоритет.|Command-line flags take priority.|命令行参数优先。');
  }
  note.textContent=message.trim();
 }
 $('runningMode').textContent=state.active.compact?compact:full;
 $('runningGraphics').textContent=state.accelerated?t('Аппаратная|Hardware|硬件加速'):software;
 mode.value=state.saved.mode;
 graphics.value=state.saved.graphics;
 mode.onchange=graphics.onchange=edit;
 reset.onclick=()=>{mode.value=graphics.value='auto';edit();mode.focus()};
 apply.onclick=async()=>{
  const choice=selected();
  for(const control of [mode,graphics,apply,reset])control.disabled=true;
  let result;
  try{result=await host.saveRuntimeSettings(choice)}catch{}
  if(!current())return;
  if(result)state=result;
  mode.disabled=graphics.disabled=false;
  edit();
  if(!result)note.textContent=t('Ошибка записи. Выбранные значения оставлены в форме.|Could not save. Your selections are still here.|保存失败，所选值仍保留在表单中。');
  else if(!note.textContent)note.textContent=t('Сохранено.|Saved.|已保存。');
 };
 sample.onclick=async()=>{
  sample.disabled=true;
  $('runningCpu').textContent=$('runningGpu').textContent='—';
  status.textContent=t('Идёт измерение…|Measuring…|正在测量…');
  try{
   const data=await host.measureUsage();
   if(!current())return;
   stats(data);
   if(data.interrupted){
    status.textContent=t('Интервал измерения нарушен. Показана только память. Повторите замер.|Timing was interrupted. Only memory is shown. Measure again.|测量时间异常，仅显示内存。请重新测量。');
    return;
   }
   status.textContent=data.percent===undefined?
    t('Состав процессов изменился. Повторите замер.|Processes changed. Measure again.|进程发生变化，请重新测量。'):
    t('Средняя загрузка ЦП за 5 с. Память на конец замера.|Average CPU over 5 s. Memory at the end of the sample.|5 秒内的平均 CPU 负载和测量结束时的内存。');
  }catch{if(current())status.textContent=t('Ошибка измерения.|Measurement failed.|测量失败。')}
  finally{sample.disabled=false}
 };
 status.textContent=intro;
 stats(state.usage);
 edit();
}
