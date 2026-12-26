'use strict';

function readWaferRegistration(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.wafer-registration/1')throw new RangeError('format');
 const number=(v,min,max,key)=>{
  if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(key);
  return v===0?0:v;
 };
 const unit=p.unit,sourceAxes=p.sourceAxes,referenceAxes=p.referenceAxes;
 if(!['mm','um','nm'].includes(unit))throw new RangeError('unit');
 if(!['x-right-y-up','x-right-y-down'].includes(sourceAxes))throw new RangeError('sourceAxes');
 if(!['x-right-y-up','x-right-y-down'].includes(referenceAxes))throw new RangeError('referenceAxes');
 const tolerance=number(p.tolerance,1e-10,1e8,'tolerance');
 if(!Array.isArray(p.marks)||p.marks.length<3||p.marks.length>64)throw new RangeError('marks');
 const point=(v,key)=>{
  if(!Array.isArray(v)||v.length!==2)throw new RangeError(key);
  return v.map((x,i)=>number(x,-1e8,1e8,key+'.'+i));
 };
 const marks=p.marks.map((mark,i)=>{
  const key='marks.'+i;
  if(typeof mark?.id!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}$/.test(mark.id))throw new RangeError(key+'.id');
  return {id:mark.id,source:point(mark.source,key+'.source'),reference:point(mark.reference,key+'.reference')};
 });
 if(new Set(marks.map(mark=>mark.id)).size!==marks.length)throw new RangeError('marks.id');
 return {format:p.format,unit,sourceAxes,referenceAxes,tolerance,marks};
}

function solveWaferRegistration(raw){
 const conditions=readWaferRegistration(raw),{sourceAxes,referenceAxes,tolerance,marks,unit}=conditions;
 const sy=sourceAxes==='x-right-y-up'?1:-1,ry=referenceAxes==='x-right-y-up'?1:-1;
 const points=marks.map(({source:[x,y],reference:[u,v]},index)=>({index,x,y:sy*y,u,v:ry*v}));
 const minimum=Math.max(3,Math.floor(points.length/2)+1);
 const limit=tolerance*tolerance;
 function fit(group){
  const mean=key=>group.reduce((sum,p)=>sum+p[key],0)/group.length;
  const x0=mean('x'),y0=mean('y'),u0=mean('u'),v0=mean('v');
  let spread=0,dot=0,cross=0;
  for(const p of group){
   const x=p.x-x0,y=p.y-y0,u=p.u-u0,v=p.v-v0;
   spread+=x*x+y*y;
   dot+=x*u+y*v;
   cross+=x*v-y*u;
  }
  if(spread<1e-20)return null;
  const a=dot/spread,b=cross/spread,scale=Math.hypot(a,b);
  return scale>1e-12?{a,b,scale,x0,y0,u0,v0,spread}:null;
 }
 function compare(model){
  const group=[];
  let error=0;
  for(const p of points){
   const dx=p.x-model.x0,dy=p.y-model.y0;
   const ex=(p.u-model.u0)-(model.a*dx-model.b*dy),ey=(p.v-model.v0)-(model.b*dx+model.a*dy);
   const square=ex*ex+ey*ey;
   if(square<=limit){group.push(p);error+=square}
  }
  return {group,error};
 }
 let winner=null;
 for(let i=0;i<points.length;i++){
  for(let j=i+1;j<points.length;j++){
   const model=fit([points[i],points[j]]);
   if(!model)continue;
   const candidate=compare(model);
   if(!winner||candidate.group.length>winner.group.length||
      candidate.group.length===winner.group.length&&candidate.error<winner.error)winner=candidate;
  }
 }
 if(!winner||winner.group.length<minimum)throw new RangeError('consensus');
 let model;
 for(let attempt=0;attempt<12;attempt++){
  model=fit(winner.group);
  if(!model)throw new RangeError('consensus');
  const stable=compare(model);
  if(stable.group.length<minimum)throw new RangeError('consensus');
  if(stable.group.length===winner.group.length&&stable.group.every((p,i)=>p===winner.group[i])){
   winner=stable;
   break;
  }
  if(attempt===11)throw new RangeError('consensus');
  winner=stable;
 }
 const {a,b,scale,x0,y0,u0,v0,spread}=model,n=winner.group.length;
 const translation=[u0-a*x0+b*y0,ry*(v0-b*x0-a*y0)];
 const matrix=[[a,-b*sy],[ry*b,ry*a*sy]];
 const radToDeg=180/Math.PI;
 const residualSigma=Math.sqrt(winner.error/(2*n-4));
 const scaleSE=residualSigma/Math.sqrt(spread);
 const rotationSE=scaleSE/scale*radToDeg;
 const centerSE=residualSigma/Math.sqrt(n);
 const inliers=new Set(winner.group.map(p=>p.index));
 const rows=marks.map(({id,source:[x,y],reference:[u,v]},i)=>{
  const dx=x-x0,dy=sy*y-y0;
  const alignedX=u0+a*dx-b*dy,alignedY=ry*(v0+b*dx+a*dy);
  const residualX=u-alignedX,residualY=v-alignedY;
  const positionSE=Math.hypot(centerSE,scaleSE*Math.hypot(dx,dy));
  return {mark:i+1,id,sourceX:x,sourceY:y,referenceX:u,referenceY:v,alignedX,alignedY,residualX,residualY,
   residual:Math.hypot(residualX,residualY),inlier:inliers.has(i),positionSE};
 });
 return {format:'VLSI.wafer-registration-result/1',method:'pair-consensus-similarity/1',conditions,
  units:{coordinates:unit,rotation:'deg',scale:'1'},
  transform:{matrix,translation,rotationDeg:Math.atan2(b,a)*radToDeg,scale},
  uncertainty:{inlierCount:n,residualSigma,scaleSE,rotationSE,centerSE},rows};
}
