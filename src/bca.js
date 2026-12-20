'use strict';
// ZBL, r in Å and E in eV. Integrate the classical deflection from the turning point.
function zblAngle(E,b,Z,M,targetZ=14,targetM=28){
  const a=.4685/(Z**.23+targetZ**.23),scale=14.399645*Z*targetZ*(M+targetM)/(E*targetM);
  function radial(r){
    const x=r/a,phi=.18175*Math.exp(-3.1998*x)+.50986*Math.exp(-.94229*x)+.28022*Math.exp(-.4029*x)+.02817*Math.exp(-.20162*x);
    return 1-(b/r)**2-scale*phi/r;
  }
  let lo=b,hi=b+1;
  while(radial(hi)<0)hi*=2;
  for(let i=0;i<32;i++){
    const m=(lo+hi)/2;if(radial(m)>0)hi=m;else lo=m;
  }
  const n=24;
  let sum=0;
  for(let j=0;j<n;j++){
    const t=(j+.5)/n;
    sum+=2*t/Math.sqrt(radial(hi/(1-t*t)));
  }
  return Math.max(0,Math.PI-2*b*sum/(hi*n));
}
const bcaSheet={
 name:'bca',implant:true,title:'Каскады BCA|BCA cascades|二元碰撞级联',
 hint:'Аморфный Si. Случайный свободный пробег, ZBL, постоянное электронное торможение S. Энергия отдачи выше Ecut запускает вторичные треки. Остаток ниже порога условно отнесён к ядерным потерям. Стандартная ошибка среднего по 8 пакетам. Показаны первые 8 деревьев.|Amorphous Si. Random free paths, ZBL, constant electronic stopping S. Recoils above Ecut are tracked. Subthreshold residual energy assigned to nuclear losses. Mean error from 8 batches. First 8 trees shown.|非晶硅。随机自由程、ZBL、恒定电子阻止 S。跟踪高于 Ecut 的反冲，阈下剩余能量计入核损失。8 组均值标准误，显示前 8 棵级联树。',
 fields:[['ion','Ion',[['B','¹¹B'],['P','³¹P'],['As','⁷⁵As']]],['E','E, eV',1000,100,10000],['count','N / 8',12,2,64],['seed','Seed',117,1,2147483646],
 ['cut','Ecut, eV',25,10,80],['S','S, eV/Å',6,1,100],['b','bₘₐₓ, Å',1.6,.4,2.4]],
 run({ion,E,count,seed,cut,S,b,damage}){
   labCheck(Number.isInteger(seed)&&Number.isInteger(count));
   const [Z,M]={B:[5,11],P:[15,31],As:[33,75]}[ion];
   const free=1/(.05*Math.PI*b*b),batches=[],tracks=[],stops=[],deposits=[];
   let nuclear=0,electronic=0,escaped=0,recoils=0,events=0;
   for(let j=0;j<8;j++){
     let state=(seed+104729*j)%2147483647||1;
     const rng=()=>(state=state*16807%2147483647)/2147483647;
     let sum=0;
     for(let p=0;p<count;p++){
       const start=deposits.length;
       const queue=[{x:0,z:0,u:[0,0,1],energy:E,primary:true}];
       while(queue.length){
         let {x,z,u,energy,primary}=queue.pop();
         const m=primary?M:28,track=j*count+p<8?[[x,z]]:null;
         while(energy>cut){
           labCheck(++events<=300000,'Сократите N или E.|Reduce N or E.|请减小 N 或 E。');
           const step=Math.min(-free*Math.log(rng()),(energy-cut)/S),exit=u[2]<0?-z/u[2]:Infinity;
           const distance=Math.min(step,exit);
           x+=u[0]*distance;z+=u[2]*distance;
           electronic+=distance*S;energy-=distance*S;
           if(track)track.push([x,z]);
           if(exit<=step){escaped+=energy;energy=0;z=0;break}
           if(energy<=cut+1e-9)break;
           const impact=b*Math.sqrt(rng()),chi=zblAngle(energy,impact,primary?Z:14,m);
           const phi=2*Math.PI*rng(),rho=Math.hypot(u[0],u[1]);
           const v=rho>1e-12?[-u[1]/rho,u[0]/rho,0]:[1,0,0];
           const w=[-u[2]*v[1],u[2]*v[0],u[0]*v[1]-u[1]*v[0]];
           const side=v.map((a,i)=>a*Math.cos(phi)+w[i]*Math.sin(phi));
           const recoil=energy*4*m*28/(m+28)**2*Math.sin(chi/2)**2;
           const rotate=t=>u.map((a,i)=>a*Math.cos(t)+side[i]*Math.sin(t));
           if(recoil>cut){
             queue.push({x,z,u:rotate(chi/2-Math.PI/2),energy:recoil,primary:false});recoils++;
           }else{nuclear+=recoil;deposits.push({z,e:recoil})}
           u=rotate(Math.atan2(28*Math.sin(chi),m+28*Math.cos(chi)));
           energy-=recoil;
         }
         nuclear+=energy;if(energy>0)deposits.push({z,e:energy});
         if(track)tracks.push({primary,track});
         if(primary){sum+=z;stops.push({z,escaped:energy===0&&z===0})}
       }
       if(damage)damage.push(deposits.splice(start));
       else deposits.length=start;
     }
     batches.push(sum/count);
   }
   const N=count*8,mean=batches.reduce((a,b)=>a+b)/8,stderr=Math.sqrt(batches.reduce((s,x)=>s+(x-mean)**2,0)/56);
   const width=Math.max(1,...stops.map(r=>r.z))/50;
   const rows=Array.from({length:50},(_,i)=>({z_A:width*(i+.5),count:0}));
   for(const v of stops)if(!v.escaped)rows[Math.min(49,Math.floor(v.z/width))].count++;
   return {rows,N,events,tracks,recoils,stops,mean,stderr,batches,nuclear:nuclear/N,electronic:electronic/N,escaped:escaped/N};
 },
 view(r){
   const pts=r.tracks.flatMap(t=>t.track);
   const mx=pts.reduce((a,p)=>Math.max(a,Math.abs(p[0])),1),mz=pts.reduce((a,p)=>Math.max(a,p[1]),1);
   return labMetrics({'N':r.N,'Rp ± SE, Å':labNumber(r.mean,5)+' ± '+labNumber(r.stderr,4),'Eₙ, eV':r.nuclear,'Eₑ, eV':r.electronic,'E↑, eV':r.escaped,'N₂':r.recoils})+
    '<svg viewBox="0 0 760 260" width="100%"><text x="20" y="18">x = ±'+labNumber(mx,4)+' Å · z ↓ 0 … '+labNumber(mz,4)+' Å</text>'+
    r.tracks.map(v=>'<polyline points="'+v.track.map(([x,z])=>(380+330*x/mx)+','+(29+215*z/mz)).join(' ')+'" stroke="'+(v.primary?'#1058a3':'#c25d1c')+'" fill="none" stroke-width="'+(v.primary?2:1)+'"/>').join('')+'</svg>'+
    labPlot(r.rows,'z_A',[['count','N']],'z, Å','N');
 }
};
