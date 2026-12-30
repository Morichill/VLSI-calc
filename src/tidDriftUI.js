'use strict';

const tidDriftStatus={
 'insufficient-modes':'Добавьте измерения при положительной дозе до отжига и как минимум при двух разных приведённых длительностях отжига.|Add positive-dose measurements before annealing and at two or more distinct equivalent annealing times.|请添加正剂量下退火前的数据，以及至少两种不同等效退火时间的数据。',
 unidentifiable:'Данные не разделяют остаточный вклад и восстановление. Проверьте диапазон измерений и погрешности.|Data do not identify the persistent and recoverable contributions. Check measurement ranges and uncertainties.|数据无法区分残余和恢复分量。请检查测量范围与不确定度。',
 bounds:'Оценка постоянной времени находится на границе поиска. Проверьте длительности и диапазон τ.|The time-constant estimate is on the search boundary. Check the annealing times and τ range.|时间常数估计位于搜索边界。请检查退火时间和 τ 的范围。'
};

radSheets.push({
 name:'tidDrift',rad:true,title:'Дрейф параметров после TID|Parameter drift after TID|总电离剂量后的参数漂移',
 hint:'Загрузите паспорт облучения и электрические измерения до и после отжига. Серии control используются для проверки прогноза.|Load the irradiation passport and electrical measurements before and after annealing. Control series check the prediction.|加载辐照记录和退火前后的电学测量。control 组用于检验预测。',
 fields:[['spec','Паспорт и измерения · JSON|Passport and observations · JSON|记录与测量 · JSON',/*TID_DRIFT_EXAMPLE*/'']],
 file:'spec',
 run({spec}){
  const result=solveTIDDrift(spec);
  return {...result,input:undefined,exportable:result.status==='ok'};
 },
 view(r){
  const t=labText,unit=r.units.response;
  const save='<button id="tidDriftInputSave">'+t('Паспорт и выборка JSON|Passport and sample JSON|记录与样本 JSON')+' ↓</button>';
  if(r.status!=='ok')return '<p id="tidDriftStatus" role="status">'+t(tidDriftStatus[r.status])+'</p>'+save;
  const {irradiation,source,observable}=r.conditions,{parameters:p,forecast:f}=r;
  const dose=r.units.dose+'('+r.units.absorber+')';
  const before=t('До отжига|Before annealing|退火前'),after=t('После отжига|After annealing|退火后');
  const low=t('95% · нижняя|95% · lower|95% · 下限'),high=t('95% · верхняя|95% · upper|95% · 上限');
  const plot=(key,label)=>labPlot(r.curve,'dose',[[key,label],[key+'Low',low],[key+'High',high]],dose,unit);
  const control=r.rows.filter(row=>row.role==='control').map(row=>({
   [t('Серия|Series|组')]:row.seriesId,[dose]:row.dose,'T · K':row.temperatureK,'t · s':row.annealSeconds,
   [t('Измерено|Observed|观测')+' · '+unit]:row.value,
   [t('Расчёт|Predicted|预测')+' · '+unit]:row.predicted,
   [t('Остаток|Residual|残差')+' / σ']:row.residualSigma
  }));
  const detail=[
   {[t('Состояние|Condition|状态')]:before,[unit]:f.before,'95% ↓':f.beforeLow,'95% ↑':f.beforeHigh},
   {[t('Состояние|Condition|状态')]:after,[unit]:f.after,'95% ↓':f.afterLow,'95% ↑':f.afterHigh}
  ];
  const outside=f.outside?'<p role="status">'+t(
   'Запрошенный режим выходит за диапазон калибровки. Проверьте применимость экстраполяции.|The requested conditions extend outside calibration. Check whether extrapolation applies.|请求条件超出校准范围。请核查外推适用性。')+'</p>':'';
  return '<div id="tidDriftSummary" data-before="'+f.before+'" data-after="'+f.after+'" data-tau="'+p.tauSeconds+'">'+labMetrics({
   [t('Источник|Source|来源')]:source.id+' · '+source.revision,
   [t('Кампания|Campaign|试验批次')]:irradiation.campaign,[t('Величина|Quantity|物理量')]:observable.id,
   [t('Остаточный вклад · |Persistent contribution · |残余分量 · ')+unit]:p.persistent,
   [t('Восстанавливаемый вклад · |Recoverable contribution · |可恢复分量 · ')+unit]:p.recoverable,
   'τ · s':p.tauSeconds,'τ 95% ↓ · s':p.tauLowSeconds,'τ 95% ↑ · s':p.tauHighSeconds,
   [t('СКО контрольных остатков / σ|Control residual RMS / σ|对照残差均方根 / σ')]:r.controlRmsSigma
  })+'</div>'+outside+labMetrics({[dose]:f.maxDose,'T · K':f.temperatureK,'t · s':f.annealSeconds})+
  '<div id="tidDriftForecast">'+rsTable(detail,detail.length)+'</div>'+
  '<h4>'+t('Отклик при изменении дозы|Response across dose|响应随剂量变化')+'</h4>'+
  '<div id="tidDriftCurves">'+plot('before',before)+plot('after',after)+'</div>'+
  '<small>'+t('Показан точечный 95% доверительный интервал среднего отклика при заданных константах модели.|Pointwise 95% confidence intervals describe mean response with the model constants fixed.|显示模型常数固定时平均响应的逐点 95% 置信区间。')+'</small>'+
  '<details><summary>'+t('Контрольные серии|Control series|对照组')+'</summary>'+rsTable(control,24)+'</details>'+save;
 },
 mount(r){
  $('tidDriftInputSave').onclick=()=>download('tid-drift-irradiation.json',JSON.stringify(r.conditions),'application/json');
 }
});
