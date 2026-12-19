'use strict';
growthLab({
 name:'mbe',title:'МЛЭ Si / SiGe|Si / SiGe MBE|Si / SiGe 分子束外延',
 hint:'Затворы по строкам в порядке роста. Время шага (с), потоки Si и Ge в 10¹⁴ и B в 10¹⁰ атомов/(см²·с). s — прилипание. Ge на поверхности встраивается на длине L или десорбируется за τ(T). B — химическая концентрация. В стек передаются средние составы шагов.|One shutter step per row. Seconds, Si and Ge fluxes in 10¹⁴ and B in 10¹⁰ atoms/(cm²·s). Sticking s. Surface Ge incorporates over length L or desorbs with τ(T). Chemical B concentration. Stack uses step averages.|每行依次为时间(秒)、Si、Ge 通量(10¹⁴)、B 通量(10¹⁰ 原子/(cm²·s))。s 为黏附率。Ge 按长度 L 掺入或按 τ(T) 脱附。B 为化学浓度。叠层采用每步平均成分。',
 file:'shutters',fields:[['T','T, K',820,300,1400],['sSi','s Si',1,0,1],['sGe','s Ge',.98,0,1],['sB','s B',.8,0,1],
 ['L','L, nm',.7,0,100],['tau','τ Ge (820 K), s',100,1e-4,1e8],['E','E des, eV',1.2,0,4],
 ['periods','Периоды|Periods|周期',2,1,40],['shutters','Δt · Si · Ge · B','45 6 0 0\n30 5 1 3\n10 0 0 0\n30 6 0 0']],
 run({T,sSi,sGe,sB,L,tau,E,shutters,periods}){
  const recipe=labNumericLines(shutters,4);
  labCheck(Number.isInteger(periods)&&recipe.length&&recipe.length*periods<=120&&
   recipe.every(([dt,a,b,c])=>dt>0&&dt<=86400&&Math.min(a,b,c)>=0&&Math.max(a,b,c)<=1e4),
   'До 120 шагов с учётом периодов. Проверьте время и потоки.|Up to 120 steps including repeats. Check time and fluxes.|含重复在内最多120步，请检查时间及通量。');
  const escape=growthRate(1/tau,E,T,820),rows=[],layers=[];
  let z=0,t=0,surface=0,desorbed=0,inGe=0,filmGe=0,dose=0;
  for(let j=0;j<periods*recipe.length;j++){
   const [duration,a,b,c]=recipe[j%recipe.length],si=a*1e14*sSi,ge=b*1e14*sGe;
   const speed=growthLayer(si,ge).h,k=L?speed/L:0,rate=k+escape;
   const n=Math.max(8,Math.ceil(480/(recipe.length*periods))),dt=duration/n;
   let sumGe=0;
   for(let i=0;i<n;i++){
    const supplied=ge*dt,prev=surface;
    surface=L?prev*Math.exp(-rate*dt)+ge*(-Math.expm1(-rate*dt))/rate:0;
    const released=Math.max(0,prev+supplied-surface);
    const g=L?released*k/rate:released;
    const h=growthLayer(si*dt,g).h,B=h?c*1e10*sB*dt:0;
    t+=dt;z+=h;dose+=B;inGe+=supplied;filmGe+=g;sumGe+=g;desorbed+=released-g;
    rows.push({step:j+1,t,z,rate:h/dt,xGe:g/(si*dt+g||1),B:h?B*1e7/h:0,surfaceGe:surface,desorbed});
   }
   if(si||sumGe)layers.push(growthLayer(si*duration,sumGe));
  }
  return {rows,layers,z,t,surface,desorbed,inGe,filmGe,dose};
 },
 view:r=>labMetrics({'h, nm':r.z,'t, s':r.t,'Ge → film, cm⁻²':r.filmGe,'Ge ↑, cm⁻²':r.desorbed,'Ge surf, cm⁻²':r.surface,'B, cm⁻²':r.dose})+
  depCurve(r.rows,'t',['rate'],'t, s','nm/s')+depCurve(r.rows,'t',['xGe'],'t, s','Ge')+
  depCurve(r.rows,'t',['surfaceGe','desorbed'],'t, s','cm⁻²')+(r.z?depCurve(r.rows.filter(q=>q.rate>0),'z',['B'],'z, nm','cm⁻³'):'')
});

