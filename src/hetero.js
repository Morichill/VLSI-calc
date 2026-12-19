'use strict';
// Matthews–Blakeslee estimate for a 60° dislocation, lengths in nm.
function trCritical(f,nu,b=.384){
  if(!f)return null;
  const k=b*(1-nu/4)/(8*Math.PI*Math.abs(f)*(1+nu)*Math.SQRT1_2);
  let h=b;
  for(let i=0;i<50;i++)h=Math.max(b,k*(1+Math.log(h/b)));
  return h;
}
const heteroSheet={
 name:'hetero',transport:true,title:'Гетероэпитаксия|Heteroepitaxy|异质外延',
 hint:'От подложки Si вверх. Задайте относительное время в периоде от 0 до 1 и доли Si, Ge с суммой 1. S — селективность Ge, L — длина сегрегации. Линейный буфер до xᵦ. Локальная оценка когерентности по отношению hс к высоте. M — двухосный модуль.|From Si substrate up. Enter time fraction 0 to 1 and Si, Ge fractions summing to 1 per period. Ge selectivity S and segregation length L. Linear buffer to xᵦ. Local coherence estimate from critical height ratio. Biaxial modulus M.|从硅衬底向上。每周期输入相对时间 0 至 1 和总和为 1 的 Si、Ge 比例。Ge 选择性 S，偏析长度 L，线性缓冲至 xᵦ。按临界厚度比估算局部相干度，双轴模量 M。',
 fields:[['H','H, nm',120,1,2000],['buffer','hᵦ, nm',30,0,1999],['xb','xᵦ',.18,0,1],['N','N',4,1,20],['S','S',1.2,.01,20],['L','L, nm',1,0,100],['M','M, GPa',180,1,1000],['nu','ν',.28,0,.49],['D','D, cm²/s',1e-16,0,1e-12],['t','t, s',30,0,3600],['recipe','t/τ · Si · Ge','0 .88 .12\n.45 .88 .12\n.5 .7 .3\n.95 .7 .3\n1 .88 .12']],
 run({H,buffer,xb,N,S,L,M,nu,D,t,recipe}){
   const a=labNumericLines(recipe,3);
   labCheck(Number.isInteger(N)&&a.length>=2&&a[0][0]===0&&a.at(-1)[0]===1&&a.every(([u,si,ge],i)=>(!i||u>a[i-1][0])&&Math.min(si,ge)>=0&&Math.abs(si+ge-1)<1e-8));
   const n=240,dz=H/n,h=dz*.001;
   labCheck(H-buffer>=N*dz*4);
   let prev=0,energy=0,integral=0;
   const rows=trGrid(n,i=>{
     const z=(i+.5)*dz,u=(z-buffer)*N/(H-buffer),w=u-Math.floor(u);
     const si=trInterpolate(a,w,1),ge=trInterpolate(a,w,2);
     const target=z<buffer?xb*z/buffer:S*ge/(si+S*ge);
     prev+= (target-prev)*(L?-Math.expm1(-dz/L):1);
     return {x:z*.001,period:z<buffer?0:Math.floor(u)+1,target,grown:prev};
   });
   let c=rows.map(q=>q.grown);
   for(let j=0;j<60;j++) c=trAdvance(c,h,t/60,D*1e8/h);
   rows.forEach((q,i)=>{
     const Ge=c[i],f=(5.658-5.431)*Ge/5.431,hc=trCritical(f,nu);
     const coherent=hc===null?1:Math.min(1,hc/(q.x*1000)),strain=-f/(1+f)*coherent;
     integral+=strain*dz;energy+=M*strain**2*dz;
     Object.assign(q,{Ge,hc,coherent,relaxed:1-coherent,strain,stress:M*strain,integral,energy});
   });
   return {rows,energy,integral,mean:trSum(c)/n};
 },
 view(r){return labMetrics({'⟨Ge⟩':r.mean,'∫ε dz, nm':r.integral,'U, J/m²':r.energy})+
   trProfile(r.rows,['target','grown','Ge'],'Ge')+trProfile(r.rows,[['coherent',labText('Когерентность|Coherence|相干度')],['relaxed','R']],'1')+
   trProfile(r.rows,[['stress','σ']],'GPa')+trProfile(r.rows,[['integral','∫ε dz']],'nm')}
};
