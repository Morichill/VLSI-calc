'use strict';
// Process modules: required predecessor, mask, layer, °C, minutes, cost units.
const pilotSteps={
 iso:['Si','ISO','SiO₂',950,25,9],well:['iso','NW','n-Si',1050,35,18],
 body:['iso','BASE','p-Si',950,15,12],emitter:['body','EM','n⁺',950,5,12],
 thin:['iso','FILM','poly-Si',620,20,13],oxide:['iso','GOX','SiO₂',900,12,10],
 gate:['oxide','G','poly-Si',620,25,14],floating:['gate','CG','ONO/CG',780,12,22],
 dope:['iso','IMP','Si*',25,1,16],pmos:['well','PPLUS','p⁺',25,1,16],
 drive:['dope','—','Si*',1000,10,9],arc:['drive','AR','SiNₓ',380,15,7],
 window:['drive','WIN','SiO₂',350,10,8],contact:['drive','CT','W',420,8,11],
 schottky:['drive','SB','Ti',150,5,12],metal:['contact','M1','Al',300,10,12],
 via:['metal','V1','W/ILD',400,12,17],upper:['via','M2','Al',300,12,13],
 pass:['metal','PAD','SiNₓ',350,20,9],release:['pass','BACK','MEM',80,35,20]
};
const pilotNames={
 iso:'Изоляция|Isolation|隔离',well:'Карман|Well|阱',body:'База|Base|基区',emitter:'Эмиттер|Emitter|发射极',
 thin:'Плёнка|Film|薄膜',oxide:'Оксид|Oxide|氧化层',gate:'Затвор|Gate|栅极',floating:'Управляющий затвор|Control gate|控制栅',
 dope:'Легирование|Doping|掺杂',pmos:'Область p⁺|p⁺ region|p⁺区',drive:'Отжиг|Anneal|退火',
 arc:'Просветление|Antireflection|减反射',window:'Окно|Window|开窗',contact:'Контакты|Contacts|接触',
 schottky:'Барьер|Barrier|势垒',metal:'Металл 1|Metal 1|金属1',via:'Межуровневый переход|Via|通孔',
 upper:'Металл 2|Metal 2|金属2',pass:'Пассивация|Passivation|钝化',release:'Мембрана|Membrane|膜片'
};
// Width in µm, dose in 10¹³ cm⁻². w, q and n are ratios to the nominal
// width, active sheet density and volume concentration, respectively.
const pilotModels=[
 ['Резистивный тестовый ключ|Resistor test cell|电阻测试单元','B',5,4,'','', 'R (Ω)','1000/(w q)',(w,q)=>1000/(w*q)],
 ['Диодный тестовый ключ|Diode test cell|二极管测试单元','P',20,8,'','window','Vf (V)','0.68 − 0.026 ln(w² n)',(w,q,n)=>.68-.026*Math.log(w*w*n)],
 ['Конденсатор МОП|MOS capacitor|MOS电容','B',100,2,'oxide gate','','Cmin (pF)','20 w²/(1 + 2/√n)',(w,q,n)=>20*w*w/(1+2/Math.sqrt(n))],
 ['Кольцевой осциллятор|Ring oscillator|环形振荡器','As',2,80,'well oxide gate pmos','via upper','f (MHz)','110 q/(0.6 + 0.4/w)',(w,q)=>110*q/(.6+.4/w)],
 ['КМОП-инвертор|CMOS inverter|CMOS反相器','As',3,100,'well oxide gate pmos','','tp (ps)','80/(w q)',(w,q)=>80/(w*q)],
 ['Фотодиодная матрица|Photodiode array|光电二极管阵列','P',10,5,'well','window arc via upper','Iph (µA)','12 w²/√n',(w,q,n)=>12*w*w/Math.sqrt(n)],
 ['Датчик Холла|Hall sensor|霍尔传感器','P',40,1,'well','','VH (mV)','6.2 · 2w/((1+w) q)',(w,q)=>12.4*w/((1+w)*q)],
 ['Терморезистор|Thermistor|热敏电阻','B',8,3,'thin','','R85 (kΩ)','4.7/(w q)',(w,q)=>4.7/(w*q)],
 ['Микронагреватель|Microheater|微加热器','B',6,10,'thin','release','P3V (mW)','30 w q',(w,q)=>30*w*q],
 ['Мембранный датчик давления|Pressure diaphragm|膜片压力传感器','B',12,6,'body','release','Vout (mV)','15/(w √n)',(w,q,n)=>15/(w*Math.sqrt(n))],
 ['Тонкоплёночный транзистор|Thin-film transistor|薄膜晶体管','P',15,12,'thin oxide gate','','Ion (µA)','75 w √q',(w,q)=>75*w*Math.sqrt(q)],
 ['Планарный биполярный транзистор|Planar BJT|平面双极晶体管','As',4,50,'body emitter','','β (1)','120 q √w',(w,q)=>120*q*Math.sqrt(w)],
 ['Диод Шоттки|Schottky diode|肖特基二极管','P',25,4,'','schottky','Vf (V)','0.34 + 0.05/(w² q)',(w,q)=>.34+.05/(w*w*q)],
 ['Солнечный элемент Si|Si solar cell|硅太阳能电池','P',500,30,'','arc','Isc (µA)','90 w²/(0.8 + 0.2 n)',(w,q,n)=>90*w*w/(.8+.2*n)],
 ['Ячейка с плавающим затвором|Floating-gate cell|浮栅单元','As',2,60,'oxide gate floating','','ΔVt (V)','2.8 q/w²',(w,q)=>2.8*q/(w*w)],
 ['Два уровня металла|Two-level interconnect|双层互连','P',3,40,'','via upper','R (Ω)','4/w + 0.5/(w² q)',(w,q)=>4/w+.5/(w*w*q)],
 ['Структура Кельвина|Kelvin structure|开尔文结构','As',2,100,'','','Rc (Ω)','0.2/(w² q)',(w,q)=>.2/(w*w*q)],
 ['Гребёнка изоляции|Isolation comb|隔离梳','B',4,1,'oxide','','Ileak (nA)','2 n exp(3(1−w))',(w,q,n)=>2*n*Math.exp(3*(1-w))],
 ['Цепочка контактов|Contact chain|接触链','As',2,100,'','via upper','R100 (Ω)','100(0.2/(w² q) + 0.03/w)',(w,q)=>100*(.2/(w*w*q)+.03/w)],
 ['Структура ван дер Пау|Van der Pauw cell|范德堡结构','P',250,3,'','','RAB (Ω)','220(1 + 0.04/w)/q',(w,q)=>220*(1+.04/w)/q]
];
function pilotSequence(m){
 const extra=m[5].split(' ').filter(Boolean);
 return ['iso',...m[4].split(' ').filter(Boolean),'dope','drive',...extra.filter(v=>!['via','upper','release'].includes(v)),
  'contact','metal',...extra.filter(v=>v==='via'||v==='upper'),'pass',...extra.filter(v=>v==='release')];
}
function pilotFlow(m,time,available){
 const ready=new Set(['Si']);
 let budget=0,cost=0;
 const stages=pilotSequence(m).map(id=>{
  const [requires,mask,film,T,duration,price]=pilotSteps[id];
  labCheck(ready.has(requires)&&(!available||mask==='—'||available.has(mask)),'Маска или вход|Mask or input|掩模或输入');
  const minutes=id==='drive'?time:duration;
  const equivalent=minutes*Math.exp(3.5/8.617333262e-5*(1/1273.15-1/(T+273.15)));
  budget+=equivalent;cost+=price+.08*minutes;
  ready.add(id);
  return {id,requires,mask,film,T,minutes,equivalent,budget,cost};
 });
 const after=budget-stages.find(v=>v.id==='dope').budget;
 return {budget,after,cost,stages};
}
function pilotState(width,dose,thermal){
 const depth=.08*Math.sqrt(1+thermal/12);
 const sheet=dose*1e13*(1-Math.exp(-thermal/5));
 return {width_um:width,Q_cm2:sheet,depth_um:depth,N_cm3:sheet/(depth*1e-4)};
}
function pilotRun(p){
 const m=pilotModels[p.mode];
 labCheck(m&&Number.isInteger(+p.mode)&&Number.isInteger(p.wafers)&&p.wafers>=10&&p.wafers<=2000&&
  Number.isInteger(p.seed)&&p.seed>=1&&p.seed<=4294967295&&p.time>=1&&p.time<=60&&
  [p.cd,p.dose].every(v=>v>=50&&v<=150)&&[p.sw,p.sd,p.st].every(v=>v>=0&&v<=30)&&
  p.tolerance>=.1&&p.tolerance<=80&&[0,1,2,3,4].includes(+p.control));
 const flow=pilotFlow(m,p.time),nominal=pilotState(m[2],m[3],pilotFlow(m,10).after);
 const target=m[8](1,1,1),low=target*(1-p.tolerance/100),high=target*(1+p.tolerance/100);
 const rng=rsRandom(p.seed),draws=Array.from({length:p.wafers},()=>[rsNormal(rng),rsNormal(rng),rsNormal(rng)]);
 const evaluate=(z,k)=>{
  const vary=(sigma,j)=>Math.exp(z[j]*sigma*k/100);
  const a=pilotState(m[2]*p.cd/100*vary(p.sw,0),m[3]*p.dose/100*vary(p.sd,1),flow.after*vary(p.st,2));
  const value=m[8](a.width_um/nominal.width_um,a.Q_cm2/nominal.Q_cm2,a.N_cm3/nominal.N_cm3);
  return {...a,value,pass:value>=low&&value<=high};
 };
 const center=evaluate([0,0,0],1);
 let rows;
 const curve=[0,1,2,3,4].map(level=>{
  const factor=1/(1+.35*level),cost=flow.cost*(1+.035*level**2);
  let good=0;
  if(level===+p.control)rows=[];
  draws.forEach((z,i)=>{
   const a=evaluate(z,factor);
   if(a.pass)good++;
   if(level===+p.control)rows.push({wafer:i+1,...a});
  });
  return {level,factor,cost,good,yield_pct:100*good/p.wafers,per_good:good?cost*p.wafers/good:null};
 });
 const checks=flow.stages.filter(v=>['drive','metal','upper','pass','release'].includes(v.id)).map(v=>({
  after:v.id,mask:v.mask,budget:v.budget,layers:flow.stages.slice(0,flow.stages.indexOf(v)+1).map(s=>s.film),
  ...pilotState(m[2]*p.cd/100,m[3]*p.dose/100,v.budget-flow.stages.find(a=>a.id==='dope').budget)
 }));
 return {synthetic:true,device:m[0],dopant:m[1],unit:m[6],formula:m[7],nominal,center,low,target,high,flow,checks,curve,rows};
}

