'use strict';
physicsLab({
 name:'bands',title:'Зонная структура|Band structure|能带结构',
 hint:'Si слева. Знак N в см⁻³ задаёт доноры (+) или акцепторы (−). Энергии относительно общего EF. Разрывы по Андерсону. Пуассон и статистика Больцмана с нейтральными концами. Eₛ — параметр Слотбума только для Si. Массы в m₀.|Si at left. Signed N in cm⁻³ for donors (+) or acceptors (−). Common EF reference, Anderson offsets. Poisson with Boltzmann carriers and neutral ends. Slotboom Eₛ for Si only. Masses in m₀.|左侧为硅。N 单位 cm⁻³，正为施主负为受主。共同费米能级为零，安德森带阶，玻尔兹曼统计与泊松方程，两端电中性。Eₛ 仅用于硅。质量单位 m₀。',
 fields:[phTemp,['right','Справа|Right|右侧',[['GaAs','GaAs'],['Si','Si']]],['N1','N₁',-1e16,-1e19,1e19],['N2','N₂',1e16,-1e19,1e19],['chi','χ Si, eV',4.05,3,5],['ga','χ GaAs, eV',4.07,3,5],['slot','Eₛ, meV',9,0,20],['L','L, µm',1,.1,10]],
 run({T,right,N1,N2,chi,ga,slot,L}){
   const V=trKB*T;
   function layer(type,N){
     const si=type==='Si',s=phSi(T,Math.abs(N),slot);
     const Eg=si?s.Eg:1.519-5.405e-4*T*T/(T+204);
     const Nc=si?s.Nc:s.states*.067**1.5,Nh=si?s.Nh:s.states*.51**1.5,Nl=si?s.Nl:s.states*.082**1.5;
     const Nv=Nh+Nl,ni=Math.sqrt(Nc*Nv)*Math.exp(-Eg/(2*V));
     const affinity=si?chi+s.shift/2:ga,offset=affinity+Eg/2+V*Math.log(Nc/Nv)/2;
     const neutral=offset-V*Math.asinh(N/(2*ni));
     return {type,N,Eg,Nc,Nv,Nh,Nl,ni,affinity,offset,neutral,eps:si?11.7:12.9,
       md:si?.36*6**(2/3):.067,mc:si?.26:.067,mh:si?.49:.51,ml:si?.16:.082,shift:si?s.shift:0};
   }
   const l=layer('Si',N1),r=layer(right,N2),n=240,h=L*1e-4/n;
   const layers=trGrid(n,i=>i<n/2?l:r),U=layers.map(s=>s.neutral);
   let error;
   for(let j=0;j<160;j++){
     const a=[],b=[],c=[],rhs=[];
     layers.forEach((s,i)=>{
       const f=phQ*h*h/phEps,u=(U[i]-s.offset)/V;
       a[i]=i?-phHarm(s.eps,layers[i-1].eps):-2*s.eps;
       c[i]=i+1<n?-phHarm(s.eps,layers[i+1].eps):-2*s.eps;
       b[i]=-a[i]-c[i]+f*2*s.ni*Math.cosh(u)/V;
       rhs[i]=a[i]*(U[i]-(U[i-1]??l.neutral))+c[i]*(U[i]-(U[i+1]??r.neutral))-f*(s.N+2*s.ni*Math.sinh(u));
     });
     const d=phTri(a,b,c,rhs);error=Math.max(...d.map(Math.abs));
     U.forEach((v,i)=>U[i]+=d[i]*Math.min(1,3*V/error));
     if(error<1e-10)break;
   }
   labCheck(error<1e-9,phConvergence);
   const rows=layers.map((s,i)=>{
     const Ec=U[i]-s.affinity,Ev=Ec-s.Eg,Ei=U[i]-s.offset;
     return {x:(i+.5)*L/n,Ec,Ev,Ei,EF:0,vacuum:U[i],n:s.Nc*Math.exp(-Ec/V),hh:s.Nh*Math.exp(Ev/V),lh:s.Nl*Math.exp(Ev/V)};
   });
   const dEc=l.affinity-r.affinity;
   return {rows,l,r,dEc,dEv:dEc+l.Eg-r.Eg,error};
 },
 view(r){return [r.l,r.r].map(q=>labMetrics({[q.type+' · Eg, eV']:q.Eg,'ΔEg, eV':q.shift,'mᶜ':q.mc,'mᴰ':q.md,'mʰʰ':q.mh,'mˡʰ':q.ml,Nc:q.Nc,Nv:q.Nv,ni:q.ni})).join('')+
   labMetrics({'ΔEc, eV':r.dEc,'ΔEv, eV':r.dEv})+trProfile(r.rows,['Ec','Ev','Ei','EF','vacuum'],'eV',r.input.L/2)+trProfile(r.rows,['n','hh','lh'])}
});
