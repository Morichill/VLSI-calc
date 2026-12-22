'use strict';
const activeLabels=[
 [
  "Предзатворная очистка · остаток Fe · cm⁻²|Pre-gate clean · Fe · cm⁻²|栅前清洗 · Fe · cm⁻²",
  "Оксид после хранения · толщина · nm|Stored oxide · thickness · nm|储存氧化层厚度 · nm",
  "Гидрофобная поверхность · угол смачивания · °|Hydrophobic surface · angle · °|疏水表面接触角 · °",
  "Остатки полимера · площадь покрытия · %|Polymer · coverage · %|聚合物覆盖率 · %",
  "Мегазвуковая ванна · доля частиц · 1|Megasonic · particles · 1|兆声清洗颗粒比例 · 1",
  "Сушка Марангони · плотность пятен · cm⁻²|Marangoni · spots · cm⁻²|马兰戈尼水斑密度 · cm⁻²",
  "Повторное осаждение Cu · поверхностная доза · cm⁻²|Cu redeposition · dose · cm⁻²|铜再沉积剂量 · cm⁻²",
  "Органика в камере · углеродное покрытие · 1|Organics · coverage · 1|有机碳覆盖率 · 1",
  "Память реактора · перенос B · cm⁻²|Reactor memory · B · cm⁻²|反应器记忆 · B · cm⁻²",
  "Загрязнение тыла · плотность Na · cm⁻²|Backside · Na · cm⁻²|背面钠密度 · cm⁻²"
 ],
 [
  "Карман n-типа · глубина перехода · nm|N well · junction · nm|N阱结深 · nm",
  "Карман p-типа · сопротивление слоя · Ω/□|P well · sheet resistance · Ω/□|P阱方阻 · Ω/□",
  "Ретроградный профиль · глубина пика · nm|Retrograde · peak depth · nm|逆向掺杂峰深 · nm",
  "Барьер прокола · активная концентрация · cm⁻³|Punch-through · active peak · cm⁻³|穿通抑制峰值 · cm⁻³",
  "Подстройка порога · заряд канала · C/cm²|Threshold · charge · C/cm²|阈值调节电荷 · C/cm²",
  "Карманное легирование halo · боковое проникновение · nm|Halo · lateral reach · nm|晕环横向范围 · nm",
  "Удлинитель стока · длина перекрытия · nm|Drain extension · overlap · nm|漏延伸重叠 · nm",
  "Поднятый исток · доля активации · 1|Raised source · activation · 1|抬高源极激活率 · 1",
  "Скрытый коллектор · размывание границы · nm|Buried collector · spread · nm|埋集电极展宽 · nm",
  "Полевой ограничитель · градиент концентрации · cm⁻³/nm|Field stop · gradient · cm⁻³/nm|场截止梯度 · cm⁻³/nm"
 ],
 [
  "Локальное окисление · длина птичьего клюва · nm|LOCOS · bird’s beak · nm|局部氧化鸟嘴 · nm",
  "Заполнение STI · остаточная пористость · 1|STI · porosity · 1|浅沟槽孔隙率 · 1",
  "Глубокая изоляция DTI · площадь шва · nm²|DTI · seam · nm²|深沟槽接缝 · nm²",
  "Боковая изоляция SOI · утонение края · nm|SOI · thinning · nm|绝缘体上硅边缘减薄 · nm",
  "Диэлектрик под плавником · высота изоляции · nm|Fin · isolation height · nm|鳍下隔离高度 · nm",
  "Внутренний спейсер GAA · длина отступа · nm|GAA spacer · recess · nm|环栅内侧墙凹进 · nm",
  "Подвешенный нанолист · остаточный прогиб · nm|Nanosheet · deflection · nm|纳米片挠度 · nm",
  "Вертикальный столбик · радиус основания · nm|Pillar · radius · nm|柱底半径 · nm",
  "Охранная канавка · радиус угла · nm|Guard trench · corner radius · nm|保护沟槽圆角 · nm",
  "Изоляция пикселей · оптический зазор · nm|Pixels · gap · nm|像素间隙 · nm"
 ],
 [
  "Межфазный SiOx · эквивалентная толщина · nm|SiOx · EOT · nm|SiOx等效厚度 · nm",
  "HfO₂ на Si · плотность ловушек · cm⁻²|HfO₂ · traps · cm⁻²|氧化铪陷阱 · cm⁻²",
  "Металл затвора · работа выхода · eV|Gate · work function · eV|栅功函数 · eV",
  "Поликремниевый затвор · обеднение · nm|Poly gate · depletion · nm|多晶硅耗尽 · nm",
  "Ферроэлектрик HZO · доля полярной фазы · 1|HZO · polar phase · 1|HZO极性相 · 1",
  "Туннельный оксид · толщина барьера · nm|Tunnel oxide · barrier · nm|隧穿势垒厚度 · nm",
  "Нитрид захвата · плотность центров · cm⁻²|Nitride · traps · cm⁻²|氮化物陷阱 · cm⁻²",
  "SiGe в истоке · мольная доля Ge · 1|Source · Ge · 1|源极锗含量 · 1",
  "Квантовая яма InGaN · ширина ямы · nm|InGaN · well width · nm|InGaN阱宽 · nm",
  "Барьер AlGaN · доля Al · 1|AlGaN · Al · 1|AlGaN铝含量 · 1"
 ],
 [
  "Печной разгон · градиент по радиусу · K/nm|Furnace · gradient · K/nm|炉温梯度 · K/nm",
  "Быстрый отжиг · пиковая температура · K|RTA · peak · K|快速退火峰温 · K",
  "Спайк-отжиг · время выше порога · s|Spike · time above threshold · s|尖峰超温时间 · s",
  "Ламповая вспышка · глубина прогрева · nm|Flash · depth · nm|闪光加热深度 · nm",
  "Лазерная рекристаллизация · глубина расплава · nm|Laser · melt depth · nm|激光熔深 · nm",
  "Восстановление решётки · доля аморфной фазы · 1|Recovery · amorphous fraction · 1|非晶相比例 · 1",
  "Окисление после имплантации · потеря Si · nm|Oxidation · Si loss · nm|氧化硅损耗 · nm",
  "Водородная пассивация · доля связанных центров · 1|Hydrogen · passivation · 1|氢钝化比例 · 1",
  "Силицидирование Ni · доля NiSi · 1|Ni · NiSi fraction · 1|硅化镍比例 · 1",
  "Охлаждение на держателе · остаточное напряжение · MPa|Cooling · stress · MPa|冷却应力 · MPa"
 ]
];
function areaSlice(r,y,key){
 const cells=r.structure.cells,columns=r.map3D.columns;
 const high=Math.max(1,...columns.map(c=>Math.max(...c.retained.flat())));
 const length=cells.at(-1).r;
 let svg='<svg viewBox="0 0 760 194" width="100%" style="max-height:270px;font-size:12px;fill:#28445d"><text x="4" y="12">z, nm</text>';
 cells.forEach((c,j)=>{
  const x=55+680*c.l/length,w=680*(c.r-c.l)/length;
  if(!c.open)svg+='<rect fill="#536679" x="'+x+'" y="6" width="'+w+'" height="8"/>';
  columns[j][key][y].forEach((value,k)=>{
   const f=Math.max(0,1+Math.log10(Math.max(1e-12,value/high))/6);
   const color='hsl('+(205-168*f)+' 72% '+(94-50*f)+'%)';
   svg+='<rect x="'+x+'" y="'+(16+4.5*k)+'" width="'+(w+.15)+'" height="4.65" fill="'+color+'"><title>x '+labNumber((c.l+c.r)/2)+' nm · z '+(k*5+2.5)+' nm · '+labNumber(value)+' cm⁻³</title></rect>';
  });
 });
 return svg+'<text x="20" y="26">0</text><text x="16" y="160">160</text><text x="55" y="181">0</text><text x="210" y="181">'+labNumber(high/1e6)+' … '+labNumber(high)+' cm⁻³ · log₁₀</text><text x="735" y="181" text-anchor="end">'+labNumber(length)+' nm</text></svg>';
}
const areaSheets=['Чистота поверхности|Surface cleaning|表面清洗','Легирование 3D|3D doping|三维掺杂',
 'Изоляция|Isolation|隔离','Стеки|Stacks|叠层','Тепловой цикл|Thermal cycle|热循环'].map((title,g)=>{
 const name='area'+g;
 const fields=[
  ['mode','Задача|Case|任务',activeLabels[g].map((s,i)=>[String(i),s])],
  ['material','Материал|Material|材料',['Si','SiC','SiO2'].map(v=>[v,v])],
  ['face','Грань|Face|晶面',[['100','(100)'],['111','(111)']]],
  ['grid','Сетка|Mesh|网格',[['auto','Сгущение|Adaptive|局部加密'],['fine','Мелкая|Fine|细网格'],['coarse','Базовая|Base|基础']]],
  ['dx','Δx, nm',5,.1,1000],['cut','Y · 0–63',32,0,63],
  ['maskHeight','Маска, нм|Mask, nm|掩模 nm',40,0,1000],
  ['film','Плёнка, нм|Film, nm|薄膜 nm',2,0,1e3],
  ['T1','T₁, K',g===0?345:950,250,2500],['t1','t₁, s',5,.001,100],['J1','J₁, s⁻¹',g===0?.01:.2,0,2],
  ['T2','T₂, K',g===0?310:1200,250,2500],['t2','t₂, s',8,.001,100],['J2','J₂, s⁻¹',g===0?.001:.05,0,2],
  ['branch','Ветвь B, × J₂|Branch B, × J₂|分支 B, × J₂',1.5,0,5],
  ['rate','k₉₀₀, s⁻¹',.12,0,2],['Ea','Eₐ, eV',g===0?.025:.25,0,2],
  ['limit','Макс. шаг состояния|Max state change|最大状态变化',.04,.005,.5],
  ['bias','U, V',1,-10,10],['background','N₀, cm⁻³',1e16,1,1e20],
  ['target','Цель|Target|目标',0,-1e26,1e26],['tolerance','Допуск ±|Tolerance ±|容差 ±',g===0?2e10:50,0,1e26],
  ['points','Точки · x (нм), значение, train/test|Points · x (nm), value, train/test|控制点 · x (nm), 值, train/test',''],
  ['data','Рельеф или структура JSON|Relief or structure JSON|形貌或结构 JSON','']
 ];
 const extra=[
  ['cover','Покрытие|Coverage|覆盖率',.45,0,1,[0]],['sites','Nₛ, cm⁻²',1e11,1,1e18,[0,3]],
  ['exchange','Обмен, с⁻¹|Exchange, s⁻¹|交换 s⁻¹',.03,0,1,[0]],['carry','Перенос ванны|Bath carryover|槽液携带率',.05,0,1,[0]],
  ['growth','Рост, нм|Growth, nm|生长 nm',4,0,100,[0,2,3,4]],
  ['dose','D, cm⁻²',1e13,0,1e18,[1]],['mobility','μ, cm²/Vs',150,1,1e4,[1]],
  ['rp','Rp, nm',45,15,140,[1]],['sigma','σ, nm',12,2,60,[1]],['tilt','ΔRp / Y, nm',1,-3,3,[1]],
  ['expansion','V / V₀|V / V₀|体积比',1.8,.1,4,[2]],['span','L, nm',50,.1,1e4,[2,4]],
  ['a','x₁',.2,0,1,[3]],['b','x₂',.45,0,1,[3]],['c','x₃',.6,0,1,[3]],['eps','εᵣ',20,1,100,[3]],
  ['threshold','T*, K',900,250,2500,[4]],['tau','τ, s',1,.1,50,[4]],['rolloff','Спад у края|Edge drop|边缘温降',.15,0,1,[4]]
 ];
 const defaults={sign:1};
 for(const [k,l,v,a,b,groups] of extra){
  defaults[k]=v;if(groups.includes(g))fields.splice(fields.length-4,0,[k,l,v,a,b]);
 }
 if(g===1)fields.splice(1,0,['sign','Примесь|Dopant|掺杂',[['1','n'],['-1','p']]]);
 return {name,title,fields,areas:true,
  hint:'Учебный разрез. Без файла — окно по центру. Вход JSON заменяет исходный рельеф. Сравните A и B при разном потоке второй операции.|Teaching section. Default central opening. JSON replaces initial geometry. Compare A and B at different second fluxes.|教学截面。默认中心开口，JSON 替换初始结构。比较第二步不同通量的分支。',
  run:p=>activeProcess.run(g,{...defaults,...p}),
  setup({id,invalidate,calculate}){
   const f=document.createElement('input'),data=$(id('data'));
   f.type='file';f.accept='.json';f.id='areaFile';data.parentElement.after(f);
   f.onchange=async()=>{
    const file=f.files[0];if(!file)return;
    invalidate();
    if(file.size>500000){$('sheetError').textContent='500 kB';return}
    const s=await file.text();if(!f.isConnected||f.files[0]!==file)return;
    data.value=s;calculate();
   };
  },
  view(r){
   const t=labText,n=v=>labNumber(v,4);
   return '<h3>'+esc(t(activeLabels[g][r.input.mode]))+'</h3>'+
    labMetrics({'min':r.scale[0],'max':r.scale[1],[t('Ячейки|Cells|单元')]:r.rows.length,
     [t('Откаты|Retries|重试')]:r.rejected,[t('Первый выход, нм|First outside, nm|首个超差 nm')]:r.violation??'✓'})+
    labPlot(r.rows,'x',[['start','0 s'],['first',r.times[1]+' s'],['end','A · '+n(r.times[2])+' s'],['branch','B']],'x, nm','',r.violation??-1)+
    '<div class="measureTools"><button id="areaA">'+t('Структура|Structure|结构')+' A ↓</button><button id="areaB">'+t('Структура|Structure|结构')+' B ↓</button></div>'+
    (r.residuals.length?'<table id="areaErrors"><thead><tr><th>x, nm</th><th>Set</th><th>Δ</th></tr></thead><tbody>'+
    r.residuals.map(a=>'<tr><td>'+n(a.x)+'</td><td>'+a.set+'</td><td>'+n(a.error)+'</td></tr>').join('')+'</tbody></table>':'')+
    (g===1?'<div class="measureTools"><select id="areaMap"><option value="activated">'+t('Активная|Active|活性')+'</option><option value="retained">'+t('Удержанная|Retained|保留')+'</option></select><label>Y <input type="range" min="0" max="7" value="4" id="areaY"></label></div><div id="areaSlice"></div>':'')+
    labPlot(r.rows,'x',[['height',t('Граница|Boundary|界面')]],'x, nm','nm',-1)+
    '<details><summary>'+t('Потенциал в центре · Пуассон 1D|Central potential · Poisson 1D|中心电势 · 一维泊松')+'</summary>'+
    labPlot(r.solver[Math.floor(r.solver.length/2)].potential.map((v,j)=>({z:5*j+2.5,v})),'z',[['v','φ']],'z, nm','V',-1)+'</details>';
  },
  mount(r){
   if(g===1){
    const show=()=>$('areaSlice').innerHTML=areaSlice(r,Number($('areaY').value),$('areaMap').value);
    for(const k of ['areaY','areaMap'])$(k).oninput=e=>{e.stopPropagation();show()};
    show();
   }
   for(const [key,doc] of [['A',r.structure],['B',r.alternative]])
    $('area'+key).onclick=()=>download(name+'-'+key+'.json',JSON.stringify(doc),'application/json');
  }
 };
});
function areaMenu(target){
 const menu=document.createElement('div');menu.className='measureTools labMenu';
 for(const s of areaSheets){
  const b=document.createElement('button');b.id=s.name+'Lab';b.textContent=labText(s.title);
  b.onclick=()=>labSheet(s);menu.append(b);
 }
 target.prepend(menu);
}
strings.activeAreas='Активные области|Active areas|有源区';
$('activeAreas').onclick=()=>labSheet(areaSheets[0]);