// Schematic through the active window. Heights are illustrative except for
// the annotated active depth. Only layers present at this checkpoint appear.
function pilotSection(c,r){
 const w=220*c.width_um/r.nominal.width_um,x=340-w/2,d=18*c.depth_um/r.nominal.depth_um;
 const has=id=>c.layers.includes(id);
 const rect=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
 const metal=has('Al'),mem=has('MEM');
 return '<figure style="margin:12px 0;break-inside:avoid"><figcaption>'+esc(labText(pilotNames[c.after]))+' · '+esc(c.mask)+' · '+esc(c.layers.join(' → '))+'</figcaption>'+
  '<svg viewBox="0 0 680 190" width="100%" style="max-height:210px;font-size:14px;fill:#183b59">'+
  rect(30,94,620,72,'#b7cde0')+rect(x,94,w,d,'#d58c45')+
  (mem?'<path d="M170 166L224 133H456L510 166Z" fill="white"/>':'')+
  rect(30,80,x-30,14,'#5baba6')+rect(x+w,80,x-30,14,'#5baba6')+
  (has('poly-Si')?rect(312,63,56,31,'#646894'):'')+
  (metal?[x+6,x+w-26].map(a=>rect(a,69,20,25,'#657689')+rect(a-15,57,50,12,'#275884')).join(''):'')+
  (has('W/ILD')?rect(100,44,480,12,'#bfdeda')+rect(x+6,44,20,13,'#657689')+rect(90,34,500,10,'#275884'):'')+
  (c.after==='pass'||mem?rect(30,24,620,8,'#258673'):'')+
  '<text x="340" y="18" text-anchor="middle">W = '+labNumber(c.width_um)+' µm</text><text x="42" y="151">Si</text>'+
  '<text x="340" y="185" text-anchor="middle">'+r.dopant+' · '+labNumber(c.depth_um)+' µm · '+labNumber(c.N_cm3)+' cm⁻³</text></svg>'+
  labMetrics({'Q (cm⁻²)':c.Q_cm2,'B (min @ 1000 °C)':c.budget,'W/W₀':c.width_um/r.nominal.width_um})+'</figure>';
}
function pilotSummary(r){
 const t=labText,p=r.input,selected=r.curve[+p.control],m=pilotModels[p.mode];
 return '<h3>'+esc(t(r.device))+' · '+esc(r.unit)+'</h3>'+
  labMetrics({[t('Годные|Passed|合格')]:selected.good+'/'+p.wafers,[t('Выход, %|Yield, %|良率，%')]:selected.yield_pct,
   [t('Стоимость пластины|Wafer cost|晶圆成本')]:selected.cost,[t('На годную|Per good wafer|每片合格成本')]:selected.per_good})+
  '<p>'+esc(r.unit)+' = '+esc(r.formula)+' · '+labNumber(r.low)+' … '+labNumber(r.high)+' · '+t('Центр|Center|中心')+' = '+labNumber(r.center.value)+' · <b>'+
  (r.center.pass?t('Центр в допуске|Center in spec|中心合格'):t('Центр вне допуска|Center out of spec|中心超差'))+'</b></p>'+
  '<p>'+t('Номинал|Nominal|标称')+' · W = '+m[2]+' µm · '+r.dopant+' · D = '+m[3]+' × 10¹³ cm⁻² · '+esc(r.unit)+' = '+labNumber(r.target)+'</p>'+
  labMetrics({'W₀ (µm)':r.nominal.width_um,'Q₀ (cm⁻²)':r.nominal.Q_cm2,'N₀ (cm⁻³)':r.nominal.N_cm3})+
  '<small>'+t('w, q, n — отношения ширины, активной поверхностной плотности и объёмной концентрации к номиналам при отжиге 10 мин. Стоимость в условных единицах.|w, q, n are width, active sheet density and volume concentration relative to a nominal 10 min anneal. Cost is in arbitrary units.|w、q、n 分别为宽度、激活面密度和体浓度相对标称退火10分钟时的比值。成本为任意单位。')+'</small>'+
  labMetrics({'W (µm)':r.center.width_um,'Q (cm⁻²)':r.center.Q_cm2,'N (cm⁻³)':r.center.N_cm3,
  [t('Весь цикл, мин при 1000 °C|Total, min at 1000 °C|总计，1000 °C 分钟')]:r.flow.budget,
  [t('После легирования, мин|After doping, min|掺杂后分钟')]:r.flow.after})+
  labPlot(r.curve,'cost',[['yield_pct',t('Годные, %|Yield, %|良率，%')]],t('Стоимость пластины|Wafer cost|晶圆成本'),'%',selected.cost);
}
function pilotDetails(r){
 const t=labText;
 const stages=r.flow.stages.map(s=>({
  [t('Операция|Step|工序')]:t(pilotNames[s.id]),
  [t('Требуется|Requires|前置')]:s.requires==='Si'?'Si':t(pilotNames[s.requires]),
  [t('Маска|Mask|掩模')]:s.mask,[t('Слой|Layer|层')]:s.film,'°C':s.T,min:s.minutes,'Σ min @ 1000°C':s.budget
 }));
 return '<h3>'+t('Модули и маски|Modules and masks|模块和掩模')+'</h3>'+rsTable(stages)+
  '<h3>'+t('Контрольные сечения · схема без масштаба|Checkpoints · schematic, not to scale|控制截面 · 示意图')+'</h3>'+
  r.checks.map(c=>pilotSection(c,r)).join('')+
  '<h3>'+t('Стоимость и выход|Cost and yield|成本和良率')+'</h3>'+rsTable(r.curve);
}
function pilotReport(r){
 const title=labText(r.device);
 return '<!doctype html><meta charset="utf-8"><title>'+esc(title)+'</title><style>body{font:16px/1.5 system-ui;color:#183956;max-width:920px;margin:auto;padding:1em}.labMetrics{display:flex;flex-wrap:wrap;gap:14px}pre{white-space:pre-wrap}tr:nth-child(even){background:#edf5fa}div{max-height:none!important;overflow:visible!important}table{font-size:12px;white-space:normal!important;border-spacing:5px!important}svg{break-inside:avoid}</style><h1>'+
  labText('Паспорт маршрута · учебная модель|Process passport · teaching model|工艺报告 · 教学模型')+'</h1>'+
  pilotSummary(r)+pilotDetails(r)+'<pre>'+esc(JSON.stringify(r.input,null,2))+'</pre>'+rsTable(r.rows,r.rows.length);
}
courseLab({
 name:'pilot',title:'Технологические маршруты|Process routes|工艺流程',
 hint:'Учебные модели. Выберите маршрут, скорректируйте ширину и дозу относительно номинала. σ задаёт разброс ширины, дозы и бюджета после легирования. Пунктир показывает выбранный уровень контроля.|Teaching models. Set width and dose relative to nominal. σ controls spread of width, dose and post-doping thermal budget. The dashed line marks the selected control level.|教学模型。设置宽度和剂量相对标称值的比例。σ 控制宽度、剂量及掺杂后热预算的离散度。虚线标记当前控制级别。',
 fields:[['mode','Маршрут|Route|工艺',pilotModels.map(([name],i)=>[String(i),name])],
  ['cd','W (%)',100,50,150],['dose','D (%)',100,50,150],['time','Отжиг, мин|Anneal, min|退火，分钟',10,1,60],
  ['sw','σ W (%)',5,0,30],['sd','σ D (%)',6,0,30],['st','σ B (%)',8,0,30],
  ['tolerance','Допуск ±%|Tolerance ±%|容差 ±%',8,.1,80],['wafers','Пластины|Wafers|晶圆数',100,10,2000],
  courseField('control','Контроль|Control|控制',['0','1','2','3','4']),rsSeed],
 run:pilotRun,
 view:r=>'<button id="pilotHTML">'+labText('Паспорт маршрута|Process passport|工艺报告')+' HTML ↓</button>'+pilotSummary(r)+pilotDetails(r)+
  '<details><summary>'+labText('Пластины · первые 50|Wafers · first 50|前50片晶圆')+'</summary>'+rsTable(r.rows,50)+'</details>',
 mount:r=>{$('pilotHTML').onclick=()=>download('process-'+r.input.mode+'.html',pilotReport(r),'text/html')},
 setup({id,calculate}){
  $(id('mode')).parentNode.classList.add('labWide');
  $(id('mode')).onchange=$(id('control')).onchange=calculate;
 }
});
