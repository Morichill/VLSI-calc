'use strict';

function readRobustOptimization(raw){
 if(typeof raw!=='string'||raw.length>48000)throw Error('size');
 const p=JSON.parse(raw);
 if(p?.format!=='VLSI.robust-optimization/1')throw Error('format');
 function field(value,min,max,key,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error(key);
  return value;
 }
 function id(value,key){
  if(typeof value!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,20}$/.test(value))throw Error(key);
  return value;
 }
 function unit(value,key){
  if(typeof value!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} .·/^_-]{0,19}$/u.test(value))throw Error(key);
  return value;
 }
 const seed=field(p.seed,0,4294967295,'seed',true);
 const samples=field(p.samples,64,2048,'samples',true);
 const quantile=field(p.quantile,.5,.999,'quantile');
 const maxViolationRate=field(p.maxViolationRate,0,1,'maxViolationRate');
 if(!Array.isArray(p.inputs)||p.inputs.length<1||p.inputs.length>4)throw Error('inputs');
 const inputs=p.inputs.map((v,i)=>{
  const key='inputs.'+i,min=field(v?.min,-1e4,1e4,key+'.min');
  const max=field(v?.max,min,1e4,key+'.max');
  if(max-min<1e-8)throw Error(key+'.max');
  return {id:id(v.id,key+'.id'),unit:unit(v.unit,key+'.unit'),min,max,levels:field(v.levels,2,21,key+'.levels',true),
   tolerance:field(v.tolerance,0,1e4,key+'.tolerance')};
 });
 if(new Set(inputs.map(v=>v.id)).size!==inputs.length)throw Error('inputs.id');
 if(inputs.reduce((a,v)=>a*v.levels,1)>256)throw Error('inputs.levels');
 if(!Array.isArray(p.objectives)||p.objectives.length<2||p.objectives.length>3)throw Error('objectives');
 const objectives=p.objectives.map((v,i)=>{
  const key='objectives.'+i;
  if(!['min','max'].includes(v?.direction))throw Error(key+'.direction');
  const lower=v.lower===null?null:field(v.lower,-1e30,1e30,key+'.lower');
  const upper=v.upper===null?null:field(v.upper,lower??-1e30,1e30,key+'.upper');
  if(!Array.isArray(v.terms)||!v.terms.length||v.terms.length>12)throw Error(key+'.terms');
  const terms=v.terms.map((z,j)=>{
   const k=key+'.terms.'+j;
   const coefficient=field(z?.coefficient,-1e9,1e9,k+'.coefficient');
   if(!Array.isArray(z.powers)||z.powers.length!==inputs.length)throw Error(k+'.powers');
   const powers=z.powers.map((x,h)=>field(x,0,4,k+'.powers.'+h,true));
   const degree=powers.reduce((a,b)=>a+b,0);
   if(degree<1||degree>6)throw Error(k+'.powers');
   return {coefficient,powers};
  });
  return {id:id(v.id,key+'.id'),unit:unit(v.unit,key+'.unit'),direction:v.direction,lower,upper,
   offset:field(v.offset,-1e30,1e30,key+'.offset'),terms};
 });
 if(new Set(objectives.map(v=>v.id)).size!==objectives.length)throw Error('objectives.id');
 return {format:p.format,seed,samples,quantile,maxViolationRate,inputs,objectives};
}

function solveRobustOptimization(raw){
 const conditions=readRobustOptimization(raw),{seed,samples,quantile,maxViolationRate,inputs,objectives}=conditions;
 const random=rsRandom(seed),hasVariation=inputs.some(p=>p.tolerance>0);
 const deviations=hasVariation?Array.from({length:samples},()=>inputs.map(p=>p.tolerance*(2*random()-1))):[];
 const design=inputs.reduce((grid,p)=>grid.flatMap(row=>Array.from({length:p.levels},(_,j)=>
  [...row,j===p.levels-1?p.max:p.min+(p.max-p.min)*j/(p.levels-1)])),[[]]);
 const models=objectives.map(p=>compilePolynomialResponse(p.terms));
 const violates=(value,p)=>p.lower!==null&&value<p.lower||p.upper!==null&&value>p.upper;
 const evaluate=x=>models.map((response,i)=>response(x)+objectives[i].offset);
 const candidates=design.map((recipe,i)=>{
  const nominal=evaluate(recipe),nominalFeasible=!nominal.some((v,j)=>violates(v,objectives[j]));
  const outcomes=objectives.map(()=>[]),hits=objectives.map(()=>0);
  let any=0;
  if(hasVariation){
   for(const variation of deviations){
    const values=evaluate(recipe.map((v,j)=>v+variation[j]));
    let failed=false;
    for(let j=0;j<values.length;j++){
     outcomes[j].push(values[j]);
     if(violates(values[j],objectives[j])){failed=true;hits[j]++}
    }
    if(failed)any++;
   }
  }
  const robust=objectives.map((p,j)=>{
   if(!hasVariation)return nominal[j];
   outcomes[j].sort((a,b)=>a-b);
   return rsQuantile(outcomes[j],p.direction==='min'?quantile:1-quantile);
  });
  const probability=hasVariation?any/samples:Number(!nominalFeasible);
  const risks=objectives.map((p,j)=>hasVariation?hits[j]/samples:Number(violates(nominal[j],p)));
  const z=1.6448536269514722,q=z*z/samples;
  const upperRisk95=hasVariation?Math.min(1,(probability+q/2+
   z*Math.sqrt((probability*(1-probability)+q/4)/samples))/(1+q)):null;
  return {id:'C'+String(i+1).padStart(3,'0'),recipe,nominal,robust,nominalFeasible,
   robustFeasible:hasVariation?probability<=maxViolationRate:nominalFeasible,probability,upperRisk95,risks};
 });
 function front(key,criterion){
  const pool=candidates.filter(criterion).map(c=>{
   const scores=c[key].map((v,j)=>objectives[j].direction==='min'?v:-v);
   if(scores.length===2)scores.push(0);
   return {id:c.id,scores,violation:0};
  });
  return new Set(rsRank(pool).filter(v=>v.rank===1).map(v=>v.id));
 }
 const nominal=front('nominal',c=>c.nominalFeasible);
 const robust=front('robust',c=>c.robustFeasible);
 const rows=candidates.map(c=>({id:c.id,nominalFront:nominal.has(c.id),robustFront:robust.has(c.id),
  nominalFeasible:c.nominalFeasible,robustFeasible:c.robustFeasible,violationProbability:c.probability,upperRisk95:c.upperRisk95,
  ...Object.fromEntries(inputs.map((p,i)=>['recipe_'+p.id,c.recipe[i]])),
  ...Object.fromEntries(objectives.flatMap((p,j)=>[['nominal_'+p.id,c.nominal[j]],['robust_'+p.id,c.robust[j]],['risk_'+p.id,c.risks[j]]]))
 }));
 return {format:'VLSI.robust-optimization-result/1',conditions,
  method:'cartesian-grid-common-uniform-scenarios-percentile/1',
  units:{inputs:Object.fromEntries(inputs.map(p=>[p.id,p.unit])),
   objectives:Object.fromEntries(objectives.map(p=>[p.id,p.unit])),violationProbability:'1'},
  sampleLayout:{candidates:rows.length,nominalEvaluations:rows.length,
   uncertainEvaluations:rows.length*deviations.length,samplesPerCandidate:deviations.length},
  nominalFront:[...nominal].sort(),robustFront:[...robust].sort(),rows};
}
