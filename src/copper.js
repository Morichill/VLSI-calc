'use strict';
coatingLab({
 name:'copper',title:'Гальваника Cu|Cu plating|铜电镀',
 hint:'Полоса длиной L и шириной 1 см, контакт слева. Затравка h₀, ванна высотой H, слой переноса δ. Потенциал вдоль затравки и поперёк ванны. U+ осаждает, U− снимает только осадок. D — доля прямого импульса. S и A — относительные добавки. Стационарные токи для исходной затравки, много периодов.|Strip length L and width 1 cm, left contact. Seed h₀, bath height H, transport layer δ. Potential along seed and across bath. U+ plates, U− strips deposit only. Forward duty D. Relative additives S and A. Many periods with steady currents for initial seed.|条带长 L 宽 1 cm，左端接触。种子层 h₀，槽高 H，传质层 δ。沿种子层与跨浴电势。U+ 沉积，U− 仅剥离沉积层。正脉冲占比 D，添加剂 S 和 A。初始种子层稳态电流，多周期。',
 fields:[['L','L, mm',50,1,150],['h','h₀, nm',60,5,2000],['H','H, mm',15,1,100],['C','Cu, mol/L',.4,.001,2],['z','z',[['2','Cu²⁺'],['1','Cu⁺']]],['sigma','κ, S/m',20,1,100],['delta','δ, µm',40,1,200],['T','T, K',298,273,370],['u','U+, V',.18,.001,.8],['v','U−, V',.08,0,.5],['duty','D',.85,0,1],['eta','η',.95,0,1],['j0','j₀, A/m²',5,.01,500],['S','S',1,0,100],['A','A',.5,0,100],['t','t, s',120,.1,3600]],
 run({L,h,H,C,z,sigma,delta,T,u,v,duty,eta,j0,S,A,t}){
   const n=50,dx=L*.001/n,sheet=1.72e-8/(h*1e-9),bath=H*.001/sigma,thermal=8.314*T/(z*96485);
   const exchange=j0*(1+A)/(1+S),diff=+z*96485*7e-10*C*1000/(delta*1e-6);
   // At a given local drive, solve bath drop + symmetric BV with cathodic mass transfer.
   function local(U,reverse){
     let lo=0,hi=U/bath;
     for(let i=0;i<42;i++){
       const j=(lo+hi)/2,kin=2*exchange*Math.sinh((U-j*bath)/(2*thermal));
       const beta=j*delta*1e-6/(sigma*thermal),lim=diff*(beta?beta/(-Math.expm1(-beta)):1);
       if(j>(reverse?kin:kin/(1+kin/lim)))hi=j;else lo=j;
     }
     return (lo+hi)/2;
   }
   // Shoot from the insulated end, with sheet current per metre of strip width.
   function solve(U,reverse){
     let lo=0,hi=U,rows;
     for(let i=0;i<80;i++){
       let drive=(lo+hi)/2,current=0;
       const guess=drive;rows=[];
       for(let j=n-1;j>=0;j--){
         const density=local(drive,reverse);
         rows[j]={drive,density};current+=density*dx;
         drive+=sheet*current*dx*(j?1:.5);
         if(drive>U+1e-12)break;
       }
       if(drive>U)hi=guess;else lo=guess;
       if(Math.abs(drive-U)<1e-11&&rows[0])return rows;
     }
     labCheck(false,'Нет сходимости затравки|Seed solve failed|种子层未收敛');
   }
   const forward=solve(u,false),reverse=solve(v,true),factor=.063546/(z*96485);
   const rows=forward.map(({drive,density},i)=>{
     const j=density,jr=reverse[i].density,net=Math.max(0,eta*duty*j-(1-duty)*jr);
     const nm=net*t*factor/8960*1e9,beta=j*delta*1e-6/(sigma*thermal);
     return {x:(i+.5)*dx*1000,j,jr,net,nm,seed:u-drive,bath:j*bath,over:drive-j*bath,
       diffusionLimit:diff,migrationGain:diff*((beta?beta/-Math.expm1(-beta):1)-1)};
   });
   const area=dx*.01,charge=trSum(rows.map(q=>q.j))*area*duty*t,netCharge=trSum(rows.map(q=>q.net))*area*t;
   const mass=trSum(rows.map(q=>q.nm))*1e-9*8960*area*1e6;
   return {rows,sheet,charge,netCharge,mass,faraday:netCharge*factor*1e6};
 },
 view(r){return labMetrics({'R□, Ω':r.sheet,'Q+, C':r.charge,'QCu, C':r.netCharge,'m, mg':r.mass,'mF, mg':r.faraday})+
   depCurve(r.rows,'x',['j','jr','net'],'x, mm','A/m²')+depCurve(r.rows,'x',['seed','bath','over'],'x, mm','V')+
   depCurve(r.rows,'x',['diffusionLimit','migrationGain'],'x, mm','A/m²')+depCurve(r.rows,'x',['nm'],'x, mm','nm')}
});
