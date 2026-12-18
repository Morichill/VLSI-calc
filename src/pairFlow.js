'use strict';
const pairFlowSheet={
 name:'pairFlow',transport:true,title:'Пары|Dopant pairs|杂质对',
 hint:'Примесь неподвижна в свободной форме. Мигрируют пары XV и XI. Доли доступных V и I заданы резервуарами. Энергии связи положительны, Eꜰ относительно собственного уровня. Ноль V или I отключает механизм.|Only XV and XI pairs migrate. V and I are fixed site fractions. Binding energies positive, Eꜰ relative to intrinsic. Set V or I to zero to disable a path.|仅 XV 与 XI 对迁移。V 和 I 为固定占位分数。结合能为正，Eꜰ 相对本征能级。设为零关闭对应机制。',
 fields:[['mode','XV, XI',[['eq','Равновесие|Equilibrium|平衡'],['rate','Кинетика|Kinetics|动力学']]],
 ['T','T, K',1173,600,1800],['Ef','Eꜰ, eV',.05,-.4,.4],['V','V',.002,0,.1],['I','I',.005,0,.1],
 ['qV','qᵥ',-1,-2,2],['qI','qᵢ',1,-2,2],['Ev','Eᵥ, eV',.45,0,1],['Ei','Eᵢ, eV',.35,0,1],
 ['dv','Dᵥ, cm²/s',1e-12,0,1e-9],['di','Dᵢ, cm²/s',3e-12,0,1e-9],['k','k₀, s⁻¹',1,.001,1e4],['t','t, s',100,1,1e4]],
 run({mode,T,Ef,V,I,qV,qI,Ev,Ei,dv,di,k,t}){
   labCheck(Number.isInteger(qV)&&Number.isInteger(qI));
   const KV=trAt(1,qV*Ef-Ev,T),KI=trAt(1,qI*Ef-Ei,T),bv=trAt(k,Ev,T),bi=trAt(k,Ei,T);
   const n=120,h=1/n,x=trSpace(n),dt=t/300;
   let free=x.map(z=>1e19*trGauss(z,.22,.04)),v=x.map(()=>0),i=v.slice();
   const initial=trDose(free,h);
   // Backward reaction step by eliminating both bound concentrations.
   function bind(eq){
     const av=eq?0:1/(1+dt*bv),ai=eq?0:1/(1+dt*bi);
     for(let j=0;j<n;j++){
       const a=KV*V*(1-av),b=KI*I*(1-ai);
       free[j]=(free[j]+v[j]*(1-av)+i[j]*(1-ai))/(1+a+b);
       v[j]=av*v[j]+free[j]*a;i[j]=ai*i[j]+free[j]*b;
     }
   }
   if(mode==='eq')bind(true);
   for(let j=0;j<300;j++){
     v=trAdvance(v,h,dt,dv*1e8/h);i=trAdvance(i,h,dt,di*1e8/h);bind(mode==='eq');
   }
   const rows=x.map((z,j)=>{
     const JV=j?dv*1e4*(v[j-1]-v[j])/h:0,JI=j?di*1e4*(i[j-1]-i[j])/h:0;
     const C=free[j]+v[j]+i[j],flux=Math.abs(JV)+Math.abs(JI);
     return {x:z,C,free:free[j],XV:v[j],XI:i[j],JV,JI,J:JV+JI,fV:flux?Math.abs(JV)/flux:0,fI:flux?Math.abs(JI)/flux:0};
   });
   return {rows,initial,final:trDose(rows.map(p=>p.C),h),KV,KI,bv,bi,paired:(trDose(v,h)+trDose(i,h))/initial};
 },
 view(r){return labMetrics({'Kᵥ':r.KV,'Kᵢ':r.KI,'k⁻ᵥ, s⁻¹':r.bv,'k⁻ᵢ, s⁻¹':r.bi,'Q(pair)/Q':r.paired,'ΔQ/Q':r.final/r.initial-1})+
   trProfile(r.rows,['C','free','XV','XI'])+trProfile(r.rows,['JV','JI','J'],'J, cm⁻²s⁻¹')+trProfile(r.rows,['fV','fI'],'|Jᵢ| / Σ|J|')}
};
