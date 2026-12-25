'use strict';

deviceLab({
 name:'contactNoise',title:'Контакт · низкочастотный шум|Contact · low-frequency noise|接触 · 低频噪声',
 hint:'Односторонняя спектральная плотность тока. Вклады белого шума, 1/f и лоренцевского шума на заданной частоте перегиба.|One-sided current noise spectrum. White, 1/f and Lorentzian contributions at a supplied corner frequency.|单边电流噪声谱。分解白噪声、1/f 和给定拐角频率的洛伦兹谱。',
 fields:[['spec','Спектр, полоса и смещение · JSON|Spectrum, band and bias · JSON|频谱、频带和偏置 · JSON',/*CONTACT_NOISE_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="contactNoisePending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('contactNoisePending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveContactNoise(spec)}catch(e){
   throw new RangeError(e.message==='unresolved spectrum'?
    'Вклады неразличимы на этой сетке частот.|The contributions cannot be resolved on this frequency grid.|无法在此频率网格上区分各分量。':e.message);
  }
 },
 view(r){
  const t=labText,log=v=>v>0?Math.log10(v):null;
  const data=r.rows.map(row=>({x:Math.log10(row.frequencyHz),original:log(row.psdA2PerHz),
   fit:log(row.fitA2PerHz),white:log(row.whiteA2PerHz),flicker:log(row.flickerA2PerHz),lorentz:log(row.lorentzA2PerHz)}));
  const power=r.cumulative.map(row=>({...row,logF:Math.log10(row.frequencyHz)}));
  const {minHz,maxHz}=r.conditions.band;
  const white=t('Белый|White|白噪声'),sum=t('Сумма|Sum|总和');
  return '<div id="contactNoiseSummary">'+labMetrics({'T, K':r.conditions.temperatureK,'Vbias, V':r.conditions.biasV,
   'f min, Hz':minHz,'f max, Hz':maxHz,'∫ S df, A²':r.integrated.totalA2,'Irms, A':r.rmsA,
   'RMSE, A²/Hz':r.rmseA2PerHz})+'</div>'+
   (data.some(row=>row.original!==null)?
    labPlot(data,'x',[['original',t('Вход|Input|输入'),'points'],['fit',sum],['white',white],['flicker','1/f'],['lorentz','Lorentz']],
     'log₁₀(f / Hz)','log₁₀(S / (A²/Hz))'):'<p>'+t('Входной спектр равен нулю.|The input spectrum is zero.|输入频谱为零。')+'</p>')+
   labPlot(power,'logF',[['totalA2',sum],['whiteA2',white],['flickerA2','1/f'],['lorentzA2','Lorentz']],
    'log₁₀(f / Hz)','∫ S df, A²')+
   labPlot(r.rows.map(row=>({...row,logF:Math.log10(row.frequencyHz)})),
    'logF',[['residualA2PerHz',t('Остаток|Residual|残差'),'points']],'log₁₀(f / Hz)','A²/Hz');
 },
 mount(){$('contactNoisePending').textContent=''}
});
