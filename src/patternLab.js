'use strict';
const patternLabels=[
 "Плотная решётка · шаг|Dense grating · pitch|密集光栅 · 节距",
 "Одиночная линия · ширина|Single line · width|孤立线 · 线宽",
 "Внутренний угол · радиус скругления|Inner corner · radius|内角 · 圆角半径",
 "Конец дорожки · укорочение|Line end · shortening|线端 · 缩短量",
 "Массив отверстий · диаметр|Contact array · diameter|孔阵列 · 直径",
 "Разреженные островки · минимальный зазор|Islands · minimum gap|稀疏岛 · 最小间距",
 "Фазовая граница · смещение края|Phase boundary · edge shift|相位边界 · 边缘偏移",
 "Вспомогательные элементы OPC · расстояние до линии|OPC assist · distance|辅助图形 · 间距",
 "Метки совмещения · центр метки|Alignment mark · centre|对准标记 · 中心",
 "Стык полей · ошибка сшивки|Stitch · offset|拼接 · 误差",
 "Контактная печать · ширина полутени|Contact print · penumbra|接触曝光 · 半影",
 "Проекция i-line · контраст|i-line · contrast|i线 · 对比度",
 "KrF · глубина фокуса|KrF · depth of focus|KrF · 焦深",
 "Иммерсия ArF · широта экспозиции|ArF immersion · exposure latitude|ArF 浸没 · 曝光裕度",
 "Кольцевое освещение · наклон края|Annular · slope|环形照明 · 斜率",
 "Дипольное освещение · анизотропия разрешения|Dipole · anisotropy|双极照明 · 各向异性",
 "Фазовая маска · минимум интенсивности|Phase shift · minimum intensity|相移掩膜 · 最低强度",
 "Отражательная маска EUV · сдвиг тени|EUV · shadow|极紫外 · 阴影偏移",
 "Высокая апертура EUV · ширина перехода|High NA EUV · transition|高数值孔径 · 过渡宽度",
 "Рассеянный свет · паразитная засветка|Flare · background|杂散光 · 背景",
 "Нанесение резиста · толщина покрытия|Coat · thickness|涂胶 · 厚度",
 "Сушка · остаток растворителя|Bake · solvent|烘烤 · 残余溶剂",
 "Подслой BARC · амплитуда стоячей волны|BARC · standing wave|抗反射层 · 驻波",
 "Позитивный резист · растворимая доля|Positive · soluble fraction|正胶 · 可溶比例",
 "Негативный резист · доля сшивки|Negative · crosslink fraction|负胶 · 交联度",
 "Химическое усиление · выход кислоты|Amplification · acid yield|化学放大 · 酸产率",
 "Постэкспозиционный прогрев · длина диффузии|PEB · diffusion length|曝光后烘烤 · 扩散长度",
 "Проявитель · остаток плёнки|Developer · residual film|显影 · 残膜",
 "Промывка рисунка · прогиб линий|Rinse · line deflection|冲洗 · 偏转",
 "Сушка рисунка · доля слипшихся элементов|Dry · collapse fraction|干燥 · 倒塌比例",
 "Электронный луч · радиус обратного рассеяния|Electron beam · backscatter radius|电子束 · 背散射半径",
 "Многолучевая запись · полосатость|Multibeam · banding|多束 · 条纹",
 "Лазерная запись · диаметр пятна|Laser · spot diameter|激光 · 光斑直径",
 "Ионная запись · ширина следа|Ion beam · track width|离子束 · 轨迹宽度",
 "Наноимпринт · остаточная толщина|Imprint · residual layer|压印 · 残层",
 "Направленная самосборка · доля пропусков|Self-assembly · missing fraction|自组装 · 缺失率",
 "Двойная экспозиция · смещение подрешётки|Double exposure · offset|双重曝光 · 偏移",
 "Боковые спейсеры SADP · разброс шага|SADP · pitch spread|双重图形 · 节距差",
 "Четверение SAQP · асимметрия линий|SAQP · asymmetry|四重图形 · 不对称",
 "Маска обрезки · запас перекрытия|Cut mask · margin|切割掩膜 · 裕量",
 "Жёсткая маска · потеря размера|Hard mask · CD loss|硬掩膜 · 尺寸损失",
 "Канавка STI · угол стенки|STI · wall angle|浅槽 · 侧壁角",
 "Затворный рисунок · смещение границы|Gate · edge shift|栅极 · 边缘偏移",
 "Шаблон плавника · разброс высоты|Fin · height spread|鳍 · 高度偏差",
 "Стоп-слой · остаточная толщина|Etch stop · remaining thickness|停止层 · 余厚",
 "Контактное окно · площадь дна|Contact · bottom area|接触孔 · 底面积",
 "Глубокое отверстие · конусность|Deep via · taper|深孔 · 锥度",
 "Плотный массив переходов · доля перемычек|Vias · bridge fraction|通孔 · 桥连比例",
 "Рельеф памяти · изгиб канала|Memory · channel bow|存储器 · 沟道弯曲",
 "Окно пассивации · отступ от площадки|Passivation · clearance|钝化 · 边距"
];
const patternUnits=[
 ['nm','nm','nm','nm','nm','nm','nm','nm','nm','nm'],
 ['nm','1','nm','%','nm⁻¹','1','I','nm','nm','I'],
 ['nm','1','1','1','1','1','nm','nm','nm','1'],
 ['nm','1','nm','nm','nm','1','nm','nm','nm','nm'],
 ['nm','°','nm','nm','nm','nm²','1','1','nm','nm']
];
function patternView(r,g){
 const p=r.input,m=+p.mode,t=labText,n=labNumber;
 const metric=t(patternLabels[g*10+m]).split(' · ').at(-1)+' ('+patternUnits[g][m]+')';
 const metrics={[metric]:r.metric,'EPE₀, nm':r.preEpe,'EPE, nm':r.epe,'ΔS₀, %':r.preError,'ΔS, %':r.error,
  [t('Потери|Lost|缺失')]:r.top.lost,[t('Разрывы|Splits|断裂')]:r.top.split,[t('Мосты|Bridges|桥连')]:r.top.bridges,
  [t('Лишние|Extra|多余')]:r.top.extra,'∂EPE (h)':r.slope,'∂EPE (h/2)':r.fine};
 const max=Math.max(...r.field,1e-8);
 function map(title,code,palette){
  const paths=palette.map(()=>'');
  for(let i=0;i<4096;i++){
   let k=code(i),w=1;
   while(i%64+w<64&&code(i+w)===k)w++;
   paths[k]+='M'+(i%64)+' '+(i>>6)+'h'+w+'v1h-'+w+'Z';i+=w-1;
  }
  return '<figure style="margin:0;flex:1;min-width:145px"><figcaption>'+title+'</figcaption><svg viewBox="0 0 64 64" width="100%" role="img" aria-label="'+esc(title)+'"><g transform="translate(0 64) scale(1 -1)" shape-rendering="crispEdges">'+
   paths.map((v,i)=>v?'<path fill="'+palette[i]+'" d="'+v+'"/>':'').join('')+'</g>'+
   '<circle cx="'+r.edge.x+'" cy="'+(64-r.edge.y)+'" r="1.3" stroke="#101c2a" stroke-width=".4" fill="#ffdf4f"/><path stroke="#102b46" stroke-width=".45" d="M'+r.edge.x+' '+(64-r.edge.y)+'l'+(5*r.edge.nx)+' '+(-5*r.edge.ny)+'"/>'+
   (p.mark?'<circle cx="'+r.point[0]+'" cy="'+(64-r.point[1])+'" r="2" fill="none" stroke="#f08e14" stroke-width=".6"/>':'')+'</svg></figure>';
 }
 const windowAxes=g===1?'Δz, nm':'σ, nm';
 let windowHTML='<table id="patternWindow"><thead><tr><th>'+windowAxes+' / ×</th>'+r.window.rows.slice(0,7).map(a=>'<th>'+n(a.gain,2)+'</th>').join('')+'</tr></thead><tbody>';
 for(let j=0;j<5;j++){
  const row=r.window.rows.slice(7*j,7*j+7);
  windowHTML+='<tr><th>'+n(row[0].x,4)+'</th>'+row.map(v=>'<td style="background:'+(v.ok?'#d5f2e7':'#fde5dd')+';color:#153549">'+(v.ok?'✓'+v.region:'×')+' '+n(v.error,3)+'</td>').join('')+'</tr>';
 }
 return labMetrics(metrics)+'<div style="display:flex;flex-wrap:wrap;gap:12px" id="patternMaps">'+
  map(t('Цель|Target|目标'),i=>r.target[i],['#edf2f6','#17577a'])+
  map(t('Отклик|Response|响应'),i=>Math.round(7*r.field[i]/max),['#152b4c','#1c4570','#225d85','#247f94','#19998e','#54ba87','#acdb7b','#f4e976'])+
  map(t('Совмещение|Overlay|叠加'),i=>r.target[i]+2*r.output[i],['#edf2f6','#c85131','#7058ac','#147662'])+'</div>'+
  '<small>'+t('Зелёный — совпадение, красный — потери, фиолетовый — избыток. Жёлтая метка показывает нормаль профиля. Прочерк означает отсутствие измеримого пересечения.|Green matches, red missing, purple added. Yellow marks the profile origin. A dash means no measurable crossing.|绿色重合，红色缺失，紫色多余，黄色表示剖面原点。横线表示无法测量。')+'</small>'+
  '<div class="measureTools"><button id="patternSave">'+t('Рельеф JSON ↓|Relief JSON ↓|轮廓 JSON ↓')+'</button>'+
  '<button id="patternMarks">'+t('Метки JSON ↓|Marks JSON ↓|标记 JSON ↓')+'</button>'+
  '<button id="patternPick">'+t('К первой ошибке|First error|首个误差')+'</button></div>'+
  labPlot(r.rows,'nm',[['before',t('До|Before|校正前')],['after',t('После|After|校正后')],['level','L']],'nm','Y',0)+
  (r.slices?labPlot(r.slices,'depth',[['cd','CD']],'z, nm','nm'):'')+
  '<p>'+t('Окно · номер области и ошибка площади (%)|Window · region and area error (%)|窗口 · 区域与面积误差 (%)')+'</p><div style="overflow:auto">'+windowHTML+'</tbody></table></div>';
}
const patternGroups=[
 ['reticle2','Ретикл · 2D|Reticle · 2D|掩膜版 · 2D'],
 ['projection2','Экспозиция · 2D|Projection · 2D|投影曝光 · 2D'],
 ['resist2','Резист · 2D|Resist · 2D|光刻胶 · 2D'],
 ['direct2','Прямая запись · 2D|Direct write · 2D|直接写入 · 2D'],
 ['transfer2','Перенос рельефа · 2D|Relief transfer · 2D|图形转移 · 2D']
];
function patternSheet(g){
 const [name,title]=patternGroups[g];
 const modes=patternLabels.slice(g*10,g*10+10).map((s,i)=>[String(i),s]);
 const optics=[[365,.5,40],[365,.6,40],[248,.75,25],[193,1.35,15],[193,1.1,16],[193,1.1,16],[193,1.1,16],[13.5,.33,4],[13.5,.55,2],[193,1.1,16]];
 const common=[
  ['mode','Задача|Case|任务',modes],
  ['layout','Источник|Source|来源',[['demo','Пример|Example|示例'],['layout','GDS / OASIS'],['json','JSON']]],
  ['polarity','Полярность|Polarity|极性',[['light','Прямая|Normal|正'],['dark','Обратная|Inverse|反']]],
  ['background','Фон|Background|背景',[['opaque','Cr · 0%'],['attenuated','MoSi · 6%'],['custom','Свой|Custom|自定义']]],
  ['transmission','T',.02,0,1],['scale','Масштаб ретикла|Reduction|缩小倍数',4,.1,100],
  ['dx','Δx, nm',g===1?40:10,.1,10000],['probe','Y (0…63)',31,0,63],['x','X (0…64)',24,0,64],
  ['bias','Δ mask, nm',0,-100,100],['rule','Min CD, nm',5,0,1000],
  ['dxShift','ΔX, nm',1,-1000,1000],['dyShift','ΔY, nm',0,-1000,1000],
  ['level','Порог|Level|阈值',.5,.01,.99],['blur','σ, nm',g===3?5:10,0,2000],
  ['dose','Доза ×|Dose ×|剂量 ×',g===2?2:1,.01,10],['opc','OPC, nm',0,-200,200],
  ['noise','Шум ±|Noise ±|噪声 ±',0,0,1],['seed','Seed',57,0,4294967295],['tolerance','ΔS max, %',10,0,100]
 ];
 const extra=[
  [],
  [['lambda','λ, nm',365,1,1000],['na','NA',.5,.01,1.6],['sigma','σ source',.6,0,1],['focus','Δz, nm',25,-5000,5000],
   ['shadow','EUV Δx, nm',3,-100,100],['flare','Flare',.08,0,1]],
  [['thickness','h, nm',200,.1,1e5],['seconds','t, s',35,0,3600],['shrink','k dry, s⁻¹',.001,0,.1],
   ['reflect','BARC · R',.1,0,1],['lambda','λ, nm',193,1,1000],['rate','R, nm/s',10,0,1000],
   ['gamma','γ',2,.1,10],['D','D, nm²/s',2,0,100],['bake','PEB, s',30,0,3600],['capillary','b, nm',2,0,100]],
  [['tail','σ₂, nm',80,.1,2000],['eta','η',.25,0,1],['residual','h min / h',.15,0,1],['thickness','h, nm',100,1,10000],['split','Δ, nm',120,0,5000]],
  [['thickness','h, nm',200,1,10000],['taper','Δ wall, nm',12,0,1000],['bow','Bow, nm',8,-1000,1000],
   ['rate','R, nm/s',3,0,1000],['seconds','t, s',40,0,3600]]
 ][g];
 return {name,title,hint:'Учебное поле 64 × 64. GDS — активный слой от левого нижнего угла окна. JSON — контуры в нм. Периодическое продолжение.|Teaching grid 64 × 64. GDS uses active layer from lower left of window. JSON contours in nm. Periodic boundary.|教学网格 64 × 64。GDS 使用窗口左下角起的当前层，JSON 轮廓单位为纳米。周期边界。',
 fields:[...common,...extra,['col','Die X',0,-1e5,1e5],['row','Die Y',0,-1e5,1e5],
  ['originX','X₀, mm',0,-1000,1000],['originY','Y₀, mm',0,-1000,1000],['stepX','Pitch X, mm',5,.01,500],['stepY','Pitch Y, mm',5,.01,500],
  ['layer','JSON · Layer','1/0'],['data','JSON · nm',''],['mark','Метка JSON|Mark JSON|标记 JSON','']],
 run:p=>patternProcess.run(g,p),view:r=>patternView(r,g),
 setup({id,calculate,invalidate}){
  const field=k=>$(id(k));
  function visible(){
   const m=+field('mode').value;
   const show=(k,v)=>{if(field(k))field(k).parentElement.style.display=v?'':'none'};
   show('transmission',field('background').value==='custom');show('scale',field('layout').value!=='demo');
   show('rule',g===0);show('blur',g!==1);show('dose',g!==4);
   show('shadow',m===7);show('flare',m===9);
   show('tail',m===0||m===3);show('eta',m<=1||m===3);show('residual',m===4);show('split',m===6||m===9);
  }
  field('layout').onchange=field('background').onchange=visible;
  field('mode').onchange=()=>{
   const m=+field('mode').value;
   if(g===1){
    const [l,na,dx]=optics[m];
    field('lambda').value=l;field('na').value=na;field('dx').value=dx;
    field('background').value=m===6?'attenuated':'opaque';
    field('focus').value=m>=7&&m<=8?5:25;
   }
   field('mark').value='';visible();
  };
  visible();
  for(const key of ['data','mark']){
   const upload=document.createElement('input');
   upload.type='file';upload.id=id(key+'File');upload.accept='.json';field(key).parentElement.after(upload);
   field(key).maxLength=1500000;
   upload.onchange=async()=>{
    const file=upload.files[0];if(!file)return;
    invalidate();
    if(file.size>1500000){$('sheetError').textContent='Max 1.5 MB';return}
    const raw=await file.text();if(!upload.isConnected||upload.files[0]!==file)return;
    try{
     const obj=JSON.parse(raw);
     if(key==='data'){
      field('layout').value='json';field('data').value=raw;
      if(obj.format==='VLSI-relief/1'){field('dx').value=obj.dx;field('layer').value=obj.layers[0].layer}
      visible();
     }else field('mark').value=JSON.stringify(obj.points?.[0]||obj);
     calculate();
    }catch{ $('sheetError').textContent='JSON ?' }
   };
  }
 },
 mount(r){
  $('patternSave').disabled=!r.relief.layers[0].rings.length;
  $('patternSave').onclick=()=>download(name+'-relief.json',JSON.stringify(r.relief),'application/json');
  $('patternMarks').disabled=!r.marks.length;
  $('patternMarks').onclick=()=>download(name+'-marks.json',JSON.stringify({unit:'mm',points:r.marks}),'application/json');
  $('patternPick').disabled=!r.marks.length;
  $('patternPick').onclick=()=>{$(name+'_mark').value=JSON.stringify(r.marks[0]);$('sheetRun').click()};
 }};
}
for(let g=0;g<5;g++)lithoLab(patternSheet(g));
