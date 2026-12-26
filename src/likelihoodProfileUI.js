'use strict';

researchLab({
 name:'likelihoodProfile',title:'Профиль правдоподобия|Likelihood profile|似然剖面',
 hint:'Фиксируйте энергию активации или локальную опорную скорость. Остальные параметры подбираются заново в заданных пределах.|Fix activation energy or a local reference rate. Other parameters are reoptimized within their bounds.|固定活化能或某组参考速率。其余参数在约束范围内重新优化。',
 fields:[['spec','Наблюдения, целевой параметр и пределы · JSON|Observations, target and bounds · JSON|观测、目标参数与边界 · JSON',/*LIKELIHOOD_PROFILE_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="likelihoodProfilePending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('likelihoodProfilePending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveLikelihoodProfile(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,unit=r.units.targetValue;
  const table=Object.entries(r.interval).map(([key,v])=>({
   [t('Край|Endpoint|端点')]:key==='lower'?t('Нижний|Lower|下限'):t('Верхний|Upper|上限'),
   [unit]:v.value,'Δχ²':v.delta,[t('Причина|Reason|原因')]:v.status==='threshold'?
    t('Достигнут порог|Threshold reached|达到阈值'):t('Достигнута граница параметра|Parameter bound reached|达到参数边界')}));
  const data=r.rows.map(row=>({...row,threshold:r.conditions.deltaChi2}));
  const active=r.rows.filter(row=>row.activeBounds).length;
  const hits=new Map();
  for(const row of r.rows){
   if(!row.activeBounds)continue;
   for(const name of row.activeBounds.split('|')){
    if(!hits.has(name))hits.set(name,[row.targetValue,row.targetValue]);
    else hits.get(name)[1]=row.targetValue;
   }
  }
  const bounds=Array.from(hits,([name,[first,last]])=>({[t('Граница|Bound|边界')]:name,
   [t('Первый узел|First grid point|首个网格点')]:first,[t('Последний узел|Last grid point|末个网格点')]:last}));
  return '<div id="likelihoodProfileSummary">'+labMetrics({
   [t('Оптимум|Optimum|最优值')+' · '+unit]:r.best.targetValue,'χ² min':r.best.chi2,
   'Δχ²':r.conditions.deltaChi2,[t('Точки с активными ограничениями|Points with active bounds|激活边界的点')]:active})+'</div>'+
   '<div id="likelihoodProfileInterval">'+rsTable(table)+'</div>'+
   (!r.gridCoversInterval?'<p>'+t('Сетка покрывает часть рассчитанного интервала.|The grid covers part of the computed interval.|网格仅覆盖计算区间的一部分。')+'</p>':'')+
   labPlot(data,'targetValue',[['delta',t('Профиль|Profile|剖面')],['threshold',t('Порог|Threshold|阈值')]],unit,'Δχ²',r.best.targetValue)+
   '<div id="likelihoodProfileBounds">'+rsTable(bounds)+'</div>';
 },
 mount(){$('likelihoodProfilePending').textContent=''}
});
