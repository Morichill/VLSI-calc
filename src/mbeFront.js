'use strict';
// Nominal incident composition, substrate Ge fraction and growth unit.
// Flux and populations share one areal unit for both species.
const mbeFaces=[
 ['si001','Si(001)',0,0,false],['si111','Si(111)',0,0,true],
 ['ge001','Ge(001)',1,1,false],['alloy20','Si₀․₈Ge₀․₂/Si',.2,0,false],
 ['geSi','Ge/Si(001)',1,0,false],['siGe','Si/Ge(001)',0,1,false]
];
function mbeKinetics(p){
 const face=mbeFaces.find(f=>f[0]===p.face);
 labCheck(face&&p.stop-p.delay>=1e-6&&p.flux*p.stop<=160,
  'Открытие ≥ 1 мкс, F·t ≤ 160.|Exposure ≥ 1 µs, F·t ≤ 160.|曝光时间 ≥ 1 µs，F·t ≤ 160。');
 const [,label,x,base,bilayer]=face,open=p.stop-p.delay;
 const {unit,sites,misfit,parallel,normal}=mbeGeometry(p,x,base,bilayer);
 const channel=(key,fraction)=>mbeChannel(p,sites,key,fraction*p.flux);
 const Si=channel('Si',1-x),Ge=channel('Ge',x);
 const duration=p.stop+p.hold;
 function state(c,t){
  const u=Math.max(0,Math.min(t,p.stop)-p.delay),v=Math.max(0,t-p.stop);
  const z=c.rate*u,admitted=c.ads*u,incident=c.F*u;
  // Evaluate the integral of the mobile population without cancellation at small z.
  const released=admitted*(z<1e-4?z*(.5-z/6+z*z/24):1+Math.expm1(-z)/z);
  const before=z<1e-4?admitted-released:c.ads*(-Math.expm1(-z))/c.rate;
  const after=before*Math.exp(-c.rate*v);
  const removed=released+before*(-Math.expm1(-c.rate*v));
  const step=removed*c.step/c.rate,island=removed*c.island/c.rate;
  const film=step+island,des=removed*c.escape/c.rate,rejected=incident-admitted;
  return {incident,rejected,mobile:after,des,step,island,film,error:incident-rejected-after-des-film};
 }
 const steady=c=>c.ads*(c.step+c.island)/c.rate;
 const speed=steady(Si)+steady(Ge);
 const stepShare=(Si.ads*Si.step/Si.rate+Ge.ads*Ge.step/Ge.rate)/speed;
 const migration=(Si.ads*Si.migration+Ge.ads*Ge.migration)/(Si.ads+Ge.ads);
 function sample(t){
  const s=state(Si,t),g=state(Ge,t),units=s.film+g.film;
  const step=s.step+g.step,island=s.island+g.island;
  const contrast=(1-stepShare)*Math.exp(-p.damping*units);
  const I=1-contrast*Math.sin(Math.PI*units)**2;
  return {t,beam:t>=p.delay&&t<p.stop?p.flux:0,units,h:units*unit,theta:units%1,I,
   mobile:s.mobile+g.mobile,step,island,Si:s.film,Ge:g.film,incident:s.incident+g.incident,
   rejected:s.rejected+g.rejected,des:s.des+g.des,errorSi:s.error,errorGe:g.error};
 }
 // Sample on both sides of the switch times. Never include relaxation in a fitted period.
 const rows=[sample(0)];
 function segment(start,dt,n){
  if(dt>0)for(let i=1;i<=n;i++)rows.push(sample(i===n?start+dt:start+dt*i/n));
 }
 segment(0,p.delay,8);
 const start=rows.length-1,n=Math.max(256,Math.ceil(24*p.flux*open));
 segment(p.delay,open,n);
 rows[start+n]=sample(p.stop);
 const peaks=[];
 for(let i=start+1;i<start+n;i++){
  const prev=rows[i-1].I,{I,t,units}=rows[i],next=rows[i+1].I;
  if(I>prev&&I>=next&&(1-stepShare)*Math.exp(-p.damping*units)>=.01){
   peaks.push(t+.5*(prev-next)/(prev-2*I+next)*open/n);
  }
 }
 segment(p.stop,p.hold,64);
 const final=rows.at(-1),xGe=final.Ge/final.units;
 const period=peaks.length>1?(peaks.at(-1)-peaks[0])/(peaks.length-1):null;
 const used=p.observed||period,hPeriod=used?unit*open/used:null;
 const xrr=p.xrr||null;
 const maxMobile=Math.max(...rows.map(r=>r.mobile));
 const residual=Math.max(...rows.map(r=>Math.max(Math.abs(r.errorSi),Math.abs(r.errorGe))));
 return {label,Si,Ge,unit,sites,misfit,parallel,normal,migration,stepShare,speed,rows,peaks,period,used,hPeriod,xrr,
  periodError:xrr&&used?hPeriod-xrr:null,modelError:xrr?final.h-xrr:null,
  maxMobile,residual,final,open,xGe,bilayer,
  layers:[{name:x===0?'Si':x===1?'Ge':'SiGe',h:final.h,x:xGe}]};
}

