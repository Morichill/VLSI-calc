'use strict';

researchLab({
 name:'simsDepth',title:'Разрешение SIMS по глубине|SIMS depth resolution|SIMS 深度分辨率',
 hint:'Калибровка времени распыления по меткам глубины и свёртка профиля с откликом прибора.|Calibrate sputter time with depth anchors and convolve the profile with the instrument response.|按深度标记校准溅射时间，并将剖面与仪器响应卷积。',
 fields:[['spec','Точки калибровки и профиль · JSON|Calibration anchors and profile · JSON|校准点和剖面 · JSON',/*SIMS_DEPTH_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return solveSimsDepth(spec)},
 view(r){
  const t=labText;
  const undersampled=r.conditions.sigmaNm>0&&r.fwhmNm<2*r.stepNm;
  return '<div id="simsDepthSummary">'+labMetrics({
   [t('Точек|Points|点数')]:r.rows.length,[t('Шаг глубины|Depth step|深度步长')+' · nm']:r.stepNm,
   'FWHM · nm':r.fwhmNm
  })+'</div>'+(undersampled?'<p role="status">'+t('На FWHM приходится меньше двух шагов сетки.|FWHM spans less than two grid steps.|半高全宽小于两个网格步长。')+'</p>':'')+
   '<div id="simsDepthPlot">'+labPlot(r.rows,'depthNm',[
    ['truePerCm3',t('Исходный|Input profile|输入剖面')],['expectedPerCm3',t('Ожидаемый SIMS|Expected SIMS|预期 SIMS')]],
    t('Глубина|Depth|深度')+' · nm','cm⁻³')+'</div>';
 }
});
