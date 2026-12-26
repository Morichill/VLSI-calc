'use strict';

const timedStopLabels={
 target:'Достигнута цель|Target reached|达到目标',
 'evaluation-limit':'Достигнут общий предел|Total evaluation limit reached|达到总评估上限',
 'slice-limit':'Исчерпан лимит оценок запуска|Run evaluation budget exhausted|本次评估预算耗尽',
 'time-limit':'Исчерпан лимит времени запуска|Run time budget exhausted|本次时间预算耗尽'
};

researchLab({
 name:'timedOptimization',title:'Оптимизация с ограничением времени|Time-limited optimization|限时优化',
 hint:'Поиск с контролем времени и числа оценок. Для продолжения можно загрузить JSON результата.|Search with time and evaluation budgets. Upload a result JSON to resume.|按时间和评估次数限制搜索。上传 JSON 结果可继续。',
 fields:[
  ['spec','Задача или контрольная точка · JSON|Problem or checkpoint · JSON|问题或检查点 · JSON',/*TIMED_OPTIMIZATION_EXAMPLE*/''],
  ['slice','Оценок за запуск|Evaluations per run|单次评估次数',16,1,100000],
  ['timeMs','Время поиска за запуск · мс|Search time per run · ms|单次搜索时间 · ms',500,1,5000]
 ],
 file:'spec',
 setup({id,calculate}){
  const input=$(id('spec'));
  const button=rsButton('timedOptimizationResume','Продолжить поиск|Resume search|继续搜索',()=>{
   input.value=button.dataset.snapshot;
   button.disabled=true;
   calculate();
  });
  button.disabled=true;
  input.addEventListener('input',()=>{button.disabled=true});
 },
 background({slice,timeMs}){
  if(slice<=512&&timeMs<=500)return;
  return [timedSpec,solveTimedOptimization,compilePolynomialResponse,rsRandom,labCheck].join('\n')+
   '\nonmessage=({data})=>{try{postMessage({result:solveTimedOptimization(data)})}catch(e){postMessage({error:e.message})}};';
 },
 run:solveTimedOptimization,
 view(r){
  const t=labText,{problem,state}=r.resume.checkpoint,{objective,variables}=problem;
  const metrics=labMetrics({
   [t('Причина остановки|Stop reason|停止原因')]:t(timedStopLabels[r.reason]),
   [t('Оценок за запуск|Evaluations this run|本次评估数')]:r.evaluationsThisRun,
   [t('Оценок всего|Total evaluations|总评估数')]:state.evaluations,
   [t('Допустимых|Feasible|可行数')]:state.feasible,
   [t('Лучший результат|Best result|最佳结果')+' · '+objective.unit]:state.best?.value
  });
  const best=state.best?rsTable([{[t('Оценка|Evaluation|评估编号')]:state.best.evaluation,
   ...Object.fromEntries(variables.map((v,i)=>[v.id+' · '+v.unit,state.best.recipe[i]]))}]):
   '<p role="status">'+t('Допустимый рецепт пока не найден.|No feasible recipe found yet.|尚未找到可行配方。')+'</p>';
  return '<div id="timedOptimizationSummary">'+metrics+'</div><div id="timedOptimizationBest">'+best+'</div>';
 },
 mount(r){
  const button=$('timedOptimizationResume');
  button.dataset.snapshot=JSON.stringify(r.resume,null,2);
  button.disabled=r.reason==='target'||r.reason==='evaluation-limit';
 }
});
