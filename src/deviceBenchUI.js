'use strict';
const benchLabels=[
 [
  "МОП на Si · заряд инверсии · C/cm²|Si MOS · inversion charge · C/cm²|硅MOS反型电荷 · C/cm²",
  "Ультратонкая плёнка · энергия подзоны · eV|Thin film · subband · eV|超薄膜子带 · eV",
  "Двойной затвор · центроид заряда · nm|Double gate · charge centroid · nm|双栅电荷重心 · nm",
  "Плавник · эффективная ширина канала · nm|Fin · effective width · nm|鳍有效宽度 · nm",
  "Нанопровод · расщепление уровней · eV|Nanowire · splitting · eV|纳米线能级分裂 · eV",
  "Стопка нанолистов · заряд по листам · C/cm²|Nanosheets · sheet charge · C/cm²|纳米片电荷 · C/cm²",
  "SiGe канал · заселённость долин · 1|SiGe · valley occupation · 1|硅锗谷占据 · 1",
  "Гетеропереход AlGaAs · плотность двумерного газа · cm⁻²|AlGaAs · 2DEG · cm⁻²|砷化铝镓二维电子气 · cm⁻²",
  "Полярный AlGaN · изгиб зон · eV|AlGaN · bending · eV|氮化铝镓能带弯曲 · eV",
  "Резонансный барьер · положение резонанса · eV|Barrier · resonance · eV|势垒共振 · eV"
 ],
 [
  "Диод PiN · обратное восстановление · C|PiN · recovery charge · C|PiN恢复电荷 · C",
  "Диод JBS · обратная утечка · A|JBS · leakage · A|JBS漏电 · A",
  "Сверхпереход · напряжение пробоя · V|Superjunction · breakdown · V|超结击穿 · V",
  "Траншейный MOSFET · сопротивление канала · Ω|Trench MOS · resistance · Ω|沟槽MOS电阻 · Ω",
  "IGBT · хвост тока · A|IGBT · tail · A|IGBT尾电流 · A",
  "Тиристор · ток удержания · A|Thyristor · holding current · A|晶闸管维持电流 · A",
  "LDMOS · лавинный ток · A|LDMOS · avalanche · A|LDMOS雪崩 · A",
  "SiGe HBT · коэффициент усиления · 1|SiGe HBT · gain · 1|硅锗增益 · 1",
  "GaN HEMT · динамическое сопротивление · Ω|GaN · dynamic R · Ω|氮化镓动态电阻 · Ω",
  "Лавинный фотодиод · коэффициент умножения · 1|APD · multiplication · 1|雪崩光电二极管倍增 · 1"
 ],
 [
  "Плавающий затвор · порог стирания · V|Floating gate · erase threshold · V|浮栅擦除阈值 · V",
  "Вертикальная NAND · окно чтения · V|NAND · window · V|垂直NAND窗口 · V",
  "SONOS · удержанный заряд · C|SONOS · charge · C|SONOS电荷 · C",
  "FeFET · остаточная поляризация · C/m²|FeFET · polarization · C/m²|铁电极化 · C/m²",
  "ReRAM · проводимость нити · S|ReRAM · filament · S|阻变电导 · S",
  "Фазовая память · доля кристалла · 1|PCM · crystalline fraction · 1|相变结晶率 · 1",
  "STT-MRAM · вероятность записи · 1|MRAM · probability · 1|磁存储写入概率 · 1",
  "DRAM · время хранения · ns|DRAM · retention · ns|动态存储保持时间 · ns",
  "Селектор массива · ток полувыбора · A|Selector · half-select current · A|选择器半选电流 · A",
  "Мемристор · дрейф веса · 1|Memristor · drift · 1|忆阻器漂移 · 1"
 ],
 [
  "КМОП-пиксель · полная ёмкость ямы · e⁻|CMOS · full well · e⁻|像素满阱 · e⁻",
  "SPAD · вероятность регистрации · 1|SPAD · detection · 1|SPAD探测概率 · 1",
  "SiPM · число сработавших ячеек · 1|SiPM · fired cells · 1|SiPM触发数 · 1",
  "ПЗС · эффективность переноса · 1|CCD · charge transfer · 1|电荷转移效率 · 1",
  "ИК-детектор · обнаружительная способность · Jones|IR · detectivity · Jones|红外探测率 · Jones",
  "Микроболометр · изменение сопротивления · Ω|Bolometer · resistance change · Ω|测辐射热计电阻变化 · Ω",
  "Микросветодиод · мощность излучения · W|MicroLED · power · W|微发光二极管功率 · W",
  "Лазер VCSEL · пороговый ток · A|VCSEL · threshold · A|激光阈值 · A",
  "Оптрон · передача тока · 1|Optocoupler · transfer · 1|光耦传输 · 1",
  "Волноводный детектор · чувствительность · A/W|Waveguide · responsivity · A/W|波导响应度 · A/W"
 ],
 [
  "Инвертор CMOS · задержка переключения · s|CMOS · delay · s|反相器延迟 · s",
  "Кольцевая цепь · частота · Hz|Ring · frequency · Hz|环形频率 · Hz",
  "Ячейка SRAM 6T · запас помехоустойчивости · V|SRAM · noise margin · V|静态存储噪声容限 · V",
  "Триггер · время установки · s|Latch · setup · s|触发器建立时间 · s",
  "Зеркало тока · ошибка копирования · 1|Mirror · mismatch · 1|电流镜误差 · 1",
  "Пара усилителя · напряжение смещения · V|Differential pair · offset · V|差分对失调 · V",
  "Опорный источник · дрейф напряжения · V/K|Reference · drift · V/K|基准漂移 · V/K",
  "Драйвер затвора · длительность фронта · s|Driver · rise time · s|驱动器上升时间 · s",
  "Силовой полумост · потери переключения · J|Half bridge · loss · J|半桥开关损耗 · J",
  "Усилитель считывания · минимальный сигнал · V|Sense amp · threshold · V|读出放大器阈值 · V"
 ]
];
const benchTitles=['Квантовый слой|Quantum layer|量子层','Перенос и пробой|Transport and breakdown|输运与击穿',
 'Память|Memory|存储','Сенсоры|Sensors|传感器','Прибор и схема|Device and circuit|器件与电路'];
