'use strict';
const mutualSheet={
 name:'mutual',transport:true,title:'Взаимодиффузия|Interdiffusion|互扩散',
 hint:'Два компонента A, B в неподвижной сетке решётки. D в 10⁻¹³ см²/с. Идеальные химпотенциалы с локальной поправкой χ. Маркер ведётся по скорости −ΣVᵢJᵢ. Формула Даркена приведена для диагональных подвижностей.|A and B in lattice coordinates. D in 10⁻¹³ cm²/s. Ideal chemical potentials with local χ correction. Marker follows −ΣVᵢJᵢ. Darken estimate for diagonal mobilities.|晶格坐标中的 A 和 B。D 单位 10⁻¹³ cm²/s。理想化学势加局部 χ 修正。标记速度 −ΣVᵢJᵢ。达肯估计采用对角迁移率。',
 fields:[['AA','Dₐₐ',1,.01,20],['AB','Dₐᵦ',.12,-10,10],['BA','Dᵦₐ',.06,-10,10],['BB','Dᵦᵦ',.4,.01,20],
 ['va','Vₐ, cm³/mol',12,1,100],['vb','Vᵦ, cm³/mol',11,1,100],['chi','χ',0,0,2],['grad','∇T, K/µm',0,-500,500],
 ['Sa','Sₐ, K⁻¹',.001,-.01,.01],['Sb','Sᵦ, K⁻¹',-.001,-.01,.01],['t','t, s',300,1,3000]],
 run({AA,AB,BA,BB,va,vb,chi,grad,Sa,Sb,t}){
   labCheck(AA*BB>((AB+BA)/2)**2,'4 Dₐₐ Dᵦᵦ > (Dₐᵦ + Dᵦₐ)²');
   const n=100,x=trSpace(n),h=1/n,c0=1/Math.max(va,vb);
   let A=x.map(z=>c0*(z<.5?.75:.25)),B=A.map(v=>c0-v),marker=.5;
   const steps=Math.ceil(t*1e-5*Math.max(AA+Math.abs(AB),BB+Math.abs(BA))*(1+chi)/(.25*h*h));
   labCheck(steps<=30000);
   const dt=t/steps;
   function driving(c,i,S){
     const a=c[i-1],b=c[i],d=(b-a)/h;
     const mu=(Math.log(b/a)+chi*(b-a)/c0)/h;
     const avg=Math.abs(a-b)<1e-10*c0?(a+b)/2:d*h/Math.log(b/a);
     return {force:avg*(mu+S*grad),mu};
   }
   let faces;
   for(let j=0;j<=steps;j++){
     faces=trGrid(n+1,i=>{
       const a=i&&i<n?driving(A,i,Sa):{mu:0,force:0},b=i&&i<n?driving(B,i,Sb):{mu:0,force:0};
       const JA=-1e-9*(AA*a.force+AB*b.force),JB=-1e-9*(BA*a.force+BB*b.force);
       return {x:i*h,JA,JB,JV:-JA-JB,velocity:-1e4*(va*JA+vb*JB),muA:a.mu,muB:b.mu};
     });
     if(j===steps)break;
     const pos=marker/h,k=Math.min(n-1,Math.floor(pos));
     marker+=dt*(faces[k].velocity*(k+1-pos)+faces[k+1].velocity*(pos-k));
     labCheck(marker>=0&&marker<=1);
     for(let i=0;i<n;i++){
       A[i]+=dt*1e4*(faces[i].JA-faces[i+1].JA)/h;
       B[i]+=dt*1e4*(faces[i].JB-faces[i+1].JB)/h;
       labCheck(A[i]>0&&B[i]>0);
     }
   }
   const rows=x.map((z,i)=>{
     const f=A[i]/(A[i]+B[i]);
     return {x:z,A:A[i],B:B[i],Darken:1e-13*((1-f)*AA+f*BB),JA:faces[i].JA,JB:faces[i].JB,JV:faces[i].JV};
   });
   return {rows,faces,marker,QA:trDose(A,h),QB:trDose(B,h),steps};
 },
 view(r){
   return labMetrics({'xₖ, µm':r.marker,'Qₐ, mol/cm²':r.QA,'Qᵦ, mol/cm²':r.QB,'D̃ (0.5), cm²/s':r.rows[50].Darken})+
   trProfile(r.rows,['A','B'],'mol/cm³',r.marker)+trProfile(r.faces,['JA','JB','JV'],'mol/(cm²s)')+trProfile(r.faces,['muA','muB'],'∇μ/RT, µm⁻¹');
 }
};
