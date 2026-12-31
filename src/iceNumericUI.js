'use strict';

iceAuditLab({
 name:'iceNumeric',title:'Сверка численных процедур Win386|Win386 numerical procedure comparison|Win386 数值过程校验',
 hint:'Сопоставьте слова состояния из контрольного прогона и текущие результаты. Ошибка накапливается раздельно по единицам.|Compare captured reference state words and current values. Errors accumulate separately by unit.|比较捕获的参考状态字和当前值。误差按单位分别累积。',
 example:/*ICE_NUMERIC_EXAMPLE*/'',fileLimit:iceNumericReportLimit,
 run:compareIceNumerics,
 view(r){
  const t=labText,f=r.firstFailure,labels={exact:t('Точно|Exact|精确'),
   rounded:t('Одинаковые REAL*4|Same REAL*4|相同 REAL*4'),'within-tolerance':t('В допуске|Within tolerance|在容限内'),
   different:t('Расхождение|Different|有差异')};
  const metrics=[['Единица|Unit|单位','Отсчёты|Samples|样本','Макс. |Max. |最大值','Σ abs(Δ)','RMS Δ'],
   r.statistics.map(s=>[s.unit,s.count,labNumber(s.max),labNumber(s.sumAbs),labNumber(s.rms)])];
  return '<p id="iceNumericSummary" data-first="'+(f?.address??'none')+'">'+
   (f?t('Первое расхождение|First difference|首个差异')+' '+f.step+' · '+f.address:t('Расхождений вне допуска нет|No differences outside tolerance|无超出容限的差异'))+
   '</p>'+iceAuditTable('iceNumericTotals',...metrics)+
   iceAuditTable('iceNumericFields',['Шаг|Step|步骤','Адрес|Address|地址','Единица|Unit|单位','Эталон|Reference|参考',
    'Текущая|Current|当前','Δ','Итог|Outcome|结果'],r.rows.slice(0,200).map(p=>[p.step,p.address,p.unit,
     labNumber(p.reference),labNumber(p.actual),labNumber(p.delta),labels[p.status]]))+
   '<button id="saveIceNumericRecipe">'+t('Сохранить минимальный рецепт|Save minimal recipe|保存最小配方')+' ↓</button>';
 },
 mount(r){$('saveIceNumericRecipe').onclick=()=>download('win386-numeric.ice',r.conditions.recipe)}
});
