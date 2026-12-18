'use strict';
const erosionSheet={
 name:'erosion',implant:true,title:'Эрозия|Erosion|侵蚀',
 hint:'Распыление бинарной мишени A–B отдельным пучком. Примесь — разбавленный маркер. Выход при нормали на невозвращённый ион умножается на cos⁻ᵐθ. Перемешивание эквивалентно гауссову разбросу σ. Активный слой 2 нм пополняется из объёма.|Binary target sputtered by a separate beam. Dilute tracer. Normal yields per non-reflected ion scale as cos⁻ᵐθ. Mixing is equivalent to Gaussian width σ. Bulk replenishes a 2 nm active layer.|独立束流溅射二元靶。稀释示踪剂。每个未反射离子的产额按 cos⁻ᵐθ 缩放。混合等效高斯宽度 σ。体相补充 2 nm 活性层。',
 fields:[['ion','Ion',[['Ar','Ar⁺'],['Xe','Xe⁺'],['Ne','Ne⁺']]],['Y','Yₐ (Ar Xe Ne)','1.2 2.2 0.45'],['rel','Yᵦ / Yₐ',2,0,20],['x','xₐ',.6,0,1],['N','N, cm⁻³',5e22,1e21,1e24],
 ['fluence','F, cm⁻²',4e16,1e10,1e20],['theta','θ, °',20,0,75],['m','m',1,0,3],['back','R',.15,0,1],['mix','σ, nm',2,0,20],
 ['Rp','Rp, nm',18,1,150],['sigma','σ₀, nm',6,1,30],['dose','D, cm⁻²',1e14,1,1e18]],
 run({ion,Y,rel,x,N,fluence,theta,m,back,mix,Rp,sigma,dose}){
   const entries=labNumericLines(Y,3);
   labCheck(entries.length===1&&entries[0].every(v=>v>=0&&v<=100));
   const y=entries[0][['Ar','Xe','Ne'].indexOf(ion)]/Math.cos(theta*Math.PI/180)**m;
   const nm=N*1e-7,steps=Math.max(100,Math.ceil(mix**2/.8),Math.ceil(fluence*(1-back)*y*Math.max(1,rel)/nm/.15));
   labCheck(steps<=8000,'Слишком большой съём. Уменьшите флюенс.|Excessive erosion. Reduce fluence.|侵蚀过大，请减小注量。');
   const initial=Array.from({length:400},(_,i)=>Math.exp(-.5*((i+.5-Rp)/sigma)**2)),norm=initial.reduce((a,b)=>a+b);
   let current=initial.map(a=>dose*a/norm),a=x,A=0,B=0,loss=0;
   const before=current.slice(),history=[{F:0,depth:0,a}],f=fluence*(1-back)/steps,lambda=mix**2/(2*steps);
   for(let j=1;j<=steps;j++){
     const da=f*y*a,db=f*y*rel*(1-a);
     a+=(x*(da+db)-da)/(2*nm);
     A+=da;B+=db;
     const diff=current.map((v,i)=>v+lambda*((current[i-1]??v)+(current[i+1]??v)-2*v));
     const dz=(da+db)/nm;
     loss+=dz*diff[0];
     current=diff.map((v,i)=>v*(1-dz)+(diff[i+1]||0)*dz);
     if(j===steps||!(j%Math.ceil(steps/150)))history.push({F:j*fluence/steps,depth:(A+B)/nm,a});
   }
   const depth=(A+B)/nm;
   const rows=current.map((v,i)=>({z_nm:i+.5,original_nm:i+.5+depth,initial:before[i]*1e7,final:v*1e7}));
   const peak=arr=>arr.indexOf(Math.max(...arr))+.5;
   return {rows,history,A,B,depth,loss,retained:current.reduce((s,v)=>s+v),reflected:fluence*back,a,peak0:peak(before),peak:peak(current),yield:(A+B)/fluence};
 },
 view(r){
   return labMetrics({'Y':r.yield,'A, cm⁻²':r.A,'B, cm⁻²':r.B,'xₐ':r.a,'R·F':r.reflected,'Δz, nm':r.depth,'D↑':r.loss,'Dᵣ':r.retained,'z₀, nm':r.peak0,'zₘ, nm':r.peak})+
   labPlot(r.rows,'z_nm',[['initial','C₀'],['final','C']],'z, nm','C, cm⁻³')+labPlot(r.history,'F',[['depth','Δz']],'F, cm⁻²','Δz, nm');
 }
};
