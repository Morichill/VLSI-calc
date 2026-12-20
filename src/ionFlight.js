'use strict';
// Atomic number, nominal isotope mass. All transport distances here are Å.
const flightAtoms={H:[1,1],He:[2,4],B:[5,11],C:[6,12],N:[7,14],O:[8,16],F:[9,19],Al:[13,27],
 Si:[14,28],P:[15,31],Ge:[32,74],As:[33,75],Sb:[51,121]};
const flightPairs=[
 ...'B BF2 P As Sb Ge Si H He C N O'.split(' ').map(ion=>[ion,'Si']),
 ['B','Ge'],['P','Ge'],['B','SiGe'],['As','SiGe'],['Al','SiC'],['N','SiC'],
 ['P','Si','SiO2'],['B','Si','Si3N4']
];
// Example atomic densities and fractions for amorphous media.
function flightMedium(name,x){
 const [density,first,second,fraction]={
  Si:[.05,'Si'],Ge:[.044,'Ge'],SiGe:[.05-.006*x,'Ge','Si',x],
  SiC:[.096,'Si','C',.5],SiO2:[.066,'Si','O',1/3],Si3N4:[.095,'Si','N',3/7]
 }[name];
 return {name,density,first,second,fraction:fraction??1};
}
const flightDemo='0,1,1.5,1.2,1.8\n100,2,3,2.4,3.6\n1000,5,7,6,8\n5000,10,13,12,15\n20000,16,20,19,23\n100000,28,35,33,40';
function flightStopping(data,E,col){
 let lo=0,j=data.length-1;
 while(j-lo>1){
  const mid=(lo+j)>>1;
  if(data[mid][0]>=E)j=mid;else lo=mid;
 }
 labCheck(E>=data[0][0]&&E<=data.at(-1)[0],'E ∉ ['+data[0][0]+', '+data.at(-1)[0]+'] eV');
 const a=data[j-1],b=data[j];
 return a[col]+(b[col]-a[col])*(E-a[0])/(b[0]-a[0]);
}
function flightProfile(stops,rows,dz,scale){
 if(!stops.length)return {kind:null,Rp:null,sz:null,sx:null,sy:null};
 const avg=f=>stops.reduce((sum,p)=>sum+f(p),0)/stops.length;
 const mean=k=>avg(v=>v[k]),sd=k=>{const m=mean(k);return Math.sqrt(avg(v=>(v[k]-m)**2))};
 const Rp=mean('z'),sz=sd('z'),sx=sd('x'),sy=sd('y');
 if(sz<1e-8||stops.length<4)return {kind:null,Rp,sz,sx,sy};
 const skew=avg(p=>((p.z-Rp)/sz)**3),beta=avg(p=>((p.z-Rp)/sz)**4);
 let kernel,fallback=false;
 try{kernel=pearsonKernel(skew,beta)}catch(e){
  if(!(e instanceof RangeError))throw e;
  kernel=pearsonKernel(0,3);fallback=true;
 }
 const F=i=>kernel.cdf((i*dz-Rp)/sz),norm=F(rows.length)-F(0);
 labCheck(norm>0);
 rows.forEach((r,i)=>r.pearson=scale*stops.length*(F(i+1)-F(i))/norm);
 const L1=rows.reduce((s,r)=>s+Math.abs(r.MC-r.pearson),0)/(scale*stops.length);
 return {kind:kernel.kind,fallback,Rp,sz,sx,sy,skew,beta,L1};
}
function ionFlight(p){
 const [ion,target,cap]=flightPairs[+p.pair];
 const fragments=ion==='BF2'?['B','F','F']:[ion],mass=fragments.reduce((a,k)=>a+flightAtoms[k][1],0);
 const energy=p.U*p.q*1000,L=p.L*10,h=cap?p.h*10:0,dz=L/100;
 labCheck([p.N,p.q,p.seed].every(Number.isInteger)&&h<L&&(!cap||h>0));
 const media=[flightMedium(target,p.x),...(cap?[flightMedium(cap,p.x)]:[])];
 const table=labNumericLines(p.table,5);
 labCheck(!p.refDose||p.refPeak<=p.L,'Peak ref > L');
 labCheck(table.length>=2&&table.length<=512&&table[0][0]===0&&table.every((row,i)=>
  (!i||row[0]>table[i-1][0])&&row.slice(1).every(v=>v>0&&v<=1e5)),
  'Проверьте E и S. Первая энергия 0 эВ.|Check E and S. Start at 0 eV.|请检查 E 和 S，从 0 eV 开始。');
 const rows=Array.from({length:100},(_,j)=>({nm:(j+.5)*dz/10,MC:0,pearson:0,F:0,primary:0,recoil_eV_cm3:0}));
 const scale=p.D/(p.N*dz*1e-8),rng=rsRandom(p.seed),stops=[],history=[],angles=new Map();
 const dose={kept:0,back:0,through:0},fluorine={kept:0,back:0,through:0};
 const budget={electron:0,recoil:0,residual:0,exit:0};
 const checks=new Set([.125,.25,.5,1].map(v=>Math.ceil(v*p.N)));
 let events=0;
 for(let i=1;i<=p.N;i++){
  for(const atom of fragments){
   const [Z,M]=flightAtoms[atom],counts=atom==='F'?fluorine:dose;
   let E=energy*M/mass,x=0,y=0,z=0,u=0,v=0,w=1,top=!!cap,exit='';
   labCheck(E<=table.at(-1)[0],'E > '+table.at(-1)[0]+' eV');
   while(E>p.cut){
    labCheck(++events<=600000,'Уменьшите N или напряжение|Reduce N or voltage|请减小 N 或电压');
    const medium=media[+top],S=flightStopping(table,E,1+2*top+(atom==='F'));
    const distance=p.b===0?Infinity:-Math.log(1-rng())/(medium.density*Math.PI*p.b*p.b);
    const face=w>0?(top?h:L):(top?0:h);
    const boundary=w===0?Infinity:Math.max(0,(face-z)/w);
    const slowing=Math.min(.1*E,E-p.cut)/S;
    const step=Math.min(distance,boundary,slowing);
    x+=u*step;y+=v*step;z+=w*step;
    E-=step*S;budget.electron+=step*S;
    if(step===boundary){
     z=face;
     if(z===0||z===L){exit=z===0?'back':'through';break}
     top=!top;continue;
    }
    if(step===slowing){if(E<=p.cut+1e-9)break;continue}
    const other=rng()<medium.fraction?medium.first:medium.second;
    const [Z2,M2]=flightAtoms[other];
    // Cache by log energy and impact area to bound repeated ZBL quadratures.
    const ei=Math.round(32*Math.log(E)),bi=Math.floor(128*rng()),key=((Z*64+Z2)*512+ei)*128+bi;
    let chi=angles.get(key);
    if(chi===undefined){
     chi=zblAngle(Math.exp(ei/32),p.b*Math.sqrt((bi+.5)/128),Z,M,Z2,M2);
     angles.set(key,chi);
    }
    const recoil=E*4*M*M2/(M+M2)**2*Math.sin(chi/2)**2;
    const row=rows[Math.min(99,Math.max(0,Math.floor(z/dz)))];
    if(recoil>=p.Ed)row.primary+=scale;
    row.recoil_eV_cm3+=recoil*scale;budget.recoil+=recoil;E-=recoil;
    const theta=Math.atan2(M2*Math.sin(chi),M+M2*Math.cos(chi)),phi=2*Math.PI*rng();
    const r=Math.hypot(u,v),a=r>1e-12?-v/r:1,b=r>1e-12?u/r:0;
    const c=Math.cos(theta),d=Math.sin(theta)*Math.cos(phi),f=Math.sin(theta)*Math.sin(phi);
    [u,v,w]=[c*u+d*a-f*w*b,c*v+d*b+f*w*a,c*w+f*(u*b-v*a)];
   }
   if(exit){counts[exit]++;budget.exit+=E}
   else{
    counts.kept++;budget.residual+=E;
    rows[Math.min(99,Math.floor(z/dz))][atom==='F'?'F':'MC']+=scale;
    if(atom!=='F')stops.push({x,y,z});
   }
  }
  if(checks.has(i)){
   const n=stops.length,mean=n?stops.reduce((s,q)=>s+q.z,0)/n:null;
   history.push({N:i,kept:n/i,Rp_nm:n?mean/10:null,
    SE_nm:n>1?Math.sqrt(stops.reduce((s,q)=>s+(q.z-mean)**2,0)/(n*(n-1)))/10:null});
  }
 }
 const profile=flightProfile(stops,rows,dz,scale);
 for(const group of [dose,fluorine])for(const k of Object.keys(group))group[k]*=p.D/p.N;
 const integral=rows.reduce((s,r)=>s+r.MC,0)*dz*1e-8;
 const peak=dose.kept?rows.reduce((a,b)=>a.MC>=b.MC?a:b).nm:null;
 const balance=(integral+dose.back+dose.through)/p.D-1;
 const energyError=Object.values(budget).reduce((s,v)=>s+v,0)/(energy*p.N)-1;
 for(const k of Object.keys(budget))budget[k]/=p.N;
 return {ion,fragments,energy,media,example:p.table===flightDemo,dose,fluorine,profile,rows,history,budget,integral,peak,balance,energyError,
  reference:p.refDose>0?{doseError:integral/p.refDose-1,peakError_nm:peak==null?null:peak-p.refPeak}:null};
}
function flightView(r){
 const t=labText,m=r.profile,d=r.dose,nm=v=>v==null?null:v/10;
 return (r.example?'<strong>'+t('Учебная таблица торможения|Illustrative stopping data|示例阻止数据')+'</strong>':'')+'<h3>'+esc(r.fragments.join(' + '))+' · '+r.energy+' eV</h3>'+
 labMetrics({'Rp, nm':nm(m.Rp),'σz, nm':nm(m.sz),'σx, nm':nm(m.sx),'σy, nm':nm(m.sy),'Peak, nm':r.peak,
  '∫C dz, cm⁻²':r.integral,'ΔD / D':r.balance,'ΔE / E':r.energyError})+
 '<h3>'+t('Доза, см⁻²|Dose, cm⁻²|剂量, cm⁻²')+'</h3>'+
 rsTable([d,...(r.ion==='BF2'?[r.fluorine]:[])].map((v,i)=>({
  Ion:i?'F':r.fragments[0],[t('В мишени|Retained|滞留')]:v.kept,[t('Отражено|Reflected|反射')]:v.back,[t('Прошло|Transmitted|透射')]:v.through})))+
 (r.reference?labMetrics({'ΔD / D ref':r.reference.doseError,'ΔPeak, nm':r.reference.peakError_nm}):'')+
 '<h3>Pearson · '+(m.kind??'—')+(m.fallback?t(' · замена по двум моментам| · two-moment fallback| · 二阶矩替代'):'')+'</h3>'+
 labMetrics({'γ':m.skew,'β':m.beta,'L₁':m.L1})+
 labPlot(r.rows,'nm',[['MC','MC'],...(m.kind?[['pearson','Pearson']]:[]),...(r.ion==='BF2'?[['F','F']]:[])],'nm','cm⁻³')+
 labPlot(r.rows,'nm',[['primary',t('Первичные смещения|Primary displacements|初级位移')]],'nm','cm⁻³')+
 '<h3>'+t('Энергия на частицу, эВ|Energy per incident particle, eV|每个入射粒子的能量, eV')+'</h3>'+labMetrics(r.budget)+
 labPlot(r.rows,'nm',[['recoil_eV_cm3',t('Отдача|Recoil|反冲')]],'nm','eV/cm³')+
 '<h3>'+t('Сходимость по числу траекторий|Convergence by trajectory count|轨迹数量收敛性')+'</h3>'+rsTable(r.history);
}
const ionFlightSheet={
 name:'ionFlight',implant:true,title:'Монте-Карло · пробег и отдача|Monte Carlo · range and recoil|蒙特卡洛 · 射程与反冲',
 hint:'Аморфные мишени. Учебные S замените своими таблицами без заголовка. Столбцы для основного иона и F в подложке, затем в покрытии. Начните с 0 эВ. Эталон относится к удержанной примеси, D ref = 0 отключает сравнение.|Amorphous targets. Replace illustrative S with headerless data for main ion and F in substrate, then in cap. Start at 0 eV. Reference is retained dopant, D ref = 0 disables comparison.|非晶靶。请替换示例阻止数据，依次填写主离子和 F 在衬底与覆盖层中的数据，从 0 eV 开始，无表头。参考为滞留剂量，D ref = 0 关闭比较。',
 fields:[['pair','Ион → мишень|Ion → target|离子 → 靶',flightPairs.map(([ion,target,cap],i)=>[String(i),ion+' → '+(cap?cap+' / ':'')+target])],
 ['q','q / e',1,1,4],['U','U, kV',5,.2,25],['D','D, cm⁻²',1e14,1,1e20],['L','L, nm',100,1,5000],
 ['h','h, nm',5,.01,1000],['x','x Ge',.3,0,1],['N','N',256,16,4096],['seed','Seed',129,1,2147483647],
 ['b','b max, Å',1.6,0,3],['cut','E cut, eV',15,1,40],['Ed','Ed, eV',25,1,150],
 ['refDose','D ref, cm⁻²',0,0,1e20],['refPeak','Peak ref, nm',0,0,5000],
 ['table','E, eV · S, eV/Å (ion, F, ion cap, F cap)',flightDemo]],
 file:'table',run:ionFlight,view:flightView,
 setup({id}){
  const el=$(id('pair'));
  el.onchange=()=>{
   const [,target,cap]=flightPairs[+el.value];
   for(const [k,show] of [['h',!!cap],['x',target==='SiGe']]){
    const e=$(id(k));e.parentElement.style.display=show?'':'none';
    if(!show&&!e.validity.valid)e.value=e.defaultValue;
   }
  };
  el.onchange();
 }
};
