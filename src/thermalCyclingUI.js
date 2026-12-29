'use strict';

function thermalHistogram(result){
 const t=labText,total=result.counts.totalCycles,max=Math.max(1,...result.histogram.map(bin=>bin.count));
 const captions=[
  'Амплитуда · K|Amplitude · K|振幅 · K','Диапазон ΔT · K|Range ΔT · K|温差范围 ΔT · K',
  'Полные|Full|全循环','Половины|Halves|半循环','Экв. циклы|Equivalent cycles|等效循环',
  'Доля|Share|占比'
 ];
 const interval=(lo,hi)=>'['+labNumber(lo)+', '+(hi===null?'∞':labNumber(hi))+')';
 const headers=captions.map(v=>'<th scope="col">'+esc(t(v))+'</th>').join('');
 const rows=result.histogram.map(bin=>{
  const amplitude=interval(bin.lowK,bin.highK),range=interval(2*bin.lowK,bin.highK===null?null:2*bin.highK);
  const fraction=(100*bin.share).toLocaleString(['ru','en','zh'][lang],{maximumFractionDigits:2})+'%';
  return '<tr data-low="'+bin.lowK+'" data-count="'+bin.count+'"><th scope="row">'+amplitude+'</th><td>'+range+
   '</td><td>'+bin.full+'</td><td>'+bin.half+'</td><td><meter min="0" max="'+max+
   '" value="'+bin.count+'" aria-label="'+esc(t(captions[0])+' '+amplitude+' · '+t(captions[4]))+'"></meter> '+
   labNumber(bin.count)+'</td><td>'+(total?fraction:'—')+'</td></tr>';
 }).join('');
 return '<div style="overflow:auto"><table id="thermalCycleHistogram"><thead><tr>'+headers+
  '</tr></thead><tbody>'+rows+'</tbody></table></div>';
}

qualSheets.push({
 name:'thermalCycling',qual:true,title:'Профиль термоциклирования|Thermal cycling profile|温度循环曲线',
 hint:'Загрузите временной ряд в JSON. Пропуски разрывают профиль. Метод дождя считает полные и половинные циклы. Амплитуда равна ΔT/2.|Load a JSON time series. Gaps split the profile. Rainflow counts full and half cycles. Amplitude is ΔT/2.|加载 JSON 时间序列。缺测点会分割曲线。雨流计数包含全循环和半循环，振幅为 ΔT/2。',
 fields:[['spec','Профиль · JSON|Profile · JSON|曲线 · JSON',/*THERMAL_CYCLING_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>({...solveThermalCycling(spec),input:undefined}),
 view(r){
  const t=labText,c=r.counts;
  const state=c.totalCycles?'':
   '<p role="status">'+t('В непрерывных участках нет перепадов температуры.|No temperature swings in the continuous segments.|连续区段中没有温度变化。')+'</p>';
  const durations=r.dwells.reduce((sum,d)=>sum+d.durationS,0);
  return '<div id="thermalCycleSummary">'+labMetrics({
   [t('Профиль|Profile|曲线')]:r.profile.source.id+' · '+r.profile.source.revision,
   [t('Экв. циклы|Equivalent cycles|等效循环')]:c.totalCycles,
   [t('Участки|Segments|区段')]:c.segments,[t('Пропуски|Missing values|缺测点')]:c.missingSamples,
   [t('Длинные паузы между отсчётами|Long sampling gaps|长采样间隔')]:c.gapSplits,
   [t('Выдержки|Dwells|保温')]:r.profile.dwell.mode==='none'?null:r.dwells.length,
   [t('Длительность выдержек · с|Dwell time · s|保温时间 · s')]:r.profile.dwell.mode==='none'?null:durations
  })+'</div>'+state+thermalHistogram(r)+
   '<details><summary>'+t('Первые 20 выделенных циклов|First 20 identified ranges|前 20 个循环范围')+'</summary>'+
   rsTable(r.rows.slice(0,20).map(({segment,firstS,secondS,rangeK,amplitudeK,meanK,count})=>({
    [t('Участок|Segment|区段')]:segment,'t₁ · s':firstS,'t₂ · s':secondS,'ΔT · K':rangeK,
    'ΔT/2 · K':amplitudeK,'T̄ · K':meanK,[t('Вес|Count|权重')]:count
   })))+'</details>'+
   '<button id="thermalCycleProfileSave">'+t('Профиль JSON|Profile JSON|曲线 JSON')+' ↓</button>';
 },
 mount(r){$('thermalCycleProfileSave').onclick=()=>download('thermal-profile.json',JSON.stringify(r.profile),'application/json')}
});
