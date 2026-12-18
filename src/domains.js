'use strict';
function domainImage(field,n,title){
  const rects=field.map((v,i)=>{
    const w=Math.min(1,Math.max(0,(v+1)/2)),r=Math.round(28+205*w),b=Math.round(175-130*w);
    return '<rect x="'+(i%n)+'" y="'+Math.floor(i/n)+'" width="1" height="1" fill="rgb('+r+',113,'+b+')"/>';
  }).join('');
  return '<g shape-rendering="crispEdges">'+rects+'</g><text x="1" y="-1" font-size="2" fill="#28445d">'+esc(title)+'</text>';
}
const domainsSheet={
 name:'domains',title:'Фазовое поле|Phase field|相场',
 hint:'Периодическая сетка 40×40, Δx=M=1. Потенциал W(φ²−1)²/4, κₓ,ᵧ=κ(1±ε). Синий −1, оранжевый +1. Доля по φ>0. L — средняя длина отрезка фазы по строкам и столбцам. Единицы безразмерные.|Periodic grid 40×40, Δx=M=1. Potential W(φ²−1)²/4, κₓ,ᵧ=κ(1±ε). Blue −1, orange +1. Fraction for φ>0. L is mean run length along rows and columns. Dimensionless units.|周期网格 40×40，Δx=M=1。势能 W(φ²−1)²/4，κₓ,ᵧ=κ(1±ε)。蓝色 −1，橙色 +1。φ>0 的分数。L 是水平和垂直方向平均相段长度。无量纲单位。',
 fields:[['law','∂φ/∂t',[['CH','Cahn–Hilliard'],['AC','Allen–Cahn']]],['phi','⟨φ₀⟩',0,-.95,.95],['noise','±Δφ',.08,0,.3],['seed','Seed',42,1,2147483646],
 ['W','W',1,.1,2],['k','κ',.5,.1,2],['eps','ε',.2,-.8,.8],['steps','N',1600,1,8000]],
 run({law,phi,noise,seed,W,k,eps,steps}){
   labCheck(Number.isInteger(seed)&&Number.isInteger(steps));
   const n=40,size=n*n,kx=k*(1+eps),ky=k*(1-eps),ch=law==='CH';
   const dt=.85/((ch?8:1)*(3*W+8*k)),rows=[];
   const field=Float64Array.from({length:size},()=>noise*(2*(seed=seed*16807%2147483647)/2147483647-1));
   const offset=phi-field.reduce((a,b)=>a+b)/size;
   for(let j=0;j<size;j++)field[j]+=offset;
   const initial=Array.from(field),mu=new Float64Array(size);
   const shift=(dx,dy)=>Int32Array.from({length:size},(_,i)=>((i%n+dx+n)%n)+n*((Math.floor(i/n)+dy+n)%n));
   const R=shift(1,0),L=shift(-1,0),U=shift(0,1),D=shift(0,-1);
   for(let s=0;s<=steps;s++){
     const sample=!(s%Math.ceil(steps/100))||s===steps;
     let mean=0,F=0,plus=0,cuts=0,sum2=0;
     for(let i=0;i<size;i++){
       const u=field[i],v=field[R[i]],w=field[U[i]];
       mu[i]=W*u*(u*u-1)-kx*(v+field[L[i]]-2*u)-ky*(w+field[D[i]]-2*u);
       if(sample){
         mean+=u/size;plus+=+(u>0);sum2+=u*u/size;
         cuts+=((u>0)!==(v>0))+((u>0)!==(w>0));
         F+=W*(u*u-1)**2/4+(kx*(v-u)**2+ky*(w-u)**2)/2;
       }
     }
     if(sample)rows.push({t:s*dt,F,mean,variance:sum2-mean*mean,fraction:plus/size,L:cuts?Math.min(n,2*size/cuts):n});
     if(s<steps)for(let i=0;i<size;i++)field[i]+=dt*(ch?mu[L[i]]+mu[R[i]]+mu[U[i]]+mu[D[i]]-4*mu[i]:-mu[i]);
   }
   return {n,dt,initial,final:Array.from(field),rows};
 },
 view({n,dt,initial,final,rows}){
   const q=rows.at(-1);
   return labMetrics({'Δt':dt,'⟨φ⟩':q.mean,'Δ⟨φ⟩':q.mean-rows[0].mean,'F':q.F,'L':q.L,'φ>0, %':100*q.fraction})+
     '<svg viewBox="0 -4 86 45" width="100%" style="max-height:360px">'+domainImage(initial,n,'t = 0')+'<g transform="translate(46 0)">'+domainImage(final,n,'t = '+labNumber(q.t,4))+'</g></svg>'+
     labPlot(rows,'t',[['F','F(t)']],'t','F')+labPlot(rows,'t',[['fraction','φ > 0'],['mean','⟨φ⟩']],'t','φ');
 }
};
