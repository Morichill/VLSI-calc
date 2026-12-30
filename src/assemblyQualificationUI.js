'use strict';

const assemblyQualificationStatus={
 planned:'Запланирована|Planned|已计划',
 'in-progress':'В ходе испытаний|In progress|进行中',
 pending:'Ожидает наблюдений|Awaiting observations|等待观测',
 passed:'Критерии выполнены|Criteria met|满足判据',
 completed:'Завершена|Completed|已完成',
 stopped:'Остановлена|Stopped|已停止',
 blocked:'Заблокирована|Blocked|已阻止'
};

function assemblyQualificationMatrix(rows){
 const t=labText;
 const reasons={
  'criteria-met':'Условия выполнены|Requirements met|满足要求',
  'insufficient':'Недостаточно наблюдений|Insufficient observations|观测不足',
  'failure-limit':'Превышен предел отказов|Failure limit exceeded|超过失效上限',
  'previous-stop':'Остановлен предыдущий этап|Previous stage stopped|上一阶段已停止',
  'previous-incomplete':'Предыдущий этап не завершён|Previous stage incomplete|上一阶段未完成'
 };
 return rsTable(rows.map(row=>({
  [t('Этап|Stage|阶段')]:row.order+' · '+row.stage,
  [t('Группа|Group|组')]:row.group+' · '+t(row.role==='control'?'контрольная|control|对照':'испытательная|test|试验'),
  [t('Условие|Condition|条件')]:row.condition,
  [t('Температура|Temperature|温度')]:labNumber(row.temperature)+' '+(row.temperatureUnit==='degC'?'°C':'K'),
  [t('Выдержка|Exposure|暴露量')]:labNumber(row.exposure)+' '+row.exposureUnit,
  [t('Наблюдений / требуется|Observed / required|观测数 / 要求数')]:row.observed+' / '+row.minObservations,
  [t('Отказов / допускается|Failures / allowed|失效数 / 允许数')]:row.failed+' / '+row.maxFailures,
  [t('Вне зачёта|Excluded|不计入')]:row.excluded,
  [t('Статус|Status|状态')]:t(assemblyQualificationStatus[row.status]),
  [t('Причина|Reason|原因')]:t(reasons[row.reason])+(row.blockedBy?' · '+row.blockedBy:'')
 })),rows.length);
}

qualSheets.push({
 name:'assemblyQualification',qual:true,
 title:'Квалификация сборки|Assembly qualification|封装鉴定',
 hint:'Откройте протокол испытаний. Каждый этап начинается после выполнения критериев предыдущего. Лимит отказов и минимум наблюдений заданы отдельно для каждой группы.|Open a test protocol. Each stage requires the previous stage to meet its criteria. The failure limit and minimum observations are set per group.|打开试验规程。前一阶段满足判据后方可开始下一阶段。每组分别设置失效上限和最少观测数。',
 fields:[['spec','План и наблюдения · JSON|Plan and observations · JSON|计划与观测 · JSON',/*ASSEMBLY_QUALIFICATION_EXAMPLE*/'']],
 file:'spec',fileLimit:assemblyQualificationReportBytes,
 run:({spec})=>({...solveAssemblyQualification(spec),input:undefined}),
 view(r){
  const t=labText;
  const option=row=>opt(row.id,row.id+' · '+t(assemblyQualificationStatus[row.status]));
  return '<label>'+t('Партия|Lot|批次')+' <select id="assemblyQualLot">'+r.summaries.map(option).join('')+'</select></label>'+
   '<div id="assemblyQualStatus" role="status"></div><h3>'+t('Матрица условий испытаний|Test condition coverage|试验条件覆盖矩阵')+'</h3>'+
   '<div id="assemblyQualMatrix"></div><button id="assemblyQualProtocol">'+
    t('Протокол для повторного расчёта JSON|Reusable protocol JSON|可重复计算的规程 JSON')+' ↓</button>';
 },
 mount(r){
  const t=labText,select=$('assemblyQualLot');
  function paint(){
   const lot=r.summaries.find(row=>row.id===select.value),status=$('assemblyQualStatus');
   status.dataset.state=lot.status;
   status.textContent=t(assemblyQualificationStatus[lot.status])+(lot.gate?' · '+lot.gate:'');
   const matrix=$('assemblyQualMatrix');
   matrix.dataset.lot=lot.id;
   matrix.innerHTML=assemblyQualificationMatrix(r.rows.filter(row=>row.lotId===lot.id));
  }
  select.oninput=event=>{event.stopPropagation();paint()};
  paint();
  $('assemblyQualProtocol').onclick=()=>download('assembly-qualification-protocol.json',JSON.stringify(r.conditions),'application/json');
 }
});
