'use strict';
const sortLabels=[
 [
  "Эллипсометрия · толщина плёнки · nm|Ellipsometry · thickness · nm|椭偏膜厚 · nm",
  "Рефлектометрия · показатель преломления · 1|Reflectometry · index · 1|反射折射率 · 1",
  "Спектроскопия Raman · напряжение решётки · MPa|Raman · stress · MPa|拉曼应力 · MPa",
  "Рентгеновская дифракция · параметр решётки · nm|XRD · lattice parameter · nm|衍射晶格参数 · nm",
  "Профилометрия · высота ступени · nm|Profilometry · step · nm|台阶高度 · nm",
  "АСМ · шероховатость RMS · nm|AFM · RMS · nm|原子力粗糙度 · nm",
  "Критический размер по РЭМ · ширина линии · nm|SEM · linewidth · nm|电镜线宽 · nm",
  "SIMS по глубине · доза примеси · cm⁻²|SIMS · dose · cm⁻²|二次离子剂量 · cm⁻²",
  "Рентгеновская флуоресценция · поверхностная концентрация · cm⁻²|XRF · concentration · cm⁻²|荧光表面浓度 · cm⁻²",
  "Акустический микроскоп · площадь расслоения · mm²|Acoustics · delamination · mm²|声学分层面积 · mm²"
 ],
 [
  "Четыре зонда · листовое сопротивление · Ω/□|Four point · sheet R · Ω/□|四探针方阻 · Ω/□",
  "Цепочка TLM · контактное сопротивление · Ω|TLM · contact R · Ω|接触电阻 · Ω",
  "Мост Кельвина · падение напряжения · mV|Kelvin · voltage · mV|开尔文电压 · mV",
  "МОП C–V · напряжение плоских зон · V|MOS C–V · flatband · V|平带电压 · V",
  "Ловушки по проводимости · плотность состояний · cm⁻²eV⁻¹|Conductance · traps · cm⁻²eV⁻¹|电导陷阱密度 · cm⁻²eV⁻¹",
  "Диод I–V · коэффициент идеальности · 1|Diode · ideality · 1|二极管理想因子 · 1",
  "Измерение Холла · подвижность · cm²/Vs|Hall · mobility · cm²/Vs|霍尔迁移率 · cm²/Vs",
  "Зарядовая накачка · ток рекомбинации · nA|Charge pumping · current · nA|电荷泵电流 · nA",
  "Импульсная ВАХ · динамическая проводимость · S|Pulse I–V · conductance · S|脉冲电导 · S",
  "ВЧ-зонды · коэффициент отражения · 1|RF · reflection · 1|射频反射 · 1"
 ],
 [
  "Проверка выводов · число обрывов · 1|Pins · opens · 1|引脚开路 · 1",
  "Ток покоя · IDDQ · µA|Quiescent current · µA|静态电流 · µA",
  "Сканирование цепочек · доля обнаруженных дефектов · 1|Scan · detection fraction · 1|扫描检出率 · 1",
  "Переходные неисправности · запас задержки · ns|Timing · slack · ns|时序裕量 · ns",
  "Встроенный тест памяти · адрес первой ошибки · 1|BIST · first address · 1|内建自测首错地址 · 1",
  "Тест March · число ошибок связи · 1|March · coupling errors · 1|耦合错误 · 1",
  "Граничное сканирование · число замыканий · 1|Boundary scan · shorts · 1|边界扫描短路 · 1",
  "Проверка АЦП · интегральная нелинейность · LSB|ADC · INL · LSB|模数积分非线性 · LSB",
  "Проверка ЦАП · монотонность · 1|DAC · monotonic · 1|数模单调性 · 1",
  "Последовательный интерфейс · частота ошибок битов · 1|Serial · BER · 1|串行误码率 · 1"
 ],
 [
  "Карта годности · доля годных · 1|Map · yield · 1|良率 · 1",
  "Кластер дефектов · радиус корреляции · die|Cluster · radius · die|缺陷相关半径 · die",
  "Краевое кольцо · частота брака · 1|Edge · reject rate · 1|边缘失效率 · 1",
  "Повторяемость ретикла · частота повторов · 1|Reticle · repeat rate · 1|掩模重复率 · 1",
  "Контрольная карта · доля ложных тревог · 1|Control · false alarms · 1|误报率 · 1",
  "Дрейф камеры · наклон тренда · Δ/wafer|Chamber · slope · Δ/wafer|腔室漂移 · Δ/wafer",
  "Сопоставление станков · разность средних · Δ|Tools · difference · Δ|设备均值差 · Δ",
  "Вклад маски · доля дисперсии · 1|Mask · variance share · 1|掩模方差占比 · 1",
  "Бины сортировки · переходы между классами · 1|Bin transitions · 1|分选变化 · 1",
  "Прогноз выхода · число годных модулей · 1|Modules · predicted good · 1|良品模块数 · 1"
 ],
 [
  "Тепловая микроскопия · координата перегрева · X|Thermal · hot spot X · X|热斑横坐标 · X",
  "Эмиссионное изображение · интенсивность очага · a.u.|Emission · peak · a.u.|发光强度 · a.u.",
  "Индуцированный ток EBIC · контраст дефекта · 1|EBIC · contrast · 1|电子束对比度 · 1",
  "Лазерная стимуляция · изменение тока · µA|Laser · current · µA|激光电流 · µA",
  "Рентгеновская томография · объём поры · µm³|X-ray · pore volume · µm³|孔隙体积 · µm³",
  "Микрошлиф · толщина трещины · µm|Section · crack · µm|裂纹厚度 · µm",
  "Сечение FIB · глубина пустоты · µm|FIB · depth · µm|聚焦离子束深度 · µm",
  "Элементный анализ EDX · содержание загрязнения · %|EDX · impurity · %|元素污染 · %",
  "Отрыв проволоки · усилие разрушения · mN|Wire pull · force · mN|拉力 · mN",
  "Сравнение с годным двойником · отклонение сигнатуры · σ|Golden twin · deviation · σ|参考偏差 · σ"
 ]
];
const sortTitles=['Метрология|Metrology|计量','Зонды|Probing|探针','Тестер ATE|ATE|自动测试',
 'Выход годных|Yield|良率','Поиск отказа|Localization|故障定位'];
