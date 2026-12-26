'use strict';

researchLab({
 name:'calibrationTransfer',title:'Перенос калибровки|Calibration transfer|校准迁移',
 hint:'Оцените ошибку при исключении целой партии или установки и на внешней выборке.|Measure error when excluding a whole batch or source and on an external set.|评估按批次或设备留出及外部数据的误差。',
 fields:[['spec','Обучение, партии и внешняя выборка · JSON|Training, batches and external set · JSON|训练集、批次及外部数据 · JSON',/*CALIBRATION_TRANSFER_EXAMPLE*/'']],
 file:'spec',
 run({spec}){
  try{return solveCalibrationTransfer(spec)}
  catch(error){
   if(!error.message.endsWith('.fit'))throw error;
   const detail=['Для калибровки нужны разные входные значения и хотя бы два образца.',
    'Calibration needs distinct input values and at least two samples.','校准需要不同的输入值及至少两个样品。'];
   throw new RangeError(detail.map(text=>error.message+' · '+text).join('|'));
  }
 },
 view(r){
  const t=labText,{units,conditions}=r;
  const labels={training:t('Обучение|Training|训练'),holdout:t('Исключённые группы|Held-out groups|留出组'),external:t('Внешняя выборка|External|外部数据')};
  const aggregate=Object.fromEntries(r.summaries.filter(row=>row.source===null).map(row=>[row.split,row.rmse]));
  const metrics=labMetrics({
   [t('Разбиение|Grouping|分组')]:conditions.groupBy==='batch'?t('Партия|Batch|批次'):t('Установка|Source|设备'),
   [labels.training+' RMSE · '+units.y]:aggregate.training,
   [labels.holdout+' RMSE · '+units.y]:aggregate.holdout,
   [labels.external+' RMSE · '+units.y]:aggregate.external,
   [t('Порог RMSE|RMSE threshold|RMSE 阈值')+' · '+units.y]:conditions.maxRmse
  });
  const errors=row=>({
   [t('Образцы|Samples|样品数')]:row.samples,
   ['RMSE · '+units.y]:row.rmse,
   'RMSE / scale':row.normalisedRmse,
   [t('Вне диапазона|Outside range|超出范围')]:row.outsideMeasurements,
   [t('Порог|Threshold|阈值')]:row.passes?t('Пройден|Passed|通过'):t('Превышен|Exceeded|超出')
  });
  const strata=r.summaries.map(row=>({
   [t('Набор|Split|数据集')]:labels[row.split],
   [t('Установка|Source|设备')]:row.source,[t('Режим|Mode|工况')]:row.mode,...errors(row)
  }));
  const folds=r.folds.map(row=>({
   [t('Исключённая группа|Held-out group|留出组')]:row.group,...errors(row)
  }));
  return '<div id="calibrationTransferSummary">'+metrics+'</div><div id="calibrationTransferStrata">'+
   rsTable(strata,strata.length)+'</div><div id="calibrationTransferFolds">'+rsTable(folds,folds.length)+'</div>';
 }
});
