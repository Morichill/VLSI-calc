'use strict';

researchLab({
 name:'temperatureIV',title:'Температурные серии I–V|Temperature I–V series|变温 I–V 序列',
 hint:'Прямой и обратный проходы на общей сетке. Погрешность показана как верхняя граница.|Forward and reverse sweeps on a common grid. Error is shown as an upper bound.|在共同电压网格上比较正反扫描，误差以界限表示。',
 fields:[['spec','Серии, прогрев и прибор · JSON|Series, warmup and instrument · JSON|序列、预热与仪器 · JSON',/*TEMPERATURE_IV_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return solveTemperatureIV(spec)},
 view(r){
  const t=labText,voltage=t('Напряжение|Voltage|电压')+' · V';
  const forward=t('Прямой|Forward|正向'),reverse=t('Обратный|Reverse|反向');
  const reason=code=>code.split('+').map(key=>key==='warmup'?
   t('Прогрев|Warmup|预热'):t('Диапазон напряжения|Voltage range|电压范围')).join(' + ');
  const plots=r.summary.map(s=>{
   const rows=r.rows.filter(row=>row.seriesId===s.id).map(row=>({...row,excluded:row.eligible?null:row.hysteresisA}));
   const status=!s.points?t('Проходы не перекрываются.|Sweeps have no common voltage range.|扫描电压范围无交集。'):
    !s.eligible?t('Нет точек для подгонки.|No points eligible for fitting.|没有可用于拟合的点。'):'';
   return '<section><h3>'+esc(s.id)+' · '+s.ambientK+' K</h3>'+labMetrics({
    [t('Точек для подгонки|Fit points|拟合点')]:s.eligible+' / '+s.points,
    [t('Макс. модуль гистерезиса|Peak absolute hysteresis|最大迟滞幅值')+' · A']:s.peakHysteresisA
   })+(status?'<p role="status">'+status+'</p>':'')+(rows.length>1?
    labPlot(rows,'voltageV',[['forwardA',forward],['reverseA',reverse]],voltage,'A')+
    labPlot(rows,'voltageV',[['hysteresisA','ΔI'],['excluded',t('Исключено|Excluded|已排除'),'points']],voltage,'ΔI · A'):'')+
   (s.intervals.length?rsTable(s.intervals.map(v=>({
    [t('От|From|起点')+' · V']:v.startV,[t('До|To|终点')+' · V']:v.endV,[t('Причина|Reason|原因')]:reason(v.reason)
   })),s.intervals.length):'')+'</section>';
  });
  return '<div id="temperatureIVSummary">'+plots.join('')+'</div>';
 }
});
