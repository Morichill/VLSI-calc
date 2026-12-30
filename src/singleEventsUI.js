'use strict';

function singleEventBands(result){
 const t=labText,rows=result.rows;
 const lo=rows[0].lowLET,hi=rows.at(-1).highLET;
 const top=Math.max(...rows.map(row=>row.ratePerS+row.stdPerS));
 const x=value=>86+(value-lo)*664/(hi-lo);
 const y=value=>183-151*value/(top||1);
 const label=t('Вклад интервалов LET и стандартная неопределённость|LET-band contributions and standard uncertainty|LET 区间贡献与标准不确定度');
 const graphics=rows.map(row=>{
  const a=x(row.lowLET),b=x(row.highLET);
  const title='LET '+labNumber(row.lowLET)+'–'+labNumber(row.highLET)+' · '+labNumber(row.ratePerS)+' ± '+labNumber(row.stdPerS)+' s⁻¹';
  const base='<rect x="'+a+'" y="32" width="'+(b-a)+'" height="151" fill="#e8edf2"/>';
  if(row.verifiedLowLET===null)return '<g data-band="'+row.band+'"><title>'+esc(title)+'</title>'+base+'</g>';
  const left=x(row.verifiedLowLET),right=x(row.verifiedHighLET),mid=(left+right)/2;
  const high=y(row.ratePerS+row.stdPerS),low=y(Math.max(0,row.ratePerS-row.stdPerS));
  const outline='<rect x="'+left+'" y="32" width="'+(right-left)+'" height="151" fill="#f3f8fc"/>';
  const value='<rect x="'+left+'" y="'+y(row.ratePerS)+'" width="'+(right-left)+'" height="'+Math.max(1,183-y(row.ratePerS))+'" fill="#1858a5"/>';
  const error=row.stdPerS>0?'<path d="M'+mid+' '+high+'V'+low+'M'+(mid-4)+' '+high+'h8M'+(mid-4)+' '+low+'h8" stroke="#861e25" fill="none"/>':'';
  return '<g data-band="'+row.band+'" data-rate="'+row.ratePerS+'" data-std="'+row.stdPerS+'"><title>'+esc(title)+'</title>'+
   base+outline+value+error+'</g>';
 }).join('');
 const ticks=[0,1,2,3,4].map(i=>{
  const v=lo+(hi-lo)*i/4,pos=x(v);
  return '<path d="M'+pos+' 183v5" stroke="currentColor"/><text x="'+pos+'" y="204" text-anchor="middle" fill="currentColor">'+
   labNumber(v,4)+'</text>';
 }).join('');
 return '<svg id="singleEventBands" role="img" aria-label="'+esc(label)+
  '" viewBox="0 0 808 236" width="100%" style="max-height:300px;color:inherit;font-size:13px">'+graphics+ticks+
  '<path d="M86 32v151h664" stroke="currentColor" fill="none"/>'+
  '<text x="78" y="185" text-anchor="end" fill="currentColor">0</text>'+
  (top?'<text x="78" y="37" text-anchor="end" fill="currentColor">'+labNumber(top)+'</text>':'')+
  '<text x="14" y="18" fill="currentColor">s⁻¹</text><text x="418" y="225" text-anchor="middle" fill="currentColor">LET · MeV·cm²/mg</text></svg>'+
  '<small>'+t('Столбцы · частота, отметки · ±1σ, серый фон · вне проверенного LET|Bars · rate, whiskers · ±1σ, grey · outside verified LET|柱形 · 频率，误差线 · ±1σ，灰色 · 超出验证 LET')+'</small>';
}

