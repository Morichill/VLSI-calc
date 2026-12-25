'use strict';

deviceLab({
 name:'photodiodeAC',title:'Фотодиод · малый сигнал|Photodiode · small signal|光电二极管 · 小信号',
 hint:'Источник фототока на узле перехода. Rₛ соединяет его с нагрузкой. Паразитные ёмкости относятся к одному из двух узлов.|Photocurrent source at the junction. Rₛ connects it to the load. Parasitic capacitors shunt either node.|光电流源位于结节点。Rₛ 连接负载。寄生电容并联在两个节点之一。',
 fields:[['spec','C–V, паразитные ветви и нагрузка · JSON|C–V, parasitics and load · JSON|C–V、寄生支路及负载 · JSON',/*PHOTODIODE_AC_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="photodiodeACPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('photodiodeACPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solvePhotodiodeAC(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,p=r.point;
  const data=r.rows.map(row=>({...row,logF:Math.log10(row.frequencyHz)}));
  const table=r.contributions.map(row=>({
   [t('Ветвь|Branch|支路')]:row.id,
   [t('Узел|Node|节点')]:row.node==='junction'?t('Переход|Junction|结') : t('Выход|Output|输出'),
   'C, pF':row.capacitancePf,'Δ|Z|, dB':row.lossDb,
   [t('Полоса без ветви, Гц|Bandwidth without branch, Hz|移除支路的带宽，Hz')]:row.bandwidthWithoutHz
  }));
  return '<div id="photodiodeACSummary">'+labMetrics({'Vr, V':r.conditions.reverseBiasV,'Cj, pF':r.junctionPf,'Z(0), Ω':r.dcOhm,
   'f₋₃dB, Hz':r.bandwidthHz,'f, Hz':p.frequencyHz,'|Z|, Ω':p.magnitudeOhm,'φ, °':p.phaseDeg})+'</div>'+
   labPlot(data,'logF',[['relativeDb',t('Амплитуда|Magnitude|幅度')]],'log₁₀(f / Hz)','dB',Math.log10(p.frequencyHz))+
   labPlot(data,'logF',[['phaseDeg',t('Фаза|Phase|相位')]],'log₁₀(f / Hz)','°',Math.log10(p.frequencyHz))+
   (table.length?'<h4>'+t('Изменение при исключении каждой ветви|Effect of removing each branch|逐个移除支路的影响')+'</h4>'+
    '<div id="photodiodeACBranches">'+rsTable(table)+'</div>':'');
 },
 mount(){$('photodiodeACPending').textContent=''}
});
