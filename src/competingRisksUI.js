'use strict';

function competingRiskPlots(result,id){
 const timeUnit=result.units.time,horizon=result.conditions.horizon;
 const steps=[{time:0,S:1,cif:0,upper:0}];
 for(const row of result.rows){
  const cif=row['cif_'+id];
  steps.push({...steps.at(-1),time:row.time},
   {time:row.time,S:row.survival,cif,upper:Math.min(1,cif+row.cif_unknown)});
 }
 const lower=labText('Оценка|Estimate|估计'),upper=labText('С неизвестными|Including unknown|含未知原因');
 const lines=id==='unknown'?[['cif',lower]]:[['cif',lower],['upper',upper]];
 return labPlot(steps,'time',lines,'t · '+timeUnit,'CIF',horizon);
}

qualSheets.push({
 name:'competingRisks',qual:true,title:'Конкурирующие механизмы отказа|Competing failure mechanisms|竞争失效机制',
 hint:'Загрузите отдельные наблюдения. При отказе причина может быть неизвестной. Прерванное наблюдение задаётся как цензура.|Load individual observations. A failure may have an unknown cause. Mark interrupted follow-up as censored.|加载单项观测。失效原因可以未知。随访中止标记为删失。',
 fields:[['spec','Наблюдения · JSON|Observations · JSON|观测 · JSON',/*COMPETING_RISKS_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>({...solveCompetingRisks(spec),input:undefined}),
 view(r){
  const t=labText,{horizon,causes,source}=r.conditions,time=r.units.time;
  const labels=[...causes,{id:'unknown',label:t('Неизвестная причина|Unknown cause|未知原因')}];
  const options=labels.map(c=>opt(c.id,c.label)).join('');
  const summary=r.summary.map(({id,cif,share,upper,observed},i)=>({
   [t('Причина|Cause|原因')]:labels[i].label,
   'CIF':cif,[t('Верхняя граница|Upper bound|上界')]:upper,
   [t('Доля накопленного риска|Share of cumulative risk|累积风险占比')]:share===null?null:labNumber(100*share)+'%',
   [t('События за всё время|Events over full follow-up|随访期间事件')]:observed
  }));
  const counts=r.counts;
  const empty=r.horizonSurvival===1?
   '<p role="status">'+t('К заданному сроку отказов нет.|No failures by the selected time.|选定时限内无失效。')+'</p>':'';
  const survival=[{time:0,S:1}];
  for(const row of r.rows)survival.push({time:row.time,S:survival.at(-1).S},{time:row.time,S:row.survival});
  const audit=r.rows.slice(0,20).map(row=>({
   ['t · '+time]:row.time,[t('Под риском|At risk|风险集')]:row.atRisk,
   [t('Отказы|Failures|失效')]:row.failures,[t('Без причины|Unknown|原因未知')]:row.event_unknown,
   [t('Цензура|Censored|删失')]:row.censored
  }));
  const limits=counts.unknown?'<p>'+t('Верхняя граница относит все отказы с неизвестной причиной к одному механизму.|The upper bound assigns every unknown-cause failure to a single mechanism.|上界将所有原因未知的失效归入同一机制。')+'</p>':'';
  return '<div id="competingRiskSummary" data-survival="'+r.horizonSurvival+'">'+labMetrics({
   [t('Источник|Source|来源')]:source.id+' · '+source.revision,
   ['t · '+time]:horizon,'S(t)':r.horizonSurvival,[t('Отказы|Failures|失效')]:counts.failed,
   [t('Цензура|Censored|删失')]:counts.censored,[t('Причина неизвестна|Unknown cause|未知原因')]:counts.unknown
  })+'</div>'+empty+'<div id="competingRiskShares">'+rsTable(summary,summary.length)+'</div>'+limits+
   '<h4>'+t('Вероятность безотказной работы|Failure-free probability|无失效概率')+'</h4>'+
   '<div id="competingRiskSurvival">'+labPlot(survival,'time',[['S','S(t)']],'t · '+time,'1',horizon)+'</div>'+
   '<label>'+t('Причина для графика|Cause to plot|绘图原因')+' <select id="competingRiskCause">'+options+'</select></label>'+
   '<div id="competingRiskCurve"></div>'+
   '<details><summary>'+t('Первые 20 строк риска и цензуры|First 20 risk and censoring rows|前 20 行风险与删失记录')+
   '</summary>'+rsTable(audit)+'</details>'+
   '<button id="competingRiskInputSave">'+t('Наблюдения JSON|Observations JSON|观测 JSON')+' ↓</button>';
 },
 mount(r){
  const select=$('competingRiskCause');
  function plot(){$('competingRiskCurve').innerHTML=competingRiskPlots(r,select.value)}
  select.oninput=event=>{event.stopPropagation();plot()};
  plot();
  $('competingRiskInputSave').onclick=()=>download('competing-risk-observations.json',JSON.stringify(r.conditions),'application/json');
 }
});
