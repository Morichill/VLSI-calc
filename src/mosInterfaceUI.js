'use strict';

deviceLab({
 name:'mosInterface',title:'МОП · интерфейсные состояния|MOS interface states|MOS 界面态',
 hint:'Одна постоянная времени ловушек. Малосигнальный отклик носителей инверсии заморожен. Остатки рассчитываются в точках введённых наблюдений.|Single trap time constant and frozen inversion AC response. Residuals use the supplied observation points.|单一陷阱时间常数，反型载流子交流响应冻结。残差按输入观测点计算。',
 fields:[['spec','Параметры и наблюдения · JSON|Inputs and observations · JSON|参数和观测 · JSON',/*MOS_INTERFACE_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="mosInterfacePending" role="status"></p>');
  const pending=$('mosInterfacePending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveMosInterface(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,f=r.conditions.frequenciesHz,n=f.length,curves=f.map((v,i)=>['f'+i,v+' Hz']);
  const data=[];
  for(let i=0;i<r.rows.length;i+=n){
   data.push({x:r.rows[i].voltageV,base:r.rows[i].baselineFcm2,...Object.fromEntries(curves.map(([key],j)=>
    [key,r.rows[i+j].capacitanceFcm2]))});
  }
  return '<div id="mosInterfaceSummary">'+labMetrics({'Cox, F/cm²':r.oxideCapacitanceFcm2,'Vfb, V':r.flatbandV,
   'T, K':r.conditions.temperatureK})+'</div>'+
   labPlot(data,'x',[['base',t('Без ловушек|No traps|无陷阱')],...curves],'Vg, V','F/cm²')+
   '<div id="mosInterfaceResiduals">'+(r.residuals.length?rsTable(r.residuals):
    '<p>'+t('Наблюдения не заданы.|No observations supplied.|未提供观测数据。')+'</p>')+'</div>';
 },
 mount(){$('mosInterfacePending').textContent=''}
});
