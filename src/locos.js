'use strict';
const locosSheet={
 name:'locos',transport:true,title:'LOCOS|LOCOS|局部氧化',
 hint:'Тонкослойное приближение. Период полосковой маски, окно по центру. Перенос усреднён по толщине, реакция замедляется сжатием. Изгиб нитрида задан сглаженным подъёмом, напряжение релаксирует по Максвеллу. Длина клюва по 10% прироста в центре.|Thin-film approximation. Periodic strip with central opening. Depth-averaged transport, pressure retards reaction. Smoothed nitride lift and Maxwell stress relaxation. Beak at 10% of center growth.|薄膜近似，周期条形掩膜，中央开窗。厚度平均输运，压力抑制反应，氮化层抬升平滑，麦克斯韦应力松弛。鸟嘴长度以中心增量的 10% 界定。',
 fields:[['period','P, nm',2000,400,10000],['window','W, nm',800,100,8000],['pad','SiO₂, nm',18,2,100],['nitride','Si₃N₄, nm',120,10,500],
 ['rate','k, nm/min',4,.01,30],['D','D, nm²/min',1500,10,1e5],['lat','Dₓ / D',1,0,10],['time','t, min',30,1,240],
 ['eta','η, GPa·min',100,1,1e5],['factor','β, GPa⁻¹',2,0,20]],
 run({period,window,pad,nitride,rate,D,lat,time,eta,factor}){
   const n=201,h=period/n,x=trGrid(n,i=>(i-100)*h),dt=time/400;
   labCheck(window<period-6*h&&window>6*h);
   const mask=x.map(z=>Math.abs(z)>=window/2),stress=x.map(()=>0),X=x.map(()=>pad);
   let C,lift,velocity;
   const history=[];
   for(let j=0;j<=400;j++){
     const k=stress.map(s=>rate*Math.exp(-factor*s)),lateral=trGrid(n-1,i=>lat*D*(X[i]+X[i+1])/(2*h*h));
     // Steady balance of lateral diffusion, vertical feed through the oxide and interfacial consumption.
     const feed=X.map((v,i)=>mask[i]?0:D/v),b=feed.map((v,i)=>v+k[i]),rhs=feed.slice();
     for(let i=0;i<n-1;i++){
       const g=lateral[i];b[i]+=g;b[i+1]+=g;
       b[i+1]-=g*g/b[i];rhs[i+1]+=g*rhs[i]/b[i];
     }
     C=rhs;
     C[n-1]/=b[n-1];
     for(let i=n-2;i>=0;i--)C[i]=(C[i]+lateral[i]*C[i+1])/b[i];
     velocity=C.map((v,i)=>v*k[i]);
     const top=X.map(v=>.56*(v-pad)),bend=(nitride*.6)**2/h;
     lift=trAdvance(top.map((v,i)=>mask[i]?v:0),h,1,bend);
     if(j%10===0)history.push({t:j*dt,center:X[100],edge:X[mask.indexOf(false)-1]});
     if(j===400)break;
     for(let i=0;i<n;i++){
       const delta=dt*velocity[i];
       X[i]+=delta;
       const source=mask[i]?10*.56*velocity[i]/pad*Math.min(2,nitride/120):0;
       stress[i]=stress[i]*Math.exp(-10*dt/eta)+source*eta/10*(-Math.expm1(-10*dt/eta));
     }
   }
   const rows=x.map((z,i)=>({x:z*.001,oxide:X[i],Si:-.44*(X[i]-pad),top:pad+.56*(X[i]-pad),mask:mask[i]?pad+lift[i]+nitride:null,
     lift:mask[i]?lift[i]:0,pressure:stress[i],oxidant:C[i],growth:velocity[i]}));
   const cross=trJunction(x,X,pad+.1*(X[100]-pad));
   const beak=lat===0?0:Math.max(0,(cross??period/2)-window/2);
   return {rows,beak,lost:2*beak,active:Math.max(0,period-window-2*beak),history,h};
 },
 view(r){
   const x=i=>40+720*i/r.rows.length,yScale=205/(Math.max(...r.rows.map(q=>q.mask||q.top))-Math.min(...r.rows.map(q=>q.Si)));
   const y=v=>245-(v-r.rows[100].Si)*yScale;
   const bars=r.rows.map((q,i)=>{
     const rect=(a,b,color)=>'<rect x="'+x(i)+'" y="'+y(b)+'" width="3.7" height="'+(y(a)-y(b))+'" fill="'+color+'"/>';
     return rect(r.rows[100].Si-10/yScale,q.Si,'#445975')+rect(q.Si,q.top,'#6bbfd9')+(q.mask?rect(Math.max(q.top,q.mask-r.input.nitride),Math.max(q.top,q.mask),'#c78026'):'');
   });
   return labMetrics({'Δx, nm':r.h,'L, nm':r.beak,'ΔW, nm':r.lost,'W (active), nm':r.active,'Δh, nm':Math.max(...r.rows.map(q=>q.lift))})+
     '<svg viewBox="0 0 800 265" width="100%"><text x="40" y="20">Si · SiO₂ · Si₃N₄</text>'+bars.join('')+'</svg>'+
     trProfile(r.rows,['oxide','lift','Si'],'nm')+trProfile(r.rows,[['oxidant','C/C₀'],['pressure','p, GPa']],'C/C₀, p');
 }
};
