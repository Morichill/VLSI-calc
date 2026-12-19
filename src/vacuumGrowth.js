'use strict';
// The azimuthally averaged flux kernel integrates to one over an infinite plane
// before transport losses. Lengths here are mm, point density returned in m⁻².
const vacuumFields=[['R','R Si, mm',75,5,225],['H','H, mm',180,10,1500],
 ['n','cosⁿ θ',1,0,12],['stick','s',.95,0,1],['measured','⟨h⟩ exp, nm (0 = —)',0,0,1e7]];
function vacuumProfile(p,ring,volume,lambda=null,recovery=0){
 const {R,H,n,stick,measured}=p,angles=compactMode?48:96;
 const cosine=trGrid(angles,i=>Math.cos((i+.5)*Math.PI/angles));
 labCheck(H>=.18*Math.max(R,ring),'Увеличьте H для разрешения узкого пучка.|Increase H to resolve a narrow plume.|请增大 H 以解析窄束。');
 const radial=trGrid(81,i=>{
  const r=i*R/80;
  let area=0;
  for(const c of cosine){
   const l=Math.sqrt(H*H+r*r+ring*ring-2*r*ring*c);
   const tr=lambda?recovery+(1-recovery)*Math.exp(-l/lambda):1;
   area+=tr*(n+1)/(2*Math.PI)*(H/l)**(n+1)*1e6/(l*l);
   if(!ring)break;
  }
  const h=volume*1e9*stick*area/(ring?angles:1);
  return {r,h};
 });
 const heights=radial.map(q=>q.h),min=Math.min(...heights),max=Math.max(...heights);
 const mean=trSum(radial.map(({r,h},i)=>h*r*(i===0||i===80?1:i%2?4:2)))*2/(240*R);
 const fraction=volume?mean*1e-9*Math.PI*(R*1e-3)**2/volume:0;
 labCheck(fraction<=1.0001);
 const map=trGrid(41*41,i=>{
  const at=4*Math.hypot(i%41-20,Math.floor(i/41)-20);
  if(at>80)return 0;
  const j=Math.min(79,Math.floor(at));
  return heights[j]+(heights[j+1]-heights[j])*(at-j);
 });
 return {mean,min,max,spread:mean?(max-min)/mean:0,radial,map,fraction,calibration:measured&&mean?measured/mean:null};
}
function vacuumView(r){
 return labMetrics({'⟨h⟩, nm':r.mean,'hₘᵢₙ, nm':r.min,'hₘₐₓ, nm':r.max,'Δh/⟨h⟩, %':100*r.spread,
  'η Si, %':100*r.fraction,'h exp / ⟨h⟩':r.calibration})+
  depCurve(r.radial,'r',[['h','h']],'r, mm','nm')+implantMap(r.map,41,41,'h, nm');
}
growthLab({
 name:'ebeamFilm',title:'Электронно-лучевое напыление|E-beam evaporation|电子束蒸发镀膜',
 hint:'Сосредоточенный тепловой баланс источника. U и I — параметры пушки, a — радиус пятна, G — теплоотвод, C — эффективная теплоёмкость. Испарение по Герцу–Кнудсену, пар из точечного источника. Температура ниже плавления даёт только оценку. Параметры материала можно задать вручную.|Lumped source heat balance. Gun U and I, spot radius a, thermal conductance G, effective heat capacity C. Hertz–Knudsen evaporation, point-source plume. Below melting the rate is indicative only. Custom material parameters supported.|集总热平衡。电子枪电压 U、电流 I、束斑半径 a、热导 G、等效热容 C。赫兹–克努森蒸发及点源。低于熔点仅供估算。可自定义材料。',
 fields:[['mat','Материал|Material|材料',[['Al','Al'],['Ti','Ti'],['custom','Свой материал|Custom|自定义']]],
 ['U','U, kV',8,.5,40],['I','I, mA',100,0,2000],['eta','η beam',.65,0,1],['a','a, mm',6,.2,40],
 ['C','C, J/K',4,.01,500],['G','G, W/K',.36,.001,20],['eps','ε',.35,0,1],['alpha','α',.8,0,1],
 growthTime,['delay','Затвор до, с|Shutter closed until, s|快门开启时间, s',20,0,86400],...vacuumFields,
 ['M','M*, g/mol',26.98,1,400],['rho','ρ*, g/cm³',2.7,.1,30],['Tb','Tb*, K',2792,500,6500],['Hv','ΔHv*, kJ/mol',284,10,1500]],
 run(p){
  const {mat,U,I,eta,a,C,G,eps,alpha,t,delay}=p;
  const [M,rho,Tb,Hv]=mat==='custom'?[p.M,p.rho,p.Tb,p.Hv]:
    mat==='Al'?[26.982,2.70,2792,284]:[47.867,4.506,3560,425];
  const area=Math.PI*(a*.001)**2,absorbed=U*I*eta,latent=Hv*1000;
  labCheck(delay<=t&&p.H>=5*a,'Проверьте время затвора и H ≥ 5a|Check shutter delay and H ≥ 5a|检查快门时间与 H ≥ 5a');
  function power(T){
   const vapor=101325*Math.exp(latent/8.314462618*(1/Tb-1/T));
   const mol=absorbed?alpha*area*depFlux(vapor,M,T)/depNA:0;
   const cooling=G*(T-300),radiation=eps*5.670374419e-8*area*(T**4-300**4),evap=mol*latent;
   return {vapor,mol,cooling,radiation,evap,loss:cooling+radiation+evap};
  }
  let T=300,moles=0,open=0,heat=0;
  const rows=[],times=[...new Set([...trGrid(241,i=>t*(i/240)),delay])].sort((a,b)=>a-b);
  for(let j=1;j<times.length;j++){
   const dt=times[j]-times[j-1],balance=x=>C*(x-T)/dt+power(x).loss-absorbed;
   let lo=300,hi=Tb;
   labCheck(balance(hi)>=0,'Достигнуто кипение. Вне модели.|Boiling reached. Outside model.|达到沸点，超出模型范围。');
   for(let i=0;i<48;i++){const mid=(lo+hi)/2;if(balance(mid)>0)hi=mid;else lo=mid}
   T=(lo+hi)/2;
   const q=power(T);
   moles+=q.mol*dt;heat+=q.loss*dt;
   if(times[j-1]>=delay)open+=q.mol*dt;
   rows.push({t:times[j],T,...q,mg:moles*M*1000,openMg:open*M*1000});
  }
  const profile=vacuumProfile(p,0,open*M/rho*1e-6);
  rows.forEach(row=>row.nm=open?profile.mean*row.openMg/(open*M*1000):0);
  return {...profile,rows,T,absorbed,area,M,rho,Tb,Hv,mg:moles*M*1000,residual:absorbed*t-heat-C*(T-300),
   layers:[{name:mat==='custom'?'PVD':mat,h:profile.mean}]};
 },
 view:r=>labMetrics({'P, W':r.absorbed,'T, K':r.T,'p, Pa':r.rows.at(-1).vapor,'Δm, mg':r.mg,'ΔE, J':r.residual,'M, g/mol':r.M,'ρ, g/cm³':r.rho})+
  depCurve(r.rows,'t',['T'],'t, s','K',r.input.delay)+depCurve(r.rows,'t',['cooling','radiation','evap'],'t, s','W')+
  depCurve(r.rows,'t',['nm'],'t, s','nm',r.input.delay)+vacuumView(r)
});

