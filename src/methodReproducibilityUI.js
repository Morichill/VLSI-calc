'use strict';

researchLab({
 name:'methodReproducibility',title:'Воспроизводимость метода|Method reproducibility|方法再现性',
 hint:'Одинаковое число повторов для каждой комбинации образца, оператора и установки.|Use the same repeat count for every sample, operator and instrument combination.|每个样品、操作员和仪器组合使用相同次数的重复测量。',
 fields:[['spec','План измерений · JSON|Measurement design · JSON|测量设计 · JSON',/*METHOD_REPRODUCIBILITY_EXAMPLE*/'']],
 file:'spec',
 run({spec}){
  try{return solveMethodReproducibility(spec)}
  catch(e){
   if(e.message!=='cells.balance')throw e;
   throw new RangeError('Нужны все комбинации и одинаковое число повторов.|All combinations and equal repeat counts are required.|需要所有组合及相同次数的重复测量。');
  }
 },
 view(r){
  const t=labText,unit=r.conditions.unit+'²';
  const labels={sample:t('Образец|Sample|样品'),operator:t('Оператор|Operator|操作员'),
   instrument:t('Установка|Instrument|仪器'),repeatability:t('Повторяемость|Repeatability|重复性')};
  const table=r.rows.map(row=>({
   [t('Компонент|Component|分量')]:row.component.split(':').map(key=>labels[key]).join(' × '),
   [t('Дисперсия|Variance|方差')+' · '+unit]:row.variance,
   [t('Доля|Share|占比')+' · %']:row.share*100,
   [t('Оценка ANOVA|ANOVA estimate|方差分析估计')+' · '+unit]:row.rawVariance
  }));
  return '<div id="methodReproducibilitySummary">'+labMetrics({
   [t('Измерений|Measurements|测量数')]:r.observations,
   [t('Повторов|Repeats|重复次数')]:r.repeats,
   [t('Общая дисперсия|Total variance|总方差')+' · '+unit]:r.totalVariance
  })+'</div><div id="methodReproducibilityTable">'+rsTable(table)+'</div>';
 }
});
