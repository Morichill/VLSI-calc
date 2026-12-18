'use strict';
function rsWLS(points,z){
 let a=0,b=0,c=0,d=0,e=0;
 for(const [x,y,s] of points){
  const w=1/s**2,t=z(x);
  a+=w;b+=w*t;c+=w*t*t;d+=w*y;e+=w*t*y;
 }
 const det=a*c-b*b;labCheck(det>0);
 const u=(c*d-b*e)/det,v=(a*e-b*d)/det;
 const fit=x=>u+v*z(x),variance=x=>(c-2*b*z(x)+a*z(x)**2)/det;
 const chi=trSum(points.map(([x,y,s])=>((y-fit(x))/s)**2));
 return {a,b,c,d,e,det,u,v,fit,variance,chi};
}
researchLab({name:'identify',title:'Идентифицируемость|Identifiability|可辨识性',
 hint:'Координаты lg C₀, 1/(L² ln 10) или lg A, lg B при L=0.3 мкм. Параметрический бутстреп с шумом в декадах.|Coordinates lg C₀, 1/(L² ln 10) or lg A, lg B at L=0.3 µm. Parametric bootstrap with noise in decades.|参数 lg C₀、1/(L² ln 10) 或 lg A、lg B (L=0.3 µm)。对数噪声参数自助法。',
 fields:[['model','C(x)',[['gauss','C₀ exp(−x²/L²)'],['product','AB exp(−x²/0.3²)']]],
 ['tol','σ min / σ max',1e-7,1e-14,.99],['n','Bootstrap N',300,20,2000],['extent','x max, µm',.8,.001,1e3],rsSeed,rsSample],file:'data',
 run({model,tol,n,extent,seed,data}){
  const points=rsPoints(data),product=model==='product',rng=rsRandom(seed);
  labCheck(Number.isInteger(n)&&points.length*n<=500000);
  const z=x=>product?1:-x*x,offset=x=>product?-((x/.3)**2)*Math.LOG10E:0;
  const p=points.map(([x,y,s])=>[x,y-offset(x),s]);
  const jac=p.map(([x,,s])=>[1/s,z(x)/s]);
  const a=trSum(jac.map(([u])=>u*u)),b=trSum(jac.map(([u,v])=>u*v)),c=trSum(jac.map(([,v])=>v*v));
  const large=(a+c+Math.hypot(a-c,2*b))/2;
  const det=a*trSum(jac.map(([u,v])=>(v-b/a*u)**2));
  const sv=[Math.sqrt(large),Math.sqrt(det/large)],rank=sv[1]>tol*sv[0]?2:1;
  const len=Math.hypot(b,large-a),weak=len?[(large-a)/len,-b/len]:[0,1];
  const sum=trSum(p.map(([,y,s])=>y/s**2))/a;
  const sol=product?{u:sum,v:0,fit:()=>sum}:rsWLS(p,z);
  if(!product)labCheck(sol.v>0);
  const chi=(u,v)=>trSum(p.map(([x,y,s])=>((y-u-v*z(x))/s)**2));
  const center=chi(sol.u,sol.v),radius=rank===2?4*Math.sqrt(c/det):1;
  const rows=trGrid(81,i=>{
   const u=sol.u+radius*(i/40-1),v=sol.v+(sol.u-u)*b/c;
   return {u,v:product?v:Math.max(0,v),delta:Math.max(0,chi(u,product?v:Math.max(0,v))-center)};
  });
  const boot=trGrid(n,()=>{
   const q=p.map(([x,,s])=>[x,sol.fit(x)+s*rsNormal(rng),s]);
   if(product)return [trSum(q.map(([,y,s])=>y/s**2))/a];
   const {u,v}=rsWLS(q,z);return [u,v];
  });
  const interval=boot[0].map((_,k)=>{
   const sorted=boot.map(v=>v[k]).sort((a,b)=>a-b);
   return {key:product?'lg AB':'uv'[k],lo:rsQuantile(sorted,.025),hi:rsQuantile(sorted,.975)};
  });
  const candidates=trGrid(101,i=>extent*i/100).map(x=>({x,gain:c-2*b*z(x)+a*z(x)**2}));
  return {jac,F:[[a,b],[b,c]],sv,weak,rank,corr:rank===2?-b/Math.sqrt(a*c):null,interval,
    recommend:product?null:candidates.sort((a,b)=>b.gain-a.gain)[0].x,rows};
 },
 view:r=>labMetrics({rank:r.rank,'σ₁':r.sv[0],'σ₂':r.sv[1],ρ:r.corr,'F₁₁':r.F[0][0],'F₁₂':r.F[0][1],'F₂₂':r.F[1][1],
  'δ(u,v)':r.weak.map(x=>labNumber(x)).join(', '),'x*, µm':r.recommend})+
  (r.rank===1?labText('Зафиксируйте второй параметр. Данных недостаточно для разделения вкладов.|Fix the second parameter. Data cannot separate the contributions.|请固定第二个参数，数据不足以区分贡献。'):'')+
  depCurve(r.rows,'u',['delta'],'u','Δχ²')+rsTable(r.interval)
});
