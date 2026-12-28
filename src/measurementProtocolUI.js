'use strict';

researchLab({
 name:'measurementProtocol',title:'Протокол измерения и модель|Measurement protocol and model|测量记录与模型',
 hint:'Проверка полноты протокола и невязка измерения с расчётом.|Check protocol completeness and report the measurement residual.|检查记录完整性并报告测量与计算残差。',
 fields:[['spec','Протокол · JSON|Protocol · JSON|记录 · JSON',/*MEASUREMENT_PROTOCOL_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return {...solveMeasurementProtocol(spec),input:undefined}},
 view(r){
  const t=labText,{conditions:c}=r,[row]=r.rows;
  const labels={
   'missing-reference':'Эталон отсутствует|Reference missing|缺少参考标准',
   'missing-calibration':'Калибровка отсутствует|Calibration missing|缺少校准',
   'missing-calculation':'Ссылка на расчёт отсутствует|Calculation reference missing|缺少计算引用',
   'instrument-mismatch':'Калибровка относится к другой установке|Calibration instrument differs|校准仪器不匹配',
   'reference-mismatch':'Калибровка относится к другому эталону|Calibration reference differs|校准标准不匹配',
   'calibration-date':'Дата измерения вне срока калибровки|Measurement date outside calibration validity|测量不在校准有效期',
   'specimen-mismatch':'Образцы различаются|Specimens differ|样品不匹配',
   'quantity-mismatch':'Величины различаются|Quantities differ|物理量不匹配',
   'unit-mismatch':'Единицы различаются|Units differ|单位不匹配'
  };
  const status=r.status==='ready'?t('Протокол заполнен|Protocol complete|记录完整'):t('Не проверено|Unverified|未核实');
  return '<div id="measurementProtocolSummary">'+labMetrics({
   [t('Статус|Status|状态')]:status,
   [t('Установка|Instrument|仪器')]:c.instrument.id,
   [t('Измерено|Measured|实测')+' · '+row.unit]:row.measured,
   [t('Расчёт|Predicted|预测')+' · '+row.predictedUnit]:row.predicted,
   [t('Невязка|Residual|残差')+' · '+row.unit]:row.residual
  })+'</div>'+(r.blockers.length?'<ul id="measurementProtocolBlockers">'+
    r.blockers.map(code=>'<li>'+t(labels[code])+'</li>').join('')+'</ul>':'');
 }
});
