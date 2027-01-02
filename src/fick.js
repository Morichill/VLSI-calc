'use strict';
const fickSheet={
 name:'fick',transport:true,title:'Законы Фика|Fick diffusion|菲克扩散',
 hint:'Постоянный источник Cₛ либо конечная доза Q в первой ячейке. Дальний край закрыт. Эталон для полупространства. Область до 8√Dt, длина ℓ=√(2Dt). Поток J направлен вглубь.|Constant source Cₛ or finite dose Q in first cell. Closed far boundary and half-space reference. Depth 8√Dt, length ℓ=√(2Dt). Positive J points inward.|恒源 Cₛ 或首网格有限剂量 Q，远端封闭，半无限解析解。深度 8√Dt，扩散长度 ℓ=√(2Dt)。正通量向内。',
 fields:[['law','D',[['constant','D'],['thermal','Arrhenius']]],['mode','x=0',[['fixed','Cₛ · erfc'],['dose','Q · Gauss']]],
 ['D','D, cm²/s',1e-13,1e-22,1e-5],['D0','D₀, cm²/s',.76,1e-10,1e6],['E','Eₐ, eV',3.46,0,6],['T','T, K',1273,450,1900],
 ['t','t, s',1200,.1,1e6],['Cs','Cₛ, cm⁻³',1e19,1,1e23],['Q','Q, cm⁻²',1e14,1,1e21],['n','N',180,40,400]],
 run(p){
   const {n,Cs,Q,t,T}=p,fixed=p.mode==='fixed',at=T=>p.law==='constant'?p.D:trAt(p.D0,p.E,T);
   const D=at(T),s=Math.sqrt(D*t)*1e4,h=8*s/n,g=1e8*D/h,dt=t/600;
   labCheck(Number.isInteger(n)&&D>=1e-25&&D<=1);
   let c=Array(n).fill(0),added=0;
   if(!fixed)c[0]=1e4*Q/h;
   const initial=trDose(c,h),history=[{t:0,Q:initial,added:0,error:0}];
   for(let j=1;j<=600;j++){
     c=trAdvance(c,h,dt,g,g,fixed?[2*g,2*g*Cs]:null);
     if(fixed)added+=dt*2*g*(Cs-c[0])*1e-4;
     if(j%6===0){
       const dose=trDose(c,h);history.push({t:j*dt,Q:dose,added,error:dose-initial-added});
     }
   }
   const flux=trGrid(n+1,i=>({x:i*h,J:1e-4*(i===0?(fixed?2*g*(Cs-c[0]):0):i===n?0:g*(c[i-1]-c[i]))}));
   const rows=c.map((C,i)=>{
     const x=(i+.5)*h,u=x/(2*s),ref=fixed?Cs*trErfc(u):Q*1e4*Math.exp(-u*u)/(Math.sqrt(Math.PI)*s);
     return {x,C,ref,J_left:flux[i].J,J_right:flux[i+1].J};
   });
   const curve=trGrid(101,i=>{const inv=800/T+i*4/T;return {inv,logD:Math.log10(at(1000/inv))}});
   const legacy=legacyReference('thermalRef').filter(q=>q[0]==='FNI').map(([, [C],ni])=>({C,ni,log:Math.log10(ni)}));
   return {legacy,rows,flux,history,D,length:s*Math.SQRT2,curve,error:Math.max(...rows.map(v=>Math.abs(v.C-v.ref)))/rows[0].ref};
 },
 view(r){
   const q=r.history.at(-1);
   return labMetrics({'D, cm²/s':r.D,'ℓ, µm':r.length,'Q, cm⁻²':q.Q,'ΔQ / Q':q.error/q.Q,'max |ΔC| / C₁':r.error})+
     trProfile(r.rows,['C',['ref',r.input.mode==='fixed'?'erfc':'Gauss']])+trProfile(r.flux,['J'],'J, cm⁻²s⁻¹')+
     labPlot(r.history,'t',[['Q','Q'],['added','∫J dt']],'t, s','cm⁻²')+labPlot(r.curve,'inv',[['logD','lg D']],'1000 K / T','lg D',1000/r.input.T)+
     labPlot(r.legacy,'C',[['log','FNI · ICECREM 4.3']],'T, °C','lg nᵢ',r.input.T-273.15);
 }
};
