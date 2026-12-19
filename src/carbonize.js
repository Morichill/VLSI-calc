'use strict';
growthLab({
 name:'carbonize',title:'Карбидизация Si → 3C-SiC|Si carbonization → 3C-SiC|硅碳化 → 3C-SiC',
 hint:'Первая стадия расходует Si подложки. F — доступный поток атомов C после разложения, D₀ — доза смыкания островков при покрытии 63 %. v и B задают линейную и диффузионную кинетику при 1350 K. Затем можно подать Si и C из газа. Сплошной второй слой допускается при покрытии от 99 %. Поры и дефекты решётки не рассчитываются.|Stage one consumes substrate Si. F is available atomic C after cracking. D₀ gives 63% island coverage. Linear v and parabolic B at 1350 K. Optional gas-fed Si and C overgrowth requires 99% coverage. No void or lattice-defect prediction.|第一阶段消耗衬底硅。F 为裂解后有效碳原子通量，D₀ 为覆盖率达到63%时的剂量。v、B 为1350 K线性与抛物线参数。覆盖率达99%后可用气相硅碳继续生长。未预测孔洞与晶格缺陷。',
 fields:[['T','T, K',1350,700,1650],growthTime,['flux','F C, cm⁻²s⁻¹',2e15,0,1e19],['stick','s C',.6,0,1],
 ['dose','D₀, cm⁻²',4e16,1e12,1e20],['m','m',2,.5,5],['v','v, nm/s',.18,.00001,100],['B','B, nm²/s',.65,.00001,1000],
 ['Ev','E v, eV',1.2,0,4],['Eb','E B, eV',2.1,0,5],['available','Si, nm',500000,.01,1e7],
 ['over','CVD, s',0,0,86400],['fSi','CVD Si, cm⁻²s⁻¹',2e15,0,1e19],['fC','CVD C, cm⁻²s⁻¹',2.5e15,0,1e19]],
 run({T,t,flux,stick,dose,m,v,B,Ev,Eb,available,over,fSi,fC}){
  const pairs=3.21*depNA/40.0965,ratio=pairs/growthSi;
  const speed=growthRate(v,Ev,T,1350),diff=growthRate(B,Eb,T,1350);
  const incoming=flux*stick,limit=incoming/pairs*1e7;
  const fraction=time=>-Math.expm1(-((time*incoming/dose)**m));
  const rows=[{t:0,coverage:0,seed:0,over:0,h:0,Si:0,top:0,rate:0}];
  let seed=0;
  const dt=t/240;
  for(let i=1;i<=240;i++){
   const time=i*dt,eff=dt*fraction(time-dt/2);
   // Integrate (1/v + 1/v_supply + 2h/B) dh = coverage dt.
   const a=limit?1/limit+1/speed+2*seed/diff:0;
   const dh=a?2*eff/(a+Math.sqrt(a*a+4*eff/diff)):0;
   seed+=dh;
   labCheck(seed*ratio<=available,'Исчерпан слой Si|Si layer exhausted|硅层已耗尽');
   rows.push({t:time,coverage:fraction(time),seed,over:0,h:seed,Si:seed*ratio,top:seed*(1-ratio),rate:dh/dt});
  }
  const coverage=fraction(t),consumed=seed*ratio;
  const layers=[{name:'3C-SiC',h:seed}];
  if(over){
   labCheck(coverage>=.99,'Покрытие SiC ниже 99 %|SiC coverage below 99%|SiC 覆盖率低于 99%');
   const rate=Math.min(fSi,fC)/pairs*1e7;
   for(let i=1;i<=60;i++){
    const time=i/60*over,h=seed+rate*time;
    rows.push({t:t+time,coverage,seed,over:rate*time,h,Si:consumed,top:h-consumed,rate});
   }
   layers.push({name:'3C-SiC CVD',h:rate*over});
  }
  return {rows,layers,seed,consumed,coverage,ratio,limit,speed,diff,usedC:seed*pairs*1e-7,
   remaining:available-consumed,gasPairs:over*Math.min(fSi,fC),z:rows.at(-1).h};
 },
 view:r=>labMetrics({'3C-SiC, nm':r.z,'Si → SiC, nm':r.consumed,'Si, nm':r.remaining,'θ, %':100*r.coverage,'C, cm⁻²':r.usedC,
  'v C, nm/s':r.limit,'B, nm²/s':r.diff,'CVD, cm⁻²':r.gasPairs})+
  depCurve(r.rows,'t',[['seed','3C-SiC'],['over','CVD'],['Si','ΔSi'],['top','Δz']],'t, s','nm',r.input.t)+
  depCurve(r.rows,'t',[['coverage','θ']],'t, s','1')+depCurve(r.rows,'t',['rate'],'t, s','nm/s')
});
