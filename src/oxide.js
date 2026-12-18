'use strict';
const oxideSheet={
 name:'oxide',title:'Оксиды|Oxides|氧化物',
 hint:'Модель M₁₋ₐDₐO₂₋δ. Электроны и дырки локализованы на M³⁺ и M⁵⁺. Энергии ΔG задаются для выбранной T. Оранжевая линия отмечает выбранное давление относительно 1 бар. Наклоны даны в этой точке.|Model M₁₋ₐDₐO₂₋δ. Electrons and holes localized on M³⁺ and M⁵⁺. Enter ΔG at the chosen T. Orange marks pressure relative to 1 bar. Slopes are local.|模型 M₁₋ₐDₐO₂₋δ。电子和空穴局域在 M³⁺、M⁵⁺，输入选定温度的 ΔG。橙线表示相对 1 bar 的压力，给出局部斜率。',
 fields:[['T','T, K',1000,200,3000],['A','a (D)',.001,0,.5],['z','z (D)',[['3','D³⁺'],['2','D²⁺'],['5','D⁵⁺'],['4','D⁴⁺']]],
 ['G','ΔGᵣ, eV',2.8,-5,10],['I','ΔGᵢ, eV',1.2,.01,8],['P','lg pO₂',-8,-40,10],['N','N, cm⁻³',2e22,1e10,1e24],
 ['mv','μᵥ, cm²/Vs',1e-5,0,1e5],['mn','μₙ, cm²/Vs',.1,0,1e5],['mp','μₚ, cm²/Vs',.05,0,1e5]],
 run({T,A,z,G,I,P,N,mv,mn,mp}){
   const kT=8.617333262e-5*T,Kr=Math.exp(-G/kT),Ki=Math.exp(-I/kT),dop=(+z-4)*A;
   // x=n/M4, y=p/M4. The charge residual is strictly decreasing in ln x.
   function at(lgP){
     let l=-650,h=650;
     for(let i=0;i<120;i++){
       const u=(l+h)/2,x=Math.exp(u),y=Math.exp(-I/kT-u),M4=(1-A)/(1+x+y);
       const delta=2/(1+Math.exp(G/kT+2*u+lgP*Math.LN10/2));
       const n=M4*x,p=M4*y,charge=2*delta+p+dop-n;
       if(i===119)return {lgP,muO_eV:kT*lgP*Math.LN10/2,delta,n,p,M4,charge,
         meanM:(3*n+4*M4+5*p)/(1-A),ionic:1.602176634e-19*N*2*delta*mv,electronic:1.602176634e-19*N*(n*mn+p*mp),
         dominant:['δ','M³⁺','M⁵⁺'][[delta,n,p].indexOf(Math.max(delta,n,p))],lgV:Math.log10(delta),lgN:Math.log10(n),lgH:Math.log10(p)};
       if(charge>0)l=u;else h=u;
     }
   }
   const rows=Array.from({length:251},(_,j)=>at(-40+j/5)),point=at(P),slope={};
   for(const k of ['lgV','lgN','lgH'])slope[k]=(at(P+.001)[k]-at(P-.001)[k])/.002;
   return {rows,point,Kr,Ki,slope,dop,compensation:{vacancies:2*point.delta,carriers:point.p-point.n}};
 },
 view({rows,point:q,slope:s,dop}){
   return labMetrics({'ΔμO, eV':q.muO_eV,'δ':q.delta,'M³⁺':q.n,'M⁴⁺':q.M4,'M⁵⁺':q.p,'⟨z⟩M':q.meanM,'D·Δz':dop,'2δ':2*q.delta,'p−n':q.p-q.n,'Σq':q.charge,'max':q.dominant})+
     labPlot(rows,'lgP',[['lgV','Vₒ••'],['lgN','M³⁺'],['lgH','M⁵⁺']],'lg(pO₂ / bar)','lg c',q.lgP)+
     labMetrics({'d lg δ / d lg pO₂':s.lgV,'M³⁺ ↗':s.lgN,'M⁵⁺ ↗':s.lgH,'σᵢ, S/cm':q.ionic,'σₑ, S/cm':q.electronic});
 }
};
