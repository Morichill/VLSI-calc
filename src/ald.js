'use strict';
coatingLab({
 name:'ald',title:'Послойный рост ALD|Atomic layer deposition|原子层沉积',
 hint:'A → продувка → B → продувка. τ — время обмена камеры, tₚ — каждая продувка. Реагенты в поре ослабляются по глубине на длине L в диаметрах. N₀ — задержка нуклеации в циклах. Поиск толщины h* на входе до 10 000 циклов. Графики температуры и экспозиции для первого активного цикла.|A → purge → B → purge. Chamber exchange τ, each purge tₚ. Pore attenuation length L in diameters. N₀ inactive cycles. Find entrance target h* up to 10,000 cycles. Temperature and exposure plots for first active cycle.|A → 吹扫 → B → 吹扫。腔体交换时间 τ，每次吹扫 tₚ。孔内衰减长度 L 以孔径为单位。成核延迟 N₀ 周期。入口目标厚度搜索上限 10000 周期。温度和暴露图为首个活跃周期。',
 fields:[['A','pA, Pa',10,.01,1000],['B','pB, Pa',12,.01,1000],['a','tA, s',.25,.001,30],['b','tB, s',.2,.001,30],['purge','tₚ, s',.5,0,30],['tau','τ, s',.05,.001,5],['T','T, K',525,300,1000],['AR','AR',30,1,500],['L','L/d',18,.5,300],['N','N',80,2,2000],['delay','N₀',3,0,100],['g','GPCsat, nm',.11,.001,1],['goal','h*, nm',8,.01,2000]],
 run({A,B,a,b,purge,tau,T,AR,L,N,delay,g,goal}){
   labCheck(Number.isInteger(N)&&Number.isInteger(delay));
   const depth=trGrid(41,i=>({z:i*AR/40,nm:0,ligand:0}));
   function react(q,ea,eb,T){
     const scale=Math.exp(-q.z/L),ka=trAt(3e4,.39,T),kb=trAt(1e4,.34,T);
     const ads=(1-q.ligand)*(-Math.expm1(-ka*ea*scale));
     const bound=(q.ligand+ads)*Math.exp(-trAt(1e10,1.35,T)*purge);
     const converted=bound*(-Math.expm1(-kb*eb*scale));
     q.ligand=bound-converted;q.nm+=g*converted;
     return g*converted;
   }
   // Exact solution for a well-mixed chamber, including tail exposure during purge.
   function dose(P,t,res,other){
     const initial=res*Math.exp(-(other+purge)/tau);
     const peak=P+(initial-P)*Math.exp(-t/tau),left=peak*Math.exp(-purge/tau);
     return {area:Math.max(0,P*t+tau*(initial-left)),left};
   }
   let leftA=0,leftB=0,needed=null;
   const rows=[];
   for(let i=1;i<=10000&&(i<=N||needed===null);i++){
     const da=dose(A,a,leftA,b),db=dose(B,b,leftB,a);
     leftA=da.left;leftB=db.left;
     let GPC=0;
     if(i>delay){
       GPC=react(depth[0],da.area,db.area,T);
       if(i<=N)for(let j=1;j<depth.length;j++)react(depth[j],da.area,db.area,T);
     }
     if(i<=N)rows.push({cycle:i,ea:da.area,eb:db.area,leftA,leftB,GPC,nm:depth[0].nm,bottom:depth.at(-1).nm,ligand:depth[0].ligand,free:1-depth[0].ligand});
     if(needed===null&&depth[0].nm>=goal)needed=i;
   }
   const last=rows.at(-1);
   Object.assign(depth[0],{nm:last.nm,ligand:last.ligand});
   const fresh=(ea,eb,temp)=>react({z:0,ligand:0,nm:0},ea,eb,temp);
   const sweep=trGrid(101,i=>({K:300+7*i,GPC:fresh(last.ea,last.eb,300+7*i),E:last.ea*i/10,sat:fresh(last.ea*i/10,last.eb,T)}));
   return {rows,depth,sweep,needed};
 },
 view(r){const q=r.rows.at(-1);
   return labMetrics({'EA, Pa s':q.ea,'EB, Pa s':q.eb,'pA*, Pa':q.leftA,'pB*, Pa':q.leftB,'GPC, nm':q.GPC,'N*':r.needed??'>10000','h, nm':q.nm,'hᵦ, nm':q.bottom})+
   depCurve(r.rows,'cycle',['GPC'],'N','nm')+depCurve(r.rows,'cycle',['free','ligand'],'N','θ')+
   depCurve(r.depth,'z',['nm'],'z/d','nm')+depCurve(r.sweep,'E',[['sat','GPC']],'EA, Pa s','nm')+depCurve(r.sweep,'K',['GPC'],'T, K','nm',r.input.T)}
});
