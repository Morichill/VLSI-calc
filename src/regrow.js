'use strict';
function amorphousRegions(phase,nx){
  const seen=phase.slice();
  let regions=0;
  for(let k=0;k<seen.length;k++)if(!seen[k]){
    regions++;
    const stack=[k];seen[k]=1;
    while(stack.length){
      const i=stack.pop();
      for(const j of [i-nx,i+nx,i%nx?i-1:-1,(i+1)%nx?i+1:-1])
        if(seen[j]===0){seen[j]=1;stack.push(j)}
    }
  }
  return regions;
}
const regrowSheet={
 name:'regrow',transport:true,title:'Рекристаллизация|Regrowth|再结晶',
 hint:'a-Si толщиной a на c-Si. Поверхность сверху. Скорость v₀ при 873 K для (100), примесь C усиливает её. k — равновесный захват, vᴅ — скорость обмена. N случайных зародышей с заданным зерном генератора. Второй шаг уменьшает только остаточные дефекты с временем τ.|a-Si thickness a on c-Si, surface at top. (100) speed v₀ at 873 K enhanced by dopant C. Equilibrium trapping k, exchange speed vᴅ. N random nuclei with fixed seed. Second step only removes residual defects with lifetime τ.|晶硅上非晶层厚 a，表面在上。873 K (100) 速度 v₀，杂质 C 加速。平衡俘获 k，交换速率 vᴅ。固定种子的 N 个随机晶核。第二步只消除寿命为 τ 的残余缺陷。',
 fields:[['a','a, nm',100,1,1000],['T','T, K',873,700,1200],['v0','v₀, nm/s',1,.01,100],['E','E, eV',2.7,.1,5],['ori','Si',[['100','(100)'],['110','(110)'],['111','(111)']]],['C','C, cm⁻³',1e19,0,1e21],['k','k',.4,0,1],['vd','vᴅ, nm/s',2,.01,100],['t','t, s',45,0,1e5],['N','N',12,0,100],['seed','Seed',47,1,1e6],['tau','τ, s',30,.01,1e5],['next','Δt₂, s',10,0,1e5]],
 run({a,T,v0,E,ori,C,k,vd,t,N,seed,tau,next}){
   labCheck(Number.isInteger(N)&&Number.isInteger(seed));
   const v=v0*Math.exp(E/trKB*(1/873-1/T))*({'100':1,'110':.6,'111':.25}[ori])*(1+2*C/(1e20+C));
   const nx=90,ny=45,d=a/ny,finish=a/v,capture=(k+v/vd)/(1+v/vd);
   const random=()=> (seed=seed*16807%2147483647)/2147483647;
   const births=trGrid(N,()=>({x:random()*nx,y:random()*ny,born:random()*finish})).sort((a,b)=>a.born-b.born);
   const nuclei=[];
   function arrival(x,y){
     let time=Infinity;
     for(const q of nuclei)time=Math.min(time,q.born+Math.hypot(q.x-x,q.y-y)*d/(.7*v));
     return time;
   }
   for(const q of births)if(q.born<Math.min((ny-q.y)*d/v,arrival(q.x,q.y)))nuclei.push(q);
   let end=0,SPE=0,poly=0,defects=0;
   const phase=trGrid(nx*ny,i=>{
     const j=Math.floor(i/nx),planar=(ny-j)*d/v,grain=arrival(i%nx+.5,j+.5),at=Math.min(planar,grain);
     end=Math.max(end,at);
     if(at>t)return 0;
     const epitaxy=planar<=grain;
     defects+=(epitaxy?1e18:1e19)*Math.exp(-(t-at)/tau)/(nx*ny);
     if(epitaxy)SPE++;else poly++;
     return epitaxy?1:2;
   });
   SPE/=nx*ny;poly/=nx*ny;
   const rows=trGrid(ny,i=>{
     const line=phase.slice(i*nx,(i+1)*nx),spe=line.filter(z=>z===1).length/nx,amorphous=line.filter(z=>!z).length/nx;
     return {x:(i+.5)*d*.001,spe,amorphous,poly:1-spe-amorphous,trapped:spe*C*capture};
   });
   return {rows,phase,nx,ny,end,finish,v,front:Math.max(0,a-t*v),SPE,poly,islands:amorphousRegions(phase,nx),capture,dose:SPE*C*capture*a*1e-7,defects,after:defects*Math.exp(-next/tau)};
 },
 view(r){return labMetrics({'v, nm/s':r.v,'a-Si, nm (1D)':r.front,'SPE, s':r.finish,'100%, s':r.end,'SPE':r.SPE,'poly':r.poly,'a-Si (N)':r.islands,'k(v)':r.capture,'Q SPE, cm⁻²':r.dose,'D₁, cm⁻³':r.defects,'D₂, cm⁻³':r.after})+
 implantMap(r.phase,r.nx,r.ny,'0 · a-Si     1 · SPE     2 · poly-Si')+trProfile(r.rows,['spe','amorphous','poly'],'1')+trProfile(r.rows,['trapped'])}
};
