'use strict';
deviceLab({name:'pinStorage',title:'PIN-диод|PIN diode|PIN 二极管',
 hint:'p⁺/n⁻/n⁺, равномерная плазма. Прямоугольный ток IF в течение ton, затем линейная коммутация. Отсчёт времени от нуля тока. После пика извлечение с постоянной τe и рекомбинация с τ. trr и Q25 до 25 % пика, Qrr включает весь хвост. Потери при нарастании обратного напряжения за характерное время tv.|Uniform plasma in p⁺/n⁻/n⁺. Drive IF for ton, then ramp down. Time zero at current crossing. Extraction time τe and recombination lifetime τ after peak. trr and Q25 end at 25% peak, Qrr includes the full tail. Reverse voltage rises with time constant tv.|p⁺/n⁻/n⁺ 均匀等离子体。正向电流 IF 持续 ton 后线性下降。电流过零为时间原点。峰值后抽取时间 τe，复合寿命 τ。trr 和 Q25 取至峰值的 25%，Qrr 包括完整尾部。反压上升时间常数 tv。',
 fields:[['W','W, µm',60,1,1000],['N','ND, cm⁻³',1e14,1e11,1e17],['A','S, mm²',2,.001,1000],['eta','η',.92,.01,1],['tau','τ, µs',1,.001,100],['te','τe, µs',.15,.001,100],['ton','ton, µs',3,.001,1000],['IF','IF, A',2,.001,1e3],['k','−dI/dt, A/µs',20,.01,1e4],['V','VR, V',100,0,3000],['tv','tv, µs',.05,.0001,100]],
 run({W,N,A,eta,tau,te,ton,IF,k,V,tv}){
  // Times in µs, charge in µC. dQ/dt = η I+ + I− − Q/τ before the peak.
  const w=W*1e-4,area=A*.01,eps=11.7*phEps;
  const Vpt=Math.max(0,phQ*N*w*w/(2*eps)-.7),fill=t=>-Math.expm1(-t/tau);
  const Qf=eta*IF*tau*fill(ton),tf=IF/k;
  const ramp=t=>t/tau<.001?t*t/(2*tau)*(1-t/(3*tau)+t*t/(12*tau*tau)):t-tau*fill(t);
  const Q0=Qf*Math.exp(-tf/tau)+eta*k*tau*tau*(fill(tf)-tf/tau*Math.exp(-tf/tau));
  const reverse=t=>Q0*Math.exp(-t/tau)-k*tau*ramp(t);
  const tp=phRoot(t=>k*t*te-reverse(t),0,Q0/(k*te)),peak=k*tp,tail=te*tau/(te+tau);
  const trr=tp+tail*Math.log(4),Qrr=peak*(tp/2+tail),Q25=peak*(tp/2+.75*tail);
  const E=V*peak*tail*tail/(tail+tv);
  function sample(t,I,Q,U){
   const delta=Q*1e-6/(phQ*area*w),sigma=phQ*(1350*N+1830*delta);
   return {t,I,Q,delta,sigma,R:w/(area*sigma),U,P:U*I};
  }
  const rows=trGrid(51,i=>sample(-tf-ton*(1-i/50),IF,eta*IF*tau*fill(ton*i/50),0));
  for(let i=1;i<=50;i++){
   const z=tf*i/50;
   rows.push(sample(z-tf,IF*(1-i/50),Qf*Math.exp(-z/tau)+eta*tau*(IF*fill(z)-k*ramp(z)),0));
  }
  for(let i=1;i<=100;i++){const t=tp*i/100;rows.push(sample(t,-k*t,reverse(t),0))}
  for(let i=1;i<=200;i++){
   const z=tail*i/20,I=-peak*Math.exp(-z/tail);
   rows.push(sample(tp+z,I,-I*te,V*Math.expm1(-z/tv)));
  }
  return {rows,Q0,Qf,Vpt,punch:V>=Vpt,trr,tp,peak,tail,Qrr,Q25,E};
 },
 view(r){return labMetrics({'Vpt, V':r.Vpt,[labText('Смыкание|Punch-through|穿通')]:r.punch?'✓':'—','QF, µC':r.Qf,'Q₀, µC':r.Q0,'IRRM, A':r.peak,'Qrr, µC':r.Qrr,'Q25, µC':r.Q25,'trr, µs':r.trr,'E, µJ':r.E})+
 dvSection([['p⁺',1,'#efa7a5'],['n⁻',r.input.W,'#a8def4'],['n⁺',1,'#72b9ee']])+
 depCurve(r.rows,'t',['Q'],'µs','µC',0)+depCurve(r.rows,'t',['R'],'µs','Ω')+depCurve(r.rows.slice(100),'t',['I'],'µs','A',r.trr)+depCurve(r.rows.slice(100),'t',['P'],'µs','W')}
});
