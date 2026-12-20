'use strict';
// Standardized Pearson family. Restrict to smooth unimodal profiles with an interior mode.
function pearsonKernel(skew,beta){
  const sq=skew*skew,den=10*beta-12*sq-18;
  labCheck(beta>1+sq&&den>0,'Нужны совместимые моменты одного пика.|Use compatible single-peak moments.|需要兼容的单峰矩。');
  const a=(4*beta-3*sq)/den,b=skew*(beta+3)/den,c=(2*beta-3*sq-6)/den;
  const mode=-b,Q=x=>a+x*(b+c*x),disc=b*b-4*a*c;
  let kind,lo=-Infinity,hi=Infinity,log;
  labCheck(Q(mode)>1e-8&&a>0);
  if(Math.abs(c)<1e-9){
    if(Math.abs(b)<1e-9){kind='Normal';log=x=>-x*x/2}
    else{
      kind='III';if(b>0)lo=-a/b;else hi=-a/b;
      log=x=>-(x-mode)/b+(a/b**2-1)*Math.log(Q(x)/Q(mode));
    }
  }else{
    let primitive;
    if(disc< -1e-10){
      kind=Math.abs(skew)<1e-9?'VII':'IV';
      const d=Math.sqrt(-disc);
      primitive=x=>2/d*Math.atan((2*c*x+b)/d);
    }else if(disc>1e-10){
      const d=Math.sqrt(disc),r1=(-b-d)/(2*c),r2=(-b+d)/(2*c);
      if(c<0){kind=skew?'I':'II';lo=r2;hi=r1}
      else{kind='VI';if(r1>0)hi=r1;else lo=r2}
      primitive=x=>Math.log(Math.abs((x-r2)/(x-r1)))/d;
    }else{
      kind='V';const root=-b/(2*c);
      if(root>0)hi=root;else lo=root;
      primitive=x=>-2/(2*c*x+b);
    }
    const ref=primitive(mode);
    log=x=>-Math.log(Q(x)/Q(mode))/(2*c)-(b-b/(2*c))*(primitive(x)-ref);
  }
  labCheck(mode>lo&&mode<hi);
  // Numerical CDF on a sinh mesh resolving both the peak and far tails.
  const x=[],sum=[];
  let prev=0,total=0;
  for(let i=-12000;i<=12000;i++){
    const u=Math.sinh(i/1000),y=u>lo&&u<hi?Math.exp(log(u)):0;
    if(i> -12000)total+=(y+prev)*(u-x.at(-1))/2;
    x.push(u);sum.push(total);prev=y;
  }
  labCheck(total>0&&Number.isFinite(total));
  function cdf(z){
    const j=Math.asinh(z)*1000+12000;
    if(j<=0)return 0;if(j>=24000)return 1;
    const i=Math.floor(j);
    return (sum[i]+(sum[i+1]-sum[i])*(z-x[i])/(x[i+1]-x[i]))/total;
  }
  return {kind,mode,cdf};
}
const pearsonSheet={
 name:'pearson',implant:true,title:'Профиль Пирсона|Pearson profile|皮尔逊分布',
 hint:'Один или два гладких пика. Для каждого задайте среднее R, σ, асимметрию γ и полный момент β (у Гаусса 3). w₂ — доля хвоста. Интеграл по ячейкам через численную CDF. Моменты восстановлены в пределах [0,L] по центрам ячеек.|One or two smooth modes. Enter mean R, σ, skew γ and kurtosis β (Gaussian 3). w₂ is tail fraction. Cell integrals use numerical CDF. Moments reconstructed on [0,L] using cell centers.|一个或两个平滑峰。输入均值 R、σ、偏度 γ 和峰度 β（高斯为 3）。w₂ 是尾部权重。数值 CDF 积分，按区间 [0,L] 网格中心重建矩。',
 fields:[['mode','f(x)',[['single','Pearson'],['double','2 × Pearson'],['normal','Gauss']]],['dose','D, cm⁻²',1e15,1,1e22],['L','L, µm',1,1e-4,200],['n','N',800,50,4000],
 ['m1','R₁, µm',.2683,0,100],['s1','σ₁, µm',.0734,1e-5,10],['g1','γ₁',-.94,-6,6],['b1','β₁',4.19,1,100],
 ['w','w₂',.15,0,1],['m2','R₂, µm',.51,0,100],['s2','σ₂, µm',.1,1e-5,10],['g2','γ₂',.6,-6,6],['b2','β₂',4,1,100]],
 run(p){
   const {n,L,dose,mode}=p,dx=L/n,tail=mode==='double'?p.w:0;
   labCheck(Number.isInteger(n));
   const components=(mode==='double'?[1,2]:[1]).map(j=>{
     const m=p['m'+j],s=p['s'+j],w=j===1?1-tail:tail;
     const kernel=mode==='normal'?pearsonKernel(0,3):pearsonKernel(p['g'+j],p['b'+j]);
     const cumulative=x=>w*dose*kernel.cdf((x-m)/s);
     const limit=minimumKurtosis(Math.fround(mode==='normal'?0:p['g'+j]));
     return {cumulative,limit:limit||null,kind:kernel.kind,mean:m,mode:m+kernel.mode*s,retained:cumulative(L)-cumulative(0),left:cumulative(0),right:w*dose-cumulative(L)};
   });
   const rows=Array.from({length:n},(_,i)=>{
     const [D1,D2=0]=components.map(({cumulative:f})=>f((i+1)*dx)-f(i*dx)),D=D1+D2;
     return {x:(i+.5)*dx,D1,D2,D,C1:D1*1e4/dx,C2:D2*1e4/dx,C:D*1e4/dx};
   });
   const retained=rows.reduce((s,q)=>s+q.D,0),left=components.reduce((s,q)=>s+q.left,0);
   labCheck(retained>dose*1e-12);
   const moment=(m,j)=>rows.reduce((s,q)=>s+q.D*(q.x-m)**j,0)/retained;
   const mean=moment(0,1),sigma=Math.sqrt(moment(mean,2)),peak=rows.reduce((a,b)=>a.C>b.C?a:b).x;
   labCheck(sigma>dx/10);
   return {rows,components,retained,left,right:components.reduce((s,q)=>s+q.right,0),mean,peak,sigma,skew:moment(mean,3)/sigma**3,beta:moment(mean,4)/sigma**4};
 },
 view(r){
   return r.components.map((v,i)=>labMetrics({['P'+(i+1)]:v.kind,'β min · CUMIN':v.limit,'⟨x⟩, µm':v.mean,'xₘ, µm':v.mode,'D [0,L]':v.retained})).join('')+
     labMetrics({'D < 0':r.left,'D [0,L]':r.retained,'D > L':r.right,'⟨x⟩, µm':r.mean,'xₘ, µm':r.peak,'σ':r.sigma,'γ':r.skew,'β':r.beta})+
     labPlot(r.rows,'x',r.components.length===1?[['C','C']]:[['C','Σ'],['C1','C₁'],['C2','C₂']],'x, µm','C, cm⁻³',r.peak);
 }
};
