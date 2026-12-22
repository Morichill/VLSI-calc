'use strict';
const assemblyLabels=[
 [
  "Временный носитель · кривизна пластины · m⁻¹|Carrier · curvature · m⁻¹|临时载体曲率 · m⁻¹",
  "Обратная шлифовка · глубина микротрещин · µm|Grinding · crack depth · µm|背磨裂纹深度 · µm",
  "Утонение травлением · остаточная толщина · µm|Thinning · remaining thickness · µm|减薄剩余厚度 · µm",
  "Лента резки · натяжение · N/mm|Tape · tension · N/mm|切割胶带张力 · N/mm",
  "Алмазная резка · длина скола · µm|Saw · chip length · µm|刀片崩边长度 · µm",
  "Скрытая лазерная резка · ширина зоны повреждения · µm|Stealth dicing · damage width · µm|隐形切割损伤宽度 · µm",
  "Плазменное разделение · шероховатость торца · µm|Plasma · edge roughness · µm|等离子切割粗糙度 · µm",
  "Снятие с ленты · усилие отрыва · N|Detaping · peel force · N|剥离力 · N",
  "Захват вакуумом · прогиб кристалла · µm|Vacuum · deflection · µm|真空吸取挠度 · µm",
  "Установка на рамку · угол наклона · mrad|Frame · tilt · mrad|框架倾角 · mrad"
 ],
 [
  "Клеевой слой · доля пустот · 1|Adhesive · voids · 1|胶层空洞率 · 1",
  "Спекание Ag · пористость шва · 1|Sintered Ag · porosity · 1|烧结银孔隙率 · 1",
  "Эвтектическая посадка · толщина слоя · µm|Eutectic · thickness · µm|共晶层厚度 · µm",
  "Припой под кристаллом · площадь смачивания · mm²|Solder · wetted area · mm²|焊料润湿面积 · mm²",
  "Золотая проволока · прочность шейки · N|Gold wire · neck strength · N|金线颈部强度 · N",
  "Алюминиевый клин · площадь сварки · mm²|Al wedge · weld area · mm²|铝楔焊面积 · mm²",
  "Медная клипса · контактное давление · MPa|Cu clip · pressure · MPa|铜夹压力 · MPa",
  "Шарик припоя · высота после оплавления · µm|Ball · height · µm|焊球高度 · µm",
  "Медный столбик · сдвиг на интерфейсе · 1|Cu pillar · shear · 1|铜柱剪切 · 1",
  "Гибридное соединение · доля непроконтактов · 1|Hybrid · open fraction · 1|混合键合未接触率 · 1"
 ],
 [
  "TSV в кремнии · радиус зоны напряжений · µm|Si TSV · stress radius · µm|硅通孔应力半径 · µm",
  "Стеклянный переход · напряжение кромки · MPa|Glass via · edge stress · MPa|玻璃通孔边缘应力 · MPa",
  "Микробамп · деформация припоя · 1|Bump · strain · 1|微凸点应变 · 1",
  "Кремниевый интерпозер · прогиб · µm|Si interposer · bow · µm|硅中介层翘曲 · µm",
  "Органический мост · смещение краёв · µm|Bridge · shift · µm|有机桥偏移 · µm",
  "Чиплет логики · перекос посадки · mrad|Chiplet · tilt · mrad|芯粒倾角 · mrad",
  "Стек HBM · температура верхнего слоя · K|HBM · top temperature · K|堆叠顶层温度 · K",
  "Веерная разводка RDL · растяжение линии · µm|RDL · extension · µm|重布线伸长 · µm",
  "Встроенный кристалл · усадка заполнителя · µm|Embedded die · shrinkage · µm|嵌入芯片收缩 · µm",
  "Монтаж пластина к пластине · ошибка совмещения · µm|Wafer bond · alignment · µm|晶圆对准误差 · µm"
 ],
 [
  "Заполнитель под кристаллом · длина непролива · mm|Underfill · unfilled length · mm|底填缺胶长度 · mm",
  "Пресс-компаунд · степень отверждения · 1|Mold · cure · 1|模塑料固化度 · 1",
  "Лак платы · толщина покрытия · µm|Coating · thickness · µm|涂层厚度 · µm",
  "Керамическая крышка · напряжение шва · MPa|Ceramic lid · stress · MPa|陶瓷盖应力 · MPa",
  "Металлическая крышка · утечка газа · mm³/s|Metal lid · leak · mm³/s|金属盖泄漏 · mm³/s",
  "Оптическое окно · помутнение · 1|Window · haze · 1|光窗雾度 · 1",
  "Геттер корпуса · остаточная ёмкость · mm³|Getter · remaining capacity · mm³|吸气剂剩余容量 · mm³",
  "Гибкий вывод · отслоение · 1|Flex · delamination · 1|柔性引线分层 · 1",
  "Герметик датчика · влагопоглощение · 1|Seal · moisture · 1|密封吸湿 · 1",
  "Заливка модуля · объёмная усадка · 1|Potting · shrinkage · 1|灌封收缩 · 1"
 ],
 [
  "Паста TIM · сопротивление контакта · K/W|TIM · resistance · K/W|导热膏热阻 · K/W",
  "Теплораспределитель · перепад температуры · K|Spreader · temperature drop · K|均热板温差 · K",
  "Керамика DBC · тепловой поток · W/mm²|DBC · flux · W/mm²|陶瓷基板热流 · W/mm²",
  "Основание модуля · температура подошвы · K|Base · temperature · K|底板温度 · K",
  "Переходы платы · доля отведённой мощности · 1|PCB vias · power share · 1|过孔功率占比 · 1",
  "Радиатор · температура рёбер · K|Fins · temperature · K|翅片温度 · K",
  "Жидкостная плита · температура выхода · K|Cold plate · outlet · K|液冷出口温度 · K",
  "Микроканалы · неравномерность охлаждения · K|Microchannels · imbalance · K|微通道温差 · K",
  "Тепловая трубка · эффективная проводимость · W/(m·K)|Heat pipe · conductivity · W/(m·K)|热管热导率 · W/(m·K)",
  "Закрытый корпус · время прогрева · s|Case · warm-up · s|封装升温时间 · s"
 ]
];
const assemblyTitles=['Подготовка кристалла|Die preparation|芯片制备','Монтаж|Attachment|贴装',
 'Интеграция|Integration|集成','Защита корпуса|Protection|封装防护','Отвод тепла|Cooling|散热'];
