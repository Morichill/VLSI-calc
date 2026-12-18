'use strict';
const tedSheet={
 name:'ted',transport:true,title:'Ускорение TED|TED|瞬态增强扩散',
 hint:'B, слой 0,3 мкм. Задайте начальное превышение I/I* − 1 либо загрузите JSON окна «Повреждения» с I и V. Используется избыток после локальной аннигиляции, I*=10¹⁸ см⁻³. Доля f уходит в {311}. Петли захватывают и эмитируют I. Затухание при устойчивом усилении менее 1,1.|B in 0.3 µm. Set initial excess I/I* − 1 or load Damage JSON with I and V. Excess after local annihilation, I*=10¹⁸ cm⁻³. Fraction f enters {311}. Loops capture and emit I. Decay below sustained factor 1.1.|B 在 0.3 µm。设置初始过饱和度或加载损伤 JSON。局部湮灭后 I*=10¹⁸ cm⁻³，比例 f 进入 {311}。位错环捕获及发射 I。增强系数持续低于 1.1 为衰减。',
 fields:[['excess','I/I* − 1',50,0,1e4],['f','f {311}',.6,0,1],['tau','τ₃₁₁, s',10,.1,1e4],['grow','kᵍ, s⁻¹',.12,0,10],['emit','kᵉ, s⁻¹',.03,0,10],['carbon','C, cm⁻³',1e17,0,1e21],
 ['D','Dᵦ, cm²/s',1e-15,1e-20,1e-12],['t','t, s',200,1,1e4],['ied','τ (IED), s',25,.1,1e4],['data','I, V · JSON','']],file:'data',
 run({excess,f,tau,grow,emit,carbon,D,t,ied,data}){
   const n=150,h=.3/n,dt=t/400,x=trSpace(n).map(v=>v*.3);
   let src=x.map(z=>excess*trGauss(z,.035,.018));
   if(data){
     const {dx,rows}=JSON.parse(data);
     labCheck(dx>0&&Number.isFinite(dx)&&rows.length===100);
     src.fill(0);
     for(const q of rows){
       labCheck([q.I,q.V,q.z].every(v=>Number.isFinite(v)&&v>=0)&&q.z<3000);
       src[Math.floor(q.z*1e-4/h)]+=Math.max(0,q.I-q.V)/1e18*dx*1e-4/h;
     }
   }
   const clusters=src.map(v=>v*f),loops=x.map(()=>0),I=src.map(v=>v*(1-f));
   let B=x.map(z=>1e19*trGauss(z,.035,.009)),base=B.slice(),standard=B.slice(),trapped=0;
   const history=[],boost=()=>1+trSum(I.map((v,j)=>v*B[j]))/trSum(B),start=boost();
   for(let j=0;j<=400;j++){
     const factor=1+(start-1)*Math.exp(-j*dt/ied);
     history.push({t:j*dt,TED:boost(),IED:factor,loops:trSum(loops),clusters:trSum(clusters),trapped});
     if(j===400)break;
     for(let i=0;i<n;i++){
       const a=clusters[i]*(-Math.expm1(-dt/tau)),b=loops[i]*(-Math.expm1(-dt*emit));
       clusters[i]-=a;loops[i]-=b;
       const loss=carbon*1e-18;
       I[i]=(I[i]+a+b)/(1+dt*(grow+.1+loss));
       loops[i]+=dt*grow*I[i];trapped+=dt*loss*I[i];
     }
     const k=D*1e8/h;
     B=trAdvance(B,h,dt,trGrid(n-1,i=>k*(1+.5*(I[i]+I[i+1]))));
     base=trAdvance(base,h,dt,k);
     standard=trAdvance(standard,h,dt,k*factor);
   }
   const last=history.findLastIndex(q=>q.TED>=1.1);
   const rows=x.map((z,j)=>({x:z,B:B[j],base:base[j],IED:standard[j],I0:src[j],I:I[j],loops:loops[j],clusters:clusters[j]}));
   return {history,rows,trapped,decay:history[last+1]?.t??null,dose:trDose(B,h),reference:trDose(base,h)};
 },
 view(r){return labMetrics({'max D/D₀':Math.max(...r.history.map(q=>q.TED)),'t₁.₁, s':r.decay,'Qᵦ':r.dose,'ΣI(C) / I*':r.trapped})+
   trProfile(r.rows,['B',['base','D₀'],'IED'])+trProfile(r.rows,['I0','I',['loops','L'],['clusters','{311}']],'ΔI/I*')+
   labPlot(r.history,'t',[['TED','TED'],['IED','IED']],'t, s','D/D₀',r.decay)}
};
