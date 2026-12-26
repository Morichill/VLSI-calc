'use strict';

function readMultiFidelity(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.multi-fidelity/1')throw new RangeError('format');
 const check=(ok,key)=>{if(!ok)throw new RangeError(key)};
 const text=(v,key)=>{
  check(typeof v==='string'&&v.trim().length>0&&v.length<=120&&!/[\x00-\x1f|]/.test(v),key);
  return v;
 };
 const number=(v,key)=>{
  check(Number.isFinite(v)&&Math.abs(v)<=1e100,key);
  return v;
 };
 const points=(v,min,key)=>{
  check(Array.isArray(v)&&v.length>=min&&v.length<=128,key);
  return v.map((row,i)=>{
   const here=key+'.'+i;
   check(Array.isArray(row)&&row.length===2,here);
   const x=number(row[0],here+'.0'),y=number(row[1],here+'.1');
   check(!i||x>v[i-1][0],here+'.0');
   return [x,y];
  });
 };
 const axis={name:text(p.axis?.name,'axis.name'),unit:text(p.axis.unit,'axis.unit')};
 const quantity={name:text(p.quantity?.name,'quantity.name'),unit:text(p.quantity.unit,'quantity.unit')};
 const process=text(p.process,'process');
 const solver=(v,key)=>{
  const id=text(v?.id,key+'.id');
  check(v.axisUnit===axis.unit,key+'.axisUnit');
  check(v.quantityUnit===quantity.unit,key+'.quantityUnit');
  return {id,axisUnit:v.axisUnit,quantityUnit:v.quantityUnit,samples:points(v.samples,2,key+'.samples')};
 };
 const fast=solver(p.fast,'fast'),detailed=solver(p.detailed,'detailed');
 const checks=points(p.checks,0,'checks');
 const anchorTimes=new Set(detailed.samples.map(row=>row[0]));
 for(const [i,[x]] of checks.entries())check(!anchorTimes.has(x),'checks.'+i+'.0');
 check(Array.isArray(p.queries)&&p.queries.length<=128,'queries');
 const queries=p.queries.map((x,i)=>number(x,'queries.'+i));
 return {format:p.format,process,axis,quantity,fast,detailed,checks,queries};
}

function solveMultiFidelity(raw){
 const conditions=readMultiFidelity(raw),{fast,detailed,checks,queries,axis,quantity}=conditions;
 const a=fast.samples,b=detailed.samples;
 const lo=Math.max(a[0][0],b[0][0]),hi=Math.min(a.at(-1)[0],b.at(-1)[0]);
 const overlap=lo<=hi?[lo,hi]:null;
 const sample=(list,x)=>x<list[0][0]||x>list.at(-1)[0]?null:trInterpolate(list,x,1);
 const knots=overlap?[...new Set([lo,...b.filter(([x])=>x>lo&&x<hi).map(([x])=>x),hi])]:[];
 const anchors=knots.map(x=>[x,sample(b,x)-sample(a,x)]);
 const observed=new Map(checks);
 const grid=[...new Set([...queries,...knots,...[...a,...b,...checks].map(row=>row[0])])].sort((x,y)=>x-y);
 const rows=grid.map(x=>{
  const quick=sample(a,x),reference=sample(b,x),check=observed.get(x)??null;
  const correction=overlap?sample(anchors,x):null;
  const corrected=correction===null?null:quick+correction;
  return {x,fast:quick,detailed:reference,correction,corrected,check};
 });
 const comparable=rows.filter(row=>row.check!==null&&row.corrected!==null);
 const rmse=key=>comparable.length?Math.hypot(...comparable.map(row=>row[key]-row.check))/Math.sqrt(comparable.length):null;
 return {format:'VLSI.multi-fidelity-result/1',method:'linear-additive-overlap/1',conditions,
  units:{axis:axis.unit,quantity:quantity.unit},overlap,anchors,
  validation:{total:checks.length,compared:comparable.length,fastRMSE:rmse('fast'),correctedRMSE:rmse('corrected')},rows};
}
