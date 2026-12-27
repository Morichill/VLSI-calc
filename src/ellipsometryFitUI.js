'use strict';

researchLab({
 name:'ellipsometryFit',title:'Толщина по эллипсометрии|Ellipsometry thickness fit|椭偏膜厚拟合',
 hint:'Один прозрачный слой. Совместная подгонка толщины и коэффициента Коши A по нескольким углам.|One transparent layer. Fit thickness and Cauchy A jointly across incidence angles.|单层透明膜，联合多入射角拟合厚度及柯西系数 A。',
 fields:[['spec','Спектры, углы и модель · JSON|Spectra, angles and model · JSON|光谱、角度和模型 · JSON',/*ELLIPSOMETRY_FIT_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return solveEllipsometryFit(spec)},
 view(r){
  const t=labText,{fit}=r;
  const summary=labMetrics({
   [t('Толщина|Thickness|厚度')+' · nm']:fit.thicknessNm,'Cauchy A':fit.cauchyA,
   'Cauchy B · µm²':fit.cauchyBUm2,'χ²':fit.chi2,
   [t('Корреляция d, A|d, A correlation|d 与 A 相关性')]:fit.correlation
  });
  const plots=r.anglesDeg.map(angle=>{
   const rows=r.rows.filter(row=>row.angleDeg===angle).sort((a,b)=>a.wavelengthNm-b.wavelengthNm);
   if(rows.length<2)return '';
   return labPlot(rows,'wavelengthNm',[['residualPsiDeg','Ψ'],['residualDeltaDeg','Δ']],
    t('Длина волны|Wavelength|波长')+' · nm',angle+'° · '+t('Остатки|Residuals|残差')+' · °');
  }).join('');
  const warning=fit.ambiguous?'<p role="status">'+t('Проверьте неоднозначность по альтернативам, границам и корреляции.|Check alternatives, bounds and correlation for ambiguity.|请检查备选解、边界及相关性。')+'</p>':'';
  return '<div id="ellipsometryFitSummary">'+summary+'</div>'+warning+
   '<div id="ellipsometryFitResiduals">'+plots+'</div>'+rsTable(r.alternatives);
 }
});
