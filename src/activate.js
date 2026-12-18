'use strict';
const activateSheet={
 name:'activate',transport:true,title:'Активация|Activation|激活',
 hint:'Сравнение B, As и P при одном химическом профиле. Рекристаллизация от глубины a к поверхности. После выдержки действует деактивация с заданной скоростью, η — доля ионизации. Оптимум по 101 времени от 0 до t. Коэффициенты учебные.|B, As and P at equal chemical profiles. Regrowth from depth a to surface. First-order deactivation during cooling, η ionized fraction. Optimum among 101 times up to t. Illustrative coefficients.|同一化学分布比较 B、As、P。从深度 a 向表面再结晶。冷却时一级失活，η 为电离比例。101 点搜索最佳时间。示例参数。',
 fields:[['ion','Ion',trSpecies],['peak','C₀, cm⁻³',3e20,1e13,1e23],['T','T, K',1250,500,1700],['t','t, s',120,.01,1e5],['initial','f₀',.12,0,1],
 ['damage','d₀',.7,0,1],['a','a, µm',.28,0,1],['v','v, nm/s',8,.01,1e4],['capture','f (SPE)',.55,0,1],['cool','t↓, s',15,0,1e4],
 ['deact','k↓, s⁻¹',.01,0,1],['eta','η',.93,0,1]],
 run({ion,peak,T,t,initial,damage,a,v,capture,cool,deact,eta}){
   const x=trSpace(100),C=x.map(z=>peak*trGauss(z,.18,.07)),dose=trDose(C,.01);
   function profile(symbol,time){
     const [E,limit,age]={B:[2,2e20,.003],As:[2.06,3e20,.004],P:[1.97,2.5e20,.002]}[symbol];
     const k=trAt(1e7,E,T);
     return x.map((z,i)=>{
       const local=damage*trGauss(z,.22,.06),hit=z<a?(a-z)*1000/v:0;
       let f=initial;
       if(time>=hit){
         if(z<a)f+=capture*(1-f);
         const dwell=time-hit;
         f=1-(1-f)*Math.exp(-k*dwell*(1-.95*local));
         f*=Math.exp(-age*dwell*C[i]/limit);
       }
       const hot=Math.min(C[i],C[i]*f,limit),sub=hot*Math.exp(-deact*cool),carrier=sub*eta;
       return {x:z,C:C[i],hit,hot,sub,carrier,inactive:C[i]-sub};
     });
   }
   const history=trGrid(101,j=>{
     const time=j*t/100,r={t:time};
     for(const [s] of trSpecies)r[s]=trDose(profile(s,time).map(q=>q.sub),.01);
     return r;
   });
   const best=history.reduce((a,b)=>a[ion]>=b[ion]?a:b);
   return {history,rows:profile(ion,t),bestTime:best.t,bestDose:best[ion],dose,yield:history.at(-1)[ion]/dose};
 },
 view(r){return labMetrics({'Q, cm⁻²':r.dose,'Qₛ / Q':r.yield,'t*, s':r.bestTime,'Qₛ*, cm⁻²':r.bestDose})+
   trProfile(r.rows,['C',['hot','Cₛ(T)'],['sub','Cₛ↓'],['carrier','n / p'],['inactive','Cᵢₙ']])+
   labPlot(r.history,'t',trSpecies,'t, s','Qₛ, cm⁻²',r.bestTime)}
};
