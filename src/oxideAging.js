'use strict';
nanoLab({name:'oxideAging',title:'BTI и TDDB|BTI and TDDB|BTI 与 TDDB',
 hint:'Цикл по строкам — длительность (с), поле (МВ/см), ноль для измерения и восстановления. Ловушки — τc при Eref, τe при нуле (с), вес. Положительный сдвиг для захвата электронов. Времена пробоя при Eref и площади A₀ без цензурирования. Модель E, независимые дефекты, интервал 95 % по повторным выборкам при фиксированной γ.|Cycle rows give duration (s), field (MV/cm), zero for read and recovery. Traps give τc at Eref, τe at zero (s), weight. Electron capture increases threshold. Uncensored breakdown times at Eref and A₀. E model, independent defects, 95% resampling interval at fixed γ.|每行输入持续时间 (s) 和电场 (MV/cm)，零场为测量恢复。陷阱给出 Eref 下 τc、零场 τe (s) 和权重。电子俘获使阈值升高。输入 Eref 和 A₀ 下完整击穿时间。采用 E 模型与独立缺陷，固定 γ 自助法估计 95% 区间。',
 fields:[['cycles','N',4,1,100],['tox','tox, nm',5,.5,100],['Nt','Nt, cm⁻²',1e12,1e9,1e15],['A0','A₀, µm²',100,1,1e8],['A','A, µm²',200,1,1e8],['Eref','Eref, MV/cm',7,.1,15],['Euse','Euse, MV/cm',3,.01,15],['gamma','γ, cm/MV',2,.01,5],['quantile','F, %',1,.001,99],['sequence','s, MV/cm','10 7\n5 0'],['traps','τc, τe, w','0.1 0.2 1\n5 20 2\n40 500 1'],['data','tBD, s','120\n210\n325\n420\n510\n610\n740\n900\n1130\n1560']],file:'data',
 run({cycles,tox,Nt,A0,A,Eref,Euse,gamma,quantile,sequence,traps,data}){
  const schedule=labNumericLines(sequence,2),bins=labNumericLines(traps,3),times=labNumericLines(data,1).flat();
  labCheck(Number.isInteger(cycles)&&schedule.length&&schedule.length*cycles<=500&&schedule.every(([t,e])=>t>0&&e>=0&&e<=15));
  labCheck(bins.length&&bins.length<=20&&bins.every(row=>row.every(x=>x>0)));
  labCheck(times.length>=5&&times.length<=500&&times.every(x=>x>0)&&new Set(times).size>=3);
  const acceleration=e=>Math.exp(gamma*(e-Eref));
  function fit(values){
   const points=values.slice().sort((a,b)=>a-b).map((t,i)=>[Math.log(t),Math.log(-Math.log1p(-(i+.7)/(values.length+.4)))]);
   const {slope:beta,intercept}=dvFit(points),eta=Math.exp(-intercept/beta);
   const life=eta*(-Math.log1p(-quantile/100)*A0/A)**(1/beta)/acceleration(Euse);
   return {beta,eta,life,points};
  }
  const {beta,eta,life,points}=fit(times);
  const weibull=points.map(([x,y])=>({x,y,line:beta*(x-Math.log(eta))}));
  let seed=137;
  const estimates=[];
  for(let i=0;i<320;i++){
   const sample=times.map(()=>times[Math.floor(times.length*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296))]);
   if(new Set(sample).size>1)estimates.push(fit(sample).life);
  }
  estimates.sort((a,b)=>a-b);
  const range=[.025,.975].map(p=>estimates[Math.floor(p*estimates.length)]);
  const Cox=phEps*3.9/(tox*1e-7),sum=trSum(bins.map(v=>v[2])),f=bins.map(()=>0);
  const rows=[{t:0,E:0,dV:0,D:0,P:0}],readings=[];
  let t=0,D=0,peak=0;
  for(let i=0;i<cycles;i++)for(const [duration,E] of schedule){
   const dt=duration/20;
   for(let j=0;j<20;j++){
    bins.forEach(([tc,te],k)=>{
     const capture=E?acceleration(E)/tc:0,rate=capture+1/te;
     f[k]+=(capture/rate-f[k])*(-Math.expm1(-rate*dt));
    });
    const dV=phQ*Nt/Cox*trSum(bins.map((v,k)=>v[2]*f[k]))/sum;
    t+=dt;if(E)D+=dt*acceleration(E)/eta;
    peak=Math.max(peak,dV);
    rows.push({t,E,dV,D,P:-Math.expm1(-A/A0*D**beta)});
   }
   readings.push({...rows.at(-1),cycle:i+1,occupancy:f.slice()});
  }
  return {rows,readings,weibull,beta,eta,life,range,peak,recovered:peak?(peak-rows.at(-1).dV)/peak:0};
 },
 view(r){const q=r.rows.at(-1);return labMetrics({'ΔVmax, V':r.peak,'ΔV, V':q.dV,[labText('Возврат, %|Recovered, %|恢复率, %')]:r.recovered*100,D:q.D,'P BD':q.P,β:r.beta,'η, s':r.eta,'tF, s':r.life,'95%, s':r.range.map(v=>labNumber(v)).join(' … ')})+
 depCurve(r.rows,'t',['dV'],'s','V')+depCurve(r.rows,'t',['D','P'],'s','1')+depCurve(r.weibull,'x',['y','line'],'ln t','ln(−ln(1−F))')}
});
