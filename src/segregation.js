'use strict';
const segregationSheet={
 name:'segregation',transport:true,title:'Сегрегация|Segregation|偏析',
 hint:'Слева оксид до 0,3 мкм. K=SEGR·exp(−SGEA/kT) в выбранном направлении. Граница смещается целыми ячейками по 5 нм. f — сметаемая доля, Γ — ёмкость захвата. Размытая граница задана плавной сменой растворимости. Потоки показаны после последнего шага.|Oxide on left to 0.3 µm. K=SEGR·exp(−SGEA/kT) in selected direction. Interface advances in 5 nm cells. Swept fraction f and trap capacity Γ. Smooth solubility change in diffuse case. Fluxes at last step.|左侧氧化层厚 0.3 µm。指定方向 K=SEGR·exp(−SGEA/kT)。界面按 5 nm 移动。扫出比例 f，陷阱容量 Γ。弥散界面平滑改变溶解度。显示末步通量。',
 fields:[['dir','K',[['ox','Cox / Csi'],['si','Csi / Cox']]],['K','SEGR',3,.01,100],['E','SGEA, eV',.04,-.4,.4],['T','T, K',1200,600,1700],
 ['H','H, cm/s',1e-7,0,.01],['advance','Δx, nm',0,0,450],['f','f',.4,0,1],['cap','Γ, cm⁻²',0,0,1e15],['evap','vₑ, cm/s',0,0,.001],['t','t, s',500,1,1e5],['width','w, nm',15,2,80]],
 run({dir,K,E,T,H,advance,f,cap,evap,t,width}){
   labCheck(advance%5===0);
   const k=trAt(K,E,T)**(dir==='ox'?1:-1),x=trSpace(200),h=.005,dt=t/400;
   function solve(sharp){
     let c=x.map(z=>1e18*trGauss(z,.36,.13)),idx=60,evaporated=0,stored=0,swept=0,JL,JR;
     const initial=trDose(c,h);
     for(let j=1;j<=400;j++){
       if(idx<60+Math.floor(j*advance/2000)){
         const m=c[idx]*f;c[idx]-=m;c[idx+1]+=m;swept+=m*h*1e-4;idx++;
       }
       const w=width*.001,L=x.map((z,i)=>sharp?+(i<idx):.5*(1-Math.tanh((z-idx*h)/w)));
       const a=L.map(v=>k**v),D=L.map(v=>1e-5*(1-.8*v)),u=[],v=[];
       for(let i=0;i<199;i++){
         const resistance=.5*h*(1/(D[i]*a[i])+1/(D[i+1]*a[i+1]))+(i===idx-1?1/(H*1e4):0);
         u.push(1/(resistance*a[i]));v.push(1/(resistance*a[i+1]));
       }
       const qL=trDose(c.slice(0,idx),h),qR=trDose(c.slice(idx),h);
       c=trAdvance(c,h,dt,u,v,[evap*1e4,0]);
       evaporated+=dt*evap*c[0];
       const J=(u[idx-1]*c[idx-1]-v[idx-1]*c[idx])*1e-4;
       const trapped=Math.min(Math.max(0,cap-stored),Math.abs(J)*dt*.2,c[J>0?idx:idx-1]*h*1e-4);
       c[J>0?idx:idx-1]-=trapped*1e4/h;stored+=trapped;
       JL=(qL-trDose(c.slice(0,idx),h))/dt-evap*c[0];
       JR=(trDose(c.slice(idx),h)-qR)/dt;
     }
     const removed=trDose(c.slice(0,idx),h),remaining=trDose(c.slice(idx),h);
     return {c,initial,idx,JL,JR,stored,evaporated,swept,removed,remaining,error:initial-remaining-removed-evaporated-stored};
   }
   const sharp=solve(true),blur=solve(false);
   return {k,sharp,blur,rows:x.map((x,i)=>({x,sharp:sharp.c[i],smooth:blur.c[i]}))};
 },
 view({sharp:s,rows,k}){return labMetrics({'K (ox/Si)':k,'C⁻':s.c[s.idx-1],'C⁺':s.c[s.idx],'J⁻':s.JL,'J⁺':s.JR,'QΓ':s.stored,'Q↑':s.evaporated,'Q→':s.swept,'Qox':s.removed,'Qsi':s.remaining,'ΔQ':s.error})+
   trProfile(rows,[['sharp','w = 0'],['smooth','w > 0']],'cm⁻³',s.idx*.005)}
};
