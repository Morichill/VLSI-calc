'use strict';

researchLab({
 name:'robustOptimization',title:'Робастная оптимизация|Robust optimization|稳健优化',
 hint:'Сетка рецептов, независимые равномерные отклонения и общая выборка для всех кандидатов.|A recipe grid, independent uniform deviations and common scenarios for all candidates.|配方网格、独立均匀偏差及所有候选共用的样本。',
 fields:[['spec','Рецепты, цели и допуски · JSON|Recipes, objectives and tolerances · JSON|配方、目标及容差 · JSON',/*ROBUST_OPTIMIZATION_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="robustOptimizationPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('robustOptimizationPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 background({spec},run){
  let p;
  try{p=readRobustOptimization(spec)}catch(e){throw new RangeError(e.message)}
  if(p.samples*p.inputs.reduce((n,x)=>n*x.levels,1)<=70000||!p.inputs.some(v=>v.tolerance))return;
  return [readRobustOptimization,solveRobustOptimization,compilePolynomialResponse,rsRank,rsRandom,rsQuantile,labCheck].join('\n')+
   '\nconst study={'+run+'};onmessage=({data})=>{try{postMessage({result:study.run(data)})}catch(e){postMessage({error:e.message})}};';
 },
 run({spec}){
  try{return solveRobustOptimization(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,[a,b]=r.conditions.objectives;
  const data=r.rows.flatMap(row=>[
   {x:row['nominal_'+a.id],all:row['nominal_'+b.id],nominal:row.nominalFront?row['nominal_'+b.id]:null},
   {x:row['robust_'+a.id],robust:row.robustFront?row['robust_'+b.id]:null}
  ]);
  const fronts=r.rows.filter(row=>row.nominalFront||row.robustFront);
  const table=fronts.map(row=>({ID:row.id,
   [t('Обычный|Nominal|标称')]:row.nominalFront?'✓':'—',[t('Робастный|Robust|稳健')]:row.robustFront?'✓':'—',
   [a.id+' · q']:row['robust_'+a.id],[b.id+' · q']:row['robust_'+b.id],
   ...Object.fromEntries(r.conditions.objectives.slice(2).map(p=>[p.id+' · q',row['robust_'+p.id]])),
   'P':row.violationProbability,'P upper 95%':row.upperRisk95}));
  const graph=data.some(v=>v.x!==data[0].x)?labPlot(data,'x',[
   ['all',t('Кандидаты|Candidates|候选'),'points'],['nominal',t('Обычный|Nominal|标称'),'points'],
   ['robust',t('Робастный|Robust|稳健'),'points']],a.id+' · '+a.unit,b.id+' · '+b.unit):'';
  return '<div id="robustOptimizationSummary">'+labMetrics({
   [t('Кандидаты|Candidates|候选')]:r.rows.length,[t('Обычный фронт|Nominal front|标称前沿')]:r.nominalFront.length,
   [t('Робастный фронт|Robust front|稳健前沿')]:r.robustFront.length,'P max':r.conditions.maxViolationRate})+'</div>'+
   (!r.robustFront.length?'<p>'+t('В заданной сетке нет робастных кандидатов в пределах допуска.|No robust candidate on the supplied grid meets the limits.|给定网格中没有满足约束的稳健候选。')+'</p>':'')+
   graph+'<div id="robustOptimizationFronts">'+rsTable(table,64)+'</div>';
 },
 mount(){$('robustOptimizationPending').textContent=''}
});
