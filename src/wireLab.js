'use strict';
const wireLabels=[
 [
  "Контакт к n-Si · удельное сопротивление · Ω·µm²|n-Si · apparent resistivity · Ω·µm²|n-Si表观电阻率 · Ω·µm²",
  "Контакт к p-Si · длина переноса · nm|p-Si · transfer length · nm|p-Si传输长度 · nm",
  "Контакт к SiGe · краевая плотность тока · A/cm²|SiGe · edge current density · A/cm²|SiGe边缘电流密度 · A/cm²",
  "Контакт к SiC · высота барьера · eV|SiC · barrier · eV|SiC势垒 · eV",
  "Контакт к GaN · сопротивление доступа · Ω|GaN · access resistance · Ω|GaN接入电阻 · Ω",
  "Самосовмещённый контакт · площадь перекрытия · nm²|Self-aligned · overlap · nm²|自对准重叠面积 · nm²",
  "Вольфрамовая пробка · падение напряжения · V|W plug · voltage · V|钨塞压降 · V",
  "Кобальтовый контакт · локальный нагрев · K|Co · heating · K|钴接触温升 · K",
  "Тыльный контакт · неравномерность тока · 1|Backside · current ratio · 1|背面电流比 · 1",
  "Заглублённая шина · сопротивление ввода · Ω|Buried rail · resistance · Ω|埋轨电阻 · Ω"
 ],
 [
  "Барьер TaN · покрытие боковины · 1|TaN · side coverage · 1|TaN侧壁覆盖 · 1",
  "Затравка Cu · разрыв на углу · nm|Cu seed · corner gap · nm|铜种子层断点 · nm",
  "Лайнер Ru · толщина дна · nm|Ru · bottom · nm|Ru底厚 · nm",
  "Гальваника Cu · скорость заполнения · nm/s|Cu plating · rate · nm/s|铜电镀速率 · nm/s",
  "Ускоритель в ванне · степень заполнения центров · 1|Accelerator · occupancy · 1|加速剂占比 · 1",
  "Подавитель осаждения · концентрация у входа · mol/L|Suppressor · inlet · mol/L|抑制剂入口浓度 · mol/L",
  "Двойной дамаскин · объём пустоты · nm³|Dual damascene · void · nm³|双镶嵌空洞体积 · nm³",
  "Бесшовное заполнение W · длина шва · nm|W · seam · nm|钨接缝 · nm",
  "Алюминиевая линия · подрез кромки · nm|Al · undercut · nm|铝边缘侧蚀 · nm",
  "Отжиг меди · размер зерна · nm|Cu anneal · grain · nm|铜退火晶粒 · nm"
 ],
 [
  "Пористый low-k · эффективная проницаемость · 1|Low-k · permittivity · 1|低介电常数 · 1",
  "Повреждение плазмой · толщина уплотнения · nm|Plasma · densification · nm|等离子致密层 · nm",
  "Воздушный зазор · объём воздуха · nm³|Air gap · volume · nm³|气隙体积 · nm³",
  "Крышка SiCN · непрерывность · 1|SiCN · continuity · 1|SiCN连续性 · 1",
  "Выравнивание оксида · остаточная ступень · nm|Oxide · step · nm|氧化物台阶 · nm",
  "Широкая медь · глубина вогнутости · nm|Cu · dishing · nm|铜凹陷 · nm",
  "Плотный металл · эрозия поля · nm|Metal · erosion · nm|金属侵蚀 · nm",
  "Фиктивные вставки · плотность заполнения · 1|Dummy · density · 1|填充密度 · 1",
  "Стоп CMP · запас толщины · nm|CMP · margin · nm|CMP余量 · nm",
  "Финишная пассивация · площадь вскрытия · nm²|Passivation · opening · nm²|钝化开口 · nm²"
 ],
 [
  "Соседние линии · взаимная ёмкость · F|Adjacent lines · coupling · F|相邻线互容 · F",
  "Пара слоёв · межслойная ёмкость · F|Layer pair · capacitance · F|层间电容 · F",
  "Поворот линии · добавочное сопротивление · Ω|Bend · extra R · Ω|弯角附加电阻 · Ω",
  "Столбик переходов · индуктивность · H|Via stack · L · H|通孔电感 · H",
  "Дифференциальная пара · волновое сопротивление · Ω|Pair · impedance · Ω|差分阻抗 · Ω",
  "Тактовая сеть · разброс задержки · s|Clock · skew · s|时钟偏差 · s",
  "Защитный экран · наводка · 1|Shield · coupling · 1|屏蔽耦合 · 1",
  "Спиральная катушка · добротность · 1|Coil · Q · 1|线圈品质因数 · 1",
  "Конденсатор MIM · тангенс потерь · 1|MIM · loss · 1|MIM损耗 · 1",
  "Резистор тонкой плёнки · температурный коэффициент · K⁻¹|Film · TCR · K⁻¹|薄膜温度系数 · K⁻¹"
 ],
 [
  "Кольцо питания · падение IR · V|Ring · IR drop · V|环形压降 · V",
  "Сетка верхнего металла · максимальный ток · A|Mesh · peak current · A|网格峰值电流 · A",
  "Локальная шина · плотность тока · A/cm²|Rail · current density · A/cm²|局部电流密度 · A/cm²",
  "Массив параллельных via · перекос токов · A|Vias · imbalance · A|通孔电流偏差 · A",
  "Тыльная разводка · сопротивление пути · Ω|Backside · path R · Ω|背面电阻 · Ω",
  "Развязывающая ёмкость · просадка · V|Decoupling · sag · V|去耦压降 · V",
  "Домен сна · бросок тока · A|Sleep · inrush · A|睡眠浪涌 · A",
  "Опорная земля · сдвиг потенциала · V|Ground · shift · V|地电位偏移 · V",
  "Питание аналогового блока · амплитуда пульсаций · V|Analog · ripple · V|模拟纹波 · V",
  "Силовая площадка · температура горячей точки · K|Pad · hot spot · K|焊盘热点 · K"
 ]
];
const wireTitles=['Контакты|Contacts|接触','Заполнение|Filling|填充','Диэлектрики и CMP|Dielectrics and CMP|介质与抛光',
 'Паразитные параметры|Parasitics|寄生参数','Питание|Power|供电'];
