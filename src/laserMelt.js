'use strict';
const laserMeltSheet={
 name:'laserMelt',transport:true,title:'Плавление|Laser melting|激光熔化',
 hint:'Независимые сечения гауссова пятна. Прямоугольный импульс, поглощение по Бугеру, отражение зависит от T. Одномерный энтальпийный расчёт Si до 4 мкм с нижней границей 300 K. Примесь распределяется между фазами с коэффициентом k. Без испарения.|Independent columns of a Gaussian spot. Square pulse, Beer absorption, temperature-dependent reflection. 1D Si enthalpy to 4 µm, base at 300 K. Solute partition k. No evaporation.|高斯光斑各截面独立。方波脉冲，指数吸收，反射随温度变化。硅一维焓法，深 4 µm，底部 300 K。分配系数 k，不含蒸发。',
 fields:[['F','F₀, J/cm²',.6,.001,2],['radius','w, µm',30,1,1000],['r','r, µm',0,0,2000],['pulse','Δt, ns',25,5,80],
 ['R','R₀',.35,0,.9],['hot','Rₘ',.52,0,.95],['abs','1/α, nm',100,20,2000],['D','Dₗ, cm²/s',2e-4,1e-7,.001],['k','k',.35,.05,1]],
 run({F,radius,r,pulse,R,hot,abs,D,k}){
   const n=100,h=4e-8,Cv=2e6,K=35,latent=4.15e9,tm=1687,threshold=(tm-300)*Cv;
   const fluence=x=>F*Math.exp(-2*(x/radius)**2),incident=fluence(r)*1e4;
   const sub=Math.ceil(pulse*1e-9/(.25*Cv*h*h/K)),dt=pulse*1e-9/sub;
   const absorb=trGrid(n,i=>Math.exp(-40*i/abs)*(-Math.expm1(-40/abs)));
   const zero=()=>Array(n).fill(0),H=zero(),T=zero().fill(300),liquid=zero(),lifetime=zero(),maxF=zero();
   const initial=trGrid(n,i=>1e19*trGauss((i+.5)*40,110,45)),history=[];
   let solute=initial.slice(),absorbed=0,leak=0,depth=0,life=0,peak=300;
   for(let j=0;j<sub*6;j++){
     const refl=R+(hot-R)*Math.min(1,(T[0]-300)/(tm-300)),energy=j<sub?incident*(1-refl)/sub:0;
     leak+=dt*K*(T[n-1]-300)/h;
     for(let i=0;i<n;i++){
       const add=energy*absorb[i];absorbed+=add;
       H[i]+=add/h+dt*K/(h*h)*((T[i-1]??T[i])+(T[i+1]??300)-2*T[i]);
     }
     let front=0;
     for(let i=0;i<n;i++){
       liquid[i]=Math.min(1,Math.max(0,(H[i]-threshold)/latent));
       T[i]=300+(H[i]-liquid[i]*latent)/Cv;peak=Math.max(peak,T[i]);
       if(liquid[i]>0){
         lifetime[i]+=dt*1e9;front=40*(i+liquid[i]);maxF[i]=Math.max(maxF[i],liquid[i]);
       }
     }
     if(front){
       life+=dt*1e9;depth=Math.max(depth,front);
       // Diffusing phase concentration C_l = C / [k(1-f)+f].
       for(let i=0;i<n-1;i++){
         const f=liquid[i],g=liquid[i+1];
         const move=dt*D*1e-4/(h*h)*Math.min(f,g)*(solute[i]/(k+(1-k)*f)-solute[i+1]/(k+(1-k)*g));
         solute[i]-=move;solute[i+1]+=move;
       }
     }
     if(j%Math.ceil(sub/50)===0||j===sub*6-1)history.push({t:(j+1)*dt*1e9,T:T[0],refl,front});
   }
   const stored=trSum(H)*h;
   const rows=trGrid(n,i=>({nm:(i+.5)*40,T:T[i],liquid:liquid[i],peakFraction:maxF[i],lifetime:lifetime[i],C0:initial[i],C:solute[i],power0:incident*(1-R)*absorb[i]/(h*pulse*1e-9)}));
   return {rows,history,spot:trGrid(101,i=>({r:radius*i/50,F:fluence(radius*i/50)})),incident,absorbed,stored,leak,depth,life,peak};
 },
 view(r){return (r.peak>=3500?'<small>'+labText('За пределами модели без испарения|Beyond no-evaporation model|超出无蒸发模型范围')+'</small>':'')+
   labMetrics({'Tₘₐₓ, K':r.peak,'zₘ, nm':r.depth,'τₗ, ns':r.life,'Qabs, J/m²':r.absorbed,'ΔQ':r.absorbed-r.stored-r.leak})+
   labPlot(r.spot,'r',[['F','F']],'r, µm','J/cm²',r.input.r)+labPlot(r.history,'t',[['front','Si (l)']],'t, ns','z, nm')+
   labPlot(r.rows,'nm',[['C0','C₀'],['C','C']],'z, nm','cm⁻³')+labPlot(r.rows,'nm',[['peakFraction','max fₗ']],'z, nm','fₗ')}
};
