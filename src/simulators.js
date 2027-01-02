'use strict';
const courseDemos=[
 ['vacancy','Вакансия|Vacancy|空位','Eᶠ = 3k eV','T, K','Cᵥ/N'],
 ['pair','Диффузионная пара|Diffusion couple|扩散偶','Dt = 0.01k µm²','x, µm','C/C₀'],
 ['implant','Подбор энергии|Energy trainer|能量选择','B · E = 80k keV · Rp* = 0.25 µm','µm','cm⁻³'],
 ['graz','TU Graz §4.1','B · 80 keV · SiO₂ 100 nm · Q = 2.5×10¹⁵ k cm⁻²','µm','cm⁻³'],
 ['grow','Мокрый и сухой рост|Wet and dry growth|湿氧和干氧','Si(100) · 1000°C · p = k bar','min','nm'],
 ['etch','Селективность|Selectivity|选择比','v₁ = 2 nm/s · S = 10k','s','nm'],
 ['ald','Ступенька ALD|ALD step coverage|原子层沉积','AR = 5k · s = 0.1','z/H','d/d₀'],
 ['cv','Чтение C–V|Read C–V|读取 C–V','MOS · SiO₂ 10k nm · HF','V','C/Cox'],
 ['well','Квантовая яма|Quantum well|量子阱','L = 10k nm · m* = 0.19m₀','nm','|ψ|² nm⁻¹'],
 ['inverse','Обратная задача SIMS|SIMS inversion|SIMS 反演','σ instrument = 0.02k µm · σ SIMS = 0.08 µm','µm','cm⁻³']
];
courseLab({name:'simulators',title:'Тренажёры|Simulators|模拟器',
 hint:'Меняйте множитель k. Контрольная кривая обновляется по кнопке расчёта. Упрощённые учебные модели.|Vary factor k. Calculate to update the reference curve. Simplified exercises.|改变系数 k 后点击计算更新参考曲线。简化教学模型。',
 fields:[courseField('demo','Опыт|Exercise|实验',courseDemos),['k','k',1,.25,2]],
 run({demo,k}){
  const [,,label,X,Y]=courseDemos.find(v=>v[0]===demo),metrics={};
  let keys=['y'];
  const gauss=(x,r,s,q)=>1e4*q/(s*Math.sqrt(2*Math.PI))*Math.exp(-.5*((x-r)/s)**2);
  const rows=trGrid(101,i=>{
   const u=i/100;
   switch(demo){
    case 'vacancy':{const x=500+1000*u;return {x,y:Math.exp(-3*k/(trKB*x))}}
    case 'pair':{
     const x=u-.5;return {x,y:.5-(rsDeviate(x/Math.sqrt(.02*k),'uniform',1)-1)/(2*Math.sqrt(3))};
    }
    case 'implant':case 'graz':{
     const graz=demo==='graz',[Rp,s]=rangeAt(legacyReference('impGrid').B,80*(graz?1:k)).slice(4);
     const x=.65*u,Q=graz?2.5e15*k:1e14;
     if(!graz){Object.assign(metrics,{Rp,ΔRp:s,'Rp−0.25':Rp-.25});return {x,y:gauss(x,Rp,s,Q)}}
     keys=['Graz','Si'];Object.assign(metrics,{'Rp Graz':.2683,'ΔRp Graz':.0734,'Rp Si':Rp,'Rp−oxide':.1683});
     return {x,Graz:gauss(x,.2683,.0734,Q),Si:gauss(x,Rp,s,Q)};
    }
    case 'grow':{
     const x=u*60;keys=['Dry','Wet'];
     const oxide=g=>{const {A,B}=trOxParams(g,'100',1000,k);return (Math.sqrt(A*A+4*B*x)-A)/2};
     return {x,Dry:oxide('Dry'),Wet:oxide('Wet')};
    }
    case 'etch':{
     const x=u*60;keys=['film','mask'];metrics['mask @ 50s, nm']=20-10/k;
     return {x,film:Math.max(0,100-2*x),mask:Math.max(0,20-2*x/(10*k))};
    }
    case 'ald':metrics['bottom/top']=Math.exp(-.5*k);return {x:u,y:Math.exp(-u*.5*k)};
    case 'cv':{
     const x=-2+4*u,Cox=phEps*3.9/(10*k*1e-7),W=Math.sqrt(2*phEps*11.7*Math.min(.7,Math.max(0,x))/(phQ*1e16));
     metrics.Cox_F_cm2=Cox;return {x,y:1/(1+Cox*W/(phEps*11.7))};
    }
    case 'well':{
     const L=10*k;metrics.E1_eV=nqK*Math.PI**2/(.19*L*L);
     return {x:L*u,y:2/L*Math.sin(Math.PI*u)**2};
    }
    case 'inverse':{
     const s=Math.sqrt(.08**2-(.02*k)**2),x=.6*u;
     keys=['SIMS','true'];metrics.σ=s;return {x,SIMS:gauss(x,.3,.08,1e14),true:gauss(x,.3,s,1e14)};
    }
   }
  });
  return {label,X,Y,keys,rows,metrics};
 },
 view:r=>'<p>'+esc(r.label)+'</p>'+labMetrics(r.metrics)+depCurve(r.rows,'x',r.keys,r.X,r.Y)+
 (r.input.demo==='graz'?'<a target="_blank" rel="noopener" href="https://tugraz.elsevierpure.com/ws/portalfiles/portal/103799313/Bachelor_Thesis.pdf#page=21">TU Graz §4.1 · Fig. 17</a> · '+
 labText('Rp от поверхности оксида. Гауссова оценка не учитывает скачок на границе.|Rp from oxide surface. Gaussian estimate omits the interface jump.|从氧化层表面计算 Rp。高斯估算忽略界面突变。'):'')
});