const wireSizes={width:'Ширина|Width|宽度',length:'Длина|Length|长度',depth:'Толщина|Thickness|厚度',pitch:'Шаг|Pitch|间距',gap:'Зазор|Gap|间隙'};
function wireView(r,g){
 const p=r.input,t=labText,num=v=>labNumber(v,4),j=p.pick,chosen=r.parts[j];
 const low=Math.min(...r.values),high=Math.max(...r.values);
 const w=p.n*p.pitch,h=p.n*(p.length+p.gap);
 const map=r.parts.map((a,k)=>{
  const x=440*(a.x-a.w/2)/w,y=310*a.y/h,width=440*a.w/w,height=310*p.length/h;
  const via=a.layers.V1,m2=a.layers.M2;
  const outline=(b,color)=>'<rect x="'+440*b[0]/w+'" y="'+310*b[1]/h+'" width="'+440*(b[2]-b[0])/w+'" height="'+310*(b[3]-b[1])/h+'" stroke="'+color+'" stroke-dasharray="3 2" fill="none"/>';
  const f=(r.values[k]-low)/(high-low||1),color='hsl('+(196-167*f)+' 64% '+(36+f*10)+'%)';
  return '<g data-wire="'+k+'" tabindex="0" role="button" style="cursor:pointer"><title>#'+k+' · '+num(r.values[k])+'</title>'+
   '<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" fill="'+color+'" stroke="'+(k===j?'#11273c':'none')+'" stroke-width="3"/>'+
   outline(m2,'#16364c')+outline(via,'#e1f3fc')+
   '<text x="'+(x+width/2)+'" y="'+(y+height/2+4)+'" fill="white" text-anchor="middle">'+k+'</text></g>';
 }).join('');
 const data=r.detail;
 const graph=[
  ()=>labPlot(data.cells,'x',[['J','J']],'x, nm','A/cm²',-1),
  ()=>labPlot(data.history,'time',[['volume',t('Полость|Cavity|空腔')]],'s','nm³',-1),
  ()=>labPlot(r.parts.map(a=>({x:a.id,h:wireProcess.cmp(p,a,p.T).step})),'x',[['h','CMP']],'ID','nm',-1),
  ()=>labPlot(r.spectrum.map(a=>({x:Math.log10(a.f),R:a.R})),'x',[['R','R AC']],'log₁₀ Hz','Ω',-1),
  ()=>labPlot(wireProcess.power(p,r.parts,p.T).map((a,x)=>({x,T:a.T})),'x',[['T','T']],'ID','K',-1)
 ][g]();
 const strongest=r.sensitivity[0];
 return '<h3>'+esc(t(wireLabels[g][p.mode]))+'</h3>'+labMetrics({
  ['#'+j]:r.values[j],[t('Номинал|Nominal|标称')]:r.nominal[j],
  [t('Плотность|Density|密度')]:chosen.density,
  [t('Влияет сильнее|Largest effect|最大影响')]:strongest.slope?t(wireSizes[strongest.key]):'—',
  [t('Варианты|Variants|变体')]:r.variants.length})+
  '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px"><div style="flex:1 1 270px">'+
  '<svg id="wireMap" width="100%" viewBox="-4 -4 448 316" style="max-height:300px;font-size:12px">'+map+'</svg>'+
  '<div class="measureTools"><button id="wireMax">max → #'+r.max+'</button><button id="wireSave">'+t('Старение|Aging|老化')+' JSON ↓</button></div>'+
  '<small id="wirePoly">M1 / V1 / M2 · '+esc(p.net)+' · nm · '+chosen.polygon.map(pt=>pt.map(num).join(', ')).join(' → ')+'</small></div>'+
  '<div style="flex:2 1 420px">'+graph+labPlot(r.rows,'T',[['value',t('Показатель|Metric|指标')]],'K','',-1)+'</div></div>'+
  '<details><summary>'+t('Допуски и чувствительность|Tolerances and sensitivity|公差和灵敏度')+'</summary><table><thead><tr><th>nm</th><th>Δ / ln x</th><th>−'+p.spread+'%</th><th>+'+p.spread+'%</th></tr></thead><tbody>'+
  r.sensitivity.map(a=>'<tr><td>'+t(wireSizes[a.key])+'</td><td>'+(a.slope===null?'—':num(a.slope))+'</td>'+[-1,1].map(sign=>{
   const v=r.variants.find(b=>b.key===a.key&&Math.sign(b.factor-1)===sign);
   return '<td>'+(v?num(v.value):'—')+'</td>';
  }).join('')+'</tr>').join('')+'</tbody></table></details>';
}
const wireSheets=wireTitles.map((title,g)=>{
 const name='wire'+g,fields=[
  ['mode','Задача|Case|任务',wireLabels[g].map((s,i)=>[String(i),s])],
  ['n','N × N',3,3,7],['pick','Полигон №|Polygon ID|图形编号',4,0,48],
  ...Object.keys(wireSizes).map((k,j)=>[k,wireSizes[k].split('|').map(v=>v+', nm').join('|'),[200,1200,100,360,120][j],1,1e5]),
  ['via','V1 × min(W,L)',.8,.01,1],['offset','Δx M2, nm',0,-1e5,1e5],
  ['site','Дефект №|Defect ID|缺陷编号',4,0,48],['void','Доля пустоты|Void fraction|空洞比例',.15,0,.99],
  ['T','T, K',340,250,650],['rho','ρ, nΩ·m',18,1,1e5],['alpha','α, K⁻¹',.0039,0,.01],
  ['current','I, A',.0001,1e-10,1],['eps','εᵣ',3.9,1,100],['freq','f, Hz',1e9,1,1e14],
  ['loss','tan δ',.005,0,1],['spread','Разброс ± %|Spread ± %|偏差 ± %',5,.1,80]
 ];
 const extra=[
  ['sheet','R□, Ω',40,.01,1e6,[0]],['rc','ρc, Ω·µm²',.1,.00001,1e4,[0,4]],
  ['thermal','Rθ, K/W',5000,0,1e7,[0,4]],['saturation','Iₛ, A',1e-12,1e-30,.1,[0]],
  ['richardson','A*, A/(cm² K²)',146,1,1e4,[0]],['seconds','t, s',12,.001,1e4,[1,2]],
  ['speed','v, nm/s',4,.001,1e4,[1,2]],['activation','Ea, eV',.06,0,.5,[1]],
  ['side','vₛ / v',1.2,.01,10,[1]],['lip','Δv / v',.8,0,10,[1]],['grain','d₀, nm',10,1,1000,[1]],
  ['seedMin','tₘᵢₙ, nm',15,.1,1e4,[1]],['adsorb','k, s⁻¹',.1,0,1e3,[1]],['bath','C, mol/L',.02,0,100,[1]],
  ['pressure','P / P₀',1,.01,10,[2]],['loading','β',.65,0,1,[2]],['pores','Пористость|Porosity|孔隙率',.3,0,.99,[2]],
  ['stop','Stop, nm',10,0,1e4,[2]],['shield','Экран × C|Shield × C|屏蔽 × C',2,0,100,[3]],
  ['extra','ΔI / I',.5,0,10,[4]],['voltage','U, V',1,.01,100,[4]],['cap','C, pF',100,.01,1e6,[4]],['pulse','Δt, ns',.1,.0001,1e6,[4]]
 ];
 for(const [k,l,v,a,b,groups] of extra)if(groups.includes(g))fields.push([k,l,v,a,b]);
 fields.push(['net','Сеть|Net|网络','VDD'],['profile','Сечения JSON · [[ширина, толщина], …], нм|Sections JSON · [[width, thickness], …], nm|截面 JSON · [[宽度, 厚度], …], nm','']);
 return {name,title,wires:true,fields,
  hint:'Учебный массив 3×3, 5×5 или 7×7. Нумерация с нуля по строкам. Выберите полигон на карте. Параметры материала задаются вручную.|Teaching array 3×3, 5×5 or 7×7. Select a polygon by zero-based row order. Enter material constants manually.|教学阵列 3×3、5×5 或 7×7。按行从零编号。选择图形并输入材料参数。',
  run:p=>wireProcess.run(g,p),view:r=>wireView(r,g),
  setup({id,invalidate,calculate}){
   const f=document.createElement('input');f.type='file';f.accept='.json';f.id='wireFile';
   $(id('profile')).parentElement.after(f);
   f.onchange=async()=>{
    invalidate();
    try{
     const file=f.files[0];labCheck(file.size<500000);
     const doc=JSON.parse(await file.text());
     if(!f.isConnected||file!==f.files[0])return;
     labCheck(doc.format==='VLSI-wire/1'&&doc.group===g);
     const values=fields.map(([k])=>doc.parameters[k]);
     labCheck(values.every((v,j)=>Array.isArray(fields[j][2])?fields[j][2].some(([k])=>k===v):
      typeof fields[j][2]==='number'?Number.isFinite(v):typeof v==='string'));
     fields.forEach(([k],j)=>$(id(k)).value=values[j]);calculate();
    }catch{$('sheetError').textContent=labText('Проверьте файл и раздел|Check file and section|检查文件和模块')}
   };
  },
  mount(r){
   function pick(j){$(name+'_pick').value=j;$('sheetRun').click()}
   $('wireMax').onclick=()=>pick(r.max);
   for(const e of $('wireMap').querySelectorAll('g')){
    e.onclick=()=>pick(e.dataset.wire);
    e.onkeydown=ev=>{if(ev.key==='Enter')pick(e.dataset.wire)};
   }
   $('wireSave').onclick=()=>download(name+'-aging.json',JSON.stringify(r.aging),'application/json');
  }
 };
});
function wireMenu(target){
 const el=document.createElement('div');el.className='measureTools labMenu';
 for(const s of wireSheets){
  const b=document.createElement('button');b.id=s.name+'Lab';b.textContent=labText(s.title);
  b.onclick=()=>labSheet(s);el.append(b);
 }
 target.prepend(el);
}
strings.wireLab='Межсоединения|Interconnects|互连';
$('wireLab').onclick=()=>labSheet(wireSheets[0]);
