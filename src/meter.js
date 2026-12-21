'use strict';
// Title, axes, sweep limits, initial point, half-range, independent reference,
// signal chain, illustrative transfer function and response. s is a specimen factor.
const meterModels=[
 ['Измеритель ВАХ диода|Diode I–V|二极管伏安仪','U (V)','I (mA)',-.2,.75,.65,20,10,'SMU → PN → I','10⁻⁶ s (exp(x/0.045) − 1)',(x,s)=>1e-6*s*Math.expm1(x/.045)],
 ['Измеритель C–V МОП|MOS C–V|MOS电容电压仪','Ug (V)','C (pF)',-4,4,0,120,80,'AC + DC → MOS → LCR','s (25 + 75/(1 + exp(2x)))',(x,s)=>s*(25+75/(1+Math.exp(2*x)))],
 ['Зондовая станция|Probe station|探针台','U (mV)','I (µA)',-100,100,50,120,50,'SMU → HI / LO → I','x / s · R = s kΩ',(x,s)=>x/s],
 ['Холловский мост|Hall bridge|霍尔电桥','B (T)','UH (mV)',-1,1,.5,10,5,'B + I → Hall → ΔU','−6.24 x / s · I = 1 mA · n₂D = s × 10¹⁸ m⁻²',(x,s)=>-6.24*x/s],
 ['Измеритель TLM|TLM meter|传输线测量','L (µm)','R (Ω)',0,100,40,300,100,'I → TLM → ΔU/I','20 + 2 s x · W = 100 µm · R□ = 200 s Ω',(x,s)=>20+2*s*x],
 ['Термостолик|Thermal stage|热台','t (s)','T (°C)',0,180,60,220,100,'PID → Si → RTD','25 + 150 (1 − exp(−x/(40 s)))',(x,s)=>25-150*Math.expm1(-x/(40*s))],
 ['Измеритель времени жизни|Lifetime meter|寿命测量仪','t (µs)','ΔG (mS)',0,500,100,12,5,'hν → Si → ΔG','10 exp(−x/(100 s))',(x,s)=>10*Math.exp(-x/(100*s))],
 ['Профилометр|Profilometer|轮廓仪','X (µm)','h (nm)',0,100,50,250,100,'X → z → LVDT','200 s · [tanh((x−25)/2) − tanh((x−75)/2)]/2',(x,s)=>100*s*(Math.tanh((x-25)/2)-Math.tanh((x-75)/2))],
 ['Эллипсометр|Ellipsometer|椭偏仪','θ (°)','Ψ (°)',15,80,65,50,30,'P → SiO₂ → A','atan(|rp/rs|) · n = 1.46 s · k = 0',(x,s)=>{
  const n=1.46*s,c=Math.cos(x*Math.PI/180),d=Math.sqrt(n*n-1+c*c);
  return 180/Math.PI*Math.atan(Math.abs((n*n*c-d)/(n*n*c+d)*(c+d)/(c-d)));
 }],
 ['Оптический микроскоп|Optical microscope|光学显微镜','X (µm)','I (%)',-5,5,0,110,50,'LED → PSF → CMOS','90 exp(−0.5 (x/(0.7 s))²)',(x,s)=>90*Math.exp(-.5*(x/(.7*s))**2)],
 ['Толщиномер по отражению|Reflectometer|反射测厚仪','λ (nm)','R (%)',400,900,550,50,20,'λ → SiO₂/Si → PD','22 + 15 cos(4π · 1.46 · 400 s / x)',(x,s)=>22+15*Math.cos(4*Math.PI*1.46*400*s/x)],
 ['Спектрометр пропускания|Transmission spectrometer|透射光谱仪','λ (nm)','T (%)',400,900,600,100,80,'λ → film → PD','95 exp(−2 s exp(−0.5 ((x−600)/55)²))',(x,s)=>95*Math.exp(-2*s*Math.exp(-.5*((x-600)/55)**2))],
 ['Спектрометр комбинационного рассеяния|Raman spectrometer|拉曼光谱仪','Δν (cm⁻¹)','I (a.u.)',490,550,520,1200,500,'532 nm → Si → CCD','20 + 1000/(1 + ((x−520)/(2 s))²)',(x,s)=>20+1000/(1+((x-520)/(2*s))**2)],
 ['Дифрактометр|Diffractometer|衍射仪','2θ (°)','I (cps)',27,30,28.44,6000,2000,'Cu Kα → Si(111) → XRD','50 + 5000 exp(−0.5 ((x−28.44)/(0.1 s))²)',(x,s)=>50+5000*Math.exp(-.5*((x-28.44)/(.1*s))**2)],
 ['Кварцевые микровесы|Quartz microbalance|石英晶体微天平','m/A (µg/cm²)','Δf (Hz)',0,10,5,700,400,'QCM → PLL → Δf','−56.6 s x · 5 MHz',(x,s)=>-56.6*s*x],
 ['Тепловизор|Thermal imager|热像仪','X (mm)','T (°C)',-10,10,0,150,80,'IR → FPA → T(X)','25 + 100 exp(−0.5 (x/(2 s))²)',(x,s)=>25+100*Math.exp(-.5*(x/(2*s))**2)],
 ['Измеритель изгиба пластины|Wafer bow meter|晶圆翘曲仪','X (mm)','z (µm)',-50,50,25,60,30,'Laser → Si → PSD','40 s (1 − (x/50)²)',(x,s)=>40*s*(1-(x/50)**2)],
 ['Измеритель шероховатости|Roughness meter|粗糙度仪','L (µm)','Ra (nm)',1,100,80,12,5,'z(X) → |z−z̄| → Ra','z(t) = s (8 sin(2πt/10) + 2 sin(2πt/3)) · N = 512',(x,s)=>{
  const z=Array.from({length:512},(_,j)=>{const a=2*Math.PI*x*j/512;return s*(8*Math.sin(a/10)+2*Math.sin(a/3))});
  const mean=z.reduce((a,b)=>a+b)/z.length;
  return z.reduce((a,v)=>a+Math.abs(v-mean),0)/z.length;
 }],
 ['Анализатор частотного отклика|Frequency response analyser|频响分析仪','f (kHz)','|H| (dB)',0,100,10,30,10,'AC → RC → RMS','−10 log₁₀(1 + (x/(10 s))²)',(x,s)=>-10*Math.log10(1+(x/(10*s))**2)],
 ['Импульсный осциллограф|Pulse oscilloscope|脉冲示波器','t (ns)','U (V)',0,100,40,6,2,'TRIG → RC → ADC','5 s · (g(x−15) − g(x−60)) · g(t) = 1 − exp(−max(t,0)/4)',(x,s)=>5*s*(Math.exp(-Math.max(x-60,0)/4)-Math.exp(-Math.max(x-15,0)/4))]
];
function meterStats(rows){
 const n=rows.length,over=rows.filter(v=>v.over).length;
 if(over)return {over,mean:null,u:null};
 const mean=rows.reduce((a,r)=>a+r.y,0)/n;
 return {over,mean,u:Math.sqrt(rows.reduce((a,r)=>a+(r.y-mean)**2,0)/(n*(n-1)))};
}
function meterRun(p){
 const {mode,point,span,bits,count,seed,drift,noise,source,code}=p;
 const model=meterModels[mode];
 if(model&&!(point>=model[3]&&point<=model[4]))labCheck(false,model[1].replaceAll('|','∣')+' ∈ ['+model[3]+', '+model[4]+']');
 labCheck(Number.isInteger(+mode)&&model&&Number.isInteger(bits)&&bits>=3&&bits<=20&&Number.isInteger(count)&&count>=2&&count<=512&&
  span>=1e-6&&span<=1e7&&point>=model[3]&&point<=model[4]&&[drift,noise].every(v=>v>=0&&v<=100)&&
  Number.isInteger(seed)&&seed>0&&seed<=4294967295&&['sample','blind','ref','zero'].includes(source)&&/^S[1-8]$/.test(code));
 const max=2**(bits-1)-1,step=span/max;
 const s=source==='blind'?[1.07,.91,1.12,.96,1.03,.88,1.09,.94][+code[1]-1]:1;
 const truth=x=>source==='zero'?0:source==='ref'?model[7]:model[10](x,s);
 function series(n,axis,key){
  const random=rsRandom((seed^key)>>>0);
  let zero=0;
  return Array.from({length:n},(_,i)=>{
   const x=axis(i);
   zero+=drift*step*rsNormal(random);
   const v=truth(x)+zero+noise*step*rsNormal(random);
   const adc=Math.max(-max,Math.min(max,Math.round(v/step)));
   return {i:i+1,x,y:adc*step,adc,over:Math.abs(v)>span};
  });
 }
 const rows=series(count,()=>point,0),sweep=series(161,i=>model[3]+(model[4]-model[3])*i/160,0x854312);
 const stats=meterStats(rows);
 return {synthetic:true,axes:model.slice(1,3),step,rows,sweep,...stats,reference:source==='ref'?model[7]:source==='zero'?0:null,
  sample:source==='blind'?code:null};
}

