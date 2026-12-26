'use strict';

researchLab({
 name:'waferRegistration',title:'Совмещение карт пластины|Wafer map registration|晶圆图配准',
 hint:'Оцените сдвиг, поворот и масштаб по парным меткам с заданным допуском.|Estimate translation, rotation and scale from paired marks with a residual tolerance.|使用成对标记和残差容差估计平移、旋转和缩放。',
 fields:[['spec','Парные метки и ориентация осей · JSON|Paired marks and axis conventions · JSON|成对标记与坐标轴约定 · JSON',/*WAFER_REGISTRATION_EXAMPLE*/'']],
 file:'spec',
 run({spec}){
  try{return solveWaferRegistration(spec)}
  catch(error){
   if(error.message!=='consensus')throw error;
   throw new RangeError('Не найдено согласованное большинство меток в заданном допуске.|No consistent majority of marks within the tolerance.|容差范围内未找到一致的多数标记。');
  }
 },
 view(r){
  const t=labText,{coordinates:unit}=r.units,{transform,uncertainty}=r;
  const yes=t('Принята|Accepted|接受'),no=t('Исключена|Excluded|排除');
  const data=r.rows.map(row=>({mark:row.mark,accepted:row.inlier?row.residual:null,
   rejected:row.inlier?null:row.residual,tolerance:r.conditions.tolerance}));
  const metrics=labMetrics({
   [t('Меток принято|Marks accepted|接受标记')]:uncertainty.inlierCount+' / '+r.rows.length,
   [t('Поворот|Rotation|旋转')+' · °']:transform.rotationDeg,
   [t('Масштаб|Scale|比例')]:transform.scale,
   [t('Сдвиг X|Shift X|X 平移')+' · '+unit]:transform.translation[0],
   [t('Сдвиг Y|Shift Y|Y 平移')+' · '+unit]:transform.translation[1],
   [t('Станд. ошибка поворота|Rotation SE|旋转标准误差')+' · °']:uncertainty.rotationSE,
   [t('Станд. ошибка масштаба|Scale SE|比例标准误差')]:uncertainty.scaleSE,
   [t('Станд. ошибка в центре|Center SE|中心标准误差')+' · '+unit]:uncertainty.centerSE
  });
  const plot=labPlot(data,'mark',[['accepted',yes,'points'],['rejected',no,'points'],
   ['tolerance',t('Допуск|Tolerance|容差')]],t('Номер метки|Mark number|标记编号'),
   t('Остаток|Residual|残差')+' · '+unit);
  const rows=r.rows.map(row=>({
   [t('Метка|Mark|标记')]:row.id,[t('Статус|Status|状态')]:row.inlier?yes:no,
   ['Δx · '+unit]:row.residualX,['Δy · '+unit]:row.residualY,
   ['|Δ| · '+unit]:row.residual,[t('Станд. ошибка координаты|Position SE|坐标标准误差')+' · '+unit]:row.positionSE
  }));
  return '<div id="waferRegistrationSummary">'+metrics+'</div><div id="waferRegistrationResiduals">'+plot+
   '</div><div id="waferRegistrationRows">'+rsTable(rows,rows.length)+'</div>';
 }
});
