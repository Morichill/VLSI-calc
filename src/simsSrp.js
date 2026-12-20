'use strict';
researchLab({name:'simsSrp',title:'Профили SIMS и SRP|SIMS and SRP|SIMS 与 SRP',
 hint:'t (s), I, I матрицы, маркер, R (Ω). Пик маркера задаёт начало отсчёта. Калибровка SRP в логарифмах без экстраполяции.|t (s), I, matrix I, marker, R (Ω). Anchor depth to marker peak. Log SRP calibration without extrapolation.|时间、强度、基质信号、标记、R (Ω)。按标记峰对齐。对数校准，不外推。',
 fields:[dvRoute,['slot','Канал ICECREM|ICECREM channel|ICECREM 通道',1,1,6],['rsf','RSF, cm⁻³',1e20,1,1e30],['blank','Фон, cps|Blank, cps|背景, cps',2,0,1e15],
 ['anchor','Маркер, nm|Marker, nm|标记, nm',100,0,1e7],['blur','σ, nm',12,0,1e6],['jump','I₂/I₁ max',1.5,1.01,1e5],
 ['rates','t₀, s → nm/s','0 10\n10 5'],['cal','R, Ω → σ, S/cm','10 100\n100 10\n1000 1\n10000 0.1'],
 ['data','t, I, Iₘ, M, R','0 102 10000 0 50\n5 91 10000 0 60\n10 24 5000 1 130\n15 13 5000 0 270\n20 6 5000 0 650']],file:'data',
 run({source,slot,rsf,blank,anchor,blur,jump,rates,cal,data}){
  const layer=labNumericLines(rates,2),curve=labNumericLines(cal,2),obs=labNumericLines(data,5);
  for(const a of [layer,curve,obs])labCheck(a.length&&a.every(([x,y],i)=>x>=0&&y>=0&&(!i||x>a[i-1][0])));
  labCheck(layer[0][0]===0&&layer.every(v=>v[1]>0)&&curve.length>=2&&curve.every(v=>v.every(x=>x>0))&&obs.length>1);
  const depth=t=>trSum(layer.map(([t0,v],i)=>Math.max(0,Math.min(t,layer[i+1]?.[0]??t)-t0)*v));
  const peak=obs.reduce((a,b)=>b[3]>a[3]?b:a);
  labCheck(peak[3]>0);
  const offset=anchor-depth(peak[0]),logCal=curve.map(v=>v.map(Math.log));
  let symbol='Demo',grid;
  if(source==='route'){
   const s=selected().at(-1),c=s?.curves[slot-1];labCheck(c,dvMissing);symbol=c.symbol;
   grid=dvProfile().rows.map(({x,sigma},i)=>[1000*x,Math.abs(c.y[i+s.no]),sigma]);
  }else grid=trGrid(501,i=>[i,1e18*Math.exp(-((i/95)**2)),20*Math.exp(-((i/80)**2))+.1]);
  const rows=obs.map(([t,I,Im,M,R],i)=>{
   const x=offset+depth(t),prev=i?obs[i-1][2]:Im;
   labCheck(Im>0&&R>=curve[0][0]&&R<=curve.at(-1)[0]&&M>=0);
   const SIMS=rsf*Math.max(I-blank,0)/Im,SRP=Math.exp(trInterpolate(logCal,Math.log(R),1));
   const inside=x>=grid[0][0]&&x<=grid.at(-1)[0];
   // Accumulate both channels in grid order without retaining per-sample weights.
   let w=0,charge=0,conductance=0;
   if(inside&&blur)for(const [z,c,s] of grid){
    const weight=Math.exp(-.5*((z-x)/blur)**2);
    w+=weight;charge+=weight*c;conductance+=weight*s;
   }
   const chemical=!inside?null:w?charge/w:trInterpolate(grid,x,1);
   const sigma=!inside?null:w?conductance/w:trInterpolate(grid,x,2);
   return {t,x,SIMS,chemical,SRP,sigma,dC:chemical==null?null:SIMS-chemical,dSigma:sigma==null?null:SRP-sigma,
    matrix:Math.max(Im/prev,prev/Im)>=jump,belowBlank:I<blank};
  });
  return {symbol,offset,rows};
 },
 view:r=>labMetrics({Δx_nm:r.offset,channel:r.symbol,'ΔIₘ':r.rows.filter(v=>v.matrix).length})+
  depCurve(r.rows,'x',['SIMS','chemical'],'nm','cm⁻³')+depCurve(r.rows,'x',['SRP','sigma'],'nm','S/cm')+rsTable(r.rows)
});
