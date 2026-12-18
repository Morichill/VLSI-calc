'use strict';
coatingLab({
 name:'evaporate',title:'Испарение|Evaporation|蒸发',
 hint:'Диск или кольцо радиусом a, смещение d. lg(p/Па)=A−B/T. Угловое распределение cosⁿ. R — радиус пластины, H — зазор, w — ширина неподвижной полосы в середине зазора. Датчик 5 МГц в точке (xQ,0) неподвижен. Карта в нм, за краем нули.|Disk or ring radius a, offset d. log₁₀(p/Pa)=A−B/T. Emission cosⁿ. Wafer radius R, gap H. Fixed strip width w at half gap. Stationary 5 MHz sensor at (xQ,0). Map in nm, zero outside wafer.|圆盘或环形源半径 a，偏移 d。lg(p/Pa)=A−B/T，发射 cosⁿ。晶圆半径 R，距离 H，中间固定挡条宽 w。5 MHz 传感器位于 (xQ,0)。膜厚图单位 nm，片外为零。',
 fields:[['shape','Форма|Shape|形状',[['disk','Диск|Disk|圆盘'],['ring','Кольцо|Ring|圆环']]],['a','a, mm',12,1,100],['d','d, mm',45,0,250],['H','H, mm',175,10,800],['R','R, mm',75,5,250],['T','T, K',1500,400,4000],['A','A',10,1,20],['B','B, K',14500,1000,80000],['M','M, g/mol',26.98,1,300],['rho','ρ, g/cm³',2.7,.1,25],['alpha','α',.85,0,1],['n','n',1,0,15],['rpm','rpm',6,0,200],['t','t, s',60,.1,3600],['w','w, mm',0,0,250],['sensor','xQ, mm',90,-300,300]],
 run({shape,a,d,H,R,T,A,B,M,rho,alpha,n,rpm,t,w,sensor}){
   const p=10**(A-B/T),J=alpha*depFlux(p,M,T),v=J*M/depNA/rho*1e3;
   const inner=shape==='disk'?0:.75*a,area=Math.PI*(a*a-inner*inner);
   const src=trGrid(48,i=>{
     const rad=Math.sqrt(inner**2+(a*a-inner**2)*(Math.floor(i/12)+.5)/4),f=2*Math.PI*(i%12)/12;
     return [d+rad*Math.cos(f),rad*Math.sin(f)];
   });
   function ray(x,y){
     let sum=0,omega=0,blocked=0;
     for(const [u,b] of src){
       const r2=(x-u)**2+(y-b)**2+H**2,c=H/Math.sqrt(r2),angle=area*c/r2/src.length;
       omega+=angle;
       if(Math.abs(x+u)<w){blocked++;continue}
       sum+=angle*(n+1)/(2*Math.PI)*c**n;
     }
     return {nm:sum*v*t,omega,shadow:blocked/src.length};
   }
   const turns=rpm*t/60,full=Math.floor(turns),tail=turns-full,angles=[];
   function arc(span,weight){
     const count=span?32:1;
     for(let i=0;i<count;i++){
       const f=(i+.5)*2*Math.PI*span/count;
       angles.push([Math.cos(f),Math.sin(f),weight/count]);
     }
   }
   if(full)arc(1,full/turns);
   if(tail||!turns)arc(tail,turns?tail/turns:1);
   function film(x,y){
     let nm=0,shadow=0;
     for(const [c,s,k] of angles){
       const z=ray(x*c-y*s,x*s+y*c);nm+=z.nm*k;shadow+=z.shadow*k;
     }
     return {nm,shadow};
   }
   const rows=trGrid(81,i=>{const x=(i-40)*R/40;return {x,...film(x,0),static:ray(x,0).nm}});
   const map=trGrid(41*41,i=>{
     const x=i%41-20,y=Math.floor(i/41)-20;
     return x*x+y*y>400?0:film(x*R/20,y*R/20).nm;
   });
   const Q=ray(sensor,0).nm;
   return {rows,map,p,J,omega:ray(0,0).omega,Q,Hz:-56.6*Q*rho*.1};
 },
 view(r){return labMetrics({'p, Pa':r.p,'J, m⁻²s⁻¹':r.J,'Ω, sr':r.omega,'h(0), nm':r.rows[40].nm,'h(R), nm':r.rows[80].nm,'QCM, nm':r.Q,'Δf, Hz':r.Hz})+
   depCurve(r.rows,'x',[['nm','h'],['static','0 rpm']],'x, mm','nm')+implantMap(r.map,41,41,'h, nm')+depCurve(r.rows,'x',[['shadow',labText('Тень|Shadow|阴影')]],'x, mm','1')}
});
