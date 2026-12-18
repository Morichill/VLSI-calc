'use strict';
coatingLab({
 name:'pecvd',title:'Плазма PECVD|Plasma PECVD|等离子体沉积',
 hint:'Спектр — пары энергия (эВ) и вес ионов. Потоки Γᵢ и Γᵣ (м⁻²с⁻¹) при 100 Вт. γ — вероятность рекомбинации за контакт со стенкой, N — среднее число контактов. D — доля включения, τ — послесвечение радикалов. Периодический режим, радиальные профили нормированы на радиус пластины.|Spectrum rows are ion energy (eV) and weight. Fluxes Γᵢ and Γᵣ (m⁻²s⁻¹) at 100 W. Wall recombination probability γ over N contacts. Duty fraction D, radical afterglow τ. Periodic solution, normalized wafer radius.|输入离子能量 (eV) 和权重。通量 Γᵢ 与 Γᵣ (m⁻²s⁻¹) 对应 100 W。壁面复合概率 γ，接触次数 N。占空比 D，余辉 τ。周期稳态，半径归一化。',
 fields:[['P','P, W',120,1,2000],['I','Γᵢ',2e18,0,1e22],['R','Γᵣ',2e20,0,1e22],['gamma','γ',.1,0,1],['N','N',3,1,100],['D','D',.6,0,1],['period','t, ms',2,.01,100],['tau','τ, ms',.4,.001,100],['H','H₀',.25,0,.8],['Y','Y₁₀₀',.25,0,5],['fall','ΔΓᵢ',.45,0,1],['data','E · w','5 2\n35 5\n70 2\n120 1']],file:'data',
 run({P,I,R,gamma,N,D,period,tau,H,Y,fall,data}){
   const spec=labNumericLines(data,2),sum=trSum(spec.map(q=>q[1]));
   labCheck(sum>0&&spec.every(([e,w],i)=>w>=0&&e>=0&&e<=2000&&(!i||e>spec[i-1][0])));
   const avg=f=>trSum(spec.map(([e,w])=>w*f(e)))/sum;
   const energy=avg(e=>e),yieldIon=avg(e=>Y*Math.max(e-20,0)/80),act=avg(e=>1-Math.exp(-e/25));
   const on=D*period,off=period-on,peak=Math.expm1(-on/tau)/Math.expm1(-period/tau),min=peak*Math.exp(-off/tau);
   const radical=R*(P/100)**.7*(1-gamma)**N,ion=I*P/100;
   const after=t=>t<on?1+(min-1)*Math.exp(-t/tau):peak*Math.exp(-(t-on)/tau);
   const areaOn=on-tau*(peak-min);
   const rows=trGrid(81,i=>{
     const x=i/80,ri=ion*(1-fall*x*x),rr=radical*(1-.15*x*x);
     const activation=1-Math.exp(-ri*act/2e18),stick=.15+.6*activation;
     const growth=rr*(.15*D+(stick-.15)*areaOn/period),etch=D*ri*yieldIon;
     const dense=growth?1-Math.exp(-D*ri*energy/growth/5):0;
     const hydrogen=growth>etch?H*(1-dense):null,rho=growth>etch?1.8+.5*dense-.6*hydrogen:null;
     const v=(growth-etch)*2e-20;
     return {x,ri,rr,activation,stick,growth,etch,hydrogen,rho,v,cycle:v*period*.001};
   });
   const wave=trGrid(201,i=>{
     const t=period*i/200,active=t<on;
     return {t,radical:radical*after(t),ion:active?ion:0,v:2e-20*(radical*after(t)*(active?rows[0].stick:.15)-(active?ion*yieldIon:0))};
   });
   return {rows,wave,energy,yieldIon,activation:rows[0].activation,ratio:radical?ion/radical:null};
 },
 view(r){const a=r.rows[0];
   return labMetrics({'⟨E⟩, eV':r.energy,'Γᵢ/Γᵣ':r.ratio,'Y':r.yieldIon,'v, nm/s':a.v,'Δh, nm':a.cycle,'H':a.hydrogen,'ρ, g/cm³':a.rho})+
    depCurve(r.wave,'t',['radical','ion'],'t, ms','m⁻²s⁻¹')+depCurve(r.wave,'t',['v'],'t, ms','nm/s')+depCurve(r.rows,'x',['v'],'r/R','nm/s')+
    (r.rows.some(a=>a.rho!=null)?depCurve(r.rows,'x',['rho'],'r/R','g/cm³')+depCurve(r.rows,'x',['hydrogen'],'r/R','H'):labText('Нет роста|No growth|无生长'))}
});
