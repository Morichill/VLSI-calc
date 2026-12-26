'use strict';

researchLab({
 name:'sensitivitySpectrum',title:'Спектр идентифицируемости|Identifiability spectrum|可辨识性谱',
 hint:'Оценки отклика на ±h и ±h/2. Шум наблюдений задаётся в их исходных единицах.|Supply responses at ±h and ±h/2. Observation noise uses native units.|输入 ±h 和 ±h/2 的响应。观测噪声采用原始单位。',
 fields:[['spec','Параметры, отклики и шум · JSON|Parameters, responses and noise · JSON|参数、响应和噪声 · JSON',/*SENSITIVITY_SPECTRUM_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="sensitivitySpectrumPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('sensitivitySpectrumPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveSensitivitySpectrum(spec)}catch(e){
   throw new RangeError(e.message==='convergence'?phConvergence:e.message);
  }
 },
 view(r){
  const t=labText,params=r.axes.parameters;
  const labels={rank:'Потеря ранга|Rank loss|秩亏',noise:'Ниже порога шума|Below noise threshold|低于噪声阈值',
   resolved:'Различим|Resolved|可辨识'};
  const notes=[];
  if(r.numericalRank<params.length)notes.push(t('Часть комбинаций параметров меняет отклики одинаково или слишком слабо относительно максимального направления.|Some parameter combinations produce identical or very weak effects relative to the strongest direction.|某些参数组合的响应相同，或相对于最强方向过弱。'));
  if(r.effectiveRank<r.numericalRank)notes.push(t('Часть ненулевых мод ниже порога различимости по шуму.|Some nonzero modes are below the noise detection threshold.|部分非零模态低于噪声检测阈值。'));
  if(r.stepWarnings)notes.push(t('Для части производных оценки на h и h/2 расходятся. Проверьте шаг и точность откликов.|Some derivatives disagree between h and h/2. Check step size and response accuracy.|部分导数在 h 和 h/2 下不一致，请检查步长和响应精度。'));
  const modes=r.spectrum.map(m=>({'#':m.mode,'s':m.singularValue,'s/s₁':m.relative,
   [t('Статус|Status|状态')]:t(labels[m.status]),
   [t('Направление в долях диапазона|Direction in range fractions|按参数范围归一的方向')]:m.vector
    .map((v,i)=>Math.abs(v)<1e-8?'':params[i].id+' '+labNumber(v,4)).filter(Boolean).join(' · ')}));
  const diagnostics=r.rows.filter(row=>row.stepWarning).map(row=>({'ID':row.observationId,'p':row.parameterId,
   'h':row.step,'Δ относ.':row.relativeStepChange}));
  return '<div id="sensitivitySpectrumSummary">'+labMetrics({
   [t('Численный ранг|Numerical rank|数值秩')]:r.numericalRank,
   [t('Различимый ранг|Effective rank|有效秩')]:r.effectiveRank,
   [t('Параметры|Parameters|参数')]:params.length,[t('Расхождения шага|Step warnings|步长警告')]:r.stepWarnings})+'</div>'+
   '<div id="sensitivitySpectrumWarnings">'+notes.map(msg=>'<p>'+esc(msg)+'</p>').join('')+'</div>'+
   labPlot(r.spectrum.map(m=>({...m,noise:r.conditions.noiseThreshold})),
    'mode',[['singularValue','s','points'],['noise',t('Порог шума|Noise threshold|噪声阈值')]],'#','1')+
   '<div id="sensitivitySpectrumModes">'+rsTable(modes)+'</div>'+rsTable(diagnostics);
 },
 mount(){$('sensitivitySpectrumPending').textContent=''}
});
