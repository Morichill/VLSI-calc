'use strict';

deviceLab({
 name:'sicContactFit',title:'Диод Шоттки · подгонка I–V|SiC Schottky · I–V fit|SiC 肖特基 · I–V 拟合',
 hint:'Прямое смещение, постоянная температура, заданные A* и n. Доминирование определяется вкладом в дифференциальное сопротивление.|Forward bias at fixed temperature, A* and n. Dominance refers to the differential resistance.|正向偏置，温度、A* 和 n 固定。按微分电阻的贡献判断主导项。',
 fields:[['spec','Параметры контакта и точки I–V · JSON|Contact inputs and I–V points · JSON|接触参数与 I–V 数据 · JSON',/*SIC_CONTACT_FIT_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="sicContactFitPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('sicContactFitPending').textContent=labText('Запустите подгонку для новых данных.|Fit the new inputs.|请拟合新数据。');
  });
 },
 run({spec}){
  try{return fitSicContact(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText;
  const values={'ΦB, eV':r.barrierEv,'Rs, Ω':r.resistanceOhm,'RMSE, V':r.rmseV,
   [t('Корреляция ΦB и Rs|ΦB–Rs correlation|ΦB–Rs 相关系数')]:r.correlation,'Is, A':r.saturationA,'I×, A':r.crossoverA};
  const intervals=r.confidence95?
   labMetrics({'ΦB 95% ↓, eV':r.confidence95.barrierEv[0],'ΦB 95% ↑, eV':r.confidence95.barrierEv[1],
    'Rs 95% ↓, Ω':r.confidence95.resistanceOhm[0],'Rs 95% ↑, Ω':r.confidence95.resistanceOhm[1]}):
   '<p>'+t('Оценка на границе. Локальный доверительный интервал недоступен.|Boundary estimate. Local confidence intervals are unavailable.|边界估计，无局部置信区间。')+'</p>';
  const curves=r.rows.map(row=>({...row,logI:Math.log10(row.currentA),resistanceOhm:r.resistanceOhm}));
  const regions=Object.fromEntries(['junction','series'].map(kind=>{
   const selected=r.rows.filter(row=>row.dominant===kind);
   return [kind,selected.length?selected[0].currentA+' – '+selected.at(-1).currentA:t('Нет точек|No points|无数据')];
  }));
  return '<div id="sicContactFitSummary">'+labMetrics(values)+intervals+'</div>'+
   labPlot(curves,'logI',[['voltageV',t('Наблюдения|Observed|观测')],['fitV',t('Модель|Fit|拟合')]],'log₁₀(I / A)','V')+
   labPlot(curves,'logI',[['junctionOhm','rj'],['resistanceOhm','Rs']],'log₁₀(I / A)','Ω')+
   '<div id="sicContactFitRegions"><p>'+t('Переход доминирует, А|Junction dominates, A|结区主导，A')+': '+regions.junction+'</p><p>'+
   t('Сопротивление доминирует, А|Series resistance dominates, A|串联电阻主导，A')+': '+regions.series+'</p></div>';
 },
 mount(){$('sicContactFitPending').textContent=''}
});
