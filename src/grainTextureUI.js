'use strict';

coatingLab({
 name:'grainTexture',title:'Рост зёрен и текстура|Grain growth and texture|晶粒长大与织构',
 hint:'Модель размерных групп с нормировкой объёма. Характеристики зёрен и границ оцениваются статистически.|Volume-normalized cohort model. Grain and boundary properties are statistical estimates.|体积归一化的晶粒群模型。晶粒和晶界特征为统计估算。',
 fields:[['spec','Распределение и отжиг · JSON|Distribution and anneal · JSON|分布与退火 · JSON',/*GRAIN_TEXTURE_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="grainTexturePending" role="status"></p>');
  const pending=$('grainTexturePending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveGrainTexture(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,last=r.rows.at(-1),{frames,binEdgesNm}=r.distribution,n=binEdgesNm.length-1;
  const map=frames.map((frame,i)=>{
   const x=i?(frame.timeS+frames[i-1].timeS)/2:0;
   const next=i+1<frames.length?(frame.timeS+frames[i+1].timeS)/2:last.timeS;
   return frame.countFractions.map((f,j)=>f?'<rect x="'+(480*x/last.timeS)+'" y="'+(n-1-j)+'" width="'+
    (480*(next-x)/last.timeS)+'" height="1" fill="#176f9c" opacity="'+f+'"/>':'').join('');
  }).join('');
  const orientations=r.conditions.orientations.map(({id})=>[id,' ('+id.slice(1)+')']);
  return '<div id="grainTextureSummary">'+labMetrics({
   'D, nm':last.meanDiameterNm,'S/V, nm⁻¹':r.boundary.densityNmInv,
   ...Object.fromEntries(orientations.map(([key,label])=>[label,last[key]]))
  })+'</div>'+
   '<figure style="max-width:620px"><figcaption>'+t('Доля зёрен по размеру и времени|Grain size fraction over time|晶粒尺寸分数随时间变化')+'</figcaption>'+
   '<svg id="grainTextureMap" width="100%" viewBox="0 0 480 '+n+'" style="height:140px;background:#e8eef4" preserveAspectRatio="none">'+map+'</svg>'+
   '<small>D: 0 … '+labNumber(binEdgesNm.at(-1))+' nm · t: 0 … '+labNumber(last.timeS)+' s</small></figure>'+
   labPlot(r.rows,'timeS',orientations,'t, s','1')+rsTable(r.boundary.pairs);
 },
 mount(){$('grainTexturePending').textContent=''}
});
