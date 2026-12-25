'use strict';

deviceLab({
 name:'diodeFeedback',title:'Силовой диод · саморазогрев|Power diode · self-heating|功率二极管 · 自热',
 hint:'Прямая ветвь I–V, резистивная нагрузка и один тепловой узел. Температурные кривые интерполируются в пределах таблицы.|Forward I–V, resistive load and one thermal node. Temperature curves are interpolated within the table.|正向 I–V、电阻负载和单热节点。仅在温度表内插值。',
 fields:[['spec','Нагрузка, температура и I–V · JSON|Load, temperature and I–V · JSON|负载、温度和 I–V · JSON',/*DIODE_FEEDBACK_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="diodeFeedbackPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('diodeFeedbackPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveDiodeFeedback(spec)}catch(e){
   const messages={
    'non-isolated equilibrium':'Целый интервал температур в равновесии. Измените питание или тепловое сопротивление.|An entire temperature interval is in equilibrium. Change the supply or thermal resistance.|整个温度区间处于平衡。请改变电源或热阻。',
    'too many equilibria':'Слишком много рабочих точек. Сократите диапазон или число шагов по напряжению.|Too many operating points. Reduce the voltage range or number of samples.|工作点过多。请缩小电压范围或减少采样点。'
   };
   throw new RangeError(messages[e.message]??e.message);
  }
 },
 view(r){
  const t=labText;
  const labels={stable:'Устойчивые|Stable|稳定',unstable:'Неустойчивые|Unstable|不稳定',neutral:'Предельные|Marginal|临界'};
  const counts=Object.fromEntries(Object.keys(labels).map(key=>[t(labels[key]),r.rows.filter(row=>row.state===key).length]));
  const data=[...r.sweep,...r.rows.map(row=>({supplyV:row.supplyV,[row.state]:row.currentA}))];
  const series=Object.entries(labels).map(([key,label])=>[key,t(label),'points']);
  const missing=r.sweep.filter(v=>!v.equilibria).length;
  const table=r.rows.slice(0,200).map(row=>({'U, V':row.supplyV,'VD, V':row.diodeV,'I, A':row.currentA,
   'T, K':row.temperatureK,'P, W':row.powerW,[t('Ветка|Branch|分支')]:t(labels[row.state]),
   [t('Граница таблицы|Table limit|表格边界')]:row.atDomainLimit?t('Да|Yes|是'):'—'}));
  return '<div id="diodeFeedbackSummary">'+labMetrics({...counts,'Tmax, K':r.maxTemperatureK,...(missing?
   {[t('U без равновесия|U without equilibrium|无平衡的电压点')]:missing}:{})})+'</div>'+
   (missing?'<p role="status">'+t('Для отмеченных напряжений стационарная точка отсутствует в заданном диапазоне температур.|For the counted supply voltages there is no equilibrium in the specified temperature range.|这些电源电压在指定温度范围内无平衡点。')+'</p>':'')+
   labPlot(data,'supplyV',[['isothermalCurrentA',t('Изотерма|Isothermal|等温')],...series],'U, V','I, A')+
   '<div id="diodeFeedbackPoints">'+(table.length?rsTable(table,200):'')+'</div>'+
   (r.rows.length>200?'<p>'+t('Полная таблица доступна в экспорте.|The full table is available in the export.|可导出完整表格。')+'</p>':'');
 },
 mount(){$('diodeFeedbackPending').textContent=''}
});
