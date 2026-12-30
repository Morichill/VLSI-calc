'use strict';

const altLabels={
 arrhenius:'Аррениус|Arrhenius|阿伦尼乌斯',
 'inverse-power':'Аррениус + степенной закон|Arrhenius + inverse power|阿伦尼乌斯 + 逆幂律',
 'voltage-exponential':'Аррениус + экспонента|Arrhenius + voltage exponential|阿伦尼乌斯 + 电压指数'
};

const altStatus={
 'few-failures':'Мало отказов в обучающих сериях|Too few failures in fit series|拟合组的失效过少',
 unidentifiable:'Нужны независимые уровни нагрузки|Independent stress levels required|需要独立的应力水平',
 'no-convergence':'Подгонка не сошлась|Fit did not converge|拟合未收敛',
 'non-accelerating':'Рост нагрузки не ускоряет отказы по этой модели|Increasing stress does not accelerate failures in this model|该模型中应力增加未加速失效',
 'projection-range':'Прогноз вне численного диапазона|Prediction outside numerical range|预测超出数值范围'
};

qualSheets.push({
 name:'acceleratedLife',qual:true,title:'Ускоренные испытания|Accelerated life tests|加速寿命试验',
 hint:'Задайте температуру, напряжение и наблюдения для каждой серии. Только серии fit участвуют в подгонке. Серии control служат для сравнения.|Enter temperature, voltage and observations for each series. Only fit series estimate parameters. Control series compare the fitted laws.|输入每组温度、电压和观测。仅使用 fit 组估计参数，使用 control 组比较模型。',
 fields:[['spec','Испытания · JSON|Tests · JSON|试验 · JSON',/*ACCELERATED_LIFE_EXAMPLE*/'']],
 file:'spec',
 run({spec}){
  const result=solveAcceleratedLife(spec);
  return {...result,input:undefined,exportable:result.ranking.length>0};
 },
 view(r){
  const t=labText,{source,use}=r.conditions,time=r.units.time;
  const rows=r.models.map(m=>({
   [t('Закон|Law|模型')]:t(altLabels[m.id]),
   ['B10 · '+time]:m.forecast?.b10,
   ['95% ↓ · '+time]:m.forecast?.low,
   ['95% ↑ · '+time]:m.forecast?.high,
   [t('Оценка на контроле|Control score|对照评分')]:m.controlNllPerUnit,
   [t('Состояние|Status|状态')]:m.status==='ok'?t('Рассчитано|Fitted|已拟合'):t(altStatus[m.status])
  }));
  const detail=r.rows.map(row=>({
   [t('Закон|Law|模型')]:t(altLabels[row.model]),
   [t('Серия|Series|组')]:row.seriesId,'T · K':row.temperatureK,'U · V':row.voltageV,
   [t('Отказы|Failures|失效')]:row.failures,[t('Цензура|Censored|删失')]:row.censored,
   ['MTTF · '+time]:row.predictedMean,[t('Оценка на контроле|Control score|对照评分')]:row.nllPerUnit,
   [t('Экстраполяция|Extrapolation|外推')]:row.extrapolated?t('Да|Yes|是'):'—'
  }));
  const best=r.models.find(m=>m.id===r.ranking[0]);
  const model=t('Лучший на заданном контроле|Best on these control series|在此对照组中最佳');
  const metrics={[t('Источник|Source|来源')]:source.id+' · '+source.revision,'T · K':use.temperatureK,'U · V':use.voltageV};
  if(best){
   metrics[model]=t(altLabels[best.id]);
   metrics['B10 · '+time]=best.forecast.b10;
  }
  const warning=r.useExtrapolated&&best?'<p role="status">'+t(
   'Рабочая точка выходит за диапазон температур или напряжений подгонки. Проверьте применимость модели к этому режиму.|Use conditions are outside the fitted temperature or voltage range. Check whether the law applies there.|使用条件超出拟合温度或电压范围。请核查模型的适用性。')+'</p>':'';
  const empty=best?'':'<p role="status">'+t('Нет пригодного прогноза. Причины указаны по каждому закону.|No usable forecast. See the status for each law.|无可用预测。各模型的原因见状态列。')+'</p>';
  const footer=best?'<p>'+t(
   'B10 — срок до отказа 10% приборов. 95% — доверительный интервал оценки B10. Меньшая оценка на контроле соответствует лучшему правдоподобию.|B10 is the time by which 10% of devices fail. The 95% interval describes uncertainty in B10. A lower control score means higher likelihood.|B10 为 10% 器件失效的时间。95% 区间表示 B10 的估计不确定性。对照评分越低，似然越高。')+'</p>'+
   '<h4>'+t('Контрольные серии|Control series|对照组')+'</h4><div id="acceleratedLifeControls">'+rsTable(detail,detail.length)+'</div>':'';
  const attributes=best?' data-best="'+best.id+'" data-b10="'+best.forecast.b10+'"':'';
  return '<div id="acceleratedLifeSummary"'+attributes+'>'+labMetrics(metrics)+'</div>'+warning+empty+
   '<div id="acceleratedLifeForecast">'+rsTable(rows,rows.length)+'</div>'+footer+
   '<button id="acceleratedLifeInputSave">'+t('Испытания JSON|Tests JSON|试验 JSON')+' ↓</button>';
 },
 mount(r){
  $('acceleratedLifeInputSave').onclick=()=>download('accelerated-life-tests.json',JSON.stringify(r.conditions),'application/json');
 }
});
