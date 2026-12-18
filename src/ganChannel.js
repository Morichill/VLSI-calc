'use strict';
deviceLab({name:'ganChannel',title:'AlGaN/GaN HEMT|AlGaN/GaN HEMT|AlGaN/GaN HEMT',
 hint:'Ga-полярная структура. Оценка поляризации σ=0,085x Кл/м². Первое состояние треугольной ямы и энергия Ферми 2DEG учитываются самосогласованно. Пластина FP снижает среднее поле стока в модели заполнения ловушек. Импульс после стресса Voff, время эмиссии τ. DC после полного освобождения ловушек.|Ga face, polarization estimate σ=0.085x C/m². Self-consistent triangular well ground state and 2DEG Fermi energy. Field plate FP reduces mean drain field in the trap model. Pulse after Voff stress with emission time τ. DC assumes relaxed traps.|Ga 极性，极化近似 σ=0.085x C/m²。三角势阱基态和二维电子气费米能自洽求解。场板 FP 在陷阱模型中降低漏端平均场。Voff 应力后脉冲，发射时间 τ。直流假定陷阱完全释放。',
 fields:[['x','Al, x',.26,.02,.5],['tb','AlGaN, nm',20,2,100],['sp','sp, nm',1,0,10],['gate','Затвор|Gate|栅极',[['S','Schottky'],['M','MIS']]],['ox','Al₂O₃, nm',8,1,50],['recess','Δt, nm',2,0,100],['phi','ΦB, eV',1.2,.1,3],['Vg','Vg, V',0,-8,5],['L','Lg, µm',1,.05,20],['Ld','Lgd, µm',4,.1,50],['FP','FP, µm',1,0,50],['W','W, µm',100,1,5000],['mu','µ, cm²/Vs',1500,10,3000],['off','Voff, V',200,0,2000],['Nt','Nt, cm⁻²',2e12,0,1e14],['tau','τ, µs',5,.01,1e4],['pulse','t, µs',.5,0,1e4]],
 run({x,tb,sp,gate,ox,recess,phi,Vg,L,Ld,FP,W,mu,off,Nt,tau,pulse}){
  labCheck(recess<tb&&FP<Ld,'Нужны Δt < t и FP < Lgd.|Require Δt < t and FP < Lgd.|要求 Δt < t 且 FP < Lgd。');
  const t=tb-recess,ins=gate==='M'?ox:0,EgOffset=.7*(2.8*x-x*(1-x));
  const capacitance=phEps*1e7/(t/(9.5-x)+sp/8.5+ins/9);
  const polarization=.085*x*1e-4/phQ,eps=phEps*9.5,kinetic=3.809982e-16/.22; // ħ²/(2m*) in eV cm²
  const field=n=>n*phQ/eps,ground=n=>2.338107*(kinetic*field(n)**2)**(1/3);
  function gas(v){
   const budget=polarization+capacitance*(v-phi+EgOffset)/phQ;
   return budget<=0?0:phRoot(n=>n+capacitance*(ground(n)+2*Math.PI*kinetic*n)/phQ-budget,0,budget);
  }
  const ns=gas(Vg),F=field(ns),E0=ground(ns);
  const effective=off*1e4/(Ld+FP),trapped=Nt*(-Math.expm1(-effective/5e5))*Math.exp(-pulse/tau);
  const delayed=Math.max(0,ns-trapped);
  const resistance=n=>n?L/(W*phQ*mu*n):null;
  const I=(v,n)=>phQ*n*W*1e-4*mu*v/(L*1e-4+mu*v/1.8e7);
  const rows=trGrid(121,i=>{const Vd=10*i/120;return {Vd,DC:I(Vd,ns),pulse:I(Vd,delayed)}});
  const well=trGrid(141,i=>{const z=-t+(t+12)*i/140;return {z,Ec:z<0?EgOffset+(-z)*(phi-EgOffset-Vg)/t:F*z*1e-7,E0}});
  const transfer=trGrid(101,i=>({Vg:i*.13-8,ns:gas(i*.13-8)}));
  return {rows,well,transfer,ns,delayed,polarization,F,E0,EgOffset,capacitance,effective,trapped,Rdc:resistance(ns),Rdyn:resistance(delayed),t,ins};
 },
 view(r){
  const a=r.input,w=380*a.FP/a.Ld;
  return labMetrics({'ns, cm⁻²':r.ns,'ns(t)':r.delayed,'F, V/cm':r.F,'E₀, eV':r.E0,'Rdc, Ω':r.Rdc,'Rdyn, Ω':r.Rdyn,'Eoff, V/cm':r.effective,'t, nm':r.t})+
   dvSvg(dvBox(25,115,670,47,'#9ed6ff')+dvLabel(360,145,'GaN')+dvBox(25,80,670,35,'#dac2ed')+dvLabel(515,103,'AlGaN')+
    dvBox(25,42,65,38,'#879eae')+dvLabel(57,66,'S')+dvBox(630,42,65,38,'#879eae')+dvLabel(662,66,'D')+
    dvBox(155,80,95,30*a.recess/a.tb,'#f6faff')+dvBox(155,41,95,39+30*a.recess/a.tb,'#91c4ba')+
    (r.ins?dvBox(155,73+30*a.recess/a.tb,95,7,'#d8b46d'):'')+dvLabel(202,64,a.gate==='M'?'MIS':'G')+
    dvBox(155,30,95+w,11,'#577f87')+(w?dvLabel(250+w/2,22,'FP'):'')+dvBox(90,112,540,3,'#187997'))+
   depCurve(r.well,'z',['Ec','E0'],'nm','eV',0)+depCurve(r.transfer,'Vg',['ns'],'Vg, V','cm⁻²',a.Vg)+depCurve(r.rows,'Vd',['DC','pulse'],'Vd, V','A');
 }
});
