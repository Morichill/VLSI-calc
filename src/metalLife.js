'use strict';
nanoLab({name:'metalLife',title:'Надёжность линий|Interconnect reliability|互连可靠性',
 hint:'Блокированные концы, сужение f у перехода в центре. Z* со знаком. Положительное давление соответствует сжатию. После достижения предела растяжения σc дефицит атомов даёт оценку доли пустоты. D и срок Блэка τ₀ при T₀, опорный ток 1 МА/см². Сегменты окрашены по отношению времени к сроку Блэка.|Blocked ends and central via neck fraction f. Signed Z*. Positive pressure means compression. Beyond tensile threshold σc, missing atoms estimate void fraction. D and Black lifetime τ₀ at T₀, reference density 1 MA/cm². Colors show time divided by Black lifetime.|两端阻塞，中心通孔缩颈比例 f。Z* 带符号，正压力为压缩。拉应力超过 σc 后用原子缺失估算空洞比例。D 及布莱克寿命 τ₀ 对应 T₀，参考电流密度 1 MA/cm²。颜色为时间与寿命比。',
 fields:[['L','L, µm',20,1,500],['W','W, µm',.4,.02,10],['H','H, µm',.25,.01,5],['neck','f',.45,.1,1],['I','I, mA',1,-20,20],['rho','ρ, µΩ cm',3,1,100],['Z','Z*',-10,-40,40],['Omega','Ω, Å³',11.8,5,50],['bulk','B, GPa',120,10,400],['critical','σc, MPa',150,10,1500],['T','T₀, K',450,300,650],['delta','ΔT, K',0,-100,100],['Q','Q*, eV',.4,-2,2],['D','D, m²/s',1e-17,1e-22,1e-14],['Ea','Ea, eV',.8,.05,2],['power','n Black',1.8,1,3],['life','τ₀, h',1000,1,1e8],['time','t, h',20,.01,1e5]],
 run({L,W,H,neck,I,rho,Z,Omega,bulk,critical,T,delta,Q,D,Ea,power,life,time}){
  const n=81,h=L*1e-6/n,dt=time*3600/240,B=bulk*1e9,Ω=Omega*1e-30,pc=critical*1e6,res=rho*1e-8;
  const rows=trGrid(n,i=>{
   const u=(i+.5)/n,area=W*H*1e-12*(Math.abs(u-.5)<.05?neck:1),K=T+delta*(u-.5),J=I*.001/area;
   const wind=Z*phQ*res*J,thermal=-Q*phQ*delta/(L*1e-6*K),factor=Math.exp(Ea/trKB*(1/T-1/K));
   const black=J?life*(1e10/Math.abs(J))**power/factor:null;
   return {x:u*L,area,K,J,wind,thermal,black,risk:black?time/black:0,void:0,mobility:D*factor/(depKB*K)};
  });
  const faces=trGrid(n-1,i=>{
   const a=rows[i],b=rows[i+1],mob=phHarm(a.mobility,b.mobility),area=phHarm(a.area,b.area);
   return {mob,area,F:(a.wind+b.wind+a.thermal+b.thermal)/2};
  });
  const base=rows.map(v=>res*h/v.area),R0=trSum(base);
  let p=Array(n).fill(0),onset=null;
  const history=[{t:0,R:R0,void:0}];
  // Implicit finite-volume pressure diffusion. Blocking boundaries have zero atomic flux.
  const low=p.slice(),up=p.slice(),diag=p.map(()=>1),source=p.slice();
  faces.forEach(({mob,area,F},i)=>{
   for(const [j,sign] of [[i,-1],[i+1,1]]){
    const rate=B*dt*mob*area/(h*rows[j].area),a=rate*Ω/h;
    source[j]+=sign*rate*F;diag[j]+=a;
    if(j===i)up[j]=-a;else low[j]=-a;
   }
  });
  for(let step=1;step<=240;step++){
   const t=step*time/240;
   p=phTri(low,diag,up,p.map((v,i)=>v+source[i]));
   rows.forEach((v,i)=>{
    if(p[i]<-pc){
     if(onset===null)onset=t;
     v.void=Math.min(.99,v.void+(-pc-p[i])/B);p[i]=-pc;
    }
   });
   history.push({t,R:trSum(rows.map((v,i)=>base[i]/(1-v.void))),void:Math.max(...rows.map(v=>v.void))});
  }
  const flux=faces.map(({mob,F},i)=>mob*(F-Ω*(p[i+1]-p[i])/h)/Ω);
  rows.forEach((v,i)=>{
   v.P=p[i]/1e6;v.flux=((flux[i-1]||0)+(flux[i]||0))/2;
   v.initial=v.mobility*(v.wind+v.thermal)/Ω;v.R=base[i]/(1-v.void);
  });
  const blech=Z?2*pc*Ω/(Math.abs(Z)*phQ*res):null;
  const JL=trSum(rows.map(v=>Math.abs(v.J)*h)),peak=rows.reduce((a,b)=>a.risk>=b.risk?a:b);
  return {rows,history,blech,JL,peak,onset,R0,R:history.at(-1).R};
 },
 view(r){const max=r.peak.risk||1;
 return labMetrics({'j max, A/m²':Math.max(...r.rows.map(q=>Math.abs(q.J))),'∫j dx, A/m':r.JL,'jL*, A/m':r.blech,'t void, h':r.onset,'τ Black, h':r.peak.black,'R₀, Ω':r.R0,'R, Ω':r.R})+
 dvSvg(r.rows.map((q,i)=>{const h=76*q.area/r.rows[0].area;return dvBox(36+i*8,65-h/2,8.1,h,'hsl('+(205-205*q.risk/max)+' 70% 46%)')}).join('')+dvLabel(360,126,'0 … '+r.input.L+' µm  ·  max t/τ = '+labNumber(r.peak.risk)),140)+
 trProfile(r.rows,['J'],'A/m²')+trProfile(r.rows,['initial','flux'],'m⁻² s⁻¹')+trProfile(r.rows,['P'],'MPa')+trProfile(r.rows,['void'],'1')+depCurve(r.history,'t',['R'],'h','Ω')}
});
