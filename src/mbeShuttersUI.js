'use strict';

coatingLab({
 name:'mbeShutters',title:'MBE · переключение заслонок|MBE shutter switching|MBE 快门切换',
 hint:'Постоянные калиброванные потоки Si и Ge, задержка и переход первого порядка. Состав оценивается по осевшему потоку в каждом временном интервале.|Constant calibrated Si and Ge fluxes, delay and first-order response. Composition is estimated from delivered flux in each interval.|使用恒定标定的 Si 和 Ge 通量、延迟及一阶响应，按时间区间内沉积通量估算组成。',
 fields:[['spec','Потоки и программа · JSON|Fluxes and program · JSON|通量及程序 · JSON',/*SHUTTER_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="mbeShuttersPending" role="status"></p>');
  const pending=$('mbeShuttersPending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{
   const report=solveMbeShutters(spec);
   return {...report,rows:report.history};
  }catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,nominal=t('Номинальный xGe|Nominal xGe|名义 xGe'),actual=t('С учётом заслонок xGe|With shutters xGe|考虑快门的 xGe');
  const layers=r.layers.map(l=>({[t('Слой|Layer|层')]:l.name||t('После закрытия|After closure|关闭后'),
   't₀, s':l.startS,'t₁, s':l.endS,'ML':l.toMl-l.fromMl,[nominal]:l.nominalGeFraction,[actual]:l.actualGeFraction}));
  const samples=r.history.map(i=>({t:(i.startS+i.endS)/2,nominal:i.nominalGeFraction,actual:i.actualGeFraction}));
  let graph='';
  if(samples.some(v=>v.nominal!==null||v.actual!==null)){
   graph=labPlot(samples,'t',[['nominal',nominal],['actual',actual]],'t, s','xGe',r.layers[0].endS);
  }
  const boundaries=r.history.filter((row,i)=>i>0&&row.layer!==r.history[i-1].layer&&row.layer<=r.conditions.layers.length);
  return '<div id="mbeShutterLayers">'+rsTable(layers)+'</div>'+graph+
   '<div id="mbeShutterInterfaces"><p>'+t('Первые интервалы после переключения|First intervals after switching|切换后的首个区间')+'</p>'+
   rsTable(boundaries.map(row=>({'t, s':row.startS,[nominal]:row.nominalGeFraction,[actual]:row.actualGeFraction})))+'</div>';
 },
 mount(){$('mbeShuttersPending').textContent=''}
});
