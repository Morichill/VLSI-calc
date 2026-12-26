'use strict';

researchLab({
 name:'correlatedMonteCarlo',title:'Коррелированное Монте-Карло|Correlated Monte Carlo|相关蒙特卡洛',
 hint:'Нормальные и логнормальные параметры. Введите ковариацию в исходных единицах, а не в скрытых координатах.|Normal and lognormal inputs. Enter covariance in physical units.|支持正态和对数正态参数。请输入原始单位下的协方差。',
 fields:[['spec','Распределения, ковариация и зерно · JSON|Distributions, covariance and seed · JSON|分布、协方差和随机种子 · JSON',/*CORRELATED_MONTE_CARLO_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="correlatedMonteCarloPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('correlatedMonteCarloPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveCorrelatedMonteCarlo(spec)}catch(e){
   const messages={
    'covariance.psd':'Ковариационная матрица не является положительно полуопределённой.|Covariance must be positive semidefinite.|协方差矩阵必须半正定。',
    'covariance.latent':'Ковариация недостижима при заданных распределениях в этой модели.|Covariance is not attainable for the supplied distributions in this model.|此模型下指定分布无法达到该协方差。'
   };
   throw new RangeError(messages[e.message]??e.message);
  }
 },
 view(r){
  const t=labText,axis=r.axes;
  const matrix=(values,id,title)=>'<section id="'+id+'"><h4>'+t(title)+'</h4>'+
   rsTable(values.map((row,i)=>({ID:axis[i].id,...Object.fromEntries(row.map((v,j)=>[axis[j].id,v]))})))+'</section>';
  const a=axis[0],b=axis[1],stride=Math.ceil(r.rows.length/350);
  const graph=r.rows.filter((_,i)=>i%stride===0);
  return '<div id="correlatedMonteCarloSummary">'+labMetrics({
   [t('Выборка|Samples|样本')]:r.generator.samples,[t('Зерно|Seed|种子')]:r.generator.seed})+'</div>'+
   matrix(r.targetCorrelation,'correlatedMonteCarloTarget','Заданная корреляция|Target correlation|目标相关性')+
   matrix(r.achievedCorrelation,'correlatedMonteCarloAchieved','Достигнутая корреляция|Achieved correlation|实测相关性')+
   (graph.some(row=>row[a.column]!==graph[0][a.column])?
    labPlot(graph,a.column,[[b.column,b.id,'points']],a.id+' · '+a.unit,b.unit):'');
 },
 mount(){$('correlatedMonteCarloPending').textContent=''}
});
