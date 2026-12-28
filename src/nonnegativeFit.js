'use strict';

// For up to three components, examine each active set with normalized, QR-solved columns.
function fitNonnegativeColumns(columns,values,unresolved){
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const scales=columns.map(c=>Math.sqrt(dot(c,c)));
 const base=columns.map((c,i)=>c.map(v=>v/scales[i]));
 let best={coefficients:columns.map(()=>0),sse:dot(values,values)};
 for(let mask=1;mask<(1<<columns.length);mask++){
  const active=base.map((_,i)=>i).filter(i=>mask&(1<<i));
  const q=[],R=[];
  for(const index of active){
   const residual=base[index].slice(),r=[];
   for(const v of q){
    const projection=dot(v,residual);
    r.push(projection);
    for(let i=0;i<residual.length;i++)residual[i]-=projection*v[i];
   }
   const norm=Math.sqrt(dot(residual,residual));
   if(norm<=1e-8)break;
   R.push([...r,norm]);
   q.push(residual.map(v=>v/norm));
  }
  if(q.length<active.length){
   if(active.length===columns.length)throw unresolved();
   continue;
  }
  const fit=q.map(v=>dot(v,values));
  for(let i=fit.length-1;i>=0;i--){
   for(let j=i+1;j<fit.length;j++)fit[i]-=R[j][i]*fit[j];
   fit[i]/=R[i][i];
  }
  if(fit.some(v=>v<0))continue;
  const coefficients=columns.map(()=>0);
  active.forEach((column,i)=>{coefficients[column]=fit[i]/scales[column]});
  const sse=values.reduce((sum,v,i)=>sum+(v-columns.reduce((x,c,j)=>x+c[i]*coefficients[j],0))**2,0);
  if(sse<best.sse)best={coefficients,sse};
 }
 return best;
}

if(typeof module!=='undefined'&&module.exports)module.exports={fitNonnegativeColumns};
