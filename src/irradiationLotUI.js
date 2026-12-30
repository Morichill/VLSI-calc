'use strict';

function irradiationLotPlot(result,focus){
 const t=labText,unit=result.units.measurement;
 const values=result.rows.flatMap(row=>[row.before,row.after]).filter(Number.isFinite);
 if(!values.length)return '<p role="status">'+t('Числовых измерений нет.|No numeric observations.|没有数值观测。')+'</p>';
 const min=Math.min(...values),max=Math.max(...values);
 const pad=max===min?Math.max(Math.abs(min)*.05,1e-12):(max-min)*.07;
 const lo=min-pad,hi=max+pad,x0=180,x1=624;
 const y=v=>247-207*(v-lo)/(hi-lo);
 const tickLabel=(x,pos,label,anchor='middle')=>'<text x="'+x+'" y="'+pos+'" text-anchor="'+anchor+
  '" fill="currentColor">'+esc(label)+'</text>';
 const guides=Array.from({length:5},(_,i)=>{
  const v=lo+(hi-lo)*i/4,pos=y(v);
  return '<path d="M92 '+pos+'H694" stroke="#d8e3ec"/>'+tickLabel(84,pos+4,labNumber(v,5),'end');
 }).join('');
 const before=t('До облучения|Before irradiation|辐照前'),after=t('После облучения|After irradiation|辐照后');
 const label=t('Индивидуальные траектории образцов|Individual sample trajectories|单个样本变化轨迹');
 const layer=result.rows.filter(row=>(!focus||row.sampleId===focus)&&(row.before!==null||row.after!==null));
 function entry(row){
  const valid=row.kind==='paired';
  const color=row.flagged?'#bb471d':valid?'#1858a5':'#687582';
  const opacity=focus||result.rows.length<=40||row.flagged?1:.42;
  const title=row.sampleId+' · '+before+' '+(row.before===null?'—':labNumber(row.before))+
   ' → '+after+' '+(row.after===null?'—':labNumber(row.after))+' '+unit;
  const point=(x,value)=>value===null?'':'<circle cx="'+x+'" cy="'+y(value)+'" r="'+(focus?5:3.2)+
   '" fill="'+(valid?color:'#fff')+'" stroke="'+color+'" stroke-width="1.5"/>';
  const line=valid?'<line x1="'+x0+'" y1="'+y(row.before)+'" x2="'+x1+'" y2="'+y(row.after)+
   '" stroke="'+color+'" stroke-width="'+(row.flagged||focus?'2.6':'1.4')+'"'+(row.flagged?' stroke-dasharray="6 3"':'')+'/>':'';
  return '<g data-sample="'+esc(row.sampleId)+'" data-kind="'+row.kind+'" data-flagged="'+(row.flagged===true)+
   '" opacity="'+opacity+'"><title>'+esc(title)+'</title>'+line+point(x0,row.before)+point(x1,row.after)+'</g>';
 }
 return '<svg id="irradiationLotPlot" role="img" aria-label="'+esc(label)+
  '" viewBox="0 0 760 280" width="100%" style="max-height:350px;color:inherit;font-size:13px">'+guides+
  '<path d="M'+x0+' 32V247M'+x1+' 32V247" stroke="#a9bacc"/>'+
  tickLabel(20,19,unit,'start')+tickLabel(x0,271,before)+tickLabel(x1,271,after)+
  layer.filter(row=>!row.flagged).map(entry).join('')+layer.filter(row=>row.flagged).map(entry).join('')+'</svg>'+
  '<small>'+t('Пунктир · возможный выброс, пустой круг · одиночный замер|Dashed · potential outlier, open circle · unpaired observation|虚线 · 潜在异常值，空心圆 · 未配对观测')+'</small>'+
  (layer.length?'':'<p role="status">'+t('Для выбранного образца нет числовых измерений.|The selected sample has no numeric observations.|所选样本没有数值观测。')+'</p>');
}

