'use strict';
const barrierExamples=JSON.parse(/*BARRIER_STUDY_EXAMPLE*/'').examples;
const barrierTitles={
 cheung:'Метод Чонга · Ni/SiC/Si|Cheung method · Ni/SiC/Si|Cheung 法 · Ni/SiC/Si',
 anneal:'Быстрый отжиг · Ni/n-Si|Rapid anneal · Ni/n-Si|快速退火 · Ni/n-Si',
 well:'Составная яма · GaAs/AlGaAs|Composite well · GaAs/AlGaAs|复合量子阱 · GaAs/AlGaAs',
 screening:'Экранирование · p-Si:B|Screening · p-Si:B|屏蔽 · p-Si:B',
 patches:'Неоднородная площадь|Parallel regions|并联区域'
};
const barrierNotes={
 cheung:'Чонг · пары [I, V] на прямой ветви. Полонский и Гайдук дают для Ni/SiC/Si 0,67 и 0,73 эВ на краях диапазона. Сверяйте обе оценки Rs. Форма ВАХ в примере синтетическая.|Cheung · forward [I, V] pairs. Palonski and Gaiduk report 0.67 and 0.73 eV at the Ni/SiC/Si endpoints. Compare both Rs estimates. Example I–V curves are synthetic.|正向 [I, V] 数据。Ni/SiC/Si 文献端点为 0.67 和 0.73 eV。比较两种 Rs 估计。示例曲线为合成数据。',
 anneal:'Соловьёв и Пилипенко · Ni/n-Si (111), 7 с. Введите [°C, Is в А]. Токи примера синтетические.|Solovyov and Pilipenko · Ni/n-Si (111), 7 s. Supply [°C, Is in A]. Example currents are synthetic.|Ni/n-Si (111)，7 秒。输入 [°C, Is (A)]。示例电流为合成值。',
 well:'Ушаков и соавт. · в примере фрагмент 22/7/25 монослоёв. Внешние слои заданы для изолированной ямы. Показаны до четырёх уровней и сдвиг при удвоении разрешения. Усиление лазера не рассчитывается.|Ushakov et al. · 22/7/25 monolayer fragment with added cladding for an isolated well. Up to four levels and shifts on grid doubling. No laser gain calculation.|22/7/25 单层片段，添加外层形成孤立阱。显示最多四个能级和网格加密后的变化。不计算激光增益。',
 screening:'Поклонский и соавт. · сильное поле, abs(qV) ≥ 10 kT. При смене знака потенциала меняется заряд примесей. Показана удельная ёмкость.|Poklonski et al. · strong field, abs(qV) ≥ 10 kT. Impurity charge depends on potential polarity. Capacitance per area.|强场近似，abs(qV) ≥ 10 kT。杂质电荷取决于电势极性。显示单位面积电容。',
 patches:'По мотивам работы Углова · доля повреждений не определяет электрическую активность. Два проводящих участка с одинаковой A* и заданными барьерами. Высоты в примере условные.|Inspired by Uglov · surface damage alone cannot determine electrical activity. Two conducting regions share A*. Example barriers are assumed.|受 Uglov 工作启发。损伤面积不能直接确定电活性。两个导电区域的 A* 相同。势垒为假设值。'
};
researchLab({
 name:'barrierStudy',title:'Барьеры структур|Structure barriers|结构势垒',
 hint:'Выберите пример или откройте JSON. При смене примера ввод заменяется. Сохраните параметры перед переключением.|Choose an example or load JSON. Switching examples replaces inputs. Save parameters first.|选择示例或加载 JSON。切换示例前请保存参数。',
 fields:[['spec','Параметры и наблюдения · JSON|Inputs and observations · JSON|参数和观测 · JSON',JSON.stringify(barrierExamples[0],null,2)]],
 file:'spec',
 setup({id,calculate}){
  const area=$(id('spec')),t=labText;
  const select=document.createElement('select');
  select.id='barrierPreset';
  select.setAttribute('aria-label',t('Пример|Example|示例'));
  for(const [key,title] of Object.entries(barrierTitles))select.add(new Option(t(title),key));
  area.parentElement.before(select);
  area.rows=6;
  select.onchange=()=>{
   area.value=JSON.stringify(barrierExamples.find(p=>p.method===select.value),null,2);
   $('sheetFile').value='';
   calculate();
  };
 },
 run:({spec})=>({...solveBarrierStudy(spec),input:undefined}),
 view(r){
  const t=labText,{method,source}=r.conditions;
  const origins={synthetic:'Синтетические данные|Synthetic data|合成数据',model:'Модель|Model|模型',measured:'Измерения пользователя|User measurements|用户测量'};
  const heading='<div id="barrierStudySummary"><b>'+t(barrierTitles[method])+' · '+t(origins[source])+'</b><p>'+t(barrierNotes[method])+
   '</p><button id="barrierInputs">'+t('Сохранить параметры|Save inputs|保存参数')+' ↓</button></div>';
  if(method==='well'){
   const levels=r.levelsMeV.map((e,i)=>({n:i+1,'E · meV':e,'Δgrid · meV':r.shiftMeV[i]}));
   return heading+'<div id="barrierStudyLevels">'+labMetrics({'L · nm':r.widthNm,'E₂ − E₁ · meV':r.gapMeV})+
    (levels.length?rsTable(levels):t('Нет уровней ниже краёв|No levels below edges|无低于边缘的能级'))+'</div>'+
    labPlot(r.rows,'zNm',[['edgeMeV','Ec']],'z · nm','meV');
  }
  const metrics={},rows=r.rows;
  let x,y,labels;
  if(method==='cheung'){
   const g=r.gaussian;
   if(g)Object.assign(metrics,{'Φ₀ · eV':g.meanEv,'σ · meV':1000*g.sigmaEv,'RMSE · meV':1000*g.rmseEv});
   else metrics['Φ₀, σ']=t('Нужны ≥3 температуры и неположительный наклон|Need ≥3 temperatures and a nonpositive slope|需要至少三个温度和非正斜率');
   x='temperatureK';y='barrierEv';
   labels=['T · K','Φ · eV','n','Rs(dV) · Ω','Rs(H) · Ω','Is · A','RMSE(dV) · V','RMSE(H) · V','Φ ref · eV','Δ · meV'];
  }else if(method==='anneal'){
   x='annealC';y='barrierEv';
   labels=['T · °C','Is · A','Φ · eV','ref ↓ · eV','ref ↑ · eV','Δ · meV'];
  }else if(method==='screening'){
   labels=['φs · V','N± · cm⁻³','Λ · nm','C/S · nF/cm²','Cobs/S · nF/cm²','N(C) · cm⁻³'];
   x='potentialV';y='capacitanceNfCm2';
  }else{
   x='fraction';y='barrierEv';
   labels=['S₂/S','Φ · eV','I₂/I','log₁₀(I/I₀)'];
  }
  const keys=Object.keys(rows[0]);
  const table=rows.map(row=>Object.fromEntries(keys.map((k,i)=>[labels[i],row[k]])));
  const series=[[y,labels[keys.indexOf(y)],'points']];
  if(method==='screening'&&rows[0].observed!=null)series.push(['observed','Cobs/S','points']);
  const plot=rows.some(a=>a[x]!==rows[0][x])?labPlot(rows,x,series,labels[0],method==='screening'?'nF/cm²':'eV'):'';
  return heading+'<div id="barrierMetrics">'+labMetrics(metrics)+'</div><div id="barrierTable">'+rsTable(table,rows.length)+'</div>'+plot;
 },
 mount(r){
  $('barrierPreset').value=r.conditions.method;
  $('barrierInputs').onclick=()=>download('barrier-input.json',JSON.stringify(r.conditions),'application/json');
 }
});
