'use strict';

const falseAlarmSplits={
 calibration:'Подбор|Calibration|校准',
 validation:'Проверка|Validation|验证'
};
const falseAlarmLabels={
 falseAlarmRate:'Ложные тревоги|False alarms|误报',
 missRate:'Пропуски|Misses|漏检'
};

function falseAlarmRule(row,comparison,unit){
 if(row.rule==='all')return labText('Всегда тревога|Always alarm|始终报警');
 if(row.rule==='none')return labText('Без тревог|Never alarm|从不报警');
 const sign=comparison==='>='?'≥':'≤';
 return sign+' '+labNumber(row.threshold)+' · '+unit;
}

function falseAlarmChart(report,split){
 const t=labText,{curve,selection}=report;
 const x=index=>65+653*index/(curve.length-1),y=rate=>190-148*rate;
 const ticks=Array.from({length:5},(_,i)=>{
  const yy=y(i/4);
  return '<path d="M65 '+yy+'H718" stroke="#d8e3ec"/><text x="54" y="'+(yy+4)+'" text-anchor="end">'+(25*i)+'%</text>';
 }).join('');
 const nTicks=Math.min(7,curve.length);
 const labels=Array.from({length:nTicks},(_,i)=>{
  const index=Math.round(i*(curve.length-1)/(nTicks-1)),row=curve[index];
  const caption=row.threshold===null?t(row.rule==='all'?'Все|All|全部':'Нет|None|无'):labNumber(row.threshold,4);
  return '<text x="'+x(index)+'" y="215" text-anchor="middle">'+esc(caption)+'</text>';
 }).join('');
 const chosenX=x(selection.index);
 const series=Object.keys(falseAlarmLabels).map((field,i)=>{
  const color=labColors[i+1];
  const path=curve.map((row,j)=>j?'H'+x(j)+'V'+y(row[split][field]):'M'+x(0)+' '+y(row[split][field])).join('');
  const selected=selection[split][field];
  const title=t(falseAlarmLabels[field])+' · '+(100*selected).toLocaleString(['ru','en','zh'][lang],{maximumFractionDigits:2})+'%';
  return '<path data-series="'+field+'" d="'+path+'" stroke="'+color+'" stroke-width="2.2" fill="none"'+
   (i?' stroke-dasharray="6 3"':'')+'/><circle data-metric="'+field+'" data-rate="'+selected+'" cx="'+chosenX+
   '" cy="'+y(selected)+'" r="5" fill="#fff" stroke="'+color+'" stroke-width="2"><title>'+esc(title)+'</title></circle>'+
   '<text x="'+(80+265*i)+'" y="23" fill="'+color+'">'+esc((i?'┄ ':'━ ')+t(falseAlarmLabels[field]))+'</text>';
 }).join('');
 const axis=t('Пороги в порядке ужесточения|Thresholds from permissive to strict|阈值从宽松到严格');
 return '<svg id="falseAlarmChart" data-split="'+split+'" role="img" aria-label="'+
  esc(t(falseAlarmSplits[split])+' · '+axis)+'" viewBox="0 0 770 246" width="100%" style="max-height:335px;font-size:13px" fill="currentColor">'+
  ticks+'<path d="M'+chosenX+' 35V190" stroke="#687582" stroke-dasharray="3 3"/>'+series+labels+
  '<text x="390" y="239" text-anchor="middle">'+esc(axis+' · '+report.conditions.score.unit)+'</text></svg>';
}

sortSheets.push({
 name:'falseAlarmThreshold',sorting:true,
 title:'Контроль ложных тревог|False alarm threshold|误报阈值',
 hint:'Откройте размеченные партии. Цена ошибок определяет порог на партиях подбора. Отдельные партии проверки оценивают выбранный порог.|Open labeled lots. Error costs select the threshold on the calibration lots. Separate validation lots assess the selected threshold.|打开已标注批次。按误报和漏检代价在校准批次选择阈值，再用独立批次验证。',
 fields:[['spec','Партии и стоимость ошибок · JSON|Lots and error costs · JSON|批次与错误代价 · JSON',/*FALSE_ALARM_EXAMPLE*/'']],
 file:'spec',fileLimit:falseAlarmReportBytes,
 run({spec}){
  try{return {...solveFalseAlarmThreshold(spec),input:undefined}}
  catch(error){
   if(/^lots\.(calibration|validation)\.classes$/.test(error.message)){
    const split=error.message.split('.')[1];
    throw new RangeError(labText(falseAlarmSplits[split])+' · '+labText(
     'Требуются годные и отказавшие изделия.|Both good and failed devices are required.|需要合格件和失效件。')+' '+error.message);
   }
   throw error;
  }
 },
 view(r){
  const t=labText,{score,source,costs}=r.conditions,{selection}=r;
  const metrics=Object.keys(falseAlarmSplits).map(split=>{
   const data=selection[split],counts=r.partitions[split];
   return {
    [t('Выборка|Split|数据集')]:t(falseAlarmSplits[split]),
    [t('Партии|Lots|批次')]:counts.lots.join(', '),
    [t('Ложные тревоги / годные|False alarms / good|误报 / 合格')]:data.falseAlarms+' / '+counts.good,
    [t('Пропуски / отказавшие|Misses / failed|漏检 / 失效')]:data.misses+' / '+counts.failed,
    [t('Цена на изделие|Cost per device|每件代价')+' · '+costs.unit]:data.meanCost
   };
  });
  return '<div id="falseAlarmSummary" data-rule="'+selection.rule+'" data-threshold="'+(selection.threshold??'')+
   '" data-validation-fa="'+selection.validation.falseAlarms+'" data-validation-misses="'+selection.validation.misses+'">'+labMetrics({
    [t('Источник|Source|来源')]:source.id+' · '+source.revision,
    [t('Измерение|Measurement|测量')]:score.id,
    [t('Выбранное правило|Selected rule|选定规则')]:falseAlarmRule(selection,r.comparison,score.unit)
   })+'</div>'+rsTable(metrics,2)+
   '<label>'+t('Кривые по выборке|Curves by split|数据集曲线')+' <select id="falseAlarmSplit">'+
   Object.entries(falseAlarmSplits).map(([key,label])=>opt(key,t(label))).join('')+'</select></label>'+
   '<div id="falseAlarmCurve"></div><button id="falseAlarmConfig">'+
   t('Конфигурация порога JSON|Threshold configuration JSON|阈值配置 JSON')+' ↓</button>';
 },
 mount(r){
  const select=$('falseAlarmSplit');
  const paint=()=>$('falseAlarmCurve').innerHTML=falseAlarmChart(r,select.value);
  select.oninput=event=>{event.stopPropagation();paint()};
  paint();
  $('falseAlarmConfig').onclick=()=>{
   const {format,method,comparison,conditions,partitions,selection}=r;
   download('false-alarm-threshold-config.json',JSON.stringify({format,method,comparison,conditions,partitions,selection}),'application/json');
  };
 }
});