// A schematic reconstruction, not a spatial solution of the diffusion equation.
function mbeMap(row,share){
 share=row.localShare??share;
 const cells=[],nx=48,ny=24;
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const edge=((x+Math.round(1.5*Math.sin(y*.45)))%12+12)%12/12;
  const radius=Math.min(...[[6,7],[18,17],[26,5],[39,14],[46,2],[3,22]].map(([i,j])=>Math.hypot(x-i,y-j)));
  cells.push({x,y,rank:share*edge+(1-share)*radius/12});
 }
 cells.sort((a,b)=>a.rank-b.rank);
 let path='',fraction='';
 const total=cells.length*row.theta;
 for(let i=0;i<total;i++){
  const {x,y}=cells[i];
  if(i+1<=total)path+='M'+x+' '+y+'h1v1h-1Z';
  else fraction='<rect x="'+x+'" y="'+y+'" width="'+(total-i)+'" height="1"/>';
 }
 return '<svg viewBox="0 0 48 24" width="100%" style="max-width:480px;background:#16324a;display:block" role="img" aria-label="θ = '+row.theta+'"><g fill="#47d4b4"><path d="'+path+'"/>'+fraction+'</g></svg>'+
  '<p>t = '+labNumber(row.t)+' s · h = '+labNumber(row.h)+' nm · θ = '+labNumber(row.theta*100)+' %</p>';
}
function mbeView(r){
 const text=labText,metric=labMetrics,period=v=>v==null?'—':labNumber(v);
 const mode=r.stepShare>=.5?text('Ступени|Step flow|台阶流'):text('Островки|Islands|岛状');
 const warnings=[];
 if(!r.period)warnings.push(text('Недостаточно различимых пиков RHEED.|Too few visible RHEED peaks.|可辨识峰数量不足。'));
 if(r.maxMobile>=1)warnings.push(text('Запас ≥ 1 слоя. Приближение разбавленного газа нарушено.|Reservoir ≥ 1 layer. Dilute approximation fails.|吸附量达到一层，稀薄假设失效。'));
 if(r.misfit&&r.final.units>=3)warnings.push(text('Проверьте релаксацию и трёхмерный рост. Расчёт плоский.|Check relaxation and 3D growth. Planar model.|请检查弛豫和三维生长。模型为平面近似。'));
 return '<h3>'+r.label+' · '+mode+'</h3>'+
  metric({'h, nm':r.final.h,'x Ge':r.xGe,'d, nm':r.unit,'N, nm⁻²':r.sites,'Δa/a, %':100*r.misfit,'ε⊥, %':100*r.normal,
   's Si':r.Si.sticking,'s Ge':r.Ge.sticking,'L, nm':r.migration,'P step':r.stepShare,'P island':1-r.stepShare})+
  warnings.map(w=>'<p role="status">'+w+'</p>').join('')+
  depCurve(r.rows,'t',['I'],'t, s','RHEED')+
  metric({'τ RHEED, s':period(r.period),'τ used, s':period(r.used),'h(τ), nm':period(r.hPeriod),'XRR, nm':period(r.xrr),
   'h(τ) − XRR, nm':period(r.periodError),'h − XRR, nm':period(r.modelError)})+
  '<small>'+text('h(τ) использует время открытого затвора и постоянную скорость. h учитывает переходный процесс и выдержку.|h(τ) assumes steady growth during exposure. h includes transients and hold.|h(τ) 按开束时间和稳态速率计算。h 含瞬态及停留。')+'</small>'+
  '<h3>'+text('Верхний слой · схема заполнения|Top layer · schematic coverage|顶层覆盖示意图')+'</h3>'+
  '<label>'+text('Момент времени|Time sample|时间点')+' <input id="mbeTime" type="range" min="0" max="'+(r.rows.length-1)+'" value="'+(r.rows.length-1)+'" style="width:65%"></label>'+
  '<div id="mbeMap">'+mbeMap(r.final,r.stepShare)+'</div>'+
  depCurve(r.rows,'t',['mobile','theta'],'t, s','ML')+depCurve(r.rows,'t',['step','island','des'],'t, s','ML')+
  '<h3>'+text('Баланс в единицах роста|Balance in growth units|生长单位平衡')+'</h3>'+
  metric({[text('Поступило|Incident|入射')]:r.final.incident,[text('Отражено|Rejected|反射')]:r.final.rejected,
   [text('Десорбция|Desorbed|脱附')]:r.final.des,[text('На поверхности|Mobile|表面')]:r.final.mobile,
   [text('В плёнке|Film|薄膜')]:r.final.units,'max |δ|':r.residual});
}
growthLab({
 name:'mbeFront',title:'МЛЭ · фронт и RHEED|MBE · surface and RHEED|分子束外延 · 表面与 RHEED',
 hint:'Учебные параметры при 800 K. ML — бислой (111) или атомный слой (001). Доли Si и Ge в падающем потоке заданы выбором системы. Введите толщину XRR и период RHEED для сравнения, 0 означает отсутствие измерения.|Illustrative rates at 800 K. ML denotes a (111) bilayer or a (001) plane. Preset fixes beam composition. Enter XRR thickness and RHEED period to compare, 0 means unmeasured.|800 K 教学参数。ML 表示 (111) 双层或 (001) 原子层。预设指定入射组分。输入 XRR 厚度和 RHEED 周期进行比较，0 表示未测量。',
 fields:[['face','Система|System|体系',mbeFaces.map(([id,label])=>[id,label])],
 ['coherent','Когерентная доля|Coherent fraction|相干比例',1,0,1],
 ['T','T, K',800,350,1200],['flux','F, ML/s',.25,.001,5],
 ['delay','Открытие, с|Open, s|开启, s',.5,0,1000],['stop','Закрытие, с|Close, s|关闭, s',60,.1,2000],
 ['hold','Выдержка, с|Hold, s|停留, s',3,0,1000],['width','Терраса, нм|Terrace, nm|台面, nm',40,1,2000],
 ['saturation','F*, ML/s',12,.01,1000],['half','T*, K',1100,300,2000],['span','ΔT, K',65,20,500],
 ['beta','β · островки|β · islands|β · 岛',.08,.001,10],['damping','RHEED γ, ML⁻¹',.03,0,2],
 ...['Si','Ge'].flatMap((k,i)=>[
  ['s'+k,'s₀ '+k,i ? .95 : .99,.01,1],['D'+k,'D₈₀₀ '+k+', nm²/s',i?220:100,.01,1e6],
  ['Em'+k,'Eₘ '+k+', eV',i ? .65 : .8,0,2],['kd'+k,'k des₈₀₀ '+k+', s⁻¹',i ? .09 : .01,0,100],
  ['Ed'+k,'E des '+k+', eV',i?1.4:1.8,0,4]]),
 ['observed','τ RHEED exp, s',0,0,1e6],['xrr','h XRR, nm',0,0,1e5]],
 setup({result}){
  $('sheetResult').oninput=e=>{
   if(e.target.id!=='mbeTime')return;
   e.stopPropagation();
   const r=result();
   $('mbeMap').innerHTML=mbeMap(r.rows[e.target.valueAsNumber],r.stepShare);
  };
 },
 run:mbeKinetics,view:mbeView
});

