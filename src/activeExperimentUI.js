'use strict';

researchLab({
 name:'activeExperiment',title:'Активный выбор опыта|Active experiment selection|主动选择实验',
 hint:'Порядок измерений по ожидаемой информативности на единицу стоимости.|Measurement order by expected information per unit cost.|按单位成本的预期信息量排列测量顺序。',
 fields:[['spec','Режимы, стоимость и неопределённость · JSON|Settings, costs and uncertainty · JSON|工艺条件、成本及不确定性 · JSON',/*ACTIVE_EXPERIMENT_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return solveActiveExperiment(spec)},
 view(r){
  const t=labText, fmt=labNumber;
  const total=r.rows.reduce((sum,v)=>sum+v.information,0);
  const rows=r.rows.map(row=>({
   '№':row.rank,[t('Опыт|Experiment|实验')]:row.id,
   ...Object.fromEntries(r.conditions.controls.map(p=>[p.id+' · '+p.unit,row['setting_'+p.id]])),
   [t('Прогноз ± σ|Prediction ± σ|预测 ± σ')]:fmt(row.expected)+' ± '+fmt(row.predictiveSigma)+' '+row.unit,
   [t('Стоимость|Cost|成本')+' · '+r.units.cost]:row.cost,
   [t('Информация отдельно|Standalone information|单独信息量')+' · nat']:row.initialInformation,
   [t('Вклад в очереди|Information in queue|队列中的信息增益')+' · nat']:row.information,
   [t('Вклад / стоимость|Information / cost|信息增益 / 成本')+' · '+r.units.informationPerCost]:row.informationPerCost
  }));
  return '<div id="activeExperimentSummary">'+labMetrics({
   [t('Опыты|Experiments|实验')]:r.rows.length,[t('Первый опыт|First experiment|首个实验')]:r.rows[0].id,
   [t('Суммарная информация|Total information|总信息量')+' · nat']:total
  })+'</div><div id="activeExperimentQueue">'+rsTable(rows,64)+'</div>';
 }
});
