'use strict';

function radialAnnealMap(rows,key,label){
 const values=rows.map(row=>row[key]),lo=Math.min(...values),hi=Math.max(...values);
 const n=rows.length-1,parts=[];
 for(let i=n;i>=0;i--){
  const u=hi===lo ? .5 : (values[i]-lo)/(hi-lo),r=84*(i+.5)/(n+.5);
  parts.push('<circle cx="112" cy="112" r="'+r+'" fill="hsl('+(215-175*u)+' 72% '+(35+25*u)+'%)"/>');
 }
 return '<figure style="margin:0;max-width:250px;flex:1 1 190px"><figcaption>'+esc(label)+'</figcaption>'+
  '<svg viewBox="0 0 224 224" role="img" aria-label="'+esc(label)+'">'+parts.join('')+'</svg>'+
  '<small>'+esc(labNumber(lo)+' … '+labNumber(hi))+'</small></figure>';
}

const radialAnnealSheet={
 name:'radialAnneal',transport:true,title:'Неоднородная термообработка|Nonuniform annealing|非均匀退火',
 hint:'Осевая симметрия. Температура интерполируется по времени и по квадрату радиуса. Термобюджет выражен во времени при опорной температуре.|Axisymmetric wafer. Temperature is interpolated in time and squared radius. Budget is equivalent time at the reference temperature.|轴对称晶圆。温度按时间及半径平方插值。热预算以参考温度下的等效时间表示。',
 fields:[['spec','Профили центра и края · JSON|Center and edge profiles · JSON|中心及边缘剖面 · JSON',/*RADIAL_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="radialAnnealPending" role="status"></p>');
  const pending=$('radialAnnealPending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveRadialAnneal(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,first=r.rows[0],last=r.rows.at(-1);
  return '<div id="radialAnnealMaps">'+labMetrics({
   'Tref, K':r.conditions.referenceK,
   [t('Центр, с|Center, s|中心，秒')]:first.equivalentS,
   [t('Край, с|Edge, s|边缘，秒')]:last.equivalentS
  })+'<div style="display:flex;flex-wrap:wrap;gap:14px">'+
    radialAnnealMap(r.rows,'temperatureK',t('Конечная температура, K|Final temperature, K|最终温度，K'))+
    radialAnnealMap(r.rows,'equivalentS',t('Эквивалентное время, с|Equivalent time, s|等效时间，秒'))+
   '</div></div>'+rsTable(r.rows);
 },
 mount(){$('radialAnnealPending').textContent=''}
};
