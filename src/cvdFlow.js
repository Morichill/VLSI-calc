'use strict';
// Formula, atoms per precursor, H, Cl, reference surface speed (illustrative).
const cvdFeeds=[
 ['SiH4','Si',1,4,0,.025],['Si2H6','Si',2,6,0,.05],
 ['SiH2Cl2','Si',1,2,2,.018],['SiHCl3','Si',1,1,3,.012],
 ['SiCl4','Si',1,0,4,.008],['GeH4','Ge',1,4,0,.04],['Ge2H6','Ge',2,6,0,.065]
];
function cvdFlow(p){
 const [P,M,n,h,cl,k0]=cvdFeeds.find(a=>a[0]===p.feed);
 const hydrogen=(h-cl)/2,need=Math.max(0,-hydrogen);
 const reactions=[
  {phase:'gas',nu:{[P]:-2,cluster:1}},
  {phase:'surface',nu:{[P]:-1,[M]:n,H2:hydrogen,HCl:cl}}
 ];
 const atoms={[P]:[n,h,cl],cluster:[2*n,2*h,2*cl],[M]:[1,0,0],H2:[0,2,0],HCl:[0,1,1]};
 const totals=state=>[0,1,2].map(i=>trSum(Object.entries(state).map(([k,v])=>atoms[k][i]*v)));
 const R=8.314462618,diam=p.d/1000,dx=diam/41,dy=diam/21;
 const inlet={[P]:p.pressure/(R*p.T),H2:p.h2/(R*p.T)};
 const km=p.D*1e-4/(p.delta*.001),u=p.speed,gap=p.gap*.001;
 const density=(M==='Si'?growthSi:growthGe)*1e6/depNA;
 // Solve km(Cb-Cs) = k Cs / (b + a Cs) with a stable quadratic root.
 function local(T,C,H,L){
  const b=1+p.KH*H*R*T+p.KL*L*R*T,a=p.K*R*T;
  const k=growthRate(k0*p.scale,p.E,T,1000)*(need?H*R*T/(100+H*R*T):1);
  const q=b+k/km-a*C,disc=Math.sqrt(q*q+4*a*b*C);
  const surface=q>=0?2*b*C/(disc+q):(disc-q)/(2*a);
  const free=1/(b+a*surface),Da=k*free/km;
  return {surface,free,Da,flux:k*free*surface};
 }
 function cross(){
  const ratio=T=>local(T,p.pressure/(R*T),p.h2/(R*T),0).Da;
  let lo=400,hi=1800;
  if(ratio(lo)>1||ratio(hi)<1)return null;
  for(let i=0;i<45;i++){
   const mid=(lo+hi)/2;
   if(ratio(mid)<1)lo=mid;else hi=mid;
  }
  return (hi+lo)/2;
 }
 const rows=[],balances=[],gasLoss=p.kg*dx/u;
 // Parallel strips, constant carrier volume flow. No lateral mixing.
 for(let j=-10;j<=10;j++){
  const y=j*dy;
  let C=inlet[P],H=inlet.H2,L=0,solid=0,cluster=0;
  for(let i=-20;i<=20;i++){
   const x=i*dx,r2=4*(x*x+y*y)/diam**2;
   if(r2>1)continue;
   const T=p.T+p.edge*r2;
   const gas=C*gasLoss*C/(1+gasLoss*C);
   C-=gas;cluster+=gas/2;
   const {surface,free,Da,flux}=local(T,C,H,L);
   const dt=dx/(gap*u),used=Math.min(C,flux*dt,need?H/need:Infinity);
   const rate=used/dt*n*1e9/density;
   rows.push({x_mm:x*1000,y_mm:y*1000,T,C,H2:H,HCl:L,surface,free,Da,gas,used,
    rate_nm_s:rate,h_nm:p.t*rate,limited:used<flux*dt?1:0});
   C-=used;H+=hydrogen*used;L+=cl*used;solid+=n*used;
  }
  const outlet={[P]:C,cluster,[M]:solid,H2:H,HCl:L};
  const before=totals(inlet),after=totals(outlet);
  balances.push({y_mm:y*1000,outlet,error:before.map((v,i)=>(after[i]-v)/(v||1))});
 }
 return {...cvdProfile(p,dx,rows,balances),P,M,atoms,reactions,inlet,km,crossover:cross(),
  layers:[{name:M,h:depMean(rows.map(v=>v.h_nm))}]};
}
function cvdProfile(p,dx,rows,balances){
 const line=rows.filter(v=>v.y_mm===0);
 const samples=p.samples? p.samples.split(/\r?\n/).filter(v=>v.trim()).map(s=>{
  const pair=s.trim().split(/[,;\s]+/);
  const [x,measured]=pair.map(Number);
  labCheck(pair.length===2&&pair.every(Boolean)&&Number.isFinite(x+measured)&&measured>=0&&
   measured<=1e9&&Math.abs(x)<=p.d/2,'Ожидаются x (мм) в пределах пластины и h (нм) ≥ 0|Expected x (mm) on wafer and h (nm) ≥ 0|请输入片内 x (mm) 和 h (nm) ≥ 0');
  const f=Math.min(40,Math.max(0,x/(dx*1000)+20)),a=Math.min(39,Math.floor(f));
  const model=line[a].h_nm+(line[a+1].h_nm-line[a].h_nm)*(f-a);
  return {x_mm:x,measured,model,error:model-measured};
 }):[];
 labCheck(samples.length<=500);
 const mean=depMean(rows.map(v=>v.h_nm));
 return {balances,rows,line,samples,mean,
  maxError:Math.max(...balances.flatMap(b=>b.error.map(Math.abs))),
  rmse:samples.length?Math.sqrt(depMean(samples.map(s=>s.error**2))):null,
  clipped:rows.filter(v=>v.limited).length};
}
function cvdScan(p,solve=cvdFlow){
 const low=solve({...p,T:p.T-p.spread,samples:''}),high=solve({...p,T:p.T+p.spread,samples:''});
 const r=solve(p);
 return {...r,low:low.mean,high:high.mean,slope:(high.mean-low.mean)/(2*p.spread)};
}
function cvdView(r){
 const t=labText,d=r.input.d,max=Math.max(...r.rows.map(v=>v.rate_nm_s));
 const map=r.rows.map(v=>'<rect x="'+(50+100*v.x_mm/d-50/41)+'" y="'+(50-100*v.y_mm/d-50/21)+'" width="2.45" height="4.78" fill="hsl('+(230-210*v.rate_nm_s/(max||1))+' 74% 44%)"><title>'+[v.x_mm,v.y_mm,v.rate_nm_s].map(z=>labNumber(z,4)).join(', ')+'</title></rect>').join('');
 const graph=r.reactions.map(({phase,nu})=>{
  const side=sign=>Object.entries(nu).filter(([,v])=>v*sign>0).map(([k,v])=>
   (Math.abs(v)!==1?labNumber(Math.abs(v),5)+' ':'')+(k==='cluster'?'('+r.P+')₂*':k===r.M||r.solids?.includes(k)?k+'(s)':k)).join(' + ');
  return '<p>'+t(phase==='gas'?'Газ|Gas|气相':'Поверхность|Surface|表面')+' · '+side(-1)+' → '+side(1)+'</p>';
 }).join('');
 return graph+labMetrics({'h, nm':r.mean,'km, m/s':r.km,'Da = 1, K':r.crossover,
  'h−, nm':r.low,'h+, nm':r.high,'dh/dT, nm/K':r.slope,'max |ΔN/N|':r.maxError,'RMSE, nm':r.rmse})+
  (r.clipped?'<p role="alert">'+t('В ячейках исчерпан реагент. Проверьте чувствительность к скорости потока.|Reactant exhausted in cells. Increase flow speed to check sensitivity.|部分单元反应物耗尽，请增大流速检查敏感性。')+' '+r.clipped+'</p>':'')+
  '<h3>'+t('Скорость роста|Growth rate|生长速率')+' · x → · y ↑ · 0 🔵 … '+labNumber(max)+' 🔴 nm/s</h3>'+
  '<svg id="cvdMap" viewBox="-1 -1 102 102" width="100%" style="max-height:300px">'+map+'</svg>'+
  depCurve(r.line,'x_mm',['h_nm'],'x, mm','nm')+
  depCurve(r.line,'x_mm',['C','surface'],'x, mm','mol/m³')+
  depCurve(r.line,'x_mm',['free','Da'],'x, mm','θ, Da')+
  (r.alloy?depCurve(r.line,'x_mm',['xGe'],'x, mm','Ge'):'')+
  (r.Q?depCurve(r.line,'x_mm',['B','surfaceB'],'x, mm',r.Q+' mol/m³'):'')+
  (new Set(r.samples.map(v=>v.x_mm)).size>1?depCurve([...r.samples].sort((a,b)=>a.x_mm-b.x_mm),'x_mm',['model','measured'],'x, mm','nm'):'')+
  (r.samples.length?rsTable(r.samples):'');
}
growthLab({
 name:'cvdFlow',title:'CVD · профиль Si и Ge|CVD · Si and Ge profiles|CVD · 硅和锗分布',
 hint:'Поток слева направо. * — условная потеря газа в кластерах. Переход Da = 1 на входе ищется в 400–1800 K. В стек передаётся средняя толщина. Измерения вдоль y = 0, одна пара x и h на строку.|Flow left to right. * represents a lumped gas loss to clusters. Inlet Da = 1 searched over 400–1800 K. Stack uses mean thickness. Enter one x and h pair per line at y = 0.|气流向右。* 为假设团簇损失。入口 Da = 1 搜索范围为 400–1800 K。叠层取平均厚度。沿 y = 0 每行输入一组 x 和 h。',
 fields:[['feed','Прекурсор|Precursor|前驱体',cvdFeeds.map(([k])=>[k,k])],
 ['T','T, K',1000,550,1600],['edge','ΔT (r = R), K',-15,-100,100],
 ['spread','±ΔT, K',5,.1,50],growthTime,['d','Ø, mm',200,10,450],
 ['pressure','P₀, Pa',10,.01,1000],['h2','H₂, Pa',500,0,100000],
 ['speed','u, m/s',1,.05,10],['gap','H, mm',15,1,100],
 ['D','D, cm²/s',1,.001,100],['delta','δ, mm',2,.01,20],
 ['kg','2k gas, m³/(mol·s)',100,0,1e5],['scale','k / k₀',1,.001,100],
 ['E','E, eV',.9,.01,3],['K','K (P), Pa⁻¹',.01,0,10],
 ['KH','K (H₂), Pa⁻¹',.0004,0,1],['KL','K (HCl), Pa⁻¹',.05,0,10],
 ['samples','x, mm · h, nm','']],file:'samples',run:cvdScan,view:cvdView
});
