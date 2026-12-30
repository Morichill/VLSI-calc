'use strict';

const preliminaryForecastTitle='Режим предварительного прогноза|Prediction before experiment|实验前预测';
const preliminaryForecastLabels={
 increasing:'Рост|Increasing|上升',decreasing:'Убывание|Decreasing|下降',
 flat:'Плато|Flat|恒定',peak:'Внутренний максимум|Interior maximum|内部极大值',
 valley:'Внутренний минимум|Interior minimum|内部极小值',mixed:'Несколько изменений направления|Multiple reversals|多次方向反转'
};

function preliminaryForecastView(report){
 const t=labText,{prediction}=report.conditions,c=report.comparison,m=report.model;
 const status=c.matches?t('Тенденция совпала|Trend matched|趋势一致'):t('Тенденция отличается|Trend differed|趋势不同');
 const baseline=prediction.experiment,model=lessonModels[baseline.mode];
 const changed=c.changed.length?'<p role="status">'+t(
  'Условия расчёта изменились. Исходный прогноз сохранён.|Calculation conditions changed. The original prediction is retained.|计算条件已更改，原始预测已保留。')+'</p>':'';
 return '<div id="preliminaryForecastSummary" data-trend="'+c.observedTrend+'" data-matches="'+c.matches+
  '" data-changed="'+c.changed.join(',')+'">'+labMetrics({
   [t('Ожидание|Prediction|预测')]:t(preliminaryForecastLabels[prediction.trend]),
   [t('Расчёт|Observed trend|计算趋势')]:t(preliminaryForecastLabels[c.observedTrend]),
   [t('Сопоставление|Comparison|对比')]:status
  })+'</div>'+changed+'<p><b>'+t('Условия исходного прогноза|Original prediction conditions|原始预测条件')+'</b> · '+
  esc(t(model[0])+' · '+model[1]+' '+labNumber(baseline.start)+' … '+labNumber(baseline.end))+
  ' · '+t('Интервалы|Intervals|区间数')+' '+baseline.intervals+'</p>'+
  '<div id="preliminaryForecastPlot">'+labPlot(report.rows,'x',[['y',m.yLabel]],m.xLabel,m.yLabel,NaN)+'</div>';
}

function openPreliminaryForecast(){
 const name='preliminaryForecast',t=labText;
 const example=JSON.parse(/*PRELIMINARY_FORECAST_EXAMPLE*/'{}');
 let source=example.source,prediction=null;
 const lowerBound=Math.min(...lessonModels.map(model=>model[3]));
 const upperBound=Math.max(...lessonModels.map(model=>model[4]));
 function field(key){return $(name+'_'+key)}
 function showDomain(reset=false){
  const [,x,y,min,max,fixed]=lessonModels[Number(field('mode').value)];
  for(const key of ['start','end']){
   field(key).min=min;field(key).max=max;
  }
  if(reset){field('start').value=min;field('end').value=max}
  $('preliminaryForecastDomain').textContent=x+' · '+min+' … '+max+' → '+y+' · '+fixed;
 }
 function lockFields(){
  field('question').readOnly=field('hypothesis').readOnly=!!prediction;
  field('trend').disabled=!!prediction;
  $('sheetRun').textContent=prediction?t('Пересчитать опыт|Recalculate experiment|重新计算实验'):
   t('Зафиксировать и рассчитать|Record and calculate|记录并计算');
 }
 labSheet({
  name,title:preliminaryForecastTitle,course:true,manual:true,
  hint:'Запишите гипотезу до расчёта. После фиксации можно менять условия опыта и возвращаться к первоначальному прогнозу.|Record a hypothesis before calculating. After recording it, you can vary the experiment and refer back to the original prediction.|计算前记录假设。记录后可以改变实验条件并保留原始预测。',
  fields:[
   ['question','Вопрос|Question|问题',t('Как изменится MTF при проходе через плоскость фокуса?|How does MTF change across the focal plane?|MTF 如何随离开焦平面的距离变化？')],
   ['hypothesis','Гипотеза|Hypothesis|假设',''],
   ['trend','Ожидаемая тенденция|Expected trend|预期趋势',[['','—'],...Object.entries(preliminaryForecastLabels)]],
   ['mode','Учебная модель|Teaching model|教学模型',lessonModels.map(([label],i)=>[String(i),label])],
   ['start','Начало диапазона|Range start|区间起点',example.experiment.start,lowerBound,upperBound],
   ['end','Конец диапазона|Range end|区间终点',example.experiment.end,lowerBound,upperBound],
   ['intervals','Интервалы|Intervals|区间数',example.experiment.intervals,8,128]
  ],
  run(p){
   const experiment={mode:Number(p.mode),start:p.start,end:p.end,intervals:p.intervals};
   const response=prediction??{hypothesis:p.hypothesis,trend:p.trend,experiment};
   const record={format:preliminaryForecastFormat,source,question:p.question,experiment,prediction:response};
   return {...solvePreliminaryForecast(JSON.stringify(record)),input:undefined};
  },
  view:preliminaryForecastView,
  mount(r){prediction=r.conditions.prediction;lockFields()},
  setup({calculate,invalidate}){
   const text=document.createElement('p');text.id='preliminaryForecastDomain';
   $('sheetRun').parentElement.before(text);
   field('mode').value=example.experiment.mode;
   showDomain();
   field('mode').onchange=()=>showDomain(true);
   lockFields();
   const picker=document.createElement('input');
   picker.type='file';picker.accept='.json';picker.id='preliminaryForecastOpen';
   picker.setAttribute('aria-label',t('Открыть опыт JSON|Open experiment JSON|打开实验 JSON'));
   $('sheetRun').after(picker);
   picker.onchange=async()=>{
    const file=picker.files[0];if(!file)return;
    try{
     if(file.size>preliminaryForecastBytes)throw new RangeError('size');
     const data=readPreliminaryForecast(await file.text());
     if(!picker.isConnected||picker.files[0]!==file)return;
     source=data.source;prediction=data.prediction;
     field('question').value=data.question;
     field('hypothesis').value=prediction?.hypothesis??'';
     field('trend').value=prediction?.trend??'';
     for(const [key,value] of Object.entries(data.experiment))field(key).value=value;
     showDomain();
     lockFields();
     if(prediction)calculate();else invalidate();
    }catch(error){
     if(!picker.isConnected||picker.files[0]!==file)return;
     invalidate();
     $('sheetError').textContent=t('Ошибка открытия опыта|Cannot open experiment|无法打开实验')+' · '+error.message;
    }finally{
     if(picker.isConnected&&picker.files[0]===file)picker.value='';
    }
   };
  }
 });
}

courseLab({name:'preliminaryForecast',title:preliminaryForecastTitle,open:openPreliminaryForecast});
