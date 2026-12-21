'use strict';
// Each row defines a bounded teaching model. Coefficients are illustrative.
const lessonModels=[
 ['Рост сухого оксида|Dry oxidation|干氧氧化','t (min)','SiO₂ (nm)',0,120,'O₂ · 1000 °C · Si(100)','√(100² + 160x) − 100',x=>Math.sqrt(10000+160*x)-100,0,'1 h = 60 min'],
 ['Паровое окисление|Steam oxidation|湿氧氧化','t (min)','SiO₂ (nm)',0,90,'H₂O · 1000 °C · Si(100)','√(200² + 4800x) − 200',x=>Math.sqrt(40000+4800*x)-200,0,'1 µm = 1000 nm'],
 ['Фотолитографическая доза|Exposure dose|光刻剂量','D (mJ/cm²)','PAC (%)',0,120,'365 nm · 1 µm · D₀ = 48 mJ/cm²','100 exp(−x/48)',x=>100*Math.exp(-x/48),1,'1 J/cm² = 1000 mJ/cm²'],
 ['Фокусировка проекции|Projection focus|投影聚焦','Δz (µm)','MTF (%)',-1,1,'365 nm · NA = 0.5 · 500 mm⁻¹','90 exp(−(x/0.55)²)',x=>90*Math.exp(-((x/.55)**2)),2,'1 µm = 1000 nm'],
 ['Селективность проявления|Development selectivity|显影选择比','S (1)','Δh (nm)',2,32,'h₀ = 800 nm · R₁/R₂ = S · R₁t = h₀','800/x',x=>800/x,1,'S = R₁/R₂ ≠ R₂/R₁'],
 ['Анизотропное травление|Anisotropic etching|各向异性刻蚀','A (%)','ΔCD (nm)',0,100,'h = 300 nm · A = 100(1 − vₓ/vᵧ)','600(1 − x/100)',x=>600*(1-x/100),1,'90% = 0.90'],
 ['Распределение пробега ионов|Ion range distribution|离子射程分布','z (nm)','C (10¹⁸ cm⁻³)',0,200,'Q = 10¹⁴ cm⁻² · Rp = 100 nm · σ = 30 nm','13.298076 exp(−0.5((x−100)/30)²)',x=>13.298076*Math.exp(-.5*((x-100)/30)**2),2,'1 nm = 10⁻⁷ cm'],
 ['Активация после отжига|Anneal activation|退火激活','t (s)','Nₐ/N (%)',0,120,'1000 °C · τ = 30 s · N = 10¹⁹ cm⁻³','95(1 − exp(−x/30))',x=>95*(1-Math.exp(-x/30)),0,'1 min = 60 s'],
 ['Разгонка фосфора|Phosphorus drive-in|磷扩散','t (min)','σ (nm)',0,120,'P · D = 2 nm²/s · σ₀ = 30 nm','√(900 + 240x)',x=>Math.sqrt(900+240*x),0,'1 cm² = 10¹⁴ nm²'],
 ['Сопротивление базы|Base sheet resistance|基区方块电阻','N (10¹⁷ cm⁻³)','R□ (Ω/□)',1,10,'μ = 150 cm²/(V·s) · h = 1 µm · q = 1.602×10⁻¹⁹ C','1/(0.0002403x)',x=>1/(.0002403*x),1,'1 µm = 10⁻⁴ cm'],
 ['Формирование перехода|Junction formation|结形成','Cs/Nb (1)','xⱼ (nm)',2,100,'C(z) = Cs exp(−z²/(2σ²)) · σ = 80 nm · Nb = 10¹⁶ cm⁻³','80√(2 ln x)',x=>80*Math.sqrt(2*Math.log(x)),0,'ln ≠ log₁₀'],
 ['Молекулярно-лучевой рост|Molecular beam epitaxy|分子束外延','t (min)','h (nm)',0,45,'Si · F = 1 ML/s · s = 0.9 · 0.136 nm/ML','0.136 × 0.9 × 60x',x=>.136*.9*60*x,0,'1 min = 60 s'],
 ['Рост SiC на Si|SiC on Si|硅基碳化硅','t (s)','SiC (nm)',0,300,'Si(111) · 1250 °C · k = 3 nm²/s · h₀ = 2 nm','√(4 + 3x)',x=>Math.sqrt(4+3*x),0,'k [nm²/s] ≠ v [nm/s]'],
 ['Магнетронное покрытие|Magnetron coating|磁控溅射','P (W)','h (nm)',30,300,'Al · Ar 0.5 Pa · t = 10 min · 0.08 nm/(min·W)','0.8x',x=>.8*x,0,'1 kW = 1000 W'],
 ['Испарение металла|Metal evaporation|金属蒸发','r (cm)','h (nm)',0,20,'Al · H = 15 cm · h(0) = 150 nm · cos θ','150/(1 + (x/15)²)²',x=>150/(1+(x/15)**2)**2,1,'1 cm = 10 mm'],
 ['Насыщение ALD|ALD saturation|原子层沉积饱和','t (s)','GPC (Å/cycle)',0,2,'Al₂O₃ · 200 °C · τ = 0.4 s','1.1(1 − exp(−x/0.4))',x=>1.1*(1-Math.exp(-x/.4)),0,'1 Å = 0.1 nm'],
 ['Смыкание островков|Island coalescence|岛状聚合','r (nm)','θ (%)',0,24,'N = 0.002 nm⁻² · Poisson','100(1 − exp(−0.002πx²))',x=>100*(1-Math.exp(-.002*Math.PI*x*x)),0,'1 nm⁻² = 10¹⁴ cm⁻²'],
 ['Релаксация SiGe|SiGe relaxation|硅锗弛豫','h (nm)','R (%)',0,160,'Si₀.₈Ge₀.₂ · hc = 20 nm · λ = 50 nm','100(1 − exp(−max(0,x−20)/50))',x=>100*(1-Math.exp(-Math.max(0,x-20)/50)),0,'20 nm = 0.02 µm'],
 ['Пористая плёнка|Porous film|多孔薄膜','φ (%)','ρ (g/cm³)',0,75,'Si · ρ₀ = 2.33 g/cm³ · ρgas = 0','2.33(1 − x/100)',x=>2.33*(1-x/100),1,'1 g/cm³ = 1000 kg/m³'],
 ['Текстура поликристалла|Polycrystal texture|多晶织构','ω (°)','I/I₀ (%)',-15,15,'(111) · σ = 5° · ω₀ = 0°','100 exp(−0.5(x/5)²)',x=>100*Math.exp(-.5*(x/5)**2),2,'π rad = 180°']
];
const lessonTrends=['Рост или плато с ростом|Increasing or rising after a plateau|上升或平台后上升','Убывание|Decreasing|下降','Внутренний максимум|Interior maximum|内部峰值'];
function lessonProject(mode,variant,grid){
 const i=Number(mode),n=Number(grid);
 labCheck(Number.isInteger(i)&&i>=0&&i<lessonModels.length&&Number.isInteger(variant)&&variant>=1&&variant<=9999&&[8,16,32,64].includes(n));
 const [,x,y,a,b,fixed,formula]=lessonModels[i];
 const threshold=[50,370,81,60,363,400,7,88,110,3560,138,220,22,145,100,1.06,80,82,1.15,60][i];
 // Vary both the upper endpoint and the off-grid probe. Keep the peak inside.
 const u=((variant*7919+i*337)%10000)/10000;
 const end=a+(b-a)*(.84+.16*u),probe=a+(end-a)*(.61+.22*u);
 return {format:'VLSI-lesson/1',mode:i,variant,grid:n,x,y,start:a,end,probe,fixed,formula,threshold};
}
function lessonRun(p){
 const f=lessonModels[p.mode][7],h=(p.end-p.start)/p.grid;
 const rows=Array.from({length:p.grid+1},(_,k)=>{
  const x=p.start+h*k;return {x,y:f(x)};
 });
 const k=Math.floor((p.probe-p.start)/h),lo=rows[k],hi=rows[k+1];
 const estimate=lo.y+(hi.y-lo.y)*(p.probe-lo.x)/h;
 const exact=f(p.probe),tol=Math.abs(estimate-exact)+.00051;
 return {rows,lo,hi,estimate,exact,tol};
}
function lessonNumeric(raw){
 const value=String(raw).trim().replace(',','.');
 return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)&&Number.isFinite(Number(value));
}
function lessonGrade(r,raw){
 return lessonNumeric(raw)&&Math.abs(Number(String(raw).replace(',','.'))-r.exact)<=r.tol;
}
function lessonMount({project:p}){
 const t=labText,[title,x,y,,,fixed,formula,,trend,hint]=lessonModels[p.mode],root=$('sheetResult');
 const num=v=>String(+v.toPrecision(10));
 const info=labMetrics({[t('Вариант|Variant|编号')]:p.variant,[t('Интервалы|Intervals|区间数')]:p.grid,[x]:num(p.start)+' … '+num(p.end)})+
  '<p>'+t('Постоянные условия|Fixed conditions|固定条件')+' · '+esc(fixed)+'</p>'+
  '<p><b>'+t('Гипотеза|Hypothesis|假设')+'</b> · '+t('Модуль разности опыта и контроля достигает заданного порога.|The absolute difference between probe and control reaches the threshold.|实验与对照的差值绝对值达到阈值。')+' <b>|Δ| ≥ '+p.threshold+' · '+y+'</b>'+'</p>'+
  '<p>'+t('Контроль|Control|对照')+' · '+x+' = '+num(p.start)+' &nbsp; '+t('Опыт|Probe|实验')+' · '+x+' = '+num(p.probe)+' → '+y+'</p>';
 const predict=t('Как изменится график?|Predict the curve|预测曲线');
 root.innerHTML=info+'<div class="measureTools"><button id="lsProject">'+t('Стартовый проект|Starter project|起始项目')+' ↓</button><label>'+predict+' <select id="lsForecast"><option value="">—</option>'+lessonTrends.map((s,i)=>opt(String(i),t(s))).join('')+'</select></label><button id="lsRun" disabled>'+t('Провести опыт|Run experiment|开始实验')+'</button></div><div id="lsWork"></div>';
 root.oninput=e=>e.stopPropagation();
 $('lsProject').onclick=()=>download('lesson-'+p.mode+'-'+p.variant+'.json',JSON.stringify(p,null,2),'application/json');
 const forecast=$('lsForecast'),work=$('lsWork');
 forecast.onchange=()=>{$('lsRun').disabled=!forecast.value};
 $('lsRun').onclick=()=>{
  if(!forecast.value)return;
  const r=lessonRun(p),control=r.rows[0].y;
  const range=Math.max(...r.rows.map(v=>v.y))-Math.min(...r.rows.map(v=>v.y));
  forecast.disabled=$('lsRun').disabled=true;
  const graph=labPlot(r.rows,'x',[['y',y]],x,y,p.probe);
  const table='<table style="width:100%;text-align:right;font-variant-numeric:tabular-nums"><thead><tr><th>'+x+'</th><th>'+y+'</th></tr></thead><tbody>'+r.rows.map(v=>'<tr'+(v===r.lo||v===r.hi?' style="font-weight:bold"':'')+'><td>'+num(v.x)+'</td><td>'+num(v.y)+'</td></tr>').join('')+'</tbody></table>';
  const context='<p>'+predict+' · '+t(lessonTrends[+forecast.value])+'</p><p>'+y+' = '+esc(formula)+' &nbsp; x → '+x+'</p>'+graph+
   labMetrics({[t('Контроль|Control|对照')]:num(control),[t('Размах по узлам|Node range|节点极差')]:num(range),'x₁ → y₁':num(r.lo.x)+' → '+num(r.lo.y),'x₂ → y₂':num(r.hi.x)+' → '+num(r.hi.y)});
  const prompt=t('Интерполируйте по двум выделенным узлам. Округлите до трёх знаков после запятой.|Interpolate between the marked nodes. Round to three decimal places.|在标出的两点间插值，保留三位小数。');
  const compare=t('Сравните контроль и опыт. Укажите разность с единицами, проверьте гипотезу и объясните расхождение с прогнозом.|Compare control and probe. Give the difference with units, test the hypothesis and explain any forecast error.|比较对照与实验，给出差值和单位，检验假设并解释预测偏差。');
  const rubric='<h3>'+t('Критерии защиты · 10 баллов|Assessment · 10 points|评分标准 · 10分')+'</h3><ul>'+
   ['2 · Прогноз формы и его обоснование|2 · Curve forecast and reasoning|2 · 曲线预测和依据','2 · Фактор, постоянные и единицы|2 · Factor, fixed conditions and units|2 · 因素、固定条件及单位','3 · Интерполяция и точность сетки|3 · Interpolation and grid accuracy|3 · 插值和网格精度','3 · Разность, гипотеза и ограничения модели|3 · Difference, hypothesis and model limits|3 · 差值、假设和模型局限'].map(s=>'<li>'+t(s)+'</li>').join('')+'</ul>';
  const check=t('Проверить ответ|Check answer|检查答案'),defence=t('Протокол защиты|Defence report|答辩报告');
  work.innerHTML=context+'<details><summary>'+t('Все узлы|All nodes|全部节点')+'</summary>'+table+'</details><p>'+prompt+'</p><div class="measureTools"><label>'+y+' <input id="lsAnswer" inputmode="decimal" maxlength="40"></label><button id="lsCheck">'+check+'</button><span id="lsMark" role="status"></span></div><details><summary>'+t('Проверка единиц|Unit hint|单位提示')+'</summary>'+hint+'</details><p><label>'+compare+'<textarea id="lsConclusion" style="width:100%" rows="3" maxlength="3000"></textarea></label></p><details><summary>'+t('Для преподавателя|Instructor|教师')+'</summary>'+rubric+'</details><button id="lsReport" disabled>'+defence+' HTML ↓</button>';
  const answer=$('lsAnswer'),conclusion=$('lsConclusion'),mark=$('lsMark'),report=$('lsReport');
  let checked=false;
  const update=()=>{report.disabled=!checked||!conclusion.value.trim()};
  answer.oninput=()=>{checked=false;mark.textContent='';update()};
  conclusion.oninput=update;
  $('lsCheck').onclick=()=>{
   checked=lessonNumeric(answer.value);
   mark.textContent=(!checked?t('Введите число|Enter a number|请输入数值'):lessonGrade(r,answer.value)?t('В допуске|Within tolerance|在容差内'):t('Вне допуска|Outside tolerance|超出容差'))+' · ±'+num(r.tol);update();
  };
  report.onclick=()=>{
   const head=t(title)+' · '+defence;
   const body='<!doctype html><meta charset="utf-8"><title>'+head+'</title><style>body{font:16px/1.5 system-ui;color:#183956;max-width:900px;margin:2em auto;padding:1em}.labMetrics{display:flex;gap:18px;flex-wrap:wrap}pre{white-space:pre-wrap;overflow-wrap:anywhere}tr:nth-child(even){background:#edf5fa}</style><h1>'+head+'</h1>'+info+context+'<p>'+prompt+'</p><p>'+y+' = '+esc(answer.value)+' · '+esc(mark.textContent)+'</p><p>'+t('Интерполяция|Interpolation|插值')+' = '+num(r.estimate)+' · '+t('Модель|Model|模型')+' = '+num(r.exact)+' · Δ = '+num(r.exact-control)+'</p><p>'+compare+'</p><pre>'+esc(conclusion.value)+'</pre>'+rubric+table+'<pre>'+esc(JSON.stringify(p,null,2))+'</pre>';
   download('lesson-'+p.mode+'-'+p.variant+'.html',body,'text/html');
  };
 };
}
courseLab({
 name:'lesson',title:'Защита лабораторных|Lab defence|实验答辩',
 hint:'Учебные коэффициенты. Выберите тему, вариант и сетку. При изменении условий ответы сбрасываются. Сохраните протокол перед сменой опыта.|Illustrative coefficients. Choose topic, variant and grid. Save the report before changing settings, which clears answers.|教学参数。选择主题、编号和网格。更改设置会清除答案，请先保存报告。',
 fields:[['mode','Тема|Topic|主题',lessonModels.map(([s],i)=>[String(i),s])],['variant','Вариант|Variant|编号',1,1,9999],['grid','Интервалы|Intervals|区间数',[8,16,32,64].map(n=>[String(n),String(n)])]],
 run:p=>({project:lessonProject(p.mode,p.variant,p.grid)}),view:()=>'',mount:lessonMount,
 setup({id,calculate,invalidate}){
  $('sheetCSV').hidden=$('sheetJSON').hidden=true;
  $('sheetRun').textContent=labText('Начать заново|Restart|重新开始');
  for(const key of ['mode','variant','grid'])$(id(key)).onchange=calculate;
  const picker=document.createElement('input');picker.type='file';picker.id='lsOpen';picker.accept='.json';
  picker.title=labText('Открыть стартовый проект|Open starter project|打开起始项目');
  $('sheetRun').after(picker);
  picker.onchange=async()=>{
   const file=picker.files[0];if(!file)return;
   try{
    labCheck(file.size<=4096);
    const p=JSON.parse(await file.text());
    if(!picker.isConnected||picker.files[0]!==file)return;
    const template=lessonProject(p.mode,p.variant,p.grid);
    labCheck(Object.keys(p).length===Object.keys(template).length&&Object.keys(template).every(k=>template[k]===p[k]));
    for(const key of ['mode','variant','grid'])$(id(key)).value=String(p[key]);
    calculate();
   }catch{invalidate();$('sheetError').textContent=labText('Неверный проект|Invalid project|项目无效')}
   picker.value='';
  };
 }
});
