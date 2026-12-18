'use strict';
const fastPathsSheet={
 name:'fastPaths',transport:true,title:'Быстрые пути|Fast paths|快扩散通道',
 hint:'Cu в барьере с постоянной концентрацией у входа. Обмен между зерном и границами консервативен, трубки дислокаций параллельны. Прорыв по доле Cu в последней ячейке. Отдельная задача H с необратимым заполнением дефектов.|Cu barrier at constant inlet concentration. Conservative grain-boundary exchange, parallel dislocation pipes. Breakthrough by Cu fraction at final cell. Separate H transport with irreversible passivation.|恒定入口浓度的 Cu 阻挡层。晶界交换守恒，位错管并联。以末单元铜比例判断穿透。另算氢迁移和不可逆钝化。',
 fields:[['mode','Si',[['poly','poly-Si'],['mono','c-Si']]],['grain','d, nm',60,5,10000],['D','D, cm²/s',1e-15,1e-20,1e-9],['gb','D (GB), cm²/s',3e-12,1e-20,1e-8],
 ['rate','k (GB), s⁻¹',.2,0,100],['pipe','D (pipe), cm²/s',2e-11,1e-20,1e-8],['rho','ρ, cm⁻²',1e9,0,1e12],
 ['L','L, nm',60,5,500],['crit','C / C₀',.001,1e-8,.9],['trap','k (ppt), s⁻¹',.01,0,10],['H','Dₕ, cm²/s',1e-12,1e-20,1e-7],['pass','kₕ, s⁻¹',.1,0,100],['t','t, s',600,1,1e5]],
 run({mode,grain,D,gb,rate,pipe,rho,L,crit,trap,H,pass,t}){
   const w=mode==='mono'?0:1/grain,f=Math.PI*1e-14*rho,g=1-w-f;
   const n=80,h=L*.001/n,dt=t/600,empty=()=>Array(n).fill(0);
   const step=(c,d)=>trAdvance(c,h,dt,d*1e8/h,d*1e8/h,[2*d*1e8/h,2*d*1e8/h]);
   let A=empty(),B=empty(),P=empty(),U=empty(),breakTime=null;
   const sites=empty(),captured=empty(),history=[];
   for(let j=1;j<=600;j++){
     A=step(A,D);B=step(B,gb);P=step(P,pipe);U=step(U,H);
     for(let i=0;i<n;i++){
       const transfer=(B[i]-A[i])*(-Math.expm1(-rate*dt))/(w+g);
       A[i]+=w*transfer;B[i]-=g*transfer;
       const lost=A[i]*(-Math.expm1(-dt*trap));
       A[i]-=lost;captured[i]+=g*lost;
       const bind=Math.min(U[i],(1-sites[i])*(-Math.expm1(-U[i]*pass*dt)));
       U[i]-=bind;sites[i]+=bind;
     }
     const out=g*A.at(-1)+w*B.at(-1)+f*P.at(-1);
     if(breakTime===null&&out>=crit)breakTime=dt*j;
     history.push({t:j*dt,out,crit});
   }
   const rows=trGrid(n,i=>({x:(i+.5)*h,Cu:g*A[i]+w*B[i]+f*P[i],grain:g*A[i],gb:w*B[i],pipe:f*P[i],ppt:captured[i],H:U[i],pass:sites[i]}));
   const get=trSum(captured);
   return {rows,history,breakTime,w,f,Deff:g*D+w*gb+f*pipe,efficiency:get/(get+trSum(rows.map(q=>q.Cu)))};
 },
 view(r){
   return labMetrics({'Dₑ, cm²/s':r.Deff,'f (GB)':r.w,'f (pipe)':r.f,'t*, s':r.breakTime,'η (ppt)':r.efficiency})+
     trProfile(r.rows,['Cu',['grain','Si'],['gb','GB'],['pipe','ρ'],['ppt','ppt']],'C / C₀')+labPlot(r.history,'t',[['out','Cu(L)'],['crit','C*']],'t, s','C / C₀',r.breakTime)+
     trProfile(r.rows,['H',['pass','H–D']],'θ');
 }
};
