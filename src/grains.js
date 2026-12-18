'use strict';
const grainsSheet={
 name:'grains',title:'Зарождение и рост|Nucleation and growth|形核与生长',
 hint:'Сферические зёрна. N₀ готовых центров или поток I₀ с барьером сферического сегмента. Время рождения равномерно распределено при постоянном потоке. После роста радиусы меняются по R³−R₀³=Kτ при сохранении объёма. Δg и γ постоянны на диаграмме.|Spheres. N₀ active sites or steady I₀ with spherical cap barrier and uniform birth times. After growth R³−R₀³=Kτ at fixed volume. Δg and γ are held constant in the diagram.|球形晶粒。N₀ 个活性位点或带球冠势垒的稳态 I₀，形核时间均匀分布。生长后 R³−R₀³=Kτ，体积守恒。图中 Δg 和 γ 固定。',
 fields:[['mode','JMAK',[['steady','Непрерывное|Continuous|连续'],['fixed','Готовые центры|Site saturated|位点饱和']]],
 ['T','T, K',900,300,2800],['time','t, s',20,1e-6,1e8],['g','|Δg|, MJ/m³',100,1,10000],['gamma','γ, J/m²',.1,.001,5],
 ['angle','θ, °',60,0,180],['sites','N₀, m⁻³',1e21,1,1e30],['I','I₀, m⁻³s⁻¹',1e29,1,1e50],
 ['v','v₀, nm/s',1e6,1e-6,1e17],['E','Eₐ, eV',1,0,10],['K','K, nm³/s',12,0,1e18],['tau','τ, s',0,0,1e10]],
 run({mode,T,time,g,gamma,angle,sites,I,v,E,K,tau}){
   const c=Math.cos(angle*Math.PI/180),dg=g*1e6,rc=2e9*gamma/dg,barrier=16*Math.PI*gamma**3/(3*dg**2)/1.602176634e-19;
   const het=barrier*(2+c)*(1-c)**2/4,fixed=mode==='fixed',n=fixed?3:4;
   function at(t){
     const kT=8.617333262e-5*t,rate=v*Math.exp(-E/kT),flux=I*Math.exp(-het/kT);
     const logB=Math.log(4*Math.PI/3)+3*(Math.log(v*1e-9)-E/kT)+(fixed?Math.log(sites):Math.log(I/4)-het/kT);
     const crossing=x=>(Math.log(-Math.log1p(-x))-logB)/n/Math.LN10;
     return {T:t,rate,flux,logB,t01:crossing(.01),t50:crossing(.5),t99:crossing(.99)};
   }
   const state=at(T),ttt=Array.from({length:61},(_,j)=>at(T*(.7+j/100)));
   const rows=Array.from({length:201},(_,j)=>{
     const t=time*j/200;return {t,X:t?-Math.expm1(-Math.exp(state.logB+n*Math.log(t))):0};
   });
   const cohorts=Array.from({length:100},(_,j)=>{
     const birth=fixed?0:time*(j+.5)/100,r0=(time-birth)*state.rate,r=Math.cbrt(r0**3+K*tau);
     return {birth,r0,r,count:(fixed?sites:state.flux*time)/100*(r0/r)**3};
   });
   const max=Math.max(...cohorts.map(x=>x.r)),bins=Array.from({length:16},(_,i)=>({nm:(i+.5)*max/16,count:0}));
   for(const q of cohorts)bins[Math.min(15,Math.floor(16*q.r/max))].count+=q.count;
   return {rc,barrier,het,state,n,rows,cohorts,bins,ttt};
 },
 view({rc,barrier,het,state,n,rows,bins,ttt}){
   const top=Math.max(...bins.map(b=>b.count))||1;
   return labMetrics({'r*, nm':rc,'ΔG*, eV':barrier,'ΔG*ₕ, eV':het,'v, nm/s':state.rate,'I, m⁻³s⁻¹':n===4?state.flux:0,'n':n,'X':rows.at(-1).X})+
     labPlot(rows,'t',[['X','JMAK']],'t, s','X')+
     '<svg viewBox="0 0 800 165" width="100%"><text x="25" y="16">N, m⁻³</text>'+bins.map((b,i)=>{
       const h=b.count/top*105;
       return '<rect x="'+(90+41*i)+'" y="'+(126-h)+'" width="38" height="'+h+'" fill="#2776a3"><title>'+labNumber(b.nm,5)+' nm · '+labNumber(b.count,6)+' m⁻³</title></rect>';
     }).join('')+'<text x="82" y="150">0</text><text x="385" y="150">R, nm</text><text x="720" y="150">'+labNumber(bins.at(-1).nm*32/31,5)+'</text></svg>'+
     labPlot(ttt,'T',[['t01','1%'],['t50','50%'],['t99','99%']],'T, K','lg(t / s)',state.T);
 }
};
