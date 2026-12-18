'use strict';
let nqLastLight=null;
// TE slab. Fourier reduction of the transverse Bloch stencil, split-field
// matched layers in z. Time unit Δz/c, magnetic field scaled by Z₀.
function nqYee(p,empty){
 const {cells,dx,w,C,phase,index,wp,w0,gamma}=p;
 const dt=C,omega=2*Math.PI*dx/w,kt=2*Math.sin(phase*dx/(2*w));
 const start=84,stop=start+cells,n=stop+start,arr=()=>new Float64Array(n);
 const E=arr(),Ez=arr(),Ex=arr(),H=arr(),G=arr(),J=arr(),P=arr(),peak=arr();
 const sigma=i=>.7*(Math.max(0,28.5-i,i-(n-29.5))/28)**3;
 const coeff=offset=>Float64Array.from(E,(_,i)=>1/(1+sigma(i+offset)*dt/2));
 const a=coeff(0),b=coeff(.5);
 const freq=trGrid(31,i=>omega*(.8+i/75));
 const monitors=freq.map(()=>[ncZero.slice(),ncZero.slice(),ncZero.slice(),ncZero.slice()]);
 const field=trGrid(cells,()=>[0,0]);
 const steps=Math.ceil((17*w/dx+8*cells*index+200)/dt);
 const damp=gamma*omega*dt/2;
 for(let j=0;j<steps;j++){
  const t=j*dt;
  for(let i=0;i<n-1;i++){
   H[i]=(2*b[i]-1)*H[i]+b[i]*dt*(E[i]-E[i+1]);
   G[i]+=dt*kt*E[i];
  }
  for(let m=0;m<freq.length;m++){
   const u=freq[m],v=monitors[m];
   for(let q=0;q<4;q++){
    const i=q<2?64:stop+20,x=q%2?(H[i-1]+H[i])/2:E[i],arg=u*(t+(q%2)*dt/2);
    v[q][0]+=x*Math.cos(arg);v[q][1]+=x*Math.sin(arg);
   }
  }
  const re=Math.cos(omega*t),im=Math.sin(omega*t);
  for(let i=1;i<n-1;i++){
   const film=!empty&&i>=start&&i<stop;
   let eps=1;
   if(film){
    eps=index*index;
    const v=field[i-start];v[0]+=E[i]*re;v[1]+=E[i]*im;
    J[i]=((1-damp)*J[i]+dt*omega**2*(wp**2*E[i]-w0**2*P[i]))/(1+damp);
    P[i]+=dt*J[i];
   }
   Ez[i]=(2*a[i]-1)*Ez[i]+a[i]*dt*(H[i-1]-H[i]-J[i])/eps;
   Ex[i]-=dt*kt*G[i]/eps;E[i]=Ez[i]+Ex[i];peak[i]=Math.max(peak[i],Math.abs(E[i]));
  }
  const u=omega*(t+dt)-30;
  Ez[44]+=Math.exp(-u*u/50)*Math.cos(u)*dt;
  E[44]=Ez[44]+Ex[44];
 }
 return {freq,monitors,field,steps,peak:Array.from(peak.slice(start,stop))};
}
nanoLab({name:'yeeFilm',title:'Нанофотоника FDTD|Nanophotonics FDTD|纳米光子 FDTD',
 hint:'Плоский резонатор в воздухе. Одна поперечная мода Блоха с фазой φ за период λ₀. C=cΔt/Δz. ωp, ωr, γ в единицах частоты источника. ωr=0 даёт Друде. Поток нормирован по пустой ячейке. Карта на λ₀ доступна в окне фотоэлемента.|Planar cavity in air. One transverse Bloch mode, phase φ per period λ₀. C=cΔt/Δz. ωp, ωr and γ relative to source frequency. ωr=0 gives Drude. Flux normalized to empty cell. Map at λ₀ available in solar cell lab.|空气中平面谐振腔，单横向布洛赫模式，每周期 λ₀ 相位 φ。C=cΔt/Δz。ωp、ωr、γ 以源频率为单位。ωr=0 为德鲁德模型。通量按空网格归一化。λ₀ 吸收分布可传给光伏窗口。',
 fields:[['cells','N',60,6,180],['dx','Δz, nm',5,1,20],['w','λ₀, nm',600,300,1800],['C','C',.6,.25,.7071],['phase','φ, rad',0,-3.14,3.14],['index','n∞',2,1,4],['wp','ωp',.55,0,2],['w0','ωr',1.5,0,3],['gamma','γ',.2,.01,2]],
 run(p){
  nqLastLight=null;
  const {w,dx,cells,index,wp,w0,gamma,phase}=p;
  labCheck(Number.isInteger(cells)&&w/dx>=24*index&&w/dx<=350,'Требуется 24 n∞ ≤ λ₀/Δz ≤ 350 и целое N.|Require 24 n∞ ≤ λ₀/Δz ≤ 350 and integer N.|要求 24 n∞ ≤ λ₀/Δz ≤ 350 且 N 为整数。');
  const ref=nqYee(p,true),sim=nqYee(p,false);
  const rows=sim.freq.map((u,i)=>{
   const [e,h,f,g]=sim.monitors[i],[ei,hi]=ref.monitors[i],input=nqDot(ei,hi);
   labCheck(input>0,phConvergence);
   const R=-nqDot(ncMinus(e,ei),ncMinus(h,hi))/input,T=nqDot(f,g)/input;
   const v=u/sim.freq[15],l=w/v;
   const [a,b]=ncPlus([index**2,0],ncDiv([wp**2,0],[w0**2-v*v,-gamma*v]));
   const n=Math.sqrt((Math.hypot(a,b)+a)/2),k=b/(2*n);
   const tmm=nqOptics([[cells*dx,n,k]],l,Math.asin(phase/(2*Math.PI*v))*180/Math.PI,1,'s');
   return {l,R,T,A:1-R-T,Rtm:tmm.R,Ttm:tmm.T,incident:input,epsIm:b};
  });
  const point=rows[15];
  const field=sim.field.map((v,i)=>{
   const I=ncAbs(v)/point.incident;
   return {z:(i+.5)*dx,I,peak:sim.peak[i],absorption:I*point.epsIm*sim.freq[15]};
  });
  const absorbed=trSum(field.map(v=>v.absorption));
  labCheck(rows.every(q=>Math.abs(q.R)+Math.abs(q.T)<2)&&Number.isFinite(absorbed),phConvergence);
  nqLastLight={field,w,dx,absorbed,R:point.R};
  return {rows,field,absorbed,point,steps:sim.steps,dt:p.C*dx/299.792458};
 },
 view(r){const a=r.point;return labMetrics({'Δt, fs':r.dt,'N t':r.steps,R:a.R,T:a.T,A:a.A,'ΣAᵢ':r.absorbed,'ΔR':a.R-a.Rtm,'ΔT':a.T-a.Ttm})+
 depCurve(r.rows,'l',['R','Rtm','T','Ttm'],'nm','1',r.input.w)+depCurve(r.field,'z',['I','peak'],'nm','1')+depCurve(r.field,'z',['absorption'],'nm','Aᵢ')}
});
