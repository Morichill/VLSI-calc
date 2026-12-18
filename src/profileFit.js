'use strict';
const rsSample=['data','x (µm), C (cm⁻³), σ (dex)','0 1.01e19 0.02\n0.1 8.90e18 0.02\n0.2 6.47e18 0.02\n0.3 3.65e18 0.02\n0.4 1.70e18 0.03\n0.5 6.15e17 0.04'];
function rsPoints(s){
 const a=labNumericLines(s,3);
 labCheck(a.length>=3&&a.length<=1000&&a.every(([x,y,s])=>x>=0&&y>0&&s>0)&&a.some(v=>v[0]!==a[0][0]));
 return a.map(([x,y,s])=>[x,Math.log10(y),s]);
}
const rsLogC=(x,C,L)=>Math.log10(C)-(x/L)**2*Math.LOG10E;
function rsLM(data,opts){
 const {bounds,log,delta,starts,rng}=opts;
 const map=(v,k)=>log?Math.exp(Math.log(bounds[k][0])+v*Math.log(bounds[k][1]/bounds[k][0])):bounds[k][0]+v*(bounds[k][1]-bounds[k][0]);
 const scale=(v,k)=>log?Math.log(bounds[k][1]/bounds[k][0]):(bounds[k][1]-bounds[k][0])/v;
 function evalFit(z){
  const [C,L]=z.map(map),s0=scale(C,0),s1=scale(L,1);
  let aa=0,ab=0,bb=0,g=0,h=0,cost=0;
  for(const [x,y,s] of data){
   const r=(rsLogC(x,C,L)-y)/s,d=Math.abs(r),w=d>delta?delta/d:1;
   const a=s0*Math.LOG10E/s,b=2*(x/L)**2*s1*Math.LOG10E/s;
   aa+=w*a*a;ab+=w*a*b;bb+=w*b*b;g+=w*a*r;h+=w*b*r;
   cost+=d>delta?delta*(2*d-delta):r*r;
  }
  return {aa,ab,bb,g,h,cost,C,L};
 }
 const trials=trGrid(starts,i=>{
  let z=i?[rng(),rng()]:[.5,.5],v=evalFit(z),lambda=.001;
  const history=[v.cost];
  for(let j=0;j<120;j++){
   const {aa,ab,bb,g,h}=v,A=aa*(1+lambda),B=bb*(1+lambda),det=A*B-ab*ab;
   if(!(det>0))break;
   const step=[(ab*h-B*g)/det,(ab*g-A*h)/det];
   const next=z.map((u,k)=>Math.max(0,Math.min(1,u+step[k]))),q=evalFit(next);
   if(q.cost<v.cost){
    const done=v.cost-q.cost<1e-12*(1+v.cost);
    z=next;v=q;history.push(v.cost);lambda=Math.max(1e-12,lambda/3);if(done)break;
   }else if((lambda*=8)>1e12)break;
  }
  return {C:v.C,L:v.L,cost:v.cost,history};
 });
 return {trials,best:trials.reduce((a,b)=>a.cost<b.cost?a:b)};
}
researchLab({name:'profileFit',title:'Подгонка профиля|Profile fit|剖面拟合',
 hint:'C = C₀ exp(−x²/L²). Веса 1/σ² в декадах. OPTIM берётся из последнего маршрута, для разных целей сравнивается относительное снижение.|C = C₀ exp(−x²/L²). Weights 1/σ² in decades. Last route OPTIM is compared by relative decrease across different objectives.|C = C₀ exp(−x²/L²)。按对数方差倒数加权。比较上一工艺 OPTIM 的相对下降。',
 fields:[['C0','C₀ min',1e16,1,1e30],['C1','C₀ max',1e21,1,1e30],['L0','L min, µm',.02,1e-6,1e5],['L1','L max, µm',2,1e-6,1e5],
 ['mode','Масштаб|Scale|尺度',[['log','ln → [0,1]'],['raw','[0,1]']]],['loss','ρ',[['ls','χ²'],['huber','Huber']]],
 ['cut','δ (σ)',1.345,.01,100],['starts','Старты|Starts|起点',4,1,20],rsSeed,rsSample],file:'data',
 run({C0,C1,L0,L1,mode,loss,cut,starts,seed,data}){
  labCheck(C1>C0&&L1>L0&&Number.isInteger(starts));
  const points=rsPoints(data),{trials,best}=rsLM(points,{bounds:[[C0,C1],[L0,L1]],log:mode==='log',delta:loss==='ls'?Infinity:cut,starts,rng:rsRandom(seed)});
  const {C,L,cost,history}=best;
  const opt=result?.studies?.findLast(s=>s.cmd==='OPTIMIZE')?.history||[];
  const trace=trGrid(Math.max(2,history.length,opt.length),i=>({i,LM:i<history.length?Math.sqrt(history[i]/(history[0]||1)):null,
   OPTIM:i<opt.length?opt[i].error/(opt[0].error||1):null}));
  return {parameters:{C_cm3:C,L_um:L},cost,trials,trace,opt,rows:points.map(([x,y,s])=>({x,y,fit:rsLogC(x,C,L),residual:(rsLogC(x,C,L)-y)/s})).sort((a,b)=>a.x-b.x)};
 },
 setup({result}){
  rsButton('parameters','Набор ↓|Parameters ↓|参数 ↓',()=>{if(!$('sheetJSON').disabled)download('gaussian.json',JSON.stringify({model:'C0 exp(-(x/L)^2)',...result().parameters}),'application/json')});
 },
 view:r=>labMetrics({...r.parameters,ρ:r.cost,OPTIM:r.opt.length})+depCurve(r.rows,'x',['y','fit'],'µm','lg C')+
  depCurve(r.trace,'i',r.opt.length?['LM','OPTIM']:['LM'],'#','r / r₀')+rsTable(r.trials.map(({C,L,cost})=>({C,L,cost})))+
  rsTable(r.opt.map(v=>({error:v.error,d:v.optim?.direction,step:v.optim?.step.join(' ')})))
});
