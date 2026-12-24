'use strict';

coatingLab({
 name:'carbonizeBudget',title:'Карбидизация Si · движущаяся граница|Si carbonization · moving interface|硅碳化 · 移动界面',
 hint:'Профили температуры и потока C при образовании сплошного SiC за счёт кремния подложки.|Temperature and carbon-flux profiles for continuous SiC growth consuming substrate silicon.|温度与碳通量剖面，用于消耗衬底硅形成连续 SiC。',
 fields:[['spec','Подложка и программа · JSON|Wafer and program · JSON|衬底与程序 · JSON',/*CARBON_BUDGET_EXAMPLE*/'']],
 file:'spec',
 setup(){
  $('sheetResult').insertAdjacentHTML('beforebegin','<p id="carbonBudgetPending" role="status"></p>');
  const pending=$('carbonBudgetPending');
  $('sheetRoot').addEventListener('input',()=>{
   pending.textContent=labText('Запустите расчёт для новых входных данных.|Run the calculation for the new inputs.|请计算新的输入。');
  });
 },
 run({spec}){
  try{return solveCarbonizeBudget(spec)}catch(e){throw new RangeError(e.message)}
 },
 view(r){
  const t=labText,last=r.rows.at(-1),q=r.balance;
  return '<div id="carbonBudgetSummary">'+labMetrics({'SiC, nm':last.carbideNm,
   [t('Расход Si, нм|Si consumed, nm|硅消耗，nm')]:last.consumedSiNm,
   [t('Остаток Si, нм|Si remaining, nm|剩余硅，nm')]:last.remainingSiNm,
   [t('Поступило C, см⁻²|Incident C, cm⁻²|入射碳，cm⁻²')]:q.incidentC,
   [t('Связано C, см⁻²|Incorporated C, cm⁻²|结合碳，cm⁻²')]:q.reactedC
  })+'</div>'+
   (r.status==='substrate-exhausted'?'<p role="status">'+t('Слой Si исчерпан. Рост прекращён.|The Si layer is exhausted. Growth has stopped.|硅层耗尽，生长停止。')+'</p>':'')+
   '<p>'+t('Область модели: 700–1650 K, плоский сплошной слой, стехиометрия Si:C = 1:1.|Model range: 700–1650 K, planar continuous layer, Si:C = 1:1.|模型范围：700–1650 K，平面连续层，Si:C = 1:1。')+'</p>'+
   labPlot(r.rows,'timeS',[['carbideNm','SiC'],['interfaceOriginalNm',t('Граница SiC/Si|SiC/Si interface|SiC/Si 界面')],
    ['surfaceOriginalNm',t('Поверхность|Surface|表面')]],'t, s','nm')+
   '<div id="carbonBudgetProfile">'+rsTable(r.profile.layers)+'</div><button id="carbonProfileSave">Si–SiC-profile.json ↓</button> '+
   '<button id="carbonProfileStack">'+t('Открыть в редакторе стека|Open in layer editor|在叠层编辑器中打开')+'</button>'+
   '<span id="carbonProfileError" role="status"></span>';
 },
 mount(r){
  $('carbonBudgetPending').textContent='';
  $('carbonProfileSave').onclick=()=>download('Si-SiC-profile.json',JSON.stringify(r.profile,null,2)+'\n','application/json');
  $('carbonProfileStack').onclick=()=>{
   try{editFilms(r.profile.layers.map(l=>({name:l.material,a:l.topNm,b:l.bottomNm,x0:0,x1:0,sigma:0})),true)}
   catch(e){$('carbonProfileError').textContent=tr(e.message)}
  };
 }
});
