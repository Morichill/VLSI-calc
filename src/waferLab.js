'use strict';
const waferLabels=[
 "Кварцевое сырьё · доля Fe|Quartz · Fe|石英 · Fe",
 "Технический кремний · остаток Al|Metallurgical Si · Al|工业硅 · Al",
 "Хлорсиланы · доля B|Chlorosilanes · B|氯硅烷 · B",
 "Колонна очистки · остаток P|Column · P|精馏柱 · P",
 "Осаждение поликремния · содержание C|Polysilicon · C|多晶硅 · C",
 "Гранулы кремния · доля мелочи|Granules · fines|颗粒 · 细粉",
 "Возвратный лом · доля металлов|Scrap · metals|回收料 · 金属",
 "Тигель · поступление O|Crucible · oxygen uptake|坩埚 · 氧摄入",
 "Инертный газ · следы влаги|Inert gas · moisture|惰性气体 · 水分",
 "Шихта перед плавкой · масса легирующей добавки|Charge · dopant mass|炉料 · 掺杂质量",
 "Затравка Si · градиент температуры|Si seed · gradient|硅籽晶 · 温度梯度",
 "Шейка слитка · радиус|Neck · radius|细颈 · 半径",
 "Конус Чохральского · угол образующей|CZ shoulder · angle|直拉肩部 · 角度",
 "Цилиндрическая часть · разброс диаметра|Body · diameter deviation|等径段 · 直径偏差",
 "Хвост слитка · остаток расплава|Tail · remaining melt|尾部 · 剩余熔体",
 "Магнитное перемешивание · скорость конвекции|Magnetic stirring · convection|磁搅拌 · 对流速度",
 "Бестигельная зона · длина зоны|Floating zone · length|区熔 · 熔区长度",
 "Сублимация SiC · скорость фронта|SiC sublimation · front speed|碳化硅升华 · 生长速度",
 "Слиток Ge · содержание Ga|Ge ingot · Ga content|锗晶锭 · 镓含量",
 "Кристалл GaAs · отклонение состава|GaAs · composition deviation|砷化镓 · 成分偏差",
 "Вакансии Si · плотность вакансий|Si vacancies · density|硅空位 · 密度",
 "Междоузлия Si · избыток атомов|Si interstitials · excess|硅间隙原子 · 过剩量",
 "Кислородные преципитаты · средний радиус|O precipitates · radius|氧沉淀 · 半径",
 "Донорные комплексы · концентрация доноров|Donor complexes · density|施主复合体 · 浓度",
 "Зона геттерирования · глубина|Getter zone · depth|吸杂区 · 深度",
 "Бездефектный слой · толщина|Denuded zone · thickness|洁净区 · 厚度",
 "Микропоры COP · число на площадь|COP voids · areal density|微孔 · 面密度",
 "Дислокационные петли · длина линий на объём|Loops · line density|位错环 · 线密度",
 "Полосы роста · амплитуда модуляции|Striations · modulation|生长条纹 · 调制幅度",
 "Микротрубки SiC · плотность каналов|SiC micropipes · density|碳化硅微管 · 密度",
 "Обрезка слитка · полезная длина|Ingot crop · useful length|切头尾 · 有效长度",
 "Ориентирующая выемка · угловая ошибка|Notch · angular error|缺口 · 角度误差",
 "Проволочный распил · ширина пропила|Wire slicing · kerf|线切割 · 切缝",
 "Притирка · разнотолщинность|Lapping · thickness variation|研磨 · 厚度偏差",
 "Шлифование · глубина повреждений|Grinding · damage depth|磨削 · 损伤深度",
 "Скругление кромки · радиус кромки|Edge rounding · radius|倒角 · 半径",
 "Удаление нарушенного слоя · шероховатость|Damage removal · roughness|损伤层去除 · 粗糙度",
 "Двухсторонняя полировка · отклонение плоскостности|Double side polish · flatness|双面抛光 · 平整度",
 "Финишная полировка · волнистость|Final polish · waviness|终抛 · 波纹度",
 "Утонение на носителе · прогиб|Carrier thinning · bow|载片减薄 · 翘曲",
 "Кремний на изоляторе · толщина BOX|SOI · BOX thickness|绝缘体上硅 · 埋氧层厚度",
 "Ультратонкий SOI · толщина Si|Ultra-thin SOI · Si thickness|超薄绝缘体上硅 · 硅厚度",
 "Кремний на сапфире · остаточная деформация|Si on sapphire · residual strain|蓝宝石上硅 · 残余应变",
 "Напряжённый Si · двуосное напряжение|Strained Si · biaxial stress|应变硅 · 双轴应力",
 "Релаксированный SiGe · доля релаксации|SiGe · relaxation|硅锗 · 松弛度",
 "SiC на Si · кривизна|SiC on Si · curvature|硅上碳化硅 · 曲率",
 "GaN на SiC · тепловое сопротивление границы|GaN on SiC · thermal resistance|碳化硅上氮化镓 · 热阻",
 "Сращивание пластин · площадь пустот|Wafer bonding · void fraction|晶圆键合 · 空洞面积比",
 "Перенос слоя · глубина скола|Layer transfer · split depth|层转移 · 剥离深度",
 "Подложка с ловушками · эффективное сопротивление|Trap-rich substrate · resistivity|高陷阱衬底 · 电阻率"
];
const waferStarts=[
 [40,12,1,.4,2,500,70,.05,4,50],
 [2,8,12,.1,100,.2,15,.3,5,0],
 [1e13,1e12,8,1e14,20,5,60,1e5,8,40],
 [50,.1,70,10,8,40,4,2,10,2],
 [145,10,20,30,12,0,1e-8,8,1,1000]
];
const waferGroups=[
 ['feedstock','Очистка сырья|Feedstock purification|原料提纯',[
  ['rho','ρ, kg/m³',2330,.001,25000],['rate','k, min⁻¹',.06,0,100],
  ['feed','Приток, ед./мин|Source, unit/min|源项，单位/分钟',0,0,1e9]]],
 ['boule','Рост слитка|Bulk growth|晶锭生长',[
  ['gradient','∇T, K/mm',4,.001,500],['kappa','λ, W/(m K)',30,.001,1000],
  ['loss','Потери, W/m²|Loss, W/m²|损耗 W/m²',40000,0,1e9],['latent','ρL, GJ/m³',4,.01,100],
  ['partition','k₀',.3,.001,4],['mix','0 = Scheil, 1 = k eff 1',0,0,1],
  ['tracer','C₀, mg/kg',10,0,1e5],['pull','Pull, mm/min',1,.01,500],
  ['zone','L, mm',25,.01,1000],['side','vᵣ, mm/min · b (5)',.2,0,100],['relax','τ, min',5,.01,1e6]]],
 ['bulkDefect','Дефекты подложки|Substrate defects|衬底缺陷',[
  ['cool','T₂, K',300,1,4000],['rate','k, min⁻¹',.04,0,100],['mix','Обмен, min⁻¹|Exchange, min⁻¹|交换 min⁻¹',.1,0,100],
  ['equilibrium','Масштаб / предел|Scale / limit|尺度或极限',1e12,0,1e22]]],
 ['waferFinish','Обработка пластины|Wafer finishing|晶圆加工',[
  ['preston','Kp, µm/(min kPa m/s)',.01,0,1e4],['pressure','P, kPa',10,0,1e5],
  ['velocity','v, m/s',1,0,1000],['finish','L, µm',2,.001,1e4],['floor','Ra min, nm',.2,0,1e6],
  ['strain','Δε, µε',2,-1e5,1e5]]],
 ['engineeredWafer','Инженерные подложки|Engineered substrates|工程衬底',[
  ['baseE','M₁, GPa',180,.1,2000],['filmE','M₂, GPa',350,.1,2000],['film','h₂, nm',500,.1,1e7],
  ['cteBase','α₁, ppm/K',2.6,-50,200],['cteFilm','α₂, ppm/K',4,-50,200],['reference','T ref, K',300,1,4000],
  ['poisson','ν',.22,0,.49],['relax','τ, min',5,.01,1e6],['conductivity','λ₂, W/(m K)',100,.001,1e4],
  ['transfer','v, µm/min',.1,0,1000],['gauge','GF',10,-500,500]]]
];
function waferSheet(group){
 const [name,title,params]=waferGroups[group];
 const options=waferLabels.slice(group*10,group*10+10).map((s,i)=>[String(i),s.split('|').map(t=>(group*10+i)+' · '+t+' ('+waferProcess.units[group][i]+')').join('|')]);
 return {name,title,
 hint:'Учебные коэффициенты. Паспорт задаёт диаметр, толщину и выемку. Пустой ID источника продолжает своё поле. В таблице — K и множитель процесса.|Illustrative coefficients. Passport sets diameter, thickness and notch. Blank source ID resumes same field. Table columns are K and multiplier.|教学参数。材料文件定义直径、厚度和缺口。源编号留空则延续同一场。表格为温度 K 和倍率。',
 fields:[['mode','Объект и показатель|Object and metric|对象与指标',options],
  ['initial','Начальное значение|Initial value|初值',waferStarts[group][0],0,1e22],
  ['d','Ø, mm',100,1,1000],['h','h, mm',group<2?100:.7,.001,3000],
  ['notch','Выемка, °|Notch, °|缺口，°',0,-360,360],['edge','Исключить край, mm|Exclude edge, mm|边缘排除 mm',3,0,500],
  ['T','T, K',group===1?1687:800,1,4000],['minutes','Длительность, мин|Duration, min|时间，分钟',10,0,1e5],
  ...params,
  ['radial','Δ край, %|Rim Δ, %|边缘变化 %',5,-100,100],
  ['scatter','Разброс, ±%|Spread, ±%|分散 ±%',5,0,100],['seed','Seed',101,0,4294967295],
  ['spot','Выброс · ID (−1 = выкл.)|Outlier ID (−1 = off)|异常点编号 (−1 关闭)',-1,-1,72],['spike','×',2,0,1000],
  ['uncertainty','Партия, ±%|Batch, ±%|批次 ±%',3,0,100],
  ['goal','Цель|Target|目标',[['auto','Итог серии|Final mean|最终均值'],['manual','Задать|Manual|手动']]],
  ['target','Y*',1,-1e25,1e25],['tolerance','Допуск, ±%|Tolerance, ±%|容差 ±%',5,0,100],
  ['curve','T (K), ×','300,0.6\n800,1\n1687,1.1\n2500,1.3'],
  ['from','ID входного поля|Source field ID|源场编号',''],
  ['prior','Паспорт JSON|Passport JSON|材料 JSON','']],
 run:p=>waferProcess.run(group,p),
 view:r=>waferView(group,r),
 mount:r=>{
  $('waferSave').onclick=()=>download('wafer-'+r.passport.steps+'.json',JSON.stringify(r.passport),'application/json');
  for(const node of $('waferMap').querySelectorAll('[data-i]')){
   const show=()=>{
    const row=r.rows[Number(node.dataset.i)];
    $('waferCursor').textContent='#'+row.cell+' · x '+labNumber(row.x_mm)+' mm · y '+labNumber(row.y_mm)+' mm · '+labNumber(row.after)+' '+r.unit+' · Δ '+labNumber(row.delta);
   };
   node.onfocus=node.onpointerenter=node.onclick=show;
  }
 },
 setup({id,calculate,invalidate}){
  const field=k=>$(id(k)),upload=document.createElement('input');
  upload.type='file';upload.id='waferOpen';upload.accept='.json';field('prior').parentElement.after(upload);
  field('prior').maxLength=500000;
  upload.onchange=async()=>{
   const f=upload.files[0];if(!f)return;
   invalidate();
   if(f.size>500000){$('sheetError').textContent='Max 500 kB';return}
   const raw=await f.text();
   if(upload.isConnected&&upload.files[0]===f){field('prior').value=raw;calculate()}
  };
  const showFields=()=>{
   const m=+field('mode').value;
   const byMode=[{}, {zone:[1],side:[2,3,5],pull:[3,6],relax:[0,2,5,7]},
    {equilibrium:[0,1,2,3,4,5,6,7,9]}, {strain:[9],finish:[6,8],floor:[6,8]},
    {poisson:[0,1],conductivity:[6],transfer:[8],gauge:[9]}][group];
   for(const [k,list] of Object.entries(byMode))field(k).parentElement.style.display=list.includes(m)?'':'none';
   if(group===1)for(const k of ['partition','mix','tracer'])field(k).parentElement.style.display=m===7?'none':'';
   if(group===1)field('side').parentElement.firstChild.textContent=m===5?'b, mm/(s √K)':m===3?'b, mm/min':'vᵣ, mm/min';
   field('target').parentElement.style.display=field('goal').value==='manual'?'':'none';
  };
  showFields();field('goal').onchange=showFields;
  field('mode').onchange=()=>{
   showFields();
   const m=+field('mode').value;
   field('initial').value=waferStarts[group][m];
   if(group===2)field('equilibrium').value=waferStarts[group][m]*.2;
   if(group===0)field('feed').value=m===7?.02:0;
   field('from').value='';
  };
  if(group===2)field('equilibrium').value=waferStarts[group][0]*.2;
 }};
}
function waferView(group,r){
 const t=labText,n=labNumber;
 const info={'Ø, mm':r.passport.d,'θ, °':r.passport.notch,'ID':group*10+Number(r.input.mode),[t('Среднее|Mean|均值')+' · '+r.unit]:r.mean,[t('Центр|Core|中心')]:r.core,
  [t('Край|Rim|边缘')]:r.rim,'V₀, mm³':r.volume,'S, mm²':r.area,
  [t('Используется, %|Usable, %|可用 %')]:100*r.use,[t('Без края|Trimmed|排除边缘')]:r.usable,
  'Y(−Δ)':r.low,'Y(+Δ)':r.high,'max |Δ| · ID':r.peak};
 if(!group)Object.assign(info,{'Σ in, mg':r.inputMg,'Σ out, mg':r.productMg,'Σ waste, mg':r.wasteMg});
 if(group===3)info['ΔV, mm³']=r.removed;
 if(group===1){
  info['v₀, mm/min']=r.rows[0].speed;
  if(r.rows[0].k!=null)Object.assign(info,{'k eff':r.rows[0].k,'Cs₀, mg/kg':r.rows[0].solid});
 }
 if(group===4)Object.assign(info,{'κ₀, m⁻¹':r.rows[0].curvature,'σ₀, MPa':r.rows[0].stress*1e-6});
 const max=Math.max(...r.delta.map(Math.abs),1e-20),s=300/r.passport.d;
 const circles=r.rows.map(a=>{
  const c=a.delta/max,fill='hsl('+(c>=0?18:205)+' 72% '+(92-50*Math.abs(c))+'%)';
  return '<circle tabindex="0" data-i="'+a.cell+'" cx="'+(165+s*a.x_mm)+'" cy="'+(165-s*a.y_mm)+'" r="'+(a.cell?Math.min(11,4+Math.ceil(a.cell/12)*1.5):7)+'" fill="'+fill+'" stroke="'+(a.cell===r.peak?'#132c41':'#8197a1')+'"><title>'+a.cell+' · '+n(a.after)+'</title></circle>';
 }).join('');
 const xy=r.profiles[0].map((x,i)=>({mm:(i-6)*r.step,x,y:r.profiles[1][i]}));
 return (r.warning?'<strong>'+t('Температура вне таблицы. Взят ближайший край.|Outside temperature table. Endpoint used.|温度超出范围，使用端点值。')+'</strong>':'')+
  labMetrics(info)+'<div class="measureTools"><button id="waferSave">'+t('Паспорт JSON ↓|Passport JSON ↓|材料 JSON ↓')+'</button>'+
  t('Окно, мин|Window, min|时间窗口，分钟')+' · '+(r.windows.map(w=>w.map(x=>n(x)).join(' – ')).join(', ')||'—')+'</div>'+
  '<div style="display:flex;flex-wrap:wrap;align-items:center"><svg id="waferMap" width="330" style="max-width:100%" viewBox="0 0 330 330"><circle cx="165" cy="165" r="150" fill="#f3f6f7" stroke="#718997"/>'+
  '<circle cx="165" cy="165" r="'+(150-r.input.edge*s)+'" fill="none" stroke="#718997" stroke-dasharray="4 3"/>'+
  '<path d="M315 158L306 165L315 172Z" fill="#142c42" transform="rotate('+(-r.passport.notch)+' 165 165)"/>'+circles+
  '</svg><div style="flex:1;min-width:240px">'+labPlot(xy,'mm',[['x','X′'],['y','Y′']],'mm',r.unit,0)+'</div></div>'+
  '<p id="waferCursor">'+t('Выберите узел. Синий ниже среднего, оранжевый выше.|Pick a node. Blue below mean, orange above.|选择节点。蓝色低于均值，橙色高于均值。')+'</p>'+
  (r.input.minutes?labPlot(r.series,'time',[['mean','Y'],['upper','+'],['lower','−']],'min',r.unit):'');
}
for(let group=0;group<waferGroups.length;group++)researchLab(waferSheet(group));
