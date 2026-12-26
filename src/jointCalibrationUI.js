'use strict';

researchLab({
 name:'jointCalibration',title:'Совместная калибровка|Joint calibration|联合校准',
 hint:'Одна энергия активации, своя опорная скорость для каждого опыта. Скорость контрольной серии задаётся независимо.|One activation energy and a local reference rate per experiment. The control reference rate is supplied independently.|共用活化能，每组实验有独立参考速率。验证组的参考速率需独立给定。',
 fields:[['spec','Серии, веса и контроль · JSON|Series, weights and holdout · JSON|序列、权重及验证组 · JSON',/*JOINT_CALIBRATION_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="jointCalibrationPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('jointCalibrationPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveJointCalibration(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,split={fit:'Подгонка|Fit|拟合',control:'Контроль|Control|验证'};
  const status=r.suitable?t('Допуск соблюдён|Within tolerance|符合容差'):
   t('Допуск превышен|Outside tolerance|超出容差');
  const table=r.summaries.map(s=>({'ID':s.id,[t('Разбиение|Split|划分')]:t(split[s.split]),
   'N':s.points,'w':s.weight,'kref, s⁻¹':s.rateAtReferencePerS,'RMSE / σ':s.rmseSigma,
   [t('Допуск|Tolerance|容差')]:s.passes===null?null:s.passes?t('Да|Pass|通过'):t('Нет|Fail|失败')}));
  return '<div id="jointCalibrationSummary">'+labMetrics({'Ea, eV':r.activationEv,'Tref, K':r.conditions.referenceK,
   [t('Контроль|Control|验证')]:status,'RMSE / σ':r.control.rmseSigma})+'</div>'+
   (r.boundary?'<p>'+t('Энергия активации на границе диапазона 0–5 эВ.|Activation energy is on the 0–5 eV bound.|活化能位于 0–5 eV 范围边界。')+'</p>':'')+
   '<div id="jointCalibrationSeries">'+rsTable(table)+'</div>'+
   '<label>'+t('Серия|Series|序列')+' <select id="jointCalibrationSelect">'+r.summaries.map(s=>'<option value="'+s.id+'">'+
    esc(s.id+' · '+t(split[s.split]))+'</option>').join('')+'</select></label>'+
   '<div id="jointCalibrationPlots"></div>';
 },
 mount(r){
  $('jointCalibrationPending').textContent='';
  const select=$('jointCalibrationSelect'),t=labText;
  select.value=r.summaries.find(s=>s.split==='control').id;
  function show(){
   const rows=r.rows.filter(p=>p.seriesId===select.value);
   $('jointCalibrationPlots').innerHTML=labPlot(rows,'temperatureK',[
    ['observedLn',t('Наблюдения|Observed|观测'),'points'],['predictedLn',t('Расчёт|Predicted|预测')]],'T, K','ln(k / s⁻¹)')+
    labPlot(rows,'temperatureK',[['residualSigma',t('Невязка|Residual|残差'),'points']],'T, K','Δ ln(k) / σ');
  }
  select.oninput=e=>e.stopPropagation();
  select.onchange=show;
  show();
 }
});
