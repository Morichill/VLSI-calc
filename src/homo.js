'use strict';
const homoSheet={
 name:'homo',transport:true,title:'Эпитаксия Si|Si epitaxy|硅外延',
 hint:'Скорости подвода и реакции соединены последовательно. F в см⁻²с⁻¹ переключается с B на P в момент t*. τ — память камеры. Автолегирование B затухает на длине L. Сравнение с отдельным опытом ICECREM при 1050 °C, 0,2 мкм/мин и 10⁻⁶ бар P.|Transport and reaction in series. F (cm⁻²s⁻¹) switches B to P at t*. Chamber memory τ. B autodoping length L. Separate ICECREM reference at 1050 °C, 0.2 µm/min and 10⁻⁶ bar P.|输运与反应串联。通量 F 在 t* 从 B 切换到 P。腔体记忆 τ，B 自掺杂长度 L。独立 ICECREM 参考条件为 1050 °C、0.2 µm/min、磷分压 10⁻⁶ bar。',
 fields:[['T','T, K',1323,700,1600],['t','t, s',120,1,600],['delay','t₀, s',3,0,500],['transportRate','vₜ, nm/s',5,.1,50],['k0','v₀, nm/s',1e6,1e3,1e10],['E','Eₐ, eV',1.3,.1,3],
 ['F','F, cm⁻²s⁻¹',1e11,0,1e15],['switchAt','t*, s',60,0,600],['tau','τ, s',5,0,100],['auto','B, cm⁻³',1e16,0,1e20],['L','L, nm',35,1,500],['D','D, cm²/s',1e-14,0,1e-10],['ref','ICECREM, min',[['2','2'],['1','1'],['3','3']]]],
 run({T,t,delay,transportRate,k0,E,F,switchAt,tau,auto,L,D,ref}){
   const reaction=trAt(k0,E,T),v=1/(1/reaction+1/transportRate),duration=t-delay;
   labCheck(duration>0&&v>1e-3);
   const n=240,dt=duration/n,h=v*dt*.001;
   const integral=s=>s<=switchAt?s:switchAt+(tau?tau*(-Math.expm1(-(s-switchAt)/tau)):0);
   const rows=trGrid(n,i=>{
     const a=t-(i+1)*dt,b=t-i*dt,weight=Math.min(1,Math.max(0,(integral(b)-integral(a))/dt)),x=h*(i+.5);
     const Bgas=F*weight*1e7/v,P=F*(1-weight)*1e7/v;
     return {x,t:(a+b)/2,Bgas,B0:Bgas+auto*Math.exp(-(n*h-x)*1000/L),P0:P};
   });
   let B=rows.map(q=>q.B0),P=rows.map(q=>q.P0);
   for(let j=0;j<80;j++){
     B=trAdvance(B,h,duration/160,D*1e8/h);
     P=trAdvance(P,h,duration/160,D*1e8/h);
   }
   rows.forEach((q,i)=>{q.B=B[i];q.P=P[i];q.net=P[i]-B[i]});
   const legacy=legacyReference('epiRef').find(r=>r.time===+ref);
   const contrast=legacy.profile.filter(([x])=>x<=.8).map(([x,p])=>({x,P:Math.abs(p)}));
   const imposed=F*duration,fromGas=trDose(rows.map(q=>q.Bgas+q.P0),h);
   return {rows,contrast,calls:legacy.calls,imposed,fromGas,thickness:n*h,v,reaction,dose:trDose(B,h)+trDose(P,h),blur:Math.sqrt(D*duration)*1e7};
 },
 view(r){return labMetrics({'v, nm/s':r.v,'vᵣ, nm/s':r.reaction,'d, µm':r.thickness,'FΔt':r.imposed,'Qgas':r.fromGas,'Q':r.dose,'σ, nm':r.blur,'EPIDGL':r.calls})+
   trProfile(r.rows,['B0','B','P0','P'])+trProfile(r.contrast,[['P','ICECREM · P']])}
};
