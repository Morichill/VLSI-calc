'use strict';
coatingLab({
 name:'trench',title:'Заполнение траншей|Trench fill|沟槽填充',
 hint:'Щель шириной W. s — прилипание, f — доля переизлучения, b — усиление роста снизу. Видимость для косинусного потока и стационарная кнудсеновская диффузия в начальной геометрии. После закрытия перенос прекращается. Объём дан на 1 мкм длины. Карта для длительного роста, 0 — пора, 1 — шов, 2 — заполнение снизу.|Slit width W. Sticking s, re-emission f, bottom enhancement b. Cosine visibility and steady Knudsen diffusion on initial geometry. Transport stops at closure. Volume per 1 µm length. Long-time map, 0 void, 1 seam, 2 bottom-up.|槽宽 W。黏附 s，再发射 f，底部增强 b。初始几何下余弦可见度和稳态克努森扩散，封口后停止。按 1 µm 长度计算体积。长时间图 0 空洞，1 接缝，2 自下而上。',
 fields:[['W','W, nm',100,2,5000],['AR','AR',3,.1,30],['s','s',.1,.0001,1],['f','f',.75,0,1],['b','b',2,1,100],['rate','v, nm/s',1,.001,100],['t','t, s',80,0,1e5],['tol','Шов, нм|Seam, nm|接缝 nm',1,0,20]],
 run({W,AR,s,f,b,rate,t,tol}){
   labCheck(tol<W);
   const n=120;
   function solve(ar,boost,time,detail){
     const H=W*ar,alpha=Math.sqrt(3*s/4),mixed=(1-s)*f;
     // Closed end solution of c'' = (alpha/W)^2 c, c(0)=1, c'(H)=0.
     function transport(z){
       const visibility=1/Math.sqrt(1+4*(z/W)**2);
       const kn=Math.cosh(alpha*(H-z)/W)/Math.cosh(alpha*ar);
       return {visibility,kn,ratio:(1-mixed)*visibility+mixed*kn};
     }
     const bottomRate=rate*boost*transport(H).ratio;
     const pinch=W/(2*rate),fill=H/bottomRate,stop=Math.min(time,pinch,fill),open=Math.max(0,H-stop*bottomRate);
     const rows=[];let maxGap=0,volume=0;
     for(let i=0;i<n;i++){
       const z=i*H/n,flow=transport(z),side=rate*stop*flow.ratio,gap=Math.max(0,W-2*side);
       const dz=Math.max(0,Math.min(open-z,H/n));
       if(dz>0){
         const right=Math.max(0,W-2*rate*stop*transport(z+dz).ratio);
         maxGap=Math.max(maxGap,right);volume+=dz*(gap+right)/2;
       }
       if(detail)rows.push({z,...flow,side,gap:dz>0?gap:0});
     }
     const state=time<Math.min(pinch,fill)?-1:fill<=pinch?2:maxGap<=tol?1:0;
     return {rows,H,state,pinch:fill<=pinch?null:pinch,fill:fill<=pinch?fill:null,open,volume:volume*1e-6,void:state===0?volume*1e-6:0,
       ratio:bottomRate/rate,barrier:Math.min(rate*stop*transport(H).ratio,bottomRate*stop)};
   }
   const map=trGrid(31*21,i=>solve(.1+(i%31)*.33,41-2*Math.floor(i/31),Infinity,false).state);
   return {...solve(AR,b,t,true),map};
 },
 view(r){const phases=['Открыта|Open|未封口','Пора|Void|空洞','Шов|Seam|接缝','Заполнена|Filled|填满'];
   return labMetrics({[labText('Сечение|Section|截面')]:labText(phases[1+r.state]),'vᵦ/v':r.ratio,'hmin, nm':r.barrier,'t×, s':r.pinch,'t↑, s':r.fill,'V, µm³':r.volume,'V₀, µm³':r.void})+
     depCurve(r.rows,'z',['visibility','kn','ratio'],'z, nm','1')+depCurve(r.rows,'z',['side','gap'],'z, nm','nm',r.open)+
     implantMap(r.map,31,21,'AR → 0.1 … 10      b ↓ 41 … 1')}
});
