'use strict';

const adaptiveDiffusionSheet={
 name:'adaptiveDiffusion',transport:true,title:'Адаптивная диффузия|Adaptive diffusion|自适应扩散',
 hint:'Закрытые границы, постоянные D по материалам. Допуск ограничивает ошибку переноса начального профиля. При расчёте сетка остаётся фиксированной.|Closed boundaries and constant D per material. Tolerance limits the error in transferring the initial profile. The time integration uses a fixed mesh.|封闭边界，各材料的 D 恒定。容差限定初始剖面转移误差。时间积分采用固定网格。',
 fields:[['spec','Профиль и слои · JSON|Profile and layers · JSON|剖面与分层 · JSON',/*ADAPTIVE_EXAMPLE*/'']],
 file:'spec',
 setup(){
  const result=$('sheetResult');
  result.insertAdjacentHTML('beforebegin','<p id="adaptivePending" role="status"></p>');
  const pending=$('adaptivePending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{
   const report=solveAdaptiveDiffusion(spec);
   return {...report,rows:report.after.cells};
  }catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const {before,after}=r,rows=after.cells;
  const plot=rows.map(c=>({x:(c.leftUm+c.rightUm)/2,error:c.relativeError,cellsPerUm:c.cellsPerUm}));
  const t=labText;
  return '<div id="adaptiveBalance" data-before="'+before.cells.length+'" data-after="'+rows.length+'">'+labMetrics({
   [t('Исходные ячейки|Original cells|原始单元')]:before.cells.length,
   [t('Ячейки после адаптации|Adapted cells|自适应单元')]:rows.length,
   'Q₀, cm⁻²':fmt(before.initialDose,9),
   'Q(t), cm⁻²':fmt(after.finalDose,9),
   'max ε':Math.max(...rows.map(c=>c.relativeError))
  })+'</div>'+
   labPlot(plot,'x',[['error',t('Ошибка переноса|Transfer error|转移误差')]],'x, µm','ε')+
   labPlot(plot,'x',[['cellsPerUm',t('Плотность ячеек|Cell density|单元密度')]],'x, µm','µm⁻¹')+
   rsTable(rows.map(c=>({material:c.material,left_um:c.leftUm,right_um:c.rightUm,
    initial_cm3:c.initialCm3,final_cm3:c.finalCm3,error_cm3:c.errorCm3,cells_um:c.cellsPerUm})));
 },
 mount(){$('adaptivePending').textContent=''}
};