const meterBooks=new WeakMap();
const meterSources=[['sample','Образец|Sample|样品'],['blind','Слепой опыт|Blind test|盲测'],['zero','Ноль|Zero|零点'],['ref','Эталон|Reference|标准']];
function meterPanel(r){
 const p=r.input,m=meterModels[p.mode],t=labText;
 const label=t(meterSources.find(([k])=>k===p.source)[1]);
 const overload=t('Перегрузка|Overload|超量程'),saturated=r.sweep.filter(v=>v.over).length;
 const button=([k,title])=>'<button data-source="'+k+'" aria-pressed="'+(k===p.source)+'" class="'+(k===p.source?'primary':'')+'">'+t(title)+'</button>';
 const metrics={[m[2]]:r.over?'OL':labNumber(r.mean,7),'uA':r.u===null?'—':labNumber(r.u),'LSB':labNumber(r.step),[overload]:r.over+'/'+p.count};
 if(r.reference!==null){
  metrics[t('Эталон|Reference|标准')]=r.reference;
  metrics['Δ']=r.over?'—':labNumber(r.mean-r.reference);
 }
 return '<div class="measureTools">'+meterSources.map(button).join('')+' → <b>'+esc(p.source==='ref'||p.source==='zero'?'CAL':m[8])+'</b> → <button id="meterScale">ADC ±'+p.span+' · '+p.bits+' bit</button></div>'+
  '<label>'+m[1]+' <input id="meterSlider" type="range" min="'+m[3]+'" max="'+m[4]+'" step="any" value="'+p.point+'" style="flex:1"><output>'+p.point+'</output></label>'+
  '<div id="meterDisplay"><h3>'+esc(t(m[0]))+' · '+label+' '+(r.sample||'')+' · '+m[1]+' = '+labNumber(p.point)+'</h3>'+labMetrics(metrics)+
  (r.over?'<p role="alert" style="color:#b43e16">'+t('Серия ограничена. Увеличьте диапазон для оценки среднего.|Clipped readings. Increase range to estimate the mean.|读数削顶，请增大量程以估计均值。')+'</p>':'')+
  labPlot(r.sweep,'x',[['y',m[2]]],m[1],m[2],p.point)+
  (saturated?'<b style="color:#b43e16">'+overload+' · '+saturated+'/'+r.sweep.length+'</b>':'')+'</div>'+
  '<div class="measureTools"><button id="meterShow">'+t('Проектор|Present|投影')+'</button><button id="meterAdd">'+t('В журнал|Log series|保存序列')+'</button><button id="meterBook">JSON ↓</button><span id="meterCount" role="status"></span></div>'+
  '<details><summary>'+t('Повторные отсчёты|Repeated readings|重复读数')+'</summary>'+labPlot(r.rows,'i',[['y',m[2]]],'N',m[2])+rsTable(r.rows,512)+'</details>'+
  '<details><summary>'+t('Модель и шкала|Model and scale|模型和量程')+'</summary><p>'+esc(m[2]+' = '+m[9]+' · x → '+m[1])+'</p><p>'+t('Для обычного образца s = 1. В слепом опыте s определяется кодом. Проверка шкалы подаёт известный сигнал на вход АЦП. Дрейф задаётся на один отсчёт в единицах младшего разряда. uA не учитывает систематическое смещение и корреляцию дрейфа.|s = 1 for the standard sample. Blind codes select hidden s. Calibration injects a known ADC input. Drift is per reading in LSB. uA excludes bias and drift correlation.|普通样品 s = 1，盲测由编码决定 s。校准使用已知的 ADC 输入。漂移单位为每次采样的 LSB。uA 未计入偏差及漂移相关性。')+'</p></details>';
}
function meterMount(r){
 const t=labText,p=r.input,root=$('sheetResult'),book=meterBooks.get(docs[active])||[];
 meterBooks.set(docs[active],book);
 root.oninput=e=>e.stopPropagation();
 const change=(key,value)=>{
  const field=$('meter_'+key);field.value=value;field.dispatchEvent(new Event('change'));
 };
 for(const b of root.querySelectorAll('[data-source]'))b.onclick=()=>change('source',b.dataset.source);
 $('meterScale').onclick=()=>{$('meter_span').focus();$('meter_span').select()};
 const slider=$('meterSlider');
 slider.oninput=()=>{slider.nextElementSibling.textContent=labNumber(+slider.value)};
 slider.onchange=()=>change('point',slider.value);
 $('meterShow').onclick=()=>{
  const dialog=document.createElement('dialog');
  dialog.style.cssText='max-width:96vw;width:94vw;max-height:95vh;overflow:auto;font-size:clamp(18px,2.1vw,36px);padding:1em';
  dialog.innerHTML='<button style="float:right">'+t('Закрыть|Close|关闭')+' ×</button>'+$('meterDisplay').innerHTML;
  dialog.querySelector('svg').style.maxHeight='58vh';
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  root.append(dialog);dialog.showModal();
 };
 const update=()=>{
  $('meterBook').disabled=!book.length;
  $('meterAdd').disabled=book.length>=64;
  $('meterCount').textContent=t('Журнал вкладки|Tab journal|标签页日志')+' · '+book.length+'/64';
  const history=$('meterHistory');
  history.innerHTML=book.length?rsTable(book.map((e,i)=>({N:i+1,mode:t(meterModels[e.input.mode][0]),ID:e.sample||e.input.source,x:e.input.point,mean:e.mean??'OL',uA:e.u})).reverse(),64):'';
 };
 const history=document.createElement('details');
 history.innerHTML='<summary>'+t('Журнал до закрытия вкладки|Journal until tab closes|关闭标签页前的日志')+'</summary><div id="meterHistory"></div><button id="meterClear">'+t('Очистить журнал|Clear journal|清空日志')+'</button>';
 root.append(history);
 $('meterClear').onclick=()=>{if(confirm(t('Удалить все серии этой вкладки?|Delete all series in this tab?|删除本标签页所有序列？'))){book.length=0;update()}};
 $('meterAdd').onclick=()=>{
  if(book.length>=64)return;
  const {sweep,...entry}=r;
  book.push({...entry,stamp:new Date().toISOString()});
  update();$('meterAdd').disabled=true;
 };
 $('meterBook').onclick=()=>download('meter-journal.json',JSON.stringify({format:'VLSI-meter/1',book}),'application/json');
 update();
}
courseLab({
 name:'meter',title:'Виртуальные приборы|Virtual instruments|虚拟仪器',
 hint:'Синтетические данные. Переключайте вход тракта и двигайте маркер. Среднее и uA рассчитаны по повторам в одной точке. Сохраните журнал до закрытия вкладки.|Synthetic data. Switch inputs and move the marker. Mean and uA use repeats at one point. Export the journal before closing the tab.|模拟数据。选择输入并移动标记。均值和 uA 来自同一点重复测量。关闭标签页前请导出日志。',
 fields:[['mode','Прибор|Instrument|仪器',meterModels.map(([name],i)=>[String(i),name])],
  ['point','x',.65,-100,900],['span','Диапазон ±|Range ±|量程 ±',20,1e-6,1e7],
  ['bits','ADC (bit)',12,3,20],['count','Повторы|Repeats|重复次数',32,2,512],
  ['drift','σ Δ0 (LSB)',.15,0,100],['noise','σ (LSB)',.6,0,100],rsSeed,
  courseField('source','Вход|Input|输入',meterSources),courseField('code','Код|Code|编码',Array.from({length:8},(_,k)=>'S'+(k+1)))],
 setup({id,calculate}){
  const field=k=>$(id(k)),mode=field('mode'),point=field('point'),span=field('span');
  mode.parentNode.classList.add('labWide');
  const refresh=()=>{
   const m=meterModels[mode.value];
   point.min=m[3];point.max=m[4];
   point.parentNode.firstChild.textContent=m[1]+' ';
   span.parentNode.firstChild.textContent='± '+m[2]+' ';
   field('code').disabled=field('source').value!=='blind';
  };
  mode.onchange=()=>{
   const m=meterModels[mode.value];
   point.value=m[5];span.value=m[6];refresh();calculate();
  };
  for(const [k] of courseSheets.meterLab.fields)if(k!=='mode')field(k).onchange=()=>{refresh();calculate()};
  refresh();
 },
 run:meterRun,view:meterPanel,mount:meterMount
});