function assemblyDrawing(r){
 const p=r.input,t=labText,n=v=>labNumber(v,4);
 const height=(p.base+p.bond+p.die)/1000;
 const ref=Math.max(...r.rows.flatMap(a=>[a.fixed,a.free,a.alternative].map(Math.abs)))*p.scale/1000;
 const zoom=Math.min(445/p.L,150/(height+2*ref)),cy=114;
 const X=x=>254+x*zoom,Y=z=>cy-(z-height/2)*zoom;
 let svg='<svg id="assemblySection" viewBox="0 0 760 228" width="100%" style="max-height:300px;fill:#28445d;font-size:12px">';
 const text=(x,y,s)=>'<text x="'+x+'" y="'+y+'">'+esc(s)+'</text>';
 svg+=text(12,15,t('Сечение A · перемещения ×|Section A · displacement ×|截面 A · 位移 ×')+p.scale);
 const line=(z,k)=>r.rows.map(a=>[X(a.x),Y(z+a[k]*p.scale/1000)].join(','));
 r.A.model.layers.forEach((a,j)=>{
  svg+='<polygon points="'+line(a.frame.z,'free').concat(line(a.frame.z+a.h,'free').reverse()).join(' ')+'" fill="'+['#a6bfd8','#edb458','#13766f'][j]+'"><title>'+esc(a.material)+' · '+n(a.h*1000)+' µm</title></polygon>';
 });
 for(const [key,color] of [['fixed','#32528b'],['alternative','#ad490e']])
  svg+='<polyline points="'+line(height,key).join(' ')+'" fill="none" stroke="'+color+'" stroke-dasharray="5 3" stroke-width="1.6"/>';
 const k=Math.min(218/p.L,158/p.W),x=640-p.L*k/2,y=112-p.W*k/2;
 svg+=text(526,15,t('Интерфейс · вид сверху|Interface · plan|界面俯视图'))+
  '<rect x="'+x+'" y="'+y+'" width="'+p.L*k+'" height="'+p.W*k+'" fill="#d4e6ed" stroke="#48748c"/>'+
  '<circle cx="'+(640+p.cx*k)+'" cy="'+(112-p.cy*k)+'" r="'+p.radius*k+'" fill="#b14d29"/>'+
  '<circle cx="'+(640+p.probeX*k)+'" cy="'+(112-p.probeY*k)+'" r="4" fill="#075a55" stroke="white"/>'+
  text(12,216,t('Синий — опора A · оранжевый — свободная B|Blue · clamped A / orange · free B|蓝色 · 固定 A / 橙色 · 自由 B'))+
  text(526,216,'X / Y · '+n(p.L)+' × '+n(p.W)+' mm');
 return svg+'</svg>';
}
function assemblyView(r,g){
 const p=r.input,t=labText,n=v=>labNumber(v,5),a=r.A;
 const val=x=>x===null?t('Вне интервала|Outside interval|超出时间范围'):x;
 const chart=g===4?labPlot(a.heat.history,'time',[['die','Si'],['base',p.baseMat],['sink',t('Радиатор|Sink|散热器')]],'s','K',-1):
  g===3?labPlot(a.wet.history,'time',[['rh','RH']],'s','1',-1):
  g===2?labPlot(a.stackNodes.flat(),'z',[['T','T']],'mm','K',-1):
  labPlot(r.rows,'x',[['pressure','P']],'mm','MPa',p.probeX);
 return '<h3>'+esc(t(assemblyLabels[g][p.mode]))+'</h3>'+
  labMetrics({['A · '+p.matA]:val(a.value),['B · '+p.matB]:val(r.B.value),'P95 · A':val(r.q95),
   [t('Дефект, мм²|Void, mm²|空洞 mm²')]:p.L*p.W-a.area,
   [t('Датчик, мкм|Probe, µm|探头 µm')]:r.probe.displacement})+
  assemblyDrawing(r)+'<div class="measureTools"><button id="assemblySave">'+t('История для испытаний|Test history|测试历史')+' JSON ↓</button><small id="assemblyProbe">'+esc(r.probe.surface)+' · XYZ, mm · '+r.probe.xyz.map(n).join(' / ')+'</small></div>'+
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr));gap:10px">'+
  labPlot(r.rows,'x',[['free','A'],['fixed',t('Опора A|Clamped A|固定 A')],['alternative','B']],'mm','µm',p.probeX)+chart+'</div>'+
  '<details><summary>'+t('Пиковые нагрузки и разброс|Peak loads and spread|峰值负载和离散度')+'</summary>'+
  labPlot(a.cooling,'fraction',[['pressure','P'],['stress','τ']],'0 … 1','MPa',-1)+
  '<table><thead><tr><th>#</th><th>Si, µm</th><th>h, µm</th><th>mrad</th><th>N</th><th>A</th></tr></thead><tbody>'+
  r.draws.map((v,j)=>'<tr><td>'+(j+1)+'</td>'+[v.die,v.bond,v.tilt,v.force,v.value].map(x=>'<td>'+(x===null?'—':n(x))+'</td>').join('')+'</tr>').join('')+'</tbody></table></details>'+
  '<details><summary>'+t('Операции и остаточный сдвиг|Sequence and residual shift|工序及残余位移')+'</summary>'+
  '<table><thead><tr><th>#</th><th>K</th><th>F, N</th><th>R, N</th><th>κ, m⁻¹</th><th>Δ, µm</th></tr></thead><tbody>'+
  a.phases.map((v,j)=>'<tr><td>'+t(['Установка|Place|放置','Крепление|Clamp|固定','Охлаждение|Cool|冷却','Снятие|Release|释放'][j])+'</td>'+
  [v.temperature,v.force,v.reaction,v.curvature*1000,v.residual*1000].map(x=>'<td>'+n(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></details>';
}
const assemblySheets=assemblyTitles.map((title,g)=>{
 const name='assembly'+g;
 const materials=first=>[first,...['Si','glass','Cu','epoxy','solder','AlN'].filter(k=>k!==first)].map(k=>[k,({glass:'Стекло|Glass|玻璃',epoxy:'Эпоксид|Epoxy|环氧',solder:'Припой|Solder|焊料'})[k]||k]);
 const fields=[
  ['mode','Задача|Case|任务',assemblyLabels[g].map((s,i)=>[String(i),s])],
  ['matA','Слой A|Joint A|接合 A',materials('epoxy')],['matB','Слой B|Joint B|接合 B',materials('solder')],
  ['baseMat','Основание|Substrate|基板',materials('Cu')],
  ['L','L, mm',10,.1,500],['W','W, mm',8,.1,500],
  ['die','Si, µm',160,1,5000],['bond','Слой, мкм|Joint, µm|接合 µm',40,.5,2000],
  ['base','Основание, мкм|Substrate, µm|基板 µm',600,5,10000],
  ['attach','T₀, K',410,200,800],['T','T, K',300,200,800],['stress','σ₀, MPa',20,-2000,2000],
  ['force','F, N',35,0,1e4],['fixture','K, N/mm',15000,0,1e8],['tilt','Перекос, мрад|Tilt, mrad|倾斜 mrad',.15,-100,100],
  ['yield','τᵧ, MPa',20,.01,1e6],['strength','σ*, MPa',100,.01,1e5],
  ['radius','Дефект R, мм|Void R, mm|空洞半径 mm',.8,0,200],['cx','X₀, mm',0,-250,250],['cy','Y₀, mm',0,-250,250]
 ];
 const extra=[
  ['damage','d₀, µm',2,0,500,[0]],['exposure','t, s',.001,0,100,[0]],['diffusivity','a, µm²/s',8e4,0,1e9,[0]],
  ['roughness','Ra, µm',.1,0,1e3,[0]],['peel','F / W, N/mm',.2,0,100,[0]],
  ['porosity','Пористость|Porosity|孔隙率',.1,0,1,[1]],['via','TSV R, µm',10,.1,1e3,[2]],
  ['shrink','Усадка|Shrinkage|收缩率',.02,0,1,[2,3]],['power','P Si, W',3,.001,1e4,[2,4]],
  ['time','t, s',g===3?3600:120,.001,1e7,[3,4]],['initialRH','RH₀',.05,0,1,[3]],['RH','RH',.85,0,1,[3]],
  ['diffusion','D, mm²/s',1e-7,1e-14,.1,[3]],['swelling','β',.01,0,1,[3]],['tau','τ, s',400,.001,1e7,[3]],
  ['cure','k, s⁻¹',.001,0,1,[3]],['permeability','P, mm²/s',1e-10,0,1,[3]],['haze','H / RH',.2,0,10,[3]],
  ['capacity','V, mm³',3,0,1e5,[3]],['boardPower','Плата, Вт|Board, W|电路板 W',1,0,1e3,[4]],
  ['rBoard','R PCB, K/W',15,.01,1e4,[4]],['rSink','R HS, K/W',3,.01,1e4,[4]],
  ['cDie','C Si, J/K',.02,.001,1e4,[4]],['cCase','C case, J/K',.6,.001,1e4,[4]],
  ['cSink','C HS, J/K',6,.001,1e4,[4]],['flow','ṁcₚ, W/K',10,.01,1e5,[4]]
 ];
 for(const [k,l,v,a,b,groups] of extra)if(groups.includes(g))fields.push([k,l,v,a,b]);
 fields.push(['seed','Выборка|Seed|种子',69,0,4294967295],['tolerance','Допуск ± %|Tolerance ± %|公差 ± %',5,0,60],
  ['angleTol','± mrad',.05,0,10],['scale','Увеличение ×|Display scale ×|显示放大 ×',10,1,1e3],
  ['surface','Датчик|Sensor|传感器',[['die','Si'],['joint','Слой|Joint|接合'],['base','Основание|Base|基板']]],
  ['probeX','X, mm',0,-250,250],['probeY','Y, mm',0,-250,250],
  ['X','ΔX, mm',0,-1e3,1e3],['Y','ΔY, mm',0,-1e3,1e3],['angle','φ, °',0,-360,360],
  ['data','Активные области JSON|Active areas JSON|有源区 JSON','']);
 return {name,title,assembly:true,fields,
  hint:'Учебный разрез Si, соединения и основания. Масштаб влияет только на рисунок. Файл — структура активных областей или история этой лаборатории.|Teaching section through Si, joint and base. Scale affects drawing only. Load active areas or this lab’s history.|硅、接合层与基板的教学截面。比例仅影响显示。可导入有源区或本实验历史。',
  run:p=>assemblyProcess.run(g,p),view:r=>assemblyView(r,g),
  setup({id,invalidate,calculate}){
   const grid=$(id('mode')).closest('.labGrid');
   const group=(label,keys,expanded)=>{
    const panel=document.createElement('details'),head=document.createElement('summary'),box=document.createElement('div');
    head.textContent=labText(label);box.className='labGrid';panel.open=expanded;
    for(const key of keys)box.append($(id(key)).parentElement);
    panel.append(head,box);grid.before(panel);
   };
   const keys=fields.map(a=>a[0]);
   group('Геометрия и материалы|Geometry and materials|几何及材料',keys.slice(0,keys.indexOf('attach')),true);
   group('Режим и дефекты|Conditions and defects|工况与缺陷',keys.slice(keys.indexOf('attach'),keys.indexOf('seed')),true);
   group('Допуски, датчик и оси|Tolerances, probe and axes|公差、探头与坐标轴',keys.slice(keys.indexOf('seed'),-1),false);
   const f=document.createElement('input');f.type='file';f.accept='.json';f.id='assemblyFile';
   $(id('data')).parentElement.after(f);
   f.onchange=async()=>{
    invalidate();
    try{
     const file=f.files[0];labCheck(file.size<600000);
     const raw=await file.text();if(!f.isConnected||file!==f.files[0])return;
     const doc=JSON.parse(raw);
     if(doc.format==='VLSI-active/1')$(id('data')).value=raw;
     else{
      labCheck(doc.format==='VLSI-assembly/1'&&doc.group===g);
      for(const [k,,def] of fields){
       const v=doc.parameters[k];
       labCheck(Array.isArray(def)?def.some(([key])=>key===v):typeof def==='number'?Number.isFinite(v):typeof v==='string');
      }
      fields.forEach(([k])=>$(id(k)).value=doc.parameters[k]);
     }
     calculate();
    }catch{$('sheetError').textContent=labText('Проверьте файл и раздел|Check file and section|检查文件和模块')}
   };
  },
  mount(r){$('assemblySave').onclick=()=>download(name+'-history.json',JSON.stringify(r.history),'application/json')}
 };
});
function assemblyMenu(target){labMenu(target,Object.fromEntries(assemblySheets.map(s=>[s.name+'Lab',s])))}
strings.assemblyLab='Сборка|Assembly|封装';
$('assemblyLab').onclick=()=>labSheet(assemblySheets[0]);
