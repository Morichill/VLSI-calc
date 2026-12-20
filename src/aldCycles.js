'use strict';
// Illustrative coefficients: saturated nm/cycle, density g/cm³,
// surface response per Pa s (A,B), attenuation lengths in diameters.
const aldFilms={
 Al2O3:[.11,3.1,1.8,1.5,30,38],HfO2:[.095,9.1,1.3,1.6,21,34],
 ZrO2:[.10,5.5,1.25,1.4,24,32],TiO2:[.055,3.8,1.7,1.2,28,36],
 Ta2O5:[.06,7.9,.85,1.4,17,30],SiO2:[.085,2.2,.9,1.1,21,25],
 SiNx:[.048,2.9,.75,.9,18,16],AlN:[.079,3.2,1.6,.92,27,18],
 ZnO:[.16,5.5,1.9,1.8,28,32],TiN:[.046,5.1,1.2,.85,22,19],
 TaN:[.032,13.5,.78,.7,16,17],Ru:[.043,12,1.05,.86,20,23],
 Pt:[.04,20,1,.72,18,22],W:[.075,18.5,1.4,1.05,26,28]
};
// Substrate, initially active fraction, induction response, material(s).
const aldPairs=[
 ['Si',.48,.19,'Al2O3'],['SiO2',.87,.36,'Al2O3'],
 ['SiO2',.71,.22,'HfO2'],['TiN',.38,.14,'HfO2'],
 ['Si',.44,.17,'ZrO2'],['TiN',.31,.13,'ZrO2'],
 ['Si',.52,.18,'TiO2'],['Si',.37,.12,'Ta2O5'],
 ['SiNx',.47,.16,'SiO2'],['SiO2',.53,.15,'SiNx'],
 ['Si',.41,.17,'AlN'],['glass',.82,.31,'ZnO'],
 ['SiO2',.33,.11,'TiN'],['SiO2',.25,.09,'TaN'],
 ['TiN',.20,.07,'Ru'],['Al2O3',.08,.05,'Pt'],['TiN',.36,.18,'W'],
 ['Si',.48,.19,'Al2O3','HfO2'],['SiO2',.71,.22,'HfO2','ZrO2'],['Si',.52,.18,'TiO2','Al2O3']
];
function aldTitle(pair){
 const sub=pair[0]==='glass'?labText('стекло|glass|玻璃'):pair[0];
 return pair.slice(3).join(' / ')+' · '+sub;
}
function aldPulse(P,t,tau,purge,start){
 const peak=P+(start-P)*Math.exp(-t/tau);
 const tail=peak*Math.exp(-purge/tau);
 return {tail,dose:Math.max(0,P*t+tau*(start-tail))};
}
// Productive and inhibiting channels draw from the same finite site pool.
function aldHalf(sites,productive,inhibitor){
 const total=productive+inhibitor;
 const changed=sites*-Math.expm1(-total);
 const good=total?changed*(productive/total):0;
 return {good,blocked:changed-good,unused:sites-changed};
}
function aldCycles(p){
 const pair=aldPairs[Number(p.pair)],films=pair.slice(3);
 labCheck(Number.isInteger(p.N)&&Number.isInteger(p.block)&&(p.initial===-1||p.initial>=0));
 labCheck(films.length===1||p.N>p.block&&Math.ceil(p.N/p.block)<=150,
  'Нужны оба слоя и не более 150 блоков|Include both films and at most 150 blocks|需包含两种膜且不超过 150 层');
 const initial=p.initial===-1?pair[1]:p.initial;
 const depth=trGrid(41,j=>({z:p.AR*j/40,active:initial,h:0,mass:0,A:0,B:0,delay:null,blocked:0}));
 const rows=[],layers=[],map=[],drives=[];
 const k=growthRate(1,p.energy,p.T,525);
 let lastFilm='',maxBalance=0;
 const stride=Math.max(1,Math.ceil(p.N/80));
 for(let i=1;i<=p.N;i++){
  const film=films[Math.floor((i-1)/p.block)%films.length];
  const [g,rho,ka,kb,la,lb]=aldFilms[film];
  const change=lastFilm&&film!==lastFilm;
  if(lastFilm!==film)layers.push({name:film,h:0});
  const snapshot=i===1||i===p.N||i%stride===0?[]:null;
  let inlet;
  for(const q of depth){
   if(change)q.active*=p.transfer;
   const tau=p.tau*(1+p.lag*q.z);
   const a=aldPulse(p.A*Math.exp(-q.z/(la*p.range)),p.a,tau,p.purge,
    change?0:q.A*Math.exp(-(p.b+p.purge)/tau));
   const b=aldPulse(p.B*Math.exp(-q.z/(lb*p.range)),p.b,tau,p.purge,q.B*Math.exp(-(p.a+p.purge)/tau));
   const alpha=k*ka*a.dose,beta=k*kb*b.dose;
   const aSites=aldHalf(q.active,alpha,p.compete*q.B*tau);
   const bSites=aldHalf(aSites.good,beta,p.compete*a.tail*tau);
   const inc=g*bSites.good,dm=100*rho*inc; // ng/cm²
   q.h+=inc;q.mass+=dm;
   q.blocked=aSites.blocked+bSites.blocked;
   const balance=Math.abs(q.active-aSites.unused-q.blocked-bSites.unused-bSites.good);
   maxBalance=Math.max(maxBalance,balance);
   if(q.z===0){
    layers.at(-1).h+=inc;
    inlet={cycle:i,film,active:q.active,doseA:a.dose,doseB:b.dose,tailA:a.tail,tailB:b.tail,
     bound:aSites.good,blockedA:aSites.blocked,blockedB:bSites.blocked,converted:bSites.good,
     GPC:inc,sat:g,h:q.h,mass:q.mass,dm};
   }
   // First entrance into the linear regime for this surface.
   if(q.active>=.95&&inc>0&&q.delay===null)q.delay=i-1;
   const activation=-Math.expm1(-pair[2]*Math.min(alpha,beta));
   q.active=Math.min(1,q.active+(1-q.active)*activation);
   q.A=a.tail;q.B=b.tail;
   if(snapshot)snapshot.push(q.h);
  }
  lastFilm=film;
  const conform=depth[0].h?depth.at(-1).h/depth[0].h:null;
  rows.push({...inlet,bottom:depth.at(-1).h,conform});
  if(snapshot)map.push({cycle:i,ratio:snapshot.map(v=>snapshot[0]?v/snapshot[0]:0)});
 }
 for(const film of films){
  const [g,,ka,kb]=aldFilms[film];
  const sweep=trGrid(81,j=>{
   const E=j* Math.max(10,p.A*p.a,p.B*p.b)/80;
   const A=aldHalf(1,k*ka*E,0),B=aldHalf(A.good,k*kb*E,0);
   return {E,GPC:g*B.good,A:A.good,B:B.good};
  });
  const full=aldHalf(aldHalf(1,100,0).good,100,0).good*g;
  drives.push({film,sweep,full,g});
 }
 const checks=p.qcm?p.qcm.split(/\r?\n/).filter(v=>v.trim()).map(s=>{
  const pair=s.trim().split(/[;,\s]+/),[cycle,measured]=pair.map(Number);
  labCheck(pair.length===2&&pair.every(Boolean)&&Number.isInteger(cycle)&&cycle>0&&cycle<=p.N&&measured>=0&&measured<1e10,
   'Ожидаются номер цикла и накопленная масса, нг/см²|Enter cycle and cumulative mass in ng/cm²|请输入周期与累计质量 ng/cm²');
  const model=rows[cycle-1].mass;
  return {cycle,measured,model,error:model-measured};
 }):[];
 labCheck(checks.length<=500);
 return {layers,rows,depth,drives,map,initial,maxBalance,checks,delay:depth[0].delay,
  rmse:checks.length?Math.sqrt(depMean(checks.map(q=>q.error*q.error))):null};
}
function aldCycleView(r){
 const t=labText,last=r.rows.at(-1),map=r.map;
 const cells=map.map((v,j)=>v.ratio.map((a,i)=>
  '<rect x="'+i+'" y="'+j+'" width="1.02" height="1.02" fill="hsl('+(220-50*Math.min(a,1))+' 72% '+(18+52*Math.min(a,1))+'%)"><title>N '+v.cycle+' · z/d '+labNumber(r.depth[i].z,4)+' · '+labNumber(100*a,4)+'%</title></rect>').join('')).join('');
 return '<h3>'+esc(aldTitle(aldPairs[+r.input.pair]))+'</h3>'+
  labMetrics({'θ₀':r.initial,'N₉₅':r.delay,'h, nm':last.h,'h bottom, nm':last.bottom,
   'GPC, nm':last.GPC,'Δm, ng/cm²':last.mass,'RMSE, ng/cm²':r.rmse,'max Δθ':r.maxBalance})+
  '<h3>'+t('Конформность · по горизонтали глубина z/d|Conformality · horizontal depth z/d|保形性 · 横轴深度 z/d')+'</h3>'+
  '<div class="aldAxis"><span>0</span><span>'+labNumber(r.input.AR/2)+'</span><span>'+labNumber(r.input.AR)+'</span></div>'+
  '<div class="aldDepth"><span>1<br>↓<br>'+last.cycle+'</span><svg id="aldMap" viewBox="0 0 41 '+map.length+'" preserveAspectRatio="none">'+cells+'</svg></div>'+
  '<div class="aldAxis"><span>0%</span><i></i><span>100%</span></div>'+
  depCurve(r.depth,'z',['h'],'z/d','nm')+depCurve(r.rows,'cycle',['GPC','sat'],'N','nm')+
  depCurve(r.rows,'cycle',['active','bound','converted','blockedA','blockedB'],'N','θ')+
  depCurve(r.rows,'cycle',['tailA','tailB'],'N','Pa')+
  r.drives.map(d=>'<h3>'+d.film+' · GPC sat '+labNumber(d.full)+' nm</h3>'+depCurve(d.sweep,'E',['GPC'],'E, Pa s','nm')).join('')+
  depCurve(r.rows,'cycle',['mass'],'N','ng/cm²')+rsTable(r.checks,500)+
  '<small>'+t('Кривые насыщения используют равные дозы без остатка. N₉₅ — число циклов до 95 % активных центров. Прочерк означает, что порог не достигнут.|Saturation curves use equal doses without carryover. N₉₅ counts cycles before 95% active sites. A dash means the threshold was not reached.|饱和曲线使用相等剂量且无残留。N₉₅ 为达到 95% 活性位点前的周期数。横线表示未达到。')+'</small>';
}
growthLab({
 name:'aldCycles',title:'ALD · поверхности и наноламинаты|ALD · surfaces and nanolaminates|ALD · 表面与纳米叠层',
 hint:'Сначала выберите плёнку и подложку. θ₀ = −1 использует пример. A и B — эффективные реагенты. Для QCM введите номер цикла и накопленную массу в нг/см² по строкам. В стек идёт толщина у входа.|Select film and substrate. θ₀ = −1 uses a preset. A and B are effective reactants. Enter cycle and cumulative mass in ng/cm² per QCM row. Stack uses entrance thickness.|选择薄膜与衬底。θ₀ = −1 使用预设。A、B 为等效反应物。QCM 每行输入周期和累计质量 ng/cm²。叠层采用入口厚度。',
 fields:[['pair','Плёнка · подложка|Film · substrate|薄膜 · 衬底',aldPairs.map((v,i)=>[String(i),v.slice(3).join('/')+' · '+v[0]])],
 ['N','N',80,2,2000],['initial','θ₀',-1,-1,1],['block','Циклов в блоке|Cycles per block|每层周期',10,1,1000],
 ['transfer','θ₂ / θ₁',.78,0,1],['A','pA, Pa',10,.01,1000],['a','tA, s',.25,.001,30],
 ['B','pB, Pa',12,.01,1000],['b','tB, s',.2,.001,30],['purge','Продувка, s|Purge, s|吹扫, s',.5,0,30],
 ['tau','τ, s',.05,.001,5],['compete','kₓ, Pa⁻¹s⁻¹',1,0,20],['T','T, K',525,300,1000],
 ['energy','E, eV',.3,0,2],['AR','L / d',30,1,500],['range','λ / λ₀',1,.1,10],['lag','τ(z) · α',.02,0,.5],
 ['qcm','QCM · N, ng/cm²','']],file:'qcm',run:aldCycles,view:aldCycleView,
 setup({id}){
  const el=$(id('pair'));
  function update(){
   for(const key of ['block','transfer']){
    const input=$(id(key)),show=aldPairs[+el.value].length>4;
    input.parentElement.style.display=show?'':'none';
    if(!show&&!input.validity.valid)input.value=input.defaultValue;
   }
  }
  el.onchange=update;update();
 }
});
