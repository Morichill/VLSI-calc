'use strict';

function readEllipsometryFit(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.ellipsometry-fit/1')throw new RangeError('format');
 const number=(v,min,max,key)=>{
  if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(key);
  return v;
 };
 function range(v,min,max,key){
  if(!Array.isArray(v)||v.length!==2)throw new RangeError(key);
  const lo=number(v[0],min,max,key+'.0'),hi=number(v[1],lo+1e-6,max,key+'.1');
  return [lo,hi];
 }
 const substrateIndex=number(p.substrateIndex,1.05,6,'substrateIndex');
 const thicknessNm=range(p.thicknessNm,1,2000,'thicknessNm');
 const cauchyA=range(p.cauchyA,1.01,4,'cauchyA');
 const cauchyBUm2=number(p.cauchyBUm2,0,.2,'cauchyBUm2');
 const sigmaPsiDeg=number(p.sigmaPsiDeg,.001,30,'sigmaPsiDeg');
 const sigmaDeltaDeg=number(p.sigmaDeltaDeg,.001,30,'sigmaDeltaDeg');
 const ambiguityDeltaChi2=number(p.ambiguityDeltaChi2,0,100,'ambiguityDeltaChi2');
 if(!Array.isArray(p.samples)||p.samples.length<4||p.samples.length>64)throw new RangeError('samples');
 const samples=p.samples.map((row,i)=>{
  const key='samples.'+i;
  if(!Array.isArray(row)||row.length!==4)throw new RangeError(key);
  return [number(row[0],350,2000,key+'.0'),number(row[1],10,85,key+'.1'),
   number(row[2],.01,89.99,key+'.2'),number(row[3],0,360,key+'.3')];
 });
 const angles=new Set(samples.map(row=>row[1]));
 if(angles.size<2||angles.size>6)throw new RangeError('samples.angles');
 if(new Set(samples.map(row=>row[0]+'/'+row[1])).size!==samples.length)throw new RangeError('samples.duplicate');
 return {format:p.format,substrateIndex,thicknessNm,cauchyA,cauchyBUm2,sigmaPsiDeg,sigmaDeltaDeg,ambiguityDeltaChi2,samples};
}

function solveEllipsometryFit(raw){
 const conditions=readEllipsometryFit(raw);
 const {substrateIndex,thicknessNm,cauchyA,cauchyBUm2,sigmaPsiDeg,sigmaDeltaDeg,samples}=conditions;
 const widths=[thicknessNm[1]-thicknessNm[0],cauchyA[1]-cauchyA[0]];
 const clamp=x=>Math.max(0,Math.min(1,x));
 const wrap=x=>((x+180)%360+360)%360-180;
 const parameters=([x,y])=>({thicknessNm:thicknessNm[0]+widths[0]*x,cauchyA:cauchyA[0]+widths[1]*y});
 function predict(point,[wavelengthNm,angleDeg,psiDeg,deltaDeg]){
  const {thicknessNm,cauchyA}=parameters(point);
  const film=[[thicknessNm,cauchyA+cauchyBUm2/(wavelengthNm/1000)**2,0]];
  const s=nqOptics(film,wavelengthNm,angleDeg,substrateIndex,'s').amp;
  const p=nqOptics(film,wavelengthNm,angleDeg,substrateIndex,'p').amp;
  const {Psi,Delta}=nqEllipsometry(s,p);
  return {wavelengthNm,angleDeg,psiDeg,deltaDeg,predictedPsiDeg:Psi,predictedDeltaDeg:Delta,
   residualPsiDeg:Psi===null?null:psiDeg-Psi,residualDeltaDeg:Delta===null?null:wrap(deltaDeg-Delta)};
 }
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 function evaluate(point){
  const rows=samples.map(row=>predict(point,row));
  const invalid=rows.some(row=>row.residualPsiDeg===null||row.predictedPsiDeg<1e-10);
  const residual=rows.flatMap(row=>[row.residualPsiDeg/sigmaPsiDeg,row.residualDeltaDeg/sigmaDeltaDeg]);
  return {point,rows,residual,chi2:invalid?Infinity:dot(residual,residual)};
 }
 function derivatives(point){
  const h=1e-5;
  return point.map((x,axis)=>{
   const left=point.slice(),right=point.slice();
   left[axis]=clamp(x-h);right[axis]=clamp(x+h);
   const a=evaluate(left),b=evaluate(right),step=right[axis]-left[axis];
   return a.residual.map((v,i)=>(i%2?wrap((b.residual[i]-v)*sigmaDeltaDeg)/sigmaDeltaDeg:b.residual[i]-v)/step);
  });
 }
 const size=[61,17],width=size[1];
 const grid=Array.from({length:size[0]*width},(_,i)=>{
  const point=[Math.floor(i/width)/(size[0]-1),(i%width)/(width-1)];
  return {point,chi2:evaluate(point).chi2};
 });
 const starts=grid.filter((item,i)=>Number.isFinite(item.chi2)&&[-1,0,1].every(dx=>[-1,0,1].every(dy=>{
  const x=Math.floor(i/width)+dx,y=i%width+dy;
  return x<0||x>=size[0]||y<0||y>=width||item.chi2<=grid[x*width+y].chi2;
 }))).sort((a,b)=>a.chi2-b.chi2).slice(0,10);
 function refine(start){
  let best=evaluate(start.point);
  for(let i=0;i<30;i++){
   const [u,v]=derivatives(best.point),a=dot(u,u),b=dot(u,v),c=dot(v,v),d=a*c-b*b;
   if(!(d>1e-14*a*c))break;
   const j=dot(u,best.residual),k=dot(v,best.residual),step=[(b*k-c*j)/d,(b*j-a*k)/d];
   let next=best;
   for(let scale=1;scale>=1/128;scale/=2){
    const trial=evaluate(best.point.map((x,i)=>clamp(x+scale*step[i])));
    if(trial.chi2<best.chi2){next=trial;break}
   }
   if(best.chi2-next.chi2<=1e-12){best=next;break}
   best=next;
  }
  return best;
 }
 const minima=starts.map(refine).sort((a,b)=>a.chi2-b.chi2);
 if(!minima.length)throw new RangeError('optical.fit');
 const distinct=minima.filter((m,i)=>!minima.slice(0,i).some(n=>
  Math.hypot(m.point[0]-n.point[0],m.point[1]-n.point[1])<.001));
 const best=distinct[0],alternatives=distinct.slice(1).map(m=>({...parameters(m.point),chi2:m.chi2,deltaChi2:m.chi2-best.chi2}));
 const [u,v]=derivatives(best.point),a=dot(u,u),b=dot(u,v),c=dot(v,v);
 const correlation=a*c>0?Math.max(-1,Math.min(1,-b/Math.sqrt(a*c))):null;
 const boundary=best.point.some(v=>v<1e-6||v>1-1e-6);
 const ambiguous=boundary||correlation===null||Math.abs(correlation)>.995||
  alternatives.some(m=>m.deltaChi2<=conditions.ambiguityDeltaChi2);
 const waves=samples.map(row=>row[0]);
 return {format:'VLSI.ellipsometry-fit-result/1',method:'single-film-cauchy-multi-angle/1',conditions,
  units:{thickness:'nm',wavelength:'nm',angle:'deg',cauchyB:'um^2'},
  wavelengthRangeNm:[Math.min(...waves),Math.max(...waves)],anglesDeg:[...new Set(samples.map(row=>row[1]))].sort((a,b)=>a-b),
  fit:{...parameters(best.point),cauchyBUm2,chi2:best.chi2,correlation,boundary,ambiguous},alternatives,rows:best.rows};
}
