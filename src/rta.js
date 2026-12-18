'use strict';
const rtaSheet={
 name:'rta',transport:true,title:'Быстрый отжиг|RTA|快速退火',
 hint:'Три независимых кольца Si. Лампы с обеих сторон, теплоёмкость на площадь 1200 Дж/(м²·K). Серое тело, интегральный пирометр. Spike без полки. Сравнение с изотермой равного ∫D dt для B. Окно выделяется по активации и смещению перехода.|Three independent Si rings, lamps on both sides, 1200 J/(m² K) areal heat capacity. Gray body, broadband pyrometry. Spike has no hold. Compare with isothermal B diffusion at equal ∫D dt. Window by activation and junction shift.|三个独立硅环，双面灯，面热容 1200 J/(m²·K)。灰体宽带测温，尖峰无保温。与等 ∫D dt 硼扩散比较。按激活率及结深变化确定窗口。',
 fields:[['mode','RTA',[['pulse','RTA'],['spike','Spike'],['file','Таблица|Table|表格']]],['ramp','↑ s',5,.1,30],['hold','Δt, s',1,0,20],['cool','↓ s',8,1,60],
 ['power','P, W/cm²',28,1,80],['eps','ε',.7,.1,1],['py','ε (IR)',.8,.1,1],['edge','ΔP, %',5,0,50],['quench','h, W/m²K',150,10,1000],
 ['oven','T (oven), K',1173,700,1500],['min','η min',.6,0,1],['max','Δx max, nm',60,0,500],
 ['lamp','t, P↑, P↓','0 0 0\n4 30 25\n5 30 25\n6 0 0']],file:'lamp',
 run(p){
   const {mode,ramp,hold,cool,power,eps,py,edge,quench,oven,min,max,lamp}=p;
   const times=mode==='file'?labNumericLines(lamp,3):[[0,0,0],[ramp,power,power],...(mode==='spike'||!hold?[]:[[ramp+hold,power,power]]),[ramp+(mode==='spike'?0:hold)+.5,0,0]];
   labCheck(times.length>=2&&times.length<=200&&times.every(([t,a,b],i)=>(i?t>times[i-1][0]:t===0)&&t<=100&&Math.min(a,b)>=0&&Math.max(a,b)<=80));
   const end=times.at(-1)[0],dt=(end+cool)/2000,T=[300,300,300],rows=[];
   let budget=0,act=0,defects=0,peak=300;
   const junction=s=>s*Math.sqrt(2*Math.log(1e14*1e7/(1e17*s*Math.sqrt(Math.PI/2))));
   const width=b=>Math.sqrt(15**2+2e14*b);
   for(let i=0;i<=2000;i++){
     const t=i*dt,P1=t>end?0:trInterpolate(times,t,1),P2=t>end?0:trInterpolate(times,t,2);
     if(i){
       for(let j=0;j<3;j++)T[j]=trRK4(T[j],dt,v=>(eps*((P1+P2)*1e4*(1-edge*.01*(j/2)**2)-2*5.670374419e-8*(v**4-300**4))-(t>end?quench:20)*(v-300))/1200);
       labCheck(T[0]<1687,'T ≥ 1687 K');
       peak=Math.max(peak,T[0]);budget+=dt*trAt(.76,3.46,T[0]);
       act+=dt*trAt(1e9,2.25,T[0]);
       const equilibrium=Math.exp(-1e4/T[0]);
       defects+=(equilibrium-defects)*(-Math.expm1(-dt*trAt(1e7,1.6,T[0])));
     }
     if(i%5===0){
       const eta=1-Math.exp(-act),shift=junction(width(budget))-junction(15);
       rows.push({t,P1,P2,center:T[0],mid:T[1],edge:T[2],IR:T[0]*(eps/py)**.25,eta,shift,defects,ok:eta>=min&&shift<=max});
     }
   }
   const ovenTime=budget/trAt(.76,3.46,oven),normal=(x,s)=>1e21*trGauss(x,0,s)/(s*Math.sqrt(Math.PI/2));
   const depth=trGrid(300,i=>({x:i,initial:normal(i,15),RTA:normal(i,width(budget)),oven:normal(i,width(ovenTime*trAt(.76,3.46,oven)))}));
   const window=rows.filter(q=>q.ok);
   return {rows,depth,ovenTime,budget,peak,window:window.length?[window[0].t,window.at(-1).t]:null};
 },
 view(r){
   const p=r.rows.at(-1);
   return labMetrics({'Tₘ, K':r.peak,'Δx, nm':p.shift,'η':p.eta,'t (oven), s':r.ovenTime,'I/I₀':p.defects,'η ∩ Δx, s':r.window?.map(v=>labNumber(v)).join(' … ')})+
     labPlot(r.rows,'t',[['center','r = 0'],['mid','R/2'],['edge','R'],['IR','IR']],'t, s','K')+
     labPlot(r.rows,'t',[['P1','P↑'],['P2','P↓']],'t, s','W/cm²')+
     labPlot(r.depth,'x',[['initial','C₀'],['RTA','RTA'],['oven','T = const']],'x, nm','C, cm⁻³');
 }
};
