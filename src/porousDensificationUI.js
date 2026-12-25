'use strict';

coatingLab({
 name:'porousDensification',title:'Уплотнение пористых плёнок|Porous film densification|多孔薄膜致密化',
 hint:'Масса твёрдой фазы постоянна. Усадка при закреплении идёт по толщине, свободная усадка изотропна.|Solid mass is conserved. Clamped films shrink through thickness and free films shrink isotropically.|固相质量守恒。夹持薄膜沿厚度收缩，自由薄膜各向同性收缩。',
 fields:[['spec','Плёнка и программа отжига · JSON|Film and anneal program · JSON|薄膜与退火程序 · JSON',/*DENSIFICATION_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="densificationPending" role="status"></p>');
  const pending=$('densificationPending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solvePorousDensification(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText;
  return '<div id="densificationSummary">'+labMetrics({
   'φ':r.layer.porosity,'h, nm':r.layer.thicknessNm,'ρ, g/cm³':r.layer.bulkDensityGcm3,
   [t('Интервал калибровки, K|Calibration range, K|标定范围，K')]:r.calibration.minK+'…'+r.calibration.maxK
  })+(r.calibration.extrapolated?'<p role="status">'+
    t('Есть температуры вне диапазона калибровки.|Some temperatures are outside the calibration range.|部分温度超出标定范围。')+'</p>':'')+'</div>'+
   labPlot(r.rows,'timeS',[['porosity','φ'],['shrinkage',t('Усадка по толщине|Thickness shrinkage|厚度收缩')]],'t, s','1')+
   labPlot(r.rows,'timeS',[['thicknessNm','h']],'t, s','nm')+
   '<button id="densificationLayer">densified-layer.json ↓</button>';
 },
 mount(r){
  $('densificationPending').textContent='';
  $('densificationLayer').onclick=()=>download('densified-layer.json',JSON.stringify({
   format:'VLSI.densified-layer/1',units:r.units,layer:r.layer,calibration:r.calibration,conditions:r.conditions
  },null,2)+'\n','application/json');
 }
});
