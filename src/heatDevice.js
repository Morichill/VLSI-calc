'use strict';
physicsLab({name:'heatDevice',title:'Саморазогрев|Self-heating|自热',
 hint:'Пластина Si, заданный ток, теплоизоляция слева и корпус справа. Поворот главной оси теплопроводности на θ. Подвижность пропорциональна T⁻²·³. Тепло рекомбинации выделяется в первой четверти слоя. Z оценивается по начальной мощности ступени. Потеря устойчивости означает неположительную жёсткость линеаризованной тепловой задачи. Предел модели 900 K.|Current-driven Si slab insulated on left, package on right. Principal conductivity axis rotated by θ. Mobility scales as T⁻²·³. Recombination heat in first quarter. Z uses initial step power. Instability indicates loss of positive definiteness of linearized thermal stiffness. Model limited to 900 K.|恒流硅片，左侧绝热，右侧封装散热。导热主轴旋转 θ。迁移率正比于 T⁻²·³。复合热在前四分之一层释放。Z 以初始阶跃功率计算。线性化热刚度失去正定性时判断为失稳。模型上限 900 K。',
 fields:[['T','T₀, K',300,200,500],['L','L, µm',100,1,1000],['area','S, mm²',1,.01,1000],['K1','κ₁, W/(m K)',148,1,500],['K2','κ₂, W/(m K)',90,1,500],['angle','θ, °',0,0,90],['Rth','Rth, K/W',5,.01,1e4],['Cp','Cp₃₀₀, J/(kg K)',700,100,3000],['beta','β, K⁻¹',.001,0,.003],['N','n, cm⁻³',1e16,1e14,1e20],['mu','µ₃₀₀, cm²/(V s)',1200,1,1600],['J','J, A/cm²',100,0,1e5],['R','R, cm⁻³/s',1e21,0,1e27],['end','t, ms',10,.001,1e4]],
 run({T,L,area,K1,K2,angle,Rth,Cp,beta,N,mu,J,R,end}){
  const n=40,A=area*1e-6,h=L*1e-6/n,vol=A*h;
  const k=K2+(K1-K2)*Math.cos(angle*Math.PI/180)**2,g=k*A/h,base=1/(Rth+.5/g);
  const off=trGrid(n,()=>-g),diag=trGrid(n,i=>(i?g:0)+(i===n-1?base:g));
  const mobility=t=>mu*(300/t)**2.3;
  const joule=t=>1e6*vol*J*J/(phQ*N*mobility(t));
  const recomb=(t,i)=>i<n/4?1e6*vol*R*phQ*phSi(t).Eg:0;
  const heat=(t,i)=>joule(t)+recomb(t,i),capacity=t=>Cp*(1+beta*(t-300));
  const cold=trGrid(n,()=>T),P0=trSum(cold.map(heat));
  function stable(y){
   let pivot=0;
   for(let i=0;i<n;i++){
    const t=y[i],derivative=(heat(t+.01,i)-heat(t-.01,i))/.02;
    pivot=diag[i]-derivative-(i?g*g/pivot:0);
    if(pivot<=0)return false;
   }
   return true;
  }
  // Solve for temperature rise with a secant heat capacity (integrated linear Cp).
  function solve(old,dt){
   let y=old;
   for(let j=0;j<500;j++){
    if(!stable(y))return {status:'unstable',y};
    const mass=y.map((t,i)=>dt?2330*vol*capacity((t+old[i])/2)/dt:0);
    const rhs=y.map((t,i)=>heat(t,i)+mass[i]*(old[i]-T));
    const next=phTri(off,diag.map((v,i)=>v+mass[i]),off,rhs).map(d=>T+d);
    if(!stable(next))return {status:'unstable',y};
    if(next[0]>900)return {status:'limit',y};
    if(next.every((t,i)=>Math.abs(t-y[i])<1e-9))return {status:'ok',y:next};
    y=next;
   }
   return {status:'slow',y};
  }
  const {status,y}=solve(cold,0),ok=status==='ok';
  const Pj=trSum(y.map(joule)),Pr=trSum(y.map(recomb)),out=base*(y.at(-1)-T);
  const peak=Math.max(...y),hot=(y.indexOf(peak)+.5)*L/n;
  const rows=y.map((t,i)=>({x:(i+.5)*L/n,T:t,Cp:capacity(t),mu:mobility(t),PJ:joule(t),PR:recomb(t,i)}));
  const transient=[{t:0,Tmax:T,Z:0}];
  if(ok){
   let prev=cold;
   for(let j=1;j<=120;j++){
    const t=end*(j/120)**3,z=solve(prev,(t-transient.at(-1).t)*.001);
    labCheck(z.status==='ok',phConvergence);prev=z.y;
    const Tmax=Math.max(...prev);
    transient.push({t,Tmax,Z:P0?(Tmax-T)/P0:null});
   }
  }
  return {rows,transient,k,status,P0,Pj,Pr,out:ok?out:null,peak:ok?peak:null,hot:ok?hot:null,balance:ok?Pj+Pr-out:null};
 },
 view(r){
  const labels={unstable:'Тепловая неустойчивость|Thermally unstable|热不稳定',limit:'Выход за 900 K|Above 900 K|超过 900 K',slow:phConvergence};
  if(r.status!=='ok')return '<h3>'+labText(labels[r.status])+'</h3>'+labMetrics({'P₀, W':r.P0})+trProfile(r.rows,['T'],labText('Итерация, K|Iterate, K|迭代, K'));
  return labMetrics({'κ, W/(m K)':r.k,'PJ, W':r.Pj,'PR, W':r.Pr,'Pout, W':r.out,'ΔP, W':r.balance,'Tmax, K':r.peak,'x, µm':r.hot})+
   trProfile(r.rows,['T'],'K',r.hot)+depCurve(r.transient,'t',['Tmax'],'ms','K')+(r.P0?depCurve(r.transient,'t',['Z'],'ms','K/W'):'');
 }
});
