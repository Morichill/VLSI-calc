'use strict';

deviceLab({
 name:'modelCorners',title:'Параметрические углы|Parametric corners|参数工艺角',
 hint:'Выбор углов по хвостам выборки. TT сохраняет номинал. Модель NMOS Level 1 с нагрузочной ёмкостью.|Choose corners against sampled tails. TT preserves nominal parameters. NMOS Level 1 with a capacitive load.|按样本尾部选择工艺角，TT 为标称值。带负载电容的 NMOS Level 1 模型。',
 fields:[['spec','Распределения, цели и ревизия · JSON|Distributions, targets and revision · JSON|分布、目标及版本 · JSON',/*MODEL_CORNERS_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="modelCornersPending" role="status"></p>');
  $('sheetRoot').addEventListener('input',()=>{
   $('modelCornersPending').textContent=labText('Запустите расчёт для новых данных.|Calculate for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveModelCorners(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,labels={currentA:'Id, A',delayS:'t, s',energyJ:'E, J'};
  const tail={low:'Нижний|Lower|下尾',high:'Верхний|Upper|上尾'};
  const table=r.references.map(s=>({[t('Параметр|Metric|指标')]:labels[s.metric],
   [t('Хвост|Tail|尾部')]:t(tail[s.tail]),p:s.probability,[t('Эталон|Reference|参考值')]:s.reference,
   '±':s.toleranceValue,[t('Покрытие|Coverage|覆盖')]:s.coveredBy.join(', ')||t('Пропущен|Missed|未覆盖')}));
  const graphs=[...new Set(r.references.map(s=>s.metric))].map(metric=>{
   const data=r.ensemble.map(({index,outputs})=>({index,value:outputs[metric]}));
   for(const s of r.references.filter(s=>s.metric===metric))data.push({index:s.referenceIndex,[s.coveredBy.length?'covered':'missed']:s.reference});
   for(const c of r.rows)data.push({index:c.sampleIndex,corner:c[metric]});
   return labPlot(data,'index',[['value',t('Выборка|Sample|样本'),'points'],['corner',t('Угол|Corner|工艺角'),'points'],
    ['covered',t('Покрыт|Covered|已覆盖'),'points'],['missed',t('Пропущен|Missed|未覆盖'),'points']],
    t('Номер образца|Sample index|样本编号'),labels[metric]);
  }).join('');
  return '<div id="modelCornersSummary">'+labMetrics({[t('Углы|Corners|工艺角')]:r.rows.length,
   [t('Покрыто|Covered|已覆盖')]:r.covered,[t('Пропущено|Missed|未覆盖')]:r.references.length-r.covered,
   [t('Ревизия|Revision|版本')]:r.conditions.revision})+'</div>'+
   '<div class="measureTools"><button id="modelCornersSpice" type="button">SPICE ↓</button></div>'+
   '<div id="modelCornersCoverage">'+rsTable(table)+'</div>'+graphs+
   '<div id="modelCornersModels">'+rsTable(r.rows.map(row=>({id:row.id,'Vth, V':row.thresholdV,'β, A/V²':row.betaAV2,
    'C, pF':row.loadPf,'Id, A':row.currentA,'t, s':row.delayS,'E, J':row.energyJ})))+'</div>';
 },
 mount(r){
  $('modelCornersPending').textContent='';
  $('modelCornersSpice').onclick=()=>download('vlsi-corners-'+r.conditions.revision+'.lib',r.spice);
 }
});
