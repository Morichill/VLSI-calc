'use strict';

function readLikelihoodProfile(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.likelihood-profile/1')throw Error('format');
 function field(value,min,max,key,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error(key);
  return value;
 }
 function bounds(row,min,max,key){
  const lo=field(row?.min,min,max,key+'.min'),hi=field(row?.max,lo,max,key+'.max');
  if(hi-lo<1e-10)throw Error(key+'.max');
  return {min:lo,max:hi};
 }
 const referenceK=field(p.referenceK,180,2000,'referenceK');
 const activationEv=bounds(p.activationEv,0,5,'activationEv');
 const deltaChi2=field(p.deltaChi2,1e-6,1e6,'deltaChi2');
 if(!Array.isArray(p.series)||!p.series.length||p.series.length>12)throw Error('series');
 const series=p.series.map((s,i)=>{
  const key='series.'+i;
  if(typeof s?.id!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,20}$/.test(s.id))throw Error(key+'.id');
  const logRate=bounds(s.logRate,-280,75,key+'.logRate');
  const weight=field(s.weight,1e-6,1e6,key+'.weight');
  if(!Array.isArray(s.points)||s.points.length<2||s.points.length>120)throw Error(key+'.points');
  const points=s.points.map((row,j)=>{
   const k=key+'.points.'+j;
   const temperatureK=field(row?.temperatureK,180,2000,k+'.temperatureK');
   if(j&&temperatureK-s.points[j-1].temperatureK<.001)throw Error(k+'.temperatureK');
   return {temperatureK,ratePerS:field(row.ratePerS,1e-120,1e30,k+'.ratePerS'),
    sigmaLn:field(row.sigmaLn,1e-6,10,k+'.sigmaLn')};
  });
  return {id:s.id,logRate,weight,points};
 });
 if(new Set(series.map(s=>s.id)).size!==series.length)throw Error('series.id');
 if(!['activation','logRate'].includes(p.target?.kind))throw Error('target.kind');
 const fixed=p.target.kind==='logRate'?series.find(s=>s.id===p.target.seriesId):null;
 if(p.target.kind==='logRate'&&!fixed)throw Error('target.seriesId');
 const target=fixed?{kind:p.target.kind,seriesId:fixed.id}:{kind:p.target.kind};
 const allowed=fixed?fixed.logRate:activationEv;
 const grid={...bounds(p.grid,allowed.min,allowed.max,'grid'),points:field(p.grid?.points,3,301,'grid.points',true)};
 return {format:p.format,referenceK,activationEv,deltaChi2,target,grid,series};
}

function solveLikelihoodProfile(raw){
 const conditions=readLikelihoodProfile(raw),{referenceK,activationEv,deltaChi2,target,grid,series}=conditions;
 const sum=(rows,fn)=>rows.reduce((s,p)=>s+fn(p),0),clip=(x,b)=>Math.max(b.min,Math.min(b.max,x));
 const groups=series.map(s=>{
  const rows=s.points.map(p=>({x:(p.temperatureK-referenceK)/(trKB*p.temperatureK*referenceK),
   y:Math.log(p.ratePerS),w:s.weight/p.sigmaLn**2}));
  const w=sum(rows,v=>v.w),x=sum(rows,v=>v.w*v.x)/w,y=sum(rows,v=>v.w*v.y)/w;
  const xx=sum(rows,v=>v.w*(v.x-x)**2),xy=sum(rows,v=>v.w*(v.x-x)*(v.y-y));
  const slope=xy/xx,sse=sum(rows,v=>v.w*((v.y-y)-slope*(v.x-x))**2);
  return {id:s.id,bounds:s.logRate,w,x,y,xx,slope,sse};
 });
 const fixedRate=target.kind==='logRate',targetGroup=fixedRate?groups.find(g=>g.id===target.seriesId):null;
 const domain=fixedRate?targetGroup.bounds:activationEv;
 const offset=(g,E,held)=>g===targetGroup&&held!==undefined?held:clip(g.y-E*g.x,g.bounds);
 function at(E,held){
  let chi2=0;
  const onBounds=[];
  if(E===activationEv.min||E===activationEv.max)onBounds.push('activationEv:'+(E===activationEv.min?'min':'max'));
  const logRates=Object.fromEntries(groups.map(g=>{
   const a=offset(g,E,held);
   chi2+=g.sse+g.xx*(E-g.slope)**2+g.w*(a+E*g.x-g.y)**2;
   if(a===g.bounds.min||a===g.bounds.max)onBounds.push('logRate_'+g.id+':'+(a===g.bounds.min?'min':'max'));
   return [g.id,a];
  }));
  return {activationEv:E,logRates,chi2,onBounds};
 }
 function minimizeActivation(held){
  // With locally optimal intercepts, this derivative is monotone across their active bounds.
  const slope=E=>sum(groups,g=>g.xx*(E-g.slope)+g.w*g.x*(offset(g,E,held)+E*g.x-g.y));
  const {min,max}=activationEv;
  return at(slope(min)>=0?min:slope(max)<=0?max:phRoot(slope,min,max),held);
 }
 const optimum=minimizeActivation();
 const best=fixedRate?optimum.logRates[target.seriesId]:optimum.activationEv;
 const gradientE=optimum.activationEv>activationEv.min&&optimum.activationEv<activationEv.max?0:
  sum(groups,g=>g.xx*(optimum.activationEv-g.slope)+
   g.w*g.x*(optimum.logRates[g.id]+optimum.activationEv*g.x-g.y));
 const profile=value=>{
  const r=fixedRate?minimizeActivation(value):at(value);
  const dE=r.activationEv-optimum.activationEv;
  // Expand the objective around the optimum so the constant residual cannot hide small deltas.
  const increase=2*gradientE*dE+sum(groups,g=>{
   const a=optimum.logRates[g.id],da=r.logRates[g.id]-a;
   const ga=a>g.bounds.min&&a<g.bounds.max?0:g.w*(a+optimum.activationEv*g.x-g.y);
   return g.xx*dE*dE+g.w*(da+g.x*dE)**2+2*ga*da;
  });
  return {targetValue:value,activationEv:r.activationEv,chi2:r.chi2,delta:Math.max(0,increase),
   converged:true,activeBounds:r.onBounds.join('|'),
   ...Object.fromEntries(Object.entries(r.logRates).map(([id,a])=>['logRate_'+id,a]))};
 };
 function endpoint(side){
  const boundary=side==='lower'?domain.min:domain.max;
  const edge=profile(boundary);
  if(edge.delta<deltaChi2)return {value:boundary,delta:edge.delta,status:'parameter-bound'};
  const crossing=side==='lower'?
   phRoot(v=>deltaChi2-profile(v).delta,boundary,best):
   phRoot(v=>profile(v).delta-deltaChi2,best,boundary);
  return {value:crossing,delta:profile(crossing).delta,status:'threshold'};
 }
 const interval={lower:endpoint('lower'),upper:endpoint('upper')};
 const step=(grid.max-grid.min)/(grid.points-1);
 const rows=Array.from({length:grid.points},(_,i)=>profile(i===grid.points-1?grid.max:grid.min+i*step));
 const unit=fixedRate?'ln(k / s^-1)':'eV';
 return {format:'VLSI.likelihood-profile-result/1',conditions,
  units:{targetValue:unit,activationEv:'eV',logRates:'ln(k / s^-1)',delta:'1',chi2:'1'},
  best:profile(best),interval,gridCoversInterval:grid.min<=interval.lower.value&&grid.max>=interval.upper.value,rows};
}
