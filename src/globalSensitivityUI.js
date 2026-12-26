'use strict';

researchLab({
 name:'globalSensitivity',title:'Глобальная чувствительность|Global sensitivity|全局敏感性',
 hint:'Независимые равномерные входы. Индексы Соболя и интервалы по повторной выборке парных строк.|Independent uniform inputs. Sobol indices with paired-row resampling intervals.|独立均匀输入。Sobol 指数及按成对行重采样的区间。',
 fields:[['spec','Входы, модель и бюджет · JSON|Inputs, model and budget · JSON|输入、模型和预算 · JSON',/*GLOBAL_SENSITIVITY_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="globalSensitivityPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('globalSensitivityPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveGlobalSensitivity(spec)}catch(e){
   const messages={
    'constant response':'Отклик постоянен. Индексы Соболя не определены.|Response is constant. Sobol indices are undefined.|响应恒定，Sobol 指数未定义。',
    'insufficient bootstrap variation':'Недостаточно изменчивости при пересэмплировании.|Insufficient variation in bootstrap samples.|重采样中变异不足。'
   };
   throw new RangeError(messages[e.message]??e.message);
  }
 },
 view(r){
  const t=labText,interval=p=>labNumber(p.low,5)+' … '+labNumber(p.high,5);
  const table=r.main.map(v=>({ID:v.id,'S₁':v.first.estimate,'95% S₁':interval(v.first),
   'Sₜ':v.total.estimate,'95% Sₜ':interval(v.total)}));
  const pairs=r.interactions.map(v=>({'ID':v.first+' × '+v.second,'Sᵢⱼ':v.estimate,'95% Sᵢⱼ':interval(v)}));
  const data=r.main.map((v,i)=>({i:i+1,first:v.first.estimate,total:v.total.estimate}));
  return '<div id="globalSensitivitySummary">'+labMetrics({
   [t('Модель|Model|模型')]:r.conditions.model.id,'N':r.sampleLayout.baseRows,
   [t('Запуски|Evaluations|运行次数')]:r.sampleLayout.evaluations,[t('Бюджет|Budget|预算')]:r.conditions.budget})+'</div>'+
   labPlot(data,'i',[['first','S₁','points'],['total','Sₜ','points']],t('Номер входа|Input number|输入编号'),'1')+
   '<div id="globalSensitivityMain">'+rsTable(table)+'</div><h4>'+
   t('Парные взаимодействия|Pair interactions|成对交互')+'</h4><div id="globalSensitivityPairs">'+rsTable(pairs)+'</div>';
 },
 mount(){$('globalSensitivityPending').textContent=''}
});
