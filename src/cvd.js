'use strict';
coatingLab({
 name:'cvd',title:'Химическое осаждение|Chemical deposition|化学气相沉积',
 hint:'Кассета пластин в канале 0,01 м². Q в стандартных см³/мин, δ при 1000. Прекурсор A расходуется на стенке и в газе. ν молей продукта на моль осадка. K ингибирует поверхность. При LPCVD D ограничен длиной свободного пролёта через зазор. Оценка толщины для Si.|Wafer train in a 0.01 m² duct. Q in sccm, δ at 1000. A is consumed at surface and in gas. ν product moles per deposit mole. Inhibition K. LPCVD diffusion capped by free flight across gap. Thickness for Si.|通道截面 0.01 m²。Q 单位 sccm，δ 对应 1000。A 在气相和表面消耗。每摩尔沉积生成 ν 摩尔产物，抑制系数 K。低压扩散受间隙限制。按硅计算厚度。',
 fields:[['mode','Режим|Mode|模式',[['LP','LPCVD'],['AP','APCVD']]],['p','LPCVD, Pa',150,5,10000],['nu','A → Si + νB',[['2','SiH₄ → Si + 2H₂'],['1','A → Si + B'],['0','A → Si']]],['T','T, K',950,450,1500],['Q','Q, sccm',1000,1,1e5],['f','xA',.02,.00001,.2],['delta','δ, mm',4,.1,50],['gap','g, mm',6,1,30],['N','N',30,2,200],['t','t, min',20,.01,600],['k0','k₀, m/s',1e7,10,1e10],['E','E, eV',1.35,.1,3],['gas','kg, s⁻¹',.3,0,100],['K','K, Pa⁻¹',.2,0,100]],
 run({mode,p,nu,T,Q,f,delta,gap,N,t,k0,E,gas,K}){
   labCheck(Number.isInteger(N));
   const pressure=mode==='LP'?p:101325;
   const film=T=>{
     const D=1e-5*(T/300)**1.75*101325/pressure;
     const DK=gap*.001/3*Math.sqrt(8*8.314*T/(Math.PI*.032));
     const h=1/(1/D+(mode==='LP'?1/DK:0))/(delta*.001*Math.sqrt(1000/Q));
     const k=trAt(k0,E,T);
     return {T,k,h,Da:k/h,eff:h*k/(h+k)};
   };
   const {k,h}=film(T),sweep=trGrid(106,i=>film(450+i*10));
   const flow=Q*1e-6/60*T/273.15*101325/pressure,area=.00785,V=.01*gap*.001;
   let A=f*pressure/(8.314*T),B=0,feed=A*flow,solid=0,loss=0;
   const rows=trGrid(N,i=>{
     const ks=k/(1+K*B*8.314*T),eff=h*ks/(h+ks),sink=eff*area+gas*V;
     const reacted=A*flow*(-Math.expm1(-sink/flow)),deposited=reacted*eff*area/sink;
     const bulk=reacted/sink,surface=bulk*h/(h+ks),nm=deposited/area*t*60*.028085/2329*1e9;
     solid+=deposited;loss+=reacted-deposited;
     A=Math.max(0,A-reacted/flow);B+=Number(nu)*deposited/flow;
     return {wafer:i+1,bulk,surface,Da:ks/h,product:B,out:A,nm};
   });
   const thickness=rows.map(q=>q.nm),mean=depMean(thickness);
   return {rows,sweep,pressure,feed,out:A*flow,solid,loss,mean,spread:mean?(Math.max(...thickness)-Math.min(...thickness))/mean:0};
 },
 view(r){return labMetrics({'p, Pa':r.pressure,'Da₁':r.rows[0].Da,'⟨h⟩, nm':r.mean,'Δh/⟨h⟩':r.spread,'Si, mol/s':r.solid,'Gas, mol/s':r.loss})+
   depCurve(r.rows,'wafer',['nm'],'#','nm')+depCurve(r.rows,'wafer',['bulk','surface','product'],'#','mol/m³')+
   depCurve(r.sweep.map(q=>({...q,log:Math.log10(q.Da),zero:0})),'T',[['log','lg Da'],['zero','Da = 1']],'T, K','1',r.input.T)}
});