radSheets.push({
 name:'singleEvents',rad:true,
 title:'Одиночные события в чувствительном объёме|Single events in a sensitive volume|敏感体积中的单粒子事件',
 hint:'Задайте чувствительный объём, направление пучка, спектр LET и измеренные сечения для того же режима. Частота относится к одному объёму.|Enter the sensitive volume, beam direction, LET spectrum, and measured cross sections for the same conditions. The rate is per volume.|输入敏感体积、束流方向、LET 谱和同一条件下测得的截面。频率以单个体积计。',
 fields:[['spec','Геометрия, спектр и сечение · JSON|Geometry, spectrum and cross section · JSON|几何、谱和截面 · JSON',/*SINGLE_EVENTS_EXAMPLE*/'']],
 file:'spec',
 run({spec}){
  const result=solveSingleEvents(spec);
  return {...result,input:undefined,rows:result.estimate?result.rows:[],exportable:result.estimate!==null};
 },
 view(r){
  const t=labText,{source,spectrum,crossSection}=r.conditions,{estimate}=r;
  const input='<button id="singleEventInputs">'+t('Сечение и спектр JSON|Cross section and spectrum JSON|截面和谱 JSON')+' ↓</button>';
  const comparison=r.status==='partial'?'<p role="status">'+t(
   'Показана частичная частота. Часть потока лежит вне проверенного диапазона LET.|This is a partial rate. Some flux lies outside the verified LET range.|此为部分频率。部分通量超出验证 LET 范围。')+'</p>':'';
  const none=r.status==='outside'?'<p id="singleEventStatus" role="status">'+t(
   'Поток отсутствует в проверенном диапазоне LET. Частоту по заданному спектру оценить нельзя.|No flux in the verified LET range. A rate for the supplied spectrum cannot be estimated.|验证 LET 范围内没有通量，无法估计给定谱的事件频率。')+'</p>'+input:'';
  const stats={
   [t('Источник|Source|来源')]:source.id+' · '+source.revision,
   [t('Спектр|Spectrum|谱')]:spectrum.source.id+' · '+spectrum.source.revision,
   [t('Сечение|Cross section|截面')]:crossSection.source.id+' · '+crossSection.source.revision,
   [t('Событие|Event|事件')]:crossSection.event,
   [t('Проекция · см²|Projected area · cm²|投影面积 · cm²')]:r.projection.projectedCm2,
   [t('Средняя хорда · мкм|Mean chord · µm|平均弦长 · µm')]:r.projection.meanChordUm,
   [t('Проверенный LET|Verified LET|验证 LET')]:crossSection.verifiedLET.map(v=>labNumber(v)).join(' … '),
   [t('Учтённый поток|Covered flux|覆盖通量')+' · cm⁻² s⁻¹']:r.coveredFlux,
   [t('Поток за диапазоном|Excluded flux|范围外通量')+' · cm⁻² s⁻¹']:r.excludedFlux
  };
  if(!estimate)return labMetrics(stats)+none;
  const rows=r.rows.map(row=>({
   LET:labNumber(row.lowLET)+' … '+labNumber(row.highLET),
   [t('Проверенный LET|Verified LET|验证 LET')]:row.verifiedLowLET===null?null:labNumber(row.verifiedLowLET)+' … '+labNumber(row.verifiedHighLET),
   [t('Учтённый поток|Covered flux|覆盖通量')]:row.coveredFlux,
   [t('Среднее сечение · см²|Mean cross section · cm²|平均截面 · cm²')]:row.meanAreaCm2,
   [t('Вклад · с⁻¹|Contribution · s⁻¹|贡献 · s⁻¹')]:row.ratePerS,
   'σ · s⁻¹':row.stdPerS
  }));
  return '<div id="singleEventSummary" data-rate="'+estimate.ratePerS+'" data-std="'+estimate.stdPerS+'">'+labMetrics({
   ...stats,[t('Частота · с⁻¹|Rate · s⁻¹|频率 · s⁻¹')]:estimate.ratePerS,'σ · s⁻¹':estimate.stdPerS,
   '95% ↓ · s⁻¹':estimate.lowPerS,'95% ↑ · s⁻¹':estimate.highPerS
  })+'</div>'+comparison+'<details><summary>'+t('Вклад интервалов LET|LET-band contributions|LET 区间贡献')+
   '</summary>'+rsTable(rows,rows.length)+'</details>'+singleEventBands(r)+input;
 },
 mount(r){
  $('singleEventInputs').onclick=()=>download('single-event-spectrum-and-cross-section.json',JSON.stringify(r.conditions),'application/json');
 }
});
