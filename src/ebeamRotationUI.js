'use strict';

coatingLab({
 name:'ebeamRotation',title:'Электронно-лучевое напыление · вращение|E-beam deposition · rotation|电子束沉积 · 旋转',
 hint:'Точечный источник, прямые лучи и неподвижная маска. Сравнение для одинакового времени экспозиции.|Point source, straight rays and fixed mask. Both profiles use the same exposure time.|点源、直线射线与固定遮罩，两条剖面曝光时间相同。',
 fields:[['spec','Источник, держатель и маска · JSON|Source, holder and mask · JSON|源、夹具和遮罩 · JSON',/*EBEAM_ROTATION_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="ebeamRotationPending" role="status"></p>');
  const pending=$('ebeamRotationPending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveEbeamRotation(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,still=t('Без вращения|Stationary|静止'),rotating=t('При вращении|Rotating|旋转');
  const max=Math.max(...r.rows.map(row=>Math.abs(row.differenceNm)));
  return '<div id="ebeamRotationSummary">'+labMetrics({
   [t('Обороты|Turns|圈数')]:r.turns,'max |Δh|, nm':max
  })+'</div>'+
   labPlot(r.rows,'xMm',[['stationaryNm',still],['rotatingNm',rotating]],'x, mm','nm',0)+
   rsTable([r.rows[0],r.rows[Math.floor(r.rows.length/2)],r.rows.at(-1)])+
   '<button id="ebeamTurnsCSV">'+t('История оборотов CSV ↓|Rotation history CSV ↓|旋转历史 CSV ↓')+'</button>';
 },
 mount(r){
  $('ebeamRotationPending').textContent='';
  $('ebeamTurnsCSV').onclick=()=>matCurveCSV('ebeam-rotation-history.csv',r.history);
 }
});
