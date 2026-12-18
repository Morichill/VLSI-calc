'use strict';
const targetSheet={
 name:'target',implant:true,title:'Мишень|Layer stack|多层靶',
 hint:'Учебная модель замедления. Первый слой — маска, последний — подложка. На строке толщина (мкм), R при 100 кэВ (мкм), показатель b в R∝Eᵇ, относительное σR. Для каждой траектории разброс полностью коррелирован между слоями. d* ограничивает долю, прошедшую маску, до заданной величины.|Illustrative stopping model. First layer is a mask, last is substrate. Per row thickness (µm), R at 100 keV (µm), exponent b in R∝Eᵇ, relative σR. Range fluctuations are fully correlated across layers. d* limits mask transmission to the specified value.|教学阻止模型。首层为掩膜，末层为衬底。每行厚度 (µm)、100 keV 射程 (µm)、R∝Eᵇ 的 b 和相对 σR。各层射程涨落完全相关。d* 将掩膜透射率限制到目标值。',
 fields:[['E','E₀, keV',80,.1,10000],['dose','D, cm⁻²',1e15,1,1e22],['limit','Dₜ / D',.001,1e-6,.99],
 ['stack','d, R₁₀₀, b, σR/R','0.1 0.38 0.95 0.25\n1 0.33 0.94 0.3']],
 run({E,dose,limit,stack}){
   const input=labNumericLines(stack,4);
   labCheck(input.length>=2&&input.length<=16&&input.every(([d,r,b,s])=>d>=.00001&&d<=1e3&&r>=.00001&&r<=100&&b>=.3&&b<=3&&s>=0&&s<=1));
   const count=4001,points=Array.from({length:count},(_,i)=>{const z=6*(2*i/(count-1)-1);return {z,w:Math.exp(-z*z/2),energy:E}});
   const sum=points.reduce((s,p)=>s+p.w,0);
   for(const p of points)p.w/=sum;
   const layers=[],rows=[];
   let depth=0,shield=0;
   for(const [d,r,b,s] of input){
     const variation=Math.sqrt(Math.log1p(s*s)),layer=layers.length+1,dx=d/100;
     const bins=new Float64Array(100);
     let inc=0,pass=0,ein=0,ein2=0,eout=0,loss=0,rout=0,r2=0;
     for(const p of points){
       if(!p.energy)continue;
       const {energy,w,z}=p;
       const scale=r*Math.exp(variation*z-variation**2/2);
       const range=scale*(energy/100)**b;
       inc+=w;ein+=energy*w;ein2+=energy*energy*w;
       if(layer===1&&!shield&&inc>=1-limit)shield=range;
       if(range<=d){
         bins[Math.min(99,Math.floor(range/dx))]+=dose*w;
         p.energy=0;
       }else{
         const remaining=range-d;
         p.energy=100*(remaining/scale)**(1/b);
         pass+=w;eout+=w*p.energy;rout+=remaining*w;r2+=remaining*remaining*w;
       }
       loss+=(energy-p.energy)*w;
     }
     const mean=inc?ein/inc:null,residual=pass?rout/pass:null;
     layers.push({layer,d,inc,pass,entrance_keV:mean,variance_keV2:inc?Math.max(0,ein2/inc-mean**2):null,
       exit_keV:pass?eout/pass:null,loss_keV:loss,residual_um:residual,variance_um2:pass?Math.max(0,r2/pass-residual**2):null,
       retained:bins.reduce((x,y)=>x+y),transmission:inc?pass/inc:null});
     bins.forEach((D,i)=>rows.push({layer,depth_um:depth+(i+.5)*dx,x_um:(i+.5)*dx,D,C:D*1e4/dx}));
     depth+=d;
   }
   const escaped=layers.at(-1).pass*dose,balance=layers.reduce((a,v)=>a+v.retained,escaped);
   return {layers,escaped,balance,shield,rows};
 },
 view({layers,escaped,shield,rows,balance,input}){
   return labMetrics({'D₁':layers[0].retained,'Dₜ / D':layers[0].pass,'D (substr.)':layers.at(-1).retained,'D (out)':escaped,'ΣD / D':balance/input.dose,'d*, µm':shield})+
     labPlot(rows,'depth_um',[['C','C']],'z, µm','C, cm⁻³',layers[0].d)+
     layers.map(l=>labMetrics({'#':l.layer,'d, µm':l.d,'Eᵢₙ, keV':l.entrance_keV,'σ²E, keV²':l.variance_keV2,'Eₒᵤₜ, keV':l.exit_keV,'ΔE / ion, keV':l.loss_keV,'Rᵣ, µm':l.residual_um,'σ²R, µm²':l.variance_um2,'D, cm⁻²':l.retained,'T':l.transmission,'T > 0':l.pass>0?'✓':'—'})).join('');
 }
};
