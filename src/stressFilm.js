'use strict';
nanoLab({name:'stressFilm',title:'Напряжения плёнки|Film stress|薄膜应力',
 hint:'Кубическая плёнка повёрнута вокруг y. Подложка фиксирует деформации x и y, поверхность z свободна. Рост εg, температура роста Tg, коэффициенты расширения αf и αs в ppm/K. Растяжение положительно. Тонкоплёночный изгиб. Сдвиг долины вдоль оси кристалла [001]. Гидростатическое напряжение меняет D через активационный объём Ω и передаётся в расчёт Фика.|Cubic film tilted about y. Substrate clamps x,y and surface z is free. Growth strain εg at Tg, expansion αf and αs in ppm/K. Tension positive. Thin-film curvature. Shift of [001] valley. Hydrostatic stress modifies D via activation volume Ω for Fick diffusion.|立方薄膜绕 y 旋转。衬底约束 x、y，z 表面自由。生长应变 εg，生长温度 Tg，膨胀系数 αf、αs 单位 ppm/K。拉伸为正。薄膜弯曲与 [001] 能谷偏移。静水应力通过激活体积 Ω 改变扩散系数并用于菲克计算。',
 fields:[['C11','C₁₁, GPa',165.7,1,800],['C12','C₁₂, GPa',63.9,-200,500],['C44','C₄₄, GPa',79.6,1,500],['angle','θ, °',0,-180,180],['growth','εg, %',.1,-1,1],['Tg','Tg, K',1000,100,2000],['T','T, K',600,100,2000],['af','αf',3,0,25],['asub','αs',2.6,0,25],['hf','hf, nm',100,1,2e4],['hs','hs, µm',500,5,2000],['radius','r, mm',75,1,250],['Es','Es, GPa',130,1,600],['nu','νs',.28,0,.49],['Xd','Ξd, eV',1.1,-20,20],['Xu','Ξu, eV',9.16,-20,20],['volume','Ω, Å³',10,-50,50],['D','D, cm²/s',1e-14,1e-20,1e-6],['t','t, s',300,1,1e5]],
 run({C11,C12,C44,angle,growth,Tg,T,af,asub,hf,hs,radius,Es,nu,Xd,Xu,volume,D,t}){
  labCheck(C11>C12&&C11+2*C12>0&&hf*.001/hs<=.02,'Проверьте устойчивость кристалла и hf/hs ≤ 0,02.|Check crystal stability and hf/hs ≤ 0.02.|检查晶体稳定性与 hf/hs ≤ 0.02。');
  const θ=angle*Math.PI/180,c=Math.cos(θ),s=Math.sin(θ),axes=[[c,0,-s],[0,1,0],[s,0,c]];
  const delta=(i,j)=>+(i===j),B=C11-C12-2*C44;
  const C=trGrid(3,i=>trGrid(3,j=>trGrid(3,k=>trGrid(3,l=>C12*delta(i,j)*delta(k,l)+
   C44*(delta(i,k)*delta(j,l)+delta(i,l)*delta(j,k))+B*trSum(axes.map(v=>v[i]*v[j]*v[k]*v[l]))))));
  const thermal=(af-asub)*(T-Tg)*1e-6,e=-growth*.01-thermal;
  // Plane strain in xz with zero total y strain. Solve σzz=σxz=0.
  const system=[C[2][2],C[0][2]];
  const [z,xz]=phDense(system.map(A=>[A[2][2],2*A[0][2]]),system.map(A=>-e*(A[0][0]+A[1][1])));
  const stress=C.map(row=>row.map(A=>e*(A[0][0]+A[1][1])+z*A[2][2]+2*xz*A[0][2]));
  const xx=stress[0][0],yy=stress[1][1],hydro=(xx+yy)/3,principal=[xx,yy,0].sort((a,b)=>b-a);
  const shift=Xd*(2*e+z)+Xu*(s*s*e+2*s*c*xz+c*c*z);
  const factor=6*hf*1e-9/(Es*(hs*1e-6)**2),kx=factor*(xx-nu*yy),ky=factor*(yy-nu*xx);
  const rows=trGrid(121,i=>{const x=radius*(i/60-1);return {x,wx:kx*x*x/2,wy:ky*x*x/2}});
  const Dstress=D*Math.exp(hydro*volume*1e-21/(phQ*trKB*T));
  const diff=fickSheet.run({law:'constant',mode:'dose',D:Dstress,t,n:100,Q:1e14,T,Cs:1e19});
  const profile=diff.rows.map(({x,C})=>({x,C,C0:1e14/Math.sqrt(Math.PI*D*t)*Math.exp(-((x*1e-4)**2)/(4*D*t))}));
  return {rows,profile,thermal,e,z,xz,C,stress,principal,hydro,shift,kx,ky,Dstress,length:diff.length};
 },
 view(r){return labMetrics({'σ₁, GPa':r.principal[0],'σ₂':r.principal[1],'σ₃':r.principal[2],'σh':r.hydro,'εzz':r.z,'εxz':r.xz,'κx, m⁻¹':r.kx,'κy, m⁻¹':r.ky,'ΔEc, eV':r.shift,'D*, cm²/s':r.Dstress,'ℓ, µm':r.length})+
 depCurve(r.rows,'x',['wx','wy'],'mm','µm')+trProfile(r.profile,['C','C0'],'cm⁻³')}
});