const sortBins={pass:'Годен|Pass|合格',fail:'Брак|Fail|不合格',repeat:'Повтор|Retest|复测',missing:'Нет данных|Missing|缺测'};
function sortView(r,g){
 const p=r.input,t=labText,n=v=>v==null?'—':typeof v==='number'?labNumber(v,5):String(v);
 const table=(headers,rows)=>'<div style="overflow:auto;max-height:255px"><table><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+
  '</tr></thead><tbody>'+rows.map(a=>'<tr>'+a.map(v=>'<td>'+esc(n(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 const section=(title,body)=>'<details><summary>'+t(title)+'</summary>'+body+'</details>';
 const peak=r.location?.ranked[0];
 const hypothesis={spot:'Очаг|Spot|局部',row:'Строка|Row|行',column:'Столбец|Column|列',edge:'Край|Edge|边缘',uniform:'Фон|Uniform|均匀'};
 const labels=Object.values(sortBins).map(t);
 const extra=g===2?section('Эталон и неисправность|Golden and faulty|参考与故障',
  table(['#',t('Стимул|Stimulus|激励'),t('Эталон|Reference|参考'),t('Ответ|Response|响应')],
   r.ateBad.trace.map((a,j)=>[j,a.drive,r.ateOK.trace[j].response,a.response]))):
  g===3?labMetrics(Object.fromEntries(Object.entries(r.stats.components).map(([k,x])=>['σ² '+k,x]))):
  g===4?(peak?labMetrics({'X':peak.x,'Y':peak.y,[t('Гипотеза|Hypothesis|假设')]:t(hypothesis[r.location.hypotheses[0].name])})+
    table([t('Форма|Shape|形状'),t('Сходство|Similarity|相似度')],r.location.hypotheses.map(a=>[t(hypothesis[a.name]),a.fit])):
    t('Нужны парные карты A и B|Paired A and B maps required|需要 A 和 B 通道')):'';
 const summary=Object.fromEntries(Object.entries(r.counts).map(([key,v])=>[t(sortBins[key]),v]));
 return '<h3>'+esc(t(sortLabels[g][p.mode]))+'</h3>'+
  labMetrics({[t(g<3?'Среднее A|Mean A|均值 A':'Показатель|Metric|指标')]:r.metric,
   [t('Выход, %|Yield, %|良率 %')]:r.yield*100,...summary})+
  '<div class="measureTools"><select id="sortWafer" aria-label="Wafer"></select><select id="sortLayer">'+
   ['Сортировка|Bins|分选','Отклонение A|Deviation A|偏差 A','Пропуски|Missing|缺测',...(g===4?['Совмещение A+B|Overlay A+B|叠加 A+B']:[])].map((s,i)=>opt(String(i),t(s))).join('')+'</select></div>'+
  '<div id="sortLegend"></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:12px"><div id="sortMap"></div><div>'+
  '<h4 id="sortID"></h4><div id="sortInfo"></div><div class="measureTools"><input id="sortReading" type="number" step="any" placeholder="RAW" style="width:115px">'+
  '<button id="sortAgain">'+t('Добавить отсчёт|Add reading|新增测量')+'</button></div>'+
  labMetrics({[t('Цель|Target|目标')]:r.target,'±':r.tolerance,[t('σ² прибора|σ² instrument|σ² 仪器')]:r.instrument,
   [t('σ² образца|σ² sample|σ² 样品')]:r.specimen})+'</div></div>'+
  '<div class="measureTools"><button id="sortRaw">'+t('Первичные данные|Raw data|原始数据')+' CSV ↓</button><button id="sortSave">'+
  t('История отбора|Selection history|分选历史')+' JSON ↓</button></div>'+extra+
  '<div class="measureTools"><label>'+t('Партия, станок, операция|Lot, tool, process|批次、设备、工序')+' <select id="sortTrace"></select></label><button id="sortTraceSave">CSV ↓</button><span id="sortTraceCount"></span></div>'+
  section('Очередь повторного контроля|Retest queue|复测队列',table(['ID',t('Причина|Reason|原因'),t('Приоритет|Priority|优先级')],r.review.map(a=>[a.id,t(sortBins[a.reason]),a.priority])))+
  section('Матрица ошибок|Confusion matrix|混淆矩阵',table(['↓ ref',...labels],Object.entries(r.matrix).map(([k,a])=>[t(sortBins[k]),...Object.values(a)])))+
  section('Калибровка|Calibration|校准',table(['ID','k','b','N'],Object.entries(r.calibration).map(([k,a])=>[k,a.gain,a.offset,a.count])))+
  section('Партии и оборудование|Lots and tools|批次与设备',table(['Fab','Lot','Tool','Step','N','OK','%'],r.groupsByTool.map(a=>[a.fab,a.lot,a.tool,a.step,a.total,a.pass,a.yield*100])));
}
function sortMount(r,g,name){
 $('sortSource').textContent=labText(r.input.data?'Источник — CSV|Source · CSV|来源 · CSV':'Синтетический пример|Synthetic example|合成示例');
 const t=labText,raw=r.history.raw,wafer=sortProcess.wafer,sets=sortProcess.groups(r.dies,wafer),select=$('sortWafer');
 const colors={pass:'#087867',fail:'#ba4436',repeat:'#b07708',missing:'#697787'};
 const field=$(name+'_data');
 const tracing=$('sortTrace');
 tracing.innerHTML=r.groupsByTool.map(a=>opt(sortProcess.provenance(a),sortProcess.provenance(a))).join('');
 tracing.oninput=e=>e.stopPropagation();
 tracing.onchange=()=>{
  const matches=sortProcess.trace(r.history,tracing.value);
  $('sortTraceCount').textContent='N = '+matches.length;
  const keys=[...sortProcess.header.split(','),'signal','value','result'];
  $('sortTraceSave').onclick=()=>matCurveCSV(name+'-trace.csv',
   matches.map(a=>Object.fromEntries(keys.map(k=>[k,a[k]]))));
 };
 tracing.onchange();
 select.innerHTML=sets.map((a,i)=>opt(String(i),wafer(a[0])+' · '+a[0].tool)).join('');
 select.value=String(Math.max(0,sets.findIndex(a=>a.some(x=>x.id===field.dataset.focusId))));
 function draw(){
  const data=sets[+select.value],layer=$('sortLayer').value;
  const xs=[...new Set(data.map(a=>a.x))].sort((a,b)=>a-b),ys=[...new Set(data.map(a=>a.y))].sort((a,b)=>b-a);
  const h=340/Math.max(xs.length,ys.length),map=$('sortMap');
  $('sortLegend').innerHTML=layer==='0'?Object.entries(colors).map(([k,v])=>'<span style="color:'+v+'">● </span>'+t(sortBins[k])).join('　'):
   layer==='2'?t('Серый — нет отсчёта|Gray indicates no readings|灰色为缺测'):
   t('Бирюзовый → красный|Teal → red|青色 → 红色')+' · 0 … 2 × '+t('допуск|tolerance|公差');
  const xi=new Map(xs.map((x,j)=>[x,j])),yi=new Map(ys.map((y,j)=>[y,j]));
  const overlay=new Map((r.location?.ranked||[]).map(a=>[a.x+'/'+a.y,a.score]));
  map.innerHTML='<svg viewBox="0 0 360 360" width="100%" style="max-height:320px">'+data.map((a,j)=>{
   const score=layer==='3'?overlay.get(a.x+'/'+a.y):a.value===null?null:Math.abs(a.value-r.target)/r.tolerance;
   const color=layer==='0'?colors[a.result]:layer==='2'?(a.count?'#d1e5e9':colors.missing):
    score==null?colors.missing:'hsl('+(178-165*Math.min(1,score/2))+' 64% 38%)';
   return '<g tabindex="0" role="button" data-j="'+j+'" style="cursor:pointer" transform="translate('+(10+xi.get(a.x)*h)+' '+(10+yi.get(a.y)*h)+')"><title>'+esc(a.id+' · '+t(sortBins[a.result]))+'</title>'+
    '<rect width="'+h+'" height="'+h+'" fill="'+color+'" stroke="#fff"/><text text-anchor="middle" fill="'+(layer==='2'&&a.count?'#28445d':'white')+'" x="'+h/2+'" y="'+h*.57+'" font-size="'+h*.21+'">'+a.x+','+a.y+'</text></g>';
  }).join('')+'</svg>';
  function pick(j){
   const a=data[j];field.dataset.focusId=a.id;
   for(const node of map.querySelectorAll('rect'))node.setAttribute('stroke','#fff');
   const node=map.querySelector('[data-j="'+j+'"] rect');node.setAttribute('stroke','#15283c');
   $('sortID').textContent=a.id+' · '+t(sortBins[a.result]);
   $('sortInfo').innerHTML=labMetrics({'A':a.value,'N':a.count,Step:a.step,Tool:a.tool})+
    '<small>'+r.observations.filter(b=>sortProcess.die(b)===a.id).map(b=>b.channel+' #'+b.repeat+' · '+(b.raw===null?'—':labNumber(b.raw))+' '+b.flag).join(' / ')+'</small>';
   $('sortReading').value='';
  }
  for(const node of map.querySelectorAll('g')){
   node.onclick=()=>pick(+node.dataset.j);node.onkeydown=e=>{if(e.key==='Enter')node.onclick()};
  }
  pick(Math.max(0,data.findIndex(a=>a.id===field.dataset.focusId)));
 }
 for(const node of [select,$('sortLayer'),$('sortReading')])node.oninput=e=>e.stopPropagation();
 select.onchange=draw;$('sortLayer').onchange=draw;
 $('sortAgain').onclick=()=>{
  const value=$('sortReading').valueAsNumber;
  if(!Number.isFinite(value))return;
  try{
   field.value=sortProcess.csv(sortProcess.retest(raw,field.dataset.focusId,value,r.input));$('sheetRun').click();
  }catch{$('sheetError').textContent=t('Предел числа записей|Record limit reached|记录数已达上限')}
 };
 $('sortRaw').onclick=()=>download(name+'-raw.csv',sortProcess.csv(raw),'text/csv');
 $('sortSave').onclick=()=>download(name+'-history.json',JSON.stringify(r.history),'application/json');
 draw();
}
const sortSheets=sortTitles.map((title,g)=>{
 const name='sort'+g;
 const fields=[
  ['mode','Задача|Case|任务',sortLabels[g].map((s,i)=>[String(i),s])],
  ['custom','Нормы|Limits|限值',[['no','Пример|Example|示例'],['yes','Свои|Custom|自定义']]],
  ['target','Цель|Target|目标',100,-1e20,1e20],['tolerance','Допуск ±|Tolerance ±|公差 ±',10,1e-12,1e20],
  ['guard','Защитная доля|Guard fraction|保护比例',.1,0,.99],['budget','Повторов|Retest budget|复测数',10,0,500],
  ['seed','Выборка|Seed|种子',70,0,4294967295],['size','N × N',5,3,9],['reps','Отсчётов|Readings|读数',3,1,6],
  ['missing','Пропуски, %|Missing, %|缺测 %',4,0,100],['mark','Метка|Fiducial|标记',['NE','NW','SE','SW'].map(x=>[x,x])],
  ['gain','k',1.2,.001,1000],['offset','b',.2,-1e6,1e6],['drift','Δ M2',.1,-1e6,1e6],
  ['shift','Δ B',.3,-1e6,1e6],['noise','σ raw',g===2?0:.001,0,1e6],['quantum','Δ ADC',0,0,1e6],
  ['min','ADC min',-1e9,-1e20,1e20],['max','ADC max',1e9,-1e20,1e20],
  ['fab','σ fab',.12,0,10],['lot','σ lot',.2,0,10],['wafer','σ wafer',.25,0,10],['die','σ die',.6,0,10],
  ['edge','Край|Edge|边缘',.55,-4,4],
  ['step','Операция ID|Process ID|工序 ID','P01'],['data','Первичный CSV|Raw CSV|原始 CSV','']
 ];
 const extras=[
  [['lambda','λ, nm',633,100,2000],['angle','θ, °',65,1,89],['index','n film',1.46,1.01,5],['substrate','n substrate',3.8,1.01,6],
   ['raman','Δν / MPa',-.002,-1,1],['xray','λ XRD, nm',.15406,.01,.3],['magnification','M',1,.001,1000],
   ['floor','RMS₀, nm',.5,0,100],['blur','σ SEM, nm',5,0,100],['factor','S',1e14,1,1e20],['area','S, mm²',10,.01,1e4]],
  [['mA','I, mA',1,.001,1e3],['fixture','V₀, mV',.4,-100,100],['probe','R probe, Ω',2,0,1e3],
   ['sheet','R□, Ω',100,1,1e5],['spacing','L/W',.1,.001,100],['cap','Cox, pF',100,.01,1e4],
   ['sweep','V, V',.3,.001,10],['width','ΔV, V',.12,.01,1],['area','S, cm²',.0001,1e-9,1],
   ['T','T, K',300,50,800],['ratio','I₂/I₁',10,1.01,1e6],['field','B, T',.5,.001,20],
   ['transimpedance','R, kΩ',10,.1,1e4],['incident','Vin, mV',100,1,1000]],
  [['fault','Адрес дефекта|Fault address|故障地址',5,0,15],['delay','t, ns',3,.01,1e5],['extra','Δt, ns',4,.01,1e5],
   ['period','T, ns',6,.01,1e5],['idle','IDDQ, µA',1,.001,1e4],['leak','ΔI, µA',7,.001,1e4]],
  [['chips','Кристаллов на модуль|Dies per module|每模块芯片数',3,1,100],['modules','Модулей|Modules|模块数',1000,1,1e7]],
  [['hotX','X',1,-4,4],['hotY','Y',-1,-4,4],['radius','σ XY',.7,.1,10]]
 ];
 const defaults={fault:5,chips:3,modules:1000,hotX:1,hotY:-1};
 fields.splice(6,0,...extras[g]);
 return {name,title,sorting:true,fields,
  hint:'Без CSV используется синтетическая серия. Эталонные строки ref задают калибровку. Выберите кристалл на карте для повтора.|Synthetic data unless CSV is loaded. Calibration uses ref rows only. Select a die to retest.|默认使用合成数据。仅使用 ref 行校准。选择芯片复测。',
  run:p=>sortProcess.run(g,{...defaults,...p}),view:r=>sortView(r,g),mount:r=>sortMount(r,g,name),
  setup({id,invalidate,calculate}){
   const data=$(id('data')),grid=data.closest('.labGrid'),custom=$(id('custom'));
   data.maxLength=2000000;
   function visible(){
    for(const k of ['target','tolerance'])$(id(k)).parentElement.style.display=custom.value==='yes'?'':'none';
   }
   custom.onchange=visible;visible();
   const note=document.createElement('small');
   note.id='sortSource';
   $(id('mode')).onchange=()=>{
    if(data.value.trim())note.textContent=labText('Проверьте соответствие CSV выбранной задаче|Check CSV against selected case|请核对 CSV 与任务');
   };
   const panel=(title,keys)=>{
    const el=document.createElement('details'),head=document.createElement('summary'),box=document.createElement('div');
    head.textContent=labText(title);box.className='labGrid';el.append(head,box);
    for(const k of keys)box.append($(id(k)).parentElement);
    grid.after(el);
   };
   panel('Первичные данные|Raw data|原始数据',['step','data']);
   panel('Серия и разброс|Series and variation|批次与变异',['seed','size','reps','missing','mark','fab','lot','wafer','die','edge']);
   panel('Измерительный тракт|Instrument|仪器',['gain','offset','drift','shift','noise','quantum','min','max']);
   panel('Параметры модели|Model parameters|模型参数',extras[g].map(a=>a[0]));
   const upload=document.createElement('input'),clear=document.createElement('button');
   upload.type='file';upload.id='sortFile';upload.accept='.csv,.json';
   clear.textContent=labText('Вернуть пример|Reset data|重置数据');
   grid.after(upload,clear,note);
   clear.onclick=()=>{data.value='';upload.value='';delete data.dataset.focusId;calculate()};
   upload.onchange=async()=>{
    invalidate();
    try{
     const f=upload.files[0];labCheck(f.size<16000000);
     const text=await f.text();if(!upload.isConnected||upload.files[0]!==f)return;
     if(text.trimStart().startsWith('{')){
      const doc=JSON.parse(text);labCheck(doc.group===g&&doc.format==='VLSI-sort/1');
      for(const [k,,def] of fields){
       const v=doc.parameters[k];
       labCheck(Array.isArray(def)?def.some(([key])=>key===v):typeof def==='number'?Number.isFinite(v):typeof v==='string');
      }
      fields.forEach(([k])=>$(id(k)).value=doc.parameters[k]);visible();
      data.value=sortProcess.csv(doc.raw);
     }else data.value=text;
     delete data.dataset.focusId;calculate();
    }catch{$('sheetError').textContent=labText('Проверьте файл и раздел|Check file and section|检查文件和模块')}
   };
  }
 };
});
function sortMenu(target){labMenu(target,Object.fromEntries(sortSheets.map(s=>[s.name+'Lab',s])))}
strings.sortLab='Контроль|Test & yield|测试与良率';
$('sortLab').onclick=()=>labSheet(sortSheets[0]);
