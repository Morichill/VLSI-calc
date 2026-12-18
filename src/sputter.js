'use strict';
coatingLab({
 name:'sputter',title:'Магнетрон|Magnetron|磁控溅射',
 hint:'Мишень Cu радиусом 60 мм, пластина 100 мм. r и σ задают дорожку. Энергии Томпсона до 100 эВ, Ar при 300 K. Изотропное рассеяние с потерей 40 % энергии. Смещение Uᵦ действует на ионную долю f. AR — глубина щели к ширине. Yᵣ — выход повторного распыления при 100 эВ сверх порога 20 эВ.|Cu target radius 60 mm, wafer radius 100 mm. Track r, σ. Thompson energies up to 100 eV. Isotropic Ar scattering at 300 K, 40% energy loss. Bias Uᵦ acts on ion fraction f. Slit aspect ratio AR. Yᵣ is resputter yield 100 eV above a 20 eV threshold.|铜靶半径 60 mm，晶圆半径 100 mm。跑道 r、σ。汤普森能谱上限 100 eV。300 K 氩气各向同性散射损失 40% 能量。偏压作用于离子比例 f。AR 为槽深宽比。Yᵣ 为高于阈值 20 eV 再增加 100 eV 的反溅射产额。',
 fields:[['r','r, mm',37,5,55],['s','σ, mm',6,1,30],['H','H, mm',65,5,120],['P','P, W',300,0,5000],['U','U, V',400,100,1000],['p','Ar, Pa',.15,0,2],['reactive','O₂, Pa',.01,0,1],['bias','−Uᵦ, V',60,0,500],['f','f',.2,0,1],['Y','Yᵣ',.4,0,2],['AR','AR',2,.1,30],['seed','Seed',31,1,1e6]],
 run({r,s,H,P,U,p,reactive,bias,f,Y,AR,seed}){
   const random=depRand(seed),N=15000;
   const lambda=p?1e3*depKB*300/(Math.SQRT2*Math.PI*(3.4e-10)**2*p):null;
   const poisoned=reactive/(reactive+.02*(1+P/300)),source=P/U/1.602176634e-19*1.8*(1-.8*poisoned);
   const rows=trGrid(60,i=>({r:i+.5,erosion:trGauss(i+.5,r,s),sent:0,landed:0,net:0}));
   const spectrum=trGrid(50,i=>({E:2*i+1,count:0})),angles=trGrid(45,i=>({deg:2*i+1,count:0}));
   const weights=rows.map(q=>q.r*q.erosion),total=trSum(weights);
   let hits=0,lost=0,collisions=0,bottom=0,side=0,back=0,capped=0;
   for(let i=0;i<N;i++){
     let j=0,w=random()*total;
     while(j<59&&w>weights[j])w-=weights[j++];
     const band=rows[j];band.sent++;
     let x=band.r,y=0,z=0,mu=Math.sqrt(random()),phi=2*Math.PI*random();
     const u=Math.sqrt(random())*100/103.5;
     let E=3.5*u/(1-u);
     spectrum[Math.floor(E/2)].count++;
     const ion=random()<f;
     for(let step=0;step<=512;step++){
       if(step===512){capped++;break}
       const plane=mu>0?(H-z)/mu:-z/mu,path=lambda?-lambda*Math.log(random()):Infinity;
       const d=Math.min(plane,path),l=d*Math.sqrt(1-mu*mu);
       x+=l*Math.cos(phi);y+=l*Math.sin(phi);z+=d*mu;
       if(Math.hypot(x,y)>130)break;
       if(path<plane){collisions++;mu=2*random()-1;phi=2*Math.PI*random();E*=.6;continue}
       if(mu<=0){back++;break}
       if(Math.hypot(x,y)>100)break;
       const energy=E+(ion?bias:0),cos=Math.min(1,Math.sqrt((E*mu*mu+(ion?bias:0))/energy));
       const angle=Math.acos(cos),pass=Math.max(0,1-AR*Math.abs(Math.tan(angle)*Math.cos(phi)));
       const remove=ion?Y*Math.max(0,(energy-20)/100):0;
       angles[Math.min(44,Math.floor(angle*90/Math.PI))].count++;
       hits++;band.landed++;band.net+=1-remove;lost+=remove;
       bottom+=pass*(1-remove);side+=(1-pass)*(1-remove)/(2*AR);break;
     }
   }
   const rate=source/N*63.546/depNA/8.96*1e3/(Math.PI*.1**2);
   rows.forEach(q=>q.nm_s=q.net*rate);
   return {rows,spectrum,angles,source,lambda,poisoned,hits,back,capped,N,collisions,top:(hits-lost)*rate,bottom:bottom*rate,side:side*rate,removed:lost*rate};
 },
 view(r){return labMetrics({'λ, mm':r.lambda??'∞','θₒ':r.poisoned,'N':r.hits,'Ncoll':r.collisions,'Nlimit':r.capped,'v, nm/s':r.top,'vᵣ, nm/s':r.removed,[labText('Дно, нм/с|Bottom, nm/s|槽底 nm/s')]:r.bottom,[labText('Стенка, нм/с|Wall, nm/s|侧壁 nm/s')]:r.side})+
   depCurve(r.rows,'r',['erosion'],'r, mm','1')+depCurve(r.rows,'r',['sent','landed'],'r, mm','N')+depCurve(r.rows,'r',['nm_s'],'r, mm','nm/s')+
   depCurve(r.spectrum,'E',['count'],'E, eV','N')+depCurve(r.angles,'deg',['count'],'θ, °','N')}
});