function mbeGeometry(p,x,base,bilayer=false){
 const lattice=y=>(5.431+.20*y+.027*y*y)/10;
 const a=lattice(x),misfit=a/lattice(base)-1;
 // Cubic (001) plane stress with a user-specified degree of coherency.
 const parallel=p.coherent*(lattice(base)/a-1);
 const normal=-2*(63.9-15.6*x)/(165.8-37.3*x)*parallel;
 const unit=bilayer?a/Math.sqrt(3):a*(1+normal)/4;
 const sites=bilayer?8/(Math.sqrt(3)*a*a):2/(a*(1+parallel))**2;
 return {unit,sites,misfit,parallel,normal};
}
function mbeChannel(p,sites,key,F){
  const D=growthRate(p['D'+key],p['Em'+key],p.T,800);
  const escape=growthRate(p['kd'+key],p['Ed'+key],p.T,800);
  const sticking=p['s'+key]/(1+p.flux/p.saturation+Math.exp((p.T-p.half)/p.span));
  const ads=F*sticking;
  const step=12*D/p.width**2;
  const island=p.beta*Math.sqrt(D*sites*p.flux);
  const rate=step+island+escape;
  return {D,escape,sticking,F,ads,step,island,rate,migration:Math.sqrt(4*D/rate)};
}
