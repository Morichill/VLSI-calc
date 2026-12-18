'use strict';
strings.devicePhysics='Физика приборов|Device physics|器件物理';
const physicsSheets=Object.create(null);
function physicsLab(sheet){physicsSheets[sheet.name+'Lab']={...sheet,physics:true}}
function physicsMenu(target){labMenu(target,physicsSheets)}
$('devicePhysics').onclick=()=>labSheet(physicsSheets.bandsLab);
const phQ=1.602176634e-19,phEps=8.8541878128e-14; // F/cm
const phTemp=['T','T, K',300,180,600];
const phLog=x=>Math.log10(Math.max(1e-300,x));
const phHarm=(a,b)=>2*a*b/(a+b);
function phTri(lower,diag,upper,rhs){
  const b=diag.slice(),d=rhs.slice();
  for(let i=1;i<b.length;i++){
    const f=lower[i]/b[i-1];
    b[i]-=f*upper[i-1];d[i]-=f*d[i-1];
  }
  for(let i=b.length-1;i>=0;i--)d[i]=(d[i]-(i<b.length-1?upper[i]*d[i+1]:0))/b[i];
  labCheck(d.every(Number.isFinite));return d;
}
const phConvergence='Нет сходимости. Уменьшите нагрузку или измените сетку.|No convergence. Reduce loading or change mesh.|未收敛。请降低负荷或调整网格。';
function phRoot(fn,lo,hi){
  const a=fn(lo),b=fn(hi);
  labCheck(a<=0&&b>=0,'Корень вне диапазона|Root outside bounds|根超出范围');
  for(let j=0;j<74;j++){
    const m=(lo+hi)/2;
    if(fn(m)<0)lo=m;else hi=m;
  }
  return (lo+hi)/2;
}
function phSi(T,N=0,narrow=0){
  const u=Math.log(Math.max(1,N)/1e17);
  const shift=N?narrow*.001*(u+Math.sqrt(u*u+.5)):0;
  const Eg=1.17-4.73e-4*T*T/(T+636)-shift;
  const states=2*(2*Math.PI*9.1093837e-31*depKB*T/(6.62607015e-34)**2)**1.5*1e-6;
  const Nc=states*6*.36**1.5,Nh=states*.49**1.5,Nl=states*.16**1.5,Nv=Nh+Nl;
  const ni=Math.sqrt(Nc*Nv)*Math.exp(-Eg/(2*trKB*T));
  return {Eg,shift,Nc,Nv,Nh,Nl,ni,states};
}
