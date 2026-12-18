'use strict';
coatingLab({
 name:'adsorb',title:'Адсорбция|Adsorption|吸附',
 hint:'Два газа A и B конкурируют за один монослой. Поток A меняется вдоль 1 мкм на ±g. Общая частота попыток 10¹³ с⁻¹, реакция A освобождает место. Последний график — равновесная изотерма без реакции при среднем потоке.|A and B compete for one monolayer. A flux varies by ±g across 1 µm. Attempt rate 10¹³ s⁻¹. Reaction consumes A. Last plot shows the reaction-free equilibrium isotherm at mean flux.|A 和 B 竞争单层位点。A 通量在 1 µm 内变化 ±g。尝试频率 10¹³ s⁻¹，反应消耗 A。末图为平均通量下无反应的平衡等温线。',
 fields:[['N','N, m⁻²',7e18,1e16,1e21],['T','T, K',450,300,1600],['t','t, s',5,.001,1000],['p','pA, Pa',.003,0,100],['q','pB, Pa',.002,0,100],['m','MA, g/mol',32,1,500],['n','MB, g/mol',44,1,500],['s','sA',.4,0,1],['b','sB',.3,0,1],['E','EA, eV',1.2,.1,3],['F','EB, eV',1.25,.1,3],['g','g',.75,0,1],['D','D, µm²/s',.03,0,10],['k','k, s⁻¹',.2,0,100]],
 run({N,T,t,p,q,m,n,s,b,E,F,g,D,k}){
   const JA=depFlux(p,m,T),JB=depFlux(q,n,T),a=s*JA/N,c=b*JB/N,d=trAt(1e13,E,T),e=trAt(1e13,F,T);
   const x=trSpace(40),h=1/x.length,dt=t/500,rows=[];
   let A=x.map(()=>0),B=A.slice();
   for(let j=0;j<=500;j++){
     if(j%5===0){
       const u=depMean(A),v=depMean(B);
       rows.push({t:j*dt,A:u,B:v,free:Math.max(0,1-u-v),rate:N*k*u});
     }
     if(j===500)break;
     // Backward Euler for the two competing adsorption channels.
     x.forEach((z,i)=>{
       const r=1+dt*(k+d),w=1+dt*e,f=dt*a*(1+g*(2*z-1));
       const free=Math.max(0,1-A[i]/r-B[i]/w)/(1+f/r+dt*c/w);
       A[i]=(A[i]+f*free)/r;B[i]=(B[i]+dt*c*free)/w;
     });
     A=trAdvance(A,h,dt,D/h);B=trAdvance(B,h,dt,D/h);
   }
   const iso=trGrid(101,i=>{
     const P=Math.max(p,.001)*i/10,u=depFlux(P,m,T)*s/N/d,v=c/e;
     return {P,A:u/(1+u+v),B:v/(1+u+v),free:1/(1+u+v)};
   });
   return {rows,JA,JB,iso,profile:x.map((x,i)=>({x,A:A[i],B:B[i]}))};
 },
 view(r){const z=r.rows.at(-1);
   return labMetrics({'JA, m⁻²s⁻¹':r.JA,'JB, m⁻²s⁻¹':r.JB,'θA':z.A,'θB':z.B,'θ₀':z.free,'R, m⁻²s⁻¹':z.rate})+
   depCurve(r.rows,'t',['A','B',['free','θ₀']],'t, s','θ')+trProfile(r.profile,['A','B'],'θ')+
   depCurve(r.rows,'t',['rate'],'t, s','m⁻²s⁻¹')+depCurve(r.iso,'P',['A','B',['free','θ₀']],'pA, Pa','θeq')}
});
