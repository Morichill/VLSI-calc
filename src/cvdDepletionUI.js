'use strict';

coatingLab({
 name:'cvdDepletion',title:'CVD · истощение реагента|CVD reactant depletion|CVD 反应物耗尽',
 hint:'Один разбавленный прекурсор, постоянные температура и объёмный расход при условиях в канале. Реакция первого порядка и сопротивление массопереносу.|One dilute precursor at fixed temperature and actual channel volume flow. First-order reaction with mass-transfer resistance.|单一稀释前驱体，通道内温度及实际体积流量恒定；一阶反应与传质阻力。',
 fields:[['spec','Поток, канал и реакция · JSON|Feed, channel and reaction · JSON|进料、通道和反应 · JSON',/*DEPLETION_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="cvdDepletionPending" role="status"></p>');
  const pending=$('cvdDepletionPending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveCvdDepletion(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,first=r.rows[0],last=r.rows.at(-1),q=r.balance;
  return '<div id="cvdDepletionBalance">'+labMetrics({
   [t('Входной рост, нм/с|Inlet growth, nm/s|入口生长率，nm/s')]:first.rateNmS,
   [t('Выходной рост, нм/с|Outlet growth, nm/s|出口生长率，nm/s')]:last.rateNmS,
   [t('Вход, моль/с|Inlet, mol/s|入口，mol/s')]:q.inletMolS,
   [t('Выход, моль/с|Outlet, mol/s|出口，mol/s')]:q.outletMolS,
   [t('Прореагировало, моль/с|Reacted, mol/s|已反应，mol/s')]:q.reactedMolS,
   'Δ, mol/s':q.residualMolS
  })+'</div>'+
   labPlot(r.rows,'xM',[['rateNmS',t('Рост|Growth|生长')]],'x, m','nm/s')+
   labPlot(r.rows,'xM',[['thicknessNm',t('Толщина|Thickness|厚度')]],'x, m','nm')+
   rsTable([first,last]);
 },
 mount(){$('cvdDepletionPending').textContent=''}
});
