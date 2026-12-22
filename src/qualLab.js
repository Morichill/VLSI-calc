'use strict';
const qualLabels=[
 [
  "BTI при смене полярности · дрейф порога · mV|BTI reversal · threshold shift · mV|变极性阈值漂移 · mV",
  "Горячие носители в импульсе · потеря крутизны · %|Pulsed HCI · gm loss · %|热载流子跨导损失 · %",
  "Мягкий пробой · ток утечки · nA|Soft breakdown · leakage · nA|软击穿漏电 · nA",
  "Жёсткий пробой · время отказа · h|Hard breakdown · time · h|硬击穿时间 · h",
  "Шум одиночной ловушки · амплитуда скачка · mV|Single trap · step · mV|单陷阱跳变 · mV",
  "Зарядовый износ NAND · окно чтения · V|NAND · window · V|闪存窗口 · V",
  "Усталость FeFET · поляризация · µC/cm²|FeFET · polarization · µC/cm²|铁电极化 · µC/cm²",
  "Память ReRAM · отношение сопротивлений · 1|ReRAM · R ratio · 1|阻变电阻比 · 1",
  "Дефекты SiC MOS · дрейф сопротивления · %|SiC MOS · R drift · %|碳化硅电阻漂移 · %",
  "Ловушки GaN · время восстановления · h|GaN · recovery · h|氮化镓恢复时间 · h"
 ],
 [
  "Разветвлённая линия Cu · длина пустоты · µm|Cu branch · void length · µm|铜线空洞长度 · µm",
  "Термомиграция припоя · перенос массы · ng|Solder migration · mass · ng|焊料迁移质量 · ng",
  "Рост интерметаллида · толщина фазы · µm|Intermetallic · thickness · µm|金属间层厚度 · µm",
  "Микробамп под током · потеря сечения · %|Bump · area loss · %|微凸点截面损失 · %",
  "Ползучесть припоя · остаточная деформация · 1|Solder creep · strain · 1|蠕变应变 · 1",
  "Усталость бонда · длина трещины · µm|Bond fatigue · crack · µm|键合裂纹 · µm",
  "Коррозия площадки · глубина питтинга · µm|Pad corrosion · pit · µm|焊盘点蚀 · µm",
  "Дендриты между выводами · сопротивление изоляции · Ω|Dendrites · insulation · Ω|枝晶绝缘电阻 · Ω",
  "Отрыв клипсы · площадь отслоения · mm²|Clip · delamination · mm²|夹片剥离面积 · mm²",
  "Старение TIM · рост теплового сопротивления · K/W|TIM · thermal R rise · K/W|导热材料热阻增量 · K/W"
 ],
 [
  "Хранение при высокой температуре · дрейф параметра · %|Hot storage · drift · %|高温存储漂移 · %",
  "Холодный пуск · доля неудачных запусков · 1|Cold start · failure share · 1|冷启动失效率 · 1",
  "Работа под смещением HTOL · время выхода за допуск · h|HTOL · time to limit · h|高温偏压寿命 · h",
  "Влажность под смещением · ток изоляции · nA|Damp bias · leakage · nA|湿热偏压电流 · nA",
  "Ускоренная влажность HAST · время проникновения · h|HAST · penetration · h|高压湿热渗透 · h",
  "Термоциклы · циклы до отказа · 1|Cycling · cycles to failure · 1|温度循环寿命 · 1",
  "Тепловой удар · пиковая деформация · 1|Thermal shock · strain · 1|热冲击应变 · 1",
  "Вибрация · амплитуда резонанса · g|Vibration · response · g|振动响应 · g",
  "Механический удар · пиковое ускорение · g|Mechanical shock · peak · g|机械冲击峰值 · g",
  "Изгиб платы · деформация вывода · 1|Bending · strain · 1|板弯曲应变 · 1"
 ],
 [
  "Разряд HBM · ток защиты · A|HBM · clamp current · A|人体放电电流 · A",
  "Разряд CDM · фронт тока · ns|CDM · rise time · ns|器件放电上升时间 · ns",
  "Импульс TLP · динамическое сопротивление · Ω|TLP · dynamic R · Ω|脉冲动态电阻 · Ω",
  "Защёлкивание CMOS · ток срабатывания · A|Latch-up · trigger · A|闩锁触发 · A",
  "Скачок питания · длительность перенапряжения · ns|Surge · time above clamp · ns|过压时间 · ns",
  "Обратная полярность · мощность диода · W|Reverse · power · W|反向功率 · W",
  "Короткое замыкание IGBT · время выдержки · h|IGBT short · withstand · h|短路耐受 · h",
  "Лавинная нагрузка MOSFET · энергия рассеяния · µJ|MOS avalanche · energy · µJ|雪崩能量 · µJ",
  "Циклическая коммутация · размах температуры · K|Switching · swing · K|开关温差 · K",
  "Инжекция тока на входе · смещение выхода · V|Injection · offset · V|注入偏移 · V"
 ],
 [
  "Ранние отказы · доля отсева · 1|Early · screening fraction · 1|早期失效率 · 1",
  "Случайные отказы · интенсивность отказов · h⁻¹|Random · failure rate · h⁻¹|随机失效率 · h⁻¹",
  "Износ Вейбулла · ресурс B10 · h|Weibull · B10 · h|威布尔寿命 · h",
  "Логнормальный ресурс · медиана срока службы · h|Lognormal · median · h|对数正态中位数 · h",
  "Несколько причин отказа · накопленная вероятность по причине · 1|Causes · incidence · 1|累积发生率 · 1",
  "Партийный разброс · дисперсия случайного эффекта · 1|Lots · log-time variance · 1|批次对数方差 · 1",
  "Ускорение по температуре · энергия активации · eV|Acceleration · activation energy · eV|激活能 · eV",
  "Ступенчатый стресс · эквивалентная наработка · h|Step stress · equivalent time · h|等效时间 · h",
  "Полевые возвраты · доля возвратов · 1|Returns · fraction · 1|退货比例 · 1",
  "Резервирование модуля · вероятность безотказной работы · 1|Redundancy · survival · 1|冗余可靠度 · 1"
 ]
];
const qualTitles=['Старение транзисторов|Transistors|晶体管老化','Соединения|Interconnects|互连退化',
 'Климат и механика|Environment|环境与机械','Перегрузки|Overstress|电过载','Срок службы|Lifetime|寿命'];
