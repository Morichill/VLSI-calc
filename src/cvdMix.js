'use strict';
// Net reactions per mol of primary precursor. Volumes are illustrative cm³/mol.
const cvdMixList=[
 ['sige','SiH4','GeH4','SiGe',1,.025,0,{H2:2}],
 ['dcsGe','SiH2Cl2','GeH4','SiGe',1,.018,0,{HCl:2}],
 ['nitride','SiH4','NH3','SiNx',0,.019,0,{}],
 ['dcsN','SiH2Cl2','NH3','SiNx',0,.014,0,{}],
 ['teos','C8H20O4Si','','SiO2',0,.011,27.3,{C2H4:4,H2O:2}],
 ['ozone','C8H20O4Si','O3','SiO2',8,.028,27.3,{CO2:8,H2O:10}],
 ['oxide','SiH4','N2O','SiOx',0,.016,0,{}],
 ['wfH','WF6','H2','W',3,.024,9.55,{HF:6}],
 ['wfSi','WF6','SiH4','W',1.5,.037,9.55,{SiF4:1.5,H2:3}],
 ['tin','TiCl4','NH3','TiN',4/3,.013,11.9,{HCl:4,N2:1/6}],
 ['mts','CH3SiCl3','','SiC',0,.008,12.5,{HCl:3}],
 ['propane','SiH4','C3H8','SiC',1/3,.009,12.5,{H2:10/3}],
 ['ethylene','SiH4','C2H4','SiC',.5,.012,12.5,{H2:3}]
];
function cvdRecipe(p){
 const [id,P,Q,M,ratio,k0,volume,products]=cvdMixList.find(v=>v[0]===p.recipe);
 const alloy=M==='SiGe',solids=alloy?['Si','Ge']:[M];
 let q=ratio,V=volume,out={...products};
 if(M==='SiNx'){
  q=p.nitrogen;V=12+(14.8-12)*q*3/4;
  out={H2:1.5*q+(id==='nitride'?2:0),HCl:id==='nitride'?0:2};
 }else if(M==='SiOx'){
  q=p.oxygen;V=12+(27.3-12)*q/2;
  out={N2:q,H2:2};
 }
 const reactions=[{phase:'gas',nu:{[P]:-2,cluster:1}},
  {phase:'surface',nu:{[P]:-1,...(Q&&!alloy?{[Q]:-q}:{}),[solids[0]]:1,...out}}];
 if(alloy)reactions.push({phase:'surface',nu:{GeH4:-1,Ge:1,H2:2}});
 const atoms={};
 for(const key of new Set([...reactions.flatMap(r=>Object.keys(r.nu)),'H2'])){
  if(key==='cluster')continue;
  atoms[key]=key==='SiNx'?{Si:1,N:q}:key==='SiOx'?{Si:1,O:q}:
   Object.fromEntries(Array.from(key.matchAll(/([A-Z][a-z]?)(\d*)/g),m=>[m[1],Number(m[2]||1)]));
 }
 atoms.cluster=Object.fromEntries(Object.entries(atoms[P]).map(([e,n])=>[e,n*2]));
 const elements=[...new Set(Object.values(atoms).flatMap(Object.keys))];
 return {P,Q,M,q,V,k0,out,alloy,solids,reactions,atoms,elements};
}
function cvdMix(p){
 const recipe=cvdRecipe(p);
 const {P,Q,M,q,V,k0,out,alloy,atoms,elements}=recipe;
 const R=8.314462618,d=p.d*.001,dx=d/41,dy=d/21,km=p.D*.0001/(p.delta*.001);
 const dt=dx/(p.speed*p.gap*.001),loss=p.kg*dx/p.speed;
 const inlet={[P]:p.pressure/(R*p.T),H2:p.h2/(R*p.T)};
 if(Q&&Q!=='H2')inlet[Q]=p.second/(R*p.T);
 const totals=state=>elements.map(e=>trSum(Object.entries(state).map(([key,c])=>c*(atoms[key][e]||0))));
 const before=totals(inlet);
 // Solve shared Langmuir occupancy and the two boundary fluxes simultaneously.
 // For coupled chemistry the limiting species controls the extent per mole of P.
 function local(T,A,B,H,L){
  const a=growthRate(k0*p.scale,p.E,T,1000)/km;
  const b=alloy?growthRate(.04*p.geScale,p.geE,T,1000)/km:0;
  const base=1+R*T*(p.KL*L+(Q==='H2'?0:p.KH*H));
  const kb=Q==='H2'?p.KH:p.KB;
  const limit=Q&&!alloy?Math.min(A,B/q):A;
  let lo=0,hi=1,free,surface,surfaceB,drop,dropB;
  for(let j=0;j<45;j++){
   free=(hi+lo)/2;
   drop=limit*(a*free/(1+a*free));
   dropB=alloy?B*(b*free/(1+b*free)):q*drop;
   surface=Math.max(0,A-drop);surfaceB=Math.max(0,B-dropB);
   if(free*(base+R*T*(p.K*surface+kb*surfaceB))<1)lo=free;else hi=free;
  }
  return {free,surface,surfaceB,Da:a*free,DaGe:b*free,flux:km*drop,fluxB:km*dropB};
 }
 function cross(key){
  const value=T=>local(T,inlet[P]*p.T/T,(inlet[Q]||0)*p.T/T,inlet.H2*p.T/T,0)[key];
  let lo=400,hi=1800;
  if(value(lo)>1||value(hi)<1||Q&&!inlet[Q]&&!alloy)return null;
  for(let j=0;j<45;j++){
   const mid=(lo+hi)/2;
   if(value(mid)<1)lo=mid;else hi=mid;
  }
  return (hi+lo)/2;
 }
 const rows=[],balances=[];
 let totalSi=0,totalGe=0;
 for(let j=-10;j<=10;j++){
  const y=j*dy,state={...inlet,cluster:0};
  for(let i=-20;i<=20;i++){
   const x=i*dx,r2=4*(x*x+y*y)/(d*d);
   if(r2>1)continue;
   const T=p.T+p.edge*r2,gas=state[P]*(1-1/(1+loss*state[P]));
   state[P]-=gas;state.cluster+=gas/2;
   const C=state[P],B=state[Q]||0,H2=state.H2,HCl=state.HCl||0;
   const z=local(T,C,B,H2,HCl);
   const used=Math.min(C,z.flux*dt,Q&&!alloy?B/q:Infinity);
   const usedB=alloy?Math.min(B,z.fluxB*dt):q*used;
   state[P]-=used;
   if(Q)state[Q]=Math.max(0,B-usedB);
   for(const [key,nu] of Object.entries(out))state[key]=(state[key]||0)+nu*used;
   if(alloy){
    state.Si=(state.Si||0)+used;state.Ge=(state.Ge||0)+usedB;
    state.H2+=2*usedB;totalSi+=used;totalGe+=usedB;
   }else state[M]=(state[M]||0)+used;
   const rate=(alloy?depNA*(used/growthSi+usedB/growthGe):used*V)*1e3/dt;
   rows.push({x_mm:x*1000,y_mm:y*1000,T,C,B,H2,HCl,...z,gas,used,usedB,
    ...(alloy?{xGe:usedB/(used+usedB||1)}:{}),rate_nm_s:rate,h_nm:p.t*rate,
    limited:used<z.flux*dt||alloy&&usedB<z.fluxB*dt?1:0});
  }
  const after=totals(state);
  balances.push({y_mm:y*1000,outlet:state,error:before.map((v,i)=>(after[i]-v)/(v||1))});
 }
 const profile=cvdProfile(p,dx,rows,balances);
 const fraction=alloy?totalGe/(totalSi+totalGe||1):['SiNx','SiOx'].includes(M)?q/(1+q):0;
 return {...profile,...recipe,inlet,km,crossover:cross('Da'),geCross:alloy&&inlet[Q]?cross('DaGe'):null,
  layers:[{name:M,h:profile.mean,x:fraction}]};
}
const cvdBase=growthModels.get('cvdFlow');
growthLab({
 name:'cvdMix',title:'CVD · соединения и сплавы|CVD · compounds and alloys|CVD · 化合物与合金',
 hint:cvdBase.hint,
 fields:[['recipe','Реакция|Reaction|反应',cvdMixList.map(([id,P,Q,M])=>
  [id,(P==='C8H20O4Si'?'TEOS':P)+(Q?' + '+Q:'')+' → '+M])],
 ['second','P₂, Pa',20,0,1e5],['KB','K₂, Pa⁻¹',.005,0,10],
 ['geScale','k Ge / k₀',1,.001,100],['geE','E Ge, eV',.7,.01,3],
 ['nitrogen','N / Si',1.3,.1,4/3],['oxygen','O / Si',2,.1,2],
 ...cvdBase.fields.filter(([key])=>key!=='feed')],
 setup({id}){
  const el=$(id('recipe'));
  function refresh(){
   const [,,Q,M]=cvdMixList.find(v=>v[0]===el.value);
   for(const key of ['second','KB','geScale','geE','nitrogen','oxygen']){
    const field=$(id(key)),show=key==='nitrogen'?M==='SiNx':key==='oxygen'?M==='SiOx':
     key.startsWith('ge')?M==='SiGe':Q&&Q!=='H2';
    field.parentElement.style.display=show?'':'none';
    if(!show&&!field.validity.valid)field.value=field.defaultValue;
   }
  }
  el.onchange=refresh;refresh();
 },
 file:'samples',run:p=>cvdScan(p,cvdMix),
 view:r=>labMetrics(r.alloy?{'x Ge':r.layers[0].x,'Da Ge = 1, K':r.geCross}:
  {'V, cm³/mol':r.V,...(['SiNx','SiOx'].includes(r.M)?{x:r.q}:{})})+
  '<small>'+labText('P₀ и P₂ соответствуют порядку реагентов. Для WF₆ + H₂ задайте давление в поле H₂. Состав SiNₓ и SiOₓ задаётся вручную.|P₀ and P₂ follow reagent order. Use the H₂ field for WF₆ + H₂. SiNₓ and SiOₓ stoichiometry is prescribed.|P₀ 和 P₂ 按反应物顺序输入。WF₆ + H₂ 使用 H₂ 栏。SiNₓ 和 SiOₓ 的组成由用户指定。')+'</small>'+cvdView(r)
});
