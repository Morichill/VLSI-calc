'use strict';
// Each experiment varies one coordinate. The remaining values are measurements
// common to the pair. Default sweeps are illustrations, not fitted data.
const sicAxes=[
 ['face100','Si(100) · 0 = (111), 1 = (100)',1,0,1,[0,1]],
 ['face111','Si(111) · 0 = (100), 1 = (111)',1,0,1,[0,1]],
 ['angle','Δα, °',.2,0,10,[0,.2,1,2,4]],
 ['steps','Ступени, µm⁻¹|Steps, µm⁻¹|台阶, µm⁻¹',10,0,500,[0,5,10,25,50]],
 ['oxide','SiO₂, nm',.5,0,20,[0,.5,1,2,3]],
 ['window','Окно, µm|Window, µm|窗口, µm',2,.05,500,[.1,.5,1,2,5]],
 ['seeds','N₀, cm⁻²',1e11,1e6,1e14,[1e10,5e10,1e11,2e11,5e11]],
 ['pulse','Импульс C, s|C pulse, s|碳脉冲, s',20,0,600,[0,5,10,20,40]],
 ['pause','Пауза, s|Pause, s|暂停, s',5,0,600,[0,5,15,30,60]],
 ['ramp','dT/dt, K/s',10,.5,200,[2,5,10,20,50]],
 ['hold','Выдержка, s|Hold, s|保持, s',90,0,3600,[10,30,60,90,180]],
 ['siFlux','F Si, cm⁻²s⁻¹',1e14,0,1e17,[0,1e14,3e14,6e14,1e15]],
 ['hydrogen','H₂, %',40,0,100,[0,20,40,60,90]],
 ['pressure','P HC, Pa',10,0,1000,[1,5,10,20,50]],
 ['T','T, K',1350,900,1650,[1150,1250,1350,1450,1550]],
 ['gradient','ΔT (R), K',-15,-120,120,[-60,-30,0,30,60]],
 ['etch','Удаление Si, nm/s|Si loss, nm/s|硅损失, nm/s',.01,0,1,[0,.005,.01,.03,.06]],
 ['rough','RMS, nm',.4,0,10,[0,.2,.4,1,2]],
 ['soi','Si SOI, nm',20,.1,1e6,[1,3,5,10,20]],
 ['edge','До края, µm|Edge distance, µm|边缘距离, µm',.5,0,500,[0,.05,.1,.5,1]]
];
function sicSample(p,factor){
 const face=p.axis==='face100'?factor===1:p.axis==='face111'?factor===0:p.face==='100';
 const a={...p,[p.axis]:factor};
 const pairs=3.21*depNA/40.0965*1e-7,si=growthSi*1e-7; // cm⁻² per nm
 const cells=[],thermal=a.T+a.gradient*(a.radius/100)**2;
 const stages=[[150/a.ramp,.25,32],[a.pulse,2,24],[a.pause,0,16],[a.hold,1,64]];
 for(let i=0;i<25;i++){
  const u=(i+.5)/25,x=(u-.5)*a.window*1000;
  const edge=Math.min(a.edge,a.window*Math.min(u,1-u));
  const access=(1-.35*Math.exp(-edge/.1))/(1+.12/a.window);
  const relief=a.rough*Math.SQRT2*Math.cos(6*Math.PI*u);
  const sites=a.seeds*(face?1:.78)*(1+a.angle*.12+a.steps*.004)*
   (1+.2*a.rough)*Math.exp(-a.oxide/2)*access;
  let time=0,closure=null,nuc=0,h=0,consumed=0,removed=0,coverage=0;
  let vacancies=0,escaped=0,cIn=0,cOut=0,siIn=0,siOut=0,substrate=0;
  for(const [stage,[duration,mult,n]] of stages.entries()){
   if(!duration)continue;
   const dt=duration/n;
   for(let k=0;k<n;k++){
    const T=thermal-(stage===0?150*(1-(k+.5)/n):0);
    const speed=growthRate(.2,1.2,T,1350),B=growthRate(.7,2.1,T,1350);
    const C=a.pressure*2e14*mult*access*(1-.005*a.hydrogen)*dt;
    const gas=stage===3?a.siFlux*dt:0;
    cIn+=C;siIn+=gas;
    // A dry SOI cell cannot nucleate from carbon alone. Incoming Si can
    // sustain the front. Etching competes with island survival.
    const stock=Math.max(0,a.soi-consumed)*si;
    const supply=Math.min(1,(stock+gas)/(C||1));
    const survival=(1+gas/(C+gas||1))/(1+a.etch/speed);
    const dn=supply*survival*C/4e16*Math.sqrt(sites/1e11)*Math.sqrt(speed/.2)*Math.exp(.05*relief);
    const threshold=Math.sqrt(Math.log(100));
    if(closure===null&&dn>0&&nuc+dn>=threshold)closure=time+dt*(threshold-nuc)/dn;
    // During the pause only uncoalesced nuclei relax.
    if(stage===2&&closure===null)nuc*=Math.exp(-dt/100);
    const theta=-Math.expm1(-((nuc+dn/2)**2));
    nuc+=dn;coverage=-Math.expm1(-(nuc**2));
    const loss=Math.min(Math.max(0,a.soi-consumed),dt*a.etch*(.2+a.hydrogen/50)*
     (1-.95*theta)*Math.sqrt(speed/.2));
    removed+=loss;consumed+=loss;
    const resistance=1/speed+2*h/B;
    const kinetic=2*dt*theta/(resistance+Math.sqrt(resistance**2+4*dt*theta/B));
    const bound=Math.min(C,kinetic*pairs,gas+Math.max(0,a.soi-consumed)*si);
    const captured=Math.min(bound,gas),draw=bound-captured;
    substrate+=draw;consumed+=draw/si;
    h+=bound/pairs;cOut+=C-bound;siOut+=gas-captured;
    // Vacancy volume expressed as an equivalent thickness of bulk Si.
    const generated=draw/si*(.08+.12*(1-theta))+loss*theta;
    const escape=(vacancies+generated)*-Math.expm1(-dt*a.escape*(1-theta+.02)/(1+h/3));
    escaped+=escape;vacancies+=generated-escape;time+=dt;
   }
  }
  const solid=h*pairs;
  const balanceC=(cIn-solid-cOut)/(cIn||1);
  const balanceSi=(consumed*si+siIn-solid-siOut-removed*si)/((consumed*si+siIn)||1);
  cells.push({x_nm:x,sites,coverage,closure,h,consumed,removed,remaining:Math.max(0,a.soi-consumed),
   interface_nm:consumed-relief,top_nm:consumed-relief-h,vacancies,escaped,
   void_pct:-100*Math.expm1(-vacancies/a.depth),substrate,cIn,cOut,siIn,siOut,solid,balanceC,balanceSi});
 }
 const avg=key=>depMean(cells.map(c=>c[key])),h=avg('h');
 const row={factor,T_K:thermal,h_nm:h,sigma_nm:Math.sqrt(depMean(cells.map(c=>(c.h-h)**2))),
  t99_s:cells.some(c=>c.closure===null)?null:Math.max(...cells.map(c=>c.closure)),
  coverage:avg('coverage'),Si_nm:avg('consumed'),escaped_nm:avg('escaped'),void_pct:avg('void_pct'),
  exhausted:cells.filter(c=>c.remaining<1e-9).length,
  maxError:Math.max(...cells.flatMap(c=>[Math.abs(c.balanceSi),Math.abs(c.balanceC)]))};
 return {row,cells};
}
function sicPairs(p){
 const axis=sicAxes.find(v=>v[0]===p.axis);
 const valid=x=>Number.isFinite(x)&&x>=axis[3]&&x<=axis[4]&&(!p.axis.startsWith('face')||Number.isInteger(x));
 labCheck(!/^[;,]|[;,]\s*[;,]|[;,]$/.test(p.series));
 const values=p.series?p.series.split(/[;,\s]+/).map(Number):axis[5].slice();
 labCheck(values.length>=2&&values.length<=24&&values.every(valid)&&new Set(values).size===values.length,
  'Нужны 2–24 разных значения в пределах фактора|Use 2–24 distinct values within factor bounds|请输入范围内 2–24 个不同值');
 const control=values[0],selected=values.at(-1);
 const samples=values.map(x=>sicSample(p,x)),target=samples.at(-1);
 const rows=samples.map(({row})=>({...row,delta_nm:row.h_nm-samples[0].row.h_nm})).sort((a,b)=>a.factor-b.factor);
 const checks=p.checks?p.checks.split(/\r?\n/).filter(s=>s.trim()).map(s=>{
  const pair=s.trim().split(/[;,\s]+/),[x,h]=pair.map(Number);
  labCheck(pair.length===2&&pair.every(Boolean)&&valid(x)&&Number.isFinite(h)&&h>=0&&h<=1e8,
   'Укажите фактор и измеренную толщину в нм|Enter factor and measured thickness in nm|请输入因子及实测厚度 (nm)');
  return [x,h];
 }):[];
 labCheck(checks.length<=32);
 const validation=checks.map(([factor,observed])=>{
  const model=rows.find(v=>v.factor===factor)?.h_nm??sicSample(p,factor).row.h_nm;
  return {factor,observed,model,error:model-observed,within_nm:Math.abs(model-observed)<=p.tolerance?1:0,
   extrapolated:factor<rows[0].factor||factor>rows.at(-1).factor?1:0};
 });
 return {rows,samples,control,selected,validation,axis:axis[1],
  rmse:checks.length?Math.sqrt(depMean(validation.map(v=>v.error**2))):null,
  cells:target.cells,consumed:target.row.Si_nm,layers:[{name:'3C-SiC',h:target.row.h_nm}]};
}
function sicSetup({id,result}){
 const axis=$(id('axis')),series=$(id('series')),checks=$(id('checks'));
 function refresh(reset){
  const item=sicAxes.find(v=>v[0]===axis.value);
  if(reset){series.value='';checks.value=''}
  series.placeholder=item[5].join(' ');
  for(const [key] of sicAxes.slice(2)){
   const e=$(id(key));
   e.parentElement.style.display=key===axis.value?'none':'';
   if(key===axis.value&&!e.validity.valid)e.value=e.defaultValue;
  }
  $(id('face')).parentElement.style.display=axis.value.startsWith('face')?'none':'';
  $('sicBounds').textContent=labText(item[1])+' ∈ ['+item[3]+', '+item[4]+']';
 }
 const bounds=document.createElement('small');bounds.id='sicBounds';series.before(bounds);
 axis.onchange=()=>refresh(true);refresh(false);
 const panel=document.createElement('div');
 panel.innerHTML='<h3>TEM · '+labText('Последний образец|Last sample|最后一个样品')+'</h3>'+
  '<small>'+labText('Выберите PNG или JPEG. Задайте масштаб исходника, центр окна X и исходную поверхность Y в пикселях. Граница SiC/Si показана жёлтым. Снимок остаётся в этом окне.|Choose PNG or JPEG. Set original scale, window centre X and initial surface Y in pixels. Yellow marks SiC/Si. The image stays in this window.|选择 PNG 或 JPEG。设置原图比例、窗口中心 X 和初始表面 Y 像素。黄色为 SiC/Si 界面。图像仅保留在此窗口。')+'</small>'+
  '<div class="measureTools"><input id="sicImage" type="file" accept="image/png,image/jpeg">'+
  [['Scale','nm/px',1],['X','X, px',0],['Y','Y, px',0]].map(([key,label,v])=>
   '<label>'+label+' <input type="number" style="width:88px" step="any" id="sic'+key+'" value="'+v+'"></label>').join('')+
  '<button id="sicSave" disabled>PNG ↓</button><span id="sicStatus" role="status"></span></div>'+
  '<canvas id="sicTEM" style="max-width:100%" hidden></canvas>';
 // Keep the micrograph outside the recalculated form and project data.
 $('sheetRoot').after(panel);
 const canvas=$('sicTEM'),save=$('sicSave'),picker=$('sicImage'),status=$('sicStatus');
 let image=null,sequence=0;
 function draw(){
  const r=result(),scale=$('sicScale').valueAsNumber,x=$('sicX').valueAsNumber,y=$('sicY').valueAsNumber;
  canvas.hidden=true;save.disabled=true;
  if(!r||!image)return;
  const pts=r.cells.map(c=>[x+c.x_nm/scale,y+c.interface_nm/scale]);
  if(!(scale>0&&Number.isFinite(x+y+scale))||!pts.some(([a,b])=>a>=0&&a<image.width&&b>=0&&b<image.height)){
   status.textContent=labText('Проверьте масштаб и начало координат|Check scale and origin|请检查比例和原点');return;
  }
  status.textContent='';
  const g=canvas.getContext('2d');
  g.drawImage(image,0,0);g.beginPath();
  pts.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));
  g.lineWidth=Math.max(2,image.width/650);g.strokeStyle='#ffdb00';g.stroke();
  save.disabled=false;canvas.hidden=false;
 }
 picker.onchange=async()=>{
  const file=picker.files[0],token=++sequence;
  image?.close();image=null;draw();status.textContent='';
  if(!file)return;
  try{
   if(file.size>16*1024*1024||!['image/png','image/jpeg'].includes(file.type))throw Error();
   const bitmap=await createImageBitmap(file);
   if(!panel.isConnected||token!==sequence){bitmap.close();return}
   if(bitmap.width*bitmap.height>12000000){bitmap.close();throw Error()}
   image=bitmap;canvas.width=image.width;canvas.height=image.height;
   $('sicX').value=image.width/2;$('sicY').value=image.height/2;draw();
  }catch{if(token===sequence)status.textContent='PNG / JPEG ≤ 16 MiB, ≤ 12 MP'}
 };
 for(const key of ['sicScale','sicX','sicY'])$(key).oninput=draw;
 save.onclick=()=>canvas.toBlob(blob=>{
  if(!blob)return;
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);
  link.download='SiC-TEM.png';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 });
 new MutationObserver(draw).observe($('sheetResult'),{childList:true});

}
function sicView(r){
 const t=labText,label=t(r.axis),closed=r.rows.filter(v=>v.t99_s!==null);
 return '<h3>'+esc(label)+'</h3>'+labMetrics({[t('Контроль|Control|对照')]:r.control,
  [t('В стек и TEM|Stack and TEM|叠层与 TEM')]:r.selected,'h, nm':r.layers[0].h,'Si, nm':r.consumed,
  'max |ΔN/N|':Math.max(...r.rows.map(v=>v.maxError))})+
  rsTable(r.rows,24)+
  '<small>'+t('t99 — время до покрытия 99 % во всех ячейках. Прочерк означает неполное смыкание. exhausted — число ячеек без запаса Si. Площадь пустот дана в процентах.|t99 is time to 99% coverage in all cells. A dash means incomplete closure. exhausted counts cells out of Si. Void area is in percent.|t99 为所有单元覆盖率达到 99% 的时间。横线表示未闭合。exhausted 为硅耗尽单元数。孔洞面积以百分比表示。')+'</small>'+
  (closed.length>1?depCurve(r.rows,'factor',['t99_s'],label,'s'):'')+
  depCurve(r.rows,'factor',['h_nm','Si_nm'],label,'nm')+
  depCurve(r.rows,'factor',['sigma_nm'],label,'σ, nm')+
  depCurve(r.rows,'factor',['void_pct'],label,'%')+
  '<h3>'+t('Поперечное сечение последнего образца|Last sample cross section|最后一个样品截面')+'</h3>'+
  depCurve(r.cells,'x_nm',['top_nm','interface_nm'],'x, nm','z ↓, nm')+
  depCurve(r.cells,'x_nm',['consumed','escaped','vacancies'],'x, nm','nm')+
  '<h3>'+t('Независимая серия|Independent series|独立系列')+'</h3>'+
  (r.validation.length?labMetrics({'RMSE, nm':r.rmse,'≤ Δh':r.validation.filter(v=>v.within_nm).length+' / '+r.validation.length})+
    rsTable(r.validation,32):'<small>'+t('Нет измерений для проверки|No validation measurements|没有验证数据')+'</small>');
}
growthLab({
 name:'sicPairs',title:'3C-SiC · парные образцы|3C-SiC · paired samples|3C-SiC · 配对样品',
 hint:'Один фактор на серию. Первое значение — контроль, последнее — стек и TEM. Пустая серия использует пример. Введите общие измеренные условия ниже. Проверка отдельно по строкам «фактор, h в нм». Оценка пустот условная.|One factor per sweep. First value is control, last goes to stack and TEM. Blank uses examples. Enter shared measured conditions below. Validate separately with one factor, h in nm per line. Void estimates are illustrative.|每组仅改变一个因子。首值为对照，末值用于叠层和 TEM。留空使用示例。下方填写共同实测条件。验证数据每行填写因子及厚度 (nm)。孔洞估计仅作示例。',
 fields:[['axis','Фактор|Factor|因子',sicAxes.map(([key,label])=>[key,label])],
 ['series','Значения фактора|Factor values|因子值',''],
 ['face','Подложка|Substrate|衬底',[['100','Si(100)'],['111','Si(111)']]],
 ...sicAxes.slice(2).map(v=>v.slice(0,5)),
 ['radius','r/R, %',75,0,100],['escape','k escape, s⁻¹',.08,0,10],
 ['depth','Глубина пор, nm|Void depth, nm|孔深, nm',4,.1,500],
 ['tolerance','Δh, nm',1,0,1e4],['checks','Проверка · фактор, h (nm)|Validation · factor, h (nm)|验证 · 因子, h (nm)','']],
 file:'checks',setup:sicSetup,run:sicPairs,view:sicView
});
