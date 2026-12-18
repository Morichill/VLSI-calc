'use strict';
const massoudSheet={
 name:'massoud',transport:true,title:'Тонкий оксид|Thin oxide|薄氧化层',
 hint:'O₂, 1 бар. Дополнительная скорость C₁exp(−x/L₁)+C₂exp(−x/L₂). Ввод t (мин), x (нм) подбирает C₁,C₂ при фиксированных длинах. Поправки примеси и HCl эмпирические, введите свой множитель HCl. Отдельный график — две исходные модели ICECREM на 10 мин.|O₂, 1 bar. Excess rate C₁exp(−x/L₁)+C₂exp(−x/L₂). Supply t (min), x (nm) to fit C₁,C₂ at fixed lengths. Empirical doping and user HCl multiplier. Separate plot shows both original ICECREM models over 10 min.|氧气 1 bar。附加速率 C₁exp(−x/L₁)+C₂exp(−x/L₂)。输入时间 (min)、厚度 (nm) 拟合两个系数。掺杂与 HCl 为经验修正。另图显示 ICECREM 原始模型 10 分钟结果。',
 fields:[trOxPlane,['T','T, °C',[['1000','1000'],['900','900'],['1100','1100']]],['x0','x₀, nm',2.273,0,100],['unc','±x₀, nm',.25,0,20],['t','t, min',10,.05,500],
 ['A','C₁, nm/min',2,0,100],['B','C₂, nm/min',.45,0,100],['a','L₁, nm',3,.2,100],['b','L₂, nm',15,.2,100],
 ['N','Cₛ, cm⁻³',1e16,0,1e22],['beta','β / 10¹⁹',.01,0,1],['H','k (HCl)',1,.1,5],['data','t (min), x (nm)','']],file:'data',
 run({plane,T,x0,unc,t,A,B,a,b,N,beta,H,data}){
   labCheck(a<b);
   const dg=trOxParams('Dry',plane,+T,1),factor=H*(1+beta*N/1e19);
   const base=x=>dg.B/(dg.A+2*x),samples=labNumericLines(data,2);
   labCheck(!samples.length||samples.length>=3&&samples.length<=100&&samples.every(([s,v],i)=>s>=0&&s<=500&&v>=0&&(!i||s>samples[i-1][0])));
   const rate=(x,u,v)=>factor*(base(x)+u*Math.exp(-x/a)+v*Math.exp(-x/b));
   function series(u,v,start,times){
     const speed=x=>rate(x,u,v);let x=start,clock=0;
     return times.map(end=>{
       while(clock<end){
         const bound=x<20*b?.15*(a+x)/speed(x):.05*(dg.A+2*x)/speed(x);
         const step=Math.min(bound,end-clock);
         x=trRK4(x,step,speed);clock+=step;
       }
       return x;
     });
   }
   let rmse=null;
   if(samples.length){
     const times=samples.map(q=>q[0]);
     // Damped Gauss–Newton with a projected line search for correlated amplitudes.
     const residual=(u,v)=>series(u,v,x0,times).map((x,j)=>x-samples[j][1]);
     const dot=(x,y)=>trSum(x.map((v,i)=>v*y[i]));
     let r=residual(A,B),ss=dot(r,r);
     for(let iter=0;iter<40;iter++){
       const h=1e-4;
       const p=residual(A+h,B).map((v,i)=>(v-r[i])/h);
       const q=residual(A,B+h).map((v,i)=>(v-r[i])/h);
       const pp=dot(p,p)+1e-10,qq=dot(q,q)+1e-10,pq=dot(p,q),pr=dot(p,r),qr=dot(q,r);
       const d=pp*qq-pq*pq;
       if(d<=0)break;
       const du=(pq*qr-qq*pr)/d,dv=(pq*pr-pp*qr)/d;
       const clamp=x=>Math.min(100,Math.max(0,x));
       let ok=false;
       for(let f=1;f>1e-6;f/=2){
         const u=clamp(A+f*du),v=clamp(B+f*dv),next=residual(u,v),ns=dot(next,next);
         if(ns<ss){A=u;B=v;r=next;ss=ns;ok=true;break}
       }
       if(!ok||ss<1e-14)break;
     }
     rmse=Math.sqrt(ss/samples.length);
   }
   const times=trGrid(251,i=>i*t/250),mid=series(A,B,x0,times),lo=series(A,B,Math.max(0,x0-unc),times),hi=series(A,B,x0+unc,times);
   const rows=mid.map((x,i)=>({t:times[i],x,lo:lo[i],hi:hi[i],rate:rate(x,A,B),extra:1-factor*base(x)/rate(x,A,B)}));
   const refs=[1,2].map(mode=>trOxRef('Dry',plane,+T,mode).steps);
   const legacy=trGrid(101,i=>({t:i/10,DG:trInterpolate(refs[0],i/10,1),power:trInterpolate(refs[1],i/10,1)}));
   const outside=!samples.length||samples[0][0]>0||t>samples.at(-1)[0];
   return {rows,legacy,A,B,rmse,outside};
 },
 view(r){
   return (r.outside?'<small>'+labText('Есть точки вне калибровки или данные отсутствуют.|Outside calibration or no measured data.|超出标定范围或无数据。')+'</small>':'')+
    labMetrics({'C₁':r.A,'C₂':r.B,'v₀, nm/min':r.rows[0].rate,'RMSE, nm':r.rmse,'x, nm':r.rows.at(-1).x,'Δv / v, %':100*r.rows.at(-1).extra})+
    labPlot(r.rows,'t',[['lo','−σ'],['hi','+σ'],['x','Massoud']],'t, min','nm')+
    labPlot(r.legacy,'t',[['DG','Deal–Grove'],['power','XMODEL · power']],'t, min','ICECREM · nm');
 }
};
