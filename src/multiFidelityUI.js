'use strict';

researchLab({
 name:'multiFidelity',title:'Многоуровневая проверка модели|Multi-fidelity model verification|多保真模型验证',
 hint:'Сопоставьте два ряда расчётов в одних единицах. Поправка доступна только на пересечении диапазонов.|Compare solver outputs in matching units. The correction is available on the shared interval.|比较相同单位的计算结果。修正仅适用于共同区间。',
 fields:[['spec','Результаты решателей и контрольные точки · JSON|Solver outputs and checkpoints · JSON|求解结果及验证点 · JSON',/*MULTI_FIDELITY_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return solveMultiFidelity(spec)},
 view(r){
  const t=labText,{axis,quantity,fast,detailed,process}=r.conditions;
  const interval=r.overlap?r.overlap.map(v=>labNumber(v)).join(' … ')+' '+axis.unit:t('нет|none|无');
  const x=axis.name+' · '+axis.unit,y=quantity.name+' · '+quantity.unit;
  const quick=t('Быстрый|Fast|快速');
  const reference=t('Опорный|Reference|参考');
  const corrected=t('С поправкой|Corrected|修正后');
  const check=t('Контроль|Check|验证');
  const correction=t('Поправка|Correction|修正量');
  const metrics={
   [t('Условия|Conditions|条件')]:process,
   [quick]:fast.id,[reference]:detailed.id,
   [t('Интервал поправки|Correction range|修正区间')]:interval,
   [t('Проверено точек|Checkpoints compared|已比较的验证点')]:r.validation.compared+' / '+r.validation.total,
   [quick+' RMSE · '+quantity.unit]:r.validation.fastRMSE,
   [corrected+' RMSE · '+quantity.unit]:r.validation.correctedRMSE
  };
  const overview=labPlot(r.rows,'x',[['fast',quick],['detailed',reference],['corrected',corrected],['check',check,'points']],x,y);
  const delta=r.overlap?labPlot(r.rows,'x',[['correction',correction,r.anchors.length===1?'points':undefined]],x,'Δ '+y):
   '<p role="status">'+t('Диапазоны двух решателей не пересекаются.|The solver ranges do not overlap.|两个求解器的区间无交集。')+'</p>';
  const rows=r.rows.map(row=>({[x]:row.x,[quick]:row.fast,[reference]:row.detailed,
   [correction]:row.correction,[corrected]:row.corrected,[check]:row.check}));
  return '<div id="multiFidelitySummary">'+labMetrics(metrics)+'</div>'+overview+
   '<div id="multiFidelityDelta">'+delta+'</div><div id="multiFidelityRows">'+rsTable(rows,rows.length)+'</div>';
 }
});
