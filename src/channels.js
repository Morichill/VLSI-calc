'use strict';
const channelsSheet={
 name:'channels',implant:true,title:'Каналы|Channeling|沟道',
 hint:'Кубический кристалл, нормаль [001]. Учебная модель. Углы захвата ∝ E⁻¹ᐟ². Доля длинного пробега учитывает тепловое смещение u, аморфную долю A и выживание до Rp. Карта доли хвоста по наклону и азимуту.|Cubic crystal, [001] normal. Teaching model. Capture angles ∝ E⁻¹ᐟ². Tail fraction includes thermal displacement u, amorphous fraction A and survival to Rp. Map shows tail vs tilt and azimuth.|立方晶体，[001] 法向。教学模型。临界角 ∝ E⁻¹ᐟ²。尾部分数考虑热位移 u、非晶比例 A 和到达 Rp 的概率。显示倾角与方位角分布。',
 fields:[['E','E, keV',100,1,5000],['theta','θ, °',0,0,90],['az','φ, °',22,0,360],['axis','ψₐ (100 keV), °',1.8,.01,10],['plane','ψₚ (100 keV), °',.5,.01,10],
 ['u','u, Å',.075,0,2],['A','A',0,0,1],['L','L, µm',.8,.001,100],['R','Rp, µm',.3,.001,100],['s','σ, µm',.07,.001,10]],
 run({E,theta,az,axis,plane,u,A,L,R,s}){
   const dirs=[],rad=Math.PI/180;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
     if((i||j||k)<=0)continue;
     dirs.push([i,j,k]);
   }
   const ax=axis*Math.sqrt(100/E),pl=plane*Math.sqrt(100/E);
   const survive=Math.exp(-R/L),active=(1-A)*Math.exp(-.5*(u/.15)**2);
   function capture(t,p){
     const angles=dirs.map(([i,j,k])=>{
       const dot=Math.abs((Math.sin(t*rad)*(i*Math.cos(p*rad)+j*Math.sin(p*rad))+k*Math.cos(t*rad))/Math.hypot(i,j,k));
       const angle=Math.acos(Math.min(1,dot))/rad;
       return {hkl:[i,j,k].join(' '),axis:angle,plane:90-angle};
     });
     const a=Math.min(...angles.map(q=>q.axis)),b=Math.min(...angles.map(q=>q.plane));
     const trapped=active*Math.max(.8*Math.exp(-.5*(a/ax)**2),.35*Math.exp(-.5*(b/pl)**2));
     return {angles,trapped,fraction:trapped*survive};
   }
   const q=capture(theta,az),map=[];
   for(let t=0;t<=90;t+=2)for(let p=0;p<=360;p+=5)map.push(capture(t,p).fraction);
   const gaussian=(x,m,d)=>Math.exp(-.5*((x-m)/d)**2)/(d*Math.sqrt(2*Math.PI)*tiltCDF(m/d));
   const rows=Array.from({length:601},(_,i)=>{
     const x=i*(2*R+9*s)/600,bulk=(1-q.fraction)*gaussian(x,R,s),tail=q.fraction*gaussian(x,2*R,1.8*s);
     return {x,bulk,tail,total:bulk+tail};
   });
   return {...q,ax,pl,rows,map,survive};
 },
 view(r){
   return labMetrics({'ψₐ, °':r.ax,'ψₚ, °':r.pl,'P₀':r.trapped,'P(L)':r.survive,'P (tail)':r.fraction})+
     labPlot(r.rows,'x',[['bulk','Rp'],['tail','2Rp'],['total','Σ']],'x, µm','f, µm⁻¹')+
     implantMap(r.map,73,46,'P · φ → 0…360° · θ ↓ 0…90°')+
     '<table><tr><th>h k l</th><th>[hkl] °</th><th>(hkl) °</th></tr>'+r.angles.map(v=>'<tr><td>'+v.hkl+'</td><td>'+labNumber(v.axis,5)+(v.axis<=r.ax?' ✓':'')+'</td><td>'+labNumber(v.plane,5)+(v.plane<=r.pl?' ✓':'')+'</td></tr>').join('')+'</table>';
 }
};
