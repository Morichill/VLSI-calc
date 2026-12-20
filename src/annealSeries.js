'use strict';
// State labels follow the references in GUIDE.md. Channel weights and rates are examples.
const annealSystems=[
 ['B','Si','BI','BV',.95,'10.1103/PhysRevB.40.5484'],
 ['P','Si','PI','PV',.65,'10.1103/PhysRevB.40.5484'],
 ['As','Si','AsI','AsV',.35,'10.1103/PhysRevB.40.5484'],
 ['Sb','Si','SbI','SbV',.02,'10.1103/PhysRevB.40.5484'],
 ['Ga','Si','GaI','GaV',.8,'10.1103/PhysRevB.3.2507'],
 ['Al','Si','AlI','AlV',.85,'10.1103/PhysRevB.3.2507'],
 ['O','Si','Oᵢ','—',1,'NASA 19840020152'],
 ['C','Si','Cᵢ','—',1,'NASA 19840020152'],
 ['Au','Si','Auᵢ','—',1,'KTH · Lecture 3 · kick-out'],
 ['Pt','Si','Ptᵢ','—',1,'KTH · Lecture 3 · kick-out'],
 ['Fe','Si','Feᵢ','—',1,'Simple Diffusion · ScienceDirect'],
 ['Cu','Si','Cuᵢ','—',1,'Simple Diffusion · ScienceDirect'],
 ['H','Si','H mobile','—',1,'10.1002/pip.3240'],
 ['Ge','Si','GeI','GeV',.4,'S1369800115004400'],
 ['Si','Ge','SiI','SiV',.1,'S2095927319304098'],
 ['B','SiGe','BI','BV',.9,'Warwick 11991'],
 ['P','SiGe','PI','PV',.5,'Thornton et al. · 3217'],
 ['As','Ge','AsI','AsV',.02,'S1369800106001843'],
 ['B','SiO₂','B effective','—',1,'B and P Diffusion in SiO2'],
 ['P','SiO₂','P effective','—',1,'B and P Diffusion in SiO2']
];
function annealFit(text){
 if(!text)return null;
 const series=labNumericLines(text,3);
 const error='Нужны разные времена и рост σ² при каждой T|Use distinct times and increasing variance at each T|每个温度需要不同时间和增长的方差';
 labCheck(series.length>=2&&series.length<=500,error);
 const groups=new Map();
 for(const [T,time,width] of series){
  labCheck(T>=200&&T<=2000&&time>=0&&time<=1e8&&width>0&&width<=1e6,error);
  if(!groups.has(T))groups.set(T,[]);
  groups.get(T).push([time,width**2]);
 }
 function fit(points){
  const avg=k=>trSum(points.map(a=>a[k]))/points.length;
  const x=avg(0),y=avg(1),xx=trSum(points.map(a=>(a[0]-x)**2));
  labCheck(xx>0,error);
  const m=trSum(points.map(a=>(a[0]-x)*(a[1]-y)))/xx,b=y-m*x;
  const rmse=Math.sqrt(trSum(points.map(([t,v])=>(v-m*t-b)**2))/points.length);
  return {m,b,rmse};
 }
 const rates=Array.from(groups,([T,points])=>{
  const {m,b,rmse}=fit(points);
  labCheck(m>0&&b>=-1e-8,error);
  return {K:T,N:points.length,D_cm2_s:m*.5e-14,sigma0_nm:Math.sqrt(Math.max(0,b)),RMSE_nm2:rmse};
 });
 if(rates.length===1)return {rates};
 const {m,b,rmse}=fit(rates.map(r=>[1/(trKB*r.K),Math.log(r.D_cm2_s)]));
 labCheck(Math.abs(b)<700,'Arrhenius · ΔT');
 return {rates,E_eV:-m,D0_cm2_s:Math.exp(b),logRMSE:rmse};
}
// Face-normal flux, positive towards increasing depth.
function annealFlux(D,h,left,right){return D*(left-right)/h*1e-4}
function annealSeries(p){
 const [species,host,A,B,weight,source]=annealSystems[+p.pair];
 labCheck(p.start<=p.hot&&Number.isInteger(p.levels)&&Number.isInteger(p.steps)&&p.steps%p.levels===0,
  'Нужны T₀ ≤ T₁ и N, кратное числу ступеней|Use T₀ ≤ T₁ and N divisible by levels|要求 T₀ ≤ T₁ 且 N 为阶数的整数倍');
 const fit=annealFit(p.series);
 labCheck(p.width>=p.L/160&&p.center<p.L,'Rp < L, σ ≥ L / 160');
 const w=B==='—'?1:(p.f===-1?weight:p.f);
 labCheck(w>=0&&w<=1,'fA = −1 ∨ 0 ≤ fA ≤ 1');
 const n=160,h=p.L/n,x=trGrid(n,i=>(i+.5)*h),initial=x.map(v=>p.C*trGauss(v,p.center,p.width));

 const depth=p.depth,initialDose=trDose(initial,h)+p.surface*depth*1e-4;
 const variance=c=>{
  const sum=trSum(c),mean=trSum(c.map((v,i)=>v*x[i]))/sum;
  return trSum(c.map((v,i)=>v*(x[i]-mean)**2))/sum;
 };
 const rate=(D,E,T)=>D*Math.exp(E/trKB*(1/1200-1/T));
 const sol=T=>rate(p.limit,p.Es,T);
 function cycle(stepped){
  let c=initial.map(v=>Math.min(v,sol(p.start))),bound=initial.map((v,i)=>v-c[i]),reservoir=p.surface;
  const stages=[],history=[],total=()=>c.map((v,i)=>v+bound[i]);
  let time=0;
  function partition(limit){
   for(let i=0;i<n;i++){
    const all=c[i]+bound[i];
    c[i]=Math.min(limit,all);bound[i]=all-c[i];
   }
  }
  const schedule=[['↑',p.up,p.start,p.hot],['=',p.hold,p.hot,p.hot],['↓',p.down,p.hot,p.start]];
  for(const [stage,duration,from,to] of schedule){
   const before=variance(total()),dt=duration/p.steps;
   let a=0,b=0;
   for(let j=0;j<p.steps;j++){
    const u=(j+.5)/p.steps,progress=stepped?(Math.floor(u*p.levels)+.5)/p.levels:u;
    const T=from+(to-from)*progress,limit=sol(T);
    const DA=w*rate(p.DA,p.EA,T),DB=(1-w)*rate(p.DB,p.EB,T);
    const D=(DA+DB)*1e8;
    labCheck(D*dt/(h*h)<1e7,'D Δt / Δx² ≥ 10⁷');
    partition(limit);
    // Eliminate the finite, well-mixed reservoir from the implicit left boundary.
    const exchange=p.k/(1+dt*p.k/depth);
    c=trAdvance(c,h,dt,D/h,D/h,[exchange,exchange*reservoir]);
    reservoir=(reservoir+dt*p.k/depth*c[0])/(1+dt*p.k/depth);
    const mid=n/2,J=annealFlux(D,h,c[mid-1],c[mid]);
    partition(limit);
    time+=dt;a+=2*DA*1e14*dt;b+=2*DB*1e14*dt;
    history.push({t:time-dt/2,T,DA,DB,J,limit});
   }
   partition(sol(to));
   const mobile=trDose(c,h),fixed=trDose(bound,h),surface=reservoir*depth*1e-4;
   stages.push({stage,A_nm2:a,B_nm2:b,delta_nm2:(variance(total())-before)*1e6,
    mobile,fixed,surface,error:(mobile+fixed+surface)/initialDose-1});
  }
  return {c,bound,total:total(),history,stages};
 }
 const ramp=cycle(false),stairs=cycle(true);
 const rows=x.map((x,i)=>({x,initial:initial[i],ramp:ramp.total[i],stairs:stairs.total[i],
  mobile:ramp.c[i],bound:ramp.bound[i],stepMobile:stairs.c[i],stepBound:stairs.bound[i]}));
 const history=ramp.history.map((v,i)=>({...v,stepT:stairs.history[i].T,stepJ:stairs.history[i].J}));
 return {species,host,A,B,w,source,initialDose,rows,history,ramp:ramp.stages,stairs:stairs.stages,fit};
}
function annealView(r){
 const t=labText;
 return '<h3>'+esc(r.species+' → '+r.host+' · '+r.source)+'</h3>'+
 labMetrics({'A':r.A,'B':r.B,'fA':r.w,'fB':1-r.w,'Q₀, cm⁻²':r.initialDose})+
 trProfile(r.rows,['initial','ramp','stairs'])+trProfile(r.rows,['mobile','bound','stepMobile','stepBound'])+
 labPlot(r.history,'t',[['T','T'],['stepT','T step']],'s','K')+
 labPlot(r.history,'t',[['DA','A'],['DB','B']],'s','cm²/s')+
 labPlot(r.history,'t',[['J','J'],['stepJ','J step']],'s','J(L/2), cm⁻² s⁻¹')+
 '<h3>'+t('Непрерывный цикл|Continuous cycle|连续循环')+'</h3>'+rsTable(r.ramp)+
 '<h3>'+t('Ступенчатый цикл|Stepped cycle|阶梯循环')+'</h3>'+rsTable(r.stairs)+
 '<small>'+t('A и B — вклады в 2∫Ddt. Δ — изменение дисперсии всего профиля. Дозы в см⁻². Положительный поток направлен в глубину.|A and B contribute to 2∫Ddt. Δ is the total profile variance change. Doses in cm⁻². Positive flux points inward.|A 和 B 为 2∫Ddt 的贡献。Δ 为总分布方差变化。剂量单位 cm⁻²。正通量指向内部。')+'</small>'+
 (r.fit?'<h3>'+t('Подбор по серии|Series fit|序列拟合')+'</h3>'+rsTable(r.fit.rates)+
 labMetrics({'E, eV':r.fit.E_eV,'D₀, cm²/s':r.fit.D0_cm2_s,'RMSE ln D':r.fit.logRMSE}):'');
}
const annealSeriesSheet={
 name:'annealSeries',transport:true,title:'Отжиг · перенос и осадок|Anneal · transport and precipitation|退火 · 输运与析出',
 hint:'Учебные параметры при 1200 K. fA = −1 выбирает долю из примера. Для независимого подбора введите T (K), время (с), σ (нм) по строкам для свободной диффузии. Подбор не меняет расчёт цикла.|Illustrative inputs at 1200 K. fA = −1 selects example weights. Optional independent free-diffusion fit uses T (K), time (s), σ (nm) per row. It does not change the cycle.|1200 K 示例参数。fA = −1 使用示例权重。可输入自由扩散数据，每行温度 K、时间 s、σ nm。拟合不影响循环。',
 fields:[['pair','Система|System|体系',annealSystems.map(([s,m],i)=>[String(i),s+' → '+m])],
 ['f','fA',-1,-1,1],['DA','D A, cm²/s',2e-13,1e-25,1e-5],['EA','E A, eV',2.5,0,5],
 ['DB','D B, cm²/s',5e-14,1e-25,1e-5],['EB','E B, eV',3.2,0,5],
 ['C','C max, cm⁻³',2e19,1e8,1e23],['center','Rp, µm',.12,0,50],['width','σ, µm',.04,.0001,10],['L','L, µm',.8,.01,100],
 ['limit','C sol, cm⁻³',1e19,1e8,1e24],['Es','E sol, eV',.5,0,3],
 ['surface','C surface, cm⁻³',0,0,1e23],['depth','d surface, µm',.05,.0001,10],['k','k, µm/s',.001,0,100],
 ['start','T₀, K',900,300,1700],['hot','T₁, K',1180,300,1700],['up','↑ s',30,.01,1e5],
 ['hold','= s',60,.01,1e5],['down','↓ s',30,.01,1e5],['levels','Ступени|Levels|阶数',3,1,30],
 ['steps','N / stage',60,6,600],['series','T, K · t, s · σ, nm','']],
 file:'series',run:annealSeries,view:annealView,
 setup({id}){
  const el=$(id('pair'));
  el.onchange=()=>{
   const [,,A,B]=annealSystems[+el.value];
   el.title=A+' / '+B;
   for(const k of ['f','DB','EB']){
    const field=$(id(k));
    field.parentElement.style.display=B==='—'?'none':'';
    if(B==='—'&&!field.validity.valid)field.value=field.defaultValue;
   }
  };
  el.onchange();
 }
};
