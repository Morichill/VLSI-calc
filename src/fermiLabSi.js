'use strict';
// F_{1/2} normalized by Gamma(3/2); x=sqrt(energy/kT) removes
// the endpoint singularity of its derivative F_{-1/2}.
function phFD(eta){
  if(eta< -16)return [Math.exp(eta),Math.exp(eta)];
  if(eta>48){
    const k=4/(3*Math.sqrt(Math.PI)),a=Math.PI**2/8,b=7*Math.PI**4/640;
    return [k*eta**1.5*(1+a/eta**2+b/eta**4),k*Math.sqrt(eta)*(1.5-.5*a/eta**2-2.5*b/eta**4)];
  }
  const n=320,h=Math.sqrt(Math.max(0,eta)+40)/n;
  let f=0,d=0;
  for(let i=0;i<=n;i++){
    const x=(i*h)**2,u=(i===0||i===n?1:i%2?4:2)/(1+Math.exp(x-eta));
    f+=u*x;d+=u;
  }
  const factor=2*h/(3*Math.sqrt(Math.PI));
  return [2*factor*f,factor*d];
}
function phInvFD(y){
  labCheck(y>0);
  return phRoot(z=>phFD(z)[0]-y,Math.min(-40,Math.log(y)-2),Math.max(10,2*(1.33*y)**(2/3)));
}
physicsLab({
 name:'fermiLabSi',title:'Статистика носителей|Carrier statistics|载流子统计',
 hint:'Si, Ev = 0. Энергии примесей от ближайшей границы зоны. g — множители в знаменателе ионизации. Сравниваются решения нейтральности при одном T. n* используется для обратной задачи. Вырождение отмечается при EF внутри зоны.|Si, Ev = 0. Impurity energies from nearest band. g multiplies the ionization exponential. Compare neutral solutions at equal T. Invert n*. Degenerate when EF lies in a band.|硅，Ev = 0。杂质能级距最近带边，g 为电离指数项的系数。同温下比较电中性解。反演 n*。费米能级进入能带时标记简并。',
 fields:[['T','T, K',300,40,600],['ND','ND, cm⁻³',1e17,0,1e21],['NA','NA, cm⁻³',1e15,0,1e21],['ED','ED, meV',45,0,200],['EA','EA, meV',45,0,200],['gd','gD',2,1,10],['ga','gA',4,1,10],['density','n*, cm⁻³',1e19,1,1e22]],
 run({T,ND,NA,ED,EA,gd,ga,density}){
   function state(K,fd){
     const {Eg,Nc,Nv}=phSi(K),V=trKB*K;
     function balance(EF){
       const e=(EF-Eg)/V,h=-EF/V,[F,d]=fd?phFD(e):[Math.exp(e),Math.exp(e)];
       const n=Nc*F,p=Nv*(fd?phFD(h)[0]:Math.exp(h));
       const donors=ND/(1+gd*Math.exp(e+ED*.001/V)),acceptors=NA/(1+ga*Math.exp(h+EA*.001/V));
       return {EF,n,p,donors,acceptors,residual:n+acceptors-p-donors,eta:e,degenerate:e>=0||h>=0,einstein:F/d};
     }
     return balance(phRoot(x=>balance(x).residual,-3,Eg+3));
   }
   const rows=trGrid(57,i=>{
     const K=40+10*i,q=state(K,true);
     return {K,...q,lgN:phLog(q.n),lgP:phLog(q.p),ion:ND?q.donors/ND:0,accept:NA?q.acceptors/NA:0};
   });
   const fd=state(T,true),mb=state(T,false),s=phSi(T),eta=phInvFD(density/s.Nc);
   const sweep=trGrid(161,i=>{
     const u=i/8-10,[f,d]=phFD(u);
     return {u,F:f,B:Math.exp(u),lgF:phLog(f),lgB:u/Math.LN10,ratio:f/d};
   });
   return {rows,fd,mb,sweep,eta,back:s.Nc*phFD(eta)[0],EF:s.Eg+eta*trKB*T};
 },
 view(r){const q=r.fd;return labMetrics({'EF, eV':q.EF,'n FD':q.n,'p FD':q.p,'n MB':r.mb.n,'ND⁺':q.donors,'NA⁻':q.acceptors,'D/µVₜ':q.einstein,'η*':r.eta,'EF*, eV':r.EF,[labText('Вырождение|Degenerate|简并')]:q.degenerate?'✓':'—'})+
   depCurve(r.rows,'K',['lgN','lgP'],'T, K','lg C',r.input.T)+depCurve(r.rows,'K',['ion','accept'],'T, K','1')+
   depCurve(r.sweep,'u',['lgF','lgB'],'η','lg F',0)+depCurve(r.sweep,'u',['ratio'],'η','D/µVₜ',0)}
});
