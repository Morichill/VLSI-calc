'use strict';
physicsLab({name:'biasModes',title:'Режимы расчёта|Bias modes|偏置模式',
 hint:'Обратное напряжение положительно. Учебный диод с утечкой G, экспоненциальной ветвью пробоя Iᵦ exp((U−Vᵦ)/s) с вычетом тока при нуле и постоянной C. Вблизи пробоя шаг по току. t задаёт длительность каждого фронта развёртки или импульса. Малый сигнал в верхней точке DC.|Positive reverse bias. Teaching diode with leakage G, exponential breakdown Iᵦ exp((U−Vᵦ)/s) minus zero-bias offset and constant C. Current stepping near breakdown. t is each ramp or pulse edge duration. Small signal at peak DC.|反偏为正。教学二极管模型包含漏导 G、指数击穿支路 Iᵦ exp((U−Vᵦ)/s) 并减去零偏值，以及固定电容 C。接近击穿时用电流步进。t 为扫描或脉冲边沿时间。在最高直流偏压处计算小信号。',
 fields:[['V','V, V',6,.1,20],['BV','Vᵦ, V',5,1,20],['s','s, V',.08,.04,.5],['Ib','Iᵦ, µA',100,.01,1e4],['G','G, µS',1,.01,1000],['Rs','Rs, Ω',100,1,1e5],['C','C, pF',100,.01,1e5],['f','f, Hz',1e6,1,1e11],['time','t, µs',10,.001,1e6],['wave','Сигнал|Signal|信号',[['ramp','Развёртка|Ramp|斜坡'],['pulse','Импульс|Pulse|脉冲']]]],
 run({V,BV,s,Ib,G,Rs,C,f,time,wave}){
  const c=C*1e-12,g=G*1e-6,i0=Ib*1e-6*Math.exp(-BV/s);
  const I=u=>g*u+i0*Math.expm1(u/s);
  function voltage(v){return v?phRoot(u=>u+Rs*I(u)-v,0,v):0}
  const top=voltage(V),peak=I(top),dc=[{V:0,U:0,I:0,mode:'V'}];
  for(const sign of [1,-1]){
   const end=sign>0?V:0;
   let step=V/20;
   for(let j=0;j<600;j++){
    const last=dc.at(-1);
    if(last.V===end)break;
    const current=last.U>=BV-s&&peak>0;
    let v,u;
    if(current){
     const dest=sign>0?peak:Math.max(0,I(BV-2*s));
     const target=last.I+sign*Math.max(peak/100,last.I*.08);
     if(sign*(dest-target)<=0){u=sign>0?top:Math.max(0,BV-2*s);v=sign>0?V:u+Rs*I(u)}
     else {u=phRoot(x=>I(x)-target,0,top);v=u+Rs*target}
    }else{
     v=sign>0?Math.min(end,last.V+step):Math.max(end,last.V-step);
     u=voltage(v);
     const change=Math.abs(I(u)-last.I)/Math.max(I(u),last.I,peak*1e-5);
     if(change>.22&&step>V/2000){step/=2;continue}
     if(change<.08)step=Math.min(step*1.6,V/15);
    }
    dc.push({V:v,U:u,I:I(u),mode:current?'I':'V'});
   }
   labCheck(dc.at(-1).V===end,phConvergence);
  }
  const dt=time*1e-6/100,pulse=wave==='pulse';
  let prev=0;
  const rows=trGrid(pulse?401:201,j=>{
   const z=j/100,v=V*(pulse?Math.max(0,Math.min(z,1,3-z)):Math.min(z,2-z));
   const U=j?phRoot(u=>(u-v)/Rs+I(u)+c*(u-prev)/dt,0,V):0;
   const row={t:j*dt*1e6,V:v,U,static:voltage(v),I:(v-U)/Rs,Id:I(U),Ic:c*(U-prev)/dt};
   prev=U;return row;
  });
  const slope=g+i0*Math.exp(top/s)/s,w=2*Math.PI*f,b=w*c;
  const den=(1+Rs*slope)**2+(Rs*b)**2;
  const re=(slope+Rs*(slope*slope+b*b))/den,im=b/den;
  const pos={re,im},neg={re:-re,im:-im};
  return {rows,dc,peak,top,slope,Y:[[pos,neg],[neg,pos]],Ceff:im/w,lag:top-rows[100].U};
 },
 view(r){const y=r.Y[0][0];return labMetrics({'Imax, A':r.peak,'ΔU, V':r.lag,'g, S':r.slope,'Re Y₁₁, S':y.re,'Im Y₁₁, S':y.im,'Y₂₂ = Y₁₁':'Y₁₂ = Y₂₁ = −Y₁₁','C*, F':r.Ceff})+
 depCurve(r.dc,'V',['I'],'V','A')+depCurve(r.rows,'t',['V','U','static'],'µs','V')+depCurve(r.rows,'t',['I','Id','Ic'],'µs','A')}
});
