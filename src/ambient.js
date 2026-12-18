'use strict';
const ambientSheet={
 name:'ambient',transport:true,title:'Газовая смесь|Gas mixture|混合气体',
 hint:'Ступени подачи от t=0, сухие доли O₂, N₂, Ar и влажность RH (%). Расход при 273,15 K и 1 атм для влажного газа. Давление пара по Антуану при Tₕ. Камера полного смешения, первая строка задаёт начальную смесь. Поток при малом расходе окислителя на поверхности.|Feed steps from t=0, dry O₂, N₂, Ar fractions and RH (%). Wet flow at 273.15 K, 1 atm. Antoine vapor pressure at Tₕ. Perfect mixing, first row is initial mixture. Flux assumes negligible gas depletion.|供气阶跃从 t=0 开始，干气 O₂、N₂、Ar 分数及相对湿度 (%)。湿气流量以 273.15 K、1 atm 计。Tₕ 下安托万蒸气压。完全混合，初始气氛为首行。表面消耗忽略不计。',
 fields:[['time','t, s',300,1,1e6],['V','V, L',2,.01,1e5],['pressure','p, bar',1,.05,100],['T','T, K',1200,300,1900],['Th','Tₕ, K',298,273,303],
 ['flow','F, sccm',500,1,1e6],['delay','Δt, s',5,0,1e4],['alpha','H₂O / O₂',1.5,0,100],['k','k, cm/s',.001,0,1e3],
 ['recipe','t, O₂, N₂, Ar, RH','0 1 0 0 0\n60 0 1 0 0']],file:'recipe',
 run({time,V,pressure,T,Th,flow,delay,alpha,k,recipe}){
   const lines=labNumericLines(recipe,5),ps=10**(5.40221-1838.675/(Th-31.737));
   labCheck(lines.length&&lines.length<=500);
   const feed=lines.map(([t,a,b,c,rh],i)=>{
     labCheck((i?t>lines[i-1][0]:t===0)&&t<=time&&Math.min(a,b,c,rh)>=0&&rh<=100&&Math.abs(a+b+c-1)<1e-8);
     const h=ps*rh/(100*pressure);labCheck(h<=1);
     return {t:i?t+delay:0,y:[a*(1-h),b*(1-h),c*(1-h),h]};
   });
   const tau=60000*V*pressure*273.15/(flow*1.01325*T);
   const times=Array.from(new Set([...trGrid(501,i=>time*i/500),...feed.map(s=>s.t).filter(t=>t<=time)])).sort((a,b)=>a-b);
   let mix=feed[0].y,j=0,prev=0;
   const rows=times.map(t=>{
     const loss=Math.exp(-(t-prev)/tau);
     mix=mix.map((v,i)=>v*loss+feed[j].y[i]*(1-loss));
     if(j+1<feed.length&&t>=feed[j+1].t)j++;
     prev=t;
     const [O2,N2,Ar,H2O]=mix.map(v=>v*pressure),activity=O2+alpha*H2O;
     return {t,O2,N2,Ar,H2O,activity,J:k*.1*activity/(1.380649e-23*T)};
   });
   return {rows,feed,tau,ps};
 },
 view(r){return labMetrics({'τ, s':r.tau,'pₛ, bar':r.ps,'p(O₂), bar':r.rows.at(-1).O2,'J, cm⁻²s⁻¹':r.rows.at(-1).J})+
   labPlot(r.rows,'t',[['O2','O₂'],['N2','N₂'],['Ar','Ar'],['H2O','H₂O'],['activity','a']],'t, s','p, bar')+
   labPlot(r.rows,'t',[['J','J']],'t, s','cm⁻²s⁻¹')}
};
