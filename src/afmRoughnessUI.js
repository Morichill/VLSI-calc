'use strict';

researchLab({
 name:'afmRoughness',title:'Метрики шероховатости AFM|AFM roughness metrics|AFM 粗糙度指标',
 hint:'Вычитание плоскости по маске и оценка пространственных частот.|Remove a plane over the mask and estimate spatial frequencies.|在掩膜内去除平面并估计空间频率。',
 fields:[['spec','Карта высот, шаг и маска · JSON|Height map, pixel size and mask · JSON|高度图、像素尺寸与掩膜 · JSON',/*AFM_ROUGHNESS_EXAMPLE*/'']],
 file:'spec',
 run({spec}){
  try{return solveAfmRoughness(spec)}
  catch(e){
   if(e.message!=='mask.geometry')throw e;
   throw new RangeError('Для вычитания наклона нужны неколлинеарные измерения.|Plane removal requires non-collinear measurements.|平面去除需要非共线测量点。');
  }
 },
 view(r){
  const t=labText,{width,height}=r.conditions;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height);
  const scale=Math.max(...r.rows.map(row=>Math.abs(row.correctedNm??0)));
  r.rows.forEach((row,i)=>{
   if(!row.valid)return;
   const z=scale?row.correctedNm/scale:0;
   image.data.set(z>=0?[240,Math.round(240-140*z),Math.round(240-199*z),255]:
    [Math.round(240+212*z),Math.round(240+110*z),240,255],4*i);
  });
  ctx.putImageData(image,0,0);
  const peaks=r.spectrum.slice().sort((a,b)=>a.frequencyPerUm-b.frequencyPerUm);
  const chart=peaks.length&&peaks[0].frequencyPerUm<peaks.at(-1).frequencyPerUm?
   labPlot(peaks,'frequencyPerUm',[['powerNm2',t('Спектр|Spectrum|频谱'),'points']],
    t('Частота|Frequency|频率')+' · µm⁻¹','nm²'):'';
  return '<div id="afmRoughnessSummary">'+labMetrics({
   'RMS · nm':r.rmsNm,'Sa · nm':r.saNm,
   [t('Характерный период|Dominant period|主周期')+' · µm']:r.dominantPeriodUm,
   [t('Точки|Pixels|像素')]:r.validPixels
  })+'</div><img id="afmCorrectedMap" alt="'+esc(t('Скорректированная карта высот|Corrected height map|校正高度图'))+
   '" src="'+canvas.toDataURL()+'" style="width:min(100%,360px);height:auto;image-rendering:pixelated">'+
   labMetrics({[t('Шкала карты|Map scale|图像标尺')+' · nm']:'±'+labNumber(scale)})+chart;
 }
});