growthLab({
 name:'epiCvd',title:'CVD-эпитаксия SiGe|SiGe CVD epitaxy|SiGe 化学气相外延',
 hint:'SiH₄ и GeH₄ в H₂. Расходы чистых компонентов при 0 °C и 1 атм. Идеальное смешение и постоянный объёмный расход при разбавлении. h — перенос через пограничный слой, k — поверхностная реакция при 1000 K, K — ингибирование водородом. График для фиксированных расходов.|SiH₄ and GeH₄ in H₂. Pure component flows at 0 °C, 1 atm. Well-mixed dilute feed at constant volumetric flow. Boundary transport h, surface reaction k at 1000 K, hydrogen inhibition K. Fixed-flow sweep.|氢气中硅烷与锗烷，纯组分流量按 0°C、1 atm。稀释、完全混合和恒定体积流量。h 为传质，k 为1000 K表面反应，K 为氢抑制系数。固定流量扫描。',
 fields:[['Si','SiH₄, sccm',15,0,2000],['Ge','GeH₄, sccm',2,0,2000],['H','H₂, sccm',2000,1,1e6],
 ['T','T, K',1000,550,1550],['p','p, Pa',1800,1,101325],['area','S, cm²',314,1,1e5],growthTime,
 ['h','h (1000 K, 1800 Pa), m/s',.25,.0001,1e3],['ks','k Si, m/s',.015,0,1e3],['kg','k Ge, m/s',.04,0,1e3],
 ['Es','E Si, eV',1.4,0,4],['Eg','E Ge, eV',1,0,4],['K','K, Pa⁻¹',.0001,0,10]],
 run({Si,Ge,H,T,p,area,t,h,ks,kg,Es,Eg,K}){
  const sum=Si+Ge+H;
  labCheck((Si+Ge)/sum<=.1,'Сумма прекурсоров ≤ 10 %|Combined precursor fraction ≤ 10%|前驱物总量 ≤ 10%');
  function state(Kelvin){
   const flow=sum*1e-6/60*Kelvin/273.15*101325/p;
   const transport=h*(Kelvin/1000)**1.75*1800/p;
   function gas(q,k0,E){
    const k=growthRate(k0,E,Kelvin,1000)/(1+K*p*H/sum);
    const eff=k/(1+k/transport);
    const feed=q*1e-6/60*101325/(8.314462618*273.15);
    const bulk=feed/(flow+area*1e-4*eff);
    const flux=bulk*eff*depNA*1e-4;
    return {flux,feed,out:flow*bulk,used:area*flux/depNA,Da:k/transport,surface:bulk/(1+k/transport)};
   }
   const a=gas(Si,ks,Es),b=gas(Ge,kg,Eg),layer=growthLayer(a.flux,b.flux);
   return {T:Kelvin,rate:layer.h,xGe:layer.x,DaSi:a.Da,DaGe:b.Da,Si:a,Ge:b};
  }
  const at=state(T);
  const rows=trGrid(101,i=>{const {Si,Ge,...r}=state(550+10*i);return {...r,SiOut:Si.out,GeOut:Ge.out}});
  return {...at,rows,layers:[growthLayer(at.Si.flux*t,at.Ge.flux*t)],z:at.rate*t};
 },
 view:r=>labMetrics({'h, nm':r.z,'v, nm/s':r.rate,'x Ge':r.xGe,'Da Si':r.DaSi,'Da Ge':r.DaGe,'Si, mol/s':r.Si.used,'Ge, mol/s':r.Ge.used})+
  depCurve(r.rows,'T',['rate'],'T, K','nm/s',r.T)+depCurve(r.rows,'T',['xGe'],'T, K','Ge',r.T)+depCurve(r.rows,'T',['DaSi','DaGe'],'T, K','Da',r.T)
});
