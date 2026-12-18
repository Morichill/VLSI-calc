'use strict';
function phBernoulli(x){
 return Math.abs(x)<1e-4?1-x/2+x*x*(1/12-x*x/720):x/Math.expm1(x);
}
function phDense(A,b){
 const n=b.length;
 for(let i=0;i<n;i++){
  let p=i;
  for(let k=i+1;k<n;k++)if(Math.abs(A[k][i])>Math.abs(A[p][i]))p=k;
  [A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];
  labCheck(Math.abs(A[i][i])>1e-14,phConvergence);
  for(let k=i+1;k<n;k++){
    const q=A[k][i]/A[i][i];
    for(let j=i+1;j<n;j++)A[k][j]-=q*A[i][j];
    b[k]-=q*b[i];
  }
 }
 for(let i=n-1;i>=0;i--){
  for(let k=i+1;k<n;k++)b[i]-=A[i][k]*b[k];
  b[i]/=A[i][i];
 }
 return b;
}
physicsLab({name:'junctionSG',title:'Дрейф и диффузия|Drift and diffusion|漂移扩散',
 hint:'Резкий переход Si, омические контакты, без рекомбинации. Левый контакт p под напряжением V. Потоки Шарфеттера — Гуммеля. Ток смещения оценён по среднему полю при заданной скорости развёртки.|Abrupt Si junction with ohmic contacts, no recombination. Bias V on left p contact. Scharfetter–Gummel fluxes. Displacement current uses mean field and sweep rate.|硅突变结，欧姆接触，无复合。左侧 p 接触偏压 V。采用 Scharfetter–Gummel 通量。按平均场与扫描速率估算位移电流。',
 fields:[phTemp,['Na','Na, cm⁻³',1e16,1e14,1e17],['Nd','Nd, cm⁻³',2e16,1e14,1e17],['L','L, µm',1.5,.1,5],['V','V, V',.15,-.25,.25],['rate','dV/dt, V/s',0,-1e10,1e10],['method','Метод|Method|方法',[['G','Gummel'],['N','Newton']]],['grid','Δx',[['51','L/51'],['101','L/101']]]],
 run({T,Na,Nd,L,V,rate,method,grid}){
  const m=Number(grid),h=L*1e-4/m,vt=trKB*T,eps=11.7*phEps,k=phQ*h*h/(eps*vt);
  const ni=phSi(T).ni,D=trGrid(m+1,i=>2*i<m?-Na:Nd),muN=1350,muP=480;
  const u=D.map(x=>Math.asinh(x/(2*ni))),neg=trGrid(m-1,()=>-1);
  // Eliminate both continuity equations exactly for a fixed potential.
  function flux(y,s,bias){
    const R=trGrid(m,i=>Math.exp(-s*y[i])/phBernoulli(s*(y[i]-y[i+1])));
    const pre=[0],post=Array(m+1).fill(0);
    for(let i=0;i<m;i++){pre.push(pre[i]+R[i]);post[m-1-i]=post[m-i]+R[m-1-i]}
    const log=pre.map((v,i)=>bias?Math.log((v+post[i]*Math.exp(-s*bias))/pre[m]):0);
    const c=y.map((w,i)=>ni*Math.exp(s*w+log[i]));
    return {c,F:log.map(v=>s*v*vt),J:-s*phQ*(s>0?muN:muP)*ni*vt/h*Math.expm1(-s*bias)/pre[m]};
  }
  function state(y,bias){
   const e=flux(y,1,bias),h=flux(y,-1,bias);
   const R=neg.map((_,j)=>2*y[j+1]-y[j]-y[j+2]-k*(D[j+1]+h.c[j+1]-e.c[j+1]));
   return {e,h,R,norm:Math.max(...R.map(Math.abs))};
  }
  const history=[];
  function solve(bias){
   for(let it=0;it<100;it++){
    const z=state(u,bias);
    history.push({V:bias*vt,residual:z.norm});
    if(z.norm<1e-9)return z;
    const rhs=z.R.map(v=>-v);
    let du;
    if(method==='N'&&bias){
     // Numerical Jacobian of the Schur complement, including both carrier responses.
     const A=neg.map(()=>[]);
     for(let j=1;j<m;j++){
      const y=u.slice();y[j]+=1e-6;
      state(y,bias).R.forEach((v,i)=>A[i].push((v-z.R[i])/1e-6));
     }
     du=phDense(A,rhs);
    }else du=phTri(neg,neg.map((_,i)=>2+k*(z.e.c[i+1]+z.h.c[i+1])),neg,rhs);
    let a=Math.min(1,3/Math.max(...du.map(Math.abs)));
    for(;;){
     const y=[u[0],...du.map((v,i)=>u[i+1]+a*v),u[m]];
     if(state(y,bias).norm<z.norm){u.splice(0,m+1,...y);break}
     a/=2;labCheck(a>1e-8,phConvergence);
    }
   }
   labCheck(false,phConvergence);
  }
  let z=solve(0);
  const steps=Math.ceil(Math.abs(V)/.05);
  for(let j=1;j<=steps;j++){u[0]=Math.asinh(-Na/(2*ni))+V*j/(steps*vt);z=solve(V*j/(steps*vt))}
  const {e,h:p}=z,Jd=eps*rate/(m*h),left=e.J+p.J+Jd;
  const rows=u.map((w,i)=>({x:L*i/m,phi:w*vt,Fn:e.F[i],Fp:p.F[i],n:e.c[i],p:p.c[i]}));
  const faces=trGrid(m,i=>{
   const nDiff=phQ*muN*vt*(e.c[i+1]-e.c[i])/h,pDiff=-phQ*muP*vt*(p.c[i+1]-p.c[i])/h;
   const B=phBernoulli(u[i+1]-u[i]);
   const local=phQ*vt/h*B*(muN*(e.c[i+1]-e.c[i]*Math.exp(u[i+1]-u[i]))+muP*(p.c[i]-p.c[i+1]*Math.exp(u[i+1]-u[i])));
   return {x:L*(i+.5)/m,nDiff,pDiff,nDrift:e.J-nDiff,pDrift:p.J-pDiff,B,local};
  });
  const right=-faces.at(-1).local-Jd;
  return {rows,faces,history,Jn:e.J,Jp:p.J,Jd,left,right,balance:left+right,residual:z.norm};
 },
 view(r){return labMetrics({'Jn, A/cm²':r.Jn,Jp:r.Jp,Jd:r.Jd,'J₁':r.left,'J₂':r.right,'ΣJ':r.balance,'‖R‖∞':r.residual})+
 trProfile(r.rows,['phi','Fn','Fp'],'V, eV')+trProfile(r.rows,['n','p'])+trProfile(r.faces,['nDiff','nDrift','pDiff','pDrift'],'A/cm²')}
});