radSheets.push({
 name:'irradiationLot',rad:true,
 title:'Влияние облучения на разброс партии|Irradiation and lot variability|辐照对批次离散性的影响',
 hint:'Загрузите паспорт облучения и два набора измерений. Для сопоставления используется идентификатор образца.|Load the irradiation passport and two measurement sets. Samples are matched by identifier.|加载辐照记录和两组测量。样本按 ID 配对。',
 fields:[['spec','Партия до и после · JSON|Lot before and after · JSON|批次前后测量 · JSON',/*IRRADIATION_LOT_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>({...solveIrradiationLot(spec),input:undefined}),
 view(r){
  const t=labText,{source,irradiation,lotId,measurement}=r.conditions,{counts,summary}=r;
  const unit=r.units.measurement;
  const kinds={
   paired:'Пара|Pair|配对','before-only':'Только до|Before only|仅辐照前',
   'after-only':'Только после|After only|仅辐照后','missing-both':'Нет замеров|Both missing|均缺失'
  };
  const labels=[t('До|Before|辐照前'),t('После|After|辐照后'),t('Изменение|Change|变化')];
  const distribution=[summary.before,summary.after,summary.delta].filter(Boolean).map((stat,i)=>({
   [t('Выборка|Sample|样本')]:labels[i],N:stat.n,
   [t('Среднее|Mean|均值')+' · '+unit]:stat.mean,
   [t('Медиана|Median|中位数')+' · '+unit]:stat.median,
   [t('СКО|SD|标准差')+' · '+unit]:stat.sd
  }));
  const detail=r.rows.map(row=>({
   [t('Образец|Sample|样本')]:row.sampleId,
   [labels[0]+' · '+unit]:row.before,[labels[1]+' · '+unit]:row.after,['Δ · '+unit]:row.delta,
   [t('Сопоставление|Match|匹配')]:t(kinds[row.kind]),
   [t('Причина до|Before reason|辐照前缺失原因')]:row.beforeReason,
   [t('Причина после|After reason|辐照后缺失原因')]:row.afterReason,
   [t('Оценка выброса|Outlier score|异常评分')]:row.score,
   [t('Метка|Flag|标记')]:row.flagged?t('Возможный выброс|Potential outlier|潜在异常值'):''
  }));
  const options=opt('',t('Все образцы|All samples|所有样本'))+r.rows.map(row=>opt(row.sampleId,row.sampleId)).join('');
  const warning=r.measurementsChanged?'<p role="status">'+t(
   'Температура или смещение при измерении различаются. Сравнение включает влияние этих условий.|Measurement temperature or bias changed. The comparison includes those conditions.|测量温度或偏置发生变化。比较包含这些条件的影响。')+'</p>':'';
  const empty=!counts.paired?'<p id="irradiationLotNoPairs" role="status">'+t(
   'Полных пар нет. Сохранились отдельные измерения и пропуски.|No complete pairs. Individual readings and missing entries are retained.|无完整配对。保留单独观测与缺失记录。')+'</p>':'';
  const screening={
   'zero-mad':'MAD равно нулю. Модифицированная z-оценка недоступна.|MAD is zero. Modified z-scores are unavailable.|MAD 为零，无法计算修正 z 评分。',
   'insufficient-pairs':'Для оценки выбросов нужны минимум три пары.|At least three pairs are needed for outlier screening.|异常值筛查至少需要三个配对。'
  };
  const noScreen=r.screening.status!=='ok'?'<small>'+t(screening[r.screening.status])+'</small>':'';
  return '<div id="irradiationLotSummary" data-pairs="'+counts.paired+'" data-flagged="'+counts.flagged+
   '" data-median="'+(summary.delta?.median??'')+'">'+labMetrics({
    [t('Источник|Source|来源')]:source.id+' · '+source.revision,
    [t('Партия|Lot|批次')]:lotId,[t('Величина|Quantity|物理量')]:measurement.id,
    [t('Кампания|Campaign|试验批次')]:irradiation.campaign,
    ['Gy('+r.units.absorber+')']:r.doseGy,
    [t('Полные пары|Complete pairs|完整配对')]:counts.paired,
    [t(kinds['before-only'])]:counts.beforeOnly,[t(kinds['after-only'])]:counts.afterOnly,[t(kinds['missing-both'])]:counts.missingBoth,
    [t('Возможные выбросы|Potential outliers|潜在异常值')]:counts.flagged,
    [t('Изменение СКО · |Change in SD · |标准差变化 · ')+unit]:summary.sdChange
   })+'</div>'+empty+warning+noScreen+'<div id="irradiationLotDistribution">'+rsTable(distribution,3)+'</div>'+
   '<label>'+t('Образец|Sample|样本')+' <select id="irradiationLotSample">'+options+'</select></label>'+
   '<div id="irradiationLotChart"></div><details><summary>'+
   t('Пары и потерянные наблюдения|Pairs and missing observations|配对与缺失观测')+'</summary>'+
   '<div id="irradiationLotPairs">'+rsTable(detail,detail.length)+'</div></details>'+
   '<button id="irradiationLotInputs">'+t('Паспорт и измерения JSON|Passport and observations JSON|记录与测量 JSON')+' ↓</button>';
 },
 mount(r){
  const select=$('irradiationLotSample');
  const paint=()=>$('irradiationLotChart').innerHTML=irradiationLotPlot(r,select.value);
  select.oninput=event=>{event.stopPropagation();paint()};
  paint();
  $('irradiationLotInputs').onclick=()=>download('irradiation-lot-observations.json',JSON.stringify(r.conditions),'application/json');
 }
});
