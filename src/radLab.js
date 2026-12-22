'use strict';
const radLabels=[
 [
  "Гамма-линия · плотность потока · cm⁻²s⁻¹|Gamma flux · cm⁻²s⁻¹|伽马通量 · cm⁻²s⁻¹",
  "Рентгеновский спектр · спектральная плотность · cm⁻²s⁻¹MeV⁻¹|X-ray spectrum · cm⁻²s⁻¹MeV⁻¹|X射线谱 · cm⁻²s⁻¹MeV⁻¹",
  "Электронный пучок · флюенс · cm⁻²|Electron fluence · cm⁻²|电子注量 · cm⁻²",
  "Протонная среда · дифференциальный поток · cm⁻²s⁻¹MeV⁻¹|Differential proton flux · cm⁻²s⁻¹MeV⁻¹|质子微分通量 · cm⁻²s⁻¹MeV⁻¹",
  "Альфа-частицы корпуса · частота попаданий · s⁻¹|Alpha hit rate · s⁻¹|阿尔法命中率 · s⁻¹",
  "Тяжёлые ионы · спектр LET · MeV·cm²/mg|Ion mean LET · MeV·cm²/mg|离子平均LET · MeV·cm²/mg",
  "Нейтронный фон · распределение энергий · MeV|Mean neutron energy · MeV|中子平均能量 · MeV",
  "Космическая смесь · угловая плотность · cm⁻²s⁻¹sr⁻¹|Angular density · cm⁻²s⁻¹sr⁻¹|角密度 · cm⁻²s⁻¹sr⁻¹",
  "Ультрафиолет · экспозиция · J/cm²|UV exposure · J/cm²|紫外曝光 · J/cm²",
  "Импульсный лазер · плотность энергии · J/cm²|Laser fluence · J/cm²|激光能量密度 · J/cm²"
 ],
 [
  "Крышка корпуса · доля прошедших фотонов · 1|Lid transmission · 1|封盖透射率 · 1",
  "Многослойный экран · спектр за экраном · cm⁻²s⁻¹MeV⁻¹|Shield spectrum · cm⁻²s⁻¹MeV⁻¹|屏蔽后能谱 · cm⁻²s⁻¹MeV⁻¹",
  "Пробег электронов · глубина торможения · µm|Electron depth · µm|电子深度 · µm",
  "Протоны в кремнии · положение пика потерь · µm|Proton peak · µm|质子峰 · µm",
  "Альфа-трек · пробег в компаунде · µm|Alpha range · µm|阿尔法射程 · µm",
  "Тяжёлый ион в стеке · профиль потерь · MeV/µm|Ion peak loss · MeV/µm|离子损失峰 · MeV/µm",
  "Нейтроны в подложке · энергия ядер отдачи · MeV|Recoil energy · MeV|反冲能量 · MeV",
  "Вторичные электроны · выход на границе · 1|Secondary yield · 1|二次电子产额 · 1",
  "Оптическое окно · поглощённая энергия · J|Window absorption · J|窗口吸收 · J",
  "Микрообъём детектора · распределение энерговыделения · MeV|Detector deposition · MeV|探测器沉积 · MeV"
 ],
 [
  "Ионизация оксида TID · плотность заряда · cm⁻²|Oxide charge · cm⁻²|氧化层电荷 · cm⁻²",
  "Граница Si и оксида · плотность ловушек · cm⁻²|Interface traps · cm⁻²|界面陷阱 · cm⁻²",
  "Паразитный канал STI · ток утечки · nA|STI excess leakage · nA|漏电增量 · nA",
  "Чувствительность к мощности дозы · дрейф усиления · %|Gain drift · %|增益漂移 · %",
  "Отжиг после дозы · остаточный сдвиг порога · V|Threshold shift · V|阈值漂移 · V",
  "Смещения в Si по NIEL · доза повреждений · Gy|Displacement dose · Gy|位移剂量 · Gy",
  "Деградация времени жизни · диффузионная длина · µm|Diffusion length · µm|扩散长度 · µm",
  "Дефекты объёма детектора · напряжение обеднения · V|Depletion voltage · V|耗尽电压 · V",
  "Потемнение оптики · потеря пропускания · %|Transmission loss · %|透射损失 · %",
  "Радиация в светодиоде · потеря светового потока · %|LED flux loss · %|发光损失 · %"
 ],
 [
  "Импульс SET · ширина выброса · ns|SET width · ns|SET脉宽 · ns",
  "Сбой SEU в SRAM · сечение сбоя · cm²|SEU cross section · cm²|SEU截面 · cm²",
  "Групповой сбой MCU · кратность поражения · 1|MCU count · 1|MCU数 · 1",
  "Защёлкивание SEL · ток питания · mA|SEL current · mA|SEL电流 · mA",
  "Пробой затвора SEGR · пиковое поле · MV/cm|SEGR field · MV/cm|SEGR场强 · MV/cm",
  "Выгорание SEB · локальная температура · K|SEB temperature · K|SEB温度 · K",
  "Сбой управления SEFI · время восстановления · ns|SEFI recovery · ns|SEFI恢复 · ns",
  "Разделение заряда · доля соседнего узла · 1|Charge sharing · 1|电荷共享 · 1",
  "Импульсный фототок · пиковый ток · mA|Photocurrent · mA|光电流 · mA",
  "Лазерная имитация трека · радиус сбора · µm|Laser radius · µm|激光半径 · µm"
 ],
 [
  "КМОП-микросхема · ошибки на время работы · 1|CMOS errors · 1|CMOS错误 · 1",
  "Память с коррекцией · частота неисправимых слов · h⁻¹|ECC failures · h⁻¹|纠错失败 · h⁻¹",
  "Пиксельная матрица · доля горячих пикселей · 1|Hot pixels · 1|热像素 · 1",
  "Детектор частиц · эффективность регистрации · 1|Detector efficiency · 1|探测效率 · 1",
  "Солнечная батарея · остаточная мощность · W|PV power · W|光伏功率 · W",
  "Оптический канал · запас по мощности · dB|Optical margin · dB|光余量 · dB",
  "Силовой SiC модуль · риск отказа · 1|SiC risk · 1|SiC风险 · 1",
  "Биполярный усилитель · дрейф усиления · %|Gain drift · %|增益漂移 · %",
  "Преобразователь питания · отклонение напряжения · V|Voltage drift · V|电压漂移 · V",
  "Система на чиплетах · готовность системы · 1|Availability · 1|可用性 · 1"
 ]
];
const radTitles=['Источник|Source|源','Перенос|Transport|输运','Доза и отжиг|Dose and anneal|剂量与退火','Одиночные эффекты|Single events|单粒子效应','Изделие|Product|产品'];
function radView({report:r}){
 const t=labText,m=r.model,b=r.balance,n=r.parameters.mesh,max=Math.max(...r.rows.map(a=>a.Gy));
 const map='<svg id="radMap" viewBox="0 0 '+n+' '+n+'" width="95%" style="max-height:300px">'+r.rows.map(a=>
  '<rect x="'+a.x+'" y="'+a.y+'" width="1" height="1" fill="#00796f" fill-opacity="'+(.04+.96*a.Gy/(max||1))+'"><title>'+a.x+', '+a.y+' · '+labNumber(a.Gy)+' Gy · Δ '+labNumber(a.delta)+' MeV</title></rect>').join('')+'</svg>';
 return '<h3>'+esc(t(radLabels[r.group][r.mode]))+'</h3>'+
  '<small>'+esc(r.kind+' · '+r.origin.lot+' / '+r.origin.layout)+' · '+t(r.bench?'Имитация стенда|Bench simulation|台架模拟':'Расчёт|Calculation|计算')+
  (r.parameters.tracks?' · CSV':'')+' · '+t('Без фактического облучения|No physical irradiation|无实际照射')+'</small>'+
  labMetrics({[t('До|Baseline|初始')]:r.baseline,[t('Без экрана|Open|无遮蔽')]:r.open,[t('Экран|Shielded|屏蔽')]:m.value,
   [t('Быстрый|Fast|快速')]:r.fast,'SE':r.error,'Δ':r.fast==null?null:m.value-r.fast})+
  labMetrics({'N':r.count,'kg':r.mass,'TID, Gy':m.defects.ion,'NID, Gy':m.defects.displacement,'Q, fC':m.pulse.charge,
   'Σ E, MeV':b.incident,'Δ E, MeV':b.incident-b.shield-b.escaped-b.deposited})+
  '<div class="measureTools"><button id="radSave">'+t('Отчёт JSON|Report JSON|报告 JSON')+' ↓</button></div>'+
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:12px"><div><h4>'+
  t('Карта дозы, Гр|Dose map, Gy|剂量图 Gy')+'</h4>'+map+'<div>0 — '+labNumber(max)+' Gy</div></div>'+
  labPlot(r.depth,'um',[['loss',t('Экран|Shielded|屏蔽')],['fast',t('Быстрый|Fast|快速')],['open',t('Открыто|Open|开放')]],'µm','MeV',-1)+
  labPlot(r.distribution.rows,'x',[['count',t('Частиц|Particles|粒子')]],r.distribution.unit,'N',-1)+
  labPlot(r.rows.map((a,j)=>({j,...a})),'j',[['delta','Δ'],['se','SE']],'#','MeV',-1)+
  labPlot(m.pulse.rows,'ns',[['mA','I']],'ns','mA',-1)+labPlot(m.pulse.rows,'ns',[['voltage','U']],'ns','V',-1)+(r.benchSamples?labPlot(r.benchSamples,'ns',[['mV','ADC']],'ns','mV',-1):'')+'</div>'+
  '<details><summary>'+t('Спектр за экраном|Shielded spectrum|屏蔽后能谱')+'</summary><table><thead><tr><th>MeV</th><th>N</th><th>cm⁻² s⁻¹ MeV⁻¹</th><th>ΔE, MeV</th></tr></thead><tbody>'+
  m.spectral.map(a=>'<tr>'+[a.E,a.count,a.density,a.loss].map(v=>'<td>'+labNumber(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></details>';
}
const radSheets=radTitles.map((title,g)=>{
 const name='rad'+g,options=s=>s.split(' ').map(k=>[k,k]);
 const sections=[
  ['',['mode','Задача|Case|任务',radLabels[g].map((s,i)=>[String(i),s])],
   ['kind','Источник|Source|辐射源',[['auto','По задаче|Preset|预设'],...options(radPath.kinds.join(' '))]],
   ['profile','Профиль|Profile|时间分布',[['steady','Поток|Continuous|连续'],['pulse','Импульс|Pulse|脉冲']]],
   ['norm','Нормировка|Normalization|归一化',[['fluence','cm⁻²'],['count','N'],['flux','cm⁻² s⁻¹']]],
   ['scale','N / Φ / φ',1e6,0,1e16],['seconds','T, s',10,1e-6,1e7],['width','Δt, ns',10,.01,1e9],
   ['screen','Экран, мкм|Shield, µm|屏蔽 µm',10,0,1e6]],
  ['Спектр и треки|Spectrum and tracks|能谱与径迹',
   ['unit','E',options('MeV keV eV')],['binWidth','ΔE, MeV',.01,1e-10,1e5],
   ['spectrum','E, вес|E, weight|E, 权重',''],['tracks','CSV · Geant4 (µm, MeV)','']],
  ['Топология|Layout|布局',['lot','Партия|Lot|批次','L1'],['layout','Кристалл|Die|芯片','D1'],
   ['side','L, µm',100,1,1e5],['depth','Z, µm',25,.01,1e5],['rho','ρ, g/cm³',2.33,.01,30],
   ['mesh','N × N',12,2,40],['distance','D, µm',50,0,1e6],['offset','Δx, µm',0,-1e6,1e6],
   ['spot','Пятно, мкм|Spot, µm|光斑 µm',90,0,1e6],['angle','θ max, °',15,0,85]],
  ['Перенос и выборка|Transport and sampling|输运与采样',
   ['mechanism','Модель|Model|模型',[['auto','Auto'],['range','Пробег|Range|射程'],['attenuation','Ослабление|Attenuation|衰减']]],
   ['mu','μ, µm⁻¹',.02,0,1e4],['reference','E₀, MeV',10,1e-10,1e5],['slope','μ ∝ E⁻ⁿ',0,0,3],
   ['absorb','α, µm⁻¹',.03,0,1e4],['range','R₀, µm',30,.001,1e6],['power','R ∝ Eⁿ',1.5,1,2.5],
   ['secondary','δ, MeV⁻¹',.25,0,1e5],['blocks','Блоки|Blocks|分组',4,2,16],['rays','Лучей на E|Rays per E|射线数',48,1,256],['seed','Seed',727,0,4294967295],
   ['layers','Слои вместо экрана (мкм, μ)|Override shield (µm, μ)|自定义屏蔽 (µm, μ)','']],
  ['Дефекты|Defects|缺陷',['niel','NID / D',.12,0,1],['tau','τ ox, s',100,1e-6,1e10],['bulkTau','τ bulk, s',800,1e-6,1e10],
   ['hold','Отжиг, с|Anneal, s|退火 s',5,0,1e10],['yield','Ox, cm⁻²/Gy',1e10,0,1e16],['bulkYield','Bulk, cm⁻³/Gy',1e12,0,1e18],
   ['interface','Dit / Not',.2,0,10],['dark','I₀, nA',1,0,1e6],['cox','Cox, F/cm²',1e-7,1e-12,1],
   ['diffusion','L₀, µm',100,.01,1e5],['depletion','Vdep, V',50,.01,1e5]],
  ['Импульс и цепь|Pulse and circuit|脉冲与电路',['pair','W, eV',3.6,.1,100],['collect','η',.5,0,1],
   ['rise','τ₁, ns',.2,.001,1e4],['fall','τ₂, ns',2,.01,1e5],['R','R, Ω',100,1,1e7],['C','C, pF',2,.01,1e6],
   ['trip','U*, V',.01,.000001,100],['bias','U, V',3,0,1e3],['critical','Q*, fC',100,.001,1e8],
   ['oxideNm','tox, nm',10,.01,1e4],['heat','Cθ, J/K',1e-12,1e-18,1],['temp','T, K',300,1,1000],
   ['pitch','Pitch, µm',5,.01,1e5],['radius','σ, µm',3,.001,1e4]],
  ['Эксплуатация|Operation|使用',['hours','T, h',1,.001,1e7],['duty','Duty',.5,0,1],['bits','Bit',64,2,1e6],
   ['words','Слов|Words|字数',1e6,1,1e12],['hot','D*, Gy',.1,.00001,1e9],['eff','η₀',.95,0,1],['watts','P₀, W',10,.01,1e6],
   ['margin','M₀, dB',20,-100,100],['repair','MTTR, h',.001,0,1e5],
   ['bench','Стенд|Bench|台架',[['no','Выкл|Off|关'],['yes','Имитация|Simulation|模拟']]],
   ['modes','Часы, доля работы|Hours, duty|小时,占空比','']]
 ];
 const fields=sections.flatMap(a=>a.slice(1));
 return {name,title,rad:true,fields,view:radView,run:p=>radResponse.run(g,p),
  hint:'Учебные коэффициенты. Откройте JSON для повтора или переноса в другой раздел. CSV содержит спектр или шаги Geant4.|Illustrative coefficients. Load JSON to replay or transfer. CSV accepts spectra or Geant4 steps.|教学系数。导入 JSON 重算或传递，CSV 支持能谱或 Geant4 步。',
  setup({id,invalidate,calculate}){
   const f=k=>$(id(k)),grid=f('mode').closest('.labGrid');
   for(const [label,...group] of sections.slice(1).reverse()){
    const el=document.createElement('details'),head=document.createElement('summary'),box=document.createElement('div');
    head.textContent=labText(label);box.className='labGrid';el.append(head,box);
    group.forEach(([k])=>box.append(f(k).parentElement));grid.after(el);
   }
   const upload=document.createElement('input');upload.type='file';upload.id='radFile';upload.accept='.csv,.json';grid.after(upload);
   upload.onchange=async()=>{
    invalidate();
    try{
     const file=upload.files[0];labCheck(file.size<12000000);
     const data=(await file.text()).trim();if(!upload.isConnected||upload.files[0]!==file)return;
     if(data.startsWith('{')){
      const doc=JSON.parse(data);
      labCheck(doc.format==='VLSI-radiation/1'&&Object.entries(radPath.units).every(([k,v])=>doc.units[k]===v));
      const values={...doc.parameters};
      if(doc.group!==g){values.mode=f('mode').value;values.kind=doc.kind}
      for(const [k,,def] of fields){
       const v=values[k];
       labCheck(Array.isArray(def)?def.some(([key])=>v===key):typeof def==='number'?Number.isFinite(v):typeof v==='string');
      }
      fields.forEach(([k])=>f(k).value=values[k]);
     }else if(data.startsWith('id,'))f('tracks').value=data;
     else{f('spectrum').value=data;f('tracks').value=''}
     calculate();
    }catch{$('sheetError').textContent=labText('Проверьте файл|Check file|检查文件')}
   };
  },
  mount(r){$('radSave').onclick=()=>download(name+'-radiation.json',JSON.stringify(r.report),'application/json')}
 };
});
function radMenu(target){labMenu(target,Object.fromEntries(radSheets.map(s=>[s.name+'Lab',s])))}
strings.radLab='Излучения|Radiation|辐射';
$('radLab').onclick=()=>labSheet(radSheets[0]);
