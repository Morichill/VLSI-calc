'use strict';

courseLab({
 name:'visualSoak',title:'Длительная работа окон визуализации|Visualization window endurance|可视化窗口耐久测试',
 hint:'Откройте настройки или протокол повторного открытия окон. Замеры до открытия, во время работы и после закрытия сохраняются отдельно.|Open settings or a repeated-window report. Readings before opening, while open, and after closing are kept separately.|打开设置或窗口反复运行报告。打开前、运行中及关闭后的测量分别保存。',
 fields:[['spec','Протокол окон · JSON|Window protocol · JSON|窗口记录 · JSON',/*VISUAL_SOAK_EXAMPLE*/'']],
 file:'spec',fileLimit:visualSoakLimit,
 run({spec}){return {...analyzeVisualSoak(spec),input:undefined}},
 view(r){
  const t=labText,{source,cyclePeriodMs,windows,warmupCycles}=r.conditions;
  const names={mesh:t('Сетка 2D/3D|2D/3D mesh|二维/三维网格'),pareto:t('Фронт Парето|Pareto front|帕累托前沿'),
   section:t('Сечение слоёв|Layer section|层截面')};
  const labels=[t('Окно|Window|窗口'),t('Циклы|Cycles|循环'),t('Рост памяти после закрытия|Closed memory growth|关闭后内存增长')+' · MiB',
   t('Рост DOM|DOM growth|DOM 增长'),t('Пик при открытии|Open peak|打开时峰值')+' · MiB',
   t('Рабочие потоки остались|Workers retained|未释放工作线程'),t('Порог|Budget|限额')];
  const rows=r.summary.map(row=>'<tr data-window-soak="'+row.window+'" data-passed="'+row.passed+'">'+
   [names[row.window],row.cycles,labNumber(row.growthMiB),row.growthNodes,labNumber(row.peakOpenMiB),
    row.unreleased,row.passed?t('В допуске|Within budget|在限额内'):t('Превышение|Exceeded|超限')]
    .map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('');
  const kind=source.kind==='example'?t('Контрольный пример|Example data|示例数据'):t('Измерения Studio|Studio measurements|Studio 测量');
  return '<div id="visualSoakSummary" data-kind="'+source.kind+'" data-windows="'+r.summary.length+'"><p>'+
   esc(kind+' · '+source.revision)+'</p>'+labMetrics({[t('Период|Period|周期')+' · ms']:cyclePeriodMs,
    [t('Циклы прогрева|Warm-up cycles|预热循环')]:warmupCycles})+'</div>'+
   (rows?'<table id="visualSoakTable"><thead><tr>'+labels.map(label=>'<th scope="col">'+label+'</th>').join('')+
    '</tr></thead><tbody>'+rows+'</tbody></table><label>'+labels[0]+' <select id="visualSoakWindow">'+
    windows.map(id=>opt(id,names[id])).join('')+'</select></label><div id="visualSoakTrend"></div><div id="visualSoakPeaks"></div>':
    '<p>'+t('Замеры отсутствуют.|No readings available.|暂无测量。')+'</p>');
 },
 mount(r){
  if(!r.rows.length)return;
  const select=$('visualSoakWindow'),t=labText;
  const render=()=>{
   const data=r.rows.filter(row=>row.window===select.value).map(row=>({...row,delta:row.openedMiB-row.closedMiB}));
   $('visualSoakTrend').innerHTML=labPlot(data,'cycle',[['closedMiB',t('После закрытия|After closing|关闭后')]],
    t('Цикл|Cycle|循环'),'MiB',NaN);
   $('visualSoakPeaks').innerHTML=labPlot(data,'cycle',[['delta',t('Разность в цикле|Within-cycle difference|周期内差值'),'points']],
    t('Цикл|Cycle|循环'),'MiB',NaN);
  };
  select.oninput=e=>{e.stopPropagation();render()};render();
 }
});
