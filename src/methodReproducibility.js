'use strict';

function solveMethodReproducibility(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.method-reproducibility/1')throw new RangeError('format');
 if(typeof p.unit!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} .·/^_-]{0,19}$/u.test(p.unit))throw new RangeError('unit');
 if(!Array.isArray(p.cells)||p.cells.length<4||p.cells.length>128)throw new RangeError('cells');
 const factors=['sample','operator','instrument'];
 const cells=p.cells.map((cell,i)=>{
  const key='cells.'+i;
  const names=factors.map(factor=>{
   const value=cell?.[factor];
   if(typeof value!=='string'||!/^[A-Za-z0-9_-]{1,32}$/.test(value))throw new RangeError(key+'.'+factor);
   return [factor,value];
  });
  if(!Array.isArray(cell.readings)||cell.readings.length<2||cell.readings.length>16)throw new RangeError(key+'.readings');
  const readings=cell.readings.map((value,j)=>{
   if(!Number.isFinite(value)||Math.abs(value)>1e12)throw new RangeError(key+'.readings.'+j);
   return value;
  });
  return {...Object.fromEntries(names),readings};
 });
 const levels=factors.map(factor=>[...new Set(cells.map(cell=>cell[factor]))].sort());
 const sizes=levels.map(group=>group.length),repeats=cells[0].readings.length;
 const cellKey=cell=>factors.map(factor=>cell[factor]).join('/');
 if(sizes[0]<2||sizes[1]<2||sizes.reduce((a,b)=>a*b,1)!==cells.length||
  cells.some(cell=>cell.readings.length!==repeats)||new Set(cells.map(cellKey)).size!==cells.length)
  throw new RangeError('cells.balance');
 const masks=Array.from({length:7},(_,i)=>i+1).filter(mask=>sizes.every((n,i)=>!(mask&(1<<i))||n>1));
 const axes=mask=>factors.map((name,i)=>({name,size:sizes[i]})).filter((_,i)=>mask&(1<<i));
 const n=cells.length*repeats,origin=cells[0].readings[0];
 const centered=cells.map(cell=>cell.readings.map(v=>v-origin));
 const reduceSum=values=>values.reduce((sum,v)=>sum+v,0);
 const grand=reduceSum(centered.map(reduceSum))/n;
 const means=centered.map(values=>reduceSum(values)/repeats);
 const errorSS=reduceSum(centered.map((values,i)=>reduceSum(values.map(v=>(v-means[i])**2))));
 const repeatability=errorSS/(cells.length*(repeats-1));
 const effects=new Map();
 for(const mask of masks){
  const selected=axes(mask),groups=new Map();
  cells.forEach((cell,i)=>{
   const key=selected.map(({name})=>cell[name]).join('/');
   groups.set(key,(groups.get(key)??0)+means[i]-grand);
  });
  const groupCells=cells.length/groups.size;
  const marginalSS=repeats/groupCells*reduceSum([...groups.values()].map(v=>v*v));
  const subSS=reduceSum([...effects].filter(([sub])=>(sub&mask)===sub).map(([,entry])=>entry.ss));
  const ss=Math.max(0,marginalSS-subSS);
  const df=selected.reduce((a,{size})=>a*(size-1),1);
  effects.set(mask,{name:selected.map(({name})=>name).join(':'),ss,df,meanSquare:ss/df,observations:n/groups.size});
 }
 for(const mask of masks.slice().reverse()){
  const entry=effects.get(mask);
  const higher=reduceSum([...effects].filter(([sup])=>sup!==mask&&(sup&mask)===mask)
   .map(([,term])=>term.rawVariance*term.observations));
  entry.rawVariance=(entry.meanSquare-repeatability-higher)/entry.observations;
 }
 const components=[...effects.values(),{name:'repeatability',ss:errorSS,df:cells.length*(repeats-1),
  meanSquare:repeatability,rawVariance:repeatability}];
 const total=reduceSum(components.map(term=>Math.max(0,term.rawVariance)));
 const rows=components.map(({name,ss,df,meanSquare,rawVariance})=>({
  component:name,unit:p.unit+'^2',df,sumSquares:ss,meanSquare,rawVariance,
  variance:Math.max(0,rawVariance),share:total?Math.max(0,rawVariance)/total:0
 }));
 return {format:'VLSI.method-reproducibility-result/1',method:'balanced-crossed-anova/1',
  conditions:{format:p.format,unit:p.unit,cells},levels:Object.fromEntries(factors.map((name,i)=>[name,levels[i]])),
  repeats,observations:n,grandMean:origin+grand,totalVariance:total,rows};
}
