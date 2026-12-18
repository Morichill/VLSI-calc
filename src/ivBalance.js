'use strict';
const ivBalanceSheet={
 name:'ivBalance',transport:true,title:'Баланс I–V|I–V balance|I–V 平衡',
 hint:'Si, активные места 5·10²² см⁻³. Dᵢ=10⁻¹⁰, Dᵥ=5·10⁻¹¹ см²/с. Обмен с поверхностью при x=0. Сравнение конечной скорости рекомбинации с локальным равновесием IV=I*V*. Jₒₓ задаёт инжекцию I при окислении.|Si with 5·10²² sites/cm³. Dᵢ=10⁻¹⁰, Dᵥ=5·10⁻¹¹ cm²/s. Surface exchange at x=0. Compare finite recombination to local IV=I*V*. Jₒₓ injects I during oxidation.|Si 的位置浓度为 5·10²² cm⁻³。Dᵢ=10⁻¹⁰，Dᵥ=5·10⁻¹¹ cm²/s。在 x=0 表面交换，比较有限复合与局部平衡 IV=I*V*。Jₒₓ 为氧化注入。',
 fields:[['T','T, K',1200,700,1700],['Ei','Eᵢ, eV',2,1,4],['Ev','Eᵥ, eV',2.1,1,4],['Li','Lᵢ, µm',.25,.02,10],['Lv','Lᵥ, µm',.2,.02,10],
 ['k','k, cm³/s',1e-15,0,1e-9],['kd','k (disl.), s⁻¹',.05,0,100],['H','H, cm/s',1e-6,0,.01],['J','Jₒₓ, cm⁻²s⁻¹',1e8,0,1e14],['t','t, s',30,.1,1e4]],
 run({T,Ei,Ev,Li,Lv,k,kd,H,J,t}){
   const Ie=trAt(5e22,Ei,T),Ve=trAt(5e22,Ev,T),n=80,x=trSpace(n),h=1/n,dt=t/400;
   function solve(eq){
     let I=x.map(z=>Ie*(1+4*trGauss(z,.3,.08))),V=x.map(z=>Ve*(1+2*trGauss(z,.24,.1)));
     const initial=trDose(I,h)+trDose(V,h);
     const losses={migration:0,dislocations:0,surface:0,reaction:0};
     function move(c,D,L,e,j){
       const vel=H*1e4,out=trAdvance(c,h,dt,D/h,D/h,[vel,vel*e+j*1e4]);
       losses.surface+=dt*H*(out[0]-e);
       return out.map(v=>{
         const m=D/L**2,u=(v-e)/(1+dt*(kd+m));
         losses.dislocations+=dt*h*1e-4*kd*u;losses.migration+=dt*h*1e-4*m*u;
         return e+u;
       });
     }
     for(let s=0;s<400;s++){
       I=move(I,.01,Li,Ie,J);V=move(V,.005,Lv,Ve,0);
       for(let j=0;j<n;j++){
         const a=I[j],b=V[j],r=eq?0:k?1/(k*dt):Infinity;
         if(!Number.isFinite(r))continue;
         // Solve for the smaller concentration to avoid subtracting nearly equal values.
         const d=Math.abs(a-b),p=Ie*Ve+r*Math.min(a,b);
         const u=2*p/(r+d+Math.hypot(r+d,2*Math.sqrt(p)));
         I[j]=u+Math.max(0,a-b);V[j]=u+Math.max(0,b-a);
         losses.reaction+=2*(Math.min(a,b)-u)*h*1e-4;
       }
     }
     const final=trDose(I,h)+trDose(V,h);
     return {I,V,losses,initial,final,injected:J*t,error:final-initial-J*t+trSum(Object.values(losses))};
   }
   const finite=solve(false),equilibrium=solve(true);
   const rows=x.map((z,i)=>({x:z,I:finite.I[i]/Ie,V:finite.V[i]/Ve,Ieq:equilibrium.I[i]/Ie,Veq:equilibrium.V[i]/Ve}));
   return {rows,finite,equilibrium,Ie,Ve};
 },
 view({rows,finite:f,Ie,Ve}){
   return labMetrics({'I*, cm⁻³':Ie,'V*, cm⁻³':Ve,'Qₒₓ':f.injected,'Q (disl.)':f.losses.dislocations,'Q (L)':f.losses.migration,'Q (IV)':f.losses.reaction,'Q (surf.)':f.losses.surface,'ΔQ':f.error})+
   trProfile(rows,['I','V',['Ieq','I-V-EQ · I'],['Veq','I-V-EQ · V']],'C/C*');
 }
};
