'use strict';

researchLab({
 name:'detectionLimits',title:'Контроль предела обнаружения|Detection-limit control|检出限控制',
 hint:'Оценка среднего при заданном σ с учётом отсчётов ниже порога и выше диапазона.|Estimate the mean at a known σ using readings below detection and above range.|在已知 σ 下估计均值，纳入低于检出限和超量程的读数。',
 fields:[['spec','Каналы и типы наблюдений · JSON|Channels and observation types · JSON|通道和观测类型 · JSON',/*DETECTION_LIMITS_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return solveDetectionLimits(spec)},
 setup({result}){
  rsButton('detectionLimitsInput','JSON наблюдений ↓|Observations JSON ↓|观测 JSON ↓',()=>{
   const current=result();
   if(current)download('detection-observations.json',JSON.stringify(current.conditions),'application/json');
  });
 },
 view(r){
  const t=labText;
  const labels=[t('Измерено|Measured|实测'),t('Ниже порога|Below detection|低于检出限'),t('Выше диапазона|Above range|高于量程')];
  const sections=r.summary.map(s=>{
   const rows=r.rows.filter(row=>row.channel===s.id).map(row=>({...row,below:row.censor==='left'?row.upper:null,
    above:row.censor==='right'?row.lower:null,estimate:s.mean}));
   // A duplicate position at the right margin lets the common chart display a single observation.
   if(rows.length===1)rows.push({index:2,estimate:s.mean});
   const chart=labPlot(rows,'index',[
    ['value',labels[0],'points'],['below',labels[1],'points'],['above',labels[2],'points'],
    ['estimate',t('Среднее|Mean|均值')]],t('Отсчёт|Reading|读数'),s.unit);
   const values=labMetrics({
    [labels[0]]:s.counts.exact,[labels[1]]:s.counts.left,[labels[2]]:s.counts.right,
    [t('Оценка среднего|Estimated mean|估计均值')+' · '+s.unit]:s.mean
   });
   return '<section><h3>'+esc(s.id)+'</h3>'+values+
    (s.mean===null?'<p role="status">'+t('При цензурировании только с одной стороны конечная оценка среднего отсутствует.|One-sided censoring alone gives no finite mean estimate.|仅有单侧删失时无有限均值估计。')+'</p>':'')+chart+'</section>';
  });
  return '<div id="detectionLimitsSummary">'+sections.join('')+'</div>';
 }
});