growthLab({
 name:'magFilm',title:'Реактивный магнетрон|Reactive magnetron|反应磁控溅射',
 hint:'Кольцевая мишень. P — мощность в импульсе, d — доля включения. Установившийся баланс покрытия мишени θ в N₂ или O₂. Yₘ и Y꜀ — выходы чистой и покрытой мишени. ηₛ — доля рассеянного потока, сохраняющая направление. M и ρ для своей плёнки задавайте на моль металла. Химический состав плёнки из θ не выводится.|Ring target, pulse power P and duty d. Periodic steady target coverage θ in N₂ or O₂. Bare and poisoned yields Yₘ and Y꜀. ηₛ retains a fraction of scattered flux in the plume. For custom films use M per mole of metal and film density. θ does not predict film stoichiometry.|环形靶，脉冲功率 P，占空比 d。N₂ 或 O₂ 中周期稳态覆盖率 θ。裸靶和中毒靶溅射产额 Yₘ 和 Y꜀。ηₛ 为沿原方向保留的散射比例。自定义薄膜按每摩尔金属质量和薄膜密度输入。θ 无法预测化学计量。',
 fields:[['mat','Плёнка|Film|薄膜',['Ti','Al','Cu','Si','TiN','SiO2','custom'].map(k=>[k,k])],
 ['gas','Газ|Gas|气体',[['N2','N₂'],['O2','O₂']]],['p','Ar, Pa',.25,0,5],['reactive','pᵣ, Pa',.01,0,2],
 ['P','P, W',500,0,20000],['U','U, V',420,50,2000],['duty','d',.75,0,1],['freq','f, Hz',2000,1,2e6],
 ['r','r, mm',42,1,200],['width','Δr, mm',10,.1,100],['sites','Nₛ, m⁻²',1e19,1e17,1e21],
 ['Ym','Yₘ',.65,.001,20],['Yc','Y꜀',.21,.001,20],['gamma','γ',.08,0,1],['alpha','s gas',.1,0,1],
 ['recovery','ηₛ',.25,0,1],growthTime,...vacuumFields,['M','M*, g/mol',47.867,1,500],['rho','ρ*, g/cm³',4.506,.1,30]],
 run(p){
  const {gas,mat,r,width,sites,P,U,duty,freq,gamma,Ym,Yc,t,alpha,reactive}=p;
  labCheck(width<=2*r&&t*freq>=1);
  const [M,rho]=({Ti:[47.867,4.506],Al:[26.982,2.7],Cu:[63.546,8.96],Si:[28.085,2.329],
   TiN:[61.874,5.22],SiO2:[60.084,2.2],custom:[p.M,p.rho]})[mat];
  const area=2*Math.PI*r*width*1e-6,ions=P/(U*1.602176634e-19*(1+gamma));
  function state(pressure){
   const add=2*alpha*depFlux(pressure,gas==='N2'?28.014:31.998,300)/sites;
   const clean=ions*Yc/(area*sites),k=add+clean;
   const on=k*duty/freq,off=add*(1-duty)/freq;
   const u=-Math.expm1(-on),v=-Math.expm1(-off),eq=k?add/k:0;
   const theta0=on+off?(v+(1-v)*u*eq)/(-Math.expm1(-on-off)):0;
   const theta=on?eq+(theta0-eq)*u/on:theta0;
   const yieldEff=Ym*(1-theta)+Yc*theta;
   const source=ions*duty*yieldEff;
   return {pressure,theta0,theta,theta1:theta0+(eq-theta0)*u,yieldEff,source};
  }
  const s=state(reactive),total=p.p+reactive;
  const lambda=total?1000*depKB*300/(Math.SQRT2*Math.PI*(3.4e-10)**2*total):null;
  const profile=vacuumProfile(p,r,s.source*t/depNA*M/rho*1e-6,lambda,p.recovery);
  const rows=trGrid(101,i=>state(Math.max(.04,reactive*2)*i/100));
  return {...profile,...s,M,rho,rows,lambda,rate:profile.mean/t,layers:[{name:mat==='custom'?'PVD':mat,h:profile.mean}]};
 },
 view:r=>labMetrics({'θ on':r.theta,'θ₀':r.theta0,'θ₁':r.theta1,'Y':r.yieldEff,'λ, mm':r.lambda??'∞','v, nm/s':r.rate,'S, s⁻¹':r.source})+
  depCurve(r.rows,'pressure',['theta0','theta1','theta'],'p, Pa','θ',r.pressure)+
  depCurve(r.rows,'pressure',['yieldEff'],'p, Pa','Y',r.pressure)+vacuumView(r)
});