function qualView(r,g){
 const p=r.input,t=labText,n=x=>x==null?'—':labNumber(x,4),f=r.fit,end=r.states.at(-1),proj=r.projection;
 const label={primary:'Отказ|Failure|失效',other:'Другая причина|Other cause|其他原因',censored:'Наблюдение прервано|Censored|删失'};
 const state=g===0?['trap','z']:g===2?['T','K']:['damage','D'];
 const sensory=g===2?[['bench',t('Камера|Chamber|试验箱')],['T',t('Образец|Device|样品')]]:[[state[0],state[1]]];
 const distribution=g===4&&+p.mode===3?t('Медиана, ч|Median, h|中位数 h'):'B10, h';
 const source=r.report.source==='observations'?'CSV · '+t('Наблюдения|Observations|观测'):
  t('Расчётная серия|Simulation|模拟')+(p.selection?' · VLSI-sort':'');
 const emp=r.empirical.flatMap((a,j,rows)=>j?[{...rows[j-1],time:a.time},a]:[a]);
 const range=emp.at(-1).time>0;
 const display=r.rows.slice(1).flatMap((a,j)=>[{...a,time:r.rows[j].time},a]);
 const curve=g===3?labPlot(r.rows,'time',[['T','T']],'h','K',-1):labPlot(r.rows,'time',sensory,'h',state[1],-1);
 return '<h3>'+esc(t(qualLabels[g][p.mode]))+'</h3>'+
 '<strong>'+esc(source)+'</strong> · '+t('Автоматическое подтверждение отключено|No automatic qualification|不自动认证')+
 (proj.outside?'<p role="alert">'+t('Возможна смена механизма. Прогноз риска отключён.|Possible mechanism change. Risk projection disabled.|失效机理可能改变，已停用风险预测。')+'</p>':'')+
 labMetrics({[t('Модель|Model|模型')]:r.value,[t('Критерий|Limit|阈值')]:r.limit,
  [t('Календарь, ч|Calendar, h|总时间 h')]:end.time,[t('Наработка, ч|Active, h|工作 h')]:end.active,
  [t(label.primary)]:r.counts.primary,[t(label.other)]:r.counts.other,[t(label.censored)]:r.counts.censored})+
 labMetrics({[distribution]:f.point,'95% · ↓':f.low,'95% · ↑':f.high,'AF · Arrhenius':proj.arrhenius,'AF · n':proj.power,
  [t('Риск|Risk|风险')]:proj.risk})+
 (f.noEvent?'<p>'+t('Без отказов. Нижняя граница S при 95%|No failures. 95% lower S bound|无失效。95% 生存率下限')+' · '+n(f.noEvent.lowerSurvival)+' @ '+n(f.noEvent.through)+' h</p>':
 f.point===null?'<p>'+t('Недостаточно данных для оценки ресурса|Insufficient lifetime data|寿命数据不足')+'</p>':'')+
 '<div class="measureTools"><button id="qualSave">'+t('Заключение JSON|Report JSON|报告 JSON')+' ↓</button></div>'+
 '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr));gap:10px">'+
 (range?labPlot(emp,'time',[['S','S'],['primary','CIF 1'],['other','CIF 2']],'h','1',-1):'')+
 labPlot(r.rows,'time',[['signal',t('Признак|Signal|信号')],['limit',t('Критерий|Limit|阈值')]],'h','',-1)+curve+
 labPlot(display,'time',[['level',t('Стенд|Bench|台架')],['local',t('Элемент|Local|器件')]],'h','×',-1)+'</div>'+
 '<h4>'+t('План безотказного испытания|Zero-failure plan|零失效计划')+'</h4>'+
 labMetrics({'N':r.planning.n,'t, h':r.planning.duration,'Σ h':r.planning.hours,
  [t('В бюджете|Feasible|可执行')]:r.planning.feasible?t('Да|Yes|是'):t('Нет|No|否'),
  'Ea, eV':r.stress.Ea})+
 '<small>'+t('Оценка Ea|Ea fit|激活能拟合')+' · '+(r.stress.synthetic?t('Синтетические уровни|Synthetic levels|合成数据'):'CSV → AF')+'</small>'+
 '<details><summary>'+t('Интервалы наблюдений|Observation intervals|观测区间')+'</summary><div style="max-height:300px;overflow:auto"><table id="qualIntervals">'+
 '<thead><tr><th>ID</th><th>Lot</th><th>x₀</th><th>L, h</th><th>U, h</th><th>'+t('Исход|Outcome|结果')+'</th></tr></thead><tbody>'+
 r.samples.map(a=>'<tr><td>'+esc(a.id)+'</td><td>'+esc(a.lot)+'</td><td>'+n(a.initial)+'</td><td>'+n(a.lower)+'</td><td>'+n(a.time)+'</td><td>'+t(label[a.type])+'</td></tr>').join('')+
 '</tbody></table></div></details>';
}
const qualSheets=qualTitles.map((title,g)=>{
 const name='qual'+g,yes='Да|Yes|是',no='Нет|No|否';
 const fields=[
  ['mode','Задача|Case|任务',qualLabels[g].map((s,i)=>[String(i),s])],
  ['auto','Пример порога|Preset limit|预设阈值',[['yes',yes],['no',no]]],['limit','Порог|Limit|阈值',1,1e-12,1e15],
  ['T','T, K',398,200,700],['ambient','T₀, K',300,180,600],['on','Стресс, ч|On, h|应力 h',8,.00001,1e6],
  ['rest','Пауза, ч|Rest, h|暂停 h',4,0,1e6],['cycles','Циклы|Cycles|循环',16,1,256],
  ['count','N',64,2,500],['life','t₀, h',80,.001,1e7],
  ['skip','Пропустить каждый k|Skip every k|每 k 次跳过',0,0,512],
  ['reverse','Смена знака|Reverse sign|反向',[['yes',yes],['no',no]]],
  ['coupling','Передача ×|Transfer ×|传递系数',1,.01,5],['tau','τ fixture, h',.5,.0001,1e4],
  ['seed','Seed',71,0,4294967295],['spread','σ ln',.25,0,2],['compete','λ₂ × t₀',.05,0,10],
  ['Ea','Ea, eV',.35,.001,1.8],['exponent','n',2,.1,8],
  ['useT','T use, K',330,180,650],['maxT','T max, K',470,250,900],
  ['mission','Ресурс, ч|Mission, h|任务 h',1000,.001,1e9],
  ['precision','Риск до|Risk bound|风险上限',.05,.00001,.9],['slots','Мест|Slots|工位',32,1,1e5],
  ['budget','Бюджет, ч|Budget, h|预算 h',2000,1,1e9],
  ['schedule','Часы, уровень, K, замер 0/1|Hours, level, K, read 0/1|小时,强度,K,读数 0/1',''],
  ['levels','Уровни K, ресурс (ч)|Levels K, life (h)|温度 K,寿命 h',''],
  ['observations','Наблюдения CSV|Observations CSV|观测 CSV',''],
  ['selection','VLSI-sort JSON','']
 ];
 const extras=[
  [['capture','τ capture, h',4,.001,1e6],['recovery','τ recovery, h',8,.001,1e6],['amplitude','ΔV, mV',60,.01,1e4],
   ['permanent','β',.4,0,10],['leakage','I₀, nA',1,1e-10,1e6],['window','V₀, V',3,.01,100],['polar','P₀, µC/cm²',20,.1,200],['ratio','Roff/Ron',80,1,1e6]],
  [['length','L, µm',10,.01,1e5],['massScale','m, ng',1,.01,1e5],['gradient','ΔT, K',20,-100,100],
   ['phase','h₀, µm',1,.01,1e4],['strain','ε',.03,0,1],['crack','a₀, µm',.5,.001,1e4],['depth','h, µm',1,.01,1e4],
   ['RH','RH',.6,0,1],['isolation','R₀, Ω',1e9,1,1e13],['area','A, mm²',1,.001,1000],['baseR','Rθ, K/W',.3,.001,1e4]],
  [['RH','RH',.85,0,1],['initialRH','RH₀',.1,0,1],['moistureTau','τ RH, h',12,.001,1e5],['cte','α, ppm/K',3,.01,300],
   ['freq','f, Hz',950,1,1e6],['resonance','f₀, Hz',1000,1,1e6],['damping','ζ',.08,.001,1],
   ['acceleration','a, g',1,.001,1e5],['cold','Tc, K',270,100,400],['leakage','I₀, nA',1,1e-10,1e6],['bend','ε / g',.001,0,1]],
  [['width','t, ns',100,.1,1e5],['rise','τ, ns',2,.01,1e4],['voltage','U, V',20,.01,2e4],['resistance','R₀, Ω',10,.01,1e5],
   ['series','Rs, Ω',30,.01,1e5],['tcr','TCR, K⁻¹',.003,0,.01],['rth','Rθ, K/W',150,.1,1e6],
   ['capacity','Cθ, J/K',1e-8,1e-12,1],['clamp','U*, V',4,.01,1e4],['energy','E*, J',2e-6,1e-12,1]],
  [['shape','β',1.8,.1,10],['sigma','σ log',.45,.01,2],['early','t early, h',24,.001,1e6],['redundancy','N parallel',2,1,100]]
 ];
 fields.splice(10,0,...extras[g]);
 return {name,title,qual:true,fields,
  hint:'Учебный расчёт. Без файла создаётся серия. Для наблюдений используйте CSV, для начального разброса — историю отбора JSON.|Teaching model. Default data are simulated. Import observations CSV or selection JSON for initial variation.|教学模型。默认模拟数据。可导入观测 CSV 或分选 JSON。',
  run:p=>qualProcess.run(g,p),view:r=>qualView(r,g),
  setup({id,invalidate,calculate}){
   const field=k=>$(id(k)),grid=field('mode').closest('.labGrid');
   const visible=()=>field('limit').parentElement.style.display=field('auto').value==='yes'?'none':'';
   visible();field('auto').onchange=visible;
   function panel(label,keys){
    const el=document.createElement('details'),head=document.createElement('summary'),box=document.createElement('div');
    head.textContent=labText(label);box.className='labGrid';el.append(head,box);
    for(const k of keys)box.append(field(k).parentElement);
    grid.after(el);
   }
   panel('Серия и данные|Series and data|样本与数据',['levels','observations','selection']);
   panel('Эксплуатация и бюджет|Use and budget|使用与预算',['Ea','exponent','useT','maxT','mission','precision','slots','budget']);
   panel('Нагрузка и паузы|Stress and pauses|应力与暂停',['skip','reverse','coupling','tau','seed','spread','compete','schedule']);
   panel('Модель элемента|Element model|器件模型',extras[g].map(a=>a[0]));
   const upload=document.createElement('input'),clear=document.createElement('button');
   upload.type='file';upload.id='qualFile';upload.accept='.csv,.json';
   clear.textContent=labText('Очистить данные|Clear data|清除数据');
   grid.after(upload,clear);
   clear.onclick=()=>{for(const k of ['selection','observations','levels','schedule'])field(k).value='';upload.value='';calculate()};
   field('selection').maxLength=16000000;
   upload.onchange=async()=>{
    invalidate();
    try{
     const f=upload.files[0];labCheck(f.size<16000000);
     const text=await f.text();if(!upload.isConnected||upload.files[0]!==f)return;
     if(text.trimStart().startsWith('{')){
      const doc=JSON.parse(text);
      if(doc.format==='VLSI-sort/1'){field('selection').value=text;field('observations').value=''}
      else{
       labCheck(doc.group===g&&doc.format==='VLSI-qualification/1');
       for(const [k,,def] of fields){
        const v=doc.parameters[k];
        labCheck(Array.isArray(def)?def.some(([key])=>key===v):typeof def==='number'?Number.isFinite(v):typeof v==='string');
       }
       fields.forEach(([k])=>field(k).value=doc.parameters[k]);visible();
      }
     }else{field('observations').value=text;field('selection').value=''}
     calculate();
    }catch{$('sheetError').textContent=labText('Проверьте файл и раздел|Check file and section|检查文件和模块')}
   };
  },
  mount(r){$('qualSave').onclick=()=>download(name+'-qualification.json',JSON.stringify(r.report),'application/json')}
 };
});
function qualMenu(target){labMenu(target,Object.fromEntries(qualSheets.map(s=>[s.name+'Lab',s])))}
strings.qualLab='Ресурс|Lifetime|寿命';
$('qualLab').onclick=()=>labSheet(qualSheets[0]);
