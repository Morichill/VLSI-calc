'use strict';

const multiSegregationSheet={
 name:'multiSegregation',transport:true,title:'Многослойная сегрегация|Multilayer segregation|多层偏析',
 hint:'K = C справа / C слева. Границы движутся линейно. Внешние границы закрыты.|K = right / left concentration. Interfaces move linearly. Outer boundaries are closed.|K 为右侧与左侧浓度之比。界面线性移动，外边界封闭。',
 fields:[['spec','Слои и границы · JSON|Layers and interfaces · JSON|分层与界面 · JSON',/*MULTISEG_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="multiSegPending" role="status"></p>');
  const pending=$('multiSegPending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{
   const report=solveMultiSegregation(spec);
   return {...report,rows:report.history};
  }catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,n=r.conditions.interfaces.length,last=r.history.slice(-n);
  const keys=Array.from({length:n},(_,i)=>'x'+(i+1));
  const timeline=[{t:0,...Object.fromEntries(keys.map((key,i)=>[key,r.initialBoundariesUm[i+1]]))}];
  for(let offset=0;offset<r.history.length;offset+=n){
   timeline.push({t:r.history[offset].timeS,...Object.fromEntries(keys.map((key,i)=>[key,r.history[offset+i].positionUm]))});
  }
  return '<div id="multiSegBalance" data-interfaces="'+n+'">'+labMetrics({
   'Q₀, cm⁻²':fmt(r.totalInitialDose,9),'Q(t), cm⁻²':fmt(r.totalFinalDose,9)
  })+rsTable(r.balance.map(({layer,material,initialDose,finalDose,transfer,residual})=>({
   [t('Слой|Layer|层')]:layer,material,'Q₀, cm⁻²':initialDose,'Q(t), cm⁻²':finalDose,'∫J dt, cm⁻²':transfer,'ΔQ, cm⁻²':residual
  })))+'</div>'+
   '<div id="multiSegInterfaces">'+rsTable(last.map(i=>({
    [t('Граница|Interface|界面')]:i.interface,'x, µm':i.positionUm,'C₋, cm⁻³':i.leftCm3,'C₊, cm⁻³':i.rightCm3,
    'C₊ − C₋, cm⁻³':i.jumpCm3,K:i.ratio,'J, cm⁻²/s':i.flux
   })))+'</div>'+labPlot(timeline,'t',keys.map(k=>[k,k]),'t, s','x, µm');
 },
 mount(){$('multiSegPending').textContent=''}
};
