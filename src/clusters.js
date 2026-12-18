'use strict';
const trSpecies=[['B','B'],['As','As'],['P','P']];
const clustersSheet={
 name:'clusters',transport:true,title:'Кластеры|Clusters|团簇',
 hint:'Число атомов примеси во всех формах. B связывается с I, As с V, P образует димеры с последующим захватом. Заряд влияет на распад. Учебная кинетика, не калибрована по CLDEN. S₀ и Eₛ задают растворимость.|Dopant atom counts in all forms. B binds I, As binds V, P forms dimers before capture. Charge affects breakup. Teaching kinetics, uncalibrated against CLDEN. S₀ and Eₛ set solubility.|按杂质原子计数。B 结合 I，As 结合 V，P 先形成二聚体。电荷影响分解。教学模型，未经 CLDEN 校准。S₀ 与 Eₛ 决定溶解度。',
 fields:[['ion','Ion',trSpecies],['T','T, K',1200,600,1700],['t','t, s',60,.1,1e4],['peak','C₀, cm⁻³',5e20,1e14,1e23],['S','S₀, cm⁻³',1e23,1e16,1e28],
 ['Es','Eₛ, eV',.8,0,3],['n','n',2,1,6],['I','I/I*',3,0,100],['V','V/V*',2,0,100],['Ed','Eᵈ, eV',1.5,.2,4],['q','q',-1,-3,3],['Ef','Eꜰ, eV',.05,-.4,.4]],
 run({ion,T,t,peak,S,Es,n,I,V,Ed,q,Ef}){
   labCheck(Number.isInteger(n)&&Number.isInteger(q));
   const sat=trAt(S,Es,T),off=trAt(1e5,Ed-q*Ef,T),dt=t/240;
   const rows=trSpace(120).map(x=>{
     const C=peak*trGauss(x,.25,.1);
     let free=C,pair=0,cluster=0;
     for(let j=0;j<240;j++){
       const release=cluster*(-Math.expm1(-dt*off));
       cluster-=release;free+=release;
       const a=ion==='B'?I:ion==='As'?V:free/sat;
       const bind=(free+pair)*(.2*a/(.2*a+.3));
       pair+=(bind-pair)*(-Math.expm1(-dt*(.2*a+.3)));
       free=C-pair-cluster;
       const drive=Math.max(0,(free+pair-sat)/sat);
       const capture=pair*(-Math.expm1(-dt*.1*drive**n));
       pair-=capture;cluster+=capture;
     }
     return {x,C,free,pair,cluster,supersat:free/sat,inactive:pair+cluster,charge:q*cluster/n};
   });
   const old={B:[9.4e25,1.4,6],As:[1.22e24,.8293,2],P:[0,0,0]}[ion];
   return {rows,sat,off,old,mechanism:{B:'B–I',As:'As–V',P:'P₂'}[ion],inactive:trDose(rows.map(r=>r.inactive),1/120)};
 },
 view(r){
   return labMetrics({'Ion':r.mechanism,'S, cm⁻³':r.sat,'k⁻, s⁻¹':r.off,'Qᵢₙ, cm⁻²':r.inactive})+
    '<small>'+labText('ICECREM 4.3 · исходные CLDEN / CLEA / CLEXP. Нулевой набор P не задаёт модель. Коэффициенты не описывают кинетику комплексов.|ICECREM 4.3 · default CLDEN / CLEA / CLEXP. Zero P entries provide no model. Coefficients do not describe complex kinetics.|ICECREM 4.3 默认 CLDEN / CLEA / CLEXP。P 的零参数不提供模型。该组参数不描述团簇动力学。')+' '+r.old.map(v=>labNumber(v)).join(' / ')+'</small>'+
   trProfile(r.rows,['C',['free','Cₛ'],['pair',r.mechanism],['cluster','Cₙ']])+trProfile(r.rows,[['supersat','Cₛ / S']],'Cₛ / S');
 }
};
