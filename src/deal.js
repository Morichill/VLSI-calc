'use strict';
const trOxGas=['gas','Gas',[['Dry','O₂'],['Wet','H₂O']]];
const trOxPlane=['plane','Si',[['100','(100)'],['111','(111)']]];
const trOxRef=(gas,plane,T,mode)=>legacyReference('oxidationRef').find(r=>r.gas===gas&&r.orientation===+plane&&r.T_C===T&&r.mode===mode);
function trOxParams(gas,plane,T,p){
  const ref=trOxRef(gas,plane,1000,1),d=ref.DG,kelvin=T+273.15;
  const rate=(j)=>d[j]?trAt(d[j],d[j+1],kelvin):Infinity;
  // With two branches take the limiting parabolic rate.
  const linear=1000*Math.min(rate(0),rate(4))*p**d[10],B=1e6*Math.min(rate(2),rate(6))*p;
  return {linear,B,A:B/linear,ratio:ref.ratio};
}
function trRK4(x,dt,v){
  const a=v(x),b=v(x+.5*dt*a),c=v(x+.5*dt*b);
  return x+dt*(a+2*b+2*c+v(x+dt*c))/6;
}
const dealSheet={
 name:'deal',transport:true,title:'Дил — Гроув|Deal–Grove|迪尔–格罗夫',
 hint:'Коэффициенты исходных таблиц ICECREM или свои B/A и B при 1 бар. Линейная скорость ∝ pᵐ, параболическая константа ∝ p. Сравнение численного решения и корня x²+Ax=B(t+τ). Вторая диаграмма — доли сопротивления реакции и переноса.|ICECREM coefficients or user B/A and B at 1 bar. Linear rate ∝ pᵐ, parabolic coefficient ∝ p. Numerical vs root of x²+Ax=B(t+τ). Second plot shows reaction and transport resistance fractions.|采用 ICECREM 参数或自定 1 bar 下的 B/A 和 B。线性速率 ∝ pᵐ，抛物系数 ∝ p。比较数值结果与正根，显示反应和输运阻力比例。',
 fields:[trOxGas,trOxPlane,['T','T, °C',1000,800,1200],['p','p, bar',1,.05,20],['t','t, min',10,.01,1e4],['x0','x₀, nm',2.273,0,1e4],['goal','x*, nm',20,0,1e5],
 ['source','B/A, B',[['table','ICECREM'],['custom','Свои|Manual|自定']]],['lin','B/A, nm/min',1,.001,1e3],['par','B, nm²/min',200,.01,1e6],['m','m',.667,.1,3]],
 run({gas,plane,T,p,t,x0,goal,source,lin,par,m}){
   const set=trOxParams(gas,plane,T,p);
   const B=source==='table'?set.B:par*p,linear=source==='table'?set.linear:lin*p**m,A=B/linear,tau=x0*(x0+A)/B;
   const inverse=goal>=x0?(goal-x0)*(goal+x0+A)/B:null;
   const speed=x=>B/(2*x+A),rows=[];
   let x=x0,clock=0;
   for(let i=0;i<=300;i++){
     const time=t*i/300;
     while(clock<time){
       const step=Math.min(time-clock,.04*(2*x+A)/speed(x));
       x=trRK4(x,step,speed);clock+=step;
     }
     const q=B*(time+tau),root=2*q/(A+Math.sqrt(A*A+4*q));
     rows.push({t:time,x,root,consumed:(x-x0)*set.ratio,rate:speed(x),reaction:A/(A+2*x),diffusion:2*x/(A+2*x)});
   }
   return {rows,A,B,linear,tau,inverse};
 },
 view(r){
   const end=r.rows.at(-1);
   return labMetrics({'B/A, nm/min':r.linear,'B, nm²/min':r.B,'A, nm':r.A,'τ, min':r.tau,'t*, min':r.inverse,'x, nm':end.x,'ΔSi, nm':end.consumed,'Δx, nm':end.x-end.root})+
     labPlot(r.rows,'t',[['x','RK4'],['root','x(t)']],'t, min','nm')+
     labPlot(r.rows,'t',[['reaction','A/(A+2x)'],['diffusion','2x/(A+2x)']],'t, min','R / ΣR');
 }
};