function benchView(r,g){
 const p=r.input,t=labText,n=v=>labNumber(v,4),m=r.point;
 const graph=g===0?labPlot(m.profile,'x',[['n','n']],'nm','cm⁻³',-1):
  g===1?labPlot(m.profile,'x',[['electron','Iₙ'],['hole','Iₚ']],'nm','A',-1):
  g===2?labPlot(r.rows,'t',[['state','z']],'ns','1',-1):
  g===3?labPlot(m.profile,'x',[['generation','G']],'nm','cm⁻³ s⁻¹',-1):
  labPlot(m.profile,'x',[['voltage','V']],'nm','V',-1);
 const statuses={field:'Превышено поле|Field limit exceeded|超过电场限制',solver:'Нет сходимости|Not converged|未收敛',ok:'В пределах поля|Within field limit|电场范围内'};
 return '<h3>'+esc(t(benchLabels[g][p.mode]))+'</h3>'+
 labMetrics({[t('Показатель|Metric|指标')]:m.metric,'I, A':m.port.I,'U, V':m.port.V,'∂I/∂V, S':r.gm,
  'E, V/cm':r.field,'|U|max, V':r.boundary,[t('Режим|Status|状态')]:t(statuses[r.status])})+
 '<div class="measureTools"><button id="benchSave">'+t('Рабочая точка|Operating point|工作点')+' ↓</button><span id="benchRestored"></span></div>'+
 '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr));gap:12px">'+graph+
 labPlot(r.sweep,'v',[['I','DC'],['up','→'],['back','←']],'V','A',p.bias)+
 labPlot(r.rows,'t',[['I',t('Импульс|Pulse|脉冲')]],'ns','A',p.sample)+
 labPlot(r.temperatures,'T',[['value',t('Показатель|Metric|指标')]],'K','',p.T)+
 labPlot(r.sensitivity,'x',[['delta',t('Влияние на ток|Current sensitivity|电流灵敏度')]],'nm','A',r.peak.x)+
 labPlot(r.compact.held,'v',[['I',t('Расчёт|Reference|参考')],['predicted',t('Интерполяция|Interpolated|插值')]],'V','A',-1)+'</div>'+
 '<h4>'+t('Невязки и ошибки|Residuals and errors|残差和误差')+'</h4>'+
 labMetrics({...r.worst,'ΔI (Δt/2), A':r.transientError,'max |ΔI|, A':r.compact.maxError})+
 (m.memoryCell?labPlot(m.memoryCell.curve,'gate',[['out','Vout']],'Vin, V','V',-1):'')+
 (m.levels?'<table><tr><th>j</th><th>E, eV</th><th>Ns, cm⁻²</th></tr>'+m.levels.map((a,j)=>'<tr><td>'+(j+1)+'</td><td>'+n(a.E)+'</td><td>'+n(a.sheet)+'</td></tr>').join('')+'</table>':'');
}
const benchSheets=benchTitles.map((title,g)=>{
 const name='bench'+g;
 const fields=[
  ['mode','Задача|Case|任务',benchLabels[g].map((s,i)=>[String(i),s])],
  ['bias','U, V',g===0?.065:.45,-1.5,1.5],['common','Vref, V',0,-10,10],
  ['supply','VDD, V',1,.01,5],['load','R, Ω',1e4,1,1e9],
  ['L','L, nm',g===0?8:60,2,100],['ND','ND, cm⁻³',1e16,0,1e19],
  ['T','T, K',300,200,550],['life','τ, ns',5,.01,1e6],['sample','Δt, ns',10,.001,1e6],
  ['steps','Шагов на фазу|Steps per phase|每阶段步数',24,4,512],
  ['amplitude','δU, V',.0005,1e-6,.05],['limit','Emax, V/cm',3e5,1,1e8]
 ];
 const extra=[
  ['mu','μ, cm²/Vs',300,1,1e4,[0,1,3,4]],['aspect','W/L',2,.01,1e3,[0,4]],
  ['mass','m*/m₀',.19,.02,2,[0]],['EF','EF, eV',-.08,-.4,.15,[0]],
  ['valley','ΔEᵥ, eV',.03,0,1,[0]],['eqe','EQE',.25,0,1,[3]],
  ['offset','ΔEc, eV',.2,0,1,[0]],['sheets','Листов|Sheets|纳米片数',3,1,30,[0]],
  ['area','S, µm²',1,.01,1e4,[1,2,3]],['ion','α₀, cm⁻¹',2e5,0,1e6,[1]],
  ['critical','E₀, V/cm',3e5,1e3,1e7,[1]],['barrier','Φ, eV',.4,.01,2,[1]],
  ['traps','ΔR/R',.5,0,10,[1]],['threshold','Vth, V',.33,.01,1,[2,4]],
  ['gain','β, V⁻¹',8,.1,30,[2,3]],['Ea','Ea, eV',.2,.01,.8,[2]],
  ['retention','τ / τ₀',.05,.00001,1,[2]],['off','Goff, S',1e-6,1e-12,.01,[2]],
  ['on','Gon, S',.001,.00001,1,[2]],['polar','P₀, C/m²',.2,.01,2,[2]],
  ['window','ΔV, V',.5,0,10,[2]],['light','P, µW',2,0,1e5,[3]],['lambda','λ, nm',850,100,2e4,[3]],
  ['absorb','α, cm⁻¹',1e5,0,1e7,[3]],['dark','Idark, pA',10,0,1e6,[3]],
  ['pixels','Ячеек|Cells|单元数',1000,1,1e6,[3]],['resistance','R₀, Ω',1e4,1,1e8,[3]],
  ['thermal','Rθ, K/W',1e5,1,1e9,[3]],['tcr','TCR, K⁻¹',-.02,-1,1,[3]],
  ['led','ILED, A',.001,1e-9,1,[3]],['thresholdJ','Jth, A/cm²',1e3,1,1e7,[3]],
  ['cap','C, fF',10,.001,1e5,[3,4]],['stages','Каскады|Stages|级数',5,1,1000,[3,4]],
  ['ratio','βp/βn',1.2,.01,100,[4]],['oxide','tox, nm',3,.2,100,[4]],['modulation','λ, V⁻¹',.03,0,1,[4]]
 ];
 for(const [k,l,v,a,b,groups] of extra)if(groups.includes(g))fields.push([k,l,v,a,b]);
 fields.push(['column','Столбец (−1 центр)|Column (−1 center)|列 (−1 中心)',-1,-1,255],
  ['useFilm','Толщина|Thickness|厚度',[['no','L'],['yes','Из процесса|Process|工艺']]],
  ['restart','Состояние JSON|State JSON|状态 JSON',''],
  ['data','Активные области JSON|Active areas JSON|有源区 JSON','']);
 return {name,title,bench:true,fields,
  hint:'Учебные модели. Выберите показатель и задайте коэффициенты. Файл JSON принимает структуру из «Активных областей» или рабочую точку этого раздела.|Teaching models. Set coefficients manually. Load an active-area structure or an operating point from this section.|教学模型。请手动设置系数。导入有源区结构或本节工作点。',
  run:p=>{
   const {restart,...params}=p;
   let first=null;
   if(restart){
    const doc=JSON.parse(restart);labCheck(doc.g===g);first=deviceBench.restore(doc);
   }
   return deviceBench.run(g,params,first);
  },view:r=>benchView(r,g),
  setup({id,invalidate,calculate}){
   $(id('restart')).parentElement.hidden=true;
   const reset=document.createElement('button');reset.type='button';reset.hidden=true;
   reset.textContent=labText('Сбросить состояние|Reset state|重置状态');
   reset.onclick=()=>{$(id('restart')).value='';reset.hidden=true;calculate()};
   $('sheetRun').after(reset);
   const f=document.createElement('input');f.type='file';f.accept='.json';f.id='benchFile';
   $(id('data')).parentElement.after(f);
   f.onchange=async()=>{
    invalidate();
    try{
     const file=f.files[0];labCheck(file.size<600000);
     const raw=await file.text();if(!f.isConnected||file!==f.files[0])return;
     const doc=JSON.parse(raw);
     if(doc.format==='VLSI-active/1'){reset.hidden=true;$(id('restart')).value='';$(id('data')).value=raw;calculate();return}
     const first=deviceBench.restore(doc);
     labCheck(doc.g===g);
     for(const [k,,def] of fields){
      const v=k==='restart'?JSON.stringify({format:doc.format,g,...first}):doc.parameters[k];
      labCheck(Array.isArray(def)?def.some(([key])=>key===v):typeof def==='number'?Number.isFinite(v):typeof v==='string');
      $(id(k)).value=v;
     }
     reset.hidden=false;calculate();
     if($('benchRestored'))$('benchRestored').textContent='I₀ = '+labNumber(first.I)+' A · V₀ = '+labNumber(first.V)+' V';
    }catch{$('sheetError').textContent=labText('Проверьте файл и раздел|Check file and section|检查文件和模块')}
   };
  },
  mount(r){$('benchSave').onclick=()=>download(name+'-bias.json',JSON.stringify(r.snapshot),'application/json')}
 };
});
function benchMenu(target){labMenu(target,Object.fromEntries(benchSheets.map(s=>[s.name+'Lab',s])))}
strings.deviceBench='Прибор и схема|Device bench|器件与电路';
$('deviceBench').onclick=()=>labSheet(benchSheets[0]);
